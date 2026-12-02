import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { FormSection } from '../../components/common/FormSection';
import { TextInput, SelectInput, TextAreaInput } from '../../components/common/FormFields';
import {
  Dumbbell,
  Clock,
  Sparkles,
  Save,
  AlertCircle,
  CheckCircle2,
  Tag,
  ShieldCheck,
  Zap,
  Users,
} from 'lucide-react';

const COMMON_PERKS = [
  'Full Gym Floor Access',
  'Locker & Shower Facility',
  'Cardio & Free Weights Zone',
  'Sauna & Steam Bath',
  'Free Body Composition Analysis',
  'Personal Trainer Consultation',
  'Group Yoga & HIIT Sessions',
  '2 Free Monthly Guest Passes',
  'Nutritional Diet Guidance',
  'Complimentary Parking',
];

const PRESET_DURATIONS = [
  { label: '1 Month', value: 1, unit: 'months' },
  { label: '3 Months (Quarterly)', value: 3, unit: 'months' },
  { label: '6 Months (Half-Year)', value: 6, unit: 'months' },
  { label: '1 Year (Annual)', value: 1, unit: 'years' },
];

export const EditMembershipPlanPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState(true);
  const [activeMembersCount, setActiveMembersCount] = useState(0);

  const [formData, setFormData] = useState({
    name: '',
    durationValue: 1,
    durationUnit: 'months' as 'days' | 'months' | 'years',
    price: 1500,
    description: '',
    status: 'active' as 'active' | 'inactive',
  });

  const [selectedPerks, setSelectedPerks] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPlan = async () => {
      if (!id) return;
      try {
        setIsLoading(true);
        const res = await fetch(`/api/v1/memberships/plans/${id}`);
        if (!res.ok) {
          throw new Error('Failed to load plan details');
        }
        const json = await res.json();
        if (json.success && json.data) {
          const plan = json.data;
          setFormData({
            name: plan.name,
            durationValue: plan.durationValue,
            durationUnit: plan.durationUnit,
            price: Number(plan.price),
            description: plan.description || '',
            status: plan.status || 'active',
          });
          setActiveMembersCount(plan.activeMembersCount || 0);

          // Find matches in description for common perks
          if (plan.description) {
            const matched = COMMON_PERKS.filter((p) =>
              plan.description.toLowerCase().includes(p.toLowerCase())
            );
            setSelectedPerks(matched);
          }
        }
      } catch (err: any) {
        setServerError(err.message || 'Error loading plan');
      } finally {
        setIsLoading(false);
      }
    };
    fetchPlan();
  }, [id]);

  const handleDurationPreset = (value: number, unit: 'days' | 'months' | 'years') => {
    setFormData((prev) => ({
      ...prev,
      durationValue: value,
      durationUnit: unit,
    }));
  };

  const togglePerk = (perk: string) => {
    let nextPerks: string[];
    if (selectedPerks.includes(perk)) {
      nextPerks = selectedPerks.filter((p) => p !== perk);
    } else {
      nextPerks = [...selectedPerks, perk];
    }
    setSelectedPerks(nextPerks);

    const perkSummary = nextPerks.join(', ');
    setFormData((prev) => ({
      ...prev,
      description: perkSummary,
    }));
  };

  const calculateMonthlyRate = () => {
    const { price, durationValue, durationUnit } = formData;
    if (!price || price <= 0 || !durationValue || durationValue <= 0) return 0;
    if (durationUnit === 'months') {
      return Math.round(price / durationValue);
    }
    if (durationUnit === 'years') {
      return Math.round(price / (durationValue * 12));
    }
    if (durationUnit === 'days') {
      return Math.round((price / durationValue) * 30);
    }
    return price;
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) {
      newErrors.name = 'Plan name is required';
    } else if (formData.name.trim().length < 2) {
      newErrors.name = 'Plan name must be at least 2 characters';
    }

    if (!formData.durationValue || formData.durationValue <= 0) {
      newErrors.durationValue = 'Duration must be greater than zero';
    }

    if (formData.price === undefined || formData.price < 0) {
      newErrors.price = 'Price must be a positive number or zero';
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
        name: formData.name.trim(),
        durationValue: Number(formData.durationValue),
        durationUnit: formData.durationUnit,
        price: Number(formData.price),
        description: formData.description.trim() || undefined,
        status: formData.status,
      };

      const res = await fetch(`/api/v1/memberships/plans/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to update membership plan');
      }

      navigate('/memberships');
    } catch (err: any) {
      setServerError(err.message || 'An error occurred while updating the membership plan');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-3">
        <div className="w-7 h-7 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-slate-500 font-medium">Loading plan details...</span>
      </div>
    );
  }

  const monthlyRate = calculateMonthlyRate();

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* 1. Sticky Header with Breadcrumbs & Action Buttons */}
      <div className="sticky top-0 z-30 bg-white/90 backdrop-blur-md -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3.5 border-b border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6 transition-all">
        <Breadcrumbs
          items={[
            { label: 'Dashboard', to: '/dashboard' },
            { label: 'Memberships', to: '/memberships' },
            { label: formData.name || 'Edit Plan' },
            { label: 'Edit' },
          ]}
          className="mb-0"
        />

        <div className="flex items-center space-x-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/memberships')}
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
            <span>{isSubmitting ? 'Updating Plan...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {serverError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center space-x-2.5 shadow-2xs">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{serverError}</span>
        </div>
      )}

      {/* Main Grid: Form Sections on Left, Live Card Preview on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form Column (8 cols on lg) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Section 1: Basic Plan Information */}
          <FormSection
            icon={<Dumbbell className="w-4 h-4" />}
            title="Plan Identity & Status"
            onReset={() =>
              setFormData((prev) => ({
                ...prev,
                name: '',
              }))
            }
          >
            <div className="sm:col-span-2">
              <TextInput
                label="Plan Name"
                placeholder="e.g. Quarterly Strength & Cardio Pass"
                required
                value={formData.name}
                error={errors.name}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, name: e.target.value }));
                  if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
                }}
                helpText="Descriptive title representing the membership tier."
              />
            </div>

            <SelectInput
              label="Plan Status"
              required
              value={formData.status}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  status: e.target.value as any,
                }))
              }
              options={[
                { label: 'Active (Available for enrollment)', value: 'active' },
                { label: 'Inactive (Hidden from catalog)', value: 'inactive' },
              ]}
              helpText="Inactive plans cannot be newly assigned to members."
            />
          </FormSection>

          {/* Section 2: Duration & Term */}
          <FormSection
            icon={<Clock className="w-4 h-4" />}
            title="Duration & Validity Period"
            onReset={() =>
              setFormData((prev) => ({
                ...prev,
                durationValue: 1,
                durationUnit: 'months',
              }))
            }
          >
            <div className="sm:col-span-3 space-y-2">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
                Quick Duration Presets
              </span>
              <div className="flex flex-wrap gap-2">
                {PRESET_DURATIONS.map((preset) => {
                  const isSelected =
                    formData.durationValue === preset.value &&
                    formData.durationUnit === preset.unit;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        handleDurationPreset(preset.value, preset.unit as any)
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <TextInput
              label="Duration Value"
              type="number"
              min="1"
              required
              value={formData.durationValue}
              error={errors.durationValue}
              onChange={(e) => {
                setFormData((prev) => ({
                  ...prev,
                  durationValue: Number(e.target.value),
                }));
                if (errors.durationValue)
                  setErrors((prev) => ({ ...prev, durationValue: '' }));
              }}
              helpText="Number of time units"
            />

            <SelectInput
              label="Duration Unit"
              required
              value={formData.durationUnit}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  durationUnit: e.target.value as any,
                }))
              }
              options={[
                { label: 'Months', value: 'months' },
                { label: 'Days', value: 'days' },
                { label: 'Years', value: 'years' },
              ]}
              helpText="Unit for expiry calculation"
            />
          </FormSection>

          {/* Section 3: Pricing & Economics */}
          <FormSection
            icon={<Tag className="w-4 h-4" />}
            title="Pricing & Fee Structure"
            onReset={() =>
              setFormData((prev) => ({
                ...prev,
                price: 1500,
              }))
            }
          >
            <TextInput
              label="Plan Price (₹ INR)"
              type="number"
              min="0"
              required
              value={formData.price}
              error={errors.price}
              onChange={(e) => {
                setFormData((prev) => ({
                  ...prev,
                  price: Number(e.target.value),
                }));
                if (errors.price) setErrors((prev) => ({ ...prev, price: '' }));
              }}
              helpText="Fee charged to members subscribing to this plan"
            />

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
                Effective Monthly Cost
              </label>
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">Monthly Breakdown:</span>
                <span className="text-sm font-extrabold text-[#346CB0]">
                  ₹{monthlyRate.toLocaleString('en-IN')}/mo
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Calculated automatically based on duration
              </p>
            </div>
          </FormSection>

          {/* Section 4: Amenities, Perks & Description */}
          <FormSection
            icon={<Sparkles className="w-4 h-4" />}
            title="Included Amenities & Plan Perks"
            onReset={() => {
              setSelectedPerks([]);
              setFormData((prev) => ({ ...prev, description: '' }));
            }}
          >
            <div className="sm:col-span-3 space-y-3">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
                Select Included Facility Perks
              </span>
              <div className="flex flex-wrap gap-2">
                {COMMON_PERKS.map((perk) => {
                  const isChecked = selectedPerks.includes(perk);
                  return (
                    <button
                      key={perk}
                      type="button"
                      onClick={() => togglePerk(perk)}
                      className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                        isChecked
                          ? 'bg-blue-50 text-[#2563EB] border-blue-200 shadow-2xs font-bold'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <Zap
                        className={`w-3 h-3 ${
                          isChecked ? 'text-[#2563EB] fill-[#2563EB]' : 'text-slate-400'
                        }`}
                      />
                      <span>{perk}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-3">
              <TextAreaInput
                label="Detailed Description & Terms"
                rows={3}
                placeholder="List features, locker access, guest privileges, or specific guidelines..."
                value={formData.description}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, description: e.target.value }))
                }
                helpText="Optional additional description shown on invoices and member receipts."
              />
            </div>
          </FormSection>
        </div>

        {/* Right Sticky Preview Column (4 cols on lg) */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-slate-200 shadow-glass p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-[#346CB0]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Live Plan Preview
                </h4>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  formData.status === 'active'
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    : 'text-amber-700 bg-amber-50 border-amber-200'
                }`}
              >
                {formData.status.toUpperCase()}
              </span>
            </div>

            {/* Plan Card Sample Preview */}
            <div className="rounded-2xl border-2 border-slate-200/90 bg-gradient-to-br from-white to-slate-50/60 p-5 space-y-4 shadow-sm hover:border-slate-300 transition-all">
              <div className="space-y-1.5">
                <span className="inline-block px-2.5 py-0.5 rounded-md bg-blue-50 text-[#2563EB] font-mono text-[10px] font-bold border border-blue-200 uppercase">
                  {formData.durationValue || 1} {formData.durationUnit}
                </span>
                <h3 className="text-lg font-bold text-slate-900 leading-snug">
                  {formData.name.trim() || 'Untitled Plan'}
                </h3>
              </div>

              {/* Price Display */}
              <div className="flex items-baseline space-x-1.5 pt-1">
                <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
                  ₹{Number(formData.price || 0).toLocaleString('en-IN')}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  / {formData.durationValue === 1 ? formData.durationUnit.slice(0, -1) : `${formData.durationValue} ${formData.durationUnit}`}
                </span>
              </div>

              {monthlyRate > 0 && (
                <div className="text-[11px] text-slate-500 font-medium pb-2 border-b border-slate-100">
                  Approx. <span className="font-bold text-slate-800">₹{monthlyRate.toLocaleString('en-IN')}</span> per month
                </div>
              )}

              {/* Active Subscribers stats */}
              <div className="flex items-center space-x-2 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200/60">
                <Users className="w-4 h-4 text-slate-400" />
                <span>Currently active members: <strong className="text-slate-900">{activeMembersCount}</strong></span>
              </div>

              {/* Included Perks List */}
              <div className="space-y-2 pt-1">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                  Included In This Plan:
                </span>
                {selectedPerks.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No specific perks selected yet.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-slate-600">
                    {selectedPerks.map((p) => (
                      <li key={p} className="flex items-center space-x-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="truncate">{p}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
