import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { AlertCircle, RotateCcw, Search } from 'lucide-react';

interface Plan {
  id: string;
  name: string;
  description?: string | null;
  durationValue: number;
  durationUnit: string;
  price: number;
  status: string;
}

interface MemberOption {
  id: string;
  memberCode: string;
  fullName: string;
  phone: string;
  status: string;
}

const inputClass =
  'h-11 w-full rounded-lg border border-[#bcd0ef] bg-white px-4 text-[14px] font-medium text-slate-950 outline-none transition-all placeholder:text-slate-400 focus:border-[#3867b7] focus:ring-2 focus:ring-[#3867b7]/10';

export const AssignMembershipPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedPlanId = searchParams.get('planId') || '';
  const preselectedMemberId = searchParams.get('memberId') || '';

  const [isLoading, setIsLoading] = useState(true);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [memberSearchTerm, setMemberSearchTerm] = useState('');

  const todayStr = new Date().toISOString().slice(0, 10);

  const [formData, setFormData] = useState({
    memberId: preselectedMemberId,
    planId: preselectedPlanId,
    startDate: todayStr,
    discountAmount: 0,
    finalAmount: 0,
    initialPaymentAmount: 0,
    initialPaymentMethod: 'upi' as 'cash' | 'upi' | 'card' | 'bank_transfer',
    paymentReference: '',
    notes: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        const [plansRes, membersRes] = await Promise.all([
          fetch('/api/v1/memberships/plans'),
          fetch('/api/v1/members?limit=100'),
        ]);

        let loadedPlans: Plan[] = [];
        let loadedMembers: MemberOption[] = [];

        if (plansRes.ok) {
          const plansJson = await plansRes.json();
          if (plansJson.success && plansJson.data) {
            loadedPlans = plansJson.data.filter((p: Plan) => p.status === 'active');
            setPlans(loadedPlans);
          }
        }

        if (membersRes.ok) {
          const membersJson = await membersRes.json();
          if (membersJson.success && membersJson.data) {
            loadedMembers = membersJson.data.map((m: any) => ({
              id: m.id,
              memberCode: m.memberCode,
              fullName: m.fullName,
              phone: m.phone,
              status: m.status || 'active',
            }));
            setMembers(loadedMembers);
          }
        }

        const initialPlan =
          loadedPlans.find((p) => p.id === preselectedPlanId) || loadedPlans[0];
        const initialMember =
          loadedMembers.find((m) => m.id === preselectedMemberId) || loadedMembers[0];

        const initialPrice = initialPlan ? Number(initialPlan.price) : 0;

        setFormData((prev) => ({
          ...prev,
          planId: initialPlan ? initialPlan.id : '',
          memberId: initialMember ? initialMember.id : '',
          finalAmount: initialPrice,
          initialPaymentAmount: initialPrice,
        }));
      } catch (err) {
        console.error('Error initializing form data:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [preselectedPlanId, preselectedMemberId]);

  const selectedPlan = plans.find((p) => p.id === formData.planId);
  const selectedMember = members.find((m) => m.id === formData.memberId);

  const calculateEndDate = () => {
    if (!formData.startDate || !selectedPlan) return '';
    const date = new Date(formData.startDate);
    if (isNaN(date.getTime())) return '';

    const val = selectedPlan.durationValue || 1;
    const unit = selectedPlan.durationUnit || 'months';

    if (unit === 'days') date.setDate(date.getDate() + val);
    else if (unit === 'months') date.setMonth(date.getMonth() + val);
    else if (unit === 'years') date.setFullYear(date.getFullYear() + val);
    return date.toISOString().slice(0, 10);
  };

  const calculatedEndDate = calculateEndDate();
  const basePrice = selectedPlan ? Number(selectedPlan.price) : 0;
  const pendingAmount = Math.max(0, formData.finalAmount - formData.initialPaymentAmount);

  const handlePlanChange = (planId: string) => {
    const chosen = plans.find((p) => p.id === planId);
    const price = chosen ? Number(chosen.price) : 0;
    const finalAmt = Math.max(0, price - formData.discountAmount);
    setFormData((prev) => ({
      ...prev,
      planId,
      finalAmount: finalAmt,
      initialPaymentAmount: finalAmt,
    }));
    if (errors.planId) setErrors((prev) => ({ ...prev, planId: '' }));
  };

  const handleDiscountChange = (discount: number) => {
    const finalAmt = Math.max(0, basePrice - discount);
    setFormData((prev) => ({
      ...prev,
      discountAmount: discount,
      finalAmount: finalAmt,
      initialPaymentAmount: finalAmt,
    }));
  };

  const handleReset = () => {
    const defaultPlan = plans[0];
    const defaultMember = members[0];
    const defaultPrice = defaultPlan ? Number(defaultPlan.price) : 0;
    setMemberSearchTerm('');
    setFormData({
      memberId: defaultMember?.id || '',
      planId: defaultPlan?.id || '',
      startDate: todayStr,
      discountAmount: 0,
      finalAmount: defaultPrice,
      initialPaymentAmount: defaultPrice,
      initialPaymentMethod: 'upi',
      paymentReference: '',
      notes: '',
    });
    setErrors({});
    setServerError(null);
  };

  const filteredMembers = members.filter((m) => {
    if (!memberSearchTerm.trim()) return true;
    const term = memberSearchTerm.toLowerCase();
    return (
      m.fullName.toLowerCase().includes(term) ||
      m.memberCode.toLowerCase().includes(term) ||
      m.phone.includes(term)
    );
  });

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.memberId) newErrors.memberId = 'Please select a member';
    if (!formData.planId) newErrors.planId = 'Please select a membership plan';
    if (!formData.startDate) newErrors.startDate = 'Start date is required';
    if (formData.initialPaymentAmount < 0)
      newErrors.initialPaymentAmount = 'Payment cannot be negative';
    if (formData.initialPaymentAmount > formData.finalAmount)
      newErrors.initialPaymentAmount = 'Payment cannot exceed final amount';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setServerError(null);

    try {
      const res = await fetch('/api/v1/memberships/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: formData.memberId,
          planId: formData.planId,
          startDate: formData.startDate,
          endDate: calculatedEndDate || undefined,
          discountAmount: Number(formData.discountAmount || 0),
          finalAmount: Number(formData.finalAmount),
          initialPaymentAmount: Number(formData.initialPaymentAmount || 0),
          initialPaymentMethod: formData.initialPaymentMethod,
          paymentReference: formData.paymentReference.trim() || undefined,
          notes: formData.notes.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to assign membership');
      }

      navigate('/memberships');
    } catch (err: any) {
      setServerError(err.message || 'An error occurred while assigning membership');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-3">
        <div className="w-7 h-7 border-2 border-[#3867b7] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-slate-500 font-medium">
          Loading membership assignment form...
        </span>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="min-h-[calc(100vh-2rem)] rounded-2xl border border-[#d7e4f6] bg-white shadow-[0_2px_16px_rgba(15,23,42,0.04)] overflow-hidden flex flex-col"
    >
      {/* Sticky Top Action Bar matching /sales/b2c/new */}
      <div className="sticky top-0 z-30 border-b border-[#d7e4f6] bg-slate-50/60 px-6 sm:px-8 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <Breadcrumbs
              items={[
                { label: 'Memberships', to: '/memberships' },
                { label: 'Assign Membership' },
              ]}
              className="mb-0"
            />
            {selectedMember && (
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                {selectedMember.fullName} ({selectedMember.memberCode})
              </span>
            )}
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
              Total ₹{formData.finalAmount.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3867b7] px-4 text-[12.5px] font-semibold text-white shadow-sm transition-all hover:bg-[#2f58a3] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Assigning...' : 'Assign Membership'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={isSubmitting}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#bcd0ef] bg-white px-3.5 text-[12.5px] font-semibold text-slate-700 shadow-sm transition-all hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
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

        {/* Section 1: Member & Plan */}
        <div className="overflow-hidden rounded-xl border border-[#d7e4f6] bg-white shadow-sm">
          <div className="bg-white px-6 pb-2.5 pt-4">
            <h3 className="border-l-4 border-[#3867b7] pl-3 text-[18px] font-bold tracking-tight text-slate-950">
              Member &amp; Plan Details
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-x-5 gap-y-4 px-6 pb-6 pt-2 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Filter Member
              </label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={memberSearchTerm}
                  onChange={(e) => setMemberSearchTerm(e.target.value)}
                  placeholder="Name, ID, or phone..."
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Select Member <span className="text-rose-500">*</span>
              </label>
              <select
                value={formData.memberId}
                onChange={(e) => {
                  setFormData({ ...formData, memberId: e.target.value });
                  if (errors.memberId) setErrors({ ...errors, memberId: '' });
                }}
                className={`${inputClass} cursor-pointer`}
              >
                <option value="">-- Choose Member ({filteredMembers.length}) --</option>
                {filteredMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.memberCode}) · {m.phone}
                  </option>
                ))}
              </select>
              {errors.memberId && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600">{errors.memberId}</p>
              )}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Membership Plan <span className="text-rose-500">*</span>
              </label>
              <select
                value={formData.planId}
                onChange={(e) => handlePlanChange(e.target.value)}
                className={`${inputClass} cursor-pointer`}
              >
                <option value="">-- Select Plan --</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.durationValue} {p.durationUnit}) · ₹
                    {Number(p.price).toLocaleString('en-IN')}
                  </option>
                ))}
              </select>
              {errors.planId && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600">{errors.planId}</p>
              )}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Start Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Valid Till (Auto)
              </label>
              <input
                type="text"
                readOnly
                value={
                  calculatedEndDate
                    ? new Date(calculatedEndDate).toLocaleDateString('en-GB')
                    : '—'
                }
                className={`${inputClass} cursor-not-allowed bg-slate-100 text-slate-600`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Any remarks about enrollment or payment..."
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* Section 2: Pricing & Payment */}
        <div className="overflow-hidden rounded-xl border border-[#d7e4f6] bg-white shadow-sm">
          <div className="bg-white px-6 pb-2.5 pt-4">
            <h3 className="border-l-4 border-[#3867b7] pl-3 text-[18px] font-bold tracking-tight text-slate-950">
              Pricing &amp; Payment
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-x-5 gap-y-4 px-6 pb-6 pt-2 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Plan Base Price (₹)
              </label>
              <input
                type="text"
                readOnly
                value={`₹${basePrice.toLocaleString('en-IN')}`}
                className={`${inputClass} cursor-not-allowed bg-slate-100 text-slate-700 font-semibold`}
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Discount Amount (₹)
              </label>
              <input
                type="number"
                min={0}
                max={basePrice}
                value={formData.discountAmount}
                onChange={(e) => handleDiscountChange(Number(e.target.value))}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Amount Paid Now (₹)
              </label>
              <input
                type="number"
                min={0}
                max={formData.finalAmount}
                value={formData.initialPaymentAmount}
                onChange={(e) =>
                  setFormData({ ...formData, initialPaymentAmount: Number(e.target.value) })
                }
                className={inputClass}
              />
              {errors.initialPaymentAmount && (
                <p className="mt-1 text-[11px] font-semibold text-rose-600">
                  {errors.initialPaymentAmount}
                </p>
              )}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Payment Mode
              </label>
              <select
                value={formData.initialPaymentMethod}
                onChange={(e) =>
                  setFormData({ ...formData, initialPaymentMethod: e.target.value as any })
                }
                className={`${inputClass} cursor-pointer`}
              >
                <option value="upi">UPI (GPay / PhonePe)</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>

            {formData.initialPaymentAmount > 0 && (
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                  Transaction / Reference # (Optional)
                </label>
                <input
                  type="text"
                  value={formData.paymentReference}
                  onChange={(e) =>
                    setFormData({ ...formData, paymentReference: e.target.value })
                  }
                  placeholder="e.g. UPI-4982390234"
                  className={inputClass}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-[#d7e4f6] border-t border-[#d7e4f6] bg-slate-50/70 px-6 py-3">
            <div className="pr-4">
              <span className="block text-[11px] font-semibold text-slate-500">Base Price</span>
              <span className="text-[13px] font-bold text-slate-900">
                ₹{basePrice.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="px-4">
              <span className="block text-[11px] font-semibold text-slate-500">Discount</span>
              <span className="text-[13px] font-bold text-rose-600">
                -₹{Number(formData.discountAmount || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="px-4">
              <span className="block text-[11px] font-semibold text-slate-500">Final Payable</span>
              <span className="text-[13px] font-bold text-[#3867b7]">
                ₹{formData.finalAmount.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="pl-4">
              <span className="block text-[11px] font-semibold text-slate-500">Balance Due</span>
              <span
                className={`text-[13px] font-bold ${
                  pendingAmount > 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                ₹{pendingAmount.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
