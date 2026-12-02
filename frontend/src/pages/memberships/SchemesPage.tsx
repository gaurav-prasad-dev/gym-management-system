import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import {
  Tag,
  Plus,
  Search,
  Sparkles,
  Percent,
  Calendar,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  Layers,
  ArrowRight,
  ShieldCheck,
  Edit2,
  Eye,
  X,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  Flame,
} from 'lucide-react';

export interface Scheme {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  discountType: 'fixed_amount' | 'percentage' | 'special_price';
  discountValue: number;
  startDate: string;
  endDate: string;
  usageLimit?: number | null;
  usedCount: number;
  memberEligibility: 'all' | 'new_members' | 'existing_members';
  applicablePlanIds: string[];
  status: 'active' | 'inactive';
  createdAt: string;
  _count?: {
    memberships: number;
  };
}

interface PlanOption {
  id: string;
  name: string;
  price: number;
  durationValue: number;
  durationUnit: string;
  status: string;
}

export const SchemesPage: React.FC = () => {
  const navigate = useNavigate();

  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'expired'>('all');
  const [eligibilityFilter, setEligibilityFilter] = useState<'all' | 'all_members' | 'new_members' | 'existing_members'>('all');

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingScheme, setEditingScheme] = useState<Scheme | null>(null);
  const [viewingScheme, setViewingScheme] = useState<Scheme | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    discountType: 'fixed_amount' as 'fixed_amount' | 'percentage' | 'special_price',
    discountValue: 500,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    hasUsageLimit: false,
    usageLimit: 50,
    memberEligibility: 'all' as 'all' | 'new_members' | 'existing_members',
    applyToAllPlans: true,
    applicablePlanIds: [] as string[],
    status: 'active' as 'active' | 'inactive',
  });

  // Fetch schemes and plans
  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [schemesRes, plansRes] = await Promise.all([
        fetch('/api/v1/memberships/schemes'),
        fetch('/api/v1/memberships/plans'),
      ]);

      if (schemesRes.ok) {
        const schemesJson = await schemesRes.json();
        if (schemesJson.success && schemesJson.data) {
          setSchemes(schemesJson.data);
        }
      }

      if (plansRes.ok) {
        const plansJson = await plansRes.json();
        if (plansJson.success && plansJson.data) {
          setPlans(plansJson.data);
        }
      }
    } catch (err) {
      console.error('Failed to load schemes or plans:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openCreateModal = () => {
    setEditingScheme(null);
    setFormError(null);
    setFormData({
      name: '',
      code: '',
      description: '',
      discountType: 'fixed_amount',
      discountValue: 500,
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      hasUsageLimit: false,
      usageLimit: 50,
      memberEligibility: 'all',
      applyToAllPlans: true,
      applicablePlanIds: [],
      status: 'active',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (scheme: Scheme) => {
    setEditingScheme(scheme);
    setFormError(null);
    setFormData({
      name: scheme.name,
      code: scheme.code,
      description: scheme.description || '',
      discountType: scheme.discountType,
      discountValue: Number(scheme.discountValue),
      startDate: new Date(scheme.startDate).toISOString().slice(0, 10),
      endDate: new Date(scheme.endDate).toISOString().slice(0, 10),
      hasUsageLimit: scheme.usageLimit !== null && scheme.usageLimit !== undefined,
      usageLimit: scheme.usageLimit || 50,
      memberEligibility: scheme.memberEligibility,
      applyToAllPlans: scheme.applicablePlanIds.length === 0,
      applicablePlanIds: scheme.applicablePlanIds || [],
      status: scheme.status,
    });
    setIsModalOpen(true);
  };

  const toggleSchemeStatus = async (scheme: Scheme) => {
    const newStatus = scheme.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await fetch(`/api/v1/memberships/schemes/${scheme.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setSchemes((prev) =>
          prev.map((s) => (s.id === scheme.id ? { ...s, status: newStatus } : s))
        );
      }
    } catch (err) {
      console.error('Failed to toggle status:', err);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.name.trim()) {
      setFormError('Scheme name is required');
      return;
    }
    if (!formData.code.trim()) {
      setFormError('Scheme code is required');
      return;
    }
    if (new Date(formData.startDate) > new Date(formData.endDate)) {
      setFormError('Start date cannot be after end date');
      return;
    }
    if (formData.discountValue <= 0) {
      setFormError('Discount value must be greater than zero');
      return;
    }
    if (formData.discountType === 'percentage' && formData.discountValue > 100) {
      setFormError('Percentage discount cannot exceed 100%');
      return;
    }
    if (!formData.applyToAllPlans && formData.applicablePlanIds.length === 0) {
      setFormError('Please select at least one applicable membership plan or choose "All Plans"');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        code: formData.code.trim().toUpperCase(),
        description: formData.description.trim() || null,
        discountType: formData.discountType,
        discountValue: Number(formData.discountValue),
        startDate: formData.startDate,
        endDate: formData.endDate,
        usageLimit: formData.hasUsageLimit ? Number(formData.usageLimit) : null,
        memberEligibility: formData.memberEligibility,
        applicablePlanIds: formData.applyToAllPlans ? [] : formData.applicablePlanIds,
        status: formData.status,
      };

      const url = editingScheme
        ? `/api/v1/memberships/schemes/${editingScheme.id}`
        : '/api/v1/memberships/schemes';
      const method = editingScheme ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to save scheme');
      }

      await fetchData();
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Something went wrong while saving the scheme');
    } finally {
      setIsSubmitting(false);
    }
  };

  const togglePlanSelection = (planId: string) => {
    setFormData((prev) => {
      const exists = prev.applicablePlanIds.includes(planId);
      const nextList = exists
        ? prev.applicablePlanIds.filter((id) => id !== planId)
        : [...prev.applicablePlanIds, planId];
      return { ...prev, applicablePlanIds: nextList };
    });
  };

  // Filter schemes
  const filteredSchemes = schemes.filter((s) => {
    const isExpired = new Date(s.endDate) < new Date(new Date().setHours(0, 0, 0, 0));
    // Status Filter
    if (statusFilter === 'active' && (s.status !== 'active' || isExpired)) return false;
    if (statusFilter === 'inactive' && s.status !== 'inactive') return false;
    if (statusFilter === 'expired' && !isExpired) return false;

    // Eligibility Filter
    if (eligibilityFilter !== 'all' && s.memberEligibility !== eligibilityFilter) return false;

    // Search filter
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchName = s.name.toLowerCase().includes(q);
      const matchCode = s.code.toLowerCase().includes(q);
      const matchDesc = s.description?.toLowerCase().includes(q) || false;
      if (!matchName && !matchCode && !matchDesc) return false;
    }

    return true;
  });

  // Calculate Metrics
  const totalSchemes = schemes.length;
  const activeSchemesCount = schemes.filter(
    (s) => s.status === 'active' && new Date(s.endDate) >= new Date(new Date().setHours(0, 0, 0, 0))
  ).length;
  const totalRedemptions = schemes.reduce((acc, s) => acc + (s.usedCount || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header & Breadcrumbs */}
      <div>
        <Breadcrumbs
          items={[
            { label: 'Dashboard', to: '/dashboard' },
            { label: 'Memberships', to: '/memberships' },
            { label: 'Schemes & Offers' },
          ]}
        />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mt-2">
          <div>
            <div className="flex items-center space-x-2.5">
              <div className="p-2 bg-[#EBF3FB] text-[#346CB0] rounded-xl">
                <Tag className="w-5 h-5" />
              </div>
              <h1 className="text-2xl font-bold text-[#303943] tracking-tight">
                Schemes & Promotional Offers
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#84909D] mt-1 ml-9">
              Create and manage festival offers, discount codes, and special packages for memberships
            </p>
          </div>

          <div className="flex items-center space-x-3 self-start sm:self-auto">
            <button
              onClick={() => navigate('/memberships/enroll')}
              className="inline-flex items-center space-x-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#303943] transition-all shadow-glass-sm"
            >
              <Sparkles className="w-4 h-4 text-[#346CB0]" />
              <span>Enroll Member</span>
            </button>
            <button
              onClick={openCreateModal}
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-[#346CB0] hover:bg-[#2b5992] text-white text-xs font-bold transition-all shadow-glass hover:shadow-glass-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Create Scheme</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white/80 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-glass-sm flex items-center space-x-4">
          <div className="p-3 bg-blue-50 text-[#346CB0] rounded-xl">
            <Tag className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#84909D]">
              Total Schemes
            </p>
            <p className="text-2xl font-bold text-[#303943]">{totalSchemes}</p>
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-glass-sm flex items-center space-x-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#84909D]">
              Active & Live Offers
            </p>
            <p className="text-2xl font-bold text-[#303943]">{activeSchemesCount}</p>
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-glass-sm flex items-center space-x-4">
          <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#84909D]">
              Total Redemptions
            </p>
            <p className="text-2xl font-bold text-[#303943]">{totalRedemptions} members</p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white/80 backdrop-blur-md p-3.5 rounded-2xl border border-white/80 shadow-glass-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by scheme name or code (e.g. DIWALI2026)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-medium text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
          />
        </div>

        {/* Status Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl text-xs font-bold text-[#84909D]">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === 'all' ? 'bg-white text-[#303943] shadow-xs' : 'hover:text-[#303943]'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setStatusFilter('active')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === 'active'
                  ? 'bg-emerald-50 text-emerald-700 shadow-xs'
                  : 'hover:text-[#303943]'
              }`}
            >
              Active
            </button>
            <button
              onClick={() => setStatusFilter('inactive')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === 'inactive'
                  ? 'bg-white text-[#303943] shadow-xs'
                  : 'hover:text-[#303943]'
              }`}
            >
              Inactive
            </button>
            <button
              onClick={() => setStatusFilter('expired')}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                statusFilter === 'expired'
                  ? 'bg-rose-50 text-rose-700 shadow-xs'
                  : 'hover:text-[#303943]'
              }`}
            >
              Expired
            </button>
          </div>

          <select
            value={eligibilityFilter}
            onChange={(e: any) => setEligibilityFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-bold text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
          >
            <option value="all">All Eligibilities</option>
            <option value="all_members">All Members</option>
            <option value="new_members">New Members Only</option>
            <option value="existing_members">Existing Members Only</option>
          </select>
        </div>
      </div>

      {/* Schemes Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center p-16 bg-white/60 rounded-3xl border border-white/60">
          <div className="flex flex-col items-center space-y-2">
            <div className="w-8 h-8 border-3 border-[#346CB0] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-medium text-[#84909D]">Loading schemes & offers...</p>
          </div>
        </div>
      ) : filteredSchemes.length === 0 ? (
        <div className="text-center py-16 bg-white/60 rounded-3xl border border-dashed border-slate-200">
          <Tag className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-[#303943]">No promotional schemes found</h3>
          <p className="text-xs text-[#84909D] max-w-sm mx-auto mt-1 mb-4">
            {searchTerm || statusFilter !== 'all' || eligibilityFilter !== 'all'
              ? 'Try adjusting your search criteria or filters to see more results.'
              : 'Create promotional offers and discounts to boost your gym membership enrollments.'}
          </p>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center space-x-2 px-4 py-2 bg-[#346CB0] text-white text-xs font-bold rounded-xl shadow-glass hover:bg-[#2b5992]"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Scheme</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSchemes.map((scheme) => {
            const isExpired = new Date(scheme.endDate) < new Date(new Date().setHours(0, 0, 0, 0));
            const isLive = scheme.status === 'active' && !isExpired;
            const daysLeft = Math.ceil(
              (new Date(scheme.endDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
            );

            // Applicable plan names preview
            const applicablePlans =
              scheme.applicablePlanIds.length === 0
                ? 'All Plans'
                : plans
                    .filter((p) => scheme.applicablePlanIds.includes(p.id))
                    .map((p) => p.name)
                    .join(', ') || `${scheme.applicablePlanIds.length} plans`;

            return (
              <div
                key={scheme.id}
                className={`bg-white/90 backdrop-blur-md rounded-2xl border transition-all duration-200 flex flex-col justify-between overflow-hidden shadow-glass-sm hover:shadow-glass ${
                  !isLive ? 'border-slate-200/80 opacity-80' : 'border-[#346CB0]/20 ring-1 ring-[#346CB0]/10'
                }`}
              >
                {/* Card Top Banner */}
                <div className="p-5 pb-3">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    {/* Status Badge */}
                    <div className="flex items-center space-x-1.5">
                      {isExpired ? (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold uppercase tracking-wider">
                          <Clock className="w-3 h-3" />
                          <span>Expired</span>
                        </span>
                      ) : scheme.status === 'active' ? (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold uppercase tracking-wider">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Active</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-bold uppercase tracking-wider">
                          <XCircle className="w-3 h-3" />
                          <span>Inactive</span>
                        </span>
                      )}

                      {/* Eligibility Badge */}
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
                        {scheme.memberEligibility === 'new_members'
                          ? 'New Members'
                          : scheme.memberEligibility === 'existing_members'
                          ? 'Renewals Only'
                          : 'All Members'}
                      </span>
                    </div>

                    {/* Scheme Code Pill */}
                    <span
                      title="Click to copy scheme code"
                      onClick={() => navigator.clipboard.writeText(scheme.code)}
                      className="px-2.5 py-1 rounded-lg bg-[#EBF3FB] border border-[#346CB0]/20 text-[#346CB0] font-mono text-xs font-bold cursor-pointer hover:bg-[#DCECF7] transition-colors"
                    >
                      {scheme.code}
                    </span>
                  </div>

                  {/* Scheme Title & Description */}
                  <h3 className="text-base font-bold text-[#303943] leading-snug">{scheme.name}</h3>
                  <p className="text-xs text-[#84909D] line-clamp-2 mt-1 min-h-[32px]">
                    {scheme.description || 'No description provided for this scheme.'}
                  </p>

                  {/* Highlighted Discount Tag */}
                  <div className="mt-4 p-3 rounded-xl bg-gradient-to-r from-blue-50/70 to-indigo-50/70 border border-blue-100 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                        Promotional Offer
                      </p>
                      <p className="text-lg font-black text-[#346CB0] leading-none mt-0.5">
                        {scheme.discountType === 'percentage' && `${scheme.discountValue}% OFF`}
                        {scheme.discountType === 'fixed_amount' && `₹${scheme.discountValue.toLocaleString()} OFF`}
                        {scheme.discountType === 'special_price' && `Special Flat ₹${scheme.discountValue.toLocaleString()}`}
                      </p>
                    </div>
                    <div className="p-2 bg-white rounded-lg shadow-2xs text-[#346CB0]">
                      {scheme.discountType === 'percentage' ? (
                        <Percent className="w-5 h-5" />
                      ) : (
                        <Flame className="w-5 h-5 text-amber-500" />
                      )}
                    </div>
                  </div>

                  {/* Details List */}
                  <div className="mt-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between text-[#84909D]">
                      <span className="flex items-center space-x-1.5">
                        <Layers className="w-3.5 h-3.5 text-slate-400" />
                        <span>Applies to:</span>
                      </span>
                      <span
                        className="font-semibold text-[#303943] max-w-[150px] truncate"
                        title={applicablePlans}
                      >
                        {applicablePlans}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[#84909D]">
                      <span className="flex items-center space-x-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Valid Until:</span>
                      </span>
                      <span
                        className={`font-semibold ${
                          isExpired ? 'text-rose-600' : daysLeft <= 5 ? 'text-amber-600' : 'text-[#303943]'
                        }`}
                      >
                        {new Date(scheme.endDate).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                        {isLive && daysLeft > 0 && ` (${daysLeft}d left)`}
                      </span>
                    </div>

                    {/* Usage Progress */}
                    <div className="pt-1">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-[#84909D] flex items-center space-x-1">
                          <Users className="w-3 h-3 text-slate-400" />
                          <span>Redemptions:</span>
                        </span>
                        <span className="font-bold text-[#303943]">
                          {scheme.usedCount}{' '}
                          {scheme.usageLimit ? `/ ${scheme.usageLimit} max` : 'used'}
                        </span>
                      </div>
                      {scheme.usageLimit && (
                        <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-1.5 rounded-full ${
                              scheme.usedCount >= scheme.usageLimit ? 'bg-rose-500' : 'bg-[#346CB0]'
                            }`}
                            style={{
                              width: `${Math.min(100, (scheme.usedCount / scheme.usageLimit) * 100)}%`,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="px-5 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => setViewingScheme(scheme)}
                      title="View Scheme Details"
                      className="p-1.5 text-slate-500 hover:text-[#346CB0] hover:bg-white rounded-lg transition-colors"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openEditModal(scheme)}
                      title="Edit Scheme"
                      className="p-1.5 text-slate-500 hover:text-[#346CB0] hover:bg-white rounded-lg transition-colors"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => toggleSchemeStatus(scheme)}
                      title={scheme.status === 'active' ? 'Deactivate Scheme' : 'Activate Scheme'}
                      className={`p-1.5 rounded-lg transition-colors ${
                        scheme.status === 'active'
                          ? 'text-emerald-600 hover:bg-emerald-50'
                          : 'text-slate-400 hover:bg-slate-200'
                      }`}
                    >
                      {scheme.status === 'active' ? (
                        <ToggleRight className="w-5 h-5" />
                      ) : (
                        <ToggleLeft className="w-5 h-5" />
                      )}
                    </button>
                  </div>

                  <button
                    onClick={() => navigate(`/memberships/enroll?schemeId=${scheme.id}`)}
                    disabled={!isLive}
                    className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      isLive
                        ? 'bg-[#346CB0] text-white hover:bg-[#2b5992] shadow-2xs'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <span>Use Scheme</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT SCHEME MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-white/80 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50 to-white">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-[#EBF3FB] text-[#346CB0] rounded-xl">
                  <Tag className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#303943]">
                    {editingScheme ? 'Edit Promotional Scheme' : 'Create New Promotional Scheme'}
                  </h3>
                  <p className="text-[11px] text-[#84909D]">
                    Configure discount rules, eligibility criteria, and validity periods
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleFormSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Basic Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                    Scheme Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Diwali Fest Offer"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                    Scheme Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. DIWALI2026"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-[#303943] uppercase focus:outline-none focus:bg-white focus:border-[#346CB0]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Offer details and terms for gym staff & members..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
                />
              </div>

              {/* Discount Type & Value */}
              <div className="p-4 bg-slate-50/70 border border-slate-200/80 rounded-2xl space-y-3">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#346CB0]">
                  Discount Calculation Structure
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-[#303943] mb-1">
                      Discount Type
                    </label>
                    <select
                      value={formData.discountType}
                      onChange={(e: any) =>
                        setFormData({
                          ...formData,
                          discountType: e.target.value,
                          discountValue: e.target.value === 'percentage' ? 20 : 500,
                        })
                      }
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#303943] focus:outline-none focus:border-[#346CB0]"
                    >
                      <option value="fixed_amount">Fixed Amount Discount (₹ OFF)</option>
                      <option value="percentage">Percentage Discount (% OFF)</option>
                      <option value="special_price">Special Selling Price (Flat ₹ Price)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#303943] mb-1">
                      {formData.discountType === 'percentage'
                        ? 'Discount Percentage (%)'
                        : formData.discountType === 'special_price'
                        ? 'Special Selling Price (₹)'
                        : 'Discount Amount (₹)'}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        max={formData.discountType === 'percentage' ? 100 : undefined}
                        value={formData.discountValue}
                        onChange={(e) =>
                          setFormData({ ...formData, discountValue: Number(e.target.value) })
                        }
                        className="w-full pl-8 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-[#303943] focus:outline-none focus:border-[#346CB0]"
                      />
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                        {formData.discountType === 'percentage' ? '%' : '₹'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Validity Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                    Start Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                    End Date (Expiry) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
                  />
                </div>
              </div>

              {/* Eligibility & Usage Limit */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                    Member Eligibility
                  </label>
                  <select
                    value={formData.memberEligibility}
                    onChange={(e: any) =>
                      setFormData({ ...formData, memberEligibility: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
                  >
                    <option value="all">All Members (New & Renewals)</option>
                    <option value="new_members">New Members Only (1st Subscription)</option>
                    <option value="existing_members">Existing Members Only (Renewals)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#303943] mb-1">
                    Usage Cap / Limit
                  </label>
                  <div className="flex items-center space-x-2">
                    <label className="flex items-center space-x-1.5 cursor-pointer text-xs font-medium text-[#303943]">
                      <input
                        type="checkbox"
                        checked={formData.hasUsageLimit}
                        onChange={(e) =>
                          setFormData({ ...formData, hasUsageLimit: e.target.checked })
                        }
                        className="rounded border-slate-300 text-[#346CB0] focus:ring-0"
                      />
                      <span>Set limit</span>
                    </label>
                    {formData.hasUsageLimit && (
                      <input
                        type="number"
                        min="1"
                        placeholder="Max limit (e.g. 100)"
                        value={formData.usageLimit}
                        onChange={(e) =>
                          setFormData({ ...formData, usageLimit: Number(e.target.value) })
                        }
                        className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-[#303943] focus:outline-none focus:bg-white focus:border-[#346CB0]"
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Applicable Plans Multi-Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#303943]">
                    Applicable Membership Plans
                  </label>
                  <label className="flex items-center space-x-1.5 cursor-pointer text-xs font-bold text-[#346CB0]">
                    <input
                      type="checkbox"
                      checked={formData.applyToAllPlans}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          applyToAllPlans: e.target.checked,
                          applicablePlanIds: e.target.checked ? [] : formData.applicablePlanIds,
                        })
                      }
                      className="rounded border-slate-300 text-[#346CB0] focus:ring-0"
                    />
                    <span>Apply to All Plans</span>
                  </label>
                </div>

                {!formData.applyToAllPlans && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl max-h-40 overflow-y-auto space-y-1.5">
                    {plans.map((p) => {
                      const selected = formData.applicablePlanIds.includes(p.id);
                      return (
                        <div
                          key={p.id}
                          onClick={() => togglePlanSelection(p.id)}
                          className={`flex items-center justify-between p-2 rounded-lg cursor-pointer text-xs transition-all ${
                            selected
                              ? 'bg-[#EBF3FB] text-[#346CB0] font-bold'
                              : 'bg-white hover:bg-slate-100 text-[#303943] font-medium'
                          }`}
                        >
                          <div className="flex items-center space-x-2">
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => {}}
                              className="rounded border-slate-300 text-[#346CB0] pointer-events-none"
                            />
                            <span>{p.name}</span>
                          </div>
                          <span className="text-slate-500 font-mono">₹{p.price.toLocaleString()}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Snapshot Guarantee Note */}
              <div className="p-3 bg-blue-50/60 border border-blue-200/60 rounded-xl text-blue-800 text-[11px] flex items-start space-x-2">
                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Snapshot Safety Guarantee:</strong> Memberships created under this scheme
                  permanently lock in their snapshot agreed price and discount. Deactivating or editing
                  this scheme will never alter past transactions or member history.
                </span>
              </div>

              {/* Modal Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 text-[#303943] rounded-xl text-xs font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-[#346CB0] hover:bg-[#2b5992] text-white rounded-xl text-xs font-bold transition-all shadow-glass flex items-center space-x-1.5"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{editingScheme ? 'Update Scheme' : 'Create Scheme'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW SCHEME DETAILS MODAL */}
      {viewingScheme && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-white/80 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-[#EBF3FB] text-[#346CB0] rounded-xl">
                  <Tag className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-[#303943]">Scheme Details</h3>
              </div>
              <button
                onClick={() => setViewingScheme(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h4 className="text-base font-bold text-[#303943]">{viewingScheme.name}</h4>
                  <p className="text-xs font-mono font-bold text-[#346CB0]">{viewingScheme.code}</p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    viewingScheme.status === 'active'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}
                >
                  {viewingScheme.status}
                </span>
              </div>

              {viewingScheme.description && (
                <div>
                  <p className="text-[11px] font-bold text-[#84909D] uppercase tracking-wider mb-1">
                    Description
                  </p>
                  <p className="text-[#303943] font-medium bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                    {viewingScheme.description}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-[#84909D] uppercase tracking-wider block">
                    Discount Structure
                  </span>
                  <span className="text-sm font-bold text-[#346CB0] mt-0.5 block">
                    {viewingScheme.discountType === 'percentage' && `${viewingScheme.discountValue}% OFF`}
                    {viewingScheme.discountType === 'fixed_amount' && `₹${viewingScheme.discountValue.toLocaleString()} OFF`}
                    {viewingScheme.discountType === 'special_price' && `Special Flat ₹${viewingScheme.discountValue.toLocaleString()}`}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-[#84909D] uppercase tracking-wider block">
                    Eligibility
                  </span>
                  <span className="text-xs font-bold text-[#303943] mt-0.5 block capitalize">
                    {viewingScheme.memberEligibility.replace('_', ' ')}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-[#84909D] uppercase tracking-wider block">
                    Validity Period
                  </span>
                  <span className="text-xs font-semibold text-[#303943] mt-0.5 block">
                    {new Date(viewingScheme.startDate).toLocaleDateString()} &ndash;{' '}
                    {new Date(viewingScheme.endDate).toLocaleDateString()}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-[#84909D] uppercase tracking-wider block">
                    Usage Stats
                  </span>
                  <span className="text-xs font-semibold text-[#303943] mt-0.5 block">
                    {viewingScheme.usedCount} used{' '}
                    {viewingScheme.usageLimit ? `/ ${viewingScheme.usageLimit} max` : '(Unlimited)'}
                  </span>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold text-[#84909D] uppercase tracking-wider mb-1">
                  Applicable Plans
                </p>
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 font-medium text-[#303943]">
                  {viewingScheme.applicablePlanIds.length === 0
                    ? 'All membership plans in the gym'
                    : plans
                        .filter((p) => viewingScheme.applicablePlanIds.includes(p.id))
                        .map((p) => p.name)
                        .join(', ')}
                </div>
              </div>
            </div>

            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setViewingScheme(null)}
                className="px-4 py-2 bg-[#346CB0] text-white text-xs font-bold rounded-xl shadow-glass"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};