export interface CreateInvoiceItemInput {
  planId?: string | null;
  description: string;
  quantity: number;
  unitPrice: number;
  discountAmount?: number;
  taxAmount?: number;
}

export interface CreateInvoiceInput {
  memberId: string;
  membershipId?: string | null;
  issueDate?: string;
  dueDate?: string;
  taxRate?: number;
  discountAmount?: number;
  schemeId?: string | null;
  schemeNameSnapshot?: string | null;
  schemeCodeSnapshot?: string | null;
  notes?: string | null;
  idempotencyKey?: string | null;
  items: CreateInvoiceItemInput[];
}

export interface InvoiceListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  memberId?: string;
  overdueOnly?: boolean;
  startDate?: string;
  endDate?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}
