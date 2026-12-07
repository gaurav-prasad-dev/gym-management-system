export type EmploymentType = 'full_time' | 'part_time' | 'contract';
export type EmploymentStatus = 'active' | 'inactive';
export type SalaryType = 'monthly' | 'hourly';

export interface StaffSalaryInput {
  salaryType?: SalaryType;
  basicSalary: number;
  allowances?: number;
  deductions?: number;
  effectiveFrom: string; // YYYY-MM-DD
  notes?: string | null;
}

export interface CreateStaffInput {
  fullName: string;
  phone?: string;
  mobile?: string;
  email?: string | null;
  profilePhoto?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  address?: string | null;
  emergencyContact?: string | null;
  employeeCode?: string;
  department?: string | null;
  designation?: string | null;
  employmentType?: EmploymentType;
  joiningDate?: string | null;
  status?: EmploymentStatus;
  createLoginAccount?: boolean;
  loginAccountStatus?: EmploymentStatus;
  password?: string | null;
  roleIds?: string[];
  salary?: number | null;
  salaryInfo?: StaffSalaryInput | null;
}

export interface UpdateStaffInput {
  fullName?: string;
  phone?: string;
  mobile?: string;
  email?: string | null;
  profilePhoto?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  address?: string | null;
  emergencyContact?: string | null;
  employeeCode?: string;
  department?: string | null;
  designation?: string | null;
  employmentType?: EmploymentType;
  joiningDate?: string | null;
  salary?: number | null;
}

export interface UpdateStaffStatusInput {
  status: EmploymentStatus;
}

export interface AssignStaffRolesInput {
  roleIds: string[];
}

export interface ToggleLoginAccessInput {
  enabled: boolean;
  email?: string | null;
  password?: string | null;
  roleIds?: string[];
}

export interface UpsertStaffSalaryInput {
  salaryType?: SalaryType;
  basicSalary: number;
  allowances?: number;
  deductions?: number;
  effectiveFrom: string;
  notes?: string | null;
}

export interface StaffFilterQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  roleId?: string;
  department?: string;
  designation?: string;
  loginAccess?: 'enabled' | 'disabled' | 'none';
  sortBy?: 'createdAt' | 'fullName' | 'employeeCode' | 'joiningDate' | 'status' | 'designation';
  sortOrder?: 'asc' | 'desc';
}
