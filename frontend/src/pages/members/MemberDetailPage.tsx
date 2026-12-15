import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { ActivityTimeline, ActivityTimelineItem } from '../../components/common/ActivityTimeline';
import {
  ChevronLeft,
  Edit2,
  Phone,
  Mail,
  MapPin,
  Calendar,
  CreditCard,
  UserCheck,
  FileText,
  Clock,
  Dumbbell,
  Receipt,
  Plus,
  Printer,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Tag,
  X,
  Building2,
  User,
  Snowflake,
  RefreshCw,
  Sliders,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Search,
  History,
} from 'lucide-react';

interface GymBranch {
  id: string;
  name: string;
  code: string;
  city?: string;
}

interface Plan {
  id: string;
  name: string;
  durationValue: number;
  durationUnit: string;
  price: number;
  description?: string;
}

interface FreezePeriod {
  id: string;
  startDate: string;
  endDate: string;
  actualEndDate?: string | null;
  reason?: string | null;
  status: string;
  joiningDate?: string | null;
  createdAt: string;
}

interface MembershipRecord {
  id: string;
  membershipCode: string;
  startDate: string;
  endDate: string;
  originalEndDate?: string | null;
  planNameSnapshot: string;
  planPriceSnapshot: number;
  schemeNameSnapshot?: string | null;
  schemeCodeSnapshot?: string | null;
  schemeDiscountAmount?: number;
  manualDiscountAmount?: number;
  freezeDays?: number;
  finalAmount: number;
  discountAmount: number;
  status: string;
  notes?: string | null;
  plan?: Plan | null;
  scheme?: any | null;
  assignedBy?: { id: string; fullName: string } | null;
  payments?: { id: string; amount: number; status: string }[];
  freezePeriods?: FreezePeriod[];
}

interface PaymentRecord {
  id: string;
  receiptNumber: string;
  transactionNumber?: string | null;
  amount: number;
  paymentMethod: string;
  transactionReference?: string | null;
  status: string;
  receivedAt: string;
  notes?: string | null;
  membership?: { id: string; membershipCode: string; planNameSnapshot: string } | null;
  allocations?: { invoice: { id: string; invoiceNumber: string } }[];
  recordedBy?: { id: string; fullName: string } | null;
}

interface MemberInvoiceRecord {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  effectiveStatus: string;
  isOverdue: boolean;
  membership?: { id: string; membershipCode: string; planNameSnapshot: string } | null;
}

interface AttendanceRecord {
  id: string;
  checkInAt: string;
  checkOutAt?: string | null;
  method: string;
  status: string;
  notes?: string | null;
  markedBy?: { id: string; fullName: string } | null;
}

interface TimelineItem {
  id: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  oldValues?: any;
  newValues?: any;
  createdAt: string;
  user?: { id: string; fullName: string } | null;
}

interface MemberSummary {
  totalMemberships: number;
  activeMemberships: number;
  totalPayments: number;
  totalRefunded?: number;
  pendingAmount: number;
  totalAttendance: number;
  attendanceThisMonth: number;
  lastVisit?: string | null;
  attendancePercentage: number;
}

interface MemberData {
  id: string;
  memberCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  profileImage?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  occupation?: string | null;
  phone: string;
  alternatePhone?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  emergencyContactName?: string | null;
  emergencyContactRelation?: string | null;
  emergencyContactPhone?: string | null;
  source?: string | null;
  notes?: string | null;
  bloodGroup?: string | null;
  height?: string | null;
  weight?: string | null;
  fitnessGoal?: string | null;
  medicalConditions?: string | null;
  injuries?: string | null;
  allergies?: string | null;
  fitnessExperience?: string | null;
  referredBy?: string | null;
  tags?: string[];
  status: string;
  joiningDate?: string | null;
  createdAt: string;
  updatedAt: string;
  gym?: GymBranch | null;
  createdBy?: { id: string; fullName: string; email?: string } | null;
  memberships: MembershipRecord[];
  payments: PaymentRecord[];
  invoices?: MemberInvoiceRecord[];
  attendance: AttendanceRecord[];
  summary: MemberSummary;
  timeline: TimelineItem[];
}

