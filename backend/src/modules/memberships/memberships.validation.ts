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
  initialPaymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer']).optional(),
  paymentReference: z.string().trim().max(150).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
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
