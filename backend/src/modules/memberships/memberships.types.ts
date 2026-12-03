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
  initialPaymentMethod?: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'online';
  paymentReference?: string;
  notes?: string;
  idempotencyKey?: string;
}

export interface MasterCreateMembershipInput {
  planSelectionMode?: 'existing' | 'custom';
  planId?: string | null;
  newPlan?: {
    name: string;
    description?: string | null;
    durationValue: number;
    durationUnit: 'days' | 'months' | 'years';
    price: number;
    saveAsTemplate?: boolean;
  } | null;
  assignToMember?: boolean;
  memberId?: string | null;
  schemeId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  discountAmount?: number;
  manualDiscountAmount?: number;
  finalAmount?: number;
  initialPaymentAmount?: number;
  initialPaymentMethod?: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'online';
  paymentReference?: string | null;
  notes?: string | null;
  renewalPolicy?: 'immediately' | 'after_expiry';
  idempotencyKey?: string | null;
}

export interface CreateSchemeInput {
  name: string;
  code: string;
  description?: string | null;
  discountType: 'fixed_amount' | 'percentage' | 'special_price';
  discountValue: number;
  startDate: string;
  endDate: string;
  usageLimit?: number | null;
  memberEligibility?: 'all' | 'new_members' | 'existing_members';
  applicablePlanIds?: string[];
  status?: 'active' | 'inactive';
}

export interface UpdateSchemeInput {
  name?: string;
  code?: string;
  description?: string | null;
  discountType?: 'fixed_amount' | 'percentage' | 'special_price';
  discountValue?: number;
  startDate?: string;
  endDate?: string;
  usageLimit?: number | null;
  memberEligibility?: 'all' | 'new_members' | 'existing_members';
  applicablePlanIds?: string[];
  status?: 'active' | 'inactive';
}

export interface FreezeMembershipInput {
  startDate: string;
  endDate: string;
  reason?: string | null;
}

export interface UnfreezeMembershipInput {
  reason?: string | null;
}

export interface RenewMembershipInput {
  planId?: string | null;
  renewalPolicy?: 'immediately' | 'after_expiry';
  startDate?: string | null;
  schemeId?: string | null;
  manualDiscountAmount?: number;
  initialPaymentAmount?: number;
  initialPaymentMethod?: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'online';
  paymentReference?: string | null;
  notes?: string | null;
  idempotencyKey?: string | null;
}

export interface ChangePlanInput {
  newPlanId: string;
  effectiveDate: string;
  adjustmentAmount?: number;
  paymentMethod?: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'online';
  paymentReference?: string | null;
  notes?: string | null;
  idempotencyKey?: string | null;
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
