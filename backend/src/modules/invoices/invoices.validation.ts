import { z } from 'zod';

export const invoiceIdParamSchema = z.object({
  id: z.string().uuid('Invalid invoice ID'),
});

export const createInvoiceItemSchema = z.object({
  planId: z.string().uuid('Invalid plan ID').optional().nullable(),
  description: z.string().trim().min(1, 'Item description is required').max(255),
  quantity: z.coerce.number().int().positive('Quantity must be at least 1').default(1),
  unitPrice: z.coerce.number().min(0, 'Unit price cannot be negative'),
  discountAmount: z.coerce.number().min(0).default(0),
  taxAmount: z.coerce.number().min(0).default(0),
});

export const createInvoiceSchema = z.object({
  memberId: z.string().uuid('Invalid member ID'),
  membershipId: z.string().uuid('Invalid membership ID').optional().nullable(),
  issueDate: z.string().optional(),
  dueDate: z.string().optional(),
  taxRate: z.coerce.number().min(0).max(100).default(0),
  discountAmount: z.coerce.number().min(0).default(0),
  schemeId: z.string().uuid().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  idempotencyKey: z.string().trim().max(150).optional().nullable(),
  items: z.array(createInvoiceItemSchema).min(1, 'At least one invoice item is required'),
});

export const cancelInvoiceSchema = z.object({
  reason: z.string().trim().max(500).optional().nullable(),
});

export const invoiceListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().trim().optional(),
  status: z
    .enum(['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'CANCELLED', 'VOID', 'all', 'unpaid'])
    .optional(),
  memberId: z.string().uuid().optional(),
  overdueOnly: z
    .union([z.boolean(), z.string().transform((v) => v === 'true')])
    .optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  sortBy: z.enum(['issueDate', 'dueDate', 'totalAmount', 'createdAt', 'invoiceNumber']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
