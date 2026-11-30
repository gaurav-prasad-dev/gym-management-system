import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Calendar,
  Hash,
  Mail,
} from 'lucide-react';

interface AddMemberPageProps {
  onCancel?: () => void;
  onSuccess?: (newMemberId: string) => void;
}

export const AddMemberPage: React.FC<AddMemberPageProps> = ({ onCancel, onSuccess }) => {
  const navigate = useNavigate();

  const handleCancel = () => {
    if (onCancel) onCancel();
    else navigate('/members');
  };

  const handleSuccess = (id: string) => {
    if (onSuccess) onSuccess(id);
    else navigate(`/members/${id}`);
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    registrationDate: todayStr,
    firstName: '',
    lastName: '',
    gender: 'male',
    dateOfBirth: '',
    occupation: '',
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
    source: 'Walk-in',
    notes: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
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
      const payload = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        gender: formData.gender,
        dateOfBirth: formData.dateOfBirth ? formData.dateOfBirth : undefined,
        occupation: formData.occupation.trim() || undefined,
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
        source: formData.source,
        notes: formData.notes.trim() || undefined,
      };

      const res = await fetch('/api/v1/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to register member');
      }

      handleSuccess(json.data.id);
    } catch (err: any) {
      setServerError(err.message || 'An error occurred during member registration');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-6xl mx-auto pb-10">
      {/* 1. Sticky Header with Breadcrumbs & Top Action Buttons */}
      <div className="sticky top-0 z-30 bg-white/90 backdrop-blur-md -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3.5 border-b border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6 transition-all">
        <Breadcrumbs
          items={[
            { label: 'Members', to: '/members' },
            { label: 'New Member', badge: 'MEM-AUTO' },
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
            <span>{isSubmitting ? 'Saving Member...' : 'Save Member'}</span>
          </button>
        </div>
      </div>

      {serverError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center space-x-2.5 shadow-2xs">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{serverError}</span>
        </div>
      )}

      {/* Section 1: Registration Overview & Personal Profile (Matching image-1.png) */}
      <FormSection
        icon={<User className="w-4 h-4" />}
        title="Member Information & Registration Snapshots"
        onReset={() =>
          setFormData((prev) => ({
            ...prev,
            firstName: '',
            lastName: '',
            gender: 'male',
            dateOfBirth: '',
            occupation: '',
          }))
        }
      >
        {/* Registration Date & Auto Member ID (Matching Booking Date & Booking ID from image-1.png) */}
        <TextInput
          label="Registration Date"
          name="registrationDate"
          type="date"
          value={formData.registrationDate}
          onChange={handleChange}
          rightIcon={<Calendar className="w-4 h-4" />}
        />
        <TextInput
          label="Member Code"
          name="memberCode"
          value="Auto-Generated (e.g. MEM-26-27-0051)"
          disabled
          rightIcon={<Hash className="w-4 h-4" />}
          helpText="Unique membership code will be assigned upon save"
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
          label="First Name"
          name="firstName"
          required
          value={formData.firstName}
          onChange={handleChange}
          placeholder="e.g. Rahul"
          error={errors.firstName}
        />
        <TextInput
          label="Last Name"
          name="lastName"
          required
          value={formData.lastName}
          onChange={handleChange}
          placeholder="e.g. Sharma"
          error={errors.lastName}
        />
        <TextInput
          label="Date of Birth"
          name="dateOfBirth"
          type="date"
          value={formData.dateOfBirth}
          onChange={handleChange}
          rightIcon={<Calendar className="w-4 h-4" />}
        />

        <TextInput
          label="Occupation"
          name="occupation"
          value={formData.occupation}
          onChange={handleChange}
          placeholder="e.g. Software Engineer, Business Owner"
        />
        <SelectInput
          label="Member Source"
          name="source"
          value={formData.source}
          onChange={handleChange}
          options={[
            { label: 'Walk-in', value: 'Walk-in' },
            { label: 'Instagram', value: 'Instagram' },
            { label: 'Google Search', value: 'Google Search' },
            { label: 'Friend Referral', value: 'Friend Referral' },
            { label: 'Corporate Tie-up', value: 'Corporate Tie-up' },
            { label: 'Flyer / Hoarding', value: 'Flyer / Hoarding' },
            { label: 'Other', value: 'Other' },
          ]}
        />
      </FormSection>

      {/* Section 2: Contact Details & Residence (Matching image-1.png) */}
      <FormSection
        icon={<Phone className="w-4 h-4" />}
        title="Contact Details & Address"
        onReset={() =>
          setFormData((prev) => ({
            ...prev,
            phone: '',
            alternatePhone: '',
            email: '',
            address: '',
            city: '',
            state: '',
            pincode: '',
          }))
        }
      >
        <TextInput
          label="Mobile No."
          name="phone"
          required
          value={formData.phone}
          onChange={handleChange}
          placeholder="e.g. 9876543210"
          error={errors.phone}
          icon={<Phone className="w-4 h-4" />}
        />
        <TextInput
          label="WhatsApp / Alt No."
          name="alternatePhone"
          value={formData.alternatePhone}
          onChange={handleChange}
          placeholder="e.g. 9876543211"
          icon={<Phone className="w-4 h-4" />}
        />
        <TextInput
          label="Email Address"
          name="email"
          type="email"
          value={formData.email}
          onChange={handleChange}
          placeholder="e.g. rahul.sharma@example.com"
          error={errors.email}
          icon={<Mail className="w-4 h-4" />}
        />

        <TextInput
          label="Residential Address"
          name="address"
          value={formData.address}
          onChange={handleChange}
          placeholder="Flat / House No., Street, Landmark"
          className="sm:col-span-2"
        />
        <TextInput
          label="City"
          name="city"
          value={formData.city}
          onChange={handleChange}
          placeholder="e.g. Indore"
        />

        <TextInput
          label="State"
          name="state"
          value={formData.state}
          onChange={handleChange}
          placeholder="e.g. Madhya Pradesh"
        />
        <TextInput
          label="PIN Code"
          name="pincode"
          value={formData.pincode}
          onChange={handleChange}
          placeholder="e.g. 452010"
        />
      </FormSection>

      {/* Section 3: Emergency Contact & Preferences */}
      <FormSection
        icon={<ShieldAlert className="w-4 h-4" />}
        title="Emergency Contact & Preferences"
        onReset={() =>
          setFormData((prev) => ({
            ...prev,
            emergencyContactName: '',
            emergencyContactRelation: '',
            emergencyContactPhone: '',
            notes: '',
          }))
        }
      >
        <TextInput
          label="Contact Person Name"
          name="emergencyContactName"
          value={formData.emergencyContactName}
          onChange={handleChange}
          placeholder="e.g. Rajesh Sharma"
        />
        <TextInput
          label="Relationship"
          name="emergencyContactRelation"
          value={formData.emergencyContactRelation}
          onChange={handleChange}
          placeholder="e.g. Father, Spouse, Friend"
        />
        <TextInput
          label="Emergency Phone"
          name="emergencyContactPhone"
          value={formData.emergencyContactPhone}
          onChange={handleChange}
          placeholder="e.g. 9876500000"
          icon={<Phone className="w-4 h-4" />}
        />

        <TextAreaInput
          label="Health Notes / Fitness Objectives"
          name="notes"
          value={formData.notes}
          onChange={handleChange}
          placeholder="Any previous injuries, medical conditions, workout goals, personal coaching preference..."
          className="col-span-full"
        />
      </FormSection>

      {/* Section 4: Document & Profile Photo (Matching Booking Slip from image-1.png) */}
      <FormSection
        icon={<FileText className="w-4 h-4" />}
        title="Member Photo & Documentation"
      >
        <FileUploadDropzone
          label="MEMBER PHOTO / ID DOCUMENT"
          title="Upload Member Profile Picture or ID Proof"
          subtitle="Click to browse • JPG, PNG, PDF up to 5MB"
        />
      </FormSection>
    </form>
  );
};
