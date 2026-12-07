import { z } from 'zod';

const emptyToNull = (val: unknown) => (typeof val === 'string' && val.trim() === '' ? null : val);
const emptyToUndefined = (val: unknown) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

const phoneRegex = /^[0-9+ -]{7,20}$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const optionalNullableString = (max: number) =>
  z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional());

const optionalNullableDate = z.preprocess(
  emptyToNull,
  z.string().regex(dateRegex, 'Date must be in YYYY-MM-DD format').nullable().optional()
);

const optionalPassword = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .optional()
);

export const staffSalaryInputSchema = z.object({
  salaryType: z.enum(['monthly', 'hourly']).default('monthly'),
  basicSalary: z.coerce.number().positive('Basic salary must be greater than zero'),
  allowances: z.coerce.number().min(0, 'Allowances cannot be negative').default(0),
  deductions: z.coerce.number().min(0, 'Deductions cannot be negative').default(0),
  effectiveFrom: z.string().regex(dateRegex, 'Effective date must be in YYYY-MM-DD format'),
  notes: optionalNullableString(1000),
});

export const createStaffSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(150),
    phone: z.preprocess(
      emptyToUndefined,
      z.string().trim().regex(phoneRegex, 'Invalid phone number format').optional()
    ),
    mobile: z.preprocess(
      emptyToUndefined,
      z.string().trim().regex(phoneRegex, 'Invalid phone number format').optional()
    ),
    email: z.preprocess(
      emptyToNull,
      z.string().trim().email('Invalid email address').toLowerCase().nullable().optional()
    ),
    profilePhoto: optionalNullableString(2_000_000),
    dateOfBirth: optionalNullableDate,
    gender: z.preprocess(
      emptyToNull,
      z.enum(['male', 'female', 'other']).nullable().optional()
    ),
    address: optionalNullableString(1000),
    emergencyContact: optionalNullableString(150),
    employeeCode: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(3).max(50).optional()
    ),
    department: optionalNullableString(100),
    designation: optionalNullableString(100),
    employmentType: z.enum(['full_time', 'part_time', 'contract']).default('full_time'),
    joiningDate: optionalNullableDate,
    status: z.enum(['active', 'inactive']).default('active'),
    createLoginAccount: z.boolean().optional(),
    loginAccountStatus: z.enum(['active', 'inactive']).optional(),
    password: optionalPassword,
    roleIds: z.array(z.string().uuid('Invalid role ID')).optional(),
    salary: z.preprocess(
      (v) => (v === '' || v === null ? undefined : v),
      z.coerce.number().positive('Salary must be greater than zero').optional()
    ),
    salaryInfo: staffSalaryInputSchema.optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (!data.phone && !data.mobile) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['phone'],
        message: 'Phone number is required',
      });
    }
    if (data.createLoginAccount && !data.email) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['email'],
        message: 'Email is required when login access is enabled',
      });
    }
  });

export const updateStaffSchema = z.object({
  fullName: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(2, 'Full name must be at least 2 characters').max(150).optional()
  ),
  phone: z.preprocess(
    emptyToUndefined,
    z.string().trim().regex(phoneRegex, 'Invalid phone number format').optional()
  ),
  mobile: z.preprocess(
    emptyToUndefined,
    z.string().trim().regex(phoneRegex, 'Invalid phone number format').optional()
  ),
  email: z.preprocess(
    emptyToNull,
    z.string().trim().email('Invalid email address').toLowerCase().nullable().optional()
  ),
  profilePhoto: optionalNullableString(2_000_000),
  dateOfBirth: optionalNullableDate,
  gender: z.preprocess(
    emptyToNull,
    z.enum(['male', 'female', 'other']).nullable().optional()
  ),
  address: optionalNullableString(1000),
  emergencyContact: optionalNullableString(150),
  employeeCode: z.preprocess(
    emptyToUndefined,
    z.string().trim().min(3).max(50).optional()
  ),
  department: optionalNullableString(100),
  designation: optionalNullableString(100),
  employmentType: z.enum(['full_time', 'part_time', 'contract']).optional(),
  joiningDate: optionalNullableDate,
  salary: z.preprocess(
    (v) => (v === '' || v === null ? undefined : v),
    z.coerce.number().positive('Salary must be greater than zero').optional()
  ),
});

export const updateStaffStatusSchema = z.object({
  status: z.enum(['active', 'inactive'], {
    errorMap: () => ({ message: "Status must be 'active' or 'inactive'" }),
  }),
});

export const assignStaffRolesSchema = z.object({
  roleIds: z.array(z.string().uuid('Invalid role ID')).min(1, 'At least one role ID is required'),
});

export const toggleLoginAccessSchema = z.object({
  enabled: z.boolean(),
  email: z.preprocess(
    emptyToNull,
    z.string().trim().email('Invalid email address').toLowerCase().nullable().optional()
  ),
  password: optionalPassword,
  roleIds: z.array(z.string().uuid('Invalid role ID')).optional(),
});

export const upsertSalarySchema = staffSalaryInputSchema;

export const staffIdParamSchema = z.object({
  id: z.string().uuid('Invalid staff ID'),
});

export const staffListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  status: z.preprocess(emptyToUndefined, z.enum(['active', 'inactive', 'all']).optional()),
  roleId: z.preprocess(emptyToUndefined, z.string().uuid('Invalid role ID').optional()),
  department: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  designation: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  loginAccess: z.preprocess(
    emptyToUndefined,
    z.enum(['enabled', 'disabled', 'none']).optional()
  ),
  sortBy: z
    .enum(['createdAt', 'fullName', 'employeeCode', 'joiningDate', 'status', 'designation'])
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
