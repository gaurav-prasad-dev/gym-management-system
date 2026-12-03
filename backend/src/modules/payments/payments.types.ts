export type PaymentMethodValue = 'cash' | 'upi' | 'card' | 'bank_transfer' | 'online';
export type PaymentStatusValue = 'successful' | 'pending' | 'failed';
export type RefundMethodValue = 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'ORIGINAL_METHOD';
export type RefundStatusValue = 'PENDING' | 'COMPLETED' | 'FAILED';

export interface SplitPaymentLineInput {
  amount: number;
  paymentMethod: PaymentMethodValue;
  transactionReference?: string | null;
  gatewayProvider?: string | null;
  gatewayOrderId?: string | null;
  notes?: string | null;
}

export interface InvoiceAllocationInput {
  invoiceId: string;
  allocatedAmount: number;
}

export interface CollectPaymentInput {
  memberId: string;
  invoiceId?: string | null;
  membershipId?: string | null;
  invoiceAllocations?: InvoiceAllocationInput[];
  payments?: SplitPaymentLineInput[];
  amount?: number;
  paymentMethod?: PaymentMethodValue;
  transactionReference?: string | null;
  gatewayProvider?: string | null;
  gatewayOrderId?: string | null;
  paymentDate?: string | null;
  notes?: string | null;
  idempotencyKey?: string | null;
  allowGeneralInvoice?: boolean;
}

export interface VerifyOnlinePaymentInput {
  status: 'successful' | 'failed';
  gatewayPaymentId?: string | null;
  gatewayOrderId?: string | null;
  transactionReference?: string | null;
  notes?: string | null;
}

export interface CreateRefundInput {
  amount: number;
  reason: string;
  refundMethod: RefundMethodValue;
  refundStatus?: RefundStatusValue;
  referenceNumber?: string | null;
  refundDate?: string | null;
}

export interface UpdateRefundStatusInput {
  refundStatus: RefundStatusValue;
  referenceNumber?: string | null;
}

export interface PaymentListQuery {
  page?: number;
  limit?: number;
  search?: string;
  paymentMethod?: string;
  status?: string;
  memberId?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PendingPaymentsQuery {
  page?: number;
  limit?: number;
  search?: string;
  overdueOnly?: boolean;
  status?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface RefundListQuery {
  page?: number;
  limit?: number;
  search?: string;
  refundStatus?: string;
  refundMethod?: string;
  startDate?: string;
  endDate?: string;
}
