import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { FormSection } from '../../components/common/FormSection';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import {
  TextInput,
  SelectInput,
  TextAreaInput,
  FileUploadDropzone,
} from '../../components/common/FormFields';
import {
  User,
  Phone,
  ShieldAlert,
  FileText,
  Save,
  AlertCircle,
  CheckCircle2,
  HeartPulse,
  X,
} from 'lucide-react';

interface EditMemberPageProps {
  memberId?: string;
  onCancel?: () => void;
  onSuccess?: () => void;
}

export const EditMemberPage: React.FC<EditMemberPageProps> = ({
  memberId: propMemberId,
  onCancel,
  onSuccess,
}) => {
  const { id: paramMemberId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const memberId = propMemberId || paramMemberId || '';

  const handleCancel = () => {
    if (onCancel) onCancel();
    else navigate(`/members/${memberId}`);
  };

  const handleSuccess = () => {
    if (onSuccess) onSuccess();
    else navigate(`/members/${memberId}`);
  };

  const [formData, setFormData] = useState({
    memberCode: '',
    joiningDate: '',
    profileImage: '',
    firstName: '',
    lastName: '',
    gender: 'male',
    dateOfBirth: '',
    occupation: '',
    bloodGroup: 'O+',
    phone: '',
    alternatePhone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    emergencyContactName: '',
    emergencyContactRelation: '',
    emergencyContactPhone: '',
    height: '',
    weight: '',
    fitnessGoal: '',
    medicalConditions: '',
    injuries: '',
    allergies: '',
    fitnessExperience: 'Intermediate (1-2 years)',
    source: 'Walk-in',
    referredBy: '',
    tags: '',
    notes: '',
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchMember = async () => {
      try {
        const res = await fetch(`/api/v1/members/${memberId}`);
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            const m = json.data;
            setFormData({
              memberCode: m.memberCode || '',
              joiningDate: m.joiningDate
                ? String(m.joiningDate).slice(0, 10)
                : m.createdAt
                ? String(m.createdAt).slice(0, 10)
                : '',
              profileImage: m.profileImage || '',
              firstName: m.firstName || '',
              lastName: m.lastName || '',
              gender: m.gender || 'male',
              dateOfBirth: m.dateOfBirth ? m.dateOfBirth.slice(0, 10) : '',
              occupation: m.occupation || '',
              bloodGroup: m.bloodGroup || 'O+',
              phone: m.phone || '',
              alternatePhone: m.alternatePhone || '',
              email: m.email || '',
              address: m.address || '',
              city: m.city || '',
              state: m.state || '',
              pincode: m.pincode || '',
              emergencyContactName: m.emergencyContactName || '',
              emergencyContactRelation: m.emergencyContactRelation || '',
              emergencyContactPhone: m.emergencyContactPhone || '',
              height: m.height || '',
              weight: m.weight || '',
              fitnessGoal: m.fitnessGoal || '',
              medicalConditions: m.medicalConditions || '',
              injuries: m.injuries || '',
              allergies: m.allergies || '',
              fitnessExperience: m.fitnessExperience || 'Intermediate (1-2 years)',
              source: m.source || 'Walk-in',
              referredBy: m.referredBy || '',
              tags: m.tags && Array.isArray(m.tags) ? m.tags.join(', ') : '',
              notes: m.notes || '',
            });
          }
        }
      } catch (err) {
        console.error('Error loading member:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchMember();
  }, [memberId]);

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
        profileImage: 'Profile photo must be under 1MB',
      }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormData((prev) => ({ ...prev, profileImage: reader.result as string }));
        setErrors((prev) => ({ ...prev, profileImage: '' }));
      }
    };
    reader.readAsDataURL(file);
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.firstName.trim()) newErrors.firstName = 'First name is required';
    if (!formData.lastName.trim()) newErrors.lastName = 'Last name is required';
    if (!formData.phone.trim()) {
      newErrors.phone = 'Mobile number is required';
    } else if (!/^[0-9+ -]{7,20}$/.test(formData.phone.trim())) {
      newErrors.phone = 'Invalid mobile number format';
    }
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = 'Invalid email address';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setServerError(null);

    try {
      const parsedTags = formData.tags
        ? formData.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : [];

      const payload = {
        joiningDate: formData.joiningDate || undefined,
        profileImage: formData.profileImage || null,
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        gender: formData.gender,
        dateOfBirth: formData.dateOfBirth ? formData.dateOfBirth : undefined,
        occupation: formData.occupation.trim() || undefined,
        bloodGroup: formData.bloodGroup.trim() || undefined,
        phone: formData.phone.trim(),
        alternatePhone: formData.alternatePhone.trim() || undefined,
        email: formData.email.trim() || undefined,
        address: formData.address.trim() || undefined,
        city: formData.city.trim() || undefined,
        state: formData.state.trim() || undefined,
        pincode: formData.pincode.trim() || undefined,
        emergencyContactName: formData.emergencyContactName.trim() || undefined,
        emergencyContactRelation: formData.emergencyContactRelation.trim() || undefined,
        emergencyContactPhone: formData.emergencyContactPhone.trim() || undefined,
        height: formData.height.trim() || undefined,
        weight: formData.weight.trim() || undefined,
        fitnessGoal: formData.fitnessGoal.trim() || undefined,
        medicalConditions: formData.medicalConditions.trim() || undefined,
        injuries: formData.injuries.trim() || undefined,
        allergies: formData.allergies.trim() || undefined,
        fitnessExperience: formData.fitnessExperience.trim() || undefined,
        source: formData.source,
        referredBy: formData.referredBy.trim() || undefined,
        tags: parsedTags,
        notes: formData.notes.trim() || undefined,
      };

      const res = await fetch(`/api/v1/members/${memberId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to update member profile');
      }

      setSuccessMsg('Member profile updated successfully');
      setTimeout(() => {
        handleSuccess();
      }, 700);
    } catch (err: any) {
      setServerError(err.message || 'Failed to update member');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-[#346CB0] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-[#84909D]">Loading member information...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* 1. Sticky Header with Breadcrumbs & Action Bar */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3.5 border-b border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6 transition-all">
        <Breadcrumbs
          items={[
            { label: 'Members', to: '/members' },
            { label: formData.memberCode || 'Member Profile', to: `/members/${memberId}` },
            { label: 'Edit Profile' },
          ]}
          className="mb-0"
        />

        <div className="flex items-center space-x-3 shrink-0">
          <button
            type="button"
            onClick={handleCancel}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#475569] hover:text-[#0F172A] shadow-2xs hover:border-slate-300 transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all duration-150 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4 stroke-[2.25]" />
            <span>{isSubmitting ? 'Saving...' : 'Save Profile'}</span>
          </button>
        </div>
      </div>

      {serverError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center space-x-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{serverError}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium flex items-center space-x-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Section 1: Personal Information */}
      <FormSection icon={<User className="w-4 h-4 text-[#346CB0]" />} title="1. Personal Information">
        <TextInput
          label="Joining Date"
          name="joiningDate"
          type="date"
          value={formData.joiningDate}
          onChange={handleChange}
        />
        <TextInput
          label="First Name"
          name="firstName"
          required
          value={formData.firstName}
          onChange={handleChange}
          error={errors.firstName}
        />
        <TextInput
          label="Last Name"
          name="lastName"
          required
          value={formData.lastName}
          onChange={handleChange}
          error={errors.lastName}
        />
        <SelectInput
          label="Gender"
          name="gender"
          value={formData.gender}
          onChange={handleChange}
          options={[
            { label: 'Male', value: 'male' },
            { label: 'Female', value: 'female' },
            { label: 'Other', value: 'other' },
          ]}
        />
        <TextInput
          label="Date of Birth"
          name="dateOfBirth"
          type="date"
          value={formData.dateOfBirth}
          onChange={handleChange}
        />
        <SelectInput
          label="Blood Group"
          name="bloodGroup"
          value={formData.bloodGroup}
          onChange={handleChange}
          options={[
            { label: 'O+', value: 'O+' },
            { label: 'A+', value: 'A+' },
            { label: 'B+', value: 'B+' },
            { label: 'AB+', value: 'AB+' },
            { label: 'O-', value: 'O-' },
            { label: 'A-', value: 'A-' },
            { label: 'B-', value: 'B-' },
            { label: 'AB-', value: 'AB-' },
          ]}
        />
        <TextInput
          label="Occupation"
          name="occupation"
          value={formData.occupation}
          onChange={handleChange}
        />
      </FormSection>

      {/* Section 2: Contact Information */}
      <FormSection icon={<Phone className="w-4 h-4 text-[#346CB0]" />} title="2. Contact Information">
        <TextInput
          label="Mobile No."
          name="phone"
          required
          value={formData.phone}
          onChange={handleChange}
          error={errors.phone}
        />
        <TextInput
          label="WhatsApp / Alt No."
          name="alternatePhone"
          value={formData.alternatePhone}
          onChange={handleChange}
        />
        <TextInput
          label="Email Address"
          name="email"
          type="email"
          value={formData.email}
          onChange={handleChange}
          error={errors.email}
        />
        <TextInput
          label="Residential Address"
          name="address"
          value={formData.address}
          onChange={handleChange}
          className="sm:col-span-2"
        />
        <TextInput
          label="City"
          name="city"
          value={formData.city}
          onChange={handleChange}
        />
        <TextInput
          label="State"
          name="state"
          value={formData.state}
          onChange={handleChange}
        />
        <TextInput
          label="PIN Code"
          name="pincode"
          value={formData.pincode}
          onChange={handleChange}
        />
      </FormSection>

      {/* Section 3: Emergency Contact */}
      <FormSection
        icon={<ShieldAlert className="w-4 h-4 text-[#346CB0]" />}
        title="3. Emergency Contact"
      >
        <TextInput
          label="Contact Person Name"
          name="emergencyContactName"
          value={formData.emergencyContactName}
          onChange={handleChange}
        />
        <TextInput
          label="Relationship"
          name="emergencyContactRelation"
          value={formData.emergencyContactRelation}
          onChange={handleChange}
        />
        <TextInput
          label="Emergency Phone"
          name="emergencyContactPhone"
          value={formData.emergencyContactPhone}
          onChange={handleChange}
        />
      </FormSection>

      {/* Section 4: Health & Fitness Information */}
      <FormSection
        icon={<HeartPulse className="w-4 h-4 text-[#346CB0]" />}
        title="4. Health & Fitness Information"
      >
        <TextInput
          label="Height (e.g. 175 cm)"
          name="height"
          value={formData.height}
          onChange={handleChange}
        />
        <TextInput
          label="Weight (e.g. 74 kg)"
          name="weight"
          value={formData.weight}
          onChange={handleChange}
        />
        <TextInput
          label="Fitness Goal"
          name="fitnessGoal"
          placeholder="e.g. Muscle Hypertrophy & Fat Loss"
          value={formData.fitnessGoal}
          onChange={handleChange}
        />
        <SelectInput
          label="Fitness Experience"
          name="fitnessExperience"
          value={formData.fitnessExperience}
          onChange={handleChange}
          options={[
            { label: 'Beginner (0-6 months)', value: 'Beginner (0-6 months)' },
            { label: 'Intermediate (1-2 years)', value: 'Intermediate (1-2 years)' },
            { label: 'Advanced (3+ years)', value: 'Advanced (3+ years)' },
            { label: 'Athlete / Professional', value: 'Athlete / Professional' },
          ]}
        />
        <TextInput
          label="Medical Conditions"
          name="medicalConditions"
          placeholder="e.g. None or Asthma"
          value={formData.medicalConditions}
          onChange={handleChange}
        />
        <TextInput
          label="Existing Injuries"
          name="injuries"
          placeholder="e.g. None or Past knee strain"
          value={formData.injuries}
          onChange={handleChange}
        />
        <TextInput
          label="Allergies"
          name="allergies"
          placeholder="e.g. None or Peanut sensitivity"
          value={formData.allergies}
          onChange={handleChange}
          className="sm:col-span-2"
        />
      </FormSection>

      {/* Section 5: Additional Details */}
      <FormSection icon={<FileText className="w-4 h-4 text-[#346CB0]" />} title="5. Additional Details">
        <SelectInput
          label="Member Source"
          name="source"
          value={formData.source}
          onChange={handleChange}
          options={[
            { label: 'Walk-in', value: 'Walk-in' },
            { label: 'Instagram', value: 'Instagram' },
            { label: 'Facebook', value: 'Facebook' },
            { label: 'Referral', value: 'Referral' },
            { label: 'Website', value: 'Website' },
            { label: 'Advertisement', value: 'Advertisement' },
            { label: 'Other', value: 'Other' },
          ]}
        />
        <TextInput
          label="Referred By"
          name="referredBy"
          placeholder="Name of referrer"
          value={formData.referredBy}
          onChange={handleChange}
        />
        <TextInput
          label="Tags (comma separated)"
          name="tags"
          placeholder="VIP, Morning Batch, Personal Training"
          value={formData.tags}
          onChange={handleChange}
        />
        <TextAreaInput
          label="Notes / Special Instructions"
          name="notes"
          value={formData.notes}
          onChange={handleChange}
          className="sm:col-span-2"
        />
        {formData.profileImage && (
          <div className="col-span-full flex items-center space-x-4 p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <img
              src={formData.profileImage}
              alt="Member profile"
              className="w-16 h-16 rounded-2xl object-cover border border-slate-200"
            />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-[#1E293B]">Current Profile Photo</p>
              <p className="text-[11px] text-slate-500">Click below to replace or remove</p>
            </div>
            <button
              type="button"
              onClick={() => setFormData((prev) => ({ ...prev, profileImage: '' }))}
              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-600 text-xs font-bold text-slate-600 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          </div>
        )}
        <FileUploadDropzone
          label="Member Profile Photo (Optional)"
          title={formData.profileImage ? 'Photo loaded — click to replace' : 'Upload Member Profile Photo'}
          subtitle="PNG or JPG (Max 1MB)"
          onFileSelect={handlePhotoSelect}
        />
        {errors.profileImage && (
          <p className="text-[11px] text-rose-500 font-semibold col-span-full">
            {errors.profileImage}
          </p>
        )}
      </FormSection>
    </form>
  );
};
