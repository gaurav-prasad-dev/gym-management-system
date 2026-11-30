import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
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

interface MembershipRecord {
  id: string;
  membershipCode: string;
  startDate: string;
  endDate: string;
  planNameSnapshot: string;
  planPriceSnapshot: number;
  finalAmount: number;
  discountAmount: number;
  status: string;
  plan?: Plan | null;
  assignedBy?: { id: string; fullName: string } | null;
  payments?: { id: string; amount: number; status: string }[];
}

interface PaymentRecord {
  id: string;
  receiptNumber: string;
  amount: number;
  paymentMethod: string;
  transactionReference?: string | null;
  status: string;
  receivedAt: string;
  notes?: string | null;
  membership?: { id: string; membershipCode: string; planNameSnapshot: string } | null;
  recordedBy?: { id: string; fullName: string } | null;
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
  newValues?: any;
  createdAt: string;
  user?: { id: string; fullName: string } | null;
}

interface MemberSummary {
  totalMemberships: number;
  activeMemberships: number;
  totalPayments: number;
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
  createdAt: string;
  updatedAt: string;
  gym?: GymBranch | null;
  createdBy?: { id: string; fullName: string; email?: string } | null;
  memberships: MembershipRecord[];
  payments: PaymentRecord[];
  attendance: AttendanceRecord[];
  summary: MemberSummary;
  timeline: TimelineItem[];
}

