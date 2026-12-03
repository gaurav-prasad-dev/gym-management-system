import { PrismaClient, InvoiceStatus } from '@prisma/client';
import { generateNextDocumentNumber } from '../src/utils/sequences';
import { toCents, centsToDecimal } from '../src/utils/money';

const prisma = new PrismaClient();

async function main() {
  console.log('--- Starting Idempotent Billing Backfill ---');

  await prisma.$transaction(async (tx) => {
    // 1. Backfill missing transactionNumber on existing Payments
    const paymentsMissingTxn = await tx.payment.findMany({
      where: { transactionNumber: null },
      orderBy: { createdAt: 'asc' },
    });

    for (const p of paymentsMissingTxn) {
      const year = new Date(p.receivedAt).getFullYear();
      const transactionNumber = await generateNextDocumentNumber(tx, p.gymId, 'TXN', year);
      await tx.payment.update({
        where: { id: p.id },
        data: { transactionNumber },
      });
    }
    console.log(`Backfilled transactionNumber for ${paymentsMissingTxn.length} payment(s).`);

    // 2. Backfill Invoices for MemberMemberships without an Invoice
    const memberships = await tx.memberMembership.findMany({
      where: {
        invoices: { none: {} },
      },
      include: {
        payments: {
          orderBy: { receivedAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (const m of memberships) {
      const year = new Date(m.startDate).getFullYear();
      const invoiceNumber = await generateNextDocumentNumber(tx, m.gymId, 'INV', year);

      const totalCents = toCents(m.finalAmount);
      const successfulPayments = m.payments.filter((p) => p.status === 'successful');

      let allocatedTotalCents = 0;
      const allocationsToCreate: Array<{ paymentId: string; allocatedCents: number }> = [];

      for (const p of successfulPayments) {
        const remainingCents = Math.max(0, totalCents - allocatedTotalCents);
        const payCents = toCents(p.amount);
        const allocCents = Math.min(payCents, remainingCents);
        if (allocCents > 0) {
          allocationsToCreate.push({ paymentId: p.id, allocatedCents: allocCents });
          allocatedTotalCents += allocCents;
        }
      }

      let status: InvoiceStatus = InvoiceStatus.ISSUED;
      if (m.status === 'cancelled') {
        status = totalCents > 0 && allocatedTotalCents >= totalCents ? InvoiceStatus.PAID : InvoiceStatus.CANCELLED;
      } else if (allocatedTotalCents >= totalCents) {
        status = InvoiceStatus.PAID;
      } else if (allocatedTotalCents > 0) {
        status = InvoiceStatus.PARTIALLY_PAID;
      } else if (new Date(m.startDate) < today) {
        status = InvoiceStatus.OVERDUE;
      }

      const invoice = await tx.invoice.create({
        data: {
          gymId: m.gymId,
          memberId: m.memberId,
          membershipId: m.id,
          invoiceNumber,
          subtotal: m.planPriceSnapshot,
          discountAmount: m.discountAmount,
          taxRate: 0,
          taxAmount: 0,
          totalAmount: m.finalAmount,
          paidAmount: centsToDecimal(allocatedTotalCents),
          status,
          issueDate: m.startDate,
          dueDate: m.startDate,
          schemeId: m.schemeId,
          schemeNameSnapshot: m.schemeNameSnapshot,
          schemeCodeSnapshot: m.schemeCodeSnapshot,
          notes: m.notes || `Membership subscription ${m.membershipCode}`,
          createdById: m.assignedById,
          items: {
            create: [
              {
                planId: m.planId,
                description: `${m.planNameSnapshot} (${m.membershipCode})`,
                quantity: 1,
                unitPrice: m.planPriceSnapshot,
                discountAmount: m.discountAmount,
                taxAmount: 0,
                totalAmount: m.finalAmount,
              },
            ],
          },
        },
      });

      for (const alloc of allocationsToCreate) {
        await tx.paymentAllocation.create({
          data: {
            gymId: m.gymId,
            paymentId: alloc.paymentId,
            invoiceId: invoice.id,
            allocatedAmount: centsToDecimal(alloc.allocatedCents),
          },
        });
      }
    }
    console.log(`Backfilled invoices for ${memberships.length} membership(s).`);

    // 3. Backfill standalone payments (no membershipId and no allocation)
    const unallocatedPayments = await tx.payment.findMany({
      where: {
        membershipId: null,
        allocations: { none: {} },
      },
      orderBy: { receivedAt: 'asc' },
    });

    for (const p of unallocatedPayments) {
      const year = new Date(p.receivedAt).getFullYear();
      const invoiceNumber = await generateNextDocumentNumber(tx, p.gymId, 'INV', year);
      const isSuccess = p.status === 'successful';

      const invoice = await tx.invoice.create({
        data: {
          gymId: p.gymId,
          memberId: p.memberId,
          invoiceNumber,
          subtotal: p.amount,
          discountAmount: 0,
          taxRate: 0,
          taxAmount: 0,
          totalAmount: p.amount,
          paidAmount: isSuccess ? p.amount : 0,
          status: isSuccess ? InvoiceStatus.PAID : InvoiceStatus.ISSUED,
          issueDate: p.receivedAt,
          dueDate: p.receivedAt,
          notes: p.notes || 'General gym charge',
          createdById: p.recordedById,
          items: {
            create: [
              {
                description: p.notes || 'General Gym Charge',
                quantity: 1,
                unitPrice: p.amount,
                discountAmount: 0,
                taxAmount: 0,
                totalAmount: p.amount,
              },
            ],
          },
        },
      });

      if (isSuccess) {
        await tx.paymentAllocation.create({
          data: {
            gymId: p.gymId,
            paymentId: p.id,
            invoiceId: invoice.id,
            allocatedAmount: p.amount,
          },
        });
      }
    }
    console.log(`Backfilled ${unallocatedPayments.length} standalone payment(s).`);
  }, { timeout: 60000 });

  console.log('--- Billing Backfill Completed Successfully ---');
}

main()
  .catch((err) => {
    console.error('Backfill failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
