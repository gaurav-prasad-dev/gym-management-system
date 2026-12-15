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
  city?: string | null;
}

interface ApplicableScheme {
  id: string;
  name: string;
  code: string;
  discountType: 'fixed_amount' | 'percentage' | 'special_price';
  discountValue: number;
}

interface ActiveMembershipInfo {
  id: string;
  planName: string;
  membershipCode: string;
  endDate: string;
}

const inputClass =
  'h-11 w-full rounded-lg border border-[#bcd0ef] bg-white px-4 text-[14px] font-medium text-slate-950 outline-none transition-all placeholder:text-slate-400 focus:border-[#3867b7] focus:ring-2 focus:ring-[#3867b7]/10';

export const MasterMembershipPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedPlanId = searchParams.get('planId') || '';
  const preselectedMemberId = searchParams.get('memberId') || '';
  const preselectedSchemeId = searchParams.get('schemeId') || '';

  const [isLoading, setIsLoading] = useState(true);
  const [existingPlans, setExistingPlans] = useState<Plan[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [memberSearchTerm, setMemberSearchTerm] = useState('');

  const [planMode, setPlanMode] = useState<'existing' | 'custom'>('existing');
  const [memberId, setMemberId] = useState(preselectedMemberId);
  const [activeMembership, setActiveMembership] = useState<ActiveMembershipInfo | null>(null);

  const [selectedPlanId, setSelectedPlanId] = useState(preselectedPlanId);
  const [customPlan, setCustomPlan] = useState({
    name: '',
    durationValue: 1,
    durationUnit: 'months' as 'days' | 'months' | 'years',
    price: 1500,
    description: 'Full Gym Floor Access, Locker & Shower Facility',
    saveAsTemplate: true,
  });

  const [applicableSchemes, setApplicableSchemes] = useState<ApplicableScheme[]>([]);
  const [selectedSchemeId, setSelectedSchemeId] = useState<string>(preselectedSchemeId);
  const [manualDiscountAmount, setManualDiscountAmount] = useState<number>(0);

  const todayStr = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(todayStr);
  const [renewalPolicy, setRenewalPolicy] = useState<'immediately' | 'after_expiry'>('after_expiry');

  const [initialPaymentAmount, setInitialPaymentAmount] = useState<number>(1500);
  const [initialPaymentMethod, setInitialPaymentMethod] = useState<
    'cash' | 'upi' | 'card' | 'bank_transfer'
  >('upi');
  const [paymentReference, setPaymentReference] = useState('');
  const [notes, setNotes] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const initData = async () => {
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
            setExistingPlans(loadedPlans);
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
              city: m.city,
              status: m.status || 'active',
            }));
            setMembers(loadedMembers);
          }
        }

        if (preselectedPlanId && loadedPlans.some((p) => p.id === preselectedPlanId)) {
          setSelectedPlanId(preselectedPlanId);
        } else if (loadedPlans.length > 0 && !selectedPlanId) {
          setSelectedPlanId(loadedPlans[0].id);
        } else if (loadedPlans.length === 0) {
          setPlanMode('custom');
        }

        if (preselectedMemberId && loadedMembers.some((m) => m.id === preselectedMemberId)) {
          setMemberId(preselectedMemberId);
        } else if (loadedMembers.length > 0 && !memberId) {
          setMemberId(loadedMembers[0].id);
        }
      } catch (err) {
        console.error('Error loading initial enrollment data:', err);
      } finally {
        setIsLoading(false);
      }
    };

    initData();
  }, [preselectedPlanId, preselectedMemberId]);

  useEffect(() => {
    if (!memberId) {
      setActiveMembership(null);
      return;
    }

    const checkActiveSub = async () => {
      try {
        const res = await fetch(`/api/v1/members/${memberId}`);
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            const memberships = json.data.memberships || [];
            const active = memberships.find(
              (m: any) =>
                (m.status === 'active' || m.status === 'frozen') &&
                new Date(m.endDate) >= new Date()
            );

            if (active) {
              setActiveMembership({
                id: active.id,
                planName: active.planNameSnapshot || active.plan?.name || 'Active Plan',
                membershipCode: active.membershipCode,
                endDate: active.endDate,
              });
              const nextDay = new Date(active.endDate);
              nextDay.setDate(nextDay.getDate() + 1);
              setStartDate(nextDay.toISOString().slice(0, 10));
              setRenewalPolicy('after_expiry');
            } else {
              setActiveMembership(null);
              setStartDate(todayStr);
            }
          }
        }
      } catch (e) {
        console.error('Failed to check member membership status:', e);
      }
    };

    checkActiveSub();
  }, [memberId]);

  useEffect(() => {
    if (planMode === 'custom' || !selectedPlanId) {
      setApplicableSchemes([]);
      setSelectedSchemeId('');
      return;
    }

    const fetchSchemes = async () => {
      try {
        const query = new URLSearchParams({ planId: selectedPlanId });
        if (memberId) query.append('memberId', memberId);

        const res = await fetch(`/api/v1/memberships/schemes/applicable?${query.toString()}`);
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            setApplicableSchemes(json.data);
            if (
              preselectedSchemeId &&
              json.data.some((s: ApplicableScheme) => s.id === preselectedSchemeId)
            ) {
              setSelectedSchemeId(preselectedSchemeId);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load applicable schemes:', err);
      }
    };

    fetchSchemes();
  }, [selectedPlanId, memberId, planMode, preselectedSchemeId]);

  const activePlan = existingPlans.find((p) => p.id === selectedPlanId);
  const selectedMember = members.find((m) => m.id === memberId);
  const selectedScheme = applicableSchemes.find((s) => s.id === selectedSchemeId);

  const basePrice =
    planMode === 'existing'
      ? activePlan
        ? Number(activePlan.price)
        : 0
      : Number(customPlan.price) || 0;

  const durationVal =
    planMode === 'existing' ? activePlan?.durationValue || 1 : customPlan.durationValue || 1;
  const durationUnit =
    planMode === 'existing'
      ? activePlan?.durationUnit || 'months'
      : customPlan.durationUnit || 'months';

  let schemeDiscountAmount = 0;
  if (selectedScheme) {
    if (selectedScheme.discountType === 'fixed_amount') {
      schemeDiscountAmount = Math.min(basePrice, Number(selectedScheme.discountValue));
    } else if (selectedScheme.discountType === 'percentage') {
      schemeDiscountAmount = Math.round(
        (basePrice * Number(selectedScheme.discountValue)) / 100
      );
    } else if (selectedScheme.discountType === 'special_price') {
      schemeDiscountAmount = Math.max(0, basePrice - Number(selectedScheme.discountValue));
    }
  }

  const totalDiscount = schemeDiscountAmount + (Number(manualDiscountAmount) || 0);
  const finalAmount = Math.max(0, basePrice - totalDiscount);
  const pendingAmount = Math.max(0, finalAmount - initialPaymentAmount);

  const calculateEndDate = () => {
    if (!startDate) return '';
    const date = new Date(startDate);
    if (isNaN(date.getTime())) return '';
    if (durationUnit === 'days') date.setDate(date.getDate() + durationVal);
    else if (durationUnit === 'months') date.setMonth(date.getMonth() + durationVal);
    else if (durationUnit === 'years') date.setFullYear(date.getFullYear() + durationVal);
    return date.toISOString().slice(0, 10);
  };

  const calculatedEndDate = calculateEndDate();

  useEffect(() => {
    setInitialPaymentAmount(finalAmount);
  }, [finalAmount]);

  const filteredMembers = members.filter((m) => {
    if (!memberSearchTerm.trim()) return true;
    const term = memberSearchTerm.toLowerCase();
    return (
      m.fullName.toLowerCase().includes(term) ||
      m.memberCode.toLowerCase().includes(term) ||
      m.phone.includes(term)
    );
  });

  const handleReset = () => {
    setMemberSearchTerm('');
    setSelectedSchemeId('');
    setManualDiscountAmount(0);
    setPaymentReference('');
    setNotes('');
    setErrors({});
    setServerError(null);
    setStartDate(todayStr);
    if (existingPlans.length > 0) {
      setPlanMode('existing');
      setSelectedPlanId(existingPlans[0].id);
    }
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!memberId) newErrors.memberId = 'Please select a member';
    if (planMode === 'existing') {
      if (!selectedPlanId) newErrors.selectedPlanId = 'Please select a membership plan';
    } else {
      if (!customPlan.name.trim()) newErrors.customPlanName = 'Plan name is required';
      if (!customPlan.durationValue || customPlan.durationValue <= 0)
        newErrors.customPlanDuration = 'Duration must be positive';
      if (customPlan.price < 0) newErrors.customPlanPrice = 'Price cannot be negative';
    }
    if (!startDate) newErrors.startDate = 'Start date is required';
    if (initialPaymentAmount < 0)
      newErrors.initialPaymentAmount = 'Amount cannot be negative';
    if (initialPaymentAmount > finalAmount)
      newErrors.initialPaymentAmount = 'Amount cannot exceed final payable amount';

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
        planSelectionMode: planMode,
        planId: planMode === 'existing' ? selectedPlanId : undefined,
        newPlan:
          planMode === 'custom'
            ? {
                name: customPlan.name.trim(),
                description: customPlan.description.trim() || undefined,
                durationValue: Number(customPlan.durationValue),
                durationUnit: customPlan.durationUnit,
                price: Number(customPlan.price),
                saveAsTemplate: customPlan.saveAsTemplate,
              }
            : undefined,
        assignToMember: true,
        memberId,
        schemeId: selectedSchemeId || undefined,
        startDate,
        endDate: calculatedEndDate || undefined,
        discountAmount: totalDiscount,
        manualDiscountAmount: Number(manualDiscountAmount) || 0,
        finalAmount,
        initialPaymentAmount: Number(initialPaymentAmount || 0),
        initialPaymentMethod,
        paymentReference: paymentReference.trim() || undefined,
        notes: notes.trim() || undefined,
        renewalPolicy: activeMembership ? renewalPolicy : undefined,
      };

      const res = await fetch('/api/v1/memberships/master-create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to assign membership');
      }

      navigate(`/members/${memberId}?tab=membership`);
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
        <span className="text-xs text-slate-500 font-medium">Loading enrollment form...</span>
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
              Total ₹{finalAmount.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#3867b7] px-4 text-[12.5px] font-semibold text-white shadow-sm transition-all hover:bg-[#2f58a3] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Processing...' : 'Assign Membership'}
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

        {/* Card 1: Member & Plan */}
        <div className="overflow-hidden rounded-xl border border-[#d7e4f6] bg-white shadow-sm">
          <div className="bg-white px-6 pb-2.5 pt-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="border-l-4 border-[#3867b7] pl-3 text-[18px] font-bold tracking-tight text-slate-950">
              Member &amp; Plan Selection
            </h3>

            <div className="inline-flex rounded-lg border border-[#bcd0ef] bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setPlanMode('existing')}
                className={`px-3 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  planMode === 'existing'
                    ? 'bg-[#3867b7] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Existing Plan
              </button>
              <button
                type="button"
                onClick={() => setPlanMode('custom')}
                className={`px-3 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  planMode === 'custom'
                    ? 'bg-[#3867b7] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Custom Plan
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-x-5 gap-y-4 px-6 pb-6 pt-2 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Search Member
              </label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={memberSearchTerm}
                  onChange={(e) => setMemberSearchTerm(e.target.value)}
                  placeholder="Name, code, phone..."
                  className={`${inputClass} pl-9`}
                />
              </div>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Member <span className="text-rose-500">*</span>
              </label>
              <select
                value={memberId}
                onChange={(e) => {
                  setMemberId(e.target.value);
                  if (errors.memberId) setErrors({ ...errors, memberId: '' });
                }}
                className={`${inputClass} cursor-pointer`}
              >
                <option value="">-- Select Member ({filteredMembers.length}) --</option>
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
                Start Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={inputClass}
              />
            </div>

            {planMode === 'existing' ? (
              <>
                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                    Select Membership Plan <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={selectedPlanId}
                    onChange={(e) => {
                      setSelectedPlanId(e.target.value);
                      if (errors.selectedPlanId) setErrors({ ...errors, selectedPlanId: '' });
                    }}
                    className={`${inputClass} cursor-pointer`}
                  >
                    <option value="">-- Select Plan --</option>
                    {existingPlans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.durationValue} {p.durationUnit}) · ₹
                        {Number(p.price).toLocaleString('en-IN')}
                      </option>
                    ))}
                  </select>
                  {errors.selectedPlanId && (
                    <p className="mt-1 text-[11px] font-semibold text-rose-600">
                      {errors.selectedPlanId}
                    </p>
                  )}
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

                <div>
                  <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                    Offer / Scheme
                  </label>
                  <select
                    value={selectedSchemeId}
                    onChange={(e) => setSelectedSchemeId(e.target.value)}
                    className={`${inputClass} cursor-pointer`}
                  >
                    <option value="">No Scheme</option>
                    {applicableSchemes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <>
                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                    Custom Plan Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={customPlan.name}
                    onChange={(e) => setCustomPlan({ ...customPlan, name: e.target.value })}
                    placeholder="e.g. Summer Transformation 90D"
                    className={inputClass}
                  />
                  {errors.customPlanName && (
                    <p className="mt-1 text-[11px] font-semibold text-rose-600">
                      {errors.customPlanName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                    Duration
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      value={customPlan.durationValue}
                      onChange={(e) =>
                        setCustomPlan({ ...customPlan, durationValue: Number(e.target.value) })
                      }
                      className={`${inputClass} w-24`}
                    />
                    <select
                      value={customPlan.durationUnit}
                      onChange={(e) =>
                        setCustomPlan({ ...customPlan, durationUnit: e.target.value as any })
                      }
                      className={`${inputClass} cursor-pointer`}
                    >
                      <option value="days">Days</option>
                      <option value="months">Months</option>
                      <option value="years">Years</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                    Plan Price (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={customPlan.price}
                    onChange={(e) =>
                      setCustomPlan({ ...customPlan, price: Number(e.target.value) })
                    }
                    className={inputClass}
                  />
                </div>
              </>
            )}

            {activeMembership && (
              <div className="sm:col-span-2 lg:col-span-4 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-amber-900">
                  Active plan found: <strong>{activeMembership.planName}</strong> (ends{' '}
                  {new Date(activeMembership.endDate).toLocaleDateString('en-GB')})
                </span>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="renewalPolicy"
                      checked={renewalPolicy === 'after_expiry'}
                      onChange={() => setRenewalPolicy('after_expiry')}
                    />
                    <span>Start after expiry</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="renewalPolicy"
                      checked={renewalPolicy === 'immediately'}
                      onChange={() => {
                        setRenewalPolicy('immediately');
                        setStartDate(todayStr);
                      }}
                    />
                    <span>Start today</span>
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Pricing & Payment */}
        <div className="overflow-hidden rounded-xl border border-[#d7e4f6] bg-white shadow-sm">
          <div className="bg-white px-6 pb-2.5 pt-4">
            <h3 className="border-l-4 border-[#3867b7] pl-3 text-[18px] font-bold tracking-tight text-slate-950">
              Pricing &amp; Payment
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-x-5 gap-y-4 px-6 pb-6 pt-2 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Manual Discount (₹)
              </label>
              <input
                type="number"
                min={0}
                max={basePrice}
                value={manualDiscountAmount}
                onChange={(e) => setManualDiscountAmount(Number(e.target.value))}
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
                max={finalAmount}
                value={initialPaymentAmount}
                onChange={(e) => setInitialPaymentAmount(Number(e.target.value))}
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
                value={initialPaymentMethod}
                onChange={(e) => setInitialPaymentMethod(e.target.value as any)}
                className={`${inputClass} cursor-pointer`}
              >
                <option value="upi">UPI (GPay / PhonePe)</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Reference / Txn # (Optional)
              </label>
              <input
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="e.g. UPI-4982390"
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-[12px] font-semibold text-slate-700 mb-1.5">
                Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional enrollment or billing notes..."
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-[#d7e4f6] border-t border-[#d7e4f6] bg-slate-50/70 px-6 py-3">
            <div className="pr-4">
              <span className="block text-[11px] font-semibold text-slate-500">Base Price</span>
              <span className="text-[13px] font-bold text-slate-900">
                ₹{basePrice.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="px-4">
              <span className="block text-[11px] font-semibold text-slate-500">Total Discount</span>
              <span className="text-[13px] font-bold text-rose-600">
                -₹{totalDiscount.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="px-4">
              <span className="block text-[11px] font-semibold text-slate-500">Final Payable</span>
              <span className="text-[13px] font-bold text-[#3867b7]">
                ₹{finalAmount.toLocaleString('en-IN')}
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
