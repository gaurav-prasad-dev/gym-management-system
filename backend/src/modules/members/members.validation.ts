import { z } from 'zod';

export const createMemberSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(100),
  lastName: z.string().trim().min(1, 'Last name is required').max(100),
  profileImage: z.string().max(2_000_000, 'Profile image payload is too large').optional().nullable(),
  gender: z.enum(['male', 'female', 'other']).optional().nullable(),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
    .optional()
    .nullable(),
  joiningDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Joining date must be in YYYY-MM-DD format')
    .optional()
    .nullable(),
  occupation: z.string().trim().max(100).optional().nullable(),
  phone: z
    .string()
    .trim()
    .min(7, 'Phone number must be at least 7 digits')
    .max(20)
    .regex(/^[0-9+ -]{7,20}$/, 'Invalid phone number format'),
  alternatePhone: z
    .string()
    .trim()
    .regex(/^[0-9+ -]{7,20}$/, 'Invalid phone number format')
    .optional()
    .nullable(),
  email: z.string().trim().email('Invalid email address').optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  pincode: z.string().trim().max(10).optional().nullable(),
  emergencyContactName: z.string().trim().max(150).optional().nullable(),
  emergencyContactRelation: z.string().trim().max(100).optional().nullable(),
  emergencyContactPhone: z
    .string()
    .trim()
    .regex(/^[0-9+ -]{7,20}$/, 'Invalid phone number format')
    .optional()
    .nullable(),
  source: z.string().trim().max(50).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  bloodGroup: z.string().trim().max(10).optional().nullable(),
  height: z.string().trim().max(20).optional().nullable(),
  weight: z.string().trim().max(20).optional().nullable(),
  fitnessGoal: z.string().trim().max(100).optional().nullable(),
  medicalConditions: z.string().trim().max(1000).optional().nullable(),
  injuries: z.string().trim().max(1000).optional().nullable(),
  allergies: z.string().trim().max(1000).optional().nullable(),
  fitnessExperience: z.string().trim().max(50).optional().nullable(),
  referredBy: z.string().trim().max(150).optional().nullable(),
  tags: z.array(z.string().trim()).optional(),
});

export const updateMemberSchema = createMemberSchema.partial();

export const updateMemberStatusSchema = z.object({
  status: z.enum(['active', 'inactive']),
});

export const memberIdParamSchema = z.object({
  id: z.string().uuid('Invalid member ID'),
});

export const memberListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().trim().optional(),
  status: z.enum(['active', 'inactive', 'frozen', 'expired', 'archived', 'all']).optional(),
  city: z.string().trim().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  sortBy: z.enum(['fullName', 'memberCode', 'joiningDate', 'createdAt', 'phone', 'city', 'status']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createMembershipSchema = z.object({
  planId: z.string().uuid('Invalid plan ID'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().optional(),
  finalAmount: z.coerce.number().min(0).optional(),
  discountAmount: z.coerce.number().min(0).optional().default(0),
});

export const createPaymentSchema = z.object({
  membershipId: z.string().uuid('Invalid membership ID').optional().nullable(),
  invoiceId: z.string().uuid('Invalid invoice ID').optional().nullable(),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  paymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'online']),
  transactionReference: z.string().trim().max(150).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  idempotencyKey: z.string().trim().max(150).optional().nullable(),
});

export const createAttendanceSchema = z.object({
  checkInAt: z.string().optional(),
  checkOutAt: z.string().optional().nullable(),
  method: z.enum(['manual', 'qr']).default('manual'),
  status: z.string().default('present'),
  notes: z.string().trim().max(500).optional().nullable(),
});
