import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';
import { auditService } from '../audit/audit.service';
import { invoicesService } from '../invoices/invoices.service';
import { paymentsService } from '../payments/payments.service';
import { toCents, fromCents } from '../../utils/money';
import {
  CreatePlanInput,
  UpdatePlanInput,
  AssignMembershipInput,
  MasterCreateMembershipInput,
  CreateSchemeInput,
  UpdateSchemeInput,
  FreezeMembershipInput,
  UnfreezeMembershipInput,
  RenewMembershipInput,
  ChangePlanInput,
  SubscriptionsQuery,
  MembershipStatsResponse,
} from './memberships.types';

export class MembershipsService {
  private async generateNextMembershipCode(gymId: string): Promise<string> {
    const year = new Date().getFullYear();
    const count = await prisma.memberMembership.count({ where: { gymId } });
    const sequence = String(count + 1).padStart(4, '0');
    return `MEMB-${year}-${sequence}`;
  }

  private async generateNextReceiptNumber(gymId: string): Promise<string> {
    const year = new Date().getFullYear();
    const count = await prisma.payment.count({ where: { gymId } });
    const sequence = String(count + 1).padStart(4, '0');
    return `REC-${year}-${sequence}`;
  }

  async getStats(gymId: string): Promise<MembershipStatsResponse> {
    const now = new Date();
    const nextWeek = new Date();
    nextWeek.setDate(now.getDate() + 7);

    const [totalPlans, activeSubscriptions, expiringSoon, revenueAggregate, refundAggregate] = await Promise.all([
      prisma.membershipPlan.count({
        where: { gymId, status: 'active' },
      }),
      prisma.memberMembership.count({
        where: {
          gymId,
          status: 'active',
          endDate: { gte: now },
        },
      }),
      prisma.memberMembership.count({
        where: {
          gymId,
          status: 'active',
          endDate: { gte: now, lte: nextWeek },
        },
      }),
      prisma.payment.aggregate({
        where: {
          gymId,
          status: 'successful',
        },
        _sum: {
          amount: true,
        },
      }),
      prisma.refund.aggregate({
        where: {
          gymId,
          refundStatus: 'COMPLETED',
        },
        _sum: {
          amount: true,
        },
      }),
    ]);

    const netRevenueCents =
      toCents(revenueAggregate._sum.amount || 0) - toCents(refundAggregate._sum.amount || 0);

    return {
      totalPlans,
      activeSubscriptions,
      expiringSoon,
      totalRevenue: fromCents(netRevenueCents),
    };
  }

  async getPlans(gymId: string) {
    const plans = await prisma.membershipPlan.findMany({
      where: { gymId },
      include: {
        _count: {
          select: {
            memberships: {
              where: { status: 'active' },
            },
          },
        },
      },
      orderBy: { price: 'asc' },
    });

    return plans.map((p) => ({
      ...p,
      activeMembersCount: p._count.memberships,
    }));
  }

  async getPlanById(gymId: string, planId: string) {
    const plan = await prisma.membershipPlan.findFirst({
      where: { id: planId, gymId },
      include: {
        _count: {
          select: {
            memberships: {
              where: { status: 'active' },
            },
          },
        },
      },
    });

    if (!plan) {
      throw new AppError('Membership plan not found', 404, 'PLAN_NOT_FOUND');
    }

    return {
      ...plan,
      activeMembersCount: plan._count.memberships,
    };
  }

