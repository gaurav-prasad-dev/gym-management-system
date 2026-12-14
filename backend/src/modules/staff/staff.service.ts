import crypto from 'crypto';
import { prisma } from '../../config/database';
import { hashPassword } from '../../utils/password';
import { AppError } from '../../utils/AppError';
import { generateNextDocumentNumber } from '../../utils/sequences';
import { auditService } from '../audit/audit.service';
import {
  CreateStaffInput,
  UpdateStaffInput,
  UpdateStaffStatusInput,
  AssignStaffRolesInput,
  ToggleLoginAccessInput,
  UpsertStaffSalaryInput,
  CreateStaffSalaryPaymentInput,
  VoidStaffSalaryPaymentInput,
  SalaryPaymentsFilterQuery,
  StaffFilterQuery,
} from './staff.types';

const STAFF_USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  mobile: true,
  status: true,
  lastLoginAt: true,
  roles: {
    include: {
      role: {
        select: {
          id: true,
          name: true,
          slug: true,
          isSystem: true,
          status: true,
        },
      },
    },
  },
} as const;

export class StaffService {
  private async getActorAccess(userId: string) {
    const userRoles = await prisma.userRole.findMany({
      where: { userId },
      include: {
        role: {
          include: {
            permissions: {
              include: { permission: true },
            },
          },
        },
      },
    });

    const permissions = new Set<string>();
    let isOwner = false;

    for (const ur of userRoles) {
      if (ur.role.status === 'active') {
        if (ur.role.slug === 'owner') isOwner = true;
        for (const rp of ur.role.permissions) {
          permissions.add(rp.permission.permissionKey);
        }
      }
    }

    const canViewSalary =
      isOwner ||
      permissions.has('staff.salary.view') ||
      permissions.has('staff.salary.manage') ||
      permissions.has('staff.manage');
    const canManageSalary =
      isOwner || permissions.has('staff.salary.manage') || permissions.has('staff.manage');

    return { permissions, isOwner, canViewSalary, canManageSalary };
  }

  private generateSecureTempPassword(): string {
    // Meets >=8 chars, uppercase, and digit rules without predictable constants
    const token = crypto.randomBytes(9).toString('base64url');
    return `Tmp${token}9A`;
  }

  private formatStaffSummary(s: any) {
    const roles = s.user?.roles ? s.user.roles.map((r: any) => r.role) : [];
    const hasLoginAccount = Boolean(s.userId && s.user);
    const hasLoginAccess = Boolean(hasLoginAccount && s.user.status === 'active');

    return {
      id: s.id,
      userId: s.userId,
      gymId: s.gymId,
      employeeCode: s.employeeCode,
      fullName: s.fullName || s.user?.fullName || '',
      phone: s.phone || s.user?.mobile || '',
      mobile: s.phone || s.user?.mobile || '',
      email: s.email || s.user?.email || null,
      profilePhoto: s.profilePhoto || null,
      dateOfBirth: s.dateOfBirth,
      gender: s.gender,
      address: s.address,
      emergencyContact: s.emergencyContact,
      department: s.department,
      designation: s.designation,
      employmentType: s.employmentType,
      joiningDate: s.joiningDate,
      status: s.status,
      hasLoginAccount,
      hasLoginAccess,
      userStatus: s.user?.status || null,
      lastLoginAt: s.user?.lastLoginAt || null,
      roles,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    };
  }

  async getStaffStats(gymId: string) {
    const [totalStaff, activeStaff, inactiveStaff, staffWithoutLogin, departments] =
      await Promise.all([
        prisma.staff.count({ where: { gymId } }),
        prisma.staff.count({ where: { gymId, status: 'active' } }),
        prisma.staff.count({ where: { gymId, status: 'inactive' } }),
        prisma.staff.count({
          where: {
            gymId,
            OR: [{ userId: null }, { user: { is: { status: { not: 'active' } } } }],
          },
        }),
        prisma.staff.findMany({
          where: { gymId, department: { not: null } },
          select: { department: true },
          distinct: ['department'],
          orderBy: { department: 'asc' },
        }),
      ]);

    return {
      totalStaff,
      activeStaff,
      inactiveStaff,
      staffWithoutLogin,
      departments: departments
        .map((d) => d.department)
        .filter((d): d is string => Boolean(d && d.trim())),
    };
  }

  async getStaffList(gymId: string, query: StaffFilterQuery) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const whereClause: any = { gymId };

    if (query.status && query.status !== 'all') {
      whereClause.status = query.status;
    }

    if (query.department) {
      whereClause.department = { contains: query.department.trim(), mode: 'insensitive' };
    }

    if (query.designation) {
      whereClause.designation = { contains: query.designation.trim(), mode: 'insensitive' };
    }

    if (query.roleId) {
      whereClause.user = {
        is: {
          roles: {
            some: { roleId: query.roleId },
          },
        },
      };
    }

    if (query.loginAccess === 'enabled') {
      whereClause.userId = { not: null };
      whereClause.user = {
        ...whereClause.user,
        is: {
          ...(whereClause.user?.is || {}),
          status: 'active',
        },
      };
    } else if (query.loginAccess === 'disabled') {
      whereClause.userId = { not: null };
      whereClause.user = {
        ...whereClause.user,
        is: {
          ...(whereClause.user?.is || {}),
          status: { not: 'active' },
        },
      };
    } else if (query.loginAccess === 'none') {
      whereClause.userId = null;
    }

