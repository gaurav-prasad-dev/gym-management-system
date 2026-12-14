export interface CreateMemberInput {
  firstName: string;
  lastName: string;
  profileImage?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null; // YYYY-MM-DD
  joiningDate?: string | null; // YYYY-MM-DD
  occupation?: string | null;
  phone: string;
  alternatePhone?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  emergencyContactName?: string | null;
  emergencyContactRelation?: string | null;
  emergencyContactPhone?: string | null;
  source?: string | null;
  notes?: string | null;
  bloodGroup?: string | null;
  height?: string | null;
  weight?: string | null;
  fitnessGoal?: string | null;
  medicalConditions?: string | null;
  injuries?: string | null;
  allergies?: string | null;
  fitnessExperience?: string | null;
  referredBy?: string | null;
  tags?: string[];
}

export interface UpdateMemberInput {
  firstName?: string;
  lastName?: string;
  profileImage?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  joiningDate?: string | null;
  occupation?: string | null;
  phone?: string;
  alternatePhone?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  emergencyContactName?: string | null;
  emergencyContactRelation?: string | null;
  emergencyContactPhone?: string | null;
  source?: string | null;
  notes?: string | null;
  bloodGroup?: string | null;
  height?: string | null;
  weight?: string | null;
  fitnessGoal?: string | null;
  medicalConditions?: string | null;
  injuries?: string | null;
  allergies?: string | null;
  fitnessExperience?: string | null;
  referredBy?: string | null;
  tags?: string[];
}

export interface CreateMembershipInput {
  planId: string;
  startDate: string;
  endDate?: string;
  finalAmount?: number;
  discountAmount?: number;
}

export interface CreatePaymentInput {
  membershipId?: string;
  amount: number;
  paymentMethod: string;
  transactionReference?: string;
  notes?: string;
}

export interface CreateAttendanceInput {
  checkInAt?: string;
  checkOutAt?: string;
  method?: string;
  status?: string;
  notes?: string;
}

export interface MemberListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  city?: string;
  startDate?: string;
  endDate?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface MemberStatsResponse {
  totalMembers: number;
  activeMembers: number;
  inactiveMembers: number;
  frozenMembers: number;
  expiredMembers: number;
  archivedMembers: number;
  newThisMonth: number;
}