export const MemberDetailPage: React.FC = () => {
  const { id: paramMemberId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const memberId = paramMemberId || '';

  const initialTab = searchParams.get('tab') as any;
  const [activeTab, setActiveTab] = useState<'profile' | 'membership' | 'payments' | 'attendance' | 'history'>(
    ['profile', 'membership', 'payments', 'attendance', 'history'].includes(initialTab) ? initialTab : 'profile'
  );

  const [member, setMember] = useState<MemberData | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Attendance Date Filter
  const [attendanceFilter, setAttendanceFilter] = useState<'all' | 'today' | 'this_week' | 'this_month'>('all');

  // History Tab Filter
  const [historySearch, setHistorySearch] = useState<string>('');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<string>('ALL');

  // Modals
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [isFreezeModalOpen, setIsFreezeModalOpen] = useState(false);
  const [isUnfreezeModalOpen, setIsUnfreezeModalOpen] = useState(false);
  const [isChangePlanModalOpen, setIsChangePlanModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentRecord | null>(null);
  const [expandedFreezeMembershipIds, setExpandedFreezeMembershipIds] = useState<string[]>([]);

  // Forms
  const [renewForm, setRenewForm] = useState({
    membershipId: '',
    planId: '',
    renewalPolicy: 'after_expiry' as 'after_expiry' | 'immediately',
    startDate: new Date().toISOString().slice(0, 10),
    discountAmount: 0,
    manualDiscountAmount: 0,
    finalAmount: 0,
    initialPaymentAmount: 0,
    initialPaymentMethod: 'upi' as 'cash' | 'upi' | 'card' | 'bank_transfer',
    paymentReference: '',
    notes: '',
  });

  const [freezeForm, setFreezeForm] = useState({
    membershipId: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    reason: 'Medical recovery / Temporary travel',
  });

  const [unfreezeMembershipId, setUnfreezeMembershipId] = useState('');
  const [unfreezeReason, setUnfreezeReason] = useState('Member resumed training');

  const [changePlanForm, setChangePlanForm] = useState({
    membershipId: '',
    newPlanId: '',
    effectiveDate: new Date().toISOString().slice(0, 10),
    adjustmentAmount: 0,
    paymentMethod: 'upi' as 'cash' | 'upi' | 'card' | 'bank_transfer',
    paymentReference: '',
    notes: '',
  });

  const [paymentForm, setPaymentForm] = useState({
    membershipId: '',
    amount: 0,
    paymentMethod: 'upi',
    transactionReference: '',
    notes: '',
  });

  const [attendanceForm, setAttendanceForm] = useState({
    checkInAt: new Date().toISOString().slice(0, 16),
    method: 'manual',
    notes: 'Member attended training session',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Fetch Member Details
  const fetchMember = async () => {
    if (!memberId) return;
    setIsLoading(true);
    try {
      const res = await fetch(`/api/v1/members/${memberId}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setMember(json.data);
          // Set default membership in payment form if active exists
          const activeMem = json.data.memberships?.find((m: MembershipRecord) => m.status === 'active' || m.status === 'frozen');
          if (activeMem) {
            setPaymentForm((prev) => ({
              ...prev,
              membershipId: activeMem.id,
              amount: json.data.summary?.pendingAmount > 0 ? json.data.summary.pendingAmount : Number(activeMem.finalAmount),
            }));
          }
        }
      }
    } catch (e) {
      console.error('Error fetching member:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch Plans for modals
  const fetchPlans = async () => {
    try {
      const res = await fetch('/api/v1/memberships/plans');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const activePlans = json.data.filter((p: Plan) => (p as any).status !== 'inactive');
          setPlans(activePlans);
          if (activePlans.length > 0 && !renewForm.planId) {
            const firstPlan = activePlans[0];
            setRenewForm((prev) => ({
              ...prev,
              planId: firstPlan.id,
              finalAmount: Number(firstPlan.price),
              initialPaymentAmount: Number(firstPlan.price),
            }));
          }
        }
      }
    } catch (e) {
      console.error('Error fetching plans:', e);
    }
  };

  useEffect(() => {
    fetchMember();
    fetchPlans();
  }, [memberId]);

  // Modal Handlers
  const handlePlanChange = (planId: string) => {
    const selected = plans.find((p) => p.id === planId);
    if (selected) {
      const price = Number(selected.price);
      const net = Math.max(0, price - renewForm.manualDiscountAmount);
      setRenewForm((prev) => ({
        ...prev,
        planId,
        finalAmount: net,
        initialPaymentAmount: net,
      }));
    }
  };

  const handleDiscountChange = (discount: number) => {
    const selected = plans.find((p) => p.id === renewForm.planId);
    const price = selected ? Number(selected.price) : 0;
    const net = Math.max(0, price - discount);
    setRenewForm((prev) => ({
      ...prev,
      manualDiscountAmount: discount,
      discountAmount: discount,
      finalAmount: net,
      initialPaymentAmount: net,
    }));
  };

  // Submit Renew Membership
  const handleCreateMembershipSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewForm.planId) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      let res;
      if (renewForm.membershipId) {
        res = await fetch(`/api/v1/memberships/${renewForm.membershipId}/renew`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            planId: renewForm.planId,
            renewalPolicy: renewForm.renewalPolicy,
            startDate: renewForm.startDate,
            manualDiscountAmount: renewForm.manualDiscountAmount,
            initialPaymentAmount: renewForm.initialPaymentAmount,
            initialPaymentMethod: renewForm.initialPaymentMethod,
            paymentReference: renewForm.paymentReference || undefined,
            notes: renewForm.notes || undefined,
          }),
        });
      } else {
        res = await fetch(`/api/v1/members/${memberId}/memberships`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(renewForm),
        });
      }

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to renew membership');
      }

      setIsRenewModalOpen(false);
      await fetchMember();
    } catch (err: any) {
      setActionError(err.message || 'Failed to renew membership');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Freeze Membership
  const handleFreezeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!freezeForm.membershipId) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/v1/memberships/${freezeForm.membershipId}/freeze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startDate: freezeForm.startDate,
          endDate: freezeForm.endDate,
          reason: freezeForm.reason,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to freeze membership');
      }
      setIsFreezeModalOpen(false);
      await fetchMember();
    } catch (err: any) {
      setActionError(err.message || 'Failed to freeze membership');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Unfreeze Membership
  const handleUnfreezeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unfreezeMembershipId) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/v1/memberships/${unfreezeMembershipId}/unfreeze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: unfreezeReason,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to unfreeze membership');
      }
      setIsUnfreezeModalOpen(false);
      await fetchMember();
    } catch (err: any) {
      setActionError(err.message || 'Failed to unfreeze membership');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Change / Upgrade Plan
  const handleChangePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!changePlanForm.membershipId || !changePlanForm.newPlanId) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/v1/memberships/${changePlanForm.membershipId}/change-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newPlanId: changePlanForm.newPlanId,
          effectiveDate: changePlanForm.effectiveDate,
          adjustmentAmount: Number(changePlanForm.adjustmentAmount || 0),
          paymentMethod: changePlanForm.paymentMethod,
          paymentReference: changePlanForm.paymentReference || undefined,
          notes: changePlanForm.notes || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to change membership plan');
      }
      setIsChangePlanModalOpen(false);
      await fetchMember();
    } catch (err: any) {
      setActionError(err.message || 'Failed to change membership plan');
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleFreezeHistory = (memId: string) => {
    setExpandedFreezeMembershipIds((prev) =>
      prev.includes(memId) ? prev.filter((id) => id !== memId) : [...prev, memId]
    );
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentForm.amount <= 0) return;
    setIsSubmitting(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/v1/members/${memberId}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(paymentForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to record payment');
      }
      setIsPaymentModalOpen(false);
      await fetchMember();
    } catch (err: any) {
      setActionError(err.message || 'Failed to record payment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAttendanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/v1/members/${memberId}/attendance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(attendanceForm),
      });
      if (res.ok) {
        setIsAttendanceModalOpen(false);
        await fetchMember();
      }
    } catch (err) {
      console.error('Failed to mark attendance:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-4">
        <div className="w-8 h-8 border-3 border-[#346CB0] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-[#84909D] font-medium tracking-wide">Loading member profile...</span>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="bg-white rounded-3xl p-12 text-center max-w-lg mx-auto space-y-4 border border-slate-200">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
        <h3 className="text-base font-bold text-[#303943]">Member Profile Not Found</h3>
        <p className="text-xs text-[#84909D]">
          The member record you requested does not exist or has been removed.
        </p>
        <button
          onClick={() => navigate('/members')}
          className="px-4 py-2 bg-[#0F172A] text-white text-xs font-bold rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
        >
          Return to Member Directory
        </button>
      </div>
    );
  }

  // Derived helpers
  const initials = `${member.firstName?.[0] || ''}${member.lastName?.[0] || ''}`.toUpperCase();
  const activeMembership = member.memberships.find((m) => m.status === 'active' || m.status === 'frozen');
  const memberInvoices = member.invoices || [];
  const allFreezePeriods = member.memberships.flatMap((m) =>
    (m.freezePeriods || []).map((fp) => ({
      ...fp,
      membershipCode: m.membershipCode,
      planNameSnapshot: m.planNameSnapshot,
    }))
  );

  // History tab filtered datasets
  const historyTerm = historySearch.trim().toLowerCase();
  const filteredHistoryMemberships = member.memberships.filter((mem) => {
    const paidSum = (mem.payments || [])
      .filter((p) => p.status === 'successful')
      .reduce((sum, p) => sum + Number(p.amount), 0);
    const finalAmt = Number(mem.finalAmount);
    const payStatus =
      paidSum >= finalAmt && finalAmt > 0
        ? 'PAID'
        : paidSum > 0
        ? 'PARTIAL'
        : 'PENDING';

    const matchesStatus =
      historyStatusFilter === 'ALL' ||
      mem.status.toUpperCase() === historyStatusFilter ||
      payStatus === historyStatusFilter;

    const matchesSearch =
      !historyTerm ||
      [mem.membershipCode, mem.planNameSnapshot, mem.schemeNameSnapshot || '']
        .some((v) => v.toLowerCase().includes(historyTerm));

    return matchesStatus && matchesSearch;
  });

  const filteredHistoryInvoices = memberInvoices.filter((inv) => {
    const matchesStatus =
      historyStatusFilter === 'ALL' ||
      inv.effectiveStatus.toUpperCase() === historyStatusFilter ||
      (historyStatusFilter === 'PARTIAL' && inv.effectiveStatus === 'PARTIALLY_PAID') ||
      (historyStatusFilter === 'PENDING' && inv.outstandingAmount > 0);

    const matchesSearch =
      !historyTerm ||
      [
        inv.invoiceNumber,
        inv.membership?.membershipCode || '',
        inv.membership?.planNameSnapshot || '',
      ].some((v) => v.toLowerCase().includes(historyTerm));

    return matchesStatus && matchesSearch;
  });

  const filteredHistoryPayments = member.payments.filter((pay) => {
    const matchesStatus =
      historyStatusFilter === 'ALL' ||
      (historyStatusFilter === 'PAID' && pay.status === 'successful') ||
      pay.status.toUpperCase() === historyStatusFilter;

    const matchesSearch =
      !historyTerm ||
      [
        pay.receiptNumber,
        pay.paymentMethod,
        pay.transactionReference || '',
        pay.membership?.planNameSnapshot || '',
        pay.membership?.membershipCode || '',
      ].some((v) => v.toLowerCase().includes(historyTerm));

    return matchesStatus && matchesSearch;
  });

  const totalBilledValue =
    memberInvoices.length > 0
      ? memberInvoices
          .filter((i) => i.effectiveStatus !== 'CANCELLED' && i.effectiveStatus !== 'VOID')
          .reduce((sum, i) => sum + Number(i.totalAmount || 0), 0)
      : member.memberships.reduce((sum, m) => sum + Number(m.finalAmount || 0), 0);

  // Build Activity Timeline items (matching reference ERP Activity feed)
  const formatTimelineItem = (event: TimelineItem): ActivityTimelineItem => {
    const actor = event.user?.fullName || 'Staff / System';
    const actionKey = event.action.toLowerCase();
    const nv = event.newValues || {};
    const ov = event.oldValues || {};

    let title = event.action
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    let detail = `By ${actor}`;
    let icon: React.ReactNode = <Edit2 className="h-3.5 w-3.5" />;
    let tone = 'bg-blue-600';

    if (actionKey.includes('create_member') || actionKey.includes('register')) {
      title = 'Member profile registered';
      detail = `${nv.memberCode ? `ID ${nv.memberCode} · ` : ''}By ${actor}`;
      icon = <UserCheck className="h-3.5 w-3.5" />;
      tone = 'bg-slate-900';
    } else if (actionKey.includes('activate_member') || actionKey.includes('restore_member')) {
      title = actionKey.includes('restore') ? 'Member restored' : 'Member activated';
      detail = ov.status
        ? `Changed from "${ov.status}" to "${nv.status || 'active'}" · By ${actor}`
        : `Updated to "active" · By ${actor}`;
      icon = <CheckCircle2 className="h-3.5 w-3.5" />;
      tone = 'bg-emerald-600';
    } else if (actionKey.includes('deactivate_member') || actionKey.includes('archive_member')) {
      title = actionKey.includes('archive') ? 'Member archived' : 'Member deactivated';
      detail = ov.status
        ? `Changed from "${ov.status}" to "${nv.status || 'inactive'}" · By ${actor}`
        : `Updated status · By ${actor}`;
      icon = <AlertCircle className="h-3.5 w-3.5" />;
      tone = 'bg-rose-600';
    } else if (actionKey.includes('freeze')) {
      title = actionKey.includes('unfreeze') ? 'Membership unfrozen' : 'Membership frozen';
      detail = `${nv.reason ? `${nv.reason} · ` : ''}By ${actor}`;
      icon = <Snowflake className="h-3.5 w-3.5" />;
      tone = 'bg-sky-500';
    } else if (actionKey.includes('membership') || actionKey.includes('plan')) {
      title = actionKey.includes('renew')
        ? 'Membership renewed'
        : actionKey.includes('change')
        ? 'Membership plan changed'
        : 'Membership assigned';
      const planLabel = nv.planName || nv.plan || nv.planNameSnapshot;
      detail = `${planLabel ? `Plan: ${planLabel} · ` : ''}${
        nv.finalAmount ? `₹${Number(nv.finalAmount).toLocaleString('en-IN')} · ` : ''
      }By ${actor}`;
      icon = <Dumbbell className="h-3.5 w-3.5" />;
      tone = 'bg-emerald-600';
    } else if (actionKey.includes('payment')) {
      title = 'Payment recorded';
      detail = `${nv.amount ? `₹${Number(nv.amount).toLocaleString('en-IN')}` : 'Payment'}${
        nv.paymentMethod ? ` (${String(nv.paymentMethod).toUpperCase()})` : ''
      } · By ${actor}`;
      icon = <Receipt className="h-3.5 w-3.5" />;
      tone = 'bg-violet-600';
    } else if (actionKey.includes('attendance')) {
      title = 'Attendance marked';
      detail = `${nv.method ? `Via ${nv.method} · ` : ''}By ${actor}`;
      icon = <Clock className="h-3.5 w-3.5" />;
      tone = 'bg-amber-500';
    } else if (ov.status && nv.status && ov.status !== nv.status) {
      detail = `Changed from "${ov.status}" to "${nv.status}" · By ${actor}`;
    }

    return {
      id: event.id,
      title,
      detail,
      date: event.createdAt,
      icon,
      tone,
    };
  };

  const activityItems: ActivityTimelineItem[] = [
    ...member.timeline.map(formatTimelineItem),
    {
      id: 'system-opened',
      icon: <Phone className="h-3.5 w-3.5" />,
      tone: 'bg-sky-500',
      title: `Member profile opened for ${member.fullName}`,
      detail: `Mobile ${member.phone} · Email ${member.email || '—'}`,
      date: member.updatedAt || member.createdAt,
    },
    {
      id: 'system-membership',
      icon: <Dumbbell className="h-3.5 w-3.5" />,
      tone: 'bg-emerald-500',
      title: activeMembership
        ? `Current plan: ${activeMembership.planNameSnapshot}`
        : 'Membership plan pending',
      detail: activeMembership
        ? `Valid till ${new Date(activeMembership.endDate).toLocaleDateString('en-GB')} · Paid ₹${member.summary.totalPayments.toLocaleString('en-IN')}`
        : 'Assign a membership plan from the Membership tab',
      date: member.createdAt,
    },
    {
      id: 'system-fitness',
      icon: <ShieldCheck className="h-3.5 w-3.5" />,
      tone: 'bg-slate-900',
      title:
        member.fitnessGoal || member.emergencyContactName
          ? 'Fitness & emergency profile available'
          : 'Fitness & emergency details pending',
      detail:
        [member.fitnessGoal, member.emergencyContactName].filter(Boolean).join(' · ') ||
        'Add fitness goals or emergency contact from Edit Profile',
      date: member.createdAt,
    },
    {
      id: 'system-created',
      icon: <UserCheck className="h-3.5 w-3.5 text-slate-700" />,
      tone: 'bg-slate-200 text-slate-700',
      title: `${member.fullName} was added to members`,
      detail:
        [member.city, member.state].filter(Boolean).join(', ') || 'Location details pending',
      date: member.createdAt,
    },
  ];

  // Age calculation
  const computeAge = (dobString?: string | null) => {
    if (!dobString) return 'N/A';
    const dob = new Date(dobString);
    const diffMs = Date.now() - dob.getTime();
    const ageDt = new Date(diffMs);
    return Math.abs(ageDt.getUTCFullYear() - 1970);
  };

  // Remaining days calculation
  const computeRemainingDays = (endDateStr?: string) => {
    if (!endDateStr) return 0;
    const end = new Date(endDateStr);
    const now = new Date();
    const diff = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(0, diff);
  };

  // Filter attendance records
  const filteredAttendance = member.attendance.filter((rec) => {
    if (attendanceFilter === 'all') return true;
    const d = new Date(rec.checkInAt);
    const now = new Date();
    if (attendanceFilter === 'today') {
      return d.toDateString() === now.toDateString();
    }
    if (attendanceFilter === 'this_week') {
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(now.getDate() - 7);
      return d >= oneWeekAgo;
    }
    if (attendanceFilter === 'this_month') {
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* =========================================================================
          SECTION A: TOP HEADER
      ========================================================================= */}
      <div className="space-y-4">
        {/* Breadcrumb & Navigation */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <Breadcrumbs
            items={[
              { label: 'Members', to: '/members' },
              { label: member.fullName, badge: member.memberCode },
            ]}
          />

          <div className="flex items-center space-x-2">
            <button
              onClick={() => navigate('/members')}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#84909D] hover:text-[#303943] transition-colors cursor-pointer shadow-xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <button
              onClick={() => navigate(`/memberships/new?memberId=${member.id}`)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-[#346CB0] hover:bg-blue-600 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Dumbbell className="w-3.5 h-3.5 text-blue-200" />
              <span>+ Assign Membership</span>
            </button>
            <button
              onClick={() => navigate(`/members/${member.id}/edit`)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5 text-blue-300" />
              <span>Edit Profile</span>
            </button>
          </div>
        </div>

        {/* Top Summary Card Banner */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            {/* Identity line */}
            <div className="flex items-center space-x-4">
              {member.profileImage ? (
                <img
                  src={member.profileImage}
                  alt={member.fullName}
                  className="w-14 h-14 rounded-2xl object-cover shadow-sm border border-slate-300/40"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#303943] to-[#1E293B] text-white flex items-center justify-center font-extrabold text-xl shadow-sm border border-slate-300/40">
                  {initials}
                </div>
              )}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold text-[#303943] tracking-tight">{member.fullName}</h1>
                  <span className="px-2.5 py-0.5 rounded-md bg-[#EBF3FB] text-[#346CB0] font-mono text-xs font-bold border border-blue-200/80">
                    {member.memberCode}
                  </span>
                  <StatusBadge status={member.status} />
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#84909D]">
                  <span className="flex items-center space-x-1">
                    <Building2 className="w-3.5 h-3.5 text-[#346CB0]" />
                    <span className="font-semibold text-slate-700">{member.gym?.name || 'IronPulse Fitness Club - Main Branch'}</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>Joined: {new Date(member.joiningDate || member.createdAt).toLocaleDateString('en-GB')}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* 4 Top Metric Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-center sm:text-left">
                <span className="block text-[11px] font-semibold text-[#84909D] uppercase tracking-wider">Total Plans</span>
                <span className="text-base font-extrabold text-[#303943]">{member.summary.totalMemberships}</span>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/60 text-center sm:text-left">
                <span className="block text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Active Plans</span>
                <span className="text-base font-extrabold text-emerald-800">{member.summary.activeMemberships}</span>
              </div>
              <div className="px-3.5 py-2.5 rounded-xl bg-blue-50/60 border border-blue-200/60 text-center sm:text-left">
                <span className="block text-[11px] font-semibold text-blue-700 uppercase tracking-wider">Total Paid</span>
                <span className="text-base font-extrabold text-blue-900">₹{member.summary.totalPayments.toLocaleString('en-IN')}</span>
              </div>
              <div className={`px-3.5 py-2.5 rounded-xl text-center sm:text-left ${
                member.summary.pendingAmount > 0
                  ? 'bg-amber-50/70 border border-amber-200/80 text-amber-900'
                  : 'bg-slate-50 border border-slate-200/70 text-[#303943]'
              }`}>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#84909D]">Pending Dues</span>
                <span className={`text-base font-extrabold ${member.summary.pendingAmount > 0 ? 'text-amber-700' : 'text-slate-600'}`}>
                  ₹{member.summary.pendingAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          MAIN WORKSPACE: LEFT SUMMARY SIDEBAR + RIGHT TABBED CONTENT
      ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* =====================================================================
            SECTION B: LEFT SIDEBAR – MEMBER SUMMARY
        ===================================================================== */}
        <div className="lg:col-span-4 space-y-5">
          {/* Main Profile Summary Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-5">
            {/* Avatar & Quick Badges */}
            <div className="flex flex-col items-center text-center space-y-3 pb-4 border-b border-slate-100">
              {member.profileImage ? (
                <img
                  src={member.profileImage}
                  alt={member.fullName}
                  className="w-20 h-20 rounded-3xl object-cover shadow-md border-2 border-white"
                />
              ) : (
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-[#1E293B] to-[#346CB0] text-white flex items-center justify-center font-extrabold text-2xl shadow-md border-2 border-white">
                  {initials}
                </div>
              )}
              <div>
                <h2 className="text-lg font-bold text-[#303943]">{member.fullName}</h2>
                <div className="flex items-center justify-center space-x-2 mt-1">
                  <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {member.memberCode}
                  </span>
                  <StatusBadge status={member.status} />
                </div>
              </div>

              {/* Quick Communication Actions */}
              <div className="flex items-center space-x-2 pt-2">
                <a
                  href={`tel:${member.phone}`}
                  title="Call Member"
                  className="w-8 h-8 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#346CB0] flex items-center justify-center transition-colors border border-blue-200/60"
                >
                  <Phone className="w-3.5 h-3.5" />
                </a>
                <a
                  href={`https://wa.me/${member.phone.replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  title="WhatsApp"
                  className="w-8 h-8 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 flex items-center justify-center transition-colors border border-emerald-200/60"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                </a>
                {member.email && (
                  <a
                    href={`mailto:${member.email}`}
                    title="Send Email"
                    className="w-8 h-8 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 flex items-center justify-center transition-colors border border-purple-200/60"
                  >
                    <Mail className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            {/* Quick Contact & Personal Info Details */}
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-100/70">
                <span className="text-[#84909D] font-medium flex items-center space-x-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>Mobile:</span>
                </span>
                <span className="font-bold text-[#303943]">{member.phone}</span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-100/70">
                <span className="text-[#84909D] font-medium flex items-center space-x-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>Email:</span>
                </span>
                <span className="font-semibold text-slate-700 truncate max-w-[180px] text-right" title={member.email || '-'}>
                  {member.email || '-'}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-100/70">
                <span className="text-[#84909D] font-medium flex items-center space-x-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>City:</span>
                </span>
                <span className="font-semibold text-slate-700">{member.city || 'Sendhwa'}</span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-100/70">
                <span className="text-[#84909D] font-medium flex items-center space-x-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>Gender:</span>
                </span>
                <span className="font-semibold text-slate-700 capitalize">{member.gender || 'Not specified'}</span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-100/70">
                <span className="text-[#84909D] font-medium flex items-center space-x-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Joined Date:</span>
                </span>
                <span className="font-semibold text-slate-700">{new Date(member.joiningDate || member.createdAt).toLocaleDateString('en-GB')}</span>
              </div>

              <div className="flex items-center justify-between py-1">
                <span className="text-[#84909D] font-medium flex items-center space-x-1.5">
                  <Dumbbell className="w-3.5 h-3.5 text-[#346CB0]" />
                  <span>Current Plan:</span>
                </span>
                <span className="font-bold text-[#346CB0]">
                  {activeMembership ? activeMembership.planNameSnapshot : 'No active plan'}
                </span>
              </div>
            </div>

            {/* Mini Statistic Cards */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/60 text-center">
                <span className="block text-[10px] font-semibold text-[#84909D] uppercase">Plans</span>
                <span className="text-sm font-bold text-[#303943]">{member.summary.totalMemberships}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-blue-50/50 border border-blue-200/60 text-center">
                <span className="block text-[10px] font-semibold text-blue-700 uppercase">Paid</span>
                <span className="text-sm font-bold text-blue-900">₹{member.summary.totalPayments.toLocaleString('en-IN')}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50/50 border border-amber-200/60 text-center">
                <span className="block text-[10px] font-semibold text-amber-700 uppercase">Pending</span>
                <span className="text-sm font-bold text-amber-900">₹{member.summary.pendingAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Member Tags */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <span className="text-[11px] font-bold text-[#84909D] uppercase tracking-wider flex items-center space-x-1">
                <Tag className="w-3 h-3 text-[#346CB0]" />
                <span>Member Tags</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(member.tags && member.tags.length > 0 ? member.tags : ['General Member', 'Regular']).map((tag, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-800 border border-blue-200/60 text-[11px] font-medium"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Important Member Notes */}
            {member.notes && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="text-[11px] font-bold text-[#84909D] uppercase tracking-wider flex items-center space-x-1">
                  <FileText className="w-3 h-3 text-amber-600" />
                  <span>Important Notes</span>
                </span>
                <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/80 text-xs text-amber-900 italic leading-relaxed">
                  "{member.notes}"
                </div>
              </div>
            )}
          </div>
        </div>

        {/* =====================================================================
            SECTION C: RIGHT SECTION – MEMBER INFORMATION (5 TABS)
        ===================================================================== */}
        <div className="lg:col-span-8 space-y-5">
          {/* Navigation Tab Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-1.5 shadow-xs flex items-center space-x-1 overflow-x-auto">
            <button
              onClick={() => setActiveTab('profile')}
              className={`flex-1 min-w-[110px] inline-flex items-center justify-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-[#0F172A] text-white shadow-xs'
                  : 'text-[#84909D] hover:text-[#303943] hover:bg-slate-50'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>1. Profile</span>
            </button>

            <button
              onClick={() => setActiveTab('membership')}
              className={`flex-1 min-w-[110px] inline-flex items-center justify-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'membership'
                  ? 'bg-[#0F172A] text-white shadow-xs'
                  : 'text-[#84909D] hover:text-[#303943] hover:bg-slate-50'
              }`}
            >
              <Dumbbell className="w-4 h-4" />
              <span>2. Membership</span>
            </button>

            <button
              onClick={() => setActiveTab('payments')}
              className={`flex-1 min-w-[110px] inline-flex items-center justify-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'payments'
                  ? 'bg-[#0F172A] text-white shadow-xs'
                  : 'text-[#84909D] hover:text-[#303943] hover:bg-slate-50'
              }`}
            >
              <Receipt className="w-4 h-4" />
              <span>3. Payments</span>
            </button>

            <button
              onClick={() => setActiveTab('attendance')}
              className={`flex-1 min-w-[110px] inline-flex items-center justify-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'attendance'
                  ? 'bg-[#0F172A] text-white shadow-xs'
                  : 'text-[#84909D] hover:text-[#303943] hover:bg-slate-50'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>4. Attendance</span>
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={`flex-1 min-w-[110px] inline-flex items-center justify-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-[#0F172A] text-white shadow-xs'
                  : 'text-[#84909D] hover:text-[#303943] hover:bg-slate-50'
              }`}
            >
              <History className="w-4 h-4" />
              <span>5. History</span>
            </button>
          </div>

          {/* TAB 1: PROFILE TAB (5 NUMBERED SECTIONS WITH BORDERED CARDS) */}
          {activeTab === 'profile' && (
            <div className="space-y-5">
              {/* Section 1: Personal Details */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-[#346CB0] flex items-center justify-center font-bold text-xs">
                      1
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">Personal Details</h3>
                  </div>
                  <span className="text-[11px] text-[#84909D] font-medium">Core Member Information</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Full Name</span>
                    <span className="text-xs font-bold text-[#303943]">{member.fullName}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Member Code</span>
                    <span className="text-xs font-bold text-[#346CB0] font-mono">{member.memberCode}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Gender</span>
                    <span className="text-xs font-bold text-[#303943] capitalize">{member.gender || 'Not specified'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Date of Birth</span>
                    <span className="text-xs font-bold text-[#303943]">
                      {member.dateOfBirth ? new Date(member.dateOfBirth).toLocaleDateString('en-GB') : 'Not set'}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Age</span>
                    <span className="text-xs font-bold text-[#303943]">{computeAge(member.dateOfBirth)} Years</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Blood Group</span>
                    <span className="text-xs font-bold text-rose-700">{member.bloodGroup || 'O+'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Primary Mobile</span>
                    <span className="text-xs font-bold text-[#303943]">{member.phone}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Email Address</span>
                    <span className="text-xs font-bold text-[#303943] truncate block" title={member.email || '-'}>
                      {member.email || 'None'}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Joining Date</span>
                    <span className="text-xs font-bold text-[#303943]">{new Date(member.joiningDate || member.createdAt).toLocaleDateString('en-GB')}</span>
                  </div>
                </div>
              </div>

              {/* Section 2: Contact Details */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-[#346CB0] flex items-center justify-center font-bold text-xs">
                      2
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">Contact Details</h3>
                  </div>
                  <span className="text-[11px] text-[#84909D] font-medium">Communication & Address</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Primary Mobile</span>
                    <span className="text-xs font-bold text-[#303943]">{member.phone}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Alternate Mobile</span>
                    <span className="text-xs font-bold text-[#303943]">{member.alternatePhone || 'None'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Email</span>
                    <span className="text-xs font-bold text-[#303943] truncate block">{member.email || 'None'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 col-span-2">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Residential Address</span>
                    <span className="text-xs font-bold text-[#303943]">{member.address || 'Flat 402, Royal Residency, MG Road'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">City</span>
                    <span className="text-xs font-bold text-[#303943]">{member.city || 'Sendhwa'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">State</span>
                    <span className="text-xs font-bold text-[#303943]">{member.state || 'Madhya Pradesh'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">PIN Code</span>
                    <span className="text-xs font-bold text-[#303943]">{member.pincode || '452001'}</span>
                  </div>
                </div>
              </div>

              {/* Section 3: Emergency Contact */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-[#346CB0] flex items-center justify-center font-bold text-xs">
                      3
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">Emergency Contact</h3>
                  </div>
                  <span className="text-[11px] text-[#84909D] font-medium">Point of Contact in Emergency</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Contact Person Name</span>
                    <span className="text-xs font-bold text-[#303943]">{member.emergencyContactName || 'Rajesh Sharma'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Relationship</span>
                    <span className="text-xs font-bold text-[#303943]">{member.emergencyContactRelation || 'Spouse / Parent'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Contact Phone Number</span>
                    <span className="text-xs font-bold text-[#303943]">{member.emergencyContactPhone || '9876543210'}</span>
                  </div>
                </div>
              </div>

              {/* Section 4: Health & Fitness Information */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-[#346CB0] flex items-center justify-center font-bold text-xs">
                      4
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">Health & Fitness Information</h3>
                  </div>
                  <span className="text-[11px] text-[#84909D] font-medium">Physical Metrics & Goals</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Height</span>
                    <span className="text-xs font-bold text-[#303943]">{member.height || '175 cm'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Current Weight</span>
                    <span className="text-xs font-bold text-[#303943]">{member.weight || '74 kg'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Fitness Goal</span>
                    <span className="text-xs font-bold text-[#346CB0]">{member.fitnessGoal || 'Muscle Gain & Strength'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Medical Conditions</span>
                    <span className="text-xs font-bold text-[#303943]">{member.medicalConditions || 'None reported'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Existing Injuries</span>
                    <span className="text-xs font-bold text-[#303943]">{member.injuries || 'None'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Allergies</span>
                    <span className="text-xs font-bold text-[#303943]">{member.allergies || 'None'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50 col-span-2 sm:col-span-3">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Fitness Experience</span>
                    <span className="text-xs font-bold text-[#303943]">{member.fitnessExperience || 'Intermediate (1-2 years)'}</span>
                  </div>
                </div>
              </div>

              {/* Section 5: Additional Information */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-[#346CB0] flex items-center justify-center font-bold text-xs">
                      5
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">Additional Information</h3>
                  </div>
                  <span className="text-[11px] text-[#84909D] font-medium">Referral & Audit Logs</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Referred By</span>
                    <span className="text-xs font-bold text-[#303943]">{member.referredBy || 'Direct Walk-in'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Joining Source</span>
                    <span className="text-xs font-bold text-[#303943]">{member.source || 'Walk-in'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Created By</span>
                    <span className="text-xs font-bold text-[#303943]">{member.createdBy?.fullName || 'System Admin'}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Created At</span>
                    <span className="text-xs font-bold text-[#303943]">{new Date(member.createdAt).toLocaleString('en-GB')}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Last Updated At</span>
                    <span className="text-xs font-bold text-[#303943]">{new Date(member.updatedAt).toLocaleString('en-GB')}</span>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">Member Notes</span>
                    <span className="text-xs font-bold text-[#303943] truncate block">{member.notes || 'No extra notes'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MEMBERSHIP TAB */}
          {activeTab === 'membership' && (
            <div className="space-y-5">
              {/* Active / Frozen Plan Banner */}
              <div className={`text-white rounded-2xl p-6 shadow-md border ${
                activeMembership?.status === 'frozen'
                  ? 'bg-gradient-to-r from-[#0F2B48] to-[#1E4976] border-cyan-700/60'
                  : 'bg-gradient-to-r from-[#0F172A] to-[#1E293B] border-slate-700'
              }`}>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center space-x-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                        Current Subscription
                      </span>
                      {activeMembership?.status === 'frozen' ? (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-400/40 text-[10px] font-bold uppercase tracking-wider">
                          <Snowflake className="w-3 h-3 animate-pulse" />
                          <span>Membership Frozen</span>
                        </span>
                      ) : activeMembership ? (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold uppercase tracking-wider">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Active</span>
                        </span>
                      ) : null}
                    </div>

                    <h3 className="text-xl font-extrabold text-white">
                      {activeMembership ? activeMembership.planNameSnapshot : 'No Active Membership'}
                    </h3>

                    {activeMembership ? (
                      <div className="space-y-0.5 text-xs text-slate-300">
                        <p>
                          Code: <strong className="font-mono text-blue-200">{activeMembership.membershipCode}</strong> &bull; Valid from{' '}
                          {new Date(activeMembership.startDate).toLocaleDateString('en-GB')} to{' '}
                          {new Date(activeMembership.endDate).toLocaleDateString('en-GB')}
                          {activeMembership.freezeDays ? (
                            <span className="ml-1.5 text-cyan-300 font-semibold">
                              (+{activeMembership.freezeDays} days freeze extension)
                            </span>
                          ) : null}
                        </p>
                        {activeMembership.schemeNameSnapshot && (
                          <p className="text-[11px] text-emerald-300 font-medium">
                            Purchased under scheme: <strong>{activeMembership.schemeNameSnapshot}</strong> ({activeMembership.schemeCodeSnapshot})
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">
                        This member does not have an active gym plan. Enroll in a new package or renew below.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {activeMembership && activeMembership.status === 'active' && (
                      <div className="px-4 py-2 rounded-xl bg-white/10 backdrop-blur-sm border border-white/20 text-center">
                        <span className="block text-[10px] font-semibold text-slate-300 uppercase">Remaining</span>
                        <span className="text-base font-extrabold text-emerald-400">
                          {computeRemainingDays(activeMembership.endDate)} Days Left
                        </span>
                      </div>
                    )}

                    {/* Action buttons on active/frozen membership */}
                    {activeMembership?.status === 'frozen' ? (
                      <button
                        onClick={() => {
                          setUnfreezeMembershipId(activeMembership.id);
                          setUnfreezeReason('Member resumed workout');
                          setIsUnfreezeModalOpen(true);
                        }}
                        className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                      >
                        <Snowflake className="w-4 h-4" />
                        <span>Unfreeze Membership</span>
                      </button>
                    ) : activeMembership ? (
                      <>
                        <button
                          onClick={() => {
                            setRenewForm({
                              membershipId: activeMembership.id,
                              planId: activeMembership.plan?.id || plans[0]?.id || '',
                              renewalPolicy: 'after_expiry',
                              startDate: new Date(activeMembership.endDate).toISOString().slice(0, 10),
                              discountAmount: 0,
                              manualDiscountAmount: 0,
                              finalAmount: Number(activeMembership.planPriceSnapshot || 0),
                              initialPaymentAmount: Number(activeMembership.planPriceSnapshot || 0),
                              initialPaymentMethod: 'upi',
                              paymentReference: '',
                              notes: `Renewed from ${activeMembership.membershipCode}`,
                            });
                            setIsRenewModalOpen(true);
                          }}
                          className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-[#346CB0] hover:bg-blue-600 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Renew</span>
                        </button>

                        <button
                          onClick={() => {
                            setChangePlanForm({
                              membershipId: activeMembership.id,
                              newPlanId: plans.find((p) => p.id !== activeMembership.plan?.id)?.id || plans[0]?.id || '',
                              effectiveDate: new Date().toISOString().slice(0, 10),
                              adjustmentAmount: 0,
                              paymentMethod: 'upi',
                              paymentReference: '',
                              notes: `Plan changed from ${activeMembership.planNameSnapshot}`,
                            });
                            setIsChangePlanModalOpen(true);
                          }}
                          className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          <span>Change Plan</span>
                        </button>

                        <button
                          onClick={() => {
                            setFreezeForm({
                              membershipId: activeMembership.id,
                              startDate: new Date().toISOString().slice(0, 10),
                              endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
                              reason: 'Medical recovery / Temporary travel',
                            });
                            setIsFreezeModalOpen(true);
                          }}
                          className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                        >
                          <Snowflake className="w-3.5 h-3.5 text-cyan-300" />
                          <span>Freeze</span>
                        </button>
                      </>
                    ) : null}

                    {/* Master Enrollment Page shortcut */}
                    <button
                      onClick={() => navigate(`/memberships/enroll?memberId=${member.id}`)}
                      className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl border border-white/30 bg-white/10 hover:bg-white/20 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>+ Full Enrollment</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Membership History Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/60 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#303943]">Membership History & Records</h3>
                    <span className="text-[11px] text-[#84909D]">
                      Immutable snapshot records with freeze logs and applied schemes
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
                    Total: {member.memberships.length}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50/80 text-[#84909D] font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                        <th className="py-3 px-4 border-r border-slate-200">ID / Code</th>
                        <th className="py-3 px-4 border-r border-slate-200">Plan Name</th>
                        <th className="py-3 px-4 border-r border-slate-200">Validity Period</th>
                        <th className="py-3 px-4 border-r border-slate-200">Original (₹)</th>
                        <th className="py-3 px-4 border-r border-slate-200">Scheme / Discount</th>
                        <th className="py-3 px-4 border-r border-slate-200">Final (₹)</th>
                        <th className="py-3 px-4 border-r border-slate-200">Status</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-[#303943]">
                      {member.memberships.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-xs text-[#84909D]">
                            No membership records found.
                          </td>
                        </tr>
                      ) : (
                        member.memberships.map((mem) => {
                          const isExpired = mem.status === 'expired' || new Date(mem.endDate) < new Date();
                          const isFrozen = mem.status === 'frozen';
                          const hasFreezeHistory = mem.freezePeriods && mem.freezePeriods.length > 0;
                          const isFreezeExpanded = expandedFreezeMembershipIds.includes(mem.id);

                          return (
                            <React.Fragment key={mem.id}>
                              <tr className="hover:bg-slate-50/60 transition-colors">
                                <td className="py-3 px-4 font-mono font-bold text-[#346CB0] border-r border-slate-200/60">
                                  {mem.membershipCode}
                                </td>
                                <td className="py-3 px-4 font-bold text-[#303943] border-r border-slate-200/60">
                                  <div>
                                    <p>{mem.planNameSnapshot}</p>
                                    {mem.schemeNameSnapshot && (
                                      <span className="inline-flex items-center space-x-1 px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 text-[10px] font-bold mt-0.5">
                                        <Tag className="w-2.5 h-2.5" />
                                        <span>{mem.schemeCodeSnapshot || mem.schemeNameSnapshot}</span>
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-3 px-4 border-r border-slate-200/60">
                                  <div>
                                    <p className="font-semibold">
                                      {new Date(mem.startDate).toLocaleDateString('en-GB')} &ndash;{' '}
                                      {new Date(mem.endDate).toLocaleDateString('en-GB')}
                                    </p>
                                    {mem.freezeDays ? (
                                      <span className="text-[10px] text-cyan-700 font-bold">
                                        +{mem.freezeDays}d freeze extension
                                      </span>
                                    ) : null}
                                  </div>
                                </td>
                                <td className="py-3 px-4 border-r border-slate-200/60">
                                  ₹{Number(mem.planPriceSnapshot).toLocaleString('en-IN')}
                                </td>
                                <td className="py-3 px-4 text-rose-600 border-r border-slate-200/60">
                                  {Number(mem.discountAmount) > 0 ? (
                                    <div>
                                      <p className="font-bold">-₹{Number(mem.discountAmount).toLocaleString('en-IN')}</p>
                                      {mem.schemeDiscountAmount ? (
                                        <span className="text-[10px] text-slate-500">
                                          Scheme: ₹{mem.schemeDiscountAmount}
                                        </span>
                                      ) : null}
                                    </div>
                                  ) : (
                                    '₹0'
                                  )}
                                </td>
                                <td className="py-3 px-4 font-bold border-r border-slate-200/60">
                                  ₹{Number(mem.finalAmount).toLocaleString('en-IN')}
                                </td>
                                <td className="py-3 px-4 border-r border-slate-200/60">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      isFrozen
                                        ? 'bg-cyan-50 text-cyan-700 border border-cyan-200'
                                        : mem.status === 'cancelled'
                                        ? 'bg-slate-100 text-slate-600 border border-slate-200'
                                        : isExpired
                                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    }`}
                                  >
                                    {isFrozen
                                      ? 'Frozen'
                                      : mem.status === 'cancelled'
                                      ? 'Changed / Superseded'
                                      : isExpired
                                      ? 'Expired'
                                      : 'Active'}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-center">
                                  <div className="flex items-center justify-center space-x-2">
                                    {isFrozen ? (
                                      <button
                                        onClick={() => {
                                          setUnfreezeMembershipId(mem.id);
                                          setUnfreezeReason('Member resumed workout');
                                          setIsUnfreezeModalOpen(true);
                                        }}
                                        className="text-xs font-bold text-cyan-700 hover:underline cursor-pointer flex items-center space-x-1"
                                      >
                                        <Snowflake className="w-3 h-3" />
                                        <span>Unfreeze</span>
                                      </button>
                                    ) : mem.status === 'active' ? (
                                      <>
                                        <button
                                          onClick={() => {
                                            setRenewForm({
                                              membershipId: mem.id,
                                              planId: mem.plan?.id || plans[0]?.id || '',
                                              renewalPolicy: 'after_expiry',
                                              startDate: new Date(mem.endDate).toISOString().slice(0, 10),
                                              discountAmount: 0,
                                              manualDiscountAmount: 0,
                                              finalAmount: Number(mem.finalAmount),
                                              initialPaymentAmount: Number(mem.finalAmount),
                                              initialPaymentMethod: 'upi',
                                              paymentReference: '',
                                              notes: `Renewed from ${mem.membershipCode}`,
                                            });
                                            setIsRenewModalOpen(true);
                                          }}
                                          className="text-xs font-bold text-[#346CB0] hover:underline cursor-pointer"
                                        >
                                          Renew
                                        </button>
                                        <span className="text-slate-300">&bull;</span>
                                        <button
                                          onClick={() => {
                                            setFreezeForm({
                                              membershipId: mem.id,
                                              startDate: new Date().toISOString().slice(0, 10),
                                              endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
                                              reason: 'Medical recovery / Temporary travel',
                                            });
                                            setIsFreezeModalOpen(true);
                                          }}
                                          className="text-xs font-bold text-slate-600 hover:text-[#346CB0] hover:underline cursor-pointer"
                                        >
                                          Freeze
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        onClick={() => {
                                          setRenewForm({
                                            membershipId: mem.id,
                                            planId: mem.plan?.id || plans[0]?.id || '',
                                            renewalPolicy: 'immediately',
                                            startDate: new Date().toISOString().slice(0, 10),
                                            discountAmount: 0,
                                            manualDiscountAmount: 0,
                                            finalAmount: Number(mem.finalAmount),
                                            initialPaymentAmount: Number(mem.finalAmount),
                                            initialPaymentMethod: 'upi',
                                            paymentReference: '',
                                            notes: `Renewed from ${mem.membershipCode}`,
                                          });
                                          setIsRenewModalOpen(true);
                                        }}
                                        className="text-xs font-bold text-[#346CB0] hover:underline cursor-pointer"
                                      >
                                        Re-activate
                                      </button>
                                    )}

                                    {hasFreezeHistory && (
                                      <button
                                        onClick={() => toggleFreezeHistory(mem.id)}
                                        title="View Freeze History"
                                        className="p-1 text-slate-400 hover:text-cyan-700 cursor-pointer ml-1"
                                      >
                                        {isFreezeExpanded ? (
                                          <ChevronUp className="w-3.5 h-3.5" />
                                        ) : (
                                          <ChevronDown className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>

                              {/* Nested Freeze History Accordion */}
                              {hasFreezeHistory && isFreezeExpanded && (
                                <tr className="bg-cyan-50/30">
                                  <td colSpan={8} className="p-3 pl-8 border-b border-cyan-100">
                                    <div className="space-y-1.5">
                                      <div className="flex items-center space-x-2 text-[11px] font-bold text-cyan-900">
                                        <Snowflake className="w-3.5 h-3.5 text-cyan-600" />
                                        <span>Freeze History for {mem.membershipCode}:</span>
                                      </div>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                                        {mem.freezePeriods?.map((fp) => (
                                          <div
                                            key={fp.id}
                                            className="p-2 rounded-lg bg-white border border-cyan-200 text-[11px] space-y-0.5"
                                          >
                                            <div className="flex items-center justify-between font-bold text-slate-700">
                                              <span>
                                                {new Date(fp.startDate).toLocaleDateString()} to{' '}
                                                {new Date(fp.endDate).toLocaleDateString()}
                                              </span>
                                              <span
                                                className={`px-1.5 py-0.2 rounded text-[9px] uppercase font-bold ${
                                                  fp.status === 'active'
                                                    ? 'bg-cyan-100 text-cyan-800'
                                                    : 'bg-slate-100 text-slate-600'
                                                }`}
                                              >
                                                {fp.status}
                                              </span>
                                            </div>
                                            {fp.reason && (
                                              <p className="text-[#84909D] italic">{fp.reason}</p>
                                            )}
                                            {fp.actualEndDate && (
                                              <p className="text-[10px] text-emerald-700 font-medium">
                                                Unfrozen on {new Date(fp.actualEndDate).toLocaleDateString()}
                                              </p>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PAYMENTS TAB */}
          {activeTab === 'payments' && (
            <div className="space-y-5">
              {/* Summary Metrics & Record Payment Action */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <span className="block text-[11px] font-semibold text-[#84909D] uppercase">Total Paid</span>
                  <span className="text-lg font-extrabold text-emerald-700">₹{member.summary.totalPayments.toLocaleString('en-IN')}</span>
                  {Boolean(member.summary.totalRefunded) && (
                    <span className="block text-[10px] font-semibold text-rose-600">
                      Refunded: ₹{Number(member.summary.totalRefunded).toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <span className="block text-[11px] font-semibold text-[#84909D] uppercase">Pending Amount</span>
                  <span className={`text-lg font-extrabold ${member.summary.pendingAmount > 0 ? 'text-amber-700' : 'text-slate-600'}`}>
                    ₹{member.summary.pendingAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <span className="block text-[11px] font-semibold text-[#84909D] uppercase">Invoices / Receipts</span>
                  <span className="text-lg font-extrabold text-[#303943]">
                    {member.invoices?.length || 0} Inv / {member.payments.length} Rec
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setActionError(null);
                      setIsPaymentModalOpen(true);
                    }}
                    className="flex-1 h-full py-3 px-3 rounded-2xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center space-x-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-emerald-400" />
                    <span>Quick Pay</span>
                  </button>
                  <button
                    onClick={() => navigate(`/payments/collect?memberId=${member.id}`)}
                    className="h-full py-3 px-3 rounded-2xl bg-[#346CB0] hover:bg-[#2b5992] text-white text-xs font-bold flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                    title="Open Full Payment Collection (Split & Multi-Invoice)"
                  >
                    <CreditCard className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Invoice History Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/60 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#303943]">Invoice History</h3>
                    <span className="text-[11px] text-[#84909D]">Membership &amp; billing invoices with historical snapshots</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-md bg-purple-50 text-[#644EA6] text-xs font-bold border border-purple-200">
                    Total: {member.invoices?.length || 0}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50/80 text-[#84909D] font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                        <th className="py-3 px-4 border-r border-slate-200">Invoice #</th>
                        <th className="py-3 px-4 border-r border-slate-200">Membership / Plan</th>
                        <th className="py-3 px-4 border-r border-slate-200">Issue / Due</th>
                        <th className="py-3 px-4 border-r border-slate-200">Total (₹)</th>
                        <th className="py-3 px-4 border-r border-slate-200">Paid (₹)</th>
                        <th className="py-3 px-4 border-r border-slate-200">Balance (₹)</th>
                        <th className="py-3 px-4 border-r border-slate-200">Status</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-[#303943]">
                      {!member.invoices || member.invoices.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-6 text-center text-xs text-[#84909D]">
                            No invoices found for this member.
                          </td>
                        </tr>
                      ) : (
                        member.invoices.map((inv) => (
                          <tr key={inv.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-3 px-4 font-mono font-bold text-[#346CB0] border-r border-slate-200/60">
                              <button
                                onClick={() => navigate(`/payments/invoices/${inv.id}`)}
                                className="hover:underline cursor-pointer"
                              >
                                {inv.invoiceNumber}
                              </button>
                            </td>
                            <td className="py-3 px-4 border-r border-slate-200/60">
                              {inv.membership?.planNameSnapshot || 'General Invoice'}
                            </td>
                            <td className="py-3 px-4 border-r border-slate-200/60">
                              {new Date(inv.issueDate).toLocaleDateString('en-GB')} /{' '}
                              <span className={inv.isOverdue ? 'text-rose-600 font-bold' : ''}>
                                {new Date(inv.dueDate).toLocaleDateString('en-GB')}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-bold border-r border-slate-200/60">
                              ₹{Number(inv.totalAmount).toLocaleString('en-IN')}
                            </td>
                            <td className="py-3 px-4 font-bold text-emerald-700 border-r border-slate-200/60">
                              ₹{Number(inv.paidAmount).toLocaleString('en-IN')}
                            </td>
                            <td className="py-3 px-4 font-bold text-amber-700 border-r border-slate-200/60">
                              ₹{Number(inv.outstandingAmount).toLocaleString('en-IN')}
                            </td>
                            <td className="py-3 px-4 border-r border-slate-200/60">
                              <StatusBadge status={inv.effectiveStatus} />
                            </td>
                            <td className="py-3 px-4 text-center space-x-2">
                              <button
                                onClick={() => navigate(`/payments/invoices/${inv.id}`)}
                                className="text-xs font-bold text-[#346CB0] hover:underline cursor-pointer"
                              >
                                View
                              </button>
                              {inv.outstandingAmount > 0 && inv.effectiveStatus !== 'CANCELLED' && (
                                <button
                                  onClick={() =>
                                    navigate(`/payments/collect?memberId=${member.id}&invoiceId=${inv.id}`)
                                  }
                                  className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                                >
                                  Pay
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Payments History Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/60 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#303943]">Payment Transactions</h3>
                    <span className="text-[11px] text-[#84909D]">Complete ledger of cash, UPI, and card receipts</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
                    Total: {member.payments.length}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50/80 text-[#84909D] font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                        <th className="py-3 px-4 border-r border-slate-200">Receipt #</th>
                        <th className="py-3 px-4 border-r border-slate-200">Membership</th>
                        <th className="py-3 px-4 border-r border-slate-200">Payment Date</th>
                        <th className="py-3 px-4 border-r border-slate-200">Method</th>
                        <th className="py-3 px-4 border-r border-slate-200">Amount (₹)</th>
                        <th className="py-3 px-4 border-r border-slate-200">Status</th>
                        <th className="py-3 px-4 border-r border-slate-200">Reference / Txn ID</th>
                        <th className="py-3 px-4 border-r border-slate-200">Received By</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-[#303943]">
                      {member.payments.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-xs text-[#84909D]">
                            No payment transactions found.
                          </td>
                        </tr>
                      ) : (
                        member.payments.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-3 px-4 font-mono font-bold text-[#346CB0] border-r border-slate-200/60">
                              {p.receiptNumber}
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-700 border-r border-slate-200/60">
                              {p.membership?.planNameSnapshot || 'General Payment'}
                            </td>
                            <td className="py-3 px-4 border-r border-slate-200/60">
                              {new Date(p.receivedAt).toLocaleDateString('en-GB')}
                            </td>
                            <td className="py-3 px-4 border-r border-slate-200/60">
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold uppercase">
                                {p.paymentMethod}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-extrabold text-emerald-800 border-r border-slate-200/60">
                              ₹{Number(p.amount).toLocaleString('en-IN')}
                            </td>
                            <td className="py-3 px-4 border-r border-slate-200/60">
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold capitalize">
                                {p.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] text-slate-500 border-r border-slate-200/60">
                              {p.transactionReference || 'N/A'}
                            </td>
                            <td className="py-3 px-4 border-r border-slate-200/60">
                              {p.recordedBy?.fullName || 'Front Desk'}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <button
                                onClick={() => setSelectedReceipt(p)}
                                className="inline-flex items-center space-x-1 text-xs font-bold text-[#346CB0] hover:underline cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>Receipt</span>
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ATTENDANCE TAB */}
          {activeTab === 'attendance' && (
            <div className="space-y-5">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <span className="block text-[11px] font-semibold text-[#84909D] uppercase">Total Visits</span>
                  <span className="text-lg font-extrabold text-[#303943]">{member.summary.totalAttendance}</span>
                </div>
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <span className="block text-[11px] font-semibold text-[#84909D] uppercase">This Month</span>
                  <span className="text-lg font-extrabold text-blue-700">{member.summary.attendanceThisMonth} Days</span>
                </div>
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <span className="block text-[11px] font-semibold text-[#84909D] uppercase">Last Visit</span>
                  <span className="text-xs font-extrabold text-[#303943]">
                    {member.summary.lastVisit
                      ? new Date(member.summary.lastVisit).toLocaleDateString('en-GB')
                      : 'Never'}
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <span className="block text-[11px] font-semibold text-[#84909D] uppercase">Attendance %</span>
                  <span className="text-lg font-extrabold text-emerald-700">{member.summary.attendancePercentage}%</span>
                </div>
              </div>

              {/* Filter Pills & Mark Attendance Action */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center space-x-1.5 overflow-x-auto">
                  {(['all', 'today', 'this_week', 'this_month'] as const).map((filter) => (
                    <button
                      key={filter}
                      onClick={() => setAttendanceFilter(filter)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all capitalize cursor-pointer ${
                        attendanceFilter === filter
                          ? 'bg-[#0F172A] text-white shadow-xs'
                          : 'bg-slate-100 text-[#84909D] hover:text-[#303943] hover:bg-slate-200/60'
                      }`}
                    >
                      {filter.replace('_', ' ')}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => setIsAttendanceModalOpen(true)}
                  className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-[#346CB0] hover:bg-blue-600 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Mark Attendance</span>
                </button>
              </div>

              {/* Attendance History Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/60 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#303943]">Attendance Records</h3>
                    <span className="text-[11px] text-[#84909D]">Daily check-in and check-out logs</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
                    Showing: {filteredAttendance.length}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50/80 text-[#84909D] font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                        <th className="py-3 px-4 border-r border-slate-200">Date</th>
                        <th className="py-3 px-4 border-r border-slate-200">Check-in Time</th>
                        <th className="py-3 px-4 border-r border-slate-200">Check-out Time</th>
                        <th className="py-3 px-4 border-r border-slate-200">Duration</th>
                        <th className="py-3 px-4 border-r border-slate-200">Method</th>
                        <th className="py-3 px-4 border-r border-slate-200">Marked By</th>
                        <th className="py-3 px-4 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-[#303943]">
                      {filteredAttendance.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-xs text-[#84909D]">
                            No attendance records found for this period.
                          </td>
                        </tr>
                      ) : (
                        filteredAttendance.map((rec) => {
                          const checkIn = new Date(rec.checkInAt);
                          const checkOut = rec.checkOutAt ? new Date(rec.checkOutAt) : null;
                          let durationText = 'In Progress';
                          if (checkOut) {
                            const minutes = Math.round((checkOut.getTime() - checkIn.getTime()) / (1000 * 60));
                            const hrs = Math.floor(minutes / 60);
                            const mins = minutes % 60;
                            durationText = `${hrs > 0 ? `${hrs}h ` : ''}${mins}m`;
                          }
                          return (
                            <tr key={rec.id} className="hover:bg-slate-50/60 transition-colors">
                              <td className="py-3 px-4 font-bold border-r border-slate-200/60">
                                {checkIn.toLocaleDateString('en-GB')}
                              </td>
                              <td className="py-3 px-4 text-slate-700 font-mono border-r border-slate-200/60">
                                {checkIn.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </td>
                              <td className="py-3 px-4 text-slate-700 font-mono border-r border-slate-200/60">
                                {checkOut ? checkOut.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                              </td>
                              <td className="py-3 px-4 font-semibold text-[#346CB0] border-r border-slate-200/60">
                                {durationText}
                              </td>
                              <td className="py-3 px-4 uppercase text-[10px] font-bold text-slate-500 border-r border-slate-200/60">
                                {rec.method}
                              </td>
                              <td className="py-3 px-4 text-slate-600 border-r border-slate-200/60">
                                {rec.markedBy?.fullName || 'Self QR'}
                              </td>
                              <td className="py-3 px-4 text-center">
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                  {rec.status}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: HISTORY TAB (STRUCTURED MEMBER HISTORY WITH KPI CARDS, FILTERS & TABLES) */}
          {activeTab === 'history' && (
            <div className="space-y-5">
              {/* Section 1: Member Subscription & Billing History */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-[#346CB0] flex items-center justify-center font-bold text-xs">
                      1
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">
                      Member History ({member.memberships.length})
                    </h3>
                  </div>
                  <span className="text-[11px] text-[#84909D] font-medium">
                    Subscriptions, Invoices &amp; Financial Summary
                  </span>
                </div>

                {/* 4 Summary KPI Cards */}
                <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-2xs">
                    <p className="text-[11px] font-semibold text-slate-500">Total Plans</p>
                    <p className="mt-0.5 text-[14px] font-bold text-blue-700 tabular-nums">
                      {member.memberships.length}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-2xs">
                    <p className="text-[11px] font-semibold text-slate-500">Invoice Value</p>
                    <p className="mt-0.5 text-[14px] font-bold text-emerald-700 tabular-nums">
                      {totalBilledValue > 0 ? `₹${totalBilledValue.toLocaleString('en-IN')}` : '—'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-2xs">
                    <p className="text-[11px] font-semibold text-slate-500">Total Paid</p>
                    <p className="mt-0.5 text-[14px] font-bold text-violet-700 tabular-nums">
                      {member.summary.totalPayments > 0
                        ? `₹${member.summary.totalPayments.toLocaleString('en-IN')}`
                        : '—'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-2xs">
                    <p className="text-[11px] font-semibold text-slate-500">Pending</p>
                    <p className="mt-0.5 text-[14px] font-bold text-rose-700 tabular-nums">
                      {member.summary.pendingAmount > 0
                        ? `₹${member.summary.pendingAmount.toLocaleString('en-IN')}`
                        : '—'}
                    </p>
                  </div>
                </div>

                {/* Search & Status Filter Bar */}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder="Search plan, membership ID, invoice, receipt..."
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs font-semibold text-slate-900 outline-none focus:border-[#346CB0]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={historyStatusFilter}
                      onChange={(e) => setHistoryStatusFilter(e.target.value)}
                      className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-[#346CB0] cursor-pointer"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="PAID">Paid</option>
                      <option value="PARTIAL">Partial</option>
                      <option value="PENDING">Pending</option>
                      <option value="ACTIVE">Active</option>
                      <option value="FROZEN">Frozen</option>
                      <option value="EXPIRED">Expired</option>
                    </select>
                    {(historySearch || historyStatusFilter !== 'ALL') && (
                      <button
                        type="button"
                        onClick={() => {
                          setHistorySearch('');
                          setHistoryStatusFilter('ALL');
                        }}
                        className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {/* Subscription History Table */}
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                  <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Membership Subscriptions
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {historySearch || historyStatusFilter !== 'ALL'
                        ? `${filteredHistoryMemberships.length} matching plans`
                        : `${member.memberships.length} total plans`}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50/60 border-b border-slate-200 text-[#64748B] font-semibold text-[11px]">
                          <th className="py-2.5 px-3.5">Start Date</th>
                          <th className="py-2.5 px-3.5">Code</th>
                          <th className="py-2.5 px-3.5">Plan &amp; Scheme</th>
                          <th className="py-2.5 px-3.5">Valid Till</th>
                          <th className="py-2.5 px-3.5">Final Amount</th>
                          <th className="py-2.5 px-3.5">Paid</th>
                          <th className="py-2.5 px-3.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredHistoryMemberships.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                              No membership history matches this search.
                            </td>
                          </tr>
                        ) : (
                          filteredHistoryMemberships.map((mem) => {
                            const paidAmt = (mem.payments || [])
                              .filter((p) => p.status === 'successful')
                              .reduce((sum, p) => sum + Number(p.amount), 0);
                            return (
                              <tr key={mem.id} className="hover:bg-slate-50/80">
                                <td className="py-2.5 px-3.5 font-medium text-slate-700 whitespace-nowrap">
                                  {new Date(mem.startDate).toLocaleDateString('en-GB')}
                                </td>
                                <td className="py-2.5 px-3.5 font-mono font-semibold text-[#2563EB] whitespace-nowrap">
                                  {mem.membershipCode}
                                </td>
                                <td className="py-2.5 px-3.5">
                                  <div className="font-semibold text-slate-900">
                                    {mem.planNameSnapshot}
                                  </div>
                                  {mem.schemeNameSnapshot && (
                                    <div className="text-[11px] text-slate-500">
                                      Scheme: {mem.schemeNameSnapshot}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2.5 px-3.5 font-medium text-slate-700 whitespace-nowrap">
                                  {new Date(mem.endDate).toLocaleDateString('en-GB')}
                                </td>
                                <td className="py-2.5 px-3.5 font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                                  ₹{Number(mem.finalAmount).toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3.5 font-semibold text-emerald-700 whitespace-nowrap tabular-nums">
                                  ₹{paidAmt.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 px-3.5">
                                  <StatusBadge status={mem.status} />
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Section 2: Invoice & Payment History */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs">
                      2
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">
                      Invoice &amp; Payment History ({filteredHistoryInvoices.length} Invoices ·{' '}
                      {filteredHistoryPayments.length} Payments)
                    </h3>
                  </div>
                </div>

                {/* Invoices Table */}
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                  <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Invoices
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50/60 border-b border-slate-200 text-[#64748B] font-semibold text-[11px]">
                          <th className="py-2.5 px-3.5">Issue Date</th>
                          <th className="py-2.5 px-3.5">Invoice #</th>
                          <th className="py-2.5 px-3.5">Plan</th>
                          <th className="py-2.5 px-3.5">Total</th>
                          <th className="py-2.5 px-3.5">Paid</th>
                          <th className="py-2.5 px-3.5">Pending</th>
                          <th className="py-2.5 px-3.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredHistoryInvoices.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-6 text-center text-xs text-slate-400">
                              No invoices found.
                            </td>
                          </tr>
                        ) : (
                          filteredHistoryInvoices.map((inv) => (
                            <tr key={inv.id} className="hover:bg-slate-50/80">
                              <td className="py-2.5 px-3.5 text-slate-700 whitespace-nowrap">
                                {new Date(inv.issueDate).toLocaleDateString('en-GB')}
                              </td>
                              <td className="py-2.5 px-3.5 font-mono font-semibold text-[#2563EB] whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => navigate(`/payments/invoices/${inv.id}`)}
                                  className="hover:underline cursor-pointer"
                                >
                                  {inv.invoiceNumber}
                                </button>
                              </td>
                              <td className="py-2.5 px-3.5 font-medium text-slate-800">
                                {inv.membership?.planNameSnapshot || '—'}
                              </td>
                              <td className="py-2.5 px-3.5 font-semibold text-slate-900 tabular-nums">
                                ₹{inv.totalAmount.toLocaleString('en-IN')}
                              </td>
                              <td className="py-2.5 px-3.5 font-semibold text-emerald-700 tabular-nums">
                                ₹{inv.paidAmount.toLocaleString('en-IN')}
                              </td>
                              <td className="py-2.5 px-3.5 font-semibold text-rose-700 tabular-nums">
                                {inv.outstandingAmount > 0
                                  ? `₹${inv.outstandingAmount.toLocaleString('en-IN')}`
                                  : '—'}
                              </td>
                              <td className="py-2.5 px-3.5">
                                <StatusBadge status={inv.effectiveStatus} />
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Payments Table */}
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                  <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Payment Receipts
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50/60 border-b border-slate-200 text-[#64748B] font-semibold text-[11px]">
                          <th className="py-2.5 px-3.5">Date</th>
                          <th className="py-2.5 px-3.5">Receipt #</th>
                          <th className="py-2.5 px-3.5">Plan</th>
                          <th className="py-2.5 px-3.5">Method</th>
                          <th className="py-2.5 px-3.5">Amount</th>
                          <th className="py-2.5 px-3.5">Status</th>
                          <th className="py-2.5 px-3.5 text-right">Receipt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredHistoryPayments.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-6 text-center text-xs text-slate-400">
                              No payments found.
                            </td>
                          </tr>
                        ) : (
                          filteredHistoryPayments.map((pay) => (
                            <tr key={pay.id} className="hover:bg-slate-50/80">
                              <td className="py-2.5 px-3.5 text-slate-700 whitespace-nowrap">
                                {new Date(pay.receivedAt).toLocaleDateString('en-GB')}
                              </td>
                              <td className="py-2.5 px-3.5 font-mono font-semibold text-[#2563EB] whitespace-nowrap">
                                {pay.receiptNumber}
                              </td>
                              <td className="py-2.5 px-3.5 font-medium text-slate-800">
                                {pay.membership?.planNameSnapshot || '—'}
                              </td>
                              <td className="py-2.5 px-3.5 uppercase font-semibold text-slate-600">
                                {pay.paymentMethod.replace(/_/g, ' ')}
                              </td>
                              <td className="py-2.5 px-3.5 font-semibold text-emerald-700 tabular-nums">
                                ₹{Number(pay.amount).toLocaleString('en-IN')}
                              </td>
                              <td className="py-2.5 px-3.5">
                                <StatusBadge status={pay.status} />
                              </td>
                              <td className="py-2.5 px-3.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => setSelectedReceipt(pay)}
                                  className="inline-flex items-center space-x-1 px-2 py-1 rounded-md border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                                >
                                  <Printer className="w-3 h-3" />
                                  <span>Print</span>
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Section 3: Freeze & Attendance History */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center font-bold text-xs">
                      3
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">
                      Freeze &amp; Attendance History ({allFreezePeriods.length} Freezes ·{' '}
                      {member.attendance.length} Check-ins)
                    </h3>
                  </div>
                </div>

                {allFreezePeriods.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Freeze Timeline
                    </span>
                    {allFreezePeriods.map((fp) => (
                      <div
                        key={fp.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900">
                            {fp.planNameSnapshot} ({fp.membershipCode})
                          </p>
                          <p className="text-[11px] font-medium text-blue-700 mt-0.5">
                            {new Date(fp.startDate).toLocaleDateString('en-GB')} to{' '}
                            {new Date(fp.actualEndDate || fp.endDate).toLocaleDateString('en-GB')}
                            {fp.reason ? ` · ${fp.reason}` : ''}
                          </p>
                        </div>
                        <StatusBadge status={fp.status} />
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                  <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Recent Check-ins
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      Last {Math.min(10, member.attendance.length)} of {member.attendance.length}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50/60 border-b border-slate-200 text-[#64748B] font-semibold text-[11px]">
                          <th className="py-2.5 px-3.5">Check-in Time</th>
                          <th className="py-2.5 px-3.5">Method</th>
                          <th className="py-2.5 px-3.5">Marked By</th>
                          <th className="py-2.5 px-3.5">Notes</th>
                          <th className="py-2.5 px-3.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {member.attendance.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-xs text-slate-400">
                              No attendance check-ins recorded yet.
                            </td>
                          </tr>
                        ) : (
                          member.attendance.slice(0, 10).map((att) => (
                            <tr key={att.id} className="hover:bg-slate-50/80">
                              <td className="py-2.5 px-3.5 font-medium text-slate-800 whitespace-nowrap">
                                {new Date(att.checkInAt).toLocaleString('en-GB')}
                              </td>
                              <td className="py-2.5 px-3.5 uppercase font-semibold text-slate-600">
                                {att.method}
                              </td>
                              <td className="py-2.5 px-3.5 text-slate-700">
                                {att.markedBy?.fullName || 'Staff'}
                              </td>
                              <td className="py-2.5 px-3.5 text-slate-500">{att.notes || '—'}</td>
                              <td className="py-2.5 px-3.5">
                                <StatusBadge status={att.status} />
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* DEDICATED ACTIVITY SECTION (Always visible below active tab, matching reference ERP) */}
          <div className="mt-4">
            <ActivityTimeline items={activityItems} compact />
          </div>
        </div>
      </div>

      {/* =========================================================================
          MODALS & PRINTABLE RECEIPT
      ========================================================================= */}

      {/* 1. Modal: Assign / Renew Membership */}
      {isRenewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-blue-50 text-[#346CB0] rounded-xl border border-blue-200/60">
                  <RefreshCw className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#303943]">Renew Membership Subscription</h3>
                  <div className="flex items-center space-x-1.5 mt-0.5">
                    <span className="text-[11px] text-[#84909D]">Member:</span>
                    <span className="text-[11px] font-bold text-[#303943]">{member.fullName}</span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-[#EBF3FB] text-[#346CB0] border border-blue-200">
                      {member.memberCode}
                    </span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setIsRenewModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <form onSubmit={handleCreateMembershipSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#303943] mb-1">Select Membership Plan</label>
                <select
                  value={renewForm.planId}
                  onChange={(e) => handlePlanChange(e.target.value)}
                  className="w-full text-xs font-semibold px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                  required
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.durationValue} {p.durationUnit}) - ₹{Number(p.price).toLocaleString('en-IN')}
                    </option>
                  ))}
                </select>
              </div>

              {/* Renewal Policy Toggle */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#303943]">
                  Renewal Start Policy
                </span>
                <div className="flex items-center space-x-4 text-xs font-semibold">
                  <label className="flex items-center space-x-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="renewPolicy"
                      value="after_expiry"
                      checked={renewForm.renewalPolicy === 'after_expiry'}
                      onChange={() => setRenewForm({ ...renewForm, renewalPolicy: 'after_expiry' })}
                      className="text-[#346CB0]"
                    />
                    <span>After Current Expiry</span>
                  </label>
                  <label className="flex items-center space-x-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="renewPolicy"
                      value="immediately"
                      checked={renewForm.renewalPolicy === 'immediately'}
                      onChange={() =>
                        setRenewForm({
                          ...renewForm,
                          renewalPolicy: 'immediately',
                          startDate: new Date().toISOString().slice(0, 10),
                        })
                      }
                      className="text-[#346CB0]"
                    />
                    <span>Immediately (Today)</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#303943] mb-1">Start Date</label>
                  <input
                    type="date"
                    value={renewForm.startDate}
                    onChange={(e) => setRenewForm({ ...renewForm, startDate: e.target.value })}
                    className="w-full text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#303943] mb-1">Discount Concession (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={renewForm.manualDiscountAmount}
                    onChange={(e) => handleDiscountChange(Number(e.target.value))}
                    className="w-full text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                  />
                </div>
              </div>

              {/* Price Snapshot */}
              <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 flex items-center justify-between text-xs">
                <span className="font-bold text-blue-900">Final Agreed Amount</span>
                <span className="text-base font-extrabold text-[#346CB0]">
                  ₹{renewForm.finalAmount.toLocaleString('en-IN')}
                </span>
              </div>

              {/* Payment Details */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#303943] mb-1">Payment Received Now (₹)</label>
                  <input
                    type="number"
                    min="0"
                    max={renewForm.finalAmount}
                    value={renewForm.initialPaymentAmount}
                    onChange={(e) =>
                      setRenewForm({ ...renewForm, initialPaymentAmount: Number(e.target.value) })
                    }
                    className="w-full text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#303943] mb-1">Payment Method</label>
                  <select
                    value={renewForm.initialPaymentMethod}
                    onChange={(e: any) =>
                      setRenewForm({ ...renewForm, initialPaymentMethod: e.target.value })
                    }
                    className="w-full text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                  >
                    <option value="upi">UPI / QR</option>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#303943] mb-1">
                  Transaction Reference (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. UPI Ref / Cheque No"
                  value={renewForm.paymentReference}
                  onChange={(e) => setRenewForm({ ...renewForm, paymentReference: e.target.value })}
                  className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRenewModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#84909D] hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#346CB0] hover:bg-[#2b5992] text-white text-xs font-bold shadow-glass transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Processing Renewal...' : 'Confirm Renewal & Record Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 1b. Modal: Freeze Membership */}
      {isFreezeModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-cyan-50 text-cyan-700 rounded-xl">
                  <Snowflake className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#303943]">Freeze Membership</h3>
                  <p className="text-[11px] text-[#84909D]">Pause active subscription with validity extension</p>
                </div>
              </div>
              <button
                onClick={() => setIsFreezeModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <form onSubmit={handleFreezeSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#303943] mb-1">Freeze Start Date</label>
                  <input
                    type="date"
                    required
                    value={freezeForm.startDate}
                    onChange={(e) => setFreezeForm({ ...freezeForm, startDate: e.target.value })}
                    className="w-full text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#303943] mb-1">Expected Resume Date</label>
                  <input
                    type="date"
                    required
                    value={freezeForm.endDate}
                    onChange={(e) => setFreezeForm({ ...freezeForm, endDate: e.target.value })}
                    className="w-full text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#303943] mb-1">Reason for Freeze</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Medical recovery, official travel, vacation"
                  value={freezeForm.reason}
                  onChange={(e) => setFreezeForm({ ...freezeForm, reason: e.target.value })}
                  className="w-full text-xs font-medium px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                />
              </div>

              <div className="p-3 bg-cyan-50/60 border border-cyan-200/60 rounded-xl text-[11px] text-cyan-900 flex items-start space-x-2">
                <ShieldCheck className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" />
                <span>
                  <strong>Freeze Policy:</strong> The member cannot check in while frozen. When unfrozen,
                  the subscription's expiry date will automatically be extended by the elapsed frozen days.
                </span>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsFreezeModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#84909D] hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-bold shadow-glass transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Freezing...' : 'Confirm Freeze'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 1c. Modal: Unfreeze Membership */}
      {isUnfreezeModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#303943]">Unfreeze Membership</h3>
                  <p className="text-[11px] text-[#84909D]">Restore access & extend membership validity</p>
                </div>
              </div>
              <button
                onClick={() => setIsUnfreezeModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <form onSubmit={handleUnfreezeSubmit} className="space-y-4">
              <p className="text-xs text-[#303943]">
                Are you sure you want to unfreeze this membership today? The end date will automatically be extended by the number of frozen days.
              </p>

              <div>
                <label className="block text-xs font-bold text-[#303943] mb-1">Unfreeze Note (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Member resumed workout sessions"
                  value={unfreezeReason}
                  onChange={(e) => setUnfreezeReason(e.target.value)}
                  className="w-full text-xs font-medium px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsUnfreezeModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#84909D] hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-glass transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Unfreezing...' : 'Confirm Unfreeze'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 1d. Modal: Change / Upgrade Plan */}
      {isChangePlanModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-purple-50 text-purple-700 rounded-xl">
                  <Sliders className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#303943]">Change / Upgrade Plan</h3>
                  <p className="text-[11px] text-[#84909D]">
                    Preserves historical records & transitions to new plan
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsChangePlanModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            <form onSubmit={handleChangePlanSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#303943] mb-1">Select New Plan</label>
                <select
                  value={changePlanForm.newPlanId}
                  onChange={(e) => setChangePlanForm({ ...changePlanForm, newPlanId: e.target.value })}
                  className="w-full text-xs font-semibold px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                  required
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.durationValue} {p.durationUnit}) - ₹{Number(p.price).toLocaleString('en-IN')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#303943] mb-1">Effective Date</label>
                  <input
                    type="date"
                    required
                    value={changePlanForm.effectiveDate}
                    onChange={(e) =>
                      setChangePlanForm({ ...changePlanForm, effectiveDate: e.target.value })
                    }
                    className="w-full text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#303943] mb-1">Adjustment Paid (₹)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={changePlanForm.adjustmentAmount}
                    onChange={(e) =>
                      setChangePlanForm({ ...changePlanForm, adjustmentAmount: Number(e.target.value) })
                    }
                    className="w-full text-xs font-bold px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                  />
                </div>
              </div>

              {changePlanForm.adjustmentAmount > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#303943] mb-1">Payment Method</label>
                    <select
                      value={changePlanForm.paymentMethod}
                      onChange={(e: any) =>
                        setChangePlanForm({ ...changePlanForm, paymentMethod: e.target.value })
                      }
                      className="w-full text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                    >
                      <option value="upi">UPI</option>
                      <option value="cash">Cash</option>
                      <option value="card">Card</option>
                      <option value="bank_transfer">Bank Transfer</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#303943] mb-1">Txn Reference</label>
                    <input
                      type="text"
                      placeholder="Optional"
                      value={changePlanForm.paymentReference}
                      onChange={(e) =>
                        setChangePlanForm({ ...changePlanForm, paymentReference: e.target.value })
                      }
                      className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-[#346CB0]"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsChangePlanModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#84909D] hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold shadow-glass transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Updating Plan...' : 'Apply Plan Change'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Modal: Record Payment */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Receipt className="w-5 h-5 text-emerald-600" />
                <h3 className="text-sm font-bold text-[#303943]">Record Payment</h3>
              </div>
              <button
                onClick={() => setIsPaymentModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-4">
              {actionError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                  {actionError}
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-[#303943] mb-1">For Membership</label>
                <select
                  value={paymentForm.membershipId}
                  onChange={(e) => setPaymentForm({ ...paymentForm, membershipId: e.target.value })}
                  className="w-full text-xs font-medium px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20 focus:border-[#346CB0]"
                >
                  <option value="">General Gym Account</option>
                  {member.memberships.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.membershipCode} - {m.planNameSnapshot} (₹{Number(m.finalAmount).toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#303943] mb-1">Amount Paid (₹)</label>
                  <input
                    type="number"
                    min="1"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: Number(e.target.value) })}
                    className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20 focus:border-[#346CB0]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#303943] mb-1">Payment Method</label>
                  <select
                    value={paymentForm.paymentMethod}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
                    className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20 focus:border-[#346CB0]"
                  >
                    <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                    <option value="cash">Cash</option>
                    <option value="card">Credit / Debit Card</option>
                    <option value="bank_transfer">Net Banking / Transfer</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#303943] mb-1">Reference / Transaction ID</label>
                <input
                  type="text"
                  placeholder="e.g. UPI-98437298 or Cash Slip #"
                  value={paymentForm.transactionReference}
                  onChange={(e) => setPaymentForm({ ...paymentForm, transactionReference: e.target.value })}
                  className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20 focus:border-[#346CB0]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#303943] mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Full settlement for 3-month plan"
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20 focus:border-[#346CB0]"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#84909D] hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Processing...' : 'Record Payment & Issue Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Modal: Mark Attendance */}
      {isAttendanceModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Clock className="w-5 h-5 text-[#346CB0]" />
                <h3 className="text-sm font-bold text-[#303943]">Mark Member Attendance</h3>
              </div>
              <button
                onClick={() => setIsAttendanceModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAttendanceSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#303943] mb-1">Check-in Timestamp</label>
                <input
                  type="datetime-local"
                  value={attendanceForm.checkInAt}
                  onChange={(e) => setAttendanceForm({ ...attendanceForm, checkInAt: e.target.value })}
                  className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20 focus:border-[#346CB0]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#303943] mb-1">Check-in Method</label>
                <select
                  value={attendanceForm.method}
                  onChange={(e) => setAttendanceForm({ ...attendanceForm, method: e.target.value })}
                  className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20 focus:border-[#346CB0]"
                >
                  <option value="manual">Manual Entry (Front Desk)</option>
                  <option value="qr">QR Code Scanner</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#303943] mb-1">Session Notes</label>
                <input
                  type="text"
                  value={attendanceForm.notes}
                  onChange={(e) => setAttendanceForm({ ...attendanceForm, notes: e.target.value })}
                  className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20 focus:border-[#346CB0]"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAttendanceModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#84909D] hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Confirm Attendance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Modal: View / Print Payment Receipt */}
      {selectedReceipt && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <Receipt className="w-5 h-5 text-[#346CB0]" />
                <h3 className="text-sm font-bold text-[#303943]">Official Payment Receipt</h3>
              </div>
              <button
                onClick={() => setSelectedReceipt(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Area */}
            <div className="p-5 rounded-2xl border border-slate-200/90 bg-slate-50/50 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <h4 className="text-base font-extrabold text-[#303943]">IronPulse Fitness Club</h4>
                  <p className="text-[11px] text-[#84909D]">Main Branch, Sendhwa • Ph: +91 98765 43210</p>
                </div>
                <div className="text-right">
                  <span className="block text-[11px] text-[#84909D]">Receipt Number</span>
                  <span className="font-mono text-xs font-bold text-[#346CB0]">{selectedReceipt.receiptNumber}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[#84909D] text-[11px]">Member Name</span>
                  <p className="font-bold text-[#303943]">{member.fullName}</p>
                </div>
                <div>
                  <span className="text-[#84909D] text-[11px]">Member Code</span>
                  <p className="font-mono font-bold text-[#303943]">{member.memberCode}</p>
                </div>
                <div>
                  <span className="text-[#84909D] text-[11px]">Payment Date</span>
                  <p className="font-semibold text-[#303943]">{new Date(selectedReceipt.receivedAt).toLocaleDateString('en-GB')}</p>
                </div>
                <div>
                  <span className="text-[#84909D] text-[11px]">Payment Mode</span>
                  <p className="font-bold text-slate-700 uppercase">{selectedReceipt.paymentMethod}</p>
                </div>
                <div>
                  <span className="text-[#84909D] text-[11px]">Membership Plan</span>
                  <p className="font-semibold text-[#303943]">{selectedReceipt.membership?.planNameSnapshot || 'General Subscription'}</p>
                </div>
                <div>
                  <span className="text-[#84909D] text-[11px]">Transaction Reference</span>
                  <p className="font-mono text-[11px] text-slate-700">{selectedReceipt.transactionReference || 'N/A'}</p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-[#303943]">Total Amount Received</span>
                <span className="text-base font-extrabold text-emerald-700">
                  ₹{Number(selectedReceipt.amount).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-[#84909D]">Electronically verified receipt</span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setSelectedReceipt(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#84909D] hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold flex items-center space-x-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-blue-300" />
                  <span>Print Receipt</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
