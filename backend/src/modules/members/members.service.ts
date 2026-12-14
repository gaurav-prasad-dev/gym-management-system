import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';
import { auditService } from '../audit/audit.service';
import { invoicesService } from '../invoices/invoices.service';
import { paymentsService } from '../payments/payments.service';
import { toCents, fromCents } from '../../utils/money';
import { generateNextDocumentNumber } from '../../utils/sequences';
import {
  CreateMemberInput,
  UpdateMemberInput,
  MemberListQuery,
  MemberStatsResponse,
  CreateMembershipInput,
  CreatePaymentInput,
  CreateAttendanceInput,
} from './members.types';

function getStartOfTodayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function deriveMembershipSummary(
  memberships: Array<{
    id: string;
    planNameSnapshot: string;
    status: string;
    startDate: Date;
    endDate: Date;
  }>
) {
  if (!memberships || memberships.length === 0) {
    return {
      membershipStatus: 'none' as const,
      currentMembership: null,
    };
  }

  const today = getStartOfTodayUtc();
  const activeValid = memberships.find(
    (m) => m.status === 'active' && new Date(m.endDate) >= today
  );
  if (activeValid) {
    return { membershipStatus: 'active' as const, currentMembership: activeValid };
  }

  const frozen = memberships.find((m) => m.status === 'frozen');
  if (frozen) {
    return { membershipStatus: 'frozen' as const, currentMembership: frozen };
  }

  const upcoming = memberships.find((m) => m.status === 'upcoming');
  if (upcoming) {
    return { membershipStatus: 'upcoming' as const, currentMembership: upcoming };
  }

  const expiredOrLatest =
    memberships.find(
      (m) => m.status === 'expired' || (m.status === 'active' && new Date(m.endDate) < today)
    ) || memberships[0];

  const isExpired =
    expiredOrLatest.status === 'expired' ||
    (expiredOrLatest.status === 'active' && new Date(expiredOrLatest.endDate) < today);

  return {
    membershipStatus: isExpired ? ('expired' as const) : (expiredOrLatest.status as string),
    currentMembership: expiredOrLatest,
  };
}

export class MembersService {
  private async generateNextMembershipCode(gymId: string): Promise<string> {
    const year = new Date().getFullYear();
    const count = await prisma.memberMembership.count({ where: { gymId } });
    const sequence = String(count + 1).padStart(4, '0');
    return `MEMB-${year}-${sequence}`;
  }

  async getStats(gymId: string): Promise<MemberStatsResponse> {
    const today = getStartOfTodayUtc();
    const now = new Date();
    const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

    const [
      totalMembers,
      activeMembers,
      inactiveMembers,
      archivedMembers,
      frozenMembers,
      expiredMembers,
      newThisMonth,
    ] = await Promise.all([
      prisma.member.count({
        where: { gymId, status: { not: 'archived' } },
      }),
      prisma.member.count({
        where: { gymId, status: 'active' },
      }),
      prisma.member.count({
        where: { gymId, status: 'inactive' },
      }),
      prisma.member.count({
        where: { gymId, status: 'archived' },
      }),
      prisma.member.count({
        where: {
          gymId,
          status: { not: 'archived' },
          AND: [
            { memberships: { some: { status: 'frozen' } } },
            { memberships: { none: { status: 'active', endDate: { gte: today } } } },
          ],
        },
      }),
      prisma.member.count({
        where: {
          gymId,
          status: { not: 'archived' },
          AND: [
            {
              memberships: {
                some: {
                  OR: [
                    { status: 'expired' },
                    { status: 'active', endDate: { lt: today } },
                  ],
                },
              },
            },
            {
              memberships: {
                none: {
                  OR: [
                    { status: 'frozen' },
                    { status: 'active', endDate: { gte: today } },
                  ],
                },
              },
            },
          ],
        },
      }),
      prisma.member.count({
        where: { gymId, status: { not: 'archived' }, joiningDate: { gte: startOfMonth } },
      }),
    ]);

    return {
      totalMembers,
      activeMembers,
      inactiveMembers,
      frozenMembers,
      expiredMembers,
      archivedMembers,
      newThisMonth,
    };
  }