    if (query.search) {
      const search = query.search.trim();
      whereClause.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { employeeCode: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
        { email: { contains: search, mode: 'insensitive' } },
        { designation: { contains: search, mode: 'insensitive' } },
        { department: { contains: search, mode: 'insensitive' } },
        { user: { is: { fullName: { contains: search, mode: 'insensitive' } } } },
        { user: { is: { email: { contains: search, mode: 'insensitive' } } } },
        { user: { is: { mobile: { contains: search } } } },
      ];
    }

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'desc';
    const orderBy: any = { [sortBy]: sortOrder };

    const [total, staffRecords] = await Promise.all([
      prisma.staff.count({ where: whereClause }),
      prisma.staff.findMany({
        where: whereClause,
        include: {
          user: {
            select: STAFF_USER_SELECT,
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
    ]);

    return {
      items: staffRecords.map((s) => this.formatStaffSummary(s)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getStaffById(gymId: string, staffId: string, actorUserId?: string) {
    const actorAccess = actorUserId
      ? await this.getActorAccess(actorUserId)
      : { canViewSalary: false, canManageSalary: false, isOwner: false };

    const staff = await prisma.staff.findFirst({
      where: { id: staffId, gymId },
      include: {
        user: {
          select: {
            ...STAFF_USER_SELECT,
            roles: {
              include: {
                role: {
                  include: {
                    permissions: {
                      include: { permission: true },
                    },
                  },
                },
              },
            },
          },
        },
        salaryHistory: actorAccess.canViewSalary
          ? {
              include: {
                createdBy: { select: { id: true, fullName: true } },
              },
              orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
            }
          : false,
      },
    });

    if (!staff) {
      throw new AppError('Staff member not found', 404, 'STAFF_NOT_FOUND');
    }

    const effectivePermissions = new Set<string>();
    const roles =
      staff.user?.roles.map((r) => {
        if (r.role.status === 'active') {
          for (const p of r.role.permissions) {
            effectivePermissions.add(p.permission.permissionKey);
          }
        }
        return {
          id: r.role.id,
          name: r.role.name,
          slug: r.role.slug,
          isSystem: r.role.isSystem,
          status: r.role.status,
        };
      }) || [];

    const base = this.formatStaffSummary(staff);
    const salaryRecords = actorAccess.canViewSalary
      ? ((staff as any).salaryHistory || []).map((sal: any) => ({
          id: sal.id,
          salaryType: sal.salaryType,
          basicSalary: Number(sal.basicSalary),
          allowances: Number(sal.allowances),
          deductions: Number(sal.deductions),
          netReference: Number(sal.basicSalary) + Number(sal.allowances) - Number(sal.deductions),
          effectiveFrom: sal.effectiveFrom,
          notes: sal.notes,
          isCurrent: sal.isCurrent,
          createdBy: sal.createdBy,
          createdAt: sal.createdAt,
        }))
      : [];

    const currentSalary = salaryRecords.find((s: any) => s.isCurrent) || salaryRecords[0] || null;

    let salaryPayments: any[] = [];
    let salaryPaymentSummary: any = null;

    if (actorAccess.canViewSalary) {
      const rawPayments = await prisma.staffSalaryPayment.findMany({
        where: { gymId, staffId },
        include: {
          createdBy: { select: { id: true, fullName: true } },
          voidedBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
      });

      salaryPayments = rawPayments.map((p) => this.formatSalaryPayment(p));
      salaryPaymentSummary = this.computeSalaryPaymentSummary(
        rawPayments,
        currentSalary?.netReference ?? (staff.salary !== null ? Number(staff.salary) : 0)
      );
    }

    return {
      ...base,
      roles,
      effectivePermissions: Array.from(effectivePermissions),
      salaryRestricted: !actorAccess.canViewSalary,
      salary: actorAccess.canViewSalary && staff.salary !== null ? Number(staff.salary) : null,
      currentSalary,
      salaryHistory: salaryRecords,
      salaryPayments,
      salaryPaymentSummary,
    };
  }

  async createStaff(
    gymId: string,
    actorUserId: string,
    input: CreateStaffInput,
    ipAddress?: string
  ) {
    const actorAccess = await this.getActorAccess(actorUserId);
    const fullName = input.fullName.trim();
    const phone = (input.phone || input.mobile || '').trim();
    const normalizedEmail = input.email ? input.email.trim().toLowerCase() : null;

    if (!phone) {
      throw new AppError('Phone number is required', 400, 'PHONE_REQUIRED');
    }

    const shouldCreateLogin =
      input.createLoginAccount !== undefined
        ? input.createLoginAccount
        : Boolean(
            input.password || (normalizedEmail && input.roleIds && input.roleIds.length > 0)
          );

    if (shouldCreateLogin && !normalizedEmail) {
      throw new AppError(
        'Email is required to create an ERP login account',
        400,
        'EMAIL_REQUIRED_FOR_LOGIN'
      );
    }

    if (input.employeeCode) {
      const existingCode = await prisma.staff.findFirst({
        where: { gymId, employeeCode: input.employeeCode.trim().toUpperCase() },
        select: { id: true },
      });
      if (existingCode) {
        throw new AppError(
          'A staff member with this Employee ID already exists',
          409,
          'EMPLOYEE_CODE_EXISTS'
        );
      }
    }

    // Duplicate phone check within gym
    const existingPhone = await prisma.staff.findFirst({
      where: { gymId, phone },
      select: { id: true },
    });
    if (existingPhone) {
      throw new AppError(
        'A staff member with this phone number already exists in your gym',
        409,
        'PHONE_EXISTS'
      );
    }

    // Duplicate email check across Staff and Users in gym
    if (normalizedEmail) {
      const [existingStaffEmail, existingUserEmail] = await Promise.all([
        prisma.staff.findFirst({
          where: { gymId, email: normalizedEmail },
          select: { id: true },
        }),
        prisma.user.findFirst({
          where: { gymId, email: normalizedEmail },
          select: { id: true },
        }),
      ]);

      if (existingStaffEmail || existingUserEmail) {
        throw new AppError(
          'A user or staff member with this email already exists in your gym',
          409,
          'EMAIL_EXISTS'
        );
      }
    }

    // Validate roleIds when creating login account (or if roles provided)
    const requestedRoleIds = input.roleIds || [];
    if (requestedRoleIds.length > 0) {
      if (!shouldCreateLogin) {
        throw new AppError(
          'Login access must be enabled to assign ERP roles to a staff member',
          400,
          'LOGIN_ACCOUNT_REQUIRED'
        );
      }
      const validRoles = await prisma.role.findMany({
        where: {
          id: { in: requestedRoleIds },
          OR: [{ gymId }, { gymId: null }],
          status: 'active',
        },
        select: { id: true, slug: true },
      });

      if (validRoles.length !== requestedRoleIds.length) {
        throw new AppError('One or more selected role IDs are invalid or inactive', 400, 'INVALID_ROLES');
      }

      if (!actorAccess.isOwner && validRoles.some((r) => r.slug === 'owner')) {
        throw new AppError('Only a Gym Owner can assign the Owner role', 403, 'FORBIDDEN');
      }
    }

    const hasSalaryPayload = Boolean(input.salaryInfo || input.salary !== undefined);
    if (hasSalaryPayload && !actorAccess.canManageSalary) {
      throw new AppError(
        'Permission denied: you are not authorized to set staff salary',
        403,
        'FORBIDDEN'
      );
    }

    let passwordHash: string | null = null;
    let generatedTempPassword: string | null = null;
    if (shouldCreateLogin) {
      const rawPassword = input.password || this.generateSecureTempPassword();
      if (!input.password) {
        generatedTempPassword = rawPassword;
      }
      passwordHash = await hashPassword(rawPassword);
    }

    const employmentStatus = input.status || 'active';
    const userLoginStatus =
      employmentStatus === 'inactive'
        ? 'inactive'
        : input.loginAccountStatus || 'active';

    const created = await prisma.$transaction(async (tx) => {
      const employeeCode = input.employeeCode
        ? input.employeeCode.trim().toUpperCase()
        : await generateNextDocumentNumber(tx, gymId, 'EMP');

      let createdUserId: string | null = null;

      if (shouldCreateLogin && normalizedEmail && passwordHash) {
        const user = await tx.user.create({
          data: {
            gymId,
            fullName,
            email: normalizedEmail,
            mobile: phone,
            passwordHash,
            status: userLoginStatus,
          },
        });
        createdUserId = user.id;

        if (requestedRoleIds.length > 0) {
          await tx.userRole.createMany({
            data: requestedRoleIds.map((rId) => ({
              userId: user.id,
              roleId: rId,
              assignedBy: actorUserId,
            })),
          });
        }
      }

      const basicSalaryNum =
        input.salaryInfo?.basicSalary ?? (input.salary !== undefined && input.salary !== null ? input.salary : null);

      const staff = await tx.staff.create({
        data: {
          gymId,
          userId: createdUserId,
          employeeCode,
          fullName,
          phone,
          email: normalizedEmail,
          profilePhoto: input.profilePhoto || null,
          dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
          gender: input.gender || null,
          address: input.address?.trim() || null,
          emergencyContact: input.emergencyContact?.trim() || null,
          department: input.department?.trim() || null,
          designation: input.designation?.trim() || null,
          employmentType: input.employmentType || 'full_time',
          joiningDate: input.joiningDate ? new Date(input.joiningDate) : null,
          salary: basicSalaryNum,
          status: employmentStatus,
        },
        include: {
          user: {
            select: STAFF_USER_SELECT,
          },
        },
      });

      if (hasSalaryPayload && basicSalaryNum !== null) {
        await tx.staffSalary.create({
          data: {
            gymId,
            staffId: staff.id,
            salaryType: input.salaryInfo?.salaryType || 'monthly',
            basicSalary: basicSalaryNum,
            allowances: input.salaryInfo?.allowances ?? 0,
            deductions: input.salaryInfo?.deductions ?? 0,
            effectiveFrom: input.salaryInfo?.effectiveFrom
              ? new Date(input.salaryInfo.effectiveFrom)
              : input.joiningDate
              ? new Date(input.joiningDate)
              : new Date(),
            notes: input.salaryInfo?.notes?.trim() || 'Initial salary setup',
            isCurrent: true,
            createdById: actorUserId,
          },
        });
      }

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'create_staff',
          entityType: 'staff',
          entityId: staff.id,
          newValues: {
            staffId: staff.id,
            employeeCode: staff.employeeCode,
            userId: createdUserId,
            fullName: staff.fullName,
            email: staff.email,
            phone: staff.phone,
            department: staff.department,
            designation: staff.designation,
            employmentType: staff.employmentType,
            status: staff.status,
            hasLoginAccount: Boolean(createdUserId),
            roleIds: requestedRoleIds,
          },
          ipAddress,
        },
        tx
      );

      return this.formatStaffSummary(staff);
    });

    return {
      ...created,
      ...(generatedTempPassword
        ? {
            temporaryPassword: generatedTempPassword,
            temporaryPasswordNotice:
              'Share this one-time temporary password securely with the staff member. It will not be shown again.',
          }
        : {}),
    };
  }

  async updateStaff(
    gymId: string,
    staffId: string,
    actorUserId: string,
    input: UpdateStaffInput,
    ipAddress?: string
  ) {
    const staff = await prisma.staff.findFirst({
      where: { id: staffId, gymId },
      include: { user: true },
    });

    if (!staff) {
      throw new AppError('Staff member not found', 404, 'STAFF_NOT_FOUND');
    }

    const actorAccess = await this.getActorAccess(actorUserId);

    const nextEmployeeCode = input.employeeCode
      ? input.employeeCode.trim().toUpperCase()
      : undefined;
    if (nextEmployeeCode && nextEmployeeCode !== staff.employeeCode) {
      const dupCode = await prisma.staff.findFirst({
        where: { gymId, employeeCode: nextEmployeeCode, id: { not: staffId } },
        select: { id: true },
      });
      if (dupCode) {
        throw new AppError(
          'A staff member with this Employee ID already exists',
          409,
          'EMPLOYEE_CODE_EXISTS'
        );
      }
    }

    const nextPhone =
      input.phone !== undefined
        ? input.phone.trim()
        : input.mobile !== undefined
        ? input.mobile.trim()
        : undefined;
    if (nextPhone && nextPhone !== staff.phone) {
      const dupPhone = await prisma.staff.findFirst({
        where: { gymId, phone: nextPhone, id: { not: staffId } },
        select: { id: true },
      });
      if (dupPhone) {
        throw new AppError(
          'A staff member with this phone number already exists in your gym',
          409,
          'PHONE_EXISTS'
        );
      }
    }

    const nextEmail =
      input.email !== undefined
        ? input.email
          ? input.email.trim().toLowerCase()
          : null
        : undefined;

    if (nextEmail !== undefined) {
      if (staff.userId && nextEmail === null) {
        throw new AppError(
          'Email cannot be cleared while a login account is linked',
          400,
          'EMAIL_REQUIRED_FOR_LOGIN'
        );
      }
      if (nextEmail && nextEmail !== staff.email) {
        const [dupStaffEmail, dupUserEmail] = await Promise.all([
          prisma.staff.findFirst({
            where: { gymId, email: nextEmail, id: { not: staffId } },
            select: { id: true },
          }),
          prisma.user.findFirst({
            where: {
              gymId,
              email: nextEmail,
              ...(staff.userId ? { id: { not: staff.userId } } : {}),
            },
            select: { id: true },
          }),
        ]);
        if (dupStaffEmail || dupUserEmail) {
          throw new AppError(
            'A user or staff member with this email already exists in your gym',
            409,
            'EMAIL_EXISTS'
          );
        }
      }
    }

    if (input.salary !== undefined && !actorAccess.canManageSalary) {
      throw new AppError(
        'Permission denied: you are not authorized to modify salary',
        403,
        'FORBIDDEN'
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (staff.userId && (input.fullName !== undefined || nextPhone !== undefined || nextEmail !== undefined)) {
        await tx.user.update({
          where: { id: staff.userId },
          data: {
            ...(input.fullName !== undefined ? { fullName: input.fullName.trim() } : {}),
            ...(nextPhone !== undefined ? { mobile: nextPhone } : {}),
            ...(nextEmail !== undefined && nextEmail !== null ? { email: nextEmail } : {}),
          },
        });
      }

      const updatedStaff = await tx.staff.update({
        where: { id: staffId },
        data: {
          ...(nextEmployeeCode !== undefined ? { employeeCode: nextEmployeeCode } : {}),
          ...(input.fullName !== undefined ? { fullName: input.fullName.trim() } : {}),
          ...(nextPhone !== undefined ? { phone: nextPhone } : {}),
          ...(nextEmail !== undefined ? { email: nextEmail } : {}),
          ...(input.profilePhoto !== undefined ? { profilePhoto: input.profilePhoto } : {}),
          ...(input.dateOfBirth !== undefined
            ? { dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null }
            : {}),
          ...(input.gender !== undefined ? { gender: input.gender } : {}),
          ...(input.address !== undefined ? { address: input.address?.trim() || null } : {}),
          ...(input.emergencyContact !== undefined
            ? { emergencyContact: input.emergencyContact?.trim() || null }
            : {}),
          ...(input.department !== undefined
            ? { department: input.department?.trim() || null }
            : {}),
          ...(input.designation !== undefined
            ? { designation: input.designation?.trim() || null }
            : {}),
          ...(input.employmentType !== undefined ? { employmentType: input.employmentType } : {}),
          ...(input.joiningDate !== undefined
            ? { joiningDate: input.joiningDate ? new Date(input.joiningDate) : null }
            : {}),
          ...(input.salary !== undefined ? { salary: input.salary } : {}),
        },
        include: {
          user: { select: STAFF_USER_SELECT },
        },
      });

      if (input.salary !== undefined && input.salary !== null) {
        await tx.staffSalary.updateMany({
          where: { staffId, isCurrent: true },
          data: { isCurrent: false },
        });
        await tx.staffSalary.create({
          data: {
            gymId,
            staffId,
            salaryType: 'monthly',
            basicSalary: input.salary,
            allowances: 0,
            deductions: 0,
            effectiveFrom: new Date(),
            notes: 'Updated from staff profile',
            isCurrent: true,
            createdById: actorUserId,
          },
        });
      }

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'update_staff',
          entityType: 'staff',
          entityId: staffId,
          oldValues: {
            employeeCode: staff.employeeCode,
            fullName: staff.fullName,
            phone: staff.phone,
            email: staff.email,
            department: staff.department,
            designation: staff.designation,
            employmentType: staff.employmentType,
          },
          newValues: {
            employeeCode: updatedStaff.employeeCode,
            fullName: updatedStaff.fullName,
            phone: updatedStaff.phone,
            email: updatedStaff.email,
            department: updatedStaff.department,
            designation: updatedStaff.designation,
            employmentType: updatedStaff.employmentType,
          },
          ipAddress,
        },
        tx
      );

      return this.formatStaffSummary(updatedStaff);
    });

    return updated;
  }

  async updateStaffStatus(
    gymId: string,
    staffId: string,
    actorUserId: string,
    input: UpdateStaffStatusInput,
    ipAddress?: string
  ) {
    const staff = await prisma.staff.findFirst({
      where: { id: staffId, gymId },
      include: {
        user: {
          include: {
            roles: {
              include: { role: true },
            },
          },
        },
      },
    });

    if (!staff) {
      throw new AppError('Staff member not found', 404, 'STAFF_NOT_FOUND');
    }

    if (staff.userId && staff.userId === actorUserId && input.status === 'inactive') {
      throw new AppError('You cannot deactivate your own staff account', 400, 'CANNOT_DEACTIVATE_SELF');
    }

    const isOwner = staff.user?.roles.some((r) => r.role.slug === 'owner') ?? false;
    if (isOwner && input.status === 'inactive') {
      throw new AppError(
        'The primary Gym Owner account cannot be deactivated',
        403,
        'CANNOT_DEACTIVATE_OWNER'
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.staff.update({
        where: { id: staffId },
        data: { status: input.status },
      });

      if (staff.userId) {
        await tx.user.update({
          where: { id: staff.userId },
          data: { status: input.status },
        });
      }

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'update_staff_status',
          entityType: 'staff',
          entityId: staffId,
          oldValues: { status: staff.status, userStatus: staff.user?.status ?? null },
          newValues: { status: input.status, userStatus: staff.userId ? input.status : null },
          ipAddress,
        },
        tx
      );
    });

    return { id: staffId, status: input.status };
  }

  async getStaffRoles(gymId: string, staffId: string) {
    const staff = await prisma.staff.findFirst({
      where: { id: staffId, gymId },
      include: {
        user: {
          include: {
            roles: {
              include: {
                role: {
                  select: {
                    id: true,
                    name: true,
                    slug: true,
                    description: true,
                    isSystem: true,
                    status: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!staff) {
      throw new AppError('Staff member not found', 404, 'STAFF_NOT_FOUND');
    }

    return staff.user ? staff.user.roles.map((r) => r.role) : [];
  }

  async assignStaffRoles(
    gymId: string,
    staffId: string,
    actorUserId: string,
    input: AssignStaffRolesInput,
    ipAddress?: string
  ) {
    const actorAccess = await this.getActorAccess(actorUserId);

    const staff = await prisma.staff.findFirst({
      where: { id: staffId, gymId },
      include: {
        user: {
          include: {
            roles: {
              include: { role: true },
            },
          },
        },
      },
    });

    if (!staff) {
      throw new AppError('Staff member not found', 404, 'STAFF_NOT_FOUND');
    }

    if (!staff.userId || !staff.user) {
      throw new AppError(
        'This staff member does not have an ERP login account. Enable login access before assigning roles.',
        400,
        'LOGIN_ACCOUNT_REQUIRED'
      );
    }

    if (staff.userId === actorUserId) {
      throw new AppError(
        'You cannot modify your own roles or privileges',
        403,
        'CANNOT_MODIFY_OWN_ROLES'
      );
    }

    const uniqueRoleIds = Array.from(new Set(input.roleIds));

    // Verify all role IDs exist and are active
    const validRoles = await prisma.role.findMany({
      where: {
        id: { in: uniqueRoleIds },
        OR: [{ gymId }, { gymId: null }],
        status: 'active',
      },
      select: { id: true, name: true, slug: true },
    });

    if (validRoles.length !== uniqueRoleIds.length) {
      throw new AppError('One or more selected role IDs are invalid or inactive', 400, 'INVALID_ROLES');
    }

    const targetIsCurrentlyOwner = staff.user.roles.some((r) => r.role.slug === 'owner');
    const newIncludesOwner = validRoles.some((r) => r.slug === 'owner');

    if (!actorAccess.isOwner && (targetIsCurrentlyOwner || newIncludesOwner)) {
      throw new AppError(
        'Only a Gym Owner can assign or modify the Owner role',
        403,
        'FORBIDDEN'
      );
    }

    if (targetIsCurrentlyOwner && !newIncludesOwner) {
      const otherOwnersCount = await prisma.userRole.count({
        where: {
          userId: { not: staff.userId },
          role: { slug: 'owner', status: 'active' },
          user: { gymId, status: 'active' },
        },
      });
      if (otherOwnersCount === 0) {
        throw new AppError(
          'Cannot remove the Owner role from the primary Gym Owner',
          403,
          'CANNOT_REMOVE_LAST_OWNER'
        );
      }
    }

    const oldRoleIds = staff.user.roles.map((r) => r.roleId);
    const linkedUserId = staff.userId;

    await prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({
        where: { userId: linkedUserId },
      });

      await tx.userRole.createMany({
        data: uniqueRoleIds.map((rId) => ({
          userId: linkedUserId,
          roleId: rId,
          assignedBy: actorUserId,
        })),
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'assign_staff_roles',
          entityType: 'staff',
          entityId: staffId,
          oldValues: { roleIds: oldRoleIds },
          newValues: { roleIds: uniqueRoleIds },
          ipAddress,
        },
        tx
      );
    });

    return {
      staffId,
      userId: linkedUserId,
      roles: validRoles,
    };
  }

  async toggleLoginAccess(
    gymId: string,
    staffId: string,
    actorUserId: string,
    input: ToggleLoginAccessInput,
    ipAddress?: string
  ) {
    const actorAccess = await this.getActorAccess(actorUserId);

    const staff = await prisma.staff.findFirst({
      where: { id: staffId, gymId },
      include: {
        user: {
          include: {
            roles: {
              include: { role: true },
            },
          },
        },
      },
    });

    if (!staff) {
      throw new AppError('Staff member not found', 404, 'STAFF_NOT_FOUND');
    }

    if (!input.enabled) {
      if (!staff.userId || !staff.user) {
        return {
          staffId,
          hasLoginAccount: false,
          hasLoginAccess: false,
          userStatus: null,
        };
      }

      if (staff.userId === actorUserId) {
        throw new AppError(
          'You cannot disable your own login access',
          400,
          'CANNOT_DISABLE_OWN_LOGIN'
        );
      }

      const isOwner = staff.user.roles.some((r) => r.role.slug === 'owner');
      if (isOwner) {
        throw new AppError(
          'Cannot disable login access for a Gym Owner account',
          403,
          'CANNOT_DISABLE_OWNER_LOGIN'
        );
      }

      const linkedUserId = staff.userId;
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: linkedUserId },
          data: { status: 'inactive' },
        });

        await auditService.log(
          {
            gymId,
            userId: actorUserId,
            action: 'disable_staff_login',
            entityType: 'staff',
            entityId: staffId,
            oldValues: { userStatus: staff.user!.status },
            newValues: { userStatus: 'inactive' },
            ipAddress,
          },
          tx
        );
      });

      return {
        staffId,
        hasLoginAccount: true,
        hasLoginAccess: false,
        userStatus: 'inactive',
      };
    }

    // Enabling login access
    if (staff.status !== 'active') {
      throw new AppError(
        'Cannot enable login access for an inactive staff member. Activate staff employment first.',
        400,
        'STAFF_INACTIVE'
      );
    }

    const requestedRoleIds = input.roleIds ? Array.from(new Set(input.roleIds)) : [];
    if (requestedRoleIds.length > 0) {
      if (staff.userId && staff.userId === actorUserId) {
        throw new AppError(
          'You cannot modify your own roles or privileges',
          403,
          'CANNOT_MODIFY_OWN_ROLES'
        );
      }
      const validRoles = await prisma.role.findMany({
        where: {
          id: { in: requestedRoleIds },
          OR: [{ gymId }, { gymId: null }],
          status: 'active',
        },
        select: { id: true, slug: true },
      });
      if (validRoles.length !== requestedRoleIds.length) {
        throw new AppError('One or more selected role IDs are invalid or inactive', 400, 'INVALID_ROLES');
      }
      if (!actorAccess.isOwner && validRoles.some((r) => r.slug === 'owner')) {
        throw new AppError('Only a Gym Owner can assign the Owner role', 403, 'FORBIDDEN');
      }
    }

    if (staff.userId && staff.user) {
      const linkedUserId = staff.userId;
      const passwordHash = input.password ? await hashPassword(input.password) : undefined;

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: linkedUserId },
          data: {
            status: 'active',
            ...(passwordHash ? { passwordHash } : {}),
          },
        });

        if (requestedRoleIds.length > 0) {
          await tx.userRole.deleteMany({ where: { userId: linkedUserId } });
          await tx.userRole.createMany({
            data: requestedRoleIds.map((rId) => ({
              userId: linkedUserId,
              roleId: rId,
              assignedBy: actorUserId,
            })),
          });
        }

        await auditService.log(
          {
            gymId,
            userId: actorUserId,
            action: 'enable_staff_login',
            entityType: 'staff',
            entityId: staffId,
            oldValues: { userStatus: staff.user!.status },
            newValues: { userStatus: 'active', rolesUpdated: requestedRoleIds.length > 0 },
            ipAddress,
          },
          tx
        );
      });

      return {
        staffId,
        userId: linkedUserId,
        hasLoginAccount: true,
        hasLoginAccess: true,
        userStatus: 'active',
      };
    }

    // Create a brand new User login and link to this Staff profile
    const loginEmail = (input.email || staff.email || '').trim().toLowerCase();
    if (!loginEmail) {
      throw new AppError(
        'An email address is required to create an ERP login account',
        400,
        'EMAIL_REQUIRED_FOR_LOGIN'
      );
    }

    const existingUser = await prisma.user.findFirst({
      where: { gymId, email: loginEmail },
      select: { id: true },
    });
    if (existingUser) {
      throw new AppError(
        'A login account with this email already exists in your gym',
        409,
        'EMAIL_EXISTS'
      );
    }

    const existingStaffEmail = await prisma.staff.findFirst({
      where: { gymId, email: loginEmail, id: { not: staffId } },
      select: { id: true },
    });
    if (existingStaffEmail) {
      throw new AppError(
        'Another staff member already uses this email address',
        409,
        'EMAIL_EXISTS'
      );
    }

    const rawPassword = input.password || this.generateSecureTempPassword();
    const generatedTempPassword = input.password ? null : rawPassword;
    const passwordHash = await hashPassword(rawPassword);

    const newUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          gymId,
          fullName: staff.fullName,
          email: loginEmail,
          mobile: staff.phone,
          passwordHash,
          status: 'active',
        },
      });

      await tx.staff.update({
        where: { id: staffId },
        data: {
          userId: user.id,
          email: loginEmail,
        },
      });

      if (requestedRoleIds.length > 0) {
        await tx.userRole.createMany({
          data: requestedRoleIds.map((rId) => ({
            userId: user.id,
            roleId: rId,
            assignedBy: actorUserId,
          })),
        });
      }

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'create_staff_login',
          entityType: 'staff',
          entityId: staffId,
          newValues: { userId: user.id, email: loginEmail, roleIds: requestedRoleIds },
          ipAddress,
        },
        tx
      );

      return user;
    });

    return {
      staffId,
      userId: newUser.id,
      hasLoginAccount: true,
      hasLoginAccess: true,
      userStatus: 'active',
      ...(generatedTempPassword
        ? {
            temporaryPassword: generatedTempPassword,
            temporaryPasswordNotice:
              'Share this one-time temporary password securely with the staff member. It will not be shown again.',
          }
        : {}),
    };
  }

  async getStaffSalaryHistory(gymId: string, staffId: string) {
    const staff = await prisma.staff.findFirst({
      where: { id: staffId, gymId },
      select: { id: true, fullName: true, employeeCode: true },
    });

    if (!staff) {
      throw new AppError('Staff member not found', 404, 'STAFF_NOT_FOUND');
    }

    const records = await prisma.staffSalary.findMany({
      where: { gymId, staffId },
      include: {
        createdBy: { select: { id: true, fullName: true } },
      },
      orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
    });

    return records.map((sal) => ({
      id: sal.id,
      salaryType: sal.salaryType,
      basicSalary: Number(sal.basicSalary),
      allowances: Number(sal.allowances),
      deductions: Number(sal.deductions),
      netReference: Number(sal.basicSalary) + Number(sal.allowances) - Number(sal.deductions),
      effectiveFrom: sal.effectiveFrom,
      notes: sal.notes,
      isCurrent: sal.isCurrent,
      createdBy: sal.createdBy,
      createdAt: sal.createdAt,
    }));
  }

  async upsertStaffSalary(
    gymId: string,
    staffId: string,
    actorUserId: string,
    input: UpsertStaffSalaryInput,
    ipAddress?: string
  ) {
    const staff = await prisma.staff.findFirst({
      where: { id: staffId, gymId },
      select: { id: true, salary: true },
    });

    if (!staff) {
      throw new AppError('Staff member not found', 404, 'STAFF_NOT_FOUND');
    }

    const created = await prisma.$transaction(async (tx) => {
      await tx.staffSalary.updateMany({
        where: { gymId, staffId, isCurrent: true },
        data: { isCurrent: false },
      });

      const salaryRecord = await tx.staffSalary.create({
        data: {
          gymId,
          staffId,
          salaryType: input.salaryType || 'monthly',
          basicSalary: input.basicSalary,
          allowances: input.allowances ?? 0,
          deductions: input.deductions ?? 0,
          effectiveFrom: new Date(input.effectiveFrom),
          notes: input.notes?.trim() || null,
          isCurrent: true,
          createdById: actorUserId,
        },
        include: {
          createdBy: { select: { id: true, fullName: true } },
        },
      });

      await tx.staff.update({
        where: { id: staffId },
        data: { salary: input.basicSalary },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'update_staff_salary',
          entityType: 'staff',
          entityId: staffId,
          newValues: {
            salaryType: salaryRecord.salaryType,
            effectiveFrom: input.effectiveFrom,
          },
          ipAddress,
        },
        tx
      );

      return salaryRecord;
    });

    return {
      id: created.id,
      salaryType: created.salaryType,
      basicSalary: Number(created.basicSalary),
      allowances: Number(created.allowances),
      deductions: Number(created.deductions),
      netReference:
        Number(created.basicSalary) + Number(created.allowances) - Number(created.deductions),
      effectiveFrom: created.effectiveFrom,
      notes: created.notes,
      isCurrent: created.isCurrent,
      createdBy: created.createdBy,
      createdAt: created.createdAt,
    };
  }

  private formatSalaryPayment(p: any) {
    return {
      id: p.id,
      staffId: p.staffId,
      staffSalaryId: p.staffSalaryId,
      paymentCode: p.paymentCode,
      payPeriod: p.payPeriod,
      paymentDate: p.paymentDate,
      paymentType: p.paymentType,
      baseSalarySnapshot: Number(p.baseSalarySnapshot),
      allowancesSnapshot: Number(p.allowancesSnapshot),
      deductionsSnapshot: Number(p.deductionsSnapshot),
      bonusAmount: Number(p.bonusAmount),
      extraDeduction: Number(p.extraDeduction),
      paidAmount: Number(p.paidAmount),
      paymentMethod: p.paymentMethod,
      transactionReference: p.transactionReference,
      status: p.status,
      notes: p.notes,
      voidReason: p.voidReason,
      voidedAt: p.voidedAt,
      voidedBy: p.voidedBy || null,
      createdBy: p.createdBy || null,
      createdAt: p.createdAt,
    };
  }

  private computeSalaryPaymentSummary(rawPayments: any[], monthlyPackageNet: number, targetPeriod?: string) {
    const now = new Date();
    const currentPayPeriod =
      targetPeriod || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const activePayments = rawPayments.filter((p) => p.status === 'paid');
    const totalPaidLifetime = activePayments.reduce((sum, p) => sum + Number(p.paidAmount), 0);
    const periodPayments = activePayments.filter((p) => p.payPeriod === currentPayPeriod);
    const paidCurrentPeriod = periodPayments.reduce((sum, p) => sum + Number(p.paidAmount), 0);
    const paidAgainstSalaryCurrentPeriod = periodPayments
      .filter((p) => p.paymentType !== 'bonus')
      .reduce((sum, p) => sum + Number(p.paidAmount), 0);
    const currentMonthRemaining = Math.max(0, monthlyPackageNet - paidAgainstSalaryCurrentPeriod);

    const latestPaid = activePayments[0] || null;

    return {
      currentPayPeriod,
      monthlyPackageNet,
      totalPaidLifetime,
      totalPaymentsCount: activePayments.length,
      paidCurrentPeriod,
      paidAgainstSalaryCurrentPeriod,
      currentMonthRemaining,
      lastPaymentDate: latestPaid ? latestPaid.paymentDate : null,
      lastPaymentAmount: latestPaid ? Number(latestPaid.paidAmount) : 0,
    };
  }

  async getStaffSalaryPayments(
    gymId: string,
    staffId: string,
    query: SalaryPaymentsFilterQuery
  ) {
    const staff = await prisma.staff.findFirst({
      where: { id: staffId, gymId },
      select: {
        id: true,
        salary: true,
        salaryHistory: {
          where: { isCurrent: true },
          take: 1,
          orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
        },
      },
    });

    if (!staff) {
      throw new AppError('Staff member not found', 404, 'STAFF_NOT_FOUND');
    }

    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const skip = (page - 1) * limit;

    const whereClause: any = { gymId, staffId };
    if (query.payPeriod) whereClause.payPeriod = query.payPeriod;
    if (query.paymentType && query.paymentType !== 'all') whereClause.paymentType = query.paymentType;
    if (query.status && query.status !== 'all') whereClause.status = query.status;

    const [total, items, allStaffPayments] = await Promise.all([
      prisma.staffSalaryPayment.count({ where: whereClause }),
      prisma.staffSalaryPayment.findMany({
        where: whereClause,
        include: {
          createdBy: { select: { id: true, fullName: true } },
          voidedBy: { select: { id: true, fullName: true } },
        },
        orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.staffSalaryPayment.findMany({
        where: { gymId, staffId },
        orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);

    const currentSal = staff.salaryHistory[0];
    const monthlyPackageNet = currentSal
      ? Number(currentSal.basicSalary) + Number(currentSal.allowances) - Number(currentSal.deductions)
      : staff.salary !== null
      ? Number(staff.salary)
      : 0;

    return {
      items: items.map((p) => this.formatSalaryPayment(p)),
      summary: this.computeSalaryPaymentSummary(
        allStaffPayments,
        monthlyPackageNet,
        query.payPeriod
      ),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async createStaffSalaryPayment(
    gymId: string,
    staffId: string,
    actorUserId: string,
    input: CreateStaffSalaryPaymentInput,
    ipAddress?: string
  ) {
    const staff = await prisma.staff.findFirst({
      where: { id: staffId, gymId },
      select: { id: true, fullName: true, employeeCode: true, salary: true },
    });

    if (!staff) {
      throw new AppError('Staff member not found', 404, 'STAFF_NOT_FOUND');
    }

    const paymentDate = new Date(input.paymentDate);
    const paymentYear = paymentDate.getFullYear();

    const created = await prisma.$transaction(async (tx) => {
      const currentSalary = await tx.staffSalary.findFirst({
        where: { gymId, staffId, isCurrent: true },
        orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
      });

      const paymentCode = await generateNextDocumentNumber(tx, gymId, 'SAL', paymentYear);

      const baseSnapshot = currentSalary
        ? Number(currentSalary.basicSalary)
        : staff.salary !== null
        ? Number(staff.salary)
        : 0;
      const allowancesSnapshot = currentSalary ? Number(currentSalary.allowances) : 0;
      const deductionsSnapshot = currentSalary ? Number(currentSalary.deductions) : 0;

      const payment = await tx.staffSalaryPayment.create({
        data: {
          gymId,
          staffId,
          staffSalaryId: currentSalary?.id || null,
          paymentCode,
          payPeriod: input.payPeriod,
          paymentDate,
          paymentType: input.paymentType || 'salary',
          baseSalarySnapshot: baseSnapshot,
          allowancesSnapshot,
          deductionsSnapshot,
          bonusAmount: input.bonusAmount ?? 0,
          extraDeduction: input.extraDeduction ?? 0,
          paidAmount: input.paidAmount,
          paymentMethod: input.paymentMethod,
          transactionReference: input.transactionReference?.trim() || null,
          status: 'paid',
          notes: input.notes?.trim() || null,
          createdById: actorUserId,
        },
        include: {
          createdBy: { select: { id: true, fullName: true } },
          voidedBy: { select: { id: true, fullName: true } },
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'pay_staff_salary',
          entityType: 'staff_salary_payment',
          entityId: payment.id,
          newValues: {
            staffId,
            employeeCode: staff.employeeCode,
            paymentCode,
            payPeriod: input.payPeriod,
            paymentType: payment.paymentType,
            paidAmount: Number(payment.paidAmount),
            paymentMethod: payment.paymentMethod,
          },
          ipAddress,
        },
        tx
      );

      return payment;
    });

    return this.formatSalaryPayment(created);
  }

  async voidStaffSalaryPayment(
    gymId: string,
    staffId: string,
    paymentId: string,
    actorUserId: string,
    input: VoidStaffSalaryPaymentInput,
    ipAddress?: string
  ) {
    const existing = await prisma.staffSalaryPayment.findFirst({
      where: { id: paymentId, gymId, staffId },
    });

    if (!existing) {
      throw new AppError('Salary payment record not found', 404, 'SALARY_PAYMENT_NOT_FOUND');
    }

    if (existing.status === 'voided') {
      throw new AppError('This salary payment is already voided', 400, 'ALREADY_VOIDED');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const voided = await tx.staffSalaryPayment.update({
        where: { id: paymentId },
        data: {
          status: 'voided',
          voidReason: input.reason.trim(),
          voidedAt: new Date(),
          voidedById: actorUserId,
        },
        include: {
          createdBy: { select: { id: true, fullName: true } },
          voidedBy: { select: { id: true, fullName: true } },
        },
      });

      await auditService.log(
        {
          gymId,
          userId: actorUserId,
          action: 'void_staff_salary_payment',
          entityType: 'staff_salary_payment',
          entityId: paymentId,
          oldValues: { status: existing.status, paidAmount: Number(existing.paidAmount) },
          newValues: { status: 'voided', voidReason: input.reason.trim() },
          ipAddress,
        },
        tx
      );

      return voided;
    });

    return this.formatSalaryPayment(updated);
  }
}

export const staffService = new StaffService();
