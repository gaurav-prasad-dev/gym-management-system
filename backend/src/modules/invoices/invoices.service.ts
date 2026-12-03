import { Prisma, InvoiceStatus } from '@prisma/client';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';
import { auditService } from '../audit/audit.service';
import { generateNextDocumentNumber } from '../../utils/sequences';
import { toCents, fromCents, centsToDecimal } from '../../utils/money';
import { CreateInvoiceInput, InvoiceListQuery } from './invoices.types';

export class InvoicesService {
  /**
   * Recalculates paidAmount & status for an invoice inside a transaction using row-level locking.
   */
  async recalculateInvoiceStatus(
    tx: Prisma.TransactionClient,
    invoiceId: string
  ) {
    // Acquire row-level lock on the invoice to prevent concurrent allocation races
    await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${invoiceId}::uuid FOR UPDATE`;

    const invoice = await tx.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        allocations: {
          include: {
            payment: {
              select: { status: true },
            },
          },
        },
      },
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');
    }

    const paidCents = invoice.allocations
      .filter((a) => a.payment.status === 'successful')
      .reduce((acc, a) => acc + toCents(a.allocatedAmount), 0);

    const totalCents = toCents(invoice.totalAmount);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let nextStatus = invoice.status;
    if (invoice.status !== InvoiceStatus.CANCELLED && invoice.status !== InvoiceStatus.VOID) {
      if (paidCents >= totalCents) {
        nextStatus = InvoiceStatus.PAID;
      } else if (paidCents > 0) {
        nextStatus = InvoiceStatus.PARTIALLY_PAID;
      } else if (new Date(invoice.dueDate) < today) {
        nextStatus = InvoiceStatus.OVERDUE;
      } else {
        nextStatus = InvoiceStatus.ISSUED;
      }
    }

    return tx.invoice.update({
      where: { id: invoiceId },
      data: {
        paidAmount: centsToDecimal(paidCents),
        status: nextStatus,
      },
    });
  }

  /**
   * Creates an invoice (and line items) inside a provided transaction or a new transaction.
   */
  async createInvoice(
    gymId: string,
    actorUserId: string,
    data: CreateInvoiceInput,
    ipAddress?: string,
    externalTx?: Prisma.TransactionClient
  ) {
    const run = async (tx: Prisma.TransactionClient) => {
      if (data.idempotencyKey) {
        const existing = await tx.invoice.findFirst({
          where: { gymId, idempotencyKey: data.idempotencyKey },
          include: {
            items: true,
            member: { select: { id: true, memberCode: true, fullName: true, phone: true } },
          },
        });
        if (existing) {
          return { invoice: existing, isDuplicate: true };
        }
      }

      const member = await tx.member.findFirst({
        where: { id: data.memberId, gymId },
      });
      if (!member) {
        throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
      }

      if (data.membershipId) {
        const membership = await tx.memberMembership.findFirst({
          where: { id: data.membershipId, gymId, memberId: data.memberId },
        });
        if (!membership) {
          throw new AppError('Referenced membership not found for member', 404, 'MEMBERSHIP_NOT_FOUND');
        }
      }

      const taxRate = Number(data.taxRate || 0);
      let subtotalCents = 0;
      let itemsDiscountCents = 0;
      let itemsTaxCents = 0;

      const resolvedItems: Array<{
        planId: string | null;
        description: string;
        quantity: number;
        unitPrice: Prisma.Decimal;
        discountAmount: Prisma.Decimal;
        taxAmount: Prisma.Decimal;
        totalAmount: Prisma.Decimal;
      }> = [];

      for (const item of data.items) {
        let unitPriceCents = toCents(item.unitPrice);
        let description = item.description.trim();

        if (item.planId) {
          const plan = await tx.membershipPlan.findFirst({
            where: { id: item.planId, gymId },
          });
          if (!plan) {
            throw new AppError('Referenced membership plan not found', 404, 'PLAN_NOT_FOUND');
          }
          if (unitPriceCents <= 0) {
            unitPriceCents = toCents(plan.price);
          }
          if (!description) {
            description = plan.name;
          }
        }

        const lineSubCents = unitPriceCents * item.quantity;
        const lineDiscCents = Math.min(lineSubCents, toCents(item.discountAmount || 0));
        const netBeforeTaxCents = Math.max(0, lineSubCents - lineDiscCents);
        const lineTaxCents =
          item.taxAmount !== undefined && item.taxAmount > 0
            ? toCents(item.taxAmount)
            : Math.round((netBeforeTaxCents * taxRate) / 100);
        const lineTotalCents = netBeforeTaxCents + lineTaxCents;

        subtotalCents += lineSubCents;
        itemsDiscountCents += lineDiscCents;
        itemsTaxCents += lineTaxCents;

        resolvedItems.push({
          planId: item.planId || null,
          description,
          quantity: item.quantity,
          unitPrice: centsToDecimal(unitPriceCents),
          discountAmount: centsToDecimal(lineDiscCents),
          taxAmount: centsToDecimal(lineTaxCents),
          totalAmount: centsToDecimal(lineTotalCents),
        });
      }

      const extraDiscountCents = toCents(data.discountAmount || 0);
      const totalDiscountCents = Math.min(subtotalCents, itemsDiscountCents + extraDiscountCents);

      // Recompute invoice-level tax if extra invoice discount was supplied and item tax wasn't fixed
      const netTaxableCents = Math.max(0, subtotalCents - totalDiscountCents);
      const totalTaxCents =
        extraDiscountCents > 0 && taxRate > 0
          ? Math.round((netTaxableCents * taxRate) / 100)
          : itemsTaxCents;

      const totalAmountCents = Math.max(0, netTaxableCents + totalTaxCents);

      const issueDate = data.issueDate ? new Date(data.issueDate) : new Date();
      const dueDate = data.dueDate ? new Date(data.dueDate) : new Date(issueDate);

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const dueDateNorm = new Date(dueDate);
      dueDateNorm.setHours(0, 0, 0, 0);

      let initialStatus: InvoiceStatus = InvoiceStatus.ISSUED;
      if (totalAmountCents === 0) {
        initialStatus = InvoiceStatus.PAID;
      } else if (dueDateNorm < today) {
        initialStatus = InvoiceStatus.OVERDUE;
      }

      const invoiceNumber = await generateNextDocumentNumber(
        tx,
        gymId,
        'INV',
        issueDate.getFullYear()
      );

      const invoice = await tx.invoice.create({
        data: {
          gymId,
          memberId: member.id,
          membershipId: data.membershipId || null,
          invoiceNumber,
          subtotal: centsToDecimal(subtotalCents),
          discountAmount: centsToDecimal(totalDiscountCents),
          taxRate: new Prisma.Decimal(taxRate.toFixed(2)),
          taxAmount: centsToDecimal(totalTaxCents),
          totalAmount: centsToDecimal(totalAmountCents),
          paidAmount: centsToDecimal(0),
          status: initialStatus,
          issueDate,
          dueDate,
          schemeId: data.schemeId || null,
          schemeNameSnapshot: data.schemeNameSnapshot || null,
          schemeCodeSnapshot: data.schemeCodeSnapshot || null,
          notes: data.notes?.trim() || null,
          idempotencyKey: data.idempotencyKey || null,
          createdById: actorUserId || null,
          items: {
            create: resolvedItems,
          },
        },
        include: {
          items: true,
          member: {
            select: {
              id: true,
              memberCode: true,
              fullName: true,
              phone: true,
              email: true,
            },
          },
        },
      });

      await tx.billingNotification.create({
        data: {
          gymId,
          memberId: member.id,
          invoiceId: invoice.id,
          eventType: 'INVOICE_ISSUED',
          title: `Invoice ${invoice.invoiceNumber} Issued`,
          message: `Invoice ${invoice.invoiceNumber} for ₹${fromCents(totalAmountCents).toLocaleString('en-IN')} has been issued to ${member.fullName}.`,
          status: 'queued',
          metadata: {
            invoiceNumber: invoice.invoiceNumber,
            totalAmount: fromCents(totalAmountCents),
          },
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'create_invoice',
          entityType: 'invoice',
          entityId: invoice.id,
          newValues: {
            invoiceNumber: invoice.invoiceNumber,
            memberId: member.id,
            membershipId: data.membershipId || null,
            subtotal: fromCents(subtotalCents),
            discountAmount: fromCents(totalDiscountCents),
            taxAmount: fromCents(totalTaxCents),
            totalAmount: fromCents(totalAmountCents),
          },
          ipAddress,
        },
        tx
      );

      return { invoice, isDuplicate: false };
    };

    if (externalTx) {
      return await run(externalTx);
    }
    return await prisma.$transaction(run);
  }

  async listInvoices(gymId: string, query: InvoiceListQuery) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const where: Prisma.InvoiceWhereInput = { gymId };
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (query.memberId) {
      where.memberId = query.memberId;
    }

    if (query.overdueOnly) {
      where.status = { in: [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.OVERDUE] };
      where.dueDate = { lt: today };
    } else if (query.status && query.status !== 'all') {
      if (query.status === 'unpaid') {
        where.status = { in: [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.OVERDUE] };
      } else if (query.status === 'OVERDUE') {
        where.status = { in: [InvoiceStatus.ISSUED, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.OVERDUE] };
        where.dueDate = { lt: today };
      } else {
        where.status = query.status as InvoiceStatus;
      }
    }

    if (query.startDate || query.endDate) {
      where.issueDate = {};
      if (query.startDate) {
        where.issueDate.gte = new Date(query.startDate);
      }
      if (query.endDate) {
        const end = new Date(query.endDate);
        end.setHours(23, 59, 59, 999);
        where.issueDate.lte = end;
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

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'desc';

    const [total, items] = await Promise.all([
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
              startDate: true,
              endDate: true,
            },
          },
          items: true,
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
                  amount: true,
                },
              },
            },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    const enhanced = items.map((inv) => {
      const totalCents = toCents(inv.totalAmount);
      const paidCents = toCents(inv.paidAmount);
      const outstandingCents = Math.max(0, totalCents - paidCents);
      const isOverdue =
        outstandingCents > 0 &&
        inv.status !== InvoiceStatus.CANCELLED &&
        inv.status !== InvoiceStatus.VOID &&
        new Date(inv.dueDate) < today;

      const displayStatus =
        isOverdue && (inv.status === InvoiceStatus.ISSUED || inv.status === InvoiceStatus.PARTIALLY_PAID)
          ? 'OVERDUE'
          : inv.status;

      return {
        ...inv,
        subtotal: Number(inv.subtotal),
        discountAmount: Number(inv.discountAmount),
        taxRate: Number(inv.taxRate),
        taxAmount: Number(inv.taxAmount),
        totalAmount: Number(inv.totalAmount),
        paidAmount: Number(inv.paidAmount),
        outstandingAmount: fromCents(outstandingCents),
        isOverdue,
        effectiveStatus: displayStatus,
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

  async getInvoiceById(gymId: string, invoiceId: string) {
    const invoice = await prisma.invoice.findFirst({
      where: { id: invoiceId, gymId },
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
            planPriceSnapshot: true,
            schemeNameSnapshot: true,
            schemeCodeSnapshot: true,
            startDate: true,
            endDate: true,
            status: true,
          },
        },
        createdBy: {
          select: { id: true, fullName: true },
        },
        items: {
          orderBy: { createdAt: 'asc' },
        },
        allocations: {
          include: {
            payment: {
              include: {
                recordedBy: { select: { id: true, fullName: true } },
                refunds: true,
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!invoice) {
      throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');
    }

    const totalCents = toCents(invoice.totalAmount);
    const paidCents = toCents(invoice.paidAmount);
    const outstandingCents = Math.max(0, totalCents - paidCents);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isOverdue =
      outstandingCents > 0 &&
      invoice.status !== InvoiceStatus.CANCELLED &&
      invoice.status !== InvoiceStatus.VOID &&
      new Date(invoice.dueDate) < today;

    return {
      ...invoice,
      subtotal: Number(invoice.subtotal),
      discountAmount: Number(invoice.discountAmount),
      taxRate: Number(invoice.taxRate),
      taxAmount: Number(invoice.taxAmount),
      totalAmount: Number(invoice.totalAmount),
      paidAmount: Number(invoice.paidAmount),
      outstandingAmount: fromCents(outstandingCents),
      isOverdue,
      effectiveStatus:
        isOverdue && (invoice.status === InvoiceStatus.ISSUED || invoice.status === InvoiceStatus.PARTIALLY_PAID)
          ? 'OVERDUE'
          : invoice.status,
    };
  }

  async cancelInvoice(
    gymId: string,
    invoiceId: string,
    actorUserId: string,
    reason?: string | null,
    ipAddress?: string
  ) {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${invoiceId}::uuid FOR UPDATE`;

      const invoice = await tx.invoice.findFirst({
        where: { id: invoiceId, gymId },
      });

      if (!invoice) {
        throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');
      }

      if (toCents(invoice.paidAmount) > 0) {
        throw new AppError(
          'Cannot cancel an invoice that has recorded payments. Issue a refund first.',
          400,
          'INVOICE_HAS_PAYMENTS'
        );
      }

      if (invoice.status === InvoiceStatus.CANCELLED || invoice.status === InvoiceStatus.VOID) {
        throw new AppError('Invoice is already cancelled or void', 400, 'INVOICE_ALREADY_CANCELLED');
      }

      const updated = await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          status: InvoiceStatus.CANCELLED,
          notes: reason?.trim()
            ? `${invoice.notes ? invoice.notes + ' | ' : ''}Cancelled: ${reason.trim()}`
            : invoice.notes,
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'cancel_invoice',
          entityType: 'invoice',
          entityId: invoiceId,
          oldValues: { status: invoice.status },
          newValues: { status: InvoiceStatus.CANCELLED, reason: reason || null },
          ipAddress,
        },
        tx
      );

      return updated;
    });
  }
}

export const invoicesService = new InvoicesService();
