import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import {
  Plus,
  Dumbbell,
  Search,
  AlertCircle,
  Edit2,
  Clock,
  Percent,
  X,
  Receipt,
  Users,
  Eye,
  Layers,
  Maximize2,
  Sparkles,
} from 'lucide-react';

interface Plan {
  id: string;
  name: string;
  description?: string | null;
  durationValue: number;
  durationUnit: string;
  price: number;
  status: string;
  activeMembersCount?: number;
}

interface Subscription {
  id: string;
  membershipCode: string;
  planNameSnapshot: string;
  planPriceSnapshot: number;
  finalAmount: number;
  discountAmount: number;
  startDate: string;
  endDate: string;
  status: string;
  totalPaid: number;
  pendingAmount: number;
  isExpired: boolean;
  member: {
    id: string;
    memberCode: string;
    fullName: string;
    phone: string;
    city?: string | null;
    status: string;
  };
  plan?: {
    id: string;
    name: string;
    durationValue: number;
    durationUnit: string;
  } | null;
  assignedBy?: {
    id: string;
    fullName: string;
  } | null;
}

interface MemberOption {
  id: string;
  memberCode: string;
  fullName: string;
  phone: string;
}

interface MembershipMetrics {
  totalPlans: number;
  activeSubscriptions: number;
  expiringSoon: number;
  totalRevenue: number;
}

