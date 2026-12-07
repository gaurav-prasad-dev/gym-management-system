export interface StaffRoleItem {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  isSystem?: boolean;
  status?: string;
}

export interface StaffSalaryRecord {
  id: string;
  salaryType: 'monthly' | 'hourly';
  basicSalary: number;
  allowances: number;
  deductions: number;
  netReference: number;
  effectiveFrom: string;
  notes?: string | null;
  isCurrent: boolean;
  createdBy?: { id: string; fullName: string } | null;
  createdAt: string;
}

export interface StaffRecord {
  id: string;
  userId: string | null;
  gymId: string;
  employeeCode: string;
  fullName: string;
  phone: string;
  mobile?: string;
  email: string | null;
  profilePhoto: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  address: string | null;
  emergencyContact: string | null;
  department: string | null;
  designation: string | null;
  employmentType: 'full_time' | 'part_time' | 'contract';
  joiningDate: string | null;
  status: 'active' | 'inactive';
  hasLoginAccount: boolean;
  hasLoginAccess: boolean;
  userStatus: string | null;
  lastLoginAt: string | null;
  roles: StaffRoleItem[];
  createdAt: string;
  updatedAt: string;
}

export interface StaffDetailRecord extends StaffRecord {
  effectivePermissions: string[];
  salaryRestricted: boolean;
  salary: number | null;
  currentSalary: StaffSalaryRecord | null;
  salaryHistory: StaffSalaryRecord[];
}

export interface StaffStats {
  totalStaff: number;
  activeStaff: number;
  inactiveStaff: number;
  staffWithoutLogin: number;
  departments: string[];
}

export function formatEmploymentType(type?: string | null): string {
  switch (type) {
    case 'full_time':
      return 'Full-time';
    case 'part_time':
      return 'Part-time';
    case 'contract':
      return 'Contract';
    default:
      return type || 'Full-time';
  }
}

export function formatDateOnly(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getInitials(name?: string | null): string {
  if (!name) return 'S';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}