  async getMembers(gymId: string, query: MemberListQuery) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;
    const today = getStartOfTodayUtc();

    const whereClause: any = {
      gymId,
    };
    const andConditions: any[] = [];

    if (query.status === 'active' || query.status === 'inactive' || query.status === 'archived') {
      whereClause.status = query.status;
    } else if (query.status === 'frozen') {
      whereClause.status = { not: 'archived' };
      andConditions.push(
        { memberships: { some: { status: 'frozen' } } },
        { memberships: { none: { status: 'active', endDate: { gte: today } } } }
      );
    } else if (query.status === 'expired') {
      whereClause.status = { not: 'archived' };
      andConditions.push(
        {
          memberships: {
            some: {
              OR: [{ status: 'expired' }, { status: 'active', endDate: { lt: today } }],
            },
          },
        },
        {
          memberships: {
            none: {
              OR: [{ status: 'frozen' }, { status: 'active', endDate: { gte: today } }],
            },
          },
        }
      );
    } else {
      whereClause.status = { not: 'archived' };
    }

    if (query.city) {
      whereClause.city = { contains: query.city.trim(), mode: 'insensitive' };
    }

    if (query.startDate || query.endDate) {
      whereClause.joiningDate = {};
      if (query.startDate) {
        whereClause.joiningDate.gte = new Date(query.startDate);
      }
      if (query.endDate) {
        whereClause.joiningDate.lte = new Date(query.endDate);
      }
    }

