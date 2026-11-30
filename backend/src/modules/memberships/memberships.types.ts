export interface CreatePlanInput {
  name: string;
  description?: string;
  durationValue: number;
  durationUnit: 'days' | 'months' | 'years';
  price: number;
}

export interface UpdatePlanInput {
  name?: string;
  description?: string;
  durationValue?: number;
  durationUnit?: 'days' | 'months' | 'years';
  price?: number;
  status?: 'active' | 'inactive';
}

export interface AssignMembershipInput {
  memberId: string;
  planId: string;
  startDate: string;
  endDate?: string;
  discountAmount?: number;
  finalAmount?: number;
  initialPaymentAmount?: number;
  initialPaymentMethod?: 'cash' | 'upi' | 'card' | 'bank_transfer';
  paymentReference?: string;
  notes?: string;
}

export interface SubscriptionsQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  planId?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface MembershipStatsResponse {
  totalPlans: number;
  activeSubscriptions: number;
  expiringSoon: number;
  totalRevenue: number;
}