  async createPlan(gymId: string, actorUserId: string, data: CreatePlanInput, ipAddress?: string) {
    const existing = await prisma.membershipPlan.findFirst({
      where: {
        gymId,
        name: { equals: data.name.trim(), mode: 'insensitive' },
      },
    });

    if (existing) {
      throw new AppError(
        `A membership plan named '${data.name.trim()}' already exists in your gym`,
        409,
        'DUPLICATE_PLAN'
      );
    }

    const plan = await prisma.$transaction(async (tx) => {
      const created = await tx.membershipPlan.create({
        data: {
          gymId,
          name: data.name.trim(),
          description: data.description?.trim() || null,
          durationValue: data.durationValue,
          durationUnit: data.durationUnit,
          price: data.price,
          status: 'active',
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'create_membership_plan',
          entityType: 'membership_plan',
          entityId: created.id,
          newValues: {
            name: created.name,
            price: created.price,
            duration: `${created.durationValue} ${created.durationUnit}`,
          },
          ipAddress,
        },
        tx
      );

      return created;
    });

    return plan;
  }

  async updatePlan(
    gymId: string,
    planId: string,
    actorUserId: string,
    data: UpdatePlanInput,
    ipAddress?: string
  ) {
    const plan = await prisma.membershipPlan.findFirst({
      where: { id: planId, gymId },
    });

    if (!plan) {
      throw new AppError('Membership plan not found', 404, 'PLAN_NOT_FOUND');
    }

    if (data.name && data.name.trim().toLowerCase() !== plan.name.toLowerCase()) {
      const duplicate = await prisma.membershipPlan.findFirst({
        where: {
          gymId,
          name: { equals: data.name.trim(), mode: 'insensitive' },
          id: { not: planId },
        },
      });

      if (duplicate) {
        throw new AppError(
          `Another membership plan named '${data.name.trim()}' already exists`,
          409,
          'DUPLICATE_PLAN'
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.membershipPlan.update({
        where: { id: planId },
        data: {
          name: data.name ? data.name.trim() : undefined,
          description: data.description !== undefined ? data.description?.trim() || null : undefined,
          durationValue: data.durationValue !== undefined ? data.durationValue : undefined,
          durationUnit: data.durationUnit !== undefined ? data.durationUnit : undefined,
          price: data.price !== undefined ? data.price : undefined,
          status: data.status !== undefined ? data.status : undefined,
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'update_membership_plan',
          entityType: 'membership_plan',
          entityId: planId,
          oldValues: { name: plan.name, price: plan.price },
          newValues: data,
          ipAddress,
        },
        tx
      );

      return res;
    });

    return updated;
  }

  async deletePlan(gymId: string, planId: string, actorUserId: string, ipAddress?: string) {
    const plan = await prisma.membershipPlan.findFirst({
      where: { id: planId, gymId },
      include: {
        _count: {
          select: {
            memberships: true,
          },
        },
      },
    });

    if (!plan) {
      throw new AppError('Membership plan not found', 404, 'PLAN_NOT_FOUND');
    }

    if (plan._count.memberships > 0) {
      throw new AppError(
        'Cannot delete a membership plan with existing member subscriptions. Deactivate the plan instead.',
        409,
        'PLAN_HAS_SUBSCRIPTIONS'
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.membershipPlan.delete({
        where: { id: planId },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'delete_membership_plan',
          entityType: 'membership_plan',
          entityId: planId,
          oldValues: {
            name: plan.name,
            price: plan.price,
            durationValue: plan.durationValue,
            durationUnit: plan.durationUnit,
            status: plan.status,
          },
          ipAddress,
        },
        tx
      );
    });

    return { id: planId, deleted: true };
  }

  async getSubscriptions(gymId: string, query: SubscriptionsQuery) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const whereClause: any = {
      gymId,
    };

    if (query.status && query.status !== 'all') {
      if (query.status === 'active') {
        whereClause.status = 'active';
        whereClause.endDate = { gte: new Date() };
      } else if (query.status === 'expired') {
        whereClause.OR = [
          { status: 'expired' },
          { endDate: { lt: new Date() } },
        ];
      } else {
        whereClause.status = query.status;
      }
    }

    if (query.planId) {
      whereClause.planId = query.planId;
    }

    if (query.search) {
      const search = query.search.trim();
      whereClause.OR = [
        { membershipCode: { contains: search, mode: 'insensitive' } },
        { planNameSnapshot: { contains: search, mode: 'insensitive' } },
        { member: { fullName: { contains: search, mode: 'insensitive' } } },
        { member: { memberCode: { contains: search, mode: 'insensitive' } } },
        { member: { phone: { contains: search } } },
      ];
    }

    const orderBy: any = {};
    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'desc';
    orderBy[sortBy] = sortOrder;

    const [total, items] = await Promise.all([
      prisma.memberMembership.count({ where: whereClause }),
      prisma.memberMembership.findMany({
        where: whereClause,
        include: {
          member: {
            select: {
              id: true,
              memberCode: true,
              fullName: true,
              phone: true,
              city: true,
              status: true,
              profileImage: true,
            },
          },
          plan: {
            select: {
              id: true,
              name: true,
              durationValue: true,
              durationUnit: true,
            },
          },
          assignedBy: {
            select: {
              id: true,
              fullName: true,
            },
          },
          payments: {
            select: {
              id: true,
              amount: true,
              status: true,
            },
          },
          invoices: {
            select: {
              id: true,
              invoiceNumber: true,
              status: true,
              totalAmount: true,
              paidAmount: true,
            },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
    ]);

    // Enhance with payment & invoice totals
    const enhancedItems = items.map((item) => {
      const latestInvoice = item.invoices[0] || null;
      const paid = latestInvoice
        ? Number(latestInvoice.paidAmount)
        : item.payments
            .filter((p) => p.status === 'successful')
            .reduce((sum, p) => sum + Number(p.amount), 0);
      const finalAmt = latestInvoice ? Number(latestInvoice.totalAmount) : Number(item.finalAmount);
      const isExpired = item.status === 'expired' || new Date(item.endDate) < new Date();
      return {
        ...item,
        invoiceId: latestInvoice?.id || null,
        invoiceNumber: latestInvoice?.invoiceNumber || null,
        invoiceStatus: latestInvoice?.status || null,
        totalPaid: paid,
        pendingAmount: Math.max(0, fromCents(toCents(finalAmt) - toCents(paid))),
        isExpired,
      };
    });

    return {
      items: enhancedItems,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async assignMembership(
    gymId: string,
    actorUserId: string,
    data: AssignMembershipInput,
    ipAddress?: string
  ) {
    const member = await prisma.member.findFirst({
      where: { id: data.memberId, gymId },
    });
    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    const plan = await prisma.membershipPlan.findFirst({
      where: { id: data.planId, gymId },
    });
    if (!plan) {
      throw new AppError('Membership plan not found', 404, 'PLAN_NOT_FOUND');
    }

    const startDate = new Date(data.startDate);
    let endDate: Date;
    if (data.endDate) {
      endDate = new Date(data.endDate);
    } else {
      endDate = new Date(startDate);
      if (plan.durationUnit === 'months') {
        endDate.setMonth(endDate.getMonth() + plan.durationValue);
      } else if (plan.durationUnit === 'years') {
        endDate.setFullYear(endDate.getFullYear() + plan.durationValue);
      } else {
        endDate.setDate(endDate.getDate() + plan.durationValue);
      }
    }

    const discountAmount = data.discountAmount || 0;
    const finalAmount =
      data.finalAmount !== undefined ? data.finalAmount : Math.max(0, Number(plan.price) - discountAmount);

    const membershipCode = await this.generateNextMembershipCode(gymId);

    const result = await prisma.$transaction(async (tx) => {
      if (data.idempotencyKey) {
        const existingInv = await tx.invoice.findFirst({
          where: { gymId, idempotencyKey: data.idempotencyKey },
          include: {
            membership: true,
            allocations: { include: { payment: true } },
          },
        });
        if (existingInv?.membership) {
          return {
            membership: existingInv.membership,
            invoice: existingInv,
            payment: existingInv.allocations[0]?.payment || null,
          };
        }
      }

      const membership = await tx.memberMembership.create({
        data: {
          gymId,
          memberId: member.id,
          planId: plan.id,
          membershipCode,
          startDate,
          endDate,
          planNameSnapshot: plan.name,
          planPriceSnapshot: plan.price,
          finalAmount,
          discountAmount,
          status: 'active',
          assignedById: actorUserId || null,
        },
      });

      const invResult = await invoicesService.createInvoice(
        gymId,
        actorUserId,
        {
          memberId: member.id,
          membershipId: membership.id,
          issueDate: startDate.toISOString().slice(0, 10),
          dueDate: startDate.toISOString().slice(0, 10),
          notes: data.notes || `Invoice for ${plan.name} (${membership.membershipCode})`,
          idempotencyKey: data.idempotencyKey || null,
          items: [
            {
              planId: plan.id,
              description: `${plan.name} (${membership.membershipCode})`,
              quantity: 1,
              unitPrice: Number(plan.price),
              discountAmount: Math.max(0, Number(plan.price) - finalAmount),
            },
          ],
        },
        ipAddress,
        tx
      );

      let payment = null;
      if (data.initialPaymentAmount && data.initialPaymentAmount > 0) {
        const paidAmt = Math.min(finalAmount, Number(data.initialPaymentAmount));
        if (paidAmt > 0) {
          const collected = await paymentsService.collectPayment(
            gymId,
            actorUserId,
            {
              memberId: member.id,
              invoiceId: invResult.invoice.id,
              amount: paidAmt,
              paymentMethod: data.initialPaymentMethod || 'cash',
              transactionReference: data.paymentReference || null,
              notes: data.notes || 'Initial payment at membership creation',
            },
            ipAddress,
            tx
          );
          payment = collected.primaryPayment;
        }
      }

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'assign_membership_plan',
          entityType: 'member_membership',
          entityId: membership.id,
          newValues: {
            memberCode: member.memberCode,
            membershipCode: membership.membershipCode,
            invoiceNumber: invResult.invoice.invoiceNumber,
            planName: plan.name,
            originalPrice: plan.price,
            discountAmount,
            finalAmount,
            startDate,
            endDate,
            initialPayment: payment ? payment.amount : 0,
          },
          ipAddress,
        },
        tx
      );

      return { membership, invoice: invResult.invoice, payment };
    });

    return result;
  }

  // =========================================================================
  // SCHEMES & OFFERS MASTER
  // =========================================================================
  async getSchemes(gymId: string, query?: { status?: string; search?: string }) {
    const where: any = { gymId };
    if (query?.status && query.status !== 'all') {
      where.status = query.status;
    }
    if (query?.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { code: { contains: s, mode: 'insensitive' } },
        { description: { contains: s, mode: 'insensitive' } },
      ];
    }
    return await prisma.membershipScheme.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async getSchemeById(gymId: string, schemeId: string) {
    const scheme = await prisma.membershipScheme.findFirst({
      where: { id: schemeId, gymId },
      include: {
        _count: {
          select: { memberships: true },
        },
      },
    });
    if (!scheme) {
      throw new AppError('Membership scheme not found', 404, 'SCHEME_NOT_FOUND');
    }
    return scheme;
  }

  async createScheme(gymId: string, actorUserId: string, data: CreateSchemeInput, ipAddress?: string) {
    const existing = await prisma.membershipScheme.findFirst({
      where: {
        gymId,
        code: { equals: data.code.trim().toUpperCase() },
      },
    });
    if (existing) {
      throw new AppError(`A scheme with code '${data.code.trim().toUpperCase()}' already exists`, 409, 'DUPLICATE_SCHEME_CODE');
    }
    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (start > end) {
      throw new AppError('Scheme start date cannot be after end date', 400, 'INVALID_DATES');
    }

    const scheme = await prisma.$transaction(async (tx) => {
      const created = await tx.membershipScheme.create({
        data: {
          gymId,
          name: data.name.trim(),
          code: data.code.trim().toUpperCase(),
          description: data.description?.trim() || null,
          discountType: data.discountType,
          discountValue: data.discountValue,
          startDate: start,
          endDate: end,
          usageLimit: data.usageLimit || null,
          memberEligibility: data.memberEligibility || 'all',
          applicablePlanIds: data.applicablePlanIds || [],
          status: data.status || 'active',
          createdById: actorUserId || null,
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'create_membership_scheme',
          entityType: 'membership_scheme',
          entityId: created.id,
          newValues: { name: created.name, code: created.code, discountValue: created.discountValue },
          ipAddress,
        },
        tx
      );
      return created;
    });

    return scheme;
  }

  async updateScheme(gymId: string, schemeId: string, actorUserId: string, data: UpdateSchemeInput, ipAddress?: string) {
    const scheme = await prisma.membershipScheme.findFirst({
      where: { id: schemeId, gymId },
    });
    if (!scheme) {
      throw new AppError('Membership scheme not found', 404, 'SCHEME_NOT_FOUND');
    }
    if (data.code && data.code.trim().toUpperCase() !== scheme.code) {
      const duplicate = await prisma.membershipScheme.findFirst({
        where: {
          gymId,
          code: { equals: data.code.trim().toUpperCase() },
          id: { not: schemeId },
        },
      });
      if (duplicate) {
        throw new AppError(`Another scheme with code '${data.code.trim().toUpperCase()}' already exists`, 409, 'DUPLICATE_SCHEME_CODE');
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.membershipScheme.update({
        where: { id: schemeId },
        data: {
          name: data.name ? data.name.trim() : undefined,
          code: data.code ? data.code.trim().toUpperCase() : undefined,
          description: data.description !== undefined ? data.description?.trim() || null : undefined,
          discountType: data.discountType !== undefined ? data.discountType : undefined,
          discountValue: data.discountValue !== undefined ? data.discountValue : undefined,
          startDate: data.startDate ? new Date(data.startDate) : undefined,
          endDate: data.endDate ? new Date(data.endDate) : undefined,
          usageLimit: data.usageLimit !== undefined ? data.usageLimit : undefined,
          memberEligibility: data.memberEligibility !== undefined ? data.memberEligibility : undefined,
          applicablePlanIds: data.applicablePlanIds !== undefined ? data.applicablePlanIds : undefined,
          status: data.status !== undefined ? data.status : undefined,
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'update_membership_scheme',
          entityType: 'membership_scheme',
          entityId: schemeId,
          oldValues: { name: scheme.name, code: scheme.code, status: scheme.status },
          newValues: data,
          ipAddress,
        },
        tx
      );
      return res;
    });

    return updated;
  }

  async updateSchemeStatus(gymId: string, schemeId: string, status: 'active' | 'inactive', actorUserId: string, ipAddress?: string) {
    return await this.updateScheme(gymId, schemeId, actorUserId, { status }, ipAddress);
  }

  async getApplicableSchemes(gymId: string, { memberId, planId }: { memberId?: string | null; planId: string }) {
    const plan = await prisma.membershipPlan.findFirst({
      where: { id: planId, gymId, status: 'active' },
    });
    if (!plan) {
      throw new AppError('Plan not found or inactive', 404, 'PLAN_NOT_FOUND');
    }

    let isNewMember = true;
    if (memberId) {
      const count = await prisma.memberMembership.count({
        where: { gymId, memberId },
      });
      isNewMember = count === 0;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const activeSchemes = await prisma.membershipScheme.findMany({
      where: {
        gymId,
        status: 'active',
        startDate: { lte: new Date() },
        endDate: { gte: today },
      },
    });

    const eligibleSchemes = activeSchemes.filter((scheme) => {
      if (scheme.usageLimit !== null && scheme.usedCount >= scheme.usageLimit) {
        return false;
      }
      if (scheme.applicablePlanIds.length > 0 && !scheme.applicablePlanIds.includes(planId)) {
        return false;
      }
      if (scheme.memberEligibility === 'new_members' && !isNewMember) {
        return false;
      }
      if (scheme.memberEligibility === 'existing_members' && isNewMember) {
        return false;
      }
      return true;
    });

    const planPrice = Number(plan.price);
    return eligibleSchemes.map((scheme) => {
      const val = Number(scheme.discountValue);
      let calculatedDiscount = 0;
      if (scheme.discountType === 'fixed_amount') {
        calculatedDiscount = Math.min(planPrice, val);
      } else if (scheme.discountType === 'percentage') {
        calculatedDiscount = Math.round((planPrice * val) / 100);
      } else if (scheme.discountType === 'special_price') {
        calculatedDiscount = Math.max(0, planPrice - val);
      }
      const finalPrice = Math.max(0, planPrice - calculatedDiscount);
      return {
        id: scheme.id,
        name: scheme.name,
        code: scheme.code,
        description: scheme.description,
        discountType: scheme.discountType,
        discountValue: Number(scheme.discountValue),
        calculatedDiscount,
        finalPrice,
        originalPrice: planPrice,
        startDate: scheme.startDate,
        endDate: scheme.endDate,
        memberEligibility: scheme.memberEligibility,
      };
    });
  }

  // =========================================================================
  // ENHANCED MASTER ENROLLMENT ENGINE
  // =========================================================================
  async masterCreateMembership(
    gymId: string,
    actorUserId: string,
    data: MasterCreateMembershipInput,
    ipAddress?: string
  ) {
    return await prisma.$transaction(async (tx) => {
      if (data.idempotencyKey) {
        const existingInv = await tx.invoice.findFirst({
          where: { gymId, idempotencyKey: data.idempotencyKey },
          include: {
            membership: { include: { plan: true } },
            allocations: { include: { payment: true } },
          },
        });
        if (existingInv?.membership) {
          return {
            plan: existingInv.membership.plan,
            membership: existingInv.membership,
            invoice: existingInv,
            payment: existingInv.allocations[0]?.payment || null,
          };
        }
      }

      let resolvedPlan: any = null;

      // 1. Resolve or create the membership plan
      if (data.planSelectionMode === 'custom' && data.newPlan) {
        if (data.newPlan.saveAsTemplate !== false) {
          const existing = await tx.membershipPlan.findFirst({
            where: {
              gymId,
              name: { equals: data.newPlan.name.trim(), mode: 'insensitive' },
            },
          });

          if (existing) {
            resolvedPlan = existing;
          } else {
            resolvedPlan = await tx.membershipPlan.create({
              data: {
                gymId,
                name: data.newPlan.name.trim(),
                description: data.newPlan.description?.trim() || null,
                durationValue: data.newPlan.durationValue,
                durationUnit: data.newPlan.durationUnit,
                price: data.newPlan.price,
                status: 'active',
              },
            });

            await auditService.log(
              {
                gymId,
                userId: actorUserId,
                action: 'create_membership_plan',
                entityType: 'membership_plan',
                entityId: resolvedPlan.id,
                newValues: {
                  name: resolvedPlan.name,
                  price: resolvedPlan.price,
                  duration: `${resolvedPlan.durationValue} ${resolvedPlan.durationUnit}`,
                },
                ipAddress,
              },
              tx
            );
          }
        } else {
          resolvedPlan = await tx.membershipPlan.create({
            data: {
              gymId,
              name: data.newPlan.name.trim(),
              description: data.newPlan.description?.trim() || null,
              durationValue: data.newPlan.durationValue,
              durationUnit: data.newPlan.durationUnit,
              price: data.newPlan.price,
              status: 'active',
            },
          });
        }
      } else if (data.planId) {
        resolvedPlan = await tx.membershipPlan.findFirst({
          where: { id: data.planId, gymId },
        });

        if (!resolvedPlan) {
          throw new AppError('Selected membership plan not found', 404, 'PLAN_NOT_FOUND');
        }
      } else {
        throw new AppError('Please select or specify a membership plan', 400, 'PLAN_REQUIRED');
      }

      // 2. Member assignment & enrollment
      let membership: any = null;
      let invoice: any = null;
      let payment: any = null;

      if (data.assignToMember && data.memberId) {
        const member = await tx.member.findFirst({
          where: { id: data.memberId, gymId },
        });

        if (!member) {
          throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
        }

        // Active membership check (detect duplicate unless renewal / stacked)
        const activeMemberships = await tx.memberMembership.findMany({
          where: {
            gymId,
            memberId: member.id,
            status: { in: ['active', 'frozen'] },
            endDate: { gte: new Date() },
          },
          orderBy: { endDate: 'desc' },
        });

        const hasActive = activeMemberships.length > 0;
        const latestActive = activeMemberships[0];

        // Start date resolution:
        let startDate: Date;
        if (data.renewalPolicy === 'after_expiry' && hasActive) {
          startDate = new Date(latestActive.endDate);
          startDate.setDate(startDate.getDate() + 1);
        } else if (data.startDate) {
          startDate = new Date(data.startDate);
        } else {
          startDate = new Date();
        }

        // Calculate End Date
        let endDate: Date;
        if (data.endDate) {
          endDate = new Date(data.endDate);
        } else {
          endDate = new Date(startDate);
          if (resolvedPlan.durationUnit === 'months') {
            endDate.setMonth(endDate.getMonth() + resolvedPlan.durationValue);
          } else if (resolvedPlan.durationUnit === 'years') {
            endDate.setFullYear(endDate.getFullYear() + resolvedPlan.durationValue);
          } else {
            endDate.setDate(endDate.getDate() + resolvedPlan.durationValue);
          }
        }

        const originalPrice = Number(resolvedPlan.price);

        // 3. Scheme Validation & Recalculation
        let scheme: any = null;
        let schemeDiscountAmount = 0;

        if (data.schemeId) {
          scheme = await tx.membershipScheme.findFirst({
            where: { id: data.schemeId, gymId },
          });

          if (!scheme || scheme.status !== 'active') {
            throw new AppError('Selected scheme is inactive or invalid', 400, 'INVALID_SCHEME');
          }

          const now = new Date();
          const today = new Date();
          today.setHours(0, 0, 0, 0);

          if (scheme.startDate > now || scheme.endDate < today) {
            throw new AppError('Selected scheme has expired or is not yet active', 400, 'SCHEME_EXPIRED');
          }

          if (scheme.usageLimit !== null && scheme.usedCount >= scheme.usageLimit) {
            throw new AppError('Selected scheme usage limit has been exhausted', 400, 'SCHEME_LIMIT_REACHED');
          }

          if (scheme.applicablePlanIds.length > 0 && !scheme.applicablePlanIds.includes(resolvedPlan.id)) {
            throw new AppError('Selected scheme is not applicable to this membership plan', 400, 'SCHEME_PLAN_MISMATCH');
          }

          const isNew = activeMemberships.length === 0;
          if (scheme.memberEligibility === 'new_members' && !isNew) {
            throw new AppError('This scheme is only available for new members', 400, 'SCHEME_ELIGIBILITY_ERROR');
          }
          if (scheme.memberEligibility === 'existing_members' && isNew) {
            throw new AppError('This scheme is only available for existing members', 400, 'SCHEME_ELIGIBILITY_ERROR');
          }

          const val = Number(scheme.discountValue);
          if (scheme.discountType === 'fixed_amount') {
            schemeDiscountAmount = Math.min(originalPrice, val);
          } else if (scheme.discountType === 'percentage') {
            schemeDiscountAmount = Math.round((originalPrice * val) / 100);
          } else if (scheme.discountType === 'special_price') {
            schemeDiscountAmount = Math.max(0, originalPrice - val);
          }

          // Increment scheme usage count
          await tx.membershipScheme.update({
            where: { id: scheme.id },
            data: { usedCount: { increment: 1 } },
          });
        }

        // 4. Manual Discount & Final Price Calculation
        const manualDiscountAmount = Number(data.manualDiscountAmount || 0);
        const totalDiscount = schemeDiscountAmount + manualDiscountAmount;
        const finalAmount = Math.max(0, originalPrice - totalDiscount);

        const membershipCode = await this.generateNextMembershipCode(gymId);

        membership = await tx.memberMembership.create({
          data: {
            gymId,
            memberId: member.id,
            planId: resolvedPlan.id,
            schemeId: scheme ? scheme.id : null,
            membershipCode,
            startDate,
            endDate,
            originalEndDate: endDate,
            planNameSnapshot: resolvedPlan.name,
            planPriceSnapshot: resolvedPlan.price,
            schemeNameSnapshot: scheme ? scheme.name : null,
            schemeCodeSnapshot: scheme ? scheme.code : null,
            schemeDiscountAmount,
            manualDiscountAmount,
            discountAmount: totalDiscount,
            finalAmount,
            status: 'active',
            notes: data.notes?.trim() || null,
            assignedById: actorUserId || null,
          },
        });

        // 5. Invoice & Payment Record (inside the same transaction)
        const invResult = await invoicesService.createInvoice(
          gymId,
          actorUserId,
          {
            memberId: member.id,
            membershipId: membership.id,
            issueDate: startDate.toISOString().slice(0, 10),
            dueDate: startDate.toISOString().slice(0, 10),
            schemeId: scheme ? scheme.id : null,
            schemeNameSnapshot: scheme ? scheme.name : null,
            schemeCodeSnapshot: scheme ? scheme.code : null,
            notes: data.notes?.trim() || `Enrollment invoice for ${resolvedPlan.name}`,
            idempotencyKey: data.idempotencyKey || null,
            items: [
              {
                planId: resolvedPlan.id,
                description: `${resolvedPlan.name} (${membership.membershipCode})`,
                quantity: 1,
                unitPrice: originalPrice,
                discountAmount: Math.min(originalPrice, totalDiscount),
              },
            ],
          },
          ipAddress,
          tx
        );
        invoice = invResult.invoice;

        if (data.initialPaymentAmount && data.initialPaymentAmount > 0) {
          const paidAmt = Math.min(finalAmount, Number(data.initialPaymentAmount));
          if (paidAmt > 0) {
            const collected = await paymentsService.collectPayment(
              gymId,
              actorUserId,
              {
                memberId: member.id,
                invoiceId: invoice.id,
                amount: paidAmt,
                paymentMethod: data.initialPaymentMethod || 'cash',
                transactionReference: data.paymentReference?.trim() || null,
                notes: data.notes?.trim() || 'Initial payment at membership enrollment',
              },
              ipAddress,
              tx
            );
            payment = collected.primaryPayment;
          }
        }

        await auditService.log(
          {
            gymId,
            userId: actorUserId,
            action: 'master_create_membership',
            entityType: 'member_membership',
            entityId: membership.id,
            newValues: {
              memberId: member.id,
              memberCode: member.memberCode,
              invoiceNumber: invoice.invoiceNumber,
              planName: resolvedPlan.name,
              finalAmount,
              schemeDiscountAmount,
              manualDiscountAmount,
              initialPaid: payment ? payment.amount : 0,
            },
            ipAddress,
          },
          tx
        );
      }

      return {
        plan: resolvedPlan,
        membership,
        invoice,
        payment,
      };
    });
  }

  // =========================================================================
  // MEMBERSHIP LIFECYCLE: FREEZE & UNFREEZE
  // =========================================================================
  async freezeMembership(
    gymId: string,
    membershipId: string,
    actorUserId: string,
    data: FreezeMembershipInput,
    ipAddress?: string
  ) {
    const membership = await prisma.memberMembership.findFirst({
      where: { id: membershipId, gymId },
    });
    if (!membership) {
      throw new AppError('Membership not found', 404, 'MEMBERSHIP_NOT_FOUND');
    }
    if (membership.status !== 'active') {
      throw new AppError('Only active memberships can be frozen', 400, 'MEMBERSHIP_NOT_ACTIVE');
    }

    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    if (start > end) {
      throw new AppError('Freeze start date cannot be after end date', 400, 'INVALID_DATES');
    }

    // Check existing active freeze
    const existingFreeze = await prisma.membershipFreezePeriod.findFirst({
      where: {
        membershipId,
        gymId,
        status: 'active',
      },
    });
    if (existingFreeze) {
      throw new AppError('Membership is already frozen', 400, 'ALREADY_FROZEN');
    }

    const result = await prisma.$transaction(async (tx) => {
      const freeze = await tx.membershipFreezePeriod.create({
        data: {
          gymId,
          membershipId,
          startDate: start,
          endDate: end,
          reason: data.reason?.trim() || null,
          status: 'active',
          createdById: actorUserId || null,
        },
      });

      await tx.memberMembership.update({
        where: { id: membershipId },
        data: { status: 'frozen' },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'freeze_membership',
          entityType: 'member_membership',
          entityId: membershipId,
          newValues: { freezeId: freeze.id, startDate: data.startDate, endDate: data.endDate },
          ipAddress,
        },
        tx
      );

      return freeze;
    });

    return result;
  }

  async unfreezeMembership(
    gymId: string,
    membershipId: string,
    actorUserId: string,
    data: UnfreezeMembershipInput,
    ipAddress?: string
  ) {
    const membership = await prisma.memberMembership.findFirst({
      where: { id: membershipId, gymId },
    });
    if (!membership) {
      throw new AppError('Membership not found', 404, 'MEMBERSHIP_NOT_FOUND');
    }
    if (membership.status !== 'frozen') {
      throw new AppError('Membership is not currently frozen', 400, 'NOT_FROZEN');
    }

    const freeze = await prisma.membershipFreezePeriod.findFirst({
      where: { membershipId, gymId, status: 'active' },
      orderBy: { createdAt: 'desc' },
    });
    if (!freeze) {
      throw new AppError('Active freeze record not found', 404, 'FREEZE_RECORD_NOT_FOUND');
    }

    const today = new Date();
    const freezeStart = new Date(freeze.startDate);
    const msDiff = Math.max(0, today.getTime() - freezeStart.getTime());
    const freezeDays = Math.max(1, Math.ceil(msDiff / (1000 * 60 * 60 * 24)));

    // Extend membership end date by freeze duration
    const currentEnd = new Date(membership.endDate);
    const newEnd = new Date(currentEnd.getTime() + freezeDays * 24 * 60 * 60 * 1000);

    const result = await prisma.$transaction(async (tx) => {
      await tx.membershipFreezePeriod.update({
        where: { id: freeze.id },
        data: {
          status: 'completed',
          actualEndDate: today,
          reason: data.reason ? `${freeze.reason || ''} [Unfreeze note: ${data.reason.trim()}]`.trim() : undefined,
        },
      });

      const updatedMembership = await tx.memberMembership.update({
        where: { id: membershipId },
        data: {
          status: 'active',
          endDate: newEnd,
          freezeDays: { increment: freezeDays },
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'unfreeze_membership',
          entityType: 'member_membership',
          entityId: membershipId,
          newValues: { freezeDays, newEndDate: newEnd },
          ipAddress,
        },
        tx
      );

      return updatedMembership;
    });

    return result;
  }

  // =========================================================================
  // MEMBERSHIP LIFECYCLE: RENEW MEMBERSHIP
  // =========================================================================
  async renewMembership(
    gymId: string,
    membershipId: string,
    actorUserId: string,
    data: RenewMembershipInput,
    ipAddress?: string
  ) {
    const previous = await prisma.memberMembership.findFirst({
      where: { id: membershipId, gymId },
      include: { plan: true },
    });
    if (!previous) {
      throw new AppError('Previous membership record not found', 404, 'MEMBERSHIP_NOT_FOUND');
    }

    const planId = data.planId || previous.planId;
    if (!planId) {
      throw new AppError('No plan specified for renewal', 400, 'PLAN_REQUIRED');
    }

    const plan = await prisma.membershipPlan.findFirst({
      where: { id: planId, gymId, status: 'active' },
    });
    if (!plan) {
      throw new AppError('Selected plan is inactive or not found', 404, 'PLAN_NOT_FOUND');
    }

    const today = new Date();
    let startDate: Date;
    if (data.renewalPolicy === 'after_expiry' && new Date(previous.endDate) >= today) {
      startDate = new Date(previous.endDate);
      startDate.setDate(startDate.getDate() + 1);
    } else if (data.startDate) {
      startDate = new Date(data.startDate);
    } else {
      startDate = today;
    }

    let endDate = new Date(startDate);
    if (plan.durationUnit === 'months') {
      endDate.setMonth(endDate.getMonth() + plan.durationValue);
    } else if (plan.durationUnit === 'years') {
      endDate.setFullYear(endDate.getFullYear() + plan.durationValue);
    } else {
      endDate.setDate(endDate.getDate() + plan.durationValue);
    }

    const originalPrice = Number(plan.price);
    let scheme: any = null;
    let schemeDiscountAmount = 0;

    if (data.schemeId) {
      scheme = await prisma.membershipScheme.findFirst({
        where: { id: data.schemeId, gymId, status: 'active' },
      });
      if (scheme) {
        const val = Number(scheme.discountValue);
        if (scheme.discountType === 'fixed_amount') {
          schemeDiscountAmount = Math.min(originalPrice, val);
        } else if (scheme.discountType === 'percentage') {
          schemeDiscountAmount = Math.round((originalPrice * val) / 100);
        } else if (scheme.discountType === 'special_price') {
          schemeDiscountAmount = Math.max(0, originalPrice - val);
        }
      }
    }

    const manualDiscountAmount = Number(data.manualDiscountAmount || 0);
    const totalDiscount = schemeDiscountAmount + manualDiscountAmount;
    const finalAmount = Math.max(0, originalPrice - totalDiscount);

    const membershipCode = await this.generateNextMembershipCode(gymId);

    const result = await prisma.$transaction(async (tx) => {
      if (data.idempotencyKey) {
        const existingInv = await tx.invoice.findFirst({
          where: { gymId, idempotencyKey: data.idempotencyKey },
          include: {
            membership: true,
            allocations: { include: { payment: true } },
          },
        });
        if (existingInv?.membership) {
          return {
            membership: existingInv.membership,
            invoice: existingInv,
            payment: existingInv.allocations[0]?.payment || null,
            isDuplicate: true,
          };
        }
      }

      const renewed = await tx.memberMembership.create({
        data: {
          gymId,
          memberId: previous.memberId,
          planId: plan.id,
          schemeId: scheme ? scheme.id : null,
          membershipCode,
          startDate,
          endDate,
          originalEndDate: endDate,
          planNameSnapshot: plan.name,
          planPriceSnapshot: plan.price,
          schemeNameSnapshot: scheme ? scheme.name : null,
          schemeCodeSnapshot: scheme ? scheme.code : null,
          schemeDiscountAmount,
          manualDiscountAmount,
          discountAmount: totalDiscount,
          finalAmount,
          status: 'active',
          previousMembershipId: previous.id,
          notes: data.notes?.trim() || `Renewed from ${previous.membershipCode}`,
          assignedById: actorUserId || null,
        },
      });

      if (scheme) {
        await tx.membershipScheme.update({
          where: { id: scheme.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      const invResult = await invoicesService.createInvoice(
        gymId,
        actorUserId,
        {
          memberId: previous.memberId,
          membershipId: renewed.id,
          issueDate: new Date().toISOString().slice(0, 10),
          dueDate: startDate.toISOString().slice(0, 10),
          schemeId: scheme ? scheme.id : null,
          schemeNameSnapshot: scheme ? scheme.name : null,
          schemeCodeSnapshot: scheme ? scheme.code : null,
          notes: data.notes?.trim() || `Renewal invoice for ${renewed.membershipCode}`,
          idempotencyKey: data.idempotencyKey || null,
          items: [
            {
              planId: plan.id,
              description: `Renewal: ${plan.name} (${renewed.membershipCode})`,
              quantity: 1,
              unitPrice: originalPrice,
              discountAmount: Math.min(originalPrice, totalDiscount),
            },
          ],
        },
        ipAddress,
        tx
      );

      let payment = null;
      if (data.initialPaymentAmount && data.initialPaymentAmount > 0) {
        const paidAmt = Math.min(finalAmount, Number(data.initialPaymentAmount));
        if (paidAmt > 0) {
          const collected = await paymentsService.collectPayment(
            gymId,
            actorUserId,
            {
              memberId: previous.memberId,
              invoiceId: invResult.invoice.id,
              amount: paidAmt,
              paymentMethod: data.initialPaymentMethod || 'cash',
              transactionReference: data.paymentReference?.trim() || null,
              notes: data.notes?.trim() || `Payment for renewal ${renewed.membershipCode}`,
            },
            ipAddress,
            tx
          );
          payment = collected.primaryPayment;
        }
      }

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'renew_membership',
          entityType: 'member_membership',
          entityId: renewed.id,
          newValues: {
            memberId: previous.memberId,
            previousMembershipId: previous.id,
            invoiceNumber: invResult.invoice.invoiceNumber,
            finalAmount,
            startDate,
            endDate,
          },
          ipAddress,
        },
        tx
      );

      return { membership: renewed, invoice: invResult.invoice, payment, isDuplicate: false };
    });

    return result;
  }

  // =========================================================================
  // MEMBERSHIP LIFECYCLE: CHANGE / UPGRADE / DOWNGRADE PLAN
  // =========================================================================
  async changePlan(
    gymId: string,
    membershipId: string,
    actorUserId: string,
    data: ChangePlanInput,
    ipAddress?: string
  ) {
    const current = await prisma.memberMembership.findFirst({
      where: { id: membershipId, gymId },
    });
    if (!current) {
      throw new AppError('Current membership not found', 404, 'MEMBERSHIP_NOT_FOUND');
    }

    const newPlan = await prisma.membershipPlan.findFirst({
      where: { id: data.newPlanId, gymId, status: 'active' },
    });
    if (!newPlan) {
      throw new AppError('New membership plan not found or inactive', 404, 'PLAN_NOT_FOUND');
    }

    const effectiveDate = new Date(data.effectiveDate);
    let endDate = new Date(effectiveDate);
    if (newPlan.durationUnit === 'months') {
      endDate.setMonth(endDate.getMonth() + newPlan.durationValue);
    } else if (newPlan.durationUnit === 'years') {
      endDate.setFullYear(endDate.getFullYear() + newPlan.durationValue);
    } else {
      endDate.setDate(endDate.getDate() + newPlan.durationValue);
    }

    const membershipCode = await this.generateNextMembershipCode(gymId);

    const result = await prisma.$transaction(async (tx) => {
      // Mark current membership as superseded / cancelled to preserve history
      await tx.memberMembership.update({
        where: { id: membershipId },
        data: {
          status: 'cancelled',
          notes: `${current.notes ? current.notes + ' | ' : ''}Plan changed to ${newPlan.name} on ${data.effectiveDate}`,
        },
      });

      const newMembership = await tx.memberMembership.create({
        data: {
          gymId,
          memberId: current.memberId,
          planId: newPlan.id,
          membershipCode,
          startDate: effectiveDate,
          endDate,
          originalEndDate: endDate,
          planNameSnapshot: newPlan.name,
          planPriceSnapshot: newPlan.price,
          finalAmount: newPlan.price,
          discountAmount: 0,
          status: 'active',
          previousMembershipId: current.id,
          notes: data.notes?.trim() || `Upgraded/Changed from ${current.membershipCode}`,
          assignedById: actorUserId || null,
        },
      });

      const invResult = await invoicesService.createInvoice(
        gymId,
        actorUserId,
        {
          memberId: current.memberId,
          membershipId: newMembership.id,
          issueDate: effectiveDate.toISOString().slice(0, 10),
          dueDate: effectiveDate.toISOString().slice(0, 10),
          notes: data.notes?.trim() || `Plan change invoice: ${newPlan.name}`,
          idempotencyKey: data.idempotencyKey || null,
          items: [
            {
              planId: newPlan.id,
              description: `Plan Change: ${newPlan.name} (${newMembership.membershipCode})`,
              quantity: 1,
              unitPrice: Number(newPlan.price),
              discountAmount: 0,
            },
          ],
        },
        ipAddress,
        tx
      );

      let payment = null;
      if (data.adjustmentAmount && data.adjustmentAmount > 0) {
        const paidAmt = Math.min(Number(newPlan.price), Number(data.adjustmentAmount));
        if (paidAmt > 0) {
          const collected = await paymentsService.collectPayment(
            gymId,
            actorUserId,
            {
              memberId: current.memberId,
              invoiceId: invResult.invoice.id,
              amount: paidAmt,
              paymentMethod: data.paymentMethod || 'cash',
              transactionReference: data.paymentReference?.trim() || null,
              notes: `Adjustment payment for plan change to ${newPlan.name}`,
            },
            ipAddress,
            tx
          );
          payment = collected.primaryPayment;
        }
      }

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'change_membership_plan',
          entityType: 'member_membership',
          entityId: newMembership.id,
          oldValues: { membershipId: current.id, planName: current.planNameSnapshot },
          newValues: {
            newPlanName: newPlan.name,
            invoiceNumber: invResult.invoice.invoiceNumber,
            adjustmentPaid: data.adjustmentAmount || 0,
          },
          ipAddress,
        },
        tx
      );

      return { membership: newMembership, invoice: invResult.invoice, payment };
    });

    return result;
  }
}

export const membershipsService = new MembershipsService();
