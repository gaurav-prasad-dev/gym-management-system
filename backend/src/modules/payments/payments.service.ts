import crypto from 'crypto';
import { Prisma, InvoiceStatus, RefundMethod, RefundStatus } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';
import { auditService } from '../audit/audit.service';
import { invoicesService } from '../invoices/invoices.service';
import { generateNextDocumentNumber } from '../../utils/sequences';
import { toCents, fromCents, centsToDecimal } from '../../utils/money';
import {
  CollectPaymentInput,
  VerifyOnlinePaymentInput,
  CreateRefundInput,
  UpdateRefundStatusInput,
  PaymentListQuery,
  PendingPaymentsQuery,
  RefundListQuery,
  SplitPaymentLineInput,
} from './payments.types';

export class PaymentsService {
  private resolvePaymentDate(paymentDate?: string | null): Date {
    if (!paymentDate) return new Date();
    const todayStr = new Date().toISOString().slice(0, 10);
    if (paymentDate.slice(0, 10) === todayStr && paymentDate.length <= 10) {
      return new Date();
    }
    const parsed = new Date(paymentDate);
    if (Number.isNaN(parsed.getTime())) {
      throw new AppError('Invalid payment date', 400, 'INVALID_DATE');
    }
    return parsed;
  }

  /**
   * Collects single or split payments against one or multiple invoices inside a DB transaction.
   * Guarantees idempotency, row-level invoice locking, overpayment prevention, and atomic numbering.
   */
  async collectPayment(
    gymId: string,
    actorUserId: string,
    data: CollectPaymentInput,
    ipAddress?: string,
    externalTx?: Prisma.TransactionClient
  ) {
    const run = async (tx: Prisma.TransactionClient) => {
      // 1. Idempotency protection
      if (data.idempotencyKey) {
        const key = data.idempotencyKey.trim();
        const existingFirst = await tx.payment.findFirst({
          where: {
            gymId,
            OR: [{ idempotencyKey: key }, { idempotencyKey: `${key}:0` }],
          },
          include: {
            allocations: {
              include: {
                invoice: {
                  select: { id: true, invoiceNumber: true, totalAmount: true, paidAmount: true, status: true },
                },
              },
            },
            member: { select: { id: true, memberCode: true, fullName: true, phone: true } },
          },
        });

        if (existingFirst) {
          const allBatchPayments = existingFirst.collectionBatchId
            ? await tx.payment.findMany({
                where: { gymId, collectionBatchId: existingFirst.collectionBatchId },
                include: {
                  allocations: {
                    include: {
                      invoice: {
                        select: { id: true, invoiceNumber: true, totalAmount: true, paidAmount: true, status: true },
                      },
                    },
                  },
                  member: { select: { id: true, memberCode: true, fullName: true, phone: true } },
                },
                orderBy: { createdAt: 'asc' },
              })
            : [existingFirst];

          return {
            payments: allBatchPayments,
            primaryPayment: allBatchPayments[0],
            isDuplicate: true,
          };
        }
      }

      // 2. Verify Member
      const member = await tx.member.findFirst({
        where: { id: data.memberId, gymId },
      });
      if (!member) {
        throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
      }

      // 3. Normalize payment lines (single vs split)
      if (
        (!data.payments || data.payments.length === 0) &&
        (data.amount === undefined || data.amount <= 0 || !data.paymentMethod)
      ) {
        throw new AppError(
          'Provide either a payments array or valid amount and paymentMethod',
          400,
          'INVALID_PAYMENT_INPUT'
        );
      }

      const lines: SplitPaymentLineInput[] =
        data.payments && data.payments.length > 0
          ? data.payments
          : [
              {
                amount: Number(data.amount || 0),
                paymentMethod: data.paymentMethod!,
                transactionReference: data.transactionReference || null,
                gatewayProvider: data.gatewayProvider || null,
                gatewayOrderId: data.gatewayOrderId || null,
                notes: data.notes || null,
              },
            ];

      let totalPayingCents = 0;
      for (const line of lines) {
        const lineCents = toCents(line.amount);
        if (lineCents <= 0) {
          throw new AppError('Each payment amount must be greater than zero', 400, 'INVALID_PAYMENT_AMOUNT');
        }
        totalPayingCents += lineCents;
      }

      // 4. Resolve target invoices & allocation amounts
      let targetAllocations: Array<{ invoiceId: string; allocatedCents: number; membershipId: string | null }> = [];

      if (data.invoiceAllocations && data.invoiceAllocations.length > 0) {
        for (const alloc of data.invoiceAllocations) {
          const cents = toCents(alloc.allocatedAmount);
          if (cents <= 0) {
            throw new AppError('Allocated amount must be greater than zero', 400, 'INVALID_ALLOCATION_AMOUNT');
          }
          targetAllocations.push({ invoiceId: alloc.invoiceId, allocatedCents: cents, membershipId: null });
        }
      } else if (data.invoiceId) {
        targetAllocations.push({ invoiceId: data.invoiceId, allocatedCents: totalPayingCents, membershipId: null });
      } else if (data.membershipId) {
        const membership = await tx.memberMembership.findFirst({
          where: { id: data.membershipId, gymId, memberId: member.id },
        });
        if (!membership) {
          throw new AppError('Selected membership not found for member', 404, 'MEMBERSHIP_NOT_FOUND');
        }

        let inv = await tx.invoice.findFirst({
          where: {
            gymId,
            memberId: member.id,
            membershipId: membership.id,
            status: { notIn: [InvoiceStatus.CANCELLED, InvoiceStatus.VOID] },
          },
          orderBy: { createdAt: 'desc' },
        });

        if (!inv) {
          const created = await invoicesService.createInvoice(
            gymId,
            actorUserId,
            {
              memberId: member.id,
              membershipId: membership.id,
              issueDate: new Date(membership.startDate).toISOString().slice(0, 10),
              dueDate: new Date(membership.startDate).toISOString().slice(0, 10),
              discountAmount: Number(membership.discountAmount),
              schemeId: membership.schemeId,
              schemeNameSnapshot: membership.schemeNameSnapshot,
              schemeCodeSnapshot: membership.schemeCodeSnapshot,
              items: [
                {
                  planId: membership.planId,
                  description: `${membership.planNameSnapshot} (${membership.membershipCode})`,
                  quantity: 1,
                  unitPrice: Number(membership.planPriceSnapshot),
                  discountAmount: Number(membership.discountAmount),
                },
              ],
            },
            ipAddress,
            tx
          );
          inv = created.invoice;
        }

        targetAllocations.push({
          invoiceId: inv.id,
          allocatedCents: totalPayingCents,
          membershipId: membership.id,
        });
      } else if (data.allowGeneralInvoice) {
        const created = await invoicesService.createInvoice(
          gymId,
          actorUserId,
          {
            memberId: member.id,
            notes: data.notes || 'General gym charge',
            items: [
              {
                description: data.notes?.trim() || 'General Gym Charge',
                quantity: 1,
                unitPrice: fromCents(totalPayingCents),
              },
            ],
          },
          ipAddress,
          tx
        );
        targetAllocations.push({
          invoiceId: created.invoice.id,
          allocatedCents: totalPayingCents,
          membershipId: null,
        });
      } else {
        throw new AppError(
          'An invoice or membership must be selected to collect payment',
          400,
          'INVOICE_REQUIRED'
        );
      }

      // Verify total allocated equals total payment amount
      const totalAllocatedCents = targetAllocations.reduce((sum, a) => sum + a.allocatedCents, 0);
      if (totalAllocatedCents !== totalPayingCents) {
        throw new AppError(
          `Payment total (₹${fromCents(totalPayingCents)}) must equal total allocated amount (₹${fromCents(totalAllocatedCents)})`,
          400,
          'ALLOCATION_MISMATCH'
        );
      }

      // 5. Lock target invoices in deterministic ID order to avoid deadlocks and validate outstanding balance
      const sortedInvoiceIds = [...new Set(targetAllocations.map((a) => a.invoiceId))].sort();
      const lockedInvoices = new Map<
        string,
        { id: string; invoiceNumber: string; membershipId: string | null; outstandingCents: number; status: InvoiceStatus }
      >();

      for (const invId of sortedInvoiceIds) {
        await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${invId}::uuid FOR UPDATE`;

        const inv = await tx.invoice.findFirst({
          where: { id: invId, gymId, memberId: member.id },
        });
        if (!inv) {
          throw new AppError('Selected invoice not found for this member', 404, 'INVOICE_NOT_FOUND');
        }
        if (inv.status === InvoiceStatus.CANCELLED || inv.status === InvoiceStatus.VOID) {
          throw new AppError(
            `Cannot collect payment against ${inv.status.toLowerCase()} invoice ${inv.invoiceNumber}`,
            400,
            'INVOICE_NOT_PAYABLE'
          );
        }

        const outstandingCents = Math.max(0, toCents(inv.totalAmount) - toCents(inv.paidAmount));
        lockedInvoices.set(invId, {
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          membershipId: inv.membershipId,
          outstandingCents,
          status: inv.status,
        });
      }

      // Sum allocations per invoice and ensure no overpayment
      const requestedPerInvoice = new Map<string, number>();
      for (const t of targetAllocations) {
        requestedPerInvoice.set(t.invoiceId, (requestedPerInvoice.get(t.invoiceId) || 0) + t.allocatedCents);
        const invInfo = lockedInvoices.get(t.invoiceId)!;
        t.membershipId = invInfo.membershipId;
      }

      for (const [invId, reqCents] of requestedPerInvoice.entries()) {
        const invInfo = lockedInvoices.get(invId)!;
        if (invInfo.outstandingCents <= 0) {
          throw new AppError(
            `Invoice ${invInfo.invoiceNumber} is already fully paid`,
            400,
            'INVOICE_ALREADY_PAID'
          );
        }
        if (reqCents > invInfo.outstandingCents) {
          throw new AppError(
            `Payment amount (₹${fromCents(reqCents)}) exceeds outstanding balance (₹${fromCents(invInfo.outstandingCents)}) for invoice ${invInfo.invoiceNumber}`,
            400,
            'OVERPAYMENT_NOT_ALLOWED'
          );
        }
      }

      // 6. Create individual Payment records & PaymentAllocation rows
      const receivedAt = this.resolvePaymentDate(data.paymentDate);
      const docYear = receivedAt.getFullYear();
      const collectionBatchId = lines.length > 1 ? crypto.randomUUID() : null;

      // Mutable queue of invoice targets to distribute payment lines cleanly
      const allocationQueue = targetAllocations.map((t) => ({ ...t }));
      let queueIdx = 0;

      const createdPayments = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const lineCents = toCents(line.amount);
        const receiptNumber = await generateNextDocumentNumber(tx, gymId, 'REC', docYear);
        const transactionNumber = await generateNextDocumentNumber(tx, gymId, 'TXN', docYear);

        // Security rule: online gateway payments start as 'pending' and cannot be marked 'successful' without server verification
        const isOnline = line.paymentMethod === 'online';
        const status = isOnline ? 'pending' : 'successful';

        const lineIdemKey = data.idempotencyKey
          ? lines.length > 1
            ? `${data.idempotencyKey.trim()}:${i}`
            : data.idempotencyKey.trim()
          : null;

        // Allocate this line across the remaining invoice queue
        let remainingLineCents = lineCents;
        const lineAllocations: Array<{ invoiceId: string; allocatedCents: number; membershipId: string | null }> = [];

        while (remainingLineCents > 0 && queueIdx < allocationQueue.length) {
          const currentTarget = allocationQueue[queueIdx];
          const takeCents = Math.min(remainingLineCents, currentTarget.allocatedCents);
          if (takeCents > 0) {
            lineAllocations.push({
              invoiceId: currentTarget.invoiceId,
              allocatedCents: takeCents,
              membershipId: currentTarget.membershipId,
            });
            remainingLineCents -= takeCents;
            currentTarget.allocatedCents -= takeCents;
          }
          if (currentTarget.allocatedCents <= 0) {
            queueIdx++;
          }
        }

        const primaryMembershipId = lineAllocations[0]?.membershipId || data.membershipId || null;

        const payment = await tx.payment.create({
          data: {
            gymId,
            memberId: member.id,
            membershipId: primaryMembershipId,
            receiptNumber,
            transactionNumber,
            collectionBatchId,
            amount: centsToDecimal(lineCents),
            paymentMethod: line.paymentMethod,
            transactionReference: line.transactionReference?.trim() || null,
            status,
            gatewayProvider: isOnline ? line.gatewayProvider?.trim() || 'pending_gateway' : null,
            gatewayOrderId: isOnline ? line.gatewayOrderId?.trim() || null : null,
            gatewayVerified: false,
            idempotencyKey: lineIdemKey,
            receivedAt,
            recordedById: actorUserId || null,
            notes: line.notes?.trim() || data.notes?.trim() || null,
          },
        });

        for (const alloc of lineAllocations) {
          await tx.paymentAllocation.create({
            data: {
              gymId,
              paymentId: payment.id,
              invoiceId: alloc.invoiceId,
              allocatedAmount: centsToDecimal(alloc.allocatedCents),
            },
          });
        }

        if (status === 'successful') {
          await tx.billingNotification.create({
            data: {
              gymId,
              memberId: member.id,
              invoiceId: lineAllocations[0]?.invoiceId || null,
              paymentId: payment.id,
              eventType: 'PAYMENT_CONFIRMED',
              title: `Payment Received (${payment.receiptNumber})`,
              message: `Received ₹${fromCents(lineCents).toLocaleString('en-IN')} via ${line.paymentMethod.toUpperCase()} from ${member.fullName}.`,
              status: 'queued',
              metadata: {
                receiptNumber: payment.receiptNumber,
                transactionNumber: payment.transactionNumber,
                amount: fromCents(lineCents),
                method: line.paymentMethod,
              },
            },
          });
        }

        await auditService.log(
          {
            gymId,
            userId: actorUserId,
            action: isOnline ? 'initiate_online_payment' : 'collect_payment',
            entityType: 'payment',
            entityId: payment.id,
            newValues: {
              transactionNumber: payment.transactionNumber,
              receiptNumber: payment.receiptNumber,
              memberId: member.id,
              amount: fromCents(lineCents),
              paymentMethod: line.paymentMethod,
              status,
              collectionBatchId,
              invoices: lineAllocations.map((a) => ({
                invoiceId: a.invoiceId,
                allocatedAmount: fromCents(a.allocatedCents),
              })),
            },
            ipAddress,
          },
          tx
        );

        createdPayments.push(payment);
      }

      // 7. Recalculate paidAmount & status for every affected invoice
      const updatedInvoices = [];
      for (const invId of sortedInvoiceIds) {
        const updatedInv = await invoicesService.recalculateInvoiceStatus(tx, invId);
        updatedInvoices.push(updatedInv);
      }

      // Fetch hydrated payments with allocations
      const hydratedPayments = await tx.payment.findMany({
        where: { id: { in: createdPayments.map((p) => p.id) } },
        include: {
          member: { select: { id: true, memberCode: true, fullName: true, phone: true, email: true } },
          allocations: {
            include: {
              invoice: {
                select: { id: true, invoiceNumber: true, totalAmount: true, paidAmount: true, status: true },
              },
            },
          },
          recordedBy: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: 'asc' },
      });

      return {
        payments: hydratedPayments,
        primaryPayment: hydratedPayments[0],
        invoices: updatedInvoices,
        isDuplicate: false,
      };
    };

    if (externalTx) {
      return await run(externalTx);
    }
    return await prisma.$transaction(run);
  }

  /**
   * Server-side confirmation/failure for pending online gateway payments.
   */
  async verifyOnlinePayment(
    gymId: string,
    paymentId: string,
    actorUserId: string,
    data: VerifyOnlinePaymentInput,
    ipAddress?: string
  ) {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;

      const payment = await tx.payment.findFirst({
        where: { id: paymentId, gymId },
        include: {
          allocations: true,
          member: { select: { id: true, fullName: true } },
        },
      });

      if (!payment) {
        throw new AppError('Payment transaction not found', 404, 'PAYMENT_NOT_FOUND');
      }

      if (payment.status !== 'pending') {
        throw new AppError(
          `Only pending payments can be verified (current status: ${payment.status})`,
          400,
          'INVALID_PAYMENT_STATE'
        );
      }

      if (data.status === 'successful') {
        if (!data.gatewayPaymentId && !data.transactionReference) {
          throw new AppError(
            'Gateway payment ID or verified transaction reference is required to confirm online payment',
            400,
            'GATEWAY_VERIFICATION_REQUIRED'
          );
        }

        // Lock allocated invoices and ensure confirming won't cause overpayment
        const invoiceIds = payment.allocations.map((a) => a.invoiceId).sort();
        for (const invId of invoiceIds) {
          await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${invId}::uuid FOR UPDATE`;
          const inv = await tx.invoice.findUnique({ where: { id: invId } });
          if (!inv) throw new AppError('Allocated invoice not found', 404, 'INVOICE_NOT_FOUND');

          const alloc = payment.allocations.find((a) => a.invoiceId === invId)!;
          const remainingCents = Math.max(0, toCents(inv.totalAmount) - toCents(inv.paidAmount));
          if (toCents(alloc.allocatedAmount) > remainingCents) {
            throw new AppError(
              `Cannot verify payment: invoice ${inv.invoiceNumber} remaining balance (₹${fromCents(remainingCents)}) is less than allocated amount`,
              409,
              'OVERPAYMENT_CONFLICT'
            );
          }
        }
      }

      const updated = await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: data.status,
          gatewayVerified: data.status === 'successful',
          gatewayPaymentId: data.gatewayPaymentId?.trim() || payment.gatewayPaymentId,
          gatewayOrderId: data.gatewayOrderId?.trim() || payment.gatewayOrderId,
          transactionReference: data.transactionReference?.trim() || payment.transactionReference,
          notes: data.notes?.trim()
            ? `${payment.notes ? payment.notes + ' | ' : ''}${data.notes.trim()}`
            : payment.notes,
        },
      });

      for (const alloc of payment.allocations) {
        await invoicesService.recalculateInvoiceStatus(tx, alloc.invoiceId);
      }

      if (data.status === 'successful') {
        await tx.billingNotification.create({
          data: {
            gymId,
            memberId: payment.memberId,
            invoiceId: payment.allocations[0]?.invoiceId || null,
            paymentId: payment.id,
            eventType: 'PAYMENT_CONFIRMED',
            title: `Online Payment Verified (${payment.receiptNumber})`,
            message: `Online payment of ₹${Number(payment.amount).toLocaleString('en-IN')} from ${payment.member.fullName} has been verified.`,
            status: 'queued',
          },
        });
      }

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: data.status === 'successful' ? 'verify_online_payment' : 'fail_online_payment',
          entityType: 'payment',
          entityId: paymentId,
          oldValues: { status: payment.status, gatewayVerified: payment.gatewayVerified },
          newValues: {
            status: data.status,
            gatewayVerified: data.status === 'successful',
            gatewayPaymentId: data.gatewayPaymentId || null,
          },
          ipAddress,
        },
        tx
      );

      return updated;
    });
  }

  /**
   * Payment Dashboard KPIs, Charts & Recent Transactions (100% live DB queries).
   */
  async getDashboardStats(gymId: string) {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

    const fourteenDaysAgo = new Date(startOfToday);
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);

    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1, 0, 0, 0, 0);

    const [
      allTimeSuccessAgg,
      todaySuccessAgg,
      monthSuccessAgg,
      refundCompletedAgg,
      unpaidInvoices,
      allInvoices,
      methodGroups,
      recentPayments,
      dailyPayments,
      monthlyPayments,
      monthlyRefunds,
      pendingCount,
      failedCount,
    ] = await Promise.all([
      prisma.payment.aggregate({
        where: { gymId, status: 'successful' },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.payment.aggregate({
        where: { gymId, status: 'successful', receivedAt: { gte: startOfToday } },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.payment.aggregate({
        where: { gymId, status: 'successful', receivedAt: { gte: startOfMonth } },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.refund.aggregate({
        where: { gymId, refundStatus: RefundStatus.COMPLETED },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.invoice.findMany({
        where: {
          gymId,
          status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.OVERDUE] },
        },
        select: { id: true, totalAmount: true, paidAmount: true, dueDate: true, status: true },
      }),
      prisma.invoice.findMany({
        where: { gymId, status: { notIn: [InvoiceStatus.CANCELLED, InvoiceStatus.VOID] } },
        select: { status: true, totalAmount: true, paidAmount: true, dueDate: true },
      }),
      prisma.payment.groupBy({
        by: ['paymentMethod'],
        where: { gymId, status: 'successful' },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.payment.findMany({
        where: { gymId },
        include: {
          member: { select: { id: true, memberCode: true, fullName: true } },
          allocations: {
            include: {
              invoice: { select: { id: true, invoiceNumber: true } },
            },
          },
          refunds: {
            where: { refundStatus: RefundStatus.COMPLETED },
            select: { amount: true },
          },
        },
        orderBy: { receivedAt: 'desc' },
        take: 8,
      }),
      prisma.payment.findMany({
        where: { gymId, status: 'successful', receivedAt: { gte: fourteenDaysAgo } },
        select: { amount: true, receivedAt: true },
      }),
      prisma.payment.findMany({
        where: { gymId, status: 'successful', receivedAt: { gte: sixMonthsAgo } },
        select: { amount: true, receivedAt: true },
      }),
      prisma.refund.findMany({
        where: { gymId, refundStatus: RefundStatus.COMPLETED, refundDate: { gte: sixMonthsAgo } },
        select: { amount: true, refundDate: true },
      }),
      prisma.payment.count({ where: { gymId, status: 'pending' } }),
      prisma.payment.count({ where: { gymId, status: 'failed' } }),
    ]);

    const totalCollectionCents = toCents(allTimeSuccessAgg._sum.amount || 0);
    const todayCollectionCents = toCents(todaySuccessAgg._sum.amount || 0);
    const monthlyCollectionCents = toCents(monthSuccessAgg._sum.amount || 0);
    const totalRefundCents = toCents(refundCompletedAgg._sum.amount || 0);
    const netCollectionCents = totalCollectionCents - totalRefundCents;

    let totalOutstandingCents = 0;
    let overdueInvoicesCount = 0;
    for (const inv of unpaidInvoices) {
      const rem = Math.max(0, toCents(inv.totalAmount) - toCents(inv.paidAmount));
      totalOutstandingCents += rem;
      if (rem > 0 && new Date(inv.dueDate) < startOfToday) {
        overdueInvoicesCount++;
      }
    }

    // Build 14-day daily collection series
    const dailyMap = new Map<string, { date: string; label: string; amountCents: number; count: number }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(startOfToday);
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      dailyMap.set(key, { date: key, label, amountCents: 0, count: 0 });
    }
    for (const p of dailyPayments) {
      const d = new Date(p.receivedAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.amountCents += toCents(p.amount);
        bucket.count += 1;
      }
    }

    // Build 6-month revenue trend
    const monthlyMap = new Map<
      string,
      { month: string; label: string; grossCents: number; refundCents: number }
    >();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      monthlyMap.set(key, { month: key, label, grossCents: 0, refundCents: 0 });
    }
    for (const p of monthlyPayments) {
      const d = new Date(p.receivedAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = monthlyMap.get(key);
      if (bucket) bucket.grossCents += toCents(p.amount);
    }
    for (const r of monthlyRefunds) {
      const d = new Date(r.refundDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = monthlyMap.get(key);
      if (bucket) bucket.refundCents += toCents(r.amount);
    }

    // Paid vs Pending invoice summary
    let paidInvoicesCount = 0;
    let paidInvoicesAmountCents = 0;
    let pendingInvoicesCount = 0;
    let pendingInvoicesBalanceCents = 0;
    let overdueBalanceCents = 0;

    for (const inv of allInvoices) {
      const tot = toCents(inv.totalAmount);
      const paid = toCents(inv.paidAmount);
      const rem = Math.max(0, tot - paid);
      if (inv.status === InvoiceStatus.PAID || rem === 0) {
        paidInvoicesCount++;
        paidInvoicesAmountCents += tot;
      } else {
        pendingInvoicesCount++;
        pendingInvoicesBalanceCents += rem;
        if (new Date(inv.dueDate) < startOfToday) {
          overdueBalanceCents += rem;
        }
      }
    }

    return {
      kpis: {
        totalCollection: fromCents(totalCollectionCents),
        netCollection: fromCents(netCollectionCents),
        todayCollection: fromCents(todayCollectionCents),
        todayTransactions: todaySuccessAgg._count.id,
        monthlyCollection: fromCents(monthlyCollectionCents),
        monthlyTransactions: monthSuccessAgg._count.id,
        totalOutstanding: fromCents(totalOutstandingCents),
        pendingInvoicesCount: unpaidInvoices.length,
        overdueInvoicesCount,
        totalRefundAmount: fromCents(totalRefundCents),
        refundCount: refundCompletedAgg._count.id,
        transactionCount: allTimeSuccessAgg._count.id,
        pendingGatewayCount: pendingCount,
        failedTransactionsCount: failedCount,
      },
      charts: {
        dailyCollection: Array.from(dailyMap.values()).map((d) => ({
          date: d.date,
          label: d.label,
          amount: fromCents(d.amountCents),
          count: d.count,
        })),
        monthlyRevenue: Array.from(monthlyMap.values()).map((m) => ({
          month: m.month,
          label: m.label,
          grossCollection: fromCents(m.grossCents),
          refunds: fromCents(m.refundCents),
          netRevenue: fromCents(m.grossCents - m.refundCents),
        })),
        methodDistribution: methodGroups.map((g) => ({
          method: g.paymentMethod,
          count: g._count.id,
          amount: fromCents(toCents(g._sum.amount || 0)),
        })),
        invoiceSplit: {
          paidCount: paidInvoicesCount,
          paidAmount: fromCents(paidInvoicesAmountCents),
          pendingCount: pendingInvoicesCount,
          pendingAmount: fromCents(pendingInvoicesBalanceCents),
          overdueCount: overdueInvoicesCount,
          overdueAmount: fromCents(overdueBalanceCents),
        },
      },
      recentTransactions: recentPayments.map((p) => {
        const refundedCents = p.refunds.reduce((s, r) => s + toCents(r.amount), 0);
        return {
          id: p.id,
          transactionNumber: p.transactionNumber || p.receiptNumber,
          receiptNumber: p.receiptNumber,
          memberId: p.member.id,
          memberCode: p.member.memberCode,
          memberName: p.member.fullName,
          invoiceNumbers: p.allocations.map((a) => a.invoice.invoiceNumber),
          amount: Number(p.amount),
          refundedAmount: fromCents(refundedCents),
          paymentMethod: p.paymentMethod,
          status: p.status,
          transactionReference: p.transactionReference,
          receivedAt: p.receivedAt,
        };
      }),
    };
  }

  /**
   * Paginated list of payment transactions with search, method, status, and date filters.
   */
  async listPayments(gymId: string, query: PaymentListQuery) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const where: Prisma.PaymentWhereInput = { gymId };

    if (query.memberId) {
      where.memberId = query.memberId;
    }

    if (query.paymentMethod && query.paymentMethod !== 'all') {
      where.paymentMethod = query.paymentMethod;
    }

    if (query.status && query.status !== 'all') {
      where.status = query.status;
    }

    if (query.startDate || query.endDate) {
      where.receivedAt = {};
      if (query.startDate) {
        where.receivedAt.gte = new Date(query.startDate);
      }
      if (query.endDate) {
        const end = new Date(query.endDate);
        end.setHours(23, 59, 59, 999);
        where.receivedAt.lte = end;
      }
    }

    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { transactionNumber: { contains: s, mode: 'insensitive' } },
        { receiptNumber: { contains: s, mode: 'insensitive' } },
        { transactionReference: { contains: s, mode: 'insensitive' } },
        { member: { fullName: { contains: s, mode: 'insensitive' } } },
        { member: { memberCode: { contains: s, mode: 'insensitive' } } },
        { member: { phone: { contains: s } } },
        {
          allocations: {
            some: {
              invoice: {
                invoiceNumber: { contains: s, mode: 'insensitive' },
              },
            },
          },
        },
      ];
    }

    const sortBy = query.sortBy || 'receivedAt';
    const sortOrder = query.sortOrder || 'desc';

    const [total, items] = await Promise.all([
      prisma.payment.count({ where }),
      prisma.payment.findMany({
        where,
        include: {
          member: {
            select: {
              id: true,
              memberCode: true,
              fullName: true,
              phone: true,
              email: true,
            },
          },
          membership: {
            select: {
              id: true,
              membershipCode: true,
              planNameSnapshot: true,
            },
          },
          recordedBy: {
            select: { id: true, fullName: true },
          },
          allocations: {
            include: {
              invoice: {
                select: {
                  id: true,
                  invoiceNumber: true,
                  totalAmount: true,
                  paidAmount: true,
                  status: true,
                },
              },
            },
          },
          refunds: {
            orderBy: { refundDate: 'desc' },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    const enhanced = items.map((p) => {
      const completedRefundCents = p.refunds
        .filter((r) => r.refundStatus === RefundStatus.COMPLETED)
        .reduce((acc, r) => acc + toCents(r.amount), 0);
      const pendingRefundCents = p.refunds
        .filter((r) => r.refundStatus === RefundStatus.PENDING)
        .reduce((acc, r) => acc + toCents(r.amount), 0);
      const amountCents = toCents(p.amount);
      const refundableCents =
        p.status === 'successful'
          ? Math.max(0, amountCents - completedRefundCents - pendingRefundCents)
          : 0;

      return {
        ...p,
        transactionNumber: p.transactionNumber || p.receiptNumber,
        amount: Number(p.amount),
        refundedAmount: fromCents(completedRefundCents),
        pendingRefundAmount: fromCents(pendingRefundCents),
        refundableAmount: fromCents(refundableCents),
      };
    });

    return {
      items: enhanced,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Detailed view of a single payment transaction including invoice allocations & refunds.
   */
  async getPaymentById(gymId: string, paymentId: string) {
    const payment = await prisma.payment.findFirst({
      where: { id: paymentId, gymId },
      include: {
        gym: {
          select: {
            id: true,
            name: true,
            code: true,
            email: true,
            phone: true,
            address: true,
            city: true,
            state: true,
            pincode: true,
          },
        },
        member: {
          select: {
            id: true,
            memberCode: true,
            fullName: true,
            phone: true,
            email: true,
            address: true,
            city: true,
            state: true,
            pincode: true,
          },
        },
        membership: {
          select: {
            id: true,
            membershipCode: true,
            planNameSnapshot: true,
            startDate: true,
            endDate: true,
          },
        },
        recordedBy: { select: { id: true, fullName: true } },
        allocations: {
          include: {
            invoice: {
              include: {
                items: true,
              },
            },
          },
        },
        refunds: {
          include: {
            createdBy: { select: { id: true, fullName: true } },
          },
          orderBy: { refundDate: 'desc' },
        },
      },
    });

    if (!payment) {
      throw new AppError('Payment transaction not found', 404, 'PAYMENT_NOT_FOUND');
    }

    const completedRefundCents = payment.refunds
      .filter((r) => r.refundStatus === RefundStatus.COMPLETED)
      .reduce((acc, r) => acc + toCents(r.amount), 0);
    const pendingRefundCents = payment.refunds
      .filter((r) => r.refundStatus === RefundStatus.PENDING)
      .reduce((acc, r) => acc + toCents(r.amount), 0);
    const refundableCents =
      payment.status === 'successful'
        ? Math.max(0, toCents(payment.amount) - completedRefundCents - pendingRefundCents)
        : 0;

    return {
      ...payment,
      transactionNumber: payment.transactionNumber || payment.receiptNumber,
      amount: Number(payment.amount),
      refundedAmount: fromCents(completedRefundCents),
      pendingRefundAmount: fromCents(pendingRefundCents),
      refundableAmount: fromCents(refundableCents),
    };
  }

  /**
   * Receipt payload for viewing/printing/downloading receipt document.
   */
  async getPaymentReceipt(gymId: string, paymentId: string) {
    const payment = await this.getPaymentById(gymId, paymentId);
    return {
      receiptNumber: payment.receiptNumber,
      transactionNumber: payment.transactionNumber,
      paymentDate: payment.receivedAt,
      paymentMethod: payment.paymentMethod,
      amountReceived: payment.amount,
      status: payment.status,
      transactionReference: payment.transactionReference,
      notes: payment.notes,
      collectedBy: payment.recordedBy?.fullName || 'Front Desk',
      gym: payment.gym,
      member: payment.member,
      invoices: payment.allocations.map((a) => ({
        invoiceId: a.invoice.id,
        invoiceNumber: a.invoice.invoiceNumber,
        allocatedAmount: Number(a.allocatedAmount),
        invoiceTotal: Number(a.invoice.totalAmount),
        invoicePaidAmount: Number(a.invoice.paidAmount),
        invoiceStatus: a.invoice.status,
      })),
      refundedAmount: payment.refundedAmount,
    };
  }

  /**
   * Lists all invoices with outstanding balances (Pending & Overdue Payments).
   */
  async getPendingPayments(gymId: string, query: PendingPaymentsQuery) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const where: Prisma.InvoiceWhereInput = {
      gymId,
      status: { in: [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.OVERDUE] },
    };

    if (query.overdueOnly) {
      where.dueDate = { lt: today };
    } else if (query.status && query.status !== 'all') {
      if (query.status === 'OVERDUE') {
        where.dueDate = { lt: today };
      } else {
        where.status = query.status as InvoiceStatus;
      }
    }

    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { invoiceNumber: { contains: s, mode: 'insensitive' } },
        { member: { fullName: { contains: s, mode: 'insensitive' } } },
        { member: { memberCode: { contains: s, mode: 'insensitive' } } },
        { member: { phone: { contains: s } } },
      ];
    }

    const sortBy = query.sortBy || 'dueDate';
    const sortOrder = query.sortOrder || 'asc';

    const [total, invoices] = await Promise.all([
      prisma.invoice.count({ where }),
      prisma.invoice.findMany({
        where,
        include: {
          member: {
            select: {
              id: true,
              memberCode: true,
              fullName: true,
              phone: true,
              email: true,
            },
          },
          membership: {
            select: {
              id: true,
              membershipCode: true,
              planNameSnapshot: true,
            },
          },
          allocations: {
            include: {
              payment: {
                select: {
                  id: true,
                  receiptNumber: true,
                  transactionNumber: true,
                  amount: true,
                  paymentMethod: true,
                  status: true,
                  receivedAt: true,
                  transactionReference: true,
                },
              },
            },
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    const items = invoices
      .map((inv) => {
        const totalCents = toCents(inv.totalAmount);
        const paidCents = toCents(inv.paidAmount);
        const outstandingCents = Math.max(0, totalCents - paidCents);
        const due = new Date(inv.dueDate);
        due.setHours(0, 0, 0, 0);
        const isOverdue = outstandingCents > 0 && due < today;
        const overdueDays = isOverdue
          ? Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24))
          : 0;

        return {
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          issueDate: inv.issueDate,
          dueDate: inv.dueDate,
          totalAmount: Number(inv.totalAmount),
          paidAmount: Number(inv.paidAmount),
          outstandingAmount: fromCents(outstandingCents),
          status: isOverdue ? 'OVERDUE' : inv.status,
          rawStatus: inv.status,
          isOverdue,
          overdueDays,
          member: inv.member,
          membership: inv.membership,
          previousPayments: inv.allocations.map((a) => ({
            id: a.payment.id,
            receiptNumber: a.payment.receiptNumber,
            transactionNumber: a.payment.transactionNumber || a.payment.receiptNumber,
            allocatedAmount: Number(a.allocatedAmount),
            paymentMethod: a.payment.paymentMethod,
            status: a.payment.status,
            receivedAt: a.payment.receivedAt,
          })),
        };
      })
      .filter((item) => item.outstandingAmount > 0);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Member payment & invoice history + outstanding balances.
   */
  async getMemberBillingHistory(gymId: string, memberId: string) {
    const member = await prisma.member.findFirst({
      where: { id: memberId, gymId },
      select: { id: true, memberCode: true, fullName: true, phone: true, email: true },
    });
    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    const [invoices, payments, refunds] = await Promise.all([
      prisma.invoice.findMany({
        where: { gymId, memberId },
        include: {
          items: true,
          membership: {
            select: { id: true, membershipCode: true, planNameSnapshot: true },
          },
          allocations: {
            include: {
              payment: {
                select: {
                  id: true,
                  receiptNumber: true,
                  transactionNumber: true,
                  paymentMethod: true,
                  status: true,
                  receivedAt: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.payment.findMany({
        where: { gymId, memberId },
        include: {
          allocations: {
            include: { invoice: { select: { id: true, invoiceNumber: true } } },
          },
          refunds: true,
          recordedBy: { select: { id: true, fullName: true } },
        },
        orderBy: { receivedAt: 'desc' },
      }),
      prisma.refund.findMany({
        where: { gymId, payment: { memberId } },
        include: {
          payment: { select: { id: true, receiptNumber: true, transactionNumber: true } },
        },
        orderBy: { refundDate: 'desc' },
      }),
    ]);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const totalBilledCents = invoices
      .filter((i) => i.status !== InvoiceStatus.CANCELLED && i.status !== InvoiceStatus.VOID)
      .reduce((acc, i) => acc + toCents(i.totalAmount), 0);

    const totalPaidCents = payments
      .filter((p) => p.status === 'successful')
      .reduce((acc, p) => acc + toCents(p.amount), 0);

    const totalRefundedCents = refunds
      .filter((r) => r.refundStatus === RefundStatus.COMPLETED)
      .reduce((acc, r) => acc + toCents(r.amount), 0);

    const outstandingCents = invoices
      .filter((i) => i.status !== InvoiceStatus.CANCELLED && i.status !== InvoiceStatus.VOID)
      .reduce((acc, i) => acc + Math.max(0, toCents(i.totalAmount) - toCents(i.paidAmount)), 0);

    return {
      member,
      summary: {
        totalBilled: fromCents(totalBilledCents),
        totalPaid: fromCents(totalPaidCents),
        totalRefunded: fromCents(totalRefundedCents),
        netPaid: fromCents(totalPaidCents - totalRefundedCents),
        outstandingBalance: fromCents(outstandingCents),
      },
      invoices: invoices.map((inv) => {
        const outCents = Math.max(0, toCents(inv.totalAmount) - toCents(inv.paidAmount));
        const isOverdue =
          outCents > 0 &&
          inv.status !== InvoiceStatus.CANCELLED &&
          inv.status !== InvoiceStatus.VOID &&
          new Date(inv.dueDate) < today;
        return {
          ...inv,
          totalAmount: Number(inv.totalAmount),
          paidAmount: Number(inv.paidAmount),
          outstandingAmount: fromCents(outCents),
          isOverdue,
          effectiveStatus: isOverdue ? 'OVERDUE' : inv.status,
        };
      }),
      payments: payments.map((p) => ({
        ...p,
        transactionNumber: p.transactionNumber || p.receiptNumber,
        amount: Number(p.amount),
      })),
      refunds: refunds.map((r) => ({
        ...r,
        amount: Number(r.amount),
      })),
    };
  }

  /**
   * Creates a full or partial refund against an existing successful payment.
   * Original payment record is never mutated or deleted.
   */
  async createRefund(
    gymId: string,
    paymentId: string,
    actorUserId: string,
    data: CreateRefundInput,
    ipAddress?: string
  ) {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM payments WHERE id = ${paymentId}::uuid FOR UPDATE`;

      const payment = await tx.payment.findFirst({
        where: { id: paymentId, gymId },
        include: {
          member: { select: { id: true, fullName: true } },
          refunds: true,
        },
      });

      if (!payment) {
        throw new AppError('Original payment transaction not found', 404, 'PAYMENT_NOT_FOUND');
      }

      if (payment.status !== 'successful') {
        throw new AppError(
          'Only successful payments can be refunded',
          400,
          'PAYMENT_NOT_REFUNDABLE'
        );
      }

      const refundCents = toCents(data.amount);
      if (refundCents <= 0) {
        throw new AppError('Refund amount must be greater than zero', 400, 'INVALID_REFUND_AMOUNT');
      }

      const committedRefundCents = payment.refunds
        .filter((r) => r.refundStatus === RefundStatus.COMPLETED || r.refundStatus === RefundStatus.PENDING)
        .reduce((sum, r) => sum + toCents(r.amount), 0);

      const originalCents = toCents(payment.amount);
      const refundableCents = Math.max(0, originalCents - committedRefundCents);

      if (refundCents > refundableCents) {
        throw new AppError(
          `Refund amount (₹${fromCents(refundCents)}) exceeds refundable balance (₹${fromCents(refundableCents)})`,
          400,
          'REFUND_EXCEEDS_REFUNDABLE_AMOUNT'
        );
      }

      const refundDate = data.refundDate ? new Date(data.refundDate) : new Date();
      const refundNumber = await generateNextDocumentNumber(
        tx,
        gymId,
        'REF',
        refundDate.getFullYear()
      );

      const refund = await tx.refund.create({
        data: {
          gymId,
          paymentId: payment.id,
          refundNumber,
          amount: centsToDecimal(refundCents),
          reason: data.reason.trim(),
          refundMethod: (data.refundMethod || 'CASH') as RefundMethod,
          refundStatus: (data.refundStatus || 'COMPLETED') as RefundStatus,
          referenceNumber: data.referenceNumber?.trim() || null,
          refundDate,
          createdById: actorUserId || null,
        },
        include: {
          payment: {
            select: {
              id: true,
              receiptNumber: true,
              transactionNumber: true,
              amount: true,
              paymentMethod: true,
              member: { select: { id: true, memberCode: true, fullName: true } },
            },
          },
          createdBy: { select: { id: true, fullName: true } },
        },
      });

      await tx.billingNotification.create({
        data: {
          gymId,
          memberId: payment.memberId,
          paymentId: payment.id,
          eventType: 'REFUND_PROCESSED',
          title: `Refund ${refund.refundNumber} (${refund.refundStatus})`,
          message: `Refund of ₹${fromCents(refundCents).toLocaleString('en-IN')} recorded against ${payment.receiptNumber} for ${payment.member.fullName}.`,
          status: 'queued',
          metadata: {
            refundNumber: refund.refundNumber,
            paymentReceipt: payment.receiptNumber,
            amount: fromCents(refundCents),
            refundStatus: refund.refundStatus,
          },
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'create_refund',
          entityType: 'refund',
          entityId: refund.id,
          newValues: {
            refundNumber: refund.refundNumber,
            paymentId: payment.id,
            receiptNumber: payment.receiptNumber,
            amount: fromCents(refundCents),
            refundMethod: refund.refundMethod,
            refundStatus: refund.refundStatus,
            reason: refund.reason,
          },
          ipAddress,
        },
        tx
      );

      return refund;
    });
  }

  async listRefunds(gymId: string, query: RefundListQuery) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const where: Prisma.RefundWhereInput = { gymId };

    if (query.refundStatus && query.refundStatus !== 'all') {
      where.refundStatus = query.refundStatus as RefundStatus;
    }

    if (query.refundMethod && query.refundMethod !== 'all') {
      where.refundMethod = query.refundMethod as RefundMethod;
    }

    if (query.startDate || query.endDate) {
      where.refundDate = {};
      if (query.startDate) where.refundDate.gte = new Date(query.startDate);
      if (query.endDate) {
        const end = new Date(query.endDate);
        end.setHours(23, 59, 59, 999);
        where.refundDate.lte = end;
      }
    }

    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { refundNumber: { contains: s, mode: 'insensitive' } },
        { reason: { contains: s, mode: 'insensitive' } },
        { payment: { receiptNumber: { contains: s, mode: 'insensitive' } } },
        { payment: { transactionNumber: { contains: s, mode: 'insensitive' } } },
        { payment: { member: { fullName: { contains: s, mode: 'insensitive' } } } },
        { payment: { member: { memberCode: { contains: s, mode: 'insensitive' } } } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.refund.count({ where }),
      prisma.refund.findMany({
        where,
        include: {
          payment: {
            select: {
              id: true,
              receiptNumber: true,
              transactionNumber: true,
              amount: true,
              paymentMethod: true,
              receivedAt: true,
              member: {
                select: {
                  id: true,
                  memberCode: true,
                  fullName: true,
                  phone: true,
                },
              },
              allocations: {
                include: {
                  invoice: { select: { id: true, invoiceNumber: true } },
                },
              },
            },
          },
          createdBy: { select: { id: true, fullName: true } },
        },
        orderBy: { refundDate: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return {
      items: items.map((r) => ({
        ...r,
        amount: Number(r.amount),
        payment: {
          ...r.payment,
          transactionNumber: r.payment.transactionNumber || r.payment.receiptNumber,
          amount: Number(r.payment.amount),
        },
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getPaymentRefunds(gymId: string, paymentId: string) {
    const payment = await prisma.payment.findFirst({
      where: { id: paymentId, gymId },
      select: { id: true },
    });
    if (!payment) {
      throw new AppError('Payment not found', 404, 'PAYMENT_NOT_FOUND');
    }

    const refunds = await prisma.refund.findMany({
      where: { gymId, paymentId },
      include: {
        createdBy: { select: { id: true, fullName: true } },
      },
      orderBy: { refundDate: 'desc' },
    });

    return refunds.map((r) => ({ ...r, amount: Number(r.amount) }));
  }

  async updateRefundStatus(
    gymId: string,
    refundId: string,
    actorUserId: string,
    data: UpdateRefundStatusInput,
    ipAddress?: string
  ) {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM refunds WHERE id = ${refundId}::uuid FOR UPDATE`;

      const refund = await tx.refund.findFirst({
        where: { id: refundId, gymId },
      });
      if (!refund) {
        throw new AppError('Refund record not found', 404, 'REFUND_NOT_FOUND');
      }

      if (refund.refundStatus !== RefundStatus.PENDING) {
        throw new AppError(
          `Only PENDING refunds can be updated (current status: ${refund.refundStatus})`,
          400,
          'INVALID_REFUND_TRANSITION'
        );
      }

      const updated = await tx.refund.update({
        where: { id: refundId },
        data: {
          refundStatus: data.refundStatus as RefundStatus,
          referenceNumber: data.referenceNumber?.trim() || refund.referenceNumber,
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'update_refund_status',
          entityType: 'refund',
          entityId: refundId,
          oldValues: { refundStatus: refund.refundStatus },
          newValues: { refundStatus: data.refundStatus, referenceNumber: data.referenceNumber || null },
          ipAddress,
        },
        tx
      );

      return updated;
    });
  }

  /**
   * Records an outstanding payment reminder notification event & audit trail.
   */
  async sendPaymentReminder(
    gymId: string,
    invoiceId: string,
    actorUserId: string,
    ipAddress?: string
  ) {
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, gymId },
      include: {
        member: { select: { id: true, fullName: true, phone: true, email: true } },
      },
    });
    if (!invoice) {
      throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');
    }

    const outstandingCents = Math.max(0, toCents(invoice.totalAmount) - toCents(invoice.paidAmount));
    if (outstandingCents <= 0) {
      throw new AppError('Invoice has no outstanding balance', 400, 'INVOICE_ALREADY_PAID');
    }

    const notification = await prisma.billingNotification.create({
      data: {
        gymId,
        memberId: invoice.memberId,
        invoiceId: invoice.id,
        eventType: 'PAYMENT_REMINDER',
        title: `Payment Reminder for ${invoice.invoiceNumber}`,
        message: `Reminder queued for ${invoice.member.fullName} (${invoice.member.phone}): Outstanding balance ₹${fromCents(outstandingCents).toLocaleString('en-IN')}.`,
        status: 'queued',
        metadata: {
          invoiceNumber: invoice.invoiceNumber,
          outstandingAmount: fromCents(outstandingCents),
          phone: invoice.member.phone,
        },
      },
    });

    await auditService.log({
      gymId,
      userId: actorUserId,
      action: 'send_payment_reminder',
      entityType: 'invoice',
      entityId: invoice.id,
      newValues: { notificationId: notification.id, outstandingAmount: fromCents(outstandingCents) },
      ipAddress,
    });

    return notification;
  }

  async getNotifications(gymId: string, limit: number = 20) {
    return prisma.billingNotification.findMany({
      where: { gymId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}

export const paymentsService = new PaymentsService();
