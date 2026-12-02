import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import {
  User,
  Dumbbell,
  CreditCard,
  Save,
  AlertCircle,
  Search,
  ArrowRight,
  ShieldCheck,
  Tag,
  Calendar,
  Sparkles,
  CheckCircle2,
  Receipt,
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
  city?: string | null;
}

interface ApplicableScheme {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  discountType: 'fixed_amount' | 'percentage' | 'special_price';
  discountValue: number;
  calculatedDiscount: number;
  finalPrice: number;
  originalPrice: number;
  startDate: string;
  endDate: string;
  memberEligibility: string;
}

interface ActiveMembershipInfo {
  id: string;
  planName: string;
  membershipCode: string;
  startDate: string;
  endDate: string;
  status: string;
}

const COMMON_PERKS = [
  'Full Gym Floor Access',
  'Locker & Shower Facility',
  'Cardio & Free Weights Zone',
  'Sauna & Steam Bath',
  'Free Body Composition Analysis',
  'Personal Trainer Consultation',
  'Group Yoga & HIIT Sessions',
  '2 Free Monthly Guest Passes',
];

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

  // Mode: 'existing' plan vs 'custom' plan on the fly
  const [planMode, setPlanMode] = useState<'existing' | 'custom'>('existing');

  // Step 1: Member Selection & Active Subscription
  const [memberId, setMemberId] = useState(preselectedMemberId);
  const [activeMembership, setActiveMembership] = useState<ActiveMembershipInfo | null>(null);

  // Step 2: Plan Selection
  const [selectedPlanId, setSelectedPlanId] = useState(preselectedPlanId);
  const [customPlan, setCustomPlan] = useState({
    name: '',
    durationValue: 1,
    durationUnit: 'months' as 'days' | 'months' | 'years',
    price: 1500,
    description: 'Full Gym Floor Access, Locker & Shower Facility',
    saveAsTemplate: true,
  });
  const [selectedPerks, setSelectedPerks] = useState<string[]>([
    'Full Gym Floor Access',
    'Locker & Shower Facility',
  ]);

  // Step 3: Scheme & Discounts
  const [applicableSchemes, setApplicableSchemes] = useState<ApplicableScheme[]>([]);
  const [selectedSchemeId, setSelectedSchemeId] = useState<string>(preselectedSchemeId);
  const [loadingSchemes, setLoadingSchemes] = useState(false);
  const [manualDiscountAmount, setManualDiscountAmount] = useState<number>(0);

  // Step 4: Validity & Renewal Policy
  const todayStr = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(todayStr);
  const [renewalPolicy, setRenewalPolicy] = useState<'immediately' | 'after_expiry'>('after_expiry');

  // Step 5: Payment Details
  const [initialPaymentAmount, setInitialPaymentAmount] = useState<number>(1500);
  const [initialPaymentMethod, setInitialPaymentMethod] = useState<
    'cash' | 'upi' | 'card' | 'bank_transfer'
  >('upi');
  const [paymentReference, setPaymentReference] = useState('');
  const [notes, setNotes] = useState('');

  // State & Submissions
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  // 1. Initial Load: Plans & Members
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

        // Preselection resolution
        if (preselectedPlanId && loadedPlans.some((p) => p.id === preselectedPlanId)) {
          setSelectedPlanId(preselectedPlanId);
        } else if (loadedPlans.length > 0 && !selectedPlanId) {
          setSelectedPlanId(loadedPlans[0].id);
        }

        if (preselectedMemberId && loadedMembers.some((m) => m.id === preselectedMemberId)) {
          setMemberId(preselectedMemberId);
        }
      } catch (err: any) {
        console.error('Error loading initial enrollment data:', err);
      } finally {
        setIsLoading(false);
      }
    };

    initData();
  }, [preselectedPlanId, preselectedMemberId]);

  // 2. Fetch Active Membership for Selected Member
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
            const mem = json.data;
            const memberships = mem.memberships || [];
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
                startDate: active.startDate,
                endDate: active.endDate,
                status: active.status,
              });

              // If active membership exists, default start date after expiry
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

  // 3. Fetch Applicable Schemes when Plan or Member changes
  useEffect(() => {
    if (planMode === 'custom' || !selectedPlanId) {
      setApplicableSchemes([]);
      setSelectedSchemeId('');
      return;
    }

    const fetchSchemes = async () => {
      setLoadingSchemes(true);
      try {
        const query = new URLSearchParams({ planId: selectedPlanId });
        if (memberId) query.append('memberId', memberId);

        const res = await fetch(`/api/v1/memberships/schemes/applicable?${query.toString()}`);
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            setApplicableSchemes(json.data);

            // If we have a preselected scheme that is in the list, keep it
            if (preselectedSchemeId && json.data.some((s: ApplicableScheme) => s.id === preselectedSchemeId)) {
              setSelectedSchemeId(preselectedSchemeId);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load applicable schemes:', err);
      } finally {
        setLoadingSchemes(false);
      }
    };

    fetchSchemes();
  }, [selectedPlanId, memberId, planMode, preselectedSchemeId]);

  // Selected Entities
  const activePlan = existingPlans.find((p) => p.id === selectedPlanId);
  const selectedMember = members.find((m) => m.id === memberId);
  const selectedScheme = applicableSchemes.find((s) => s.id === selectedSchemeId);

  // Pricing & Durations
  const basePrice =
    planMode === 'existing'
      ? activePlan
        ? Number(activePlan.price)
        : 0
      : Number(customPlan.price) || 0;

  const planName =
    planMode === 'existing'
      ? activePlan?.name || 'Select Plan'
      : customPlan.name.trim() || 'Custom Plan';

  const durationVal =
    planMode === 'existing' ? activePlan?.durationValue || 1 : customPlan.durationValue || 1;
  const durationUnit =
    planMode === 'existing' ? activePlan?.durationUnit || 'months' : customPlan.durationUnit || 'months';

  // Calculate Scheme Discount
  let schemeDiscountAmount = 0;
  if (selectedScheme) {
    if (selectedScheme.discountType === 'fixed_amount') {
      schemeDiscountAmount = Math.min(basePrice, Number(selectedScheme.discountValue));
    } else if (selectedScheme.discountType === 'percentage') {
      schemeDiscountAmount = Math.round((basePrice * Number(selectedScheme.discountValue)) / 100);
    } else if (selectedScheme.discountType === 'special_price') {
      schemeDiscountAmount = Math.max(0, basePrice - Number(selectedScheme.discountValue));
    }
  }

  // Net Calculations
  const totalDiscount = schemeDiscountAmount + (Number(manualDiscountAmount) || 0);
  const finalAmount = Math.max(0, basePrice - totalDiscount);
  const pendingAmount = Math.max(0, finalAmount - initialPaymentAmount);

  // Calculate End Date
  const calculateEndDate = () => {
    if (!startDate) return '';
    const date = new Date(startDate);
    if (isNaN(date.getTime())) return '';

    if (durationUnit === 'days') {
      date.setDate(date.getDate() + durationVal);
    } else if (durationUnit === 'months') {
      date.setMonth(date.getMonth() + durationVal);
    } else if (durationUnit === 'years') {
      date.setFullYear(date.getFullYear() + durationVal);
    }
    return date.toISOString().slice(0, 10);
  };

  const calculatedEndDate = calculateEndDate();

  // Keep payment amount synced when finalAmount changes unless user manually changed it
  useEffect(() => {
    setInitialPaymentAmount(finalAmount);
  }, [finalAmount]);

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

  const togglePerk = (perk: string) => {
    const next = selectedPerks.includes(perk)
      ? selectedPerks.filter((p) => p !== perk)
      : [...selectedPerks, perk];
    setSelectedPerks(next);
    setCustomPlan((prev) => ({ ...prev, description: next.join(', ') }));
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!memberId) {
      newErrors.memberId = 'Please select a gym member to enroll';
    }

    if (planMode === 'existing') {
      if (!selectedPlanId) newErrors.selectedPlanId = 'Please select a membership plan';
    } else {
      if (!customPlan.name.trim()) newErrors.customPlanName = 'Plan name is required';
      if (!customPlan.durationValue || customPlan.durationValue <= 0) {
        newErrors.customPlanDuration = 'Duration must be positive';
      }
      if (customPlan.price < 0) newErrors.customPlanPrice = 'Price cannot be negative';
    }

    if (!startDate) newErrors.startDate = 'Membership start date is required';

    if (initialPaymentAmount < 0) {
      newErrors.initialPaymentAmount = 'Amount received cannot be negative';
    }
    if (initialPaymentAmount > finalAmount) {
      newErrors.initialPaymentAmount = 'Amount received cannot exceed the final agreed price';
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
        throw new Error(json.message || 'Failed to complete membership enrollment');
      }

      // Navigate to Member Details page with tab=membership
      navigate(`/members/${memberId}?tab=membership`);
    } catch (err: any) {
      setServerError(err.message || 'An error occurred during master membership processing');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-[#346CB0] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-[#84909D] font-medium">
          Loading Master Enrollment Engine...
        </span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Header with Breadcrumbs */}
      <div>
        <Breadcrumbs
          items={[
            { label: 'Dashboard', to: '/dashboard' },
            { label: 'Memberships', to: '/memberships' },
            { label: 'Enroll Member' },
          ]}
        />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-2">
          <div>
            <div className="flex items-center space-x-2.5">
              <div className="p-2 bg-[#EBF3FB] text-[#346CB0] rounded-xl">
                <Sparkles className="w-5 h-5" />
              </div>
              <h1 className="text-2xl font-bold text-[#303943] tracking-tight">
                Master Member Enrollment
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#84909D] mt-1 ml-9">
              Assign membership packages, apply promotional schemes, and record initial payments seamlessly
            </p>
          </div>

          <div className="flex items-center space-x-3 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => navigate('/memberships')}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#303943] transition-all shadow-glass-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-[#346CB0] hover:bg-[#2b5992] text-white text-xs font-bold transition-all shadow-glass hover:shadow-glass-lg disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSubmitting ? 'Processing Enrollment...' : 'Confirm & Complete Enrollment'}</span>
            </button>
          </div>
        </div>
      </div>

      {serverError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center space-x-2.5 shadow-2xs">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
          <span>{serverError}</span>
        </div>
      )}

      {/* Main Grid: Form Steps (8 cols) + Sticky Live Summary (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form Steps Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* STEP 1: SELECT MEMBER */}
          <div className="bg-white/90 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-white/80 shadow-glass p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-blue-50 text-[#346CB0] rounded-xl">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#303943]">Step 1: Select Member</h3>
                  <p className="text-[11px] text-[#84909D]">
                    Choose the member for enrollment and check active membership status
                  </p>
                </div>
              </div>
              {selectedMember && (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                  Member Selected
                </span>
              )}
            </div>

            {/* Member Search & Selection */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search member by full name, code, or phone number..."
                  value={memberSearchTerm}
                  onChange={(e) => setMemberSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
                />
              </div>

              {/* Members dropdown / pills */}
              <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-2xl p-2 bg-slate-50/50 space-y-1">
                {filteredMembers.length === 0 ? (
                  <p className="text-center py-4 text-xs text-slate-400">No members match your search.</p>
                ) : (
                  filteredMembers.map((m) => {
                    const isSelected = m.id === memberId;
                    return (
                      <div
                        key={m.id}
                        onClick={() => {
                          setMemberId(m.id);
                          if (errors.memberId) setErrors((prev) => ({ ...prev, memberId: '' }));
                        }}
                        className={`p-2.5 rounded-xl flex items-center justify-between cursor-pointer transition-all text-xs ${
                          isSelected
                            ? 'bg-[#EBF3FB] border border-[#346CB0]/30 text-[#303943] shadow-xs'
                            : 'hover:bg-white text-[#303943] border border-transparent'
                        }`}
                      >
                        <div className="flex items-center space-x-3">
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                              isSelected ? 'bg-[#346CB0] text-white' : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {m.fullName.charAt(0)}
                          </div>
                          <div>
                            <p className="font-bold leading-tight">{m.fullName}</p>
                            <p className="text-[10px] text-[#84909D] font-mono">
                              {m.memberCode} &bull; {m.phone}
                            </p>
                          </div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-[#346CB0]" />}
                      </div>
                    );
                  })
                )}
              </div>

              {errors.memberId && (
                <p className="text-rose-500 text-xs font-semibold">{errors.memberId}</p>
              )}

              {/* Active Subscription Warning & Renewal Assist */}
              {activeMembership && (
                <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-200/90 text-amber-900 text-xs space-y-2">
                  <div className="flex items-start space-x-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">
                        Active Membership Detected: {activeMembership.planName}
                      </p>
                      <p className="text-[11px] text-amber-800 mt-0.5">
                        Code: <strong>{activeMembership.membershipCode}</strong> &bull; Valid until{' '}
                        <strong>
                          {new Date(activeMembership.endDate).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </strong>
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-amber-200/60 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-amber-800">Renewal Policy:</span>
                    <div className="flex items-center space-x-3">
                      <label className="flex items-center space-x-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="renewalPolicy"
                          value="after_expiry"
                          checked={renewalPolicy === 'after_expiry'}
                          onChange={() => {
                            setRenewalPolicy('after_expiry');
                            const nextDay = new Date(activeMembership.endDate);
                            nextDay.setDate(nextDay.getDate() + 1);
                            setStartDate(nextDay.toISOString().slice(0, 10));
                          }}
                          className="text-[#346CB0]"
                        />
                        <span className="font-bold">Start After Expiry (Recommended)</span>
                      </label>
                      <label className="flex items-center space-x-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="renewalPolicy"
                          value="immediately"
                          checked={renewalPolicy === 'immediately'}
                          onChange={() => {
                            setRenewalPolicy('immediately');
                            setStartDate(todayStr);
                          }}
                          className="text-[#346CB0]"
                        />
                        <span>Start Immediately</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* STEP 2: SELECT MEMBERSHIP PLAN */}
          <div className="bg-white/90 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-white/80 shadow-glass p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-blue-50 text-[#346CB0] rounded-xl">
                  <Dumbbell className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#303943]">Step 2: Select Membership Plan</h3>
                  <p className="text-[11px] text-[#84909D]">
                    Choose from standard active plans or create a custom one-time plan
                  </p>
                </div>
              </div>

              {/* Mode Toggle */}
              <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setPlanMode('existing')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    planMode === 'existing'
                      ? 'bg-white text-[#303943] shadow-xs'
                      : 'text-[#84909D] hover:text-[#303943]'
                  }`}
                >
                  Standard Plans ({existingPlans.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPlanMode('custom')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    planMode === 'custom'
                      ? 'bg-white text-[#303943] shadow-xs'
                      : 'text-[#84909D] hover:text-[#303943]'
                  }`}
                >
                  + Custom Plan
                </button>
              </div>
            </div>

            {planMode === 'existing' ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {existingPlans.map((p) => {
                    const isSelected = p.id === selectedPlanId;
                    return (
                      <div
                        key={p.id}
                        onClick={() => {
                          setSelectedPlanId(p.id);
                          if (errors.selectedPlanId)
                            setErrors((prev) => ({ ...prev, selectedPlanId: '' }));
                        }}
                        className={`p-4 rounded-2xl border cursor-pointer transition-all duration-150 flex flex-col justify-between ${
                          isSelected
                            ? 'bg-[#EBF3FB] border-[#346CB0] ring-2 ring-[#346CB0]/20 shadow-glass-sm'
                            : 'bg-white hover:bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-bold text-[#303943]">{p.name}</span>
                            {isSelected && <CheckCircle2 className="w-4 h-4 text-[#346CB0]" />}
                          </div>
                          <p className="text-[11px] text-[#84909D]">
                            Duration: {p.durationValue} {p.durationUnit}
                          </p>
                        </div>

                        <div className="mt-3 pt-3 border-t border-slate-100 flex items-baseline justify-between">
                          <span className="text-base font-black text-[#346CB0]">
                            ₹{Number(p.price).toLocaleString()}
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium">Standard</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {errors.selectedPlanId && (
                  <p className="text-rose-500 text-xs font-semibold">{errors.selectedPlanId}</p>
                )}
              </div>
            ) : (
              /* Custom Plan Form */
              <div className="p-4 bg-slate-50/70 border border-slate-200/80 rounded-2xl space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                      Custom Plan Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. VIP 45-Day Summer Blitz"
                      value={customPlan.name}
                      onChange={(e) => setCustomPlan({ ...customPlan, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#303943] focus:outline-none focus:border-[#346CB0]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                      Base Selling Price (₹) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={customPlan.price}
                      onChange={(e) =>
                        setCustomPlan({ ...customPlan, price: Number(e.target.value) })
                      }
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-[#303943] focus:outline-none focus:border-[#346CB0]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                      Duration Value <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={customPlan.durationValue}
                      onChange={(e) =>
                        setCustomPlan({ ...customPlan, durationValue: Number(e.target.value) })
                      }
                      className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#303943] focus:outline-none focus:border-[#346CB0]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                      Duration Unit
                    </label>
                    <select
                      value={customPlan.durationUnit}
                      onChange={(e: any) =>
                        setCustomPlan({ ...customPlan, durationUnit: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#303943] focus:outline-none focus:border-[#346CB0]"
                    >
                      <option value="days">Days</option>
                      <option value="months">Months</option>
                      <option value="years">Years</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1.5">
                    Included Amenities & Perks
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {COMMON_PERKS.map((perk) => {
                      const active = selectedPerks.includes(perk);
                      return (
                        <button
                          key={perk}
                          type="button"
                          onClick={() => togglePerk(perk)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                            active
                              ? 'bg-[#346CB0] text-white shadow-2xs'
                              : 'bg-white border border-slate-200 text-[#84909D] hover:text-[#303943]'
                          }`}
                        >
                          {perk}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2">
                  <label className="flex items-center space-x-2 text-xs font-bold text-[#303943] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={customPlan.saveAsTemplate}
                      onChange={(e) =>
                        setCustomPlan({ ...customPlan, saveAsTemplate: e.target.checked })
                      }
                      className="rounded border-slate-300 text-[#346CB0] focus:ring-0"
                    />
                    <span>Save this plan as a reusable gym plan template for future enrollments</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* STEP 3: APPLY PROMOTIONAL SCHEME & DISCOUNTS */}
          <div className="bg-white/90 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-white/80 shadow-glass p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-blue-50 text-[#346CB0] rounded-xl">
                  <Tag className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#303943]">Step 3: Promotional Schemes & Discounts</h3>
                  <p className="text-[11px] text-[#84909D]">
                    Apply active promotional schemes or manager approved discounts
                  </p>
                </div>
              </div>

              {selectedScheme && (
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-[#346CB0] text-[10px] font-bold">
                  {selectedScheme.code} Applied
                </span>
              )}
            </div>

            {/* Applicable Schemes Cards */}
            <div className="space-y-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943]">
                Available Promotional Schemes for this Plan ({applicableSchemes.length})
              </label>

              {loadingSchemes ? (
                <div className="py-4 text-center text-xs text-[#84909D]">
                  Loading eligible schemes...
                </div>
              ) : applicableSchemes.length === 0 ? (
                <div className="p-3 bg-slate-50 border border-dashed border-slate-200 rounded-xl text-xs text-slate-500 text-center">
                  No active promotional schemes currently apply to this plan. Standard price applies.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Option: No scheme / regular price */}
                  <div
                    onClick={() => setSelectedSchemeId('')}
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between text-xs ${
                      !selectedSchemeId
                        ? 'bg-slate-100 border-slate-400 font-bold text-[#303943]'
                        : 'bg-white hover:bg-slate-50 border-slate-200 text-[#84909D]'
                    }`}
                  >
                    <span>No Promotional Scheme (Regular Price)</span>
                    {!selectedSchemeId && <CheckCircle2 className="w-4 h-4 text-[#303943]" />}
                  </div>

                  {applicableSchemes.map((scheme) => {
                    const isSelected = scheme.id === selectedSchemeId;
                    return (
                      <div
                        key={scheme.id}
                        onClick={() => setSelectedSchemeId(scheme.id)}
                        className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                          isSelected
                            ? 'bg-blue-50/80 border-[#346CB0] ring-1 ring-[#346CB0]/30 shadow-2xs'
                            : 'bg-white hover:bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-xs text-[#303943]">{scheme.name}</span>
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white text-[#346CB0] border border-blue-200">
                              {scheme.code}
                            </span>
                          </div>
                          {scheme.description && (
                            <p className="text-[10px] text-[#84909D] line-clamp-1 mt-0.5">
                              {scheme.description}
                            </p>
                          )}
                        </div>

                        <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                          <span className="font-bold text-emerald-600">
                            -₹{scheme.calculatedDiscount.toLocaleString()} OFF
                          </span>
                          <span className="font-bold text-[#303943]">
                            Net: ₹{scheme.finalPrice.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Manual Discount Override */}
            <div className="pt-2 border-t border-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                    Manual Discount / Manager Concession (₹)
                  </label>
                  <p className="text-[11px] text-[#84909D]">
                    Additional discretionary discount approved by gym manager
                  </p>
                </div>
                <div>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={manualDiscountAmount || ''}
                    onChange={(e) => setManualDiscountAmount(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* STEP 4: MEMBERSHIP VALIDITY & DURATION */}
          <div className="bg-white/90 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-white/80 shadow-glass p-5 sm:p-6 space-y-4">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-100">
              <div className="p-2 bg-blue-50 text-[#346CB0] rounded-xl">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#303943]">Step 4: Membership Validity</h3>
                <p className="text-[11px] text-[#84909D]">
                  Set start date and verify calculated validity period
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                  Membership Start Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                  Calculated End Date (Expiry)
                </label>
                <input
                  type="date"
                  disabled
                  value={calculatedEndDate}
                  className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 cursor-not-allowed"
                />
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl text-xs text-[#84909D] flex items-center justify-between">
              <span>Duration Package:</span>
              <strong className="text-[#303943]">
                {durationVal} {durationUnit} ({startDate} to {calculatedEndDate})
              </strong>
            </div>
          </div>

          {/* STEP 5: INITIAL PAYMENT & BILLING */}
          <div className="bg-white/90 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-white/80 shadow-glass p-5 sm:p-6 space-y-4">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-100">
              <div className="p-2 bg-blue-50 text-[#346CB0] rounded-xl">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#303943]">Step 5: Initial Payment & Billing</h3>
                <p className="text-[11px] text-[#84909D]">
                  Record initial payment received or leave remaining as outstanding dues
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                  Amount Received Now (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  max={finalAmount}
                  value={initialPaymentAmount}
                  onChange={(e) => setInitialPaymentAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
                />
                <div className="flex items-center space-x-2 mt-1.5">
                  <button
                    type="button"
                    onClick={() => setInitialPaymentAmount(finalAmount)}
                    className="text-[10px] font-bold text-[#346CB0] hover:underline"
                  >
                    Full Payment (₹{finalAmount.toLocaleString()})
                  </button>
                  <span className="text-slate-300">&bull;</span>
                  <button
                    type="button"
                    onClick={() => setInitialPaymentAmount(0)}
                    className="text-[10px] font-bold text-slate-500 hover:underline"
                  >
                    Zero Initial (Pay Later)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                  Payment Method
                </label>
                <select
                  disabled={initialPaymentAmount <= 0}
                  value={initialPaymentMethod}
                  onChange={(e: any) => setInitialPaymentMethod(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0] disabled:opacity-50"
                >
                  <option value="upi">UPI / QR Code</option>
                  <option value="cash">Cash Counter</option>
                  <option value="card">Debit / Credit Card</option>
                  <option value="bank_transfer">Net Banking / Transfer</option>
                </select>
              </div>
            </div>

            {initialPaymentAmount > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                    Transaction Reference (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UPI Ref / Cheque No / Card Auth"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                    Notes / Remarks (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Staff notes for this enrollment"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Sticky Column: STEP 6 ENROLLMENT SUMMARY & CONFIRMATION */}
        <div className="lg:col-span-4 sticky top-6 space-y-4">
          <div className="bg-white/95 backdrop-blur-xl rounded-3xl border border-white/80 shadow-glass-lg p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Receipt className="w-5 h-5 text-[#346CB0]" />
                <h3 className="text-sm font-bold text-[#303943]">Step 6: Enrollment Summary</h3>
              </div>
              <span className="px-2 py-0.5 rounded bg-blue-50 text-[#346CB0] font-mono text-[10px] font-bold">
                Invoice Preview
              </span>
            </div>

            {/* Member Card Snapshot */}
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full bg-[#EBF3FB] text-[#346CB0] font-bold text-sm flex items-center justify-center shrink-0">
                {selectedMember ? selectedMember.fullName.charAt(0) : '?'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#303943] truncate">
                  {selectedMember ? selectedMember.fullName : 'No member selected'}
                </p>
                <p className="text-[10px] text-[#84909D] font-mono truncate">
                  {selectedMember ? `${selectedMember.memberCode} • ${selectedMember.phone}` : 'Select a member in Step 1'}
                </p>
              </div>
            </div>

            {/* Plan & Validity Breakdown */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-[#84909D]">
                <span>Selected Plan:</span>
                <span className="font-bold text-[#303943]">{planName}</span>
              </div>
              <div className="flex items-center justify-between text-[#84909D]">
                <span>Validity Duration:</span>
                <span className="font-semibold text-[#303943]">
                  {durationVal} {durationUnit}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#84909D]">
                <span>Start Date:</span>
                <span className="font-semibold text-[#303943]">{startDate}</span>
              </div>
              <div className="flex items-center justify-between text-[#84909D]">
                <span>End Date:</span>
                <span className="font-semibold text-[#303943]">{calculatedEndDate || 'N/A'}</span>
              </div>
            </div>

            {/* Price Calculation Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-50 to-blue-50/40 border border-slate-200/80 space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-[#84909D]">
                <span>Original Plan Price:</span>
                <span className="font-mono font-semibold text-[#303943]">
                  ₹{basePrice.toLocaleString()}
                </span>
              </div>

              {selectedScheme && (
                <div className="flex items-center justify-between text-emerald-600">
                  <span className="flex items-center space-x-1">
                    <Tag className="w-3 h-3" />
                    <span>Scheme ({selectedScheme.code}):</span>
                  </span>
                  <span className="font-mono font-bold">
                    -₹{schemeDiscountAmount.toLocaleString()}
                  </span>
                </div>
              )}

              {manualDiscountAmount > 0 && (
                <div className="flex items-center justify-between text-emerald-600">
                  <span>Manager Discount:</span>
                  <span className="font-mono font-bold">
                    -₹{Number(manualDiscountAmount).toLocaleString()}
                  </span>
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between font-bold text-sm">
                <span className="text-[#303943]">Final Payable:</span>
                <span className="font-mono text-base text-[#346CB0]">
                  ₹{finalAmount.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Payment Summary */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-[#84909D]">
                <span>Amount Paid Now:</span>
                <span className="font-mono font-bold text-emerald-600">
                  ₹{Number(initialPaymentAmount).toLocaleString()}
                </span>
              </div>

              <div className="flex items-center justify-between text-[#84909D]">
                <span>Remaining Due:</span>
                <span
                  className={`font-mono font-bold ${
                    pendingAmount > 0 ? 'text-amber-600' : 'text-slate-500'
                  }`}
                >
                  ₹{pendingAmount.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Snapshot Guarantee Notice */}
            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200/60 text-blue-900 text-[11px] flex items-start space-x-2">
              <ShieldCheck className="w-4 h-4 text-[#346CB0] shrink-0 mt-0.5" />
              <span>
                Historical snapshot will be stored permanently. Future price changes or scheme expirations
                will not affect this membership.
              </span>
            </div>

            {/* Big Action Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#346CB0] hover:bg-[#2b5992] text-white font-bold text-xs sm:text-sm shadow-glass hover:shadow-glass-lg transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Processing Enrollment...</span>
                </>
              ) : (
                <>
                  <span>Confirm & Complete Enrollment</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
};