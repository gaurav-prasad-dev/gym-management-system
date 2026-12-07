import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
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
  Save,
  AlertCircle,
  Phone,
  Mail,
  Calendar,
  Hash,
  ShieldCheck,
} from 'lucide-react';

export const EditStaffPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    employeeCode: '',
    fullName: '',
    phone: '',
    email: '',
    profilePhoto: '',
    dateOfBirth: '',
    gender: '',
    address: '',
    emergencyContact: '',
    joiningDate: '',
    department: '',
    designation: '',
    employmentType: 'full_time',
    hasLoginAccount: false,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStaff = async () => {
      setIsLoading(true);
      try {
        const res = await fetch(`/api/v1/staff/${id}`);
        const json = await res.json();
        if (!res.ok || !json.success || !json.data) {
          setServerError(json.message || 'Unable to load staff member.');
          return;
        }
        const s = json.data;
        setFormData({
          employeeCode: s.employeeCode || '',
          fullName: s.fullName || '',
          phone: s.phone || '',
          email: s.email || '',
          profilePhoto: s.profilePhoto || '',
          dateOfBirth: s.dateOfBirth ? String(s.dateOfBirth).slice(0, 10) : '',
          gender: s.gender || '',
          address: s.address || '',
          emergencyContact: s.emergencyContact || '',
          joiningDate: s.joiningDate ? String(s.joiningDate).slice(0, 10) : '',
          department: s.department || '',
          designation: s.designation || '',
          employmentType: s.employmentType || 'full_time',
          hasLoginAccount: Boolean(s.hasLoginAccount),
        });
      } catch (e) {
        console.error('Error loading staff:', e);
        setServerError('Network error while loading staff details.');
      } finally {
        setIsLoading(false);
      }
    };
    if (id) fetchStaff();
  }, [id]);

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
    if (formData.hasLoginAccount && !formData.email.trim()) {
      nextErrors.email = 'Email cannot be empty while a login account is linked';
    } else if (
      formData.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())
    ) {
      nextErrors.email = 'Invalid email address';
    }
    if (!formData.employeeCode.trim()) {
      nextErrors.employeeCode = 'Employee ID is required';
    }
    if (!formData.designation.trim()) {
      nextErrors.designation = 'Designation is required';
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
      const res = await fetch(`/api/v1/staff/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeCode: formData.employeeCode.trim(),
          fullName: formData.fullName.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim() || null,
          profilePhoto: formData.profilePhoto || null,
          dateOfBirth: formData.dateOfBirth || null,
          gender: formData.gender || null,
          address: formData.address.trim() || null,
          emergencyContact: formData.emergencyContact.trim() || null,
          joiningDate: formData.joiningDate || null,
          department: formData.department.trim() || null,
          designation: formData.designation.trim(),
          employmentType: formData.employmentType,
        }),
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
        setServerError(json.message || 'Failed to update staff profile.');
        return;
      }

      navigate(`/staff/${id}`, {
        state: { updatedSuccess: true },
      });
    } catch (err) {
      console.error('Error updating staff:', err);
      setServerError('Network error while saving staff updates.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 text-center text-xs font-medium text-[#84909D]">
        Loading staff record...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Staff Management', to: '/staff' },
          { label: formData.fullName || 'Staff Profile', to: `/staff/${id}` },
          { label: 'Edit' },
        ]}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-[#303943] tracking-tight">
            Edit Staff Profile
          </h1>
          <p className="text-xs sm:text-sm text-[#84909D] mt-0.5">
            Update employee details while preserving existing login and role associations
          </p>
        </div>
        <Button variant="secondary" onClick={() => navigate(`/staff/${id}`)}>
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
        <FormSection icon={<User className="w-5 h-5" />} title="Personal Information">
          <TextInput
            label="Full Name"
            name="fullName"
            required
            value={formData.fullName}
            onChange={handleChange}
            error={errors.fullName}
            icon={<User className="w-4 h-4" />}
          />
          <TextInput
            label="Phone Number"
            name="phone"
            required
            value={formData.phone}
            onChange={handleChange}
            error={errors.phone}
            icon={<Phone className="w-4 h-4" />}
          />
          <TextInput
            label="Email Address"
            name="email"
            type="email"
            required={formData.hasLoginAccount}
            value={formData.email}
            onChange={handleChange}
            error={errors.email}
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
            value={formData.emergencyContact}
            onChange={handleChange}
          />
          <TextAreaInput
            label="Address"
            name="address"
            value={formData.address}
            onChange={handleChange}
            className="sm:col-span-2 lg:col-span-3"
          />
          <FileUploadDropzone
            label="Profile Photo"
            title={
              formData.profilePhoto ? 'Photo loaded — click to replace' : 'Upload staff profile photo'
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

        <FormSection icon={<Briefcase className="w-5 h-5" />} title="Employment Details">
          <TextInput
            label="Employee ID"
            name="employeeCode"
            required
            value={formData.employeeCode}
            onChange={handleChange}
            error={errors.employeeCode}
            icon={<Hash className="w-4 h-4" />}
          />
          <TextInput
            label="Joining Date"
            name="joiningDate"
            type="date"
            value={formData.joiningDate}
            onChange={handleChange}
            icon={<Calendar className="w-4 h-4" />}
          />
          <TextInput
            label="Department"
            name="department"
            value={formData.department}
            onChange={handleChange}
          />
          <TextInput
            label="Designation"
            name="designation"
            required
            value={formData.designation}
            onChange={handleChange}
            error={errors.designation}
          />
          <SelectInput
            label="Employment Type"
            name="employmentType"
            value={formData.employmentType}
            onChange={handleChange}
            options={[
              { label: 'Full-time', value: 'full_time' },
              { label: 'Part-time', value: 'part_time' },
              { label: 'Contract', value: 'contract' },
            ]}
          />
        </FormSection>

        <div className="bg-[#EBF3FB]/60 border border-blue-200/70 rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5 text-xs text-[#303943]">
            <ShieldCheck className="w-4 h-4 text-[#346CB0] shrink-0" />
            <span>
              Employment status, login access, RBAC roles, and salary history are managed safely from the{' '}
              <Link to={`/staff/${id}`} className="font-bold text-[#346CB0] hover:underline">
                Staff Profile page
              </Link>
              .
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end space-x-3">
          <Button type="button" variant="secondary" onClick={() => navigate(`/staff/${id}`)}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={isSubmitting}
            icon={<Save className="w-4 h-4" />}
          >
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
};
