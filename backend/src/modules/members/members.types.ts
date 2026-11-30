export interface CreateMemberInput {
  firstName: string;
  lastName: string;
  profileImage?: string;
  gender?: string;
  dateOfBirth?: string; // YYYY-MM-DD
  occupation?: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  emergencyContactName?: string;
  emergencyContactRelation?: string;
  emergencyContactPhone?: string;
  source?: string;
  notes?: string;
  bloodGroup?: string;
  height?: string;
  weight?: string;
  fitnessGoal?: string;
  medicalConditions?: string;
  injuries?: string;
  allergies?: string;
  fitnessExperience?: string;
  referredBy?: string;
  tags?: string[];
}

export interface UpdateMemberInput {
  firstName?: string;
  lastName?: string;
  profileImage?: string;
  gender?: string;
  dateOfBirth?: string;
  occupation?: string;
  phone?: string;
  alternatePhone?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  emergencyContactName?: string;
  emergencyContactRelation?: string;
  emergencyContactPhone?: string;
  source?: string;
  notes?: string;
  bloodGroup?: string;
  height?: string;
  weight?: string;
  fitnessGoal?: string;
  medicalConditions?: string;
  injuries?: string;
  allergies?: string;
  fitnessExperience?: string;
  referredBy?: string;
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
  newThisMonth: number;
}
