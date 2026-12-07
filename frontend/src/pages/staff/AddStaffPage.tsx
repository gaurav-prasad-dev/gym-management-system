import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FormSection } from '../../components/common/FormSection';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { Button } from '../../components/common/Button';
import {
  TextInput,
  SelectInput,
  TextAreaInput,
  FileUploadDropzone,
} from '../../components/common/FormFields';
import {
  User,
  Briefcase,
  ShieldCheck,
  IndianRupee,
  Save,
  AlertCircle,
  Phone,
  Mail,
  Calendar,
  Hash,
} from 'lucide-react';
import { StaffRoleItem } from './staffTypes';

export const AddStaffPage: React.FC = () => {
  const navigate = useNavigate();
  const todayStr = new Date().toISOString().split('T')[0];

  const [roles, setRoles] = useState<StaffRoleItem[]>([]);
  const [formData, setFormData] = useState({
    // Section 1: Personal Information
    fullName: '',
    phone: '',
    email: '',
    profilePhoto: '',
    dateOfBirth: '',
    gender: '',
    address: '',
    emergencyContact: '',

    // Section 2: Employment Information
    employeeCode: '',
    joiningDate: todayStr,
    department: '',
    designation: '',
    employmentType: 'full_time',
    status: 'active',

    // Section 3: Login Account
    createLoginAccount: false,
    password: '',
    loginAccountStatus: 'active',
    roleIds: [] as string[],

    // Section 4: Basic Salary (Optional)
    includeSalary: false,
    salaryType: 'monthly',
    basicSalary: '',
    allowances: '0',
    deductions: '0',
    effectiveFrom: todayStr,
    salaryNotes: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchRoles = async () => {
      try {
        const res = await fetch('/api/v1/roles');
        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.data)) {
            setRoles(json.data.filter((r: StaffRoleItem) => r.status !== 'inactive'));
          }
        }
      } catch (e) {
        console.error('Error loading roles:', e);
      }
    };
    fetchRoles();
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handlePhotoSelect = (file: File) => {
    if (file.size > 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        profilePhoto: 'Profile photo must be under 1MB',
      }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormData((prev) => ({ ...prev, profilePhoto: reader.result as string }));
        setErrors((prev) => ({ ...prev, profilePhoto: '' }));
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleRole = (roleId: string) => {
    setFormData((prev) => {
      const exists = prev.roleIds.includes(roleId);
      return {
        ...prev,
        roleIds: exists
          ? prev.roleIds.filter((id) => id !== roleId)
          : [...prev.roleIds, roleId],
      };
    });
    if (errors.roleIds) {
      setErrors((prev) => ({ ...prev, roleIds: '' }));
    }
  };

  const validate = () => {
    const nextErrors: Record<string, string> = {};

    if (!formData.fullName.trim() || formData.fullName.trim().length < 2) {
      nextErrors.fullName = 'Full name is required (at least 2 characters)';
    }

    if (!formData.phone.trim()) {
      nextErrors.phone = 'Phone number is required';
    } else if (!/^[0-9+ -]{7,20}$/.test(formData.phone.trim())) {
      nextErrors.phone = 'Invalid phone number format';
    }

    if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      nextErrors.email = 'Invalid email address';
    }

    if (!formData.joiningDate) {
      nextErrors.joiningDate = 'Joining date is required';
    }

    if (!formData.designation.trim()) {
      nextErrors.designation = 'Designation is required';
    }

    if (formData.createLoginAccount) {
      if (!formData.email.trim()) {
        nextErrors.email = 'Email is required when ERP login access is enabled';
      }
      if (formData.password) {
        if (formData.password.length < 8) {
          nextErrors.password = 'Password must be at least 8 characters';
        } else if (!/[A-Z]/.test(formData.password) || !/[0-9]/.test(formData.password)) {
          nextErrors.password = 'Password must include an uppercase letter and a number';
        }
      }
    }

    if (formData.includeSalary) {
      const basic = Number(formData.basicSalary);
      if (!formData.basicSalary || Number.isNaN(basic) || basic <= 0) {
        nextErrors.basicSalary = 'Basic salary must be greater than zero';
      }
      if (!formData.effectiveFrom) {
        nextErrors.effectiveFrom = 'Effective date is required';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setServerError(null);

    try {
      const payload: Record<string, unknown> = {
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim() || null,
        profilePhoto: formData.profilePhoto || null,
        dateOfBirth: formData.dateOfBirth || null,
        gender: formData.gender || null,
        address: formData.address.trim() || null,
        emergencyContact: formData.emergencyContact.trim() || null,
        employeeCode: formData.employeeCode.trim() || undefined,
        joiningDate: formData.joiningDate || null,
        department: formData.department.trim() || null,
        designation: formData.designation.trim(),
        employmentType: formData.employmentType,
        status: formData.status,
        createLoginAccount: formData.createLoginAccount,
      };

      if (formData.createLoginAccount) {
        payload.loginAccountStatus = formData.loginAccountStatus;
        if (formData.password) {
          payload.password = formData.password;
        }
        if (formData.roleIds.length > 0) {
          payload.roleIds = formData.roleIds;
        }
      }

      if (formData.includeSalary) {
        payload.salaryInfo = {
          salaryType: formData.salaryType,
          basicSalary: Number(formData.basicSalary),
          allowances: Number(formData.allowances || 0),
          deductions: Number(formData.deductions || 0),
          effectiveFrom: formData.effectiveFrom,
          notes: formData.salaryNotes.trim() || null,
        };
      }

      const res = await fetch('/api/v1/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        if (json.error?.details?.length) {
          const fieldErrors: Record<string, string> = {};
          for (const d of json.error.details) {
            if (d.field) fieldErrors[d.field] = d.message;
          }
          setErrors((prev) => ({ ...prev, ...fieldErrors }));
        }
        setServerError(json.message || 'Failed to create staff member.');
        return;
      }

      navigate(`/staff/${json.data.id}`, {
        state: {
          createdSuccess: true,
          temporaryPassword: json.data.temporaryPassword || null,
          temporaryPasswordNotice: json.data.temporaryPasswordNotice || null,
        },
      });
    } catch (err) {
      console.error('Error creating staff:', err);
      setServerError('Network error while creating staff member.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Staff Management', to: '/staff' },
          { label: 'Add Staff' },
        ]}
      />

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-[#303943] tracking-tight">
            Add New Staff Member
          </h1>
          <p className="text-xs sm:text-sm text-[#84909D] mt-0.5">
            Register an employee profile, employment details, and optional ERP login access
          </p>
        </div>
        <Button variant="secondary" onClick={() => navigate('/staff')}>
          Cancel
        </Button>
      </div>

      {serverError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center space-x-2.5 text-rose-700 text-xs sm:text-sm font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Personal Information */}
        <FormSection
          icon={<User className="w-5 h-5" />}
          title="Section 1: Personal Information"
          onReset={() =>
            setFormData((prev) => ({
              ...prev,
              fullName: '',
              phone: '',
              email: '',
              profilePhoto: '',
              dateOfBirth: '',
              gender: '',
              address: '',
              emergencyContact: '',
            }))
          }
        >
          <TextInput
            label="Full Name"
            name="fullName"
            required
            placeholder="e.g., Rahul Sharma"
            value={formData.fullName}
            onChange={handleChange}
            error={errors.fullName}
            icon={<User className="w-4 h-4" />}
          />
          <TextInput
            label="Phone Number"
            name="phone"
            required
            placeholder="+91 9876543210"
            value={formData.phone}
            onChange={handleChange}
            error={errors.phone}
            icon={<Phone className="w-4 h-4" />}
          />
          <TextInput
            label="Email Address"
            name="email"
            type="email"
            required={formData.createLoginAccount}
            placeholder="staff@ironpulse.com"
            value={formData.email}
            onChange={handleChange}
            error={errors.email}
            helpText={
              formData.createLoginAccount
                ? 'Required for ERP login access'
                : 'Optional unless creating an ERP login account'
            }
            icon={<Mail className="w-4 h-4" />}
          />
          <TextInput
            label="Date of Birth"
            name="dateOfBirth"
            type="date"
            value={formData.dateOfBirth}
            onChange={handleChange}
            error={errors.dateOfBirth}
            icon={<Calendar className="w-4 h-4" />}
          />
          <SelectInput
            label="Gender"
            name="gender"
            value={formData.gender}
            onChange={handleChange}
            error={errors.gender}
            options={[
              { label: 'Select gender (optional)', value: '' },
              { label: 'Male', value: 'male' },
              { label: 'Female', value: 'female' },
              { label: 'Other', value: 'other' },
            ]}
          />
          <TextInput
            label="Emergency Contact"
            name="emergencyContact"
            placeholder="Name & phone (e.g., Anita +91 98...)"
            value={formData.emergencyContact}
            onChange={handleChange}
            error={errors.emergencyContact}
          />
          <TextAreaInput
            label="Address"
            name="address"
            placeholder="Residential address..."
            value={formData.address}
            onChange={handleChange}
            error={errors.address}
            className="sm:col-span-2 lg:col-span-3"
          />
          <FileUploadDropzone
            label="Profile Photo (Optional)"
            title={
              formData.profilePhoto ? 'Photo ready — click to replace' : 'Upload staff profile photo'
            }
            subtitle="PNG or JPG (Max 1MB)"
            onFileSelect={handlePhotoSelect}
          />
          {errors.profilePhoto && (
            <p className="text-[11px] text-rose-500 font-semibold col-span-full">
              {errors.profilePhoto}
            </p>
          )}
        </FormSection>

        {/* Section 2: Employment Information */}
        <FormSection
          icon={<Briefcase className="w-5 h-5" />}
          title="Section 2: Employment Information"
        >
          <TextInput
            label="Employee ID"
            name="employeeCode"
            placeholder="Auto-generated (e.g., EMP-2026-0002)"
            value={formData.employeeCode}
            onChange={handleChange}
            error={errors.employeeCode}
            helpText="Leave blank to auto-generate a unique Employee ID"
            icon={<Hash className="w-4 h-4" />}
          />
          <TextInput
            label="Joining Date"
            name="joiningDate"
            type="date"
            required
            value={formData.joiningDate}
            onChange={handleChange}
            error={errors.joiningDate}
            icon={<Calendar className="w-4 h-4" />}
          />
          <TextInput
            label="Department"
            name="department"
            placeholder="e.g., Training, Front Desk, Finance"
            value={formData.department}
            onChange={handleChange}
            error={errors.department}
          />
          <TextInput
            label="Designation"
            name="designation"
            required
            placeholder="e.g., Senior Trainer, Receptionist"
            value={formData.designation}
            onChange={handleChange}
            error={errors.designation}
          />
          <SelectInput
            label="Employment Type"
            name="employmentType"
            required
            value={formData.employmentType}
            onChange={handleChange}
            options={[
              { label: 'Full-time', value: 'full_time' },
              { label: 'Part-time', value: 'part_time' },
              { label: 'Contract', value: 'contract' },
            ]}
          />
          <SelectInput
            label="Employment Status"
            name="status"
            required
            value={formData.status}
            onChange={handleChange}
            helpText="Reflects whether the employee works at the gym"
            options={[
              { label: 'Active', value: 'active' },
              { label: 'Inactive', value: 'inactive' },
            ]}
          />
        </FormSection>

        {/* Section 3: Login Account & Roles */}
        <FormSection
          icon={<ShieldCheck className="w-5 h-5" />}
          title="Section 3: Login Account & Role Assignment"
        >
          <div className="col-span-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
                Create ERP Login Account
              </p>
              <p className="text-xs text-[#64748B] mt-0.5">
                Optional: enable this only if the employee needs access to log into the ERP software.
              </p>
            </div>
            <label className="inline-flex items-center space-x-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.createLoginAccount}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    createLoginAccount: e.target.checked,
                  }))
                }
                className="w-4 h-4 rounded text-[#346CB0] focus:ring-[#346CB0]"
              />
              <span className="text-xs font-bold text-[#303943]">
                {formData.createLoginAccount ? 'Login Enabled' : 'No Login Access'}
              </span>
            </label>
          </div>

          {formData.createLoginAccount && (
            <>
              <TextInput
                label="Login Email / Username"
                name="email"
                type="email"
                required
                placeholder="staff@ironpulse.com"
                value={formData.email}
                onChange={handleChange}
                error={errors.email}
                helpText="Synced with Personal Email above"
              />
              <TextInput
                label="Initial Password (Optional)"
                name="password"
                type="password"
                placeholder="Leave blank to auto-generate secure password"
                value={formData.password}
                onChange={handleChange}
                error={errors.password}
                helpText="Min 8 chars, 1 uppercase & 1 number — or leave blank for one-time temp password"
              />
              <SelectInput
                label="Login Account Status"
                name="loginAccountStatus"
                value={formData.loginAccountStatus}
                onChange={handleChange}
                disabled={formData.status === 'inactive'}
                helpText={
                  formData.status === 'inactive'
                    ? 'Forced inactive while employment status is inactive'
                    : 'Independent from employment status'
                }
                options={[
                  { label: 'Active', value: 'active' },
                  { label: 'Inactive (Suspended)', value: 'inactive' },
                ]}
              />

              <div className="col-span-full space-y-2 pt-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
                  Assign RBAC Roles (Multiple Allowed)
                </label>
                {roles.length === 0 ? (
                  <p className="text-xs text-[#84909D]">No active roles available.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {roles.map((role) => {
                      const checked = formData.roleIds.includes(role.id);
                      return (
                        <label
                          key={role.id}
                          className={`flex items-start space-x-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                            checked
                              ? 'bg-[#EBF3FB] border-[#346CB0] text-[#1E293B]'
                              : 'bg-white border-slate-200 hover:border-slate-300 text-[#303943]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRole(role.id)}
                            className="mt-0.5 rounded text-[#346CB0]"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold leading-tight">{role.name}</p>
                            {role.description && (
                              <p className="text-[11px] text-[#64748B] mt-0.5 line-clamp-2">
                                {role.description}
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </FormSection>

        {/* Optional Basic Salary Setup */}
        <FormSection
          icon={<IndianRupee className="w-5 h-5" />}
          title="Salary Information (Basic Scope — Optional)"
        >
          <div className="col-span-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
            <div>
              <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
                Add Initial Salary Details
              </p>
              <p className="text-xs text-[#64748B] mt-0.5">
                Restricted to authorized administrators. You can also configure salary later from the staff profile.
              </p>
            </div>
            <label className="inline-flex items-center space-x-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.includeSalary}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, includeSalary: e.target.checked }))
                }
                className="w-4 h-4 rounded text-[#346CB0]"
              />
              <span className="text-xs font-bold text-[#303943]">
                {formData.includeSalary ? 'Include Salary' : 'Skip for Now'}
              </span>
            </label>
          </div>

          {formData.includeSalary && (
            <>
              <SelectInput
                label="Salary Type"
                name="salaryType"
                value={formData.salaryType}
                onChange={handleChange}
                options={[
                  { label: 'Monthly', value: 'monthly' },
                  { label: 'Hourly', value: 'hourly' },
                ]}
              />
              <TextInput
                label="Basic Salary"
                name="basicSalary"
                type="number"
                min="1"
                step="0.01"
                required
                placeholder="25000"
                value={formData.basicSalary}
                onChange={handleChange}
                error={errors.basicSalary}
              />
              <TextInput
                label="Effective From Date"
                name="effectiveFrom"
                type="date"
                required
                value={formData.effectiveFrom}
                onChange={handleChange}
                error={errors.effectiveFrom}
              />
              <TextInput
                label="Allowances (Optional)"
                name="allowances"
                type="number"
                min="0"
                step="0.01"
                value={formData.allowances}
                onChange={handleChange}
              />
              <TextInput
                label="Deductions (Optional)"
                name="deductions"
                type="number"
                min="0"
                step="0.01"
                value={formData.deductions}
                onChange={handleChange}
              />
              <TextInput
                label="Salary Notes (Optional)"
                name="salaryNotes"
                placeholder="e.g., Base trainer compensation"
                value={formData.salaryNotes}
                onChange={handleChange}
              />
            </>
          )}
        </FormSection>

        <div className="flex items-center justify-end space-x-3 pt-2">
          <Button type="button" variant="secondary" onClick={() => navigate('/staff')}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={isSubmitting}
            icon={<Save className="w-4 h-4" />}
          >
            Save Staff Member
          </Button>
        </div>
      </form>
    </div>
  );
};
