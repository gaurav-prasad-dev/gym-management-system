import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { FormSection } from '../../components/common/FormSection';
import { TextInput, SelectInput, TextAreaInput } from '../../components/common/FormFields';
import {
  User,
  Dumbbell,
  Percent,
  CreditCard,
  Save,
  AlertCircle,
  Search,
  ArrowRight,
  FileText,
} from 'lucide-react';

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

        // Set default plan and price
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
      } catch (err: any) {
        console.error('Error initializing form data:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [preselectedPlanId, preselectedMemberId]);

  const selectedPlan = plans.find((p) => p.id === formData.planId);
  const selectedMember = members.find((m) => m.id === formData.memberId);

  // Calculate End Date
  const calculateEndDate = () => {
    if (!formData.startDate || !selectedPlan) return '';
    const date = new Date(formData.startDate);
    if (isNaN(date.getTime())) return '';

    const val = selectedPlan.durationValue || 1;
    const unit = selectedPlan.durationUnit || 'months';

    if (unit === 'days') {
      date.setDate(date.getDate() + val);
    } else if (unit === 'months') {
      date.setMonth(date.getMonth() + val);
    } else if (unit === 'years') {
      date.setFullYear(date.getFullYear() + val);
    }
    return date.toISOString().slice(0, 10);
  };

  const calculatedEndDate = calculateEndDate();

  // Handlers for dynamic calculation
  const handlePlanChange = (planId: string) => {
    const chosen = plans.find((p) => p.id === planId);
    const basePrice = chosen ? Number(chosen.price) : 0;
    const finalAmt = Math.max(0, basePrice - formData.discountAmount);
    setFormData((prev) => ({
      ...prev,
      planId,
      finalAmount: finalAmt,
      initialPaymentAmount: finalAmt,
    }));
    if (errors.planId) setErrors((prev) => ({ ...prev, planId: '' }));
  };

  const handleDiscountChange = (discount: number) => {
    const basePrice = selectedPlan ? Number(selectedPlan.price) : 0;
    const finalAmt = Math.max(0, basePrice - discount);
    setFormData((prev) => ({
      ...prev,
      discountAmount: discount,
      finalAmount: finalAmt,
      initialPaymentAmount: finalAmt,
    }));
  };

  const applyDiscountPercent = (percent: number) => {
    const basePrice = selectedPlan ? Number(selectedPlan.price) : 0;
    const discount = Math.round((basePrice * percent) / 100);
    handleDiscountChange(discount);
  };

  const pendingAmount = Math.max(0, formData.finalAmount - formData.initialPaymentAmount);

  // Filtered members list for search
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
    if (formData.initialPaymentAmount < 0) {
      newErrors.initialPaymentAmount = 'Initial payment cannot be negative';
    }
    if (formData.initialPaymentAmount > formData.finalAmount) {
      newErrors.initialPaymentAmount = 'Initial payment cannot exceed final subscription amount';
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
      };

      const res = await fetch('/api/v1/memberships/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to assign membership');
      }

      // Success: return to memberships page with subscriptions view active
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
        <div className="w-7 h-7 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-slate-500 font-medium">Loading membership assignment form...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* 1. Sticky Header with Breadcrumbs & Action Buttons */}
      <div className="sticky top-0 z-30 bg-white/90 backdrop-blur-md -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3.5 border-b border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6 transition-all">
        <Breadcrumbs
          items={[
            { label: 'Dashboard', to: '/dashboard' },
            { label: 'Memberships', to: '/memberships' },
            { label: 'Assign Membership' },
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
            <span>{isSubmitting ? 'Subscribing...' : 'Confirm Subscription'}</span>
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
          {/* Section 1: Member Selection */}
          <FormSection
            icon={<User className="w-4 h-4" />}
            title="Gym Member Selection"
            onReset={() => {
              setFormData((prev) => ({ ...prev, memberId: '' }));
              setMemberSearchTerm('');
            }}
          >
            <div className="sm:col-span-3 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
                  Search &amp; Pick Member <span className="text-rose-500 font-bold">*</span>
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/members/add')}
                  className="text-xs text-[#2563EB] hover:underline font-semibold self-start sm:self-auto cursor-pointer"
                >
                  + Register New Member
                </button>
              </div>

              {/* Search Bar for Member Filter */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Filter by name, phone, or member code..."
                  value={memberSearchTerm}
                  onChange={(e) => setMemberSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/15 focus:border-[#346CB0] text-xs sm:text-sm font-medium"
                />
              </div>

              {/* Members Dropdown */}
              <select
                value={formData.memberId}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, memberId: e.target.value }));
                  if (errors.memberId) setErrors((prev) => ({ ...prev, memberId: '' }));
                }}
                className={`w-full px-3.5 py-2.5 bg-white border rounded-xl text-xs sm:text-sm font-medium transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#346CB0]/15 cursor-pointer shadow-2xs ${
                  errors.memberId ? 'border-rose-400' : 'border-slate-200 focus:border-[#346CB0]'
                }`}
              >
                <option value="">-- Choose Member ({filteredMembers.length} available) --</option>
                {filteredMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.memberCode}) &bull; {m.phone} [{m.status}]
                  </option>
                ))}
              </select>
              {errors.memberId && (
                <p className="text-[11px] text-rose-500 font-semibold">{errors.memberId}</p>
              )}

              {/* Selected Member Detail Pill */}
              {selectedMember && (
                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200/80 flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-9 h-9 rounded-xl bg-[#2563EB] text-white font-bold flex items-center justify-center text-xs shrink-0">
                      {selectedMember.fullName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                        {selectedMember.fullName}
                      </h4>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {selectedMember.memberCode} &bull; {selectedMember.phone}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/members/${selectedMember.id}`)}
                    className="text-[11px] text-[#2563EB] font-bold hover:underline cursor-pointer"
                  >
                    View History &rarr;
                  </button>
                </div>
              )}
            </div>
          </FormSection>

          {/* Section 2: Membership Plan & Schedule */}
          <FormSection
            icon={<Dumbbell className="w-4 h-4" />}
            title="Membership Plan & Validity Period"
            onReset={() => {
              if (plans[0]) handlePlanChange(plans[0].id);
              setFormData((prev) => ({ ...prev, startDate: todayStr }));
            }}
          >
            <div className="sm:col-span-3 space-y-3">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
                Choose Membership Plan <span className="text-rose-500 font-bold">*</span>
              </span>

              {/* Plan Cards Grid for Visual Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {plans.map((p) => {
                  const isSelected = p.id === formData.planId;
                  return (
                    <div
                      key={p.id}
                      onClick={() => handlePlanChange(p.id)}
                      className={`p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                        isSelected
                          ? 'border-[#2563EB] bg-blue-50/40 shadow-xs'
                          : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#2563EB] font-mono text-[10px] font-bold border border-blue-200/60">
                          {p.durationValue} {p.durationUnit}
                        </span>
                        <span className="text-sm font-extrabold text-slate-900">
                          ₹{Number(p.price).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 mt-2 truncate">
                        {p.name}
                      </h4>
                      {p.description && (
                        <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          {p.description}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {errors.planId && (
                <p className="text-[11px] text-rose-500 font-semibold">{errors.planId}</p>
              )}
            </div>

            {/* Start Date & Calculated End Date */}
            <TextInput
              label="Membership Start Date"
              type="date"
              required
              value={formData.startDate}
              error={errors.startDate}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, startDate: e.target.value }))
              }
              helpText="Subscription activates from this day"
            />

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
                Calculated Expiry Date
              </label>
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">Valid Until:</span>
                <span className="text-xs font-bold text-[#346CB0] font-mono">
                  {calculatedEndDate
                    ? new Date(calculatedEndDate).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '--'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                End date is calculated automatically from plan duration
              </p>
            </div>
          </FormSection>

          {/* Section 3: Pricing & Discount */}
          <FormSection
            icon={<Percent className="w-4 h-4" />}
            title="Promotional Discount & Final Price"
            onReset={() => handleDiscountChange(0)}
          >
            <div className="sm:col-span-3 space-y-2">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
                Quick Promotional Discounts
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleDiscountChange(0)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border ${
                    formData.discountAmount === 0
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  No Discount
                </button>
                <button
                  type="button"
                  onClick={() => applyDiscountPercent(10)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  10% OFF
                </button>
                <button
                  type="button"
                  onClick={() => applyDiscountPercent(20)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  20% OFF
                </button>
                <button
                  type="button"
                  onClick={() => handleDiscountChange(500)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  ₹500 OFF
                </button>
                <button
                  type="button"
                  onClick={() => handleDiscountChange(1000)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  ₹1,000 OFF
                </button>
              </div>
            </div>

            <TextInput
              label="Custom Discount Amount (₹)"
              type="number"
              min="0"
              value={formData.discountAmount}
              onChange={(e) => handleDiscountChange(Number(e.target.value))}
              helpText="Deducted from standard plan price"
            />

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
                Net Agreed Subscription Fee
              </label>
              <div className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 flex items-center justify-between">
                <span className="text-xs text-slate-600 font-medium">Final Amount:</span>
                <span className="text-base font-extrabold text-[#2563EB]">
                  ₹{Number(formData.finalAmount).toLocaleString('en-IN')}
                </span>
              </div>
              {formData.discountAmount > 0 && (
                <p className="text-[11px] text-rose-600 font-semibold">
                  Saved ₹{formData.discountAmount.toLocaleString('en-IN')} from standard rate
                </p>
              )}
            </div>
          </FormSection>

          {/* Section 4: Initial Payment Collection */}
          <FormSection
            icon={<CreditCard className="w-4 h-4" />}
            title="Initial Payment Collection & Settlement"
            onReset={() =>
              setFormData((prev) => ({
                ...prev,
                initialPaymentAmount: prev.finalAmount,
                initialPaymentMethod: 'upi',
                paymentReference: '',
                notes: '',
              }))
            }
          >
            <TextInput
              label="Amount Paid Now (₹)"
              type="number"
              min="0"
              max={formData.finalAmount}
              value={formData.initialPaymentAmount}
              error={errors.initialPaymentAmount}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  initialPaymentAmount: Number(e.target.value),
                }))
              }
              helpText="Enter 0 if payment is deferred as outstanding dues"
            />

            <SelectInput
              label="Payment Method"
              value={formData.initialPaymentMethod}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  initialPaymentMethod: e.target.value as any,
                }))
              }
              options={[
                { label: 'UPI (GPay / PhonePe / Paytm)', value: 'upi' },
                { label: 'Cash', value: 'cash' },
                { label: 'Credit / Debit Card', value: 'card' },
                { label: 'Bank Transfer (NEFT/IMPS)', value: 'bank_transfer' },
              ]}
              helpText="Select mode of payment received"
            />

            <TextInput
              label="Payment Reference / Slip #"
              placeholder="e.g. UPI-9832049812 or Receipt #12"
              value={formData.paymentReference}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, paymentReference: e.target.value }))
              }
              helpText="Optional transaction ID for accounting reconciliation"
            />

            <div className="sm:col-span-3">
              <TextAreaInput
                label="Subscription Notes / Special Concessions"
                rows={2}
                placeholder="e.g. Paid in cash, referred by John Doe, locker #14 assigned..."
                value={formData.notes}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, notes: e.target.value }))
                }
                helpText="Optional remarks stored in membership audit trail"
              />
            </div>
          </FormSection>
        </div>

        {/* Right Sticky Summary Column (4 cols on lg) */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-slate-200 shadow-glass p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4 text-[#346CB0]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Subscription Summary
                </h4>
              </div>
              <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                NEW ENROLLMENT
              </span>
            </div>

            {/* Member Snapshot */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Subscriber
              </span>
              <p className="text-xs font-bold text-slate-900 truncate">
                {selectedMember ? selectedMember.fullName : 'No member selected'}
              </p>
              {selectedMember && (
                <p className="text-[10px] text-slate-500 font-mono">
                  {selectedMember.memberCode} &bull; {selectedMember.phone}
                </p>
              )}
            </div>

            {/* Plan Snapshot */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Selected Plan
              </span>
              <p className="text-xs font-bold text-slate-900 truncate">
                {selectedPlan ? selectedPlan.name : 'No plan selected'}
              </p>
              {selectedPlan && (
                <p className="text-[10px] text-slate-500 font-mono">
                  {selectedPlan.durationValue} {selectedPlan.durationUnit} validity
                </p>
              )}
            </div>

            {/* Validity Dates Snapshot */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Active Period
              </span>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                <span>{formData.startDate ? new Date(formData.startDate).toLocaleDateString('en-GB') : '--'}</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[#2563EB]">
                  {calculatedEndDate ? new Date(calculatedEndDate).toLocaleDateString('en-GB') : '--'}
                </span>
              </div>
            </div>

            {/* Financial Ledger */}
            <div className="pt-2 border-t border-slate-100 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-500">
                <span>Base Plan Price:</span>
                <span className="font-semibold text-slate-800">
                  ₹{Number(selectedPlan?.price || 0).toLocaleString('en-IN')}
                </span>
              </div>

              {formData.discountAmount > 0 && (
                <div className="flex items-center justify-between text-rose-600 font-medium">
                  <span>Promotional Discount:</span>
                  <span>-₹{Number(formData.discountAmount).toLocaleString('en-IN')}</span>
                </div>
              )}

              <div className="flex items-center justify-between text-slate-900 font-bold pt-1 border-t border-slate-100">
                <span>Agreed Total:</span>
                <span className="text-sm font-extrabold text-[#2563EB]">
                  ₹{Number(formData.finalAmount).toLocaleString('en-IN')}
                </span>
              </div>

              <div className="flex items-center justify-between text-emerald-700 font-semibold pt-1">
                <span>Amount Paid Now:</span>
                <span>₹{Number(formData.initialPaymentAmount).toLocaleString('en-IN')}</span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-500">Pending Balance:</span>
                <span
                  className={`font-bold px-2 py-0.5 rounded-md text-[11px] ${
                    pendingAmount === 0
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  {pendingAmount === 0 ? 'Fully Paid' : `₹${pendingAmount.toLocaleString('en-IN')} Due`}
                </span>
              </div>
            </div>

            {/* Action Button */}
            <div className="pt-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all duration-150 flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4 stroke-[2.25]" />
                <span>{isSubmitting ? 'Subscribing...' : 'Confirm Subscription'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
