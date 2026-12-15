import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { AlertCircle } from 'lucide-react';

const PRESET_DURATIONS = [
  { label: '1 Month', value: 1, unit: 'months' as const },
  { label: '3 Months', value: 3, unit: 'months' as const },
  { label: '6 Months', value: 6, unit: 'months' as const },
  { label: '1 Year', value: 1, unit: 'years' as const },
];

const QUICK_PERKS = [
  'Full Gym Floor Access',
  'Locker & Shower Facility',
  'Cardio & Free Weights Zone',
  'Sauna & Steam Bath',
  'Personal Trainer Consultation',
  'Group Yoga & HIIT Sessions',
];

const inputClass =
  'h-11 w-full rounded-lg border border-[#bcd0ef] bg-white px-4 text-[14px] font-medium text-slate-950 outline-none transition-all placeholder:text-slate-400 focus:border-[#3867b7] focus:ring-2 focus:ring-[#3867b7]/10';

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

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPlan = async () => {
      if (!id) return;
      try {
        setIsLoading(true);
        const res = await fetch(`/api/v1/memberships/plans/${id}`);
        if (!res.ok) throw new Error('Failed to load plan details');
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
        }
      } catch (err: any) {
        setServerError(err.message || 'Error loading plan');
      } finally {
        setIsLoading(false);
      }
    };
    fetchPlan();
  }, [id]);

  const togglePerk = (perk: string) => {
    const current = formData.description
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = current.includes(perk);
    const next = exists ? current.filter((p) => p !== perk) : [...current, perk];
    setFormData((prev) => ({ ...prev, description: next.join(', ') }));
  };

  const calculateMonthlyRate = () => {
    const { price, durationValue, durationUnit } = formData;
    if (!price || price <= 0 || !durationValue || durationValue <= 0) return 0;
    if (durationUnit === 'months') return Math.round(price / durationValue);
    if (durationUnit === 'years') return Math.round(price / (durationValue * 12));
    return Math.round((price / durationValue) * 30);
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Plan name is required';
    else if (formData.name.trim().length < 2)
      newErrors.name = 'Plan name must be at least 2 characters';
    if (!formData.durationValue || formData.durationValue <= 0)
      newErrors.durationValue = 'Duration must be greater than 0';
    if (formData.price === undefined || formData.price < 0)
      newErrors.price = 'Price must be 0 or more';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setServerError(null);

    try {
      const res = await fetch(`/api/v1/memberships/plans/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name.trim(),
          durationValue: Number(formData.durationValue),
          durationUnit: formData.durationUnit,
          price: Number(formData.price),
          description: formData.description.trim() || undefined,
          status: formData.status,
        }),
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
        <div className="w-7 h-7 border-2 border-[#3867b7] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-slate-500 font-medium">Loading plan details...</span>
      </div>
    );
  }

  const monthlyRate = calculateMonthlyRate();
  const activePerks = formData.description
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <form
      onSubmit={handleSubmit}
      className="min-h-[calc(100vh-2rem)] rounded-2xl border border-[#d7e4f6] bg-white shadow-[0_2px_16px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col"
    >
      {/* Sticky Top Action Bar */}
      <div className="sticky top-0 z-30 border-b border-[#d7e4f6] bg-slate-50/60 px-6 sm:px-8 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <Breadcrumbs
              items={[
                { label: 'Memberships', to: '/memberships' },
                { label: formData.name || 'Edit Plan' },
              ]}
              className="mb-0"
            />
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
              {activeMembersCount} active subscribers
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3867b7] px-4 text-[12.5px] font-semibold text-white shadow-sm transition-all hover:bg-[#2f58a3] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/memberships')}
              disabled={isSubmitting}
              className="inline-flex h-9 items-center rounded-lg border border-[#bcd0ef] bg-white px-3.5 text-[12.5px] font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>

      <div className="w-full px-6 sm:px-8 py-6 sm:py-7 space-y-6 flex-1">
        {serverError && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12px] font-bold text-rose-700 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
            <span>{serverError}</span>
          </div>
        )}

        <div className="overflow-hidden rounded-xl border border-[#d7e4f6] bg-white shadow-sm">
          <div className="bg-white px-6 pb-2.5 pt-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="border-l-4 border-[#3867b7] pl-3 text-[18px] font-bold tracking-tight text-slate-950">
              Edit Membership Plan
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {PRESET_DURATIONS.map((preset) => {
                const isSelected =
                  formData.durationValue === preset.value &&
                  formData.durationUnit === preset.unit;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        durationValue: preset.value,
                        durationUnit: preset.unit,
                      }))
                    }
                    className={`h-7 px-2.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#3867b7] bg-[#3867b7] text-white'
                        : 'border-[#bcd0ef] bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-x-5 gap-y-4 px-6 pb-6 pt-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Plan Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => {
                  setFormData({ ...formData, name: e.target.value });
                  if (errors.name) setErrors({ ...errors, name: '' });
                }}
                className={inputClass}
              />
              {errors.name && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600">{errors.name}</p>
              )}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Duration Value <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                value={formData.durationValue}
                onChange={(e) =>
                  setFormData({ ...formData, durationValue: Number(e.target.value) })
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Duration Unit <span className="text-rose-500">*</span>
              </label>
              <select
                value={formData.durationUnit}
                onChange={(e) =>
                  setFormData({ ...formData, durationUnit: e.target.value as any })
                }
                className={`${inputClass} cursor-pointer`}
              >
                <option value="days">Days</option>
                <option value="months">Months</option>
                <option value="years">Years</option>
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Base Price (₹) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Plan Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                className={`${inputClass} cursor-pointer`}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Description / Included Perks
              </label>
              <input
                type="text"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <span className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Quick Add Perks:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PERKS.map((perk) => {
                  const selected = activePerks.includes(perk);
                  return (
                    <button
                      key={perk}
                      type="button"
                      onClick={() => togglePerk(perk)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#3867b7] bg-blue-50 text-[#3867b7]'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {selected ? '✓ ' : '+ '}
                      {perk}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[#d7e4f6] border-t border-[#d7e4f6] bg-slate-50/70 px-6 py-3">
            <div className="pr-4">
              <span className="block text-[11px] font-semibold text-slate-500">Duration</span>
              <span className="text-[13px] font-bold text-slate-900">
                {formData.durationValue} {formData.durationUnit}
              </span>
            </div>
            <div className="px-4">
              <span className="block text-[11px] font-semibold text-slate-500">
                Effective Monthly Rate
              </span>
              <span className="text-[13px] font-bold text-[#3867b7]">
                ₹{monthlyRate.toLocaleString('en-IN')} / mo
              </span>
            </div>
            <div className="pl-4">
              <span className="block text-[11px] font-semibold text-slate-500">Total Price</span>
              <span className="text-[13px] font-bold text-emerald-700">
                ₹{Number(formData.price || 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