export const MembershipsPage: React.FC = () => {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'plans' | 'subscriptions'>('plans');
  const [metrics, setMetrics] = useState<MembershipMetrics>({
    totalPlans: 0,
    activeSubscriptions: 0,
    expiringSoon: 0,
    totalRevenue: 0,
  });

  const [plans, setPlans] = useState<Plan[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Subscriptions Table Controls
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expired'>('all');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Plans Filter
  const [planSearch, setPlanSearch] = useState('');

  // Modals
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);

  // Form States
  const [planForm, setPlanForm] = useState({
    name: '',
    description: '',
    durationValue: 1,
    durationUnit: 'months' as 'days' | 'months' | 'years',
    price: 1500,
  });

  const [assignForm, setAssignForm] = useState({
    memberId: '',
    planId: '',
    startDate: new Date().toISOString().slice(0, 10),
    discountAmount: 0,
    finalAmount: 0,
    initialPaymentAmount: 0,
    initialPaymentMethod: 'upi' as 'cash' | 'upi' | 'card' | 'bank_transfer',
    paymentReference: '',
    notes: '',
  });

  const [memberSearchTerm, setMemberSearchTerm] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // 1. Fetch Metrics
  const fetchMetrics = async () => {
    try {
      const res = await fetch('/api/v1/memberships/stats');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setMetrics(json.data);
        }
      }
    } catch (e) {
      console.error('Error loading metrics:', e);
    }
  };

  // 2. Fetch Plans
  const fetchPlans = async () => {
    try {
      const res = await fetch('/api/v1/memberships/plans');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setPlans(json.data);
        }
      }
    } catch (e) {
      console.error('Error loading plans:', e);
    }
  };

  // 3. Fetch Subscriptions
  const fetchSubscriptions = async () => {
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '10',
      });
      if (search.trim()) params.append('search', search.trim());
      if (statusFilter !== 'all') params.append('status', statusFilter);

      const res = await fetch(`/api/v1/memberships/subscriptions?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setSubscriptions(json.data);
          if (json.pagination) {
            setTotalCount(json.pagination.total);
          }
        }
      }
    } catch (e) {
      console.error('Error loading subscriptions:', e);
    }
  };

  // 4. Fetch Members for assign dropdown
  const fetchMembers = async () => {
    try {
      const res = await fetch('/api/v1/members?limit=100');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setMembers(
            json.data.map((m: any) => ({
              id: m.id,
              memberCode: m.memberCode,
              fullName: m.fullName,
              phone: m.phone,
            }))
          );
        }
      }
    } catch (e) {
      console.error('Error loading members list:', e);
    }
  };

  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      await Promise.all([fetchMetrics(), fetchPlans(), fetchSubscriptions(), fetchMembers()]);
      setIsLoading(false);
    };
    init();
  }, []);

  useEffect(() => {
    fetchSubscriptions();
  }, [page, search, statusFilter]);

  // Plan Handlers
  const handleOpenCreatePlan = () => {
    setEditingPlan(null);
    setPlanForm({
      name: '',
      description: '',
      durationValue: 1,
      durationUnit: 'months',
      price: 1500,
    });
    setFormError(null);
    setIsPlanModalOpen(true);
  };

  const handleOpenEditPlan = (plan: Plan) => {
    setEditingPlan(plan);
    setPlanForm({
      name: plan.name,
      description: plan.description || '',
      durationValue: plan.durationValue,
      durationUnit: plan.durationUnit as any,
      price: Number(plan.price),
    });
    setFormError(null);
    setIsPlanModalOpen(true);
  };

  const handlePlanFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    try {
      const url = editingPlan
        ? `/api/v1/memberships/plans/${editingPlan.id}`
        : '/api/v1/memberships/plans';
      const method = editingPlan ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(planForm),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to save membership plan');
      }

      setIsPlanModalOpen(false);
      await Promise.all([fetchPlans(), fetchMetrics()]);
    } catch (err: any) {
      setFormError(err.message || 'Error occurred while saving plan');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Assign Plan Handlers
  const handleOpenAssignModal = (preselectedPlanId?: string, preselectedMemberId?: string) => {
    const chosenPlan = plans.find((p) => p.id === preselectedPlanId) || plans[0];
    const initialPrice = chosenPlan ? Number(chosenPlan.price) : 0;

    setAssignForm({
      memberId: preselectedMemberId || members[0]?.id || '',
      planId: chosenPlan ? chosenPlan.id : '',
      startDate: new Date().toISOString().slice(0, 10),
      discountAmount: 0,
      finalAmount: initialPrice,
      initialPaymentAmount: initialPrice,
      initialPaymentMethod: 'upi',
      paymentReference: '',
      notes: '',
    });
    setMemberSearchTerm('');
    setFormError(null);
    setIsAssignModalOpen(true);
  };

  const handleAssignPlanChange = (planId: string) => {
    const selected = plans.find((p) => p.id === planId);
    const price = selected ? Number(selected.price) : 0;
    const finalAmt = Math.max(0, price - assignForm.discountAmount);
    setAssignForm((prev) => ({
      ...prev,
      planId,
      finalAmount: finalAmt,
      initialPaymentAmount: finalAmt,
    }));
  };

  const handleAssignDiscountChange = (discount: number) => {
    const selected = plans.find((p) => p.id === assignForm.planId);
    const price = selected ? Number(selected.price) : 0;
    const finalAmt = Math.max(0, price - discount);
    setAssignForm((prev) => ({
      ...prev,
      discountAmount: discount,
      finalAmount: finalAmt,
      initialPaymentAmount: finalAmt,
    }));
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.memberId || !assignForm.planId) {
      setFormError('Please select both a member and a membership plan');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    try {
      const res = await fetch('/api/v1/memberships/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(assignForm),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to assign membership');
      }

      setIsAssignModalOpen(false);
      await Promise.all([fetchSubscriptions(), fetchMetrics(), fetchPlans()]);
    } catch (err: any) {
      setFormError(err.message || 'Error occurred while assigning membership');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered member options for the search
  const filteredMembers = members.filter((m) => {
    if (!memberSearchTerm.trim()) return true;
    const term = memberSearchTerm.toLowerCase();
    return (
      m.fullName.toLowerCase().includes(term) ||
      m.memberCode.toLowerCase().includes(term) ||
      m.phone.includes(term)
    );
  });

  // Filtered plans
  const filteredPlans = plans.filter((p) => {
    if (!planSearch.trim()) return true;
    const term = planSearch.toLowerCase();
    return p.name.toLowerCase().includes(term) || (p.description && p.description.toLowerCase().includes(term));
  });

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-3">
        <div className="w-7 h-7 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-slate-500 font-medium">Loading memberships...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Memberships' },
        ]}
      />

      {/* 2. Main Glass Card Container matching Members page */}
      <div className="bg-white/90 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-glass overflow-hidden">
        {/* Top Header Section inside the Card */}
        <div className="p-4 sm:p-5 lg:p-6 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white/60">
          <div>
            <h1 className="text-2xl sm:text-[26px] font-bold text-[#303943] tracking-tight">
              Membership Management
            </h1>
            <p className="text-xs sm:text-sm text-[#84909D] mt-1">
              Manage gym plans, pricing tiers, member subscriptions and renewals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => navigate('/memberships/plans/new')}
              className="inline-flex items-center space-x-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-700 text-xs sm:text-sm font-bold shadow-2xs hover:border-slate-300 transition-all cursor-pointer"
            >
              <Dumbbell className="w-4 h-4 text-slate-500" />
              <span>Plan Tier Only</span>
            </button>
            <button
              onClick={() => navigate('/memberships/new')}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all duration-150 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Create &amp; Assign Membership</span>
            </button>
            <button
              type="button"
              onClick={handleOpenCreatePlan}
              title="Quick Add in Modal Popup"
              className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-800 transition-colors shadow-2xs cursor-pointer"
            >
              <Layers className="w-4 h-4 text-slate-600" />
            </button>
          </div>
        </div>

        {/* Content Section inside the Card */}
        <div className="p-4 sm:p-5 lg:p-6 space-y-6">
          {/* 1. Four Compact Statistic Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {/* Card 1: Total Plans */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0 border border-blue-100">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <span className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Total Plans
                </span>
                <span className="text-lg sm:text-xl font-bold text-slate-900">
                  {metrics.totalPlans}
                </span>
              </div>
            </div>

            {/* Card 2: Active Members */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <span className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Active Members
                </span>
                <span className="text-lg sm:text-xl font-bold text-slate-900">
                  {metrics.activeSubscriptions}
                </span>
              </div>
            </div>

            {/* Card 3: Expiring Soon */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <span className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Expiring Soon
                </span>
                <span className="text-lg sm:text-xl font-bold text-slate-900">
                  {metrics.expiringSoon}
                </span>
              </div>
            </div>

            {/* Card 4: Total Collections */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-100">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <span className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Total Collections
                </span>
                <span className="text-lg sm:text-xl font-bold text-slate-900">
                  ₹{metrics.totalRevenue.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          {/* 2. Two-Tab Navigation */}
          <div className="flex items-center space-x-2 border-b border-slate-200/80 pb-3">
            <div className="flex items-center space-x-1.5 bg-slate-100/80 p-1 rounded-xl">
              <button
                onClick={() => setActiveTab('plans')}
                className={`inline-flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'plans'
                    ? 'bg-white text-slate-900 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Dumbbell className="w-3.5 h-3.5 text-slate-500" />
                <span>Membership Plans</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeTab === 'plans' ? 'bg-slate-100 text-slate-800' : 'bg-slate-200 text-slate-600'
                }`}>
                  {plans.length}
                </span>
              </button>

              <button
                onClick={() => setActiveTab('subscriptions')}
                className={`inline-flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'subscriptions'
                    ? 'bg-white text-slate-900 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-slate-500" />
                <span>Assigned Subscriptions</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeTab === 'subscriptions' ? 'bg-slate-100 text-slate-800' : 'bg-slate-200 text-slate-600'
                }`}>
                  {totalCount || subscriptions.length}
                </span>
              </button>
            </div>
          </div>

      {/* 4. TAB 1: MEMBERSHIP PLANS CARD GRID */}
      {activeTab === 'plans' && (
        <div className="space-y-4">
          {/* Plan Search & Count */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="relative max-w-xs w-full">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filter plans by name..."
                value={planSearch}
                onChange={(e) => setPlanSearch(e.target.value)}
                className="w-full text-xs font-medium pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB]"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium">
              Showing {filteredPlans.length} of {plans.length} plans
            </span>
          </div>

          {/* Cards Grid */}
          {filteredPlans.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-3">
              <Dumbbell className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-700">No Membership Plans Found</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                No plans matched your filter. Click "Create Plan" above to add new gym membership tiers.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {filteredPlans.map((plan) => {
                const isInactive = plan.status === 'inactive';
                return (
                  <div
                    key={plan.id}
                    className={`bg-white rounded-2xl border ${
                      isInactive ? 'border-slate-200 opacity-60' : 'border-slate-200/90 shadow-xs'
                    } p-5 flex flex-col justify-between space-y-4 hover:border-slate-300 hover:shadow-sm transition-all`}
                  >
                    <div className="space-y-3">
                      {/* Top Header: Duration Badge & Edit Button */}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-block px-2.5 py-0.5 rounded-md bg-blue-50 text-[#2563EB] font-mono text-[10px] font-bold border border-blue-200/60 uppercase">
                            {plan.durationValue} {plan.durationUnit}
                          </span>
                          <h3 className="text-base font-bold text-slate-900 pt-1.5 leading-snug">
                            {plan.name}
                          </h3>
                        </div>
                        <div className="flex items-center space-x-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEditPlan(plan)}
                            title="Quick Edit in Popup"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563EB] hover:bg-blue-50 transition-colors cursor-pointer"
                          >
                            <Layers className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/memberships/plans/${plan.id}/edit`)}
                            title="Edit Plan (Full Page)"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Price Section */}
                      <div className="pt-0.5 flex items-baseline space-x-1">
                        <span className="text-2xl font-extrabold text-slate-900 tracking-tight">
                          ₹{Number(plan.price).toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs text-slate-500 font-medium">
                          / {plan.durationValue === 1 ? plan.durationUnit.slice(0, -1) : `${plan.durationValue} ${plan.durationUnit}`}
                        </span>
                      </div>

                      {/* Description */}
                      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed min-h-[36px]">
                        {plan.description || 'Full gym and standard fitness facility access.'}
                      </p>
                    </div>

                    {/* Bottom Section: Active Subscribers & Assign Plan Button */}
                    <div className="pt-3 border-t border-slate-100 space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="flex items-center space-x-1">
                          <Users className="w-3 h-3 text-slate-400" />
                          <span>Active Subscribers</span>
                        </span>
                        <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60 text-[11px]">
                          {plan.activeMembersCount || 0} Members
                        </span>
                      </div>

                      <button
                        onClick={() => navigate(`/memberships/new?planId=${plan.id}`)}
                        className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors flex items-center justify-center space-x-1.5 cursor-pointer shadow-2xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Assign &amp; Discount</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. TAB 2: ASSIGNED SUBSCRIPTIONS */}
      {activeTab === 'subscriptions' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden space-y-4 p-5">
          {/* Subscriptions Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center space-x-3 flex-1 max-w-md">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search member, code, phone, or subscription ID..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="w-full text-xs font-medium pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB]"
                />
              </div>
              <span className="text-[11px] text-slate-500 shrink-0 font-semibold bg-slate-100 px-2.5 py-1 rounded-lg">
                {totalCount} Total
              </span>
            </div>

            <div className="flex items-center space-x-2 shrink-0">
              <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl">
                {(['all', 'active', 'expired'] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => {
                      setStatusFilter(filter);
                      setPage(1);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all capitalize cursor-pointer ${
                      statusFilter === filter
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              <button
                onClick={() => navigate('/memberships/new')}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#2563EB] hover:bg-blue-600 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Membership Enrollment</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenAssignModal()}
                title="Quick Assign in Modal Popup"
                className="p-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-[#2563EB] transition-colors shadow-2xs cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Subscriptions Table */}
          <div className="overflow-x-auto border border-slate-200/90 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4 border-r border-slate-200">Code</th>
                  <th className="py-3 px-4 border-r border-slate-200">Member</th>
                  <th className="py-3 px-4 border-r border-slate-200">Plan</th>
                  <th className="py-3 px-4 border-r border-slate-200">Start Date</th>
                  <th className="py-3 px-4 border-r border-slate-200">End Date</th>
                  <th className="py-3 px-4 border-r border-slate-200">Price (₹)</th>
                  <th className="py-3 px-4 border-r border-slate-200">Discount</th>
                  <th className="py-3 px-4 border-r border-slate-200">Final (₹)</th>
                  <th className="py-3 px-4 border-r border-slate-200">Payment Status</th>
                  <th className="py-3 px-4 border-r border-slate-200">Status</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                {subscriptions.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-xs text-slate-400">
                      No subscriptions found matching your query.
                    </td>
                  </tr>
                ) : (
                  subscriptions.map((sub) => {
                    const isFullyPaid = sub.pendingAmount <= 0;
                    return (
                      <tr key={sub.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-[#2563EB] border-r border-slate-200/60">
                          {sub.membershipCode}
                        </td>
                        <td className="py-3 px-4 border-r border-slate-200/60">
                          <button
                            onClick={() => navigate(`/members/${sub.member.id}`)}
                            className="font-bold text-slate-900 hover:text-[#2563EB] text-left block cursor-pointer"
                          >
                            {sub.member.fullName}
                          </button>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {sub.member.memberCode} &bull; {sub.member.phone}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-700 border-r border-slate-200/60">
                          {sub.planNameSnapshot}
                        </td>
                        <td className="py-3 px-4 border-r border-slate-200/60">
                          {new Date(sub.startDate).toLocaleDateString('en-GB')}
                        </td>
                        <td className="py-3 px-4 border-r border-slate-200/60">
                          {new Date(sub.endDate).toLocaleDateString('en-GB')}
                        </td>
                        <td className="py-3 px-4 border-r border-slate-200/60">
                          ₹{Number(sub.planPriceSnapshot).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-rose-600 font-semibold border-r border-slate-200/60">
                          {Number(sub.discountAmount) > 0 ? `-₹${Number(sub.discountAmount).toLocaleString('en-IN')}` : '₹0'}
                        </td>
                        <td className="py-3 px-4 font-bold border-r border-slate-200/60">
                          ₹{Number(sub.finalAmount).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 border-r border-slate-200/60">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              isFullyPaid
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {isFullyPaid ? 'Fully Paid' : `Due: ₹${sub.pendingAmount}`}
                          </span>
                        </td>
                        <td className="py-3 px-4 border-r border-slate-200/60">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              sub.isExpired
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {sub.isExpired ? 'Expired' : 'Active'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => navigate(`/members/${sub.member.id}`)}
                            title="View Member Profile"
                            className="inline-flex items-center space-x-1 text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {totalCount > 10 && (
            <div className="border-t border-slate-200 pt-3 px-1 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 font-medium">
              <span>
                Showing {(page - 1) * 10 + 1} to {Math.min(page * 10, totalCount)} of {totalCount} assigned subscriptions
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed shadow-2xs"
                >
                  Prev
                </button>
                <span className="px-2 font-bold text-slate-800">
                  Page {page} of {Math.ceil(totalCount / 10)}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(Math.ceil(totalCount / 10), p + 1))}
                  disabled={page >= Math.ceil(totalCount / 10)}
                  className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold cursor-pointer disabled:cursor-not-allowed shadow-2xs"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
        </div>
      </div>

      {/* =========================================================================
          MODAL 1: CREATE / EDIT MEMBERSHIP PLAN (ENHANCED POPUP STYLING)
      ========================================================================= */}
      {isPlanModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xl max-w-lg w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center border border-blue-100 shadow-2xs">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {editingPlan ? 'Edit Membership Plan' : 'Create Membership Plan'}
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Configure plan name, pricing rate &amp; duration term
                  </span>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsPlanModalOpen(false);
                    if (editingPlan) {
                      navigate(`/memberships/plans/${editingPlan.id}/edit`);
                    } else {
                      navigate('/memberships/new');
                    }
                  }}
                  title="Switch to Full Page Mode"
                  className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span className="hidden sm:inline">Full Page</span>
                </button>

                <button
                  onClick={() => setIsPlanModalOpen(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Quick banner linking to full page */}
            <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200/60 flex items-center justify-between text-xs">
              <div className="flex items-center space-x-2 text-slate-700">
                <Sparkles className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span>Want more detailed options with live card preview?</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsPlanModalOpen(false);
                  if (editingPlan) {
                    navigate(`/memberships/plans/${editingPlan.id}/edit`);
                  } else {
                    navigate('/memberships/new');
                  }
                }}
                className="text-[#2563EB] font-bold hover:underline shrink-0 cursor-pointer"
              >
                Open Page &rarr;
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handlePlanFormSubmit} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Plan Name <span className="text-rose-500 font-bold">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Quarterly Strength & Cardio"
                  value={planForm.name}
                  onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                  className="w-full text-xs sm:text-sm font-medium px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB] transition-all shadow-2xs"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Duration Value <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={planForm.durationValue}
                    onChange={(e) => setPlanForm({ ...planForm, durationValue: Number(e.target.value) })}
                    className="w-full text-xs sm:text-sm font-medium px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB] transition-all shadow-2xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Duration Unit <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <select
                    value={planForm.durationUnit}
                    onChange={(e) => setPlanForm({ ...planForm, durationUnit: e.target.value as any })}
                    className="w-full text-xs sm:text-sm font-medium px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB] transition-all shadow-2xs cursor-pointer"
                  >
                    <option value="days">Days</option>
                    <option value="months">Months</option>
                    <option value="years">Years</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Plan Base Price (₹) <span className="text-rose-500 font-bold">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 4000"
                  value={planForm.price}
                  onChange={(e) => setPlanForm({ ...planForm, price: Number(e.target.value) })}
                  className="w-full text-xs sm:text-sm font-medium px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB] transition-all shadow-2xs"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Description / Included Perks
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Full floor access, sauna, locker room, and free assessment..."
                  value={planForm.description}
                  onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                  className="w-full text-xs sm:text-sm font-medium px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB] transition-all shadow-2xs"
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPlanModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all duration-150 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : editingPlan ? 'Update Plan' : 'Create Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: ASSIGN PLAN TO MEMBER (ENHANCED POPUP STYLING)
      ========================================================================= */}
      {isAssignModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xl max-w-lg w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center border border-blue-100 shadow-2xs">
                  <Percent className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Assign Membership &amp; Discount</h3>
                  <span className="text-[11px] text-slate-500">
                    Subscribe member to plan with optional promotional concession
                  </span>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAssignModalOpen(false);
                    navigate(assignForm.planId ? `/memberships/assign?planId=${assignForm.planId}` : '/memberships/assign');
                  }}
                  title="Switch to Full Page Mode"
                  className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span className="hidden sm:inline">Full Page</span>
                </button>

                <button
                  onClick={() => setIsAssignModalOpen(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Quick banner linking to full page */}
            <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200/60 flex items-center justify-between text-xs">
              <div className="flex items-center space-x-2 text-slate-700">
                <Sparkles className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span>Prefer a dedicated full page with summary card?</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAssignModalOpen(false);
                  navigate(assignForm.planId ? `/memberships/assign?planId=${assignForm.planId}` : '/memberships/assign');
                }}
                className="text-[#2563EB] font-bold hover:underline shrink-0 cursor-pointer"
              >
                Open Page &rarr;
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleAssignSubmit} className="space-y-4">
              {/* Member Selection */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Select Gym Member <span className="text-rose-500 font-bold">*</span>
                </label>
                <div className="relative mb-2">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search member by name, code, or phone..."
                    value={memberSearchTerm}
                    onChange={(e) => setMemberSearchTerm(e.target.value)}
                    className="w-full text-xs font-medium pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB] transition-all"
                  />
                </div>
                <select
                  value={assignForm.memberId}
                  onChange={(e) => setAssignForm({ ...assignForm, memberId: e.target.value })}
                  className="w-full text-xs sm:text-sm font-medium px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB] transition-all shadow-2xs cursor-pointer"
                  required
                >
                  <option value="">-- Choose Member ({filteredMembers.length} available) --</option>
                  {filteredMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.memberCode}) &bull; {m.phone}
                    </option>
                  ))}
                </select>
              </div>

              {/* Plan Selection */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Select Membership Plan <span className="text-rose-500 font-bold">*</span>
                </label>
                <select
                  value={assignForm.planId}
                  onChange={(e) => handleAssignPlanChange(e.target.value)}
                  className="w-full text-xs sm:text-sm font-medium px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB] transition-all shadow-2xs cursor-pointer"
                  required
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.durationValue} {p.durationUnit}) - Standard: ₹{Number(p.price).toLocaleString('en-IN')}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date & Discount Controls */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Start Date <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <input
                    type="date"
                    value={assignForm.startDate}
                    onChange={(e) => setAssignForm({ ...assignForm, startDate: e.target.value })}
                    className="w-full text-xs sm:text-sm font-medium px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB] transition-all shadow-2xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                    Discount Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={assignForm.discountAmount}
                    onChange={(e) => handleAssignDiscountChange(Number(e.target.value))}
                    className="w-full text-xs sm:text-sm font-medium px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB] transition-all shadow-2xs"
                  />
                </div>
              </div>

              {/* Pricing Breakdown Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50/80 to-indigo-50/80 border border-blue-200/80 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-semibold text-slate-500">Agreed Subscription Amount</span>
                  <div className="flex items-center space-x-2 mt-0.5">
                    {assignForm.discountAmount > 0 && (
                      <span className="text-xs line-through text-slate-400">
                        ₹{(assignForm.finalAmount + assignForm.discountAmount).toLocaleString('en-IN')}
                      </span>
                    )}
                    <span className="text-lg font-extrabold text-[#2563EB]">
                      ₹{assignForm.finalAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
                {assignForm.discountAmount > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200">
                    -₹{assignForm.discountAmount} OFF
                  </span>
                )}
              </div>

              {/* Initial Payment Section */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Initial Payment Collection</span>
                  <span className="text-[10px] text-slate-500">Leave 0 for dues/later settlement</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Amount Paid Now (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={assignForm.initialPaymentAmount}
                      onChange={(e) =>
                        setAssignForm({
                          ...assignForm,
                          initialPaymentAmount: Number(e.target.value),
                        })
                      }
                      className="w-full text-xs font-medium px-3.5 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Payment Mode
                    </label>
                    <select
                      value={assignForm.initialPaymentMethod}
                      onChange={(e) =>
                        setAssignForm({
                          ...assignForm,
                          initialPaymentMethod: e.target.value as any,
                        })
                      }
                      className="w-full text-xs font-medium px-3.5 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB] cursor-pointer"
                    >
                      <option value="upi">UPI (GPay/PhonePe)</option>
                      <option value="cash">Cash</option>
                      <option value="card">Card</option>
                      <option value="bank_transfer">Bank Transfer</option>
                    </select>
                  </div>
                </div>

                {assignForm.initialPaymentAmount > 0 && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Reference / Txn Slip # (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. UPI-4982390234"
                      value={assignForm.paymentReference}
                      onChange={(e) => setAssignForm({ ...assignForm, paymentReference: e.target.value })}
                      className="w-full text-xs font-medium px-3.5 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#2563EB]"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all duration-150 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Assigning...' : 'Confirm Subscription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
