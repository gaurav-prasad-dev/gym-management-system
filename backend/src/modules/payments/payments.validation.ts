import { z } from 'zod';

export const paymentIdParamSchema = z.object({
  id: z.string().uuid('Invalid payment ID'),
});

export const refundIdParamSchema = z.object({
  refundId: z.string().uuid('Invalid refund ID'),
});

export const memberIdParamSchema = z.object({
  memberId: z.string().uuid('Invalid member ID'),
});

export const invoiceIdParamSchema = z.object({
  invoiceId: z.string().uuid('Invalid invoice ID'),
});

const paymentMethodEnum = z.enum(['cash', 'upi', 'card', 'bank_transfer', 'online']);

export const splitPaymentLineSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than zero'),
  paymentMethod: paymentMethodEnum,
  transactionReference: z.string().trim().max(150).optional().nullable(),
  gatewayProvider: z.string().trim().max(50).optional().nullable(),
  gatewayOrderId: z.string().trim().max(150).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const invoiceAllocationSchema = z.object({
  invoiceId: z.string().uuid('Invalid invoice ID'),
  allocatedAmount: z.coerce.number().positive('Allocated amount must be greater than zero'),
});

export const collectPaymentSchema = z.object({
  memberId: z.string().uuid('Invalid member ID'),
  invoiceId: z.string().uuid('Invalid invoice ID').optional().nullable(),
  membershipId: z.string().uuid('Invalid membership ID').optional().nullable(),
  invoiceAllocations: z.array(invoiceAllocationSchema).optional(),
  payments: z.array(splitPaymentLineSchema).min(1).optional(),
  amount: z.coerce.number().positive('Amount must be greater than zero').optional(),
  paymentMethod: paymentMethodEnum.optional(),
  transactionReference: z.string().trim().max(150).optional().nullable(),
  gatewayProvider: z.string().trim().max(50).optional().nullable(),
  gatewayOrderId: z.string().trim().max(150).optional().nullable(),
  paymentDate: z.string().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  idempotencyKey: z.string().trim().max(150).optional().nullable(),
});

export const verifyOnlinePaymentSchema = z.object({
  status: z.enum(['successful', 'failed']),
  gatewayPaymentId: z.string().trim().max(150).optional().nullable(),
  gatewayOrderId: z.string().trim().max(150).optional().nullable(),
  transactionReference: z.string().trim().max(150).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const createRefundSchema = z.object({
  amount: z.coerce.number().positive('Refund amount must be greater than zero'),
  reason: z.string().trim().min(2, 'Refund reason is required').max(1000),
  refundMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'ORIGINAL_METHOD']).default('CASH'),
  refundStatus: z.enum(['PENDING', 'COMPLETED', 'FAILED']).default('COMPLETED'),
  referenceNumber: z.string().trim().max(150).optional().nullable(),
  refundDate: z.string().optional().nullable(),
});

export const updateRefundStatusSchema = z.object({
  refundStatus: z.enum(['PENDING', 'COMPLETED', 'FAILED']),
  referenceNumber: z.string().trim().max(150).optional().nullable(),
});

export const paymentListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().trim().optional(),
  paymentMethod: z.enum(['cash', 'upi', 'card', 'bank_transfer', 'online', 'all']).optional(),
  status: z.enum(['successful', 'pending', 'failed', 'all']).optional(),
  memberId: z.string().uuid().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  sortBy: z.enum(['receivedAt', 'amount', 'createdAt', 'receiptNumber', 'transactionNumber']).default('receivedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const pendingPaymentsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().trim().optional(),
  overdueOnly: z
    .union([z.boolean(), z.string().transform((v) => v === 'true')])
    .optional(),
  status: z.enum(['ISSUED', 'PARTIALLY_PAID', 'OVERDUE', 'all']).optional(),
  sortBy: z.enum(['dueDate', 'issueDate', 'totalAmount', 'createdAt']).default('dueDate'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export const refundListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().trim().optional(),
  refundStatus: z.enum(['PENDING', 'COMPLETED', 'FAILED', 'all']).optional(),
  refundMethod: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'ORIGINAL_METHOD', 'all']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});