    if (query.search) {
      const search = query.search.trim();
      whereClause.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { memberCode: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
        { email: { contains: search, mode: 'insensitive' } },
        { city: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (andConditions.length > 0) {
      whereClause.AND = andConditions;
    }

    const orderBy: any = {};
    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'desc';
    orderBy[sortBy] = sortOrder;

    const [total, rawItems] = await Promise.all([
      prisma.member.count({ where: whereClause }),
      prisma.member.findMany({
        where: whereClause,
        include: {
          createdBy: {
            select: { id: true, fullName: true },
          },
          memberships: {
            select: {
              id: true,
              planNameSnapshot: true,
              status: true,
              startDate: true,
              endDate: true,
            },
            take: 5,
            orderBy: [{ endDate: 'desc' }, { createdAt: 'desc' }],
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
    ]);

    const items = rawItems.map((m) => {
      const { membershipStatus, currentMembership } = deriveMembershipSummary(m.memberships);
      return {
        ...m,
        membershipStatus,
        currentMembership,
      };
    });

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

  async getMemberById(gymId: string, memberId: string) {
    const member = await prisma.member.findFirst({
      where: {
        id: memberId,
        gymId,
      },
      include: {
        gym: {
          select: {
            id: true,
            name: true,
            code: true,
            city: true,
          },
        },
        createdBy: {
          select: { id: true, fullName: true, email: true },
        },
        memberships: {
          include: {
            plan: true,
            scheme: true,
            freezePeriods: {
              orderBy: { createdAt: 'desc' },
            },
            assignedBy: {
              select: { id: true, fullName: true },
            },
            payments: {
              select: {
                id: true,
                amount: true,
                status: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        payments: {
          include: {
            membership: {
              select: {
                id: true,
                membershipCode: true,
                planNameSnapshot: true,
              },
            },
            allocations: {
              include: {
                invoice: {
                  select: { id: true, invoiceNumber: true },
                },
              },
            },
            refunds: true,
            recordedBy: {
              select: { id: true, fullName: true },
            },
          },
          orderBy: { receivedAt: 'desc' },
        },
        invoices: {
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
        },
        attendance: {
          include: {
            markedBy: {
              select: { id: true, fullName: true },
            },
          },
          orderBy: { checkInAt: 'desc' },
          take: 100,
        },
      },
    });

    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    // 1. Calculate Financial Summary
    const totalMemberships = member.memberships.length;
    const activeMemberships = member.memberships.filter((m) => m.status === 'active').length;

    // Successful payments total
    const totalPaymentsCents = member.payments
      .filter((p) => p.status === 'successful')
      .reduce((sum, p) => sum + toCents(p.amount), 0);

    const totalRefundedCents = member.payments.reduce(
      (sum, p) =>
        sum +
        p.refunds
          .filter((r) => r.refundStatus === 'COMPLETED')
          .reduce((rSum, r) => rSum + toCents(r.amount), 0),
      0
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Pending amount from non-cancelled invoices (fallback to memberships if no invoices)
    let pendingAmountCents = 0;
    const activeInvoices = member.invoices.filter(
      (inv) => inv.status !== 'CANCELLED' && inv.status !== 'VOID'
    );
    if (activeInvoices.length > 0) {
      for (const inv of activeInvoices) {
        const diff = toCents(inv.totalAmount) - toCents(inv.paidAmount);
        if (diff > 0) pendingAmountCents += diff;
      }
    } else {
      for (const mem of member.memberships) {
        const finalAmt = toCents(mem.finalAmount);
        const paid = mem.payments
          .filter((p) => p.status === 'successful')
          .reduce((sum, p) => sum + toCents(p.amount), 0);
        const diff = finalAmt - paid;
        if (diff > 0) {
          pendingAmountCents += diff;
        }
      }
    }
    const totalPayments = fromCents(totalPaymentsCents);
    const totalRefunded = fromCents(totalRefundedCents);
    const pendingAmount = fromCents(pendingAmountCents);

    // 2. Attendance Summary
    const totalAttendance = member.attendance.length;
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const attendanceThisMonth = member.attendance.filter(
      (a) => new Date(a.checkInAt) >= startOfMonth
    ).length;

    const lastVisit = member.attendance.length > 0 ? member.attendance[0].checkInAt : null;

    const daysSoFar = Math.max(1, new Date().getDate());
    const attendancePercentage = Math.min(100, Math.round((attendanceThisMonth / daysSoFar) * 100));

    // 3. Activity Timeline (Audit Logs)
    const membershipIds = member.memberships.map((m) => m.id);
    const timelineLogs = await prisma.auditLog.findMany({
      where: {
        gymId,
        OR: [
          { entityId: memberId },
          { entityId: { in: membershipIds } },
        ],
      },
      include: {
        user: {
          select: { id: true, fullName: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return {
      ...member,
      invoices: member.invoices.map((inv) => {
        const outCents = Math.max(0, toCents(inv.totalAmount) - toCents(inv.paidAmount));
        const isOverdue =
          outCents > 0 &&
          inv.status !== 'CANCELLED' &&
          inv.status !== 'VOID' &&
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
      summary: {
        totalMemberships,
        activeMemberships,
        totalPayments,
        totalRefunded,
        pendingAmount,
        totalAttendance,
        attendanceThisMonth,
        lastVisit,
        attendancePercentage,
      },
      timeline: timelineLogs,
    };
  }

  async getPlans(gymId: string) {
    return await prisma.membershipPlan.findMany({
      where: { gymId, status: 'active' },
      orderBy: { price: 'asc' },
    });
  }

  async createMembership(
    gymId: string,
    memberId: string,
    actorUserId: string,
    input: CreateMembershipInput,
    ipAddress?: string
  ) {
    const member = await prisma.member.findFirst({
      where: { id: memberId, gymId },
    });
    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    const plan = await prisma.membershipPlan.findFirst({
      where: { id: input.planId, gymId },
    });
    if (!plan) {
      throw new AppError('Membership plan not found', 404, 'PLAN_NOT_FOUND');
    }

    const startDate = new Date(input.startDate);
    let endDate: Date;
    if (input.endDate) {
      endDate = new Date(input.endDate);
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

    const discountAmount = input.discountAmount || 0;
    const finalAmount =
      input.finalAmount !== undefined ? input.finalAmount : Number(plan.price) - discountAmount;

    const membershipCode = await this.generateNextMembershipCode(gymId);

    const membership = await prisma.$transaction(async (tx) => {
      const created = await tx.memberMembership.create({
        data: {
          gymId,
          memberId,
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

      await invoicesService.createInvoice(
        gymId,
        actorUserId,
        {
          memberId,
          membershipId: created.id,
          issueDate: startDate.toISOString().slice(0, 10),
          dueDate: startDate.toISOString().slice(0, 10),
          items: [
            {
              planId: plan.id,
              description: `${plan.name} (${created.membershipCode})`,
              quantity: 1,
              unitPrice: Number(plan.price),
              discountAmount: Math.max(0, Number(plan.price) - finalAmount),
            },
          ],
        },
        ipAddress,
        tx
      );

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'membership_assigned',
          entityType: 'member_membership',
          entityId: created.id,
          newValues: {
            membershipCode: created.membershipCode,
            planName: plan.name,
            finalAmount,
            startDate,
            endDate,
          },
          ipAddress,
        },
        tx
      );

      return created;
    });

    return membership;
  }

  async createPayment(
    gymId: string,
    memberId: string,
    actorUserId: string,
    input: CreatePaymentInput & { invoiceId?: string | null; idempotencyKey?: string | null },
    ipAddress?: string
  ) {
    const result = await paymentsService.collectPayment(
      gymId,
      actorUserId,
      {
        memberId,
        invoiceId: input.invoiceId || null,
        membershipId: input.membershipId || null,
        amount: input.amount,
        paymentMethod: (input.paymentMethod as any) || 'cash',
        transactionReference: input.transactionReference || null,
        notes: input.notes || null,
        idempotencyKey: input.idempotencyKey || null,
        allowGeneralInvoice: !input.invoiceId && !input.membershipId,
      },
      ipAddress
    );

    return result.primaryPayment;
  }

  async markAttendance(
    gymId: string,
    memberId: string,
    actorUserId: string,
    input: CreateAttendanceInput,
    ipAddress?: string
  ) {
    const member = await prisma.member.findFirst({
      where: { id: memberId, gymId },
    });
    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    const checkInAt = input.checkInAt ? new Date(input.checkInAt) : new Date();
    const checkOutAt = input.checkOutAt ? new Date(input.checkOutAt) : null;

    const attendance = await prisma.$transaction(async (tx) => {
      const created = await tx.attendance.create({
        data: {
          gymId,
          memberId,
          checkInAt,
          checkOutAt,
          method: input.method || 'manual',
          status: input.status || 'present',
          markedById: actorUserId || null,
          notes: input.notes || null,
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'attendance_marked',
          entityType: 'attendance',
          entityId: created.id,
          newValues: {
            checkInAt,
            method: input.method || 'manual',
          },
          ipAddress,
        },
        tx
      );

      return created;
    });

    return attendance;
  }

  async createMember(
    gymId: string,
    actorUserId: string,
    input: CreateMemberInput,
    ipAddress?: string
  ) {
    const cleanPhone = input.phone.trim();

    // Check duplicate phone in same gym
    const existing = await prisma.member.findFirst({
      where: {
        gymId,
        phone: cleanPhone,
        status: { not: 'archived' },
      },
    });

    if (existing) {
      throw new AppError(
        `A member with phone number '${cleanPhone}' already exists in your gym (${existing.fullName})`,
        409,
        'DUPLICATE_PHONE'
      );
    }

    const fullName = `${input.firstName.trim()} ${input.lastName.trim()}`;

    return await prisma.$transaction(async (tx) => {
      const memberCode = await generateNextDocumentNumber(tx, gymId, 'MEM');

      const member = await tx.member.create({
        data: {
          gymId,
          memberCode,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          fullName,
          profileImage: input.profileImage || null,
          gender: input.gender || null,
          dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
          joiningDate: input.joiningDate ? new Date(input.joiningDate) : new Date(),
          occupation: input.occupation?.trim() || null,
          phone: cleanPhone,
          alternatePhone: input.alternatePhone?.trim() || null,
          email: input.email?.trim().toLowerCase() || null,
          address: input.address?.trim() || null,
          city: input.city?.trim() || null,
          state: input.state?.trim() || null,
          pincode: input.pincode?.trim() || null,
          emergencyContactName: input.emergencyContactName?.trim() || null,
          emergencyContactRelation: input.emergencyContactRelation?.trim() || null,
          emergencyContactPhone: input.emergencyContactPhone?.trim() || null,
          source: input.source?.trim() || null,
          notes: input.notes?.trim() || null,
          bloodGroup: input.bloodGroup?.trim() || null,
          height: input.height?.trim() || null,
          weight: input.weight?.trim() || null,
          fitnessGoal: input.fitnessGoal?.trim() || null,
          medicalConditions: input.medicalConditions?.trim() || null,
          injuries: input.injuries?.trim() || null,
          allergies: input.allergies?.trim() || null,
          fitnessExperience: input.fitnessExperience?.trim() || null,
          referredBy: input.referredBy?.trim() || null,
          tags: input.tags || [],
          status: 'active',
          createdById: actorUserId || null,
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'create_member',
          entityType: 'member',
          entityId: member.id,
          newValues: {
            memberCode: member.memberCode,
            fullName: member.fullName,
            phone: member.phone,
            joiningDate: member.joiningDate,
            status: member.status,
          },
          ipAddress,
        },
        tx
      );

      return member;
    });
  }

  async updateMember(
    gymId: string,
    memberId: string,
    actorUserId: string,
    input: UpdateMemberInput,
    ipAddress?: string
  ) {
    const member = await prisma.member.findFirst({
      where: { id: memberId, gymId },
    });

    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    if (input.phone && input.phone.trim() !== member.phone) {
      const duplicate = await prisma.member.findFirst({
        where: {
          gymId,
          phone: input.phone.trim(),
          id: { not: memberId },
          status: { not: 'archived' },
        },
      });

      if (duplicate) {
        throw new AppError(
          `Another member with phone '${input.phone.trim()}' already exists (${duplicate.fullName})`,
          409,
          'DUPLICATE_PHONE'
        );
      }
    }

    const firstName = input.firstName !== undefined ? input.firstName.trim() : member.firstName;
    const lastName = input.lastName !== undefined ? input.lastName.trim() : member.lastName;
    const fullName = `${firstName} ${lastName}`;

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.member.update({
        where: { id: memberId },
        data: {
          firstName: input.firstName !== undefined ? input.firstName.trim() : undefined,
          lastName: input.lastName !== undefined ? input.lastName.trim() : undefined,
          fullName,
          profileImage: input.profileImage !== undefined ? input.profileImage : undefined,
          gender: input.gender !== undefined ? input.gender : undefined,
          dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
          joiningDate: input.joiningDate ? new Date(input.joiningDate) : undefined,
          occupation: input.occupation !== undefined ? input.occupation?.trim() || null : undefined,
          phone: input.phone ? input.phone.trim() : undefined,
          alternatePhone:
            input.alternatePhone !== undefined ? input.alternatePhone?.trim() || null : undefined,
          email: input.email !== undefined ? input.email?.trim().toLowerCase() || null : undefined,
          address: input.address !== undefined ? input.address?.trim() || null : undefined,
          city: input.city !== undefined ? input.city?.trim() || null : undefined,
          state: input.state !== undefined ? input.state?.trim() || null : undefined,
          pincode: input.pincode !== undefined ? input.pincode?.trim() || null : undefined,
          emergencyContactName:
            input.emergencyContactName !== undefined
              ? input.emergencyContactName?.trim() || null
              : undefined,
          emergencyContactRelation:
            input.emergencyContactRelation !== undefined
              ? input.emergencyContactRelation?.trim() || null
              : undefined,
          emergencyContactPhone:
            input.emergencyContactPhone !== undefined
              ? input.emergencyContactPhone?.trim() || null
              : undefined,
          source: input.source !== undefined ? input.source?.trim() || null : undefined,
          notes: input.notes !== undefined ? input.notes?.trim() || null : undefined,
          bloodGroup:
            input.bloodGroup !== undefined ? input.bloodGroup?.trim() || null : undefined,
          height: input.height !== undefined ? input.height?.trim() || null : undefined,
          weight: input.weight !== undefined ? input.weight?.trim() || null : undefined,
          fitnessGoal:
            input.fitnessGoal !== undefined ? input.fitnessGoal?.trim() || null : undefined,
          medicalConditions:
            input.medicalConditions !== undefined
              ? input.medicalConditions?.trim() || null
              : undefined,
          injuries: input.injuries !== undefined ? input.injuries?.trim() || null : undefined,
          allergies: input.allergies !== undefined ? input.allergies?.trim() || null : undefined,
          fitnessExperience:
            input.fitnessExperience !== undefined
              ? input.fitnessExperience?.trim() || null
              : undefined,
          referredBy:
            input.referredBy !== undefined ? input.referredBy?.trim() || null : undefined,
          tags: input.tags !== undefined ? input.tags : undefined,
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'update_member',
          entityType: 'member',
          entityId: memberId,
          oldValues: { fullName: member.fullName, phone: member.phone },
          newValues: input,
          ipAddress,
        },
        tx
      );

      return res;
    });

    return updated;
  }

  async updateMemberStatus(
    gymId: string,
    memberId: string,
    actorUserId: string,
    status: 'active' | 'inactive',
    ipAddress?: string
  ) {
    const member = await prisma.member.findFirst({
      where: { id: memberId, gymId },
    });

    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.member.update({
        where: { id: memberId },
        data: { status },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: status === 'active' ? 'activate_member' : 'deactivate_member',
          entityType: 'member',
          entityId: memberId,
          oldValues: { status: member.status },
          newValues: { status },
          ipAddress,
        },
        tx
      );

      return res;
    });

    return updated;
  }

  async archiveMember(gymId: string, memberId: string, actorUserId: string, ipAddress?: string) {
    const member = await prisma.member.findFirst({
      where: { id: memberId, gymId },
    });

    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.member.update({
        where: { id: memberId },
        data: {
          status: 'archived',
          archivedAt: new Date(),
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'archive_member',
          entityType: 'member',
          entityId: memberId,
          oldValues: { status: member.status },
          newValues: { status: 'archived', archivedAt: res.archivedAt },
          ipAddress,
        },
        tx
      );

      return res;
    });

    return updated;
  }

  async restoreMember(gymId: string, memberId: string, actorUserId: string, ipAddress?: string) {
    const member = await prisma.member.findFirst({
      where: { id: memberId, gymId },
    });

    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    if (member.status !== 'archived') {
      throw new AppError('Only archived members can be restored', 400, 'MEMBER_NOT_ARCHIVED');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.member.update({
        where: { id: memberId },
        data: {
          status: 'active',
          archivedAt: null,
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'restore_member',
          entityType: 'member',
          entityId: memberId,
          oldValues: { status: member.status, archivedAt: member.archivedAt },
          newValues: { status: 'active', archivedAt: null },
          ipAddress,
        },
        tx
      );

      return res;
    });

    return updated;
  }

  async deleteMember(gymId: string, memberId: string, actorUserId: string, ipAddress?: string) {
    const member = await prisma.member.findFirst({
      where: { id: memberId, gymId },
      include: {
        _count: {
          select: {
            memberships: true,
            payments: true,
            invoices: true,
          },
        },
      },
    });

    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    if (
      member._count.memberships > 0 ||
      member._count.payments > 0 ||
      member._count.invoices > 0
    ) {
      throw new AppError(
        'Cannot permanently delete a member with membership, invoice, or payment history. Archive the member instead.',
        409,
        'MEMBER_HAS_HISTORY'
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.member.delete({
        where: { id: memberId },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'delete_member',
          entityType: 'member',
          entityId: memberId,
          oldValues: {
            memberCode: member.memberCode,
            fullName: member.fullName,
            phone: member.phone,
            status: member.status,
          },
          ipAddress,
        },
        tx
      );
    });

    return { id: memberId, deleted: true };
  }
}

export const membersService = new MembersService();
