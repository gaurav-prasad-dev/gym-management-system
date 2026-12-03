import { z } from 'zod';

export const createPlanSchema = z.object({
  name: z.string().trim().min(2, 'Plan name must be at least 2 characters').max(150),
  description: z.string().trim().max(1000).optional().nullable(),
  durationValue: z.coerce.number().int().positive('Duration value must be greater than zero'),
  durationUnit: z.enum(['days', 'months', 'years']),
  price: z.coerce.number().min(0, 'Price must be non-negative'),
});

export const updatePlanSchema = createPlanSchema.partial().extend({
  status: z.enum(['active', 'inactive']).optional(),
});

export const planIdParamSchema = z.object({
  id: z.string().uuid('Invalid plan ID'),
});

export const assignMembershipSchema = z.object({
  memberId: z.string().uuid('Invalid member ID'),
  planId: z.string().uuid('Invalid plan ID'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().optional().nullable(),
  discountAmount: z.coerce.number().min(0).default(0),
  finalAmount: z.coerce.number().min(0).optional(),
  initialPaymentAmount: z.coerce.number().min(0).optional(),
  initialPaymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'online']).optional(),
  paymentReference: z.string().trim().max(150).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  idempotencyKey: z.string().trim().max(150).optional().nullable(),
});

export const masterCreateMembershipSchema = z.object({
  planSelectionMode: z.enum(['existing', 'custom']).default('existing'),
  planId: z.string().uuid().optional().nullable(),
  newPlan: z
    .object({
      name: z.string().trim().min(2, 'Plan name must be at least 2 characters').max(150),
      description: z.string().trim().max(1000).optional().nullable(),
      durationValue: z.coerce.number().int().positive('Duration value must be positive'),
      durationUnit: z.enum(['days', 'months', 'years']),
      price: z.coerce.number().min(0, 'Price must be non-negative'),
      saveAsTemplate: z.boolean().default(true),
    })
    .optional()
    .nullable(),
  assignToMember: z.boolean().default(true),
  memberId: z.string().uuid().optional().nullable(),
  schemeId: z.string().uuid().optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  discountAmount: z.coerce.number().min(0).default(0),
  manualDiscountAmount: z.coerce.number().min(0).default(0),
  finalAmount: z.coerce.number().min(0).optional(),
  initialPaymentAmount: z.coerce.number().min(0).optional(),
  initialPaymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'online']).optional(),
  paymentReference: z.string().trim().max(150).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  renewalPolicy: z.enum(['immediately', 'after_expiry']).optional(),
  idempotencyKey: z.string().trim().max(150).optional().nullable(),
});

// Scheme Schemas
export const createSchemeSchema = z.object({
  name: z.string().trim().min(2, 'Scheme name must be at least 2 characters').max(150),
  code: z.string().trim().min(2, 'Scheme code must be at least 2 characters').max(50).toUpperCase(),
  description: z.string().trim().max(1000).optional().nullable(),
  discountType: z.enum(['fixed_amount', 'percentage', 'special_price']),
  discountValue: z.coerce.number().min(0, 'Discount value must be non-negative'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  usageLimit: z.coerce.number().int().positive().optional().nullable(),
  memberEligibility: z.enum(['all', 'new_members', 'existing_members']).default('all'),
  applicablePlanIds: z.array(z.string().uuid()).default([]),
  status: z.enum(['active', 'inactive']).default('active'),
});

export const updateSchemeSchema = createSchemeSchema.partial();

export const schemeIdParamSchema = z.object({
  id: z.string().uuid('Invalid scheme ID'),
});

export const applicableSchemesQuerySchema = z.object({
  memberId: z.string().uuid('Invalid member ID').optional().nullable(),
  planId: z.string().uuid('Invalid plan ID'),
});

// Membership ID Param Schema
export const membershipIdParamSchema = z.object({
  id: z.string().uuid('Invalid membership ID'),
});

// Freeze & Unfreeze Schemas
export const freezeMembershipSchema = z.object({
  startDate: z.string().min(1, 'Freeze start date is required'),
  endDate: z.string().min(1, 'Freeze end date is required'),
  reason: z.string().trim().max(500).optional().nullable(),
});

export const unfreezeMembershipSchema = z.object({
  reason: z.string().trim().max(500).optional().nullable(),
});

// Renew Membership Schema
export const renewMembershipSchema = z.object({
  planId: z.string().uuid().optional().nullable(),
  renewalPolicy: z.enum(['immediately', 'after_expiry']).default('after_expiry'),
  startDate: z.string().optional().nullable(),
  schemeId: z.string().uuid().optional().nullable(),
  manualDiscountAmount: z.coerce.number().min(0).default(0),
  initialPaymentAmount: z.coerce.number().min(0).default(0),
  initialPaymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'online']).optional(),
  paymentReference: z.string().trim().max(150).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  idempotencyKey: z.string().trim().max(150).optional().nullable(),
});

// Change Plan Schema
export const changePlanSchema = z.object({
  newPlanId: z.string().uuid('Invalid new plan ID'),
  effectiveDate: z.string().min(1, 'Effective date is required'),
  adjustmentAmount: z.coerce.number().min(0).default(0),
  paymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'online']).optional(),
  paymentReference: z.string().trim().max(150).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  idempotencyKey: z.string().trim().max(150).optional().nullable(),
});

export const subscriptionsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().trim().optional(),
  status: z.enum(['active', 'expired', 'all', 'cancelled']).optional(),
  planId: z.string().uuid().optional(),
  sortBy: z.enum(['createdAt', 'startDate', 'endDate', 'finalAmount']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
