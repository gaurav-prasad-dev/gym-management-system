import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';
import { auditService } from '../audit/audit.service';
import {
  CreatePlanInput,
  UpdatePlanInput,
  AssignMembershipInput,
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

    const [totalPlans, activeSubscriptions, expiringSoon, revenueAggregate] = await Promise.all([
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
    ]);

    return {
      totalPlans,
      activeSubscriptions,
      expiringSoon,
      totalRevenue: Number(revenueAggregate._sum.amount || 0),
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
    });

    if (!plan) {
      throw new AppError('Membership plan not found', 404, 'PLAN_NOT_FOUND');
    }

    // Set to inactive so historical records remain valid
    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.membershipPlan.update({
        where: { id: planId },
        data: { status: 'inactive' },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'deactivate_membership_plan',
          entityType: 'membership_plan',
          entityId: planId,
          oldValues: { status: plan.status },
          newValues: { status: 'inactive' },
          ipAddress,
        },
        tx
      );

      return res;
    });

    return updated;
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
        },
        orderBy,
        skip,
        take: limit,
      }),
    ]);

    // Enhance with payment totals
    const enhancedItems = items.map((item) => {
      const paid = item.payments
        .filter((p) => p.status === 'successful')
        .reduce((sum, p) => sum + Number(p.amount), 0);
      const finalAmt = Number(item.finalAmount);
      const isExpired = item.status === 'expired' || new Date(item.endDate) < new Date();
      return {
        ...item,
        totalPaid: paid,
        pendingAmount: Math.max(0, finalAmt - paid),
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

      let payment = null;
      if (data.initialPaymentAmount && data.initialPaymentAmount > 0) {
        const receiptNumber = await this.generateNextReceiptNumber(gymId);
        payment = await tx.payment.create({
          data: {
            gymId,
            memberId: member.id,
            membershipId: membership.id,
            receiptNumber,
            amount: data.initialPaymentAmount,
            paymentMethod: data.initialPaymentMethod || 'cash',
            transactionReference: data.paymentReference || null,
            status: 'successful',
            receivedAt: new Date(),
            recordedById: actorUserId || null,
            notes: data.notes || 'Initial payment at membership creation',
          },
        });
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

      return { membership, payment };
    });

    return result;
  }
}

export const membershipsService = new MembershipsService();