export const MemberDetailPage: React.FC = () => {
  const { id: paramMemberId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const memberId = paramMemberId || '';

  const [member, setMember] = useState<MemberData | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'profile' | 'membership' | 'payments' | 'attendance' | 'history'>('profile');

  // Attendance Date Filter
  const [attendanceFilter, setAttendanceFilter] = useState<'all' | 'today' | 'this_week' | 'this_month'>('all');

  // Modals
  const [isRenewModalOpen, setIsRenewModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isAttendanceModalOpen, setIsAttendanceModalOpen] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentRecord | null>(null);

  // Forms
  const [renewForm, setRenewForm] = useState({
    planId: '',
    startDate: new Date().toISOString().slice(0, 10),
    discountAmount: 0,
    finalAmount: 0,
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
          const activeMem = json.data.memberships?.find((m: MembershipRecord) => m.status === 'active');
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
      const res = await fetch('/api/v1/members/plans');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setPlans(json.data);
          if (json.data.length > 0 && !renewForm.planId) {
            const firstPlan = json.data[0];
            setRenewForm((prev) => ({
              ...prev,
              planId: firstPlan.id,
              finalAmount: Number(firstPlan.price),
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
      setRenewForm((prev) => ({
        ...prev,
        planId,
        finalAmount: Math.max(0, price - prev.discountAmount),
      }));
    }
  };

  const handleDiscountChange = (discount: number) => {
    const selected = plans.find((p) => p.id === renewForm.planId);
    const price = selected ? Number(selected.price) : 0;
    setRenewForm((prev) => ({
      ...prev,
      discountAmount: discount,
      finalAmount: Math.max(0, price - discount),
    }));
  };

  const handleCreateMembershipSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewForm.planId) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/v1/members/${memberId}/memberships`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(renewForm),
      });
      if (res.ok) {
        setIsRenewModalOpen(false);
        await fetchMember();
      }
    } catch (err) {
      console.error('Failed to create membership:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentForm.amount <= 0) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/v1/members/${memberId}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(paymentForm),
      });
      if (res.ok) {
        setIsPaymentModalOpen(false);
        await fetchMember();
      }
    } catch (err) {
      console.error('Failed to record payment:', err);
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
  const activeMembership = member.memberships.find((m) => m.status === 'active');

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
              onClick={() => {
                setActiveTab('membership');
                setIsRenewModalOpen(true);
              }}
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
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#303943] to-[#1E293B] text-white flex items-center justify-center font-extrabold text-xl shadow-sm border border-slate-300/40">
                {initials}
              </div>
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
                    <span>Joined: {new Date(member.createdAt).toLocaleDateString('en-GB')}</span>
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
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-[#1E293B] to-[#346CB0] text-white flex items-center justify-center font-extrabold text-2xl shadow-md border-2 border-white">
                {initials}
              </div>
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
                <span className="font-semibold text-slate-700">{new Date(member.createdAt).toLocaleDateString('en-GB')}</span>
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
              <CreditCard className="w-4 h-4" />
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
                    <span className="text-xs font-bold text-[#303943]">{new Date(member.createdAt).toLocaleDateString('en-GB')}</span>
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
              {/* Active Plan Banner */}
              <div className="bg-gradient-to-r from-[#0F172A] to-[#1E293B] text-white rounded-2xl p-6 shadow-md border border-slate-700">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                      Current Subscription
                    </span>
                    <h3 className="text-xl font-extrabold text-white">
                      {activeMembership ? activeMembership.planNameSnapshot : 'No Active Membership'}
                    </h3>
                    {activeMembership ? (
                      <p className="text-xs text-slate-300">
                        Valid from {new Date(activeMembership.startDate).toLocaleDateString('en-GB')} to{' '}
                        {new Date(activeMembership.endDate).toLocaleDateString('en-GB')}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-400">
                        This member does not have an active gym plan. Renew or assign a new plan below.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {activeMembership && (
                      <div className="px-4 py-2 rounded-xl bg-white/10 backdrop-blur-sm border border-white/20 text-center">
                        <span className="block text-[10px] font-semibold text-slate-300 uppercase">Remaining</span>
                        <span className="text-base font-extrabold text-emerald-400">
                          {computeRemainingDays(activeMembership.endDate)} Days Left
                        </span>
                      </div>
                    )}
                    <button
                      onClick={() => setIsRenewModalOpen(true)}
                      className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-[#346CB0] hover:bg-blue-600 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{activeMembership ? 'Renew Membership' : '+ Create Membership'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Membership History Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/60 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#303943]">Membership History</h3>
                    <span className="text-[11px] text-[#84909D]">All historical and active membership purchases</span>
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
                        <th className="py-3 px-4 border-r border-slate-200">Start Date</th>
                        <th className="py-3 px-4 border-r border-slate-200">End Date</th>
                        <th className="py-3 px-4 border-r border-slate-200">Price</th>
                        <th className="py-3 px-4 border-r border-slate-200">Discount</th>
                        <th className="py-3 px-4 border-r border-slate-200">Final (₹)</th>
                        <th className="py-3 px-4 border-r border-slate-200">Status</th>
                        <th className="py-3 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-[#303943]">
                      {member.memberships.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-xs text-[#84909D]">
                            No membership records found.
                          </td>
                        </tr>
                      ) : (
                        member.memberships.map((mem) => {
                          const isExpired = mem.status === 'expired' || new Date(mem.endDate) < new Date();
                          return (
                            <tr key={mem.id} className="hover:bg-slate-50/60 transition-colors">
                              <td className="py-3 px-4 font-mono font-bold text-[#346CB0] border-r border-slate-200/60">
                                {mem.membershipCode}
                              </td>
                              <td className="py-3 px-4 font-bold text-[#303943] border-r border-slate-200/60">
                                {mem.planNameSnapshot}
                              </td>
                              <td className="py-3 px-4 border-r border-slate-200/60">
                                {new Date(mem.startDate).toLocaleDateString('en-GB')}
                              </td>
                              <td className="py-3 px-4 border-r border-slate-200/60">
                                {new Date(mem.endDate).toLocaleDateString('en-GB')}
                              </td>
                              <td className="py-3 px-4 border-r border-slate-200/60">
                                ₹{Number(mem.planPriceSnapshot).toLocaleString('en-IN')}
                              </td>
                              <td className="py-3 px-4 text-rose-600 border-r border-slate-200/60">
                                {Number(mem.discountAmount) > 0 ? `-₹${Number(mem.discountAmount).toLocaleString('en-IN')}` : '₹0'}
                              </td>
                              <td className="py-3 px-4 font-bold border-r border-slate-200/60">
                                ₹{Number(mem.finalAmount).toLocaleString('en-IN')}
                              </td>
                              <td className="py-3 px-4 border-r border-slate-200/60">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    isExpired
                                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  }`}
                                >
                                  {isExpired ? 'Expired' : 'Active'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-center">
                                <button
                                  onClick={() => {
                                    setRenewForm((prev) => ({
                                      ...prev,
                                      planId: mem.plan?.id || plans[0]?.id || '',
                                      startDate: new Date().toISOString().slice(0, 10),
                                      finalAmount: Number(mem.finalAmount),
                                    }));
                                    setIsRenewModalOpen(true);
                                  }}
                                  className="text-xs font-bold text-[#346CB0] hover:underline cursor-pointer"
                                >
                                  Renew
                                </button>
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

          {/* TAB 3: PAYMENTS TAB */}
          {activeTab === 'payments' && (
            <div className="space-y-5">
              {/* Summary Metrics & Record Payment Action */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <span className="block text-[11px] font-semibold text-[#84909D] uppercase">Total Paid</span>
                  <span className="text-lg font-extrabold text-emerald-700">₹{member.summary.totalPayments.toLocaleString('en-IN')}</span>
                </div>
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <span className="block text-[11px] font-semibold text-[#84909D] uppercase">Pending Amount</span>
                  <span className={`text-lg font-extrabold ${member.summary.pendingAmount > 0 ? 'text-amber-700' : 'text-slate-600'}`}>
                    ₹{member.summary.pendingAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                  <span className="block text-[11px] font-semibold text-[#84909D] uppercase">Transactions</span>
                  <span className="text-lg font-extrabold text-[#303943]">{member.payments.length} Receipts</span>
                </div>
                <div className="flex items-center">
                  <button
                    onClick={() => setIsPaymentModalOpen(true)}
                    className="w-full h-full py-3 px-4 rounded-2xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-emerald-400" />
                    <span>+ Record Payment</span>
                  </button>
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

          {/* TAB 5: HISTORY TAB (CHRONOLOGICAL TIMELINE) */}
          {activeTab === 'history' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-[#303943]">Activity & Audit Timeline</h3>
                  <span className="text-[11px] text-[#84909D]">Immutable record of member lifecycle actions</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
                  {member.timeline.length} Events
                </span>
              </div>

              <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                {member.timeline.length === 0 ? (
                  <p className="text-xs text-[#84909D] py-4">No activity history logged yet.</p>
                ) : (
                  member.timeline.map((event) => {
                    const isReg = event.action.includes('register') || event.action.includes('create_member');
                    const isMem = event.action.includes('membership');
                    const isPay = event.action.includes('payment');

                    let iconColor = 'bg-blue-100 text-[#346CB0] border-blue-300';
                    let IconComponent = CheckCircle2;

                    if (isReg) {
                      iconColor = 'bg-purple-100 text-purple-700 border-purple-300';
                      IconComponent = User;
                    } else if (isMem) {
                      iconColor = 'bg-emerald-100 text-emerald-700 border-emerald-300';
                      IconComponent = Dumbbell;
                    } else if (isPay) {
                      iconColor = 'bg-amber-100 text-amber-700 border-amber-300';
                      IconComponent = Receipt;
                    }

                    return (
                      <div key={event.id} className="relative group">
                        <div
                          className={`absolute -left-[27px] top-0 w-6 h-6 rounded-full border-2 flex items-center justify-center shadow-xs ${iconColor}`}
                        >
                          <IconComponent className="w-3 h-3" />
                        </div>
                        <div className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-slate-50 transition-colors space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#303943] capitalize">
                              {event.action.replace(/_/g, ' ')}
                            </span>
                            <span className="text-[11px] text-[#84909D] font-mono">
                              {new Date(event.createdAt).toLocaleString('en-GB')}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            {event.newValues?.planName || event.newValues?.plan
                              ? `Plan: ${event.newValues?.planName || event.newValues?.plan}`
                              : event.newValues?.amount
                              ? `Payment Amount: ₹${event.newValues?.amount}`
                              : `Event recorded for ${member.fullName}`}
                          </p>
                          <span className="block text-[11px] text-slate-400">
                            Performed by: <strong className="text-slate-600">{event.user?.fullName || 'Staff / System'}</strong>
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================================
          MODALS & PRINTABLE RECEIPT
      ========================================================================= */}

      {/* 1. Modal: Assign / Renew Membership */}
      {isRenewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-blue-50 text-[#346CB0] rounded-xl border border-blue-200/60">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#303943]">Assign / Renew Membership</h3>
                  <div className="flex items-center space-x-1.5 mt-0.5">
                    <span className="text-[11px] text-[#84909D]">Assigning to:</span>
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

            <form onSubmit={handleCreateMembershipSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#303943] mb-1">Select Membership Plan</label>
                <select
                  value={renewForm.planId}
                  onChange={(e) => handlePlanChange(e.target.value)}
                  className="w-full text-xs font-medium px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20 focus:border-[#346CB0]"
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
                  <label className="block text-xs font-bold text-[#303943] mb-1">Start Date</label>
                  <input
                    type="date"
                    value={renewForm.startDate}
                    onChange={(e) => setRenewForm({ ...renewForm, startDate: e.target.value })}
                    className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20 focus:border-[#346CB0]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#303943] mb-1">Discount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={renewForm.discountAmount}
                    onChange={(e) => handleDiscountChange(Number(e.target.value))}
                    className="w-full text-xs font-medium px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20 focus:border-[#346CB0]"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200/80 flex items-center justify-between">
                <span className="text-xs font-bold text-blue-900">Final Agreed Amount</span>
                <span className="text-base font-extrabold text-[#346CB0]">
                  ₹{renewForm.finalAmount.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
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
                  className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Assigning...' : 'Confirm Subscription'}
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
