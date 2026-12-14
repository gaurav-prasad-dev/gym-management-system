import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { TextInput, SelectInput, TextAreaInput } from '../../components/common/FormFields';
import { formatINR } from '../../utils/formatCurrency';
import {
  ChevronLeft,
  User,
  Briefcase,
  ShieldCheck,
  IndianRupee,
  Edit2,
  PowerOff,
  CheckCircle2,
  KeyRound,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Building2,
  AlertCircle,
  Lock,
  Plus,
  X,
  MessageSquare,
  Wallet,
  Receipt,
  Printer,
  Ban,
  Download,
  Clock,
  Tag,
} from 'lucide-react';
import {
  StaffDetailRecord,
  StaffRoleItem,
  StaffSalaryPaymentRecord,
  SalaryPaymentType,
  SalaryPaymentMethod,
  formatDateOnly,
  formatEmploymentType,
  formatPayPeriod,
  formatPaymentMethod,
  formatPaymentType,
  getInitials,
} from './staffTypes';

type DetailTab = 'profile' | 'employment' | 'account' | 'salary' | 'payouts';

export const StaffDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navState = (location.state || {}) as {
    createdSuccess?: boolean;
    updatedSuccess?: boolean;
    temporaryPassword?: string | null;
    temporaryPasswordNotice?: string | null;
  };

  const initialTabParam = searchParams.get('tab') as DetailTab | null;
  const [activeTab, setActiveTab] = useState<DetailTab>(
    initialTabParam && ['profile', 'employment', 'account', 'salary', 'payouts'].includes(initialTabParam)
      ? initialTabParam
      : 'profile'
  );

  const [staff, setStaff] = useState<StaffDetailRecord | null>(null);
  const [roles, setRoles] = useState<StaffRoleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(
    navState.createdSuccess
      ? 'Staff member created successfully.'
      : navState.updatedSuccess
      ? 'Staff profile updated successfully.'
      : null
  );
  const [tempPasswordInfo, setTempPasswordInfo] = useState<{
    password: string;
    notice: string;
  } | null>(
    navState.temporaryPassword
      ? {
          password: navState.temporaryPassword,
          notice:
            navState.temporaryPasswordNotice ||
            'Share this temporary password securely with the staff member.',
        }
      : null
  );

  // Payout ledger filters
  const [filterPeriod, setFilterPeriod] = useState<string>('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Modals
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showRolesModal, setShowRolesModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showSalaryModal, setShowSalaryModal] = useState(false);
  const [showPaySalaryModal, setShowPaySalaryModal] = useState(false);
  const [selectedSlip, setSelectedSlip] = useState<StaffSalaryPaymentRecord | null>(null);
  const [voidTarget, setVoidTarget] = useState<StaffSalaryPaymentRecord | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Role editor state
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);

  // Login modal state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginRoleIds, setLoginRoleIds] = useState<string[]>([]);

  // Salary package modal state
  const todayStr = new Date().toISOString().split('T')[0];
  const currentMonthStr = todayStr.slice(0, 7);
  const [salaryForm, setSalaryForm] = useState({
    salaryType: 'monthly',
    basicSalary: '',
    allowances: '0',
    deductions: '0',
    effectiveFrom: todayStr,
    notes: '',
  });

  // Pay salary modal state
  const [payForm, setPayForm] = useState<{
    payPeriod: string;
    paymentDate: string;
    paymentType: SalaryPaymentType;
    bonusAmount: string;
    extraDeduction: string;
    paidAmount: string;
    paymentMethod: SalaryPaymentMethod;
    transactionReference: string;
    notes: string;
  }>({
    payPeriod: currentMonthStr,
    paymentDate: todayStr,
    paymentType: 'salary',
    bonusAmount: '0',
    extraDeduction: '0',
    paidAmount: '',
    paymentMethod: 'bank_transfer',
    transactionReference: '',
    notes: '',
  });

  const fetchStaffDetail = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [staffRes, rolesRes] = await Promise.all([
        fetch(`/api/v1/staff/${id}`),
        fetch('/api/v1/roles'),
      ]);

      const staffJson = await staffRes.json();
      if (!staffRes.ok || !staffJson.success || !staffJson.data) {
        setErrorMsg(staffJson.message || 'Staff member not found.');
        setStaff(null);
        return;
      }
      setStaff(staffJson.data);
      setSelectedRoleIds((staffJson.data.roles || []).map((r: StaffRoleItem) => r.id));
      setLoginEmail(staffJson.data.email || '');

      if (rolesRes.ok) {
        const rolesJson = await rolesRes.json();
        if (rolesJson.success && Array.isArray(rolesJson.data)) {
          setRoles(rolesJson.data.filter((r: StaffRoleItem) => r.status !== 'inactive'));
        }
      }
    } catch (e) {
      console.error('Error fetching staff detail:', e);
      setErrorMsg('Network error while loading staff profile.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchStaffDetail();
  }, [fetchStaffDetail]);

  const openPaySalaryModal = () => {
    const netPkg = staff?.currentSalary?.netReference ?? staff?.salary ?? 0;
    const paidThisMonth =
      staff?.salaryPayments
        ?.filter(
          (p) =>
            p.status === 'paid' &&
            p.payPeriod === currentMonthStr &&
            p.paymentType !== 'bonus'
        )
        .reduce((sum, p) => sum + p.paidAmount, 0) ?? 0;
    const suggested = netPkg > 0 ? Math.max(0, netPkg - paidThisMonth) : 0;

    setPayForm({
      payPeriod: currentMonthStr,
      paymentDate: todayStr,
      paymentType: 'salary',
      bonusAmount: '0',
      extraDeduction: '0',
      paidAmount: suggested > 0 ? String(suggested) : netPkg > 0 ? String(netPkg) : '',
      paymentMethod: 'bank_transfer',
      transactionReference: '',
      notes: '',
    });
    setShowPaySalaryModal(true);
  };

  const handlePayPeriodOrTypeChange = (
    nextPeriod: string,
    nextType: SalaryPaymentType,
    nextBonus: string,
    nextExtraDed: string
  ) => {
    const netPkg = staff?.currentSalary?.netReference ?? staff?.salary ?? 0;
    const bonus = Number(nextBonus || 0);
    const extraDed = Number(nextExtraDed || 0);

    if (nextType === 'salary' || nextType === 'settlement') {
      const alreadyPaid =
        staff?.salaryPayments
          ?.filter(
            (p) =>
              p.status === 'paid' &&
              p.payPeriod === nextPeriod &&
              p.paymentType !== 'bonus'
          )
          .reduce((sum, p) => sum + p.paidAmount, 0) ?? 0;
      const computed = Math.max(0, netPkg - alreadyPaid + bonus - extraDed);
      setPayForm((prev) => ({
        ...prev,
        payPeriod: nextPeriod,
        paymentType: nextType,
        bonusAmount: nextBonus,
        extraDeduction: nextExtraDed,
        paidAmount: computed > 0 ? String(computed) : prev.paidAmount,
      }));
    } else {
      setPayForm((prev) => ({
        ...prev,
        payPeriod: nextPeriod,
        paymentType: nextType,
        bonusAmount: nextBonus,
        extraDeduction: nextExtraDed,
      }));
    }
  };

  const handleToggleStatus = async () => {
    if (!staff) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const nextStatus = staff.status === 'active' ? 'inactive' : 'active';
      const res = await fetch(`/api/v1/staff/${staff.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.message || 'Failed to update status.');
      } else {
        setSuccessMsg(
          `Staff member ${nextStatus === 'active' ? 'activated' : 'deactivated'} successfully.`
        );
        setShowStatusModal(false);
        await fetchStaffDetail();
      }
    } catch {
      setErrorMsg('Network error while updating status.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveRoles = async () => {
    if (!staff) return;
    if (selectedRoleIds.length === 0) {
      setErrorMsg('Please select at least one role.');
      return;
    }
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/staff/${staff.id}/roles`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleIds: selectedRoleIds }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.message || 'Failed to assign roles.');
      } else {
        setSuccessMsg('Staff roles updated successfully.');
        setShowRolesModal(false);
        await fetchStaffDetail();
      }
    } catch {
      setErrorMsg('Network error while assigning roles.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleLoginAccessSubmit = async (enable: boolean) => {
    if (!staff) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const body: Record<string, unknown> = { enabled: enable };
      if (enable && !staff.hasLoginAccount) {
        if (!loginEmail.trim()) {
          setErrorMsg('Email is required to create an ERP login account.');
          setActionLoading(false);
          return;
        }
        body.email = loginEmail.trim();
        if (loginPassword) body.password = loginPassword;
        if (loginRoleIds.length > 0) body.roleIds = loginRoleIds;
      } else if (enable && loginPassword) {
        body.password = loginPassword;
      }

      const res = await fetch(`/api/v1/staff/${staff.id}/login-access`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.message || 'Failed to update login access.');
      } else {
        setSuccessMsg(enable ? 'ERP login access enabled.' : 'ERP login access disabled.');
        if (json.data?.temporaryPassword) {
          setTempPasswordInfo({
            password: json.data.temporaryPassword,
            notice:
              json.data.temporaryPasswordNotice ||
              'Share this one-time temporary password securely.',
          });
        }
        setLoginPassword('');
        setShowLoginModal(false);
        await fetchStaffDetail();
      }
    } catch {
      setErrorMsg('Network error while updating login access.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staff) return;
    const basic = Number(salaryForm.basicSalary);
    if (!salaryForm.basicSalary || Number.isNaN(basic) || basic <= 0) {
      setErrorMsg('Basic salary must be greater than zero.');
      return;
    }

    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/staff/${staff.id}/salary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          salaryType: salaryForm.salaryType,
          basicSalary: basic,
          allowances: Number(salaryForm.allowances || 0),
          deductions: Number(salaryForm.deductions || 0),
          effectiveFrom: salaryForm.effectiveFrom,
          notes: salaryForm.notes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.message || 'Failed to update salary information.');
      } else {
        setSuccessMsg('Salary package updated and history preserved.');
        setShowSalaryModal(false);
        setSalaryForm((prev) => ({ ...prev, basicSalary: '', notes: '' }));
        await fetchStaffDetail();
      }
    } catch {
      setErrorMsg('Network error while saving salary record.');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePaySalarySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staff) return;
    const amount = Number(payForm.paidAmount);
    if (!payForm.paidAmount || Number.isNaN(amount) || amount <= 0) {
      setErrorMsg('Paid amount must be greater than zero.');
      return;
    }

    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/v1/staff/${staff.id}/salary-payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payPeriod: payForm.payPeriod,
          paymentDate: payForm.paymentDate,
          paymentType: payForm.paymentType,
          bonusAmount: Number(payForm.bonusAmount || 0),
          extraDeduction: Number(payForm.extraDeduction || 0),
          paidAmount: amount,
          paymentMethod: payForm.paymentMethod,
          transactionReference: payForm.transactionReference.trim() || null,
          notes: payForm.notes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.message || 'Failed to record salary payment.');
      } else {
        setSuccessMsg(
          `Salary payout ${json.data?.paymentCode || ''} (${formatINR(amount)}) recorded successfully.`
        );
        setShowPaySalaryModal(false);
        setActiveTab('payouts');
        await fetchStaffDetail();
      }
    } catch {
      setErrorMsg('Network error while recording salary payment.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleVoidPaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staff || !voidTarget) return;
    if (voidReason.trim().length < 3) {
      setErrorMsg('Please enter a reason (at least 3 characters) to void this payout.');
      return;
    }

    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/v1/staff/${staff.id}/salary-payments/${voidTarget.id}/void`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: voidReason.trim() }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.message || 'Failed to void salary payment.');
      } else {
        setSuccessMsg(`Voucher ${voidTarget.paymentCode} has been voided.`);
        setVoidTarget(null);
        setVoidReason('');
        await fetchStaffDetail();
      }
    } catch {
      setErrorMsg('Network error while voiding salary payment.');
    } finally {
      setActionLoading(false);
    }
  };

  const filteredPayments = useMemo(() => {
    const list = staff?.salaryPayments || [];
    return list.filter((p) => {
      if (filterPeriod && p.payPeriod !== filterPeriod) return false;
      if (filterType !== 'all' && p.paymentType !== filterType) return false;
      if (filterStatus !== 'all' && p.status !== filterStatus) return false;
      return true;
    });
  }, [staff?.salaryPayments, filterPeriod, filterType, filterStatus]);

  const handleExportLedger = () => {
    if (!staff || filteredPayments.length === 0) return;
    const headers = [
      'Voucher No',
      'Employee Code',
      'Staff Name',
      'Pay Period',
      'Payment Date',
      'Payment Type',
      'Method',
      'Reference',
      'Paid Amount',
      'Status',
      'Notes',
    ];
    const rows = filteredPayments.map((p) => [
      p.paymentCode,
      staff.employeeCode,
      `"${staff.fullName}"`,
      p.payPeriod,
      formatDateOnly(p.paymentDate),
      p.paymentType,
      p.paymentMethod,
      `"${p.transactionReference || ''}"`,
      p.paidAmount,
      p.status,
      `"${p.notes || ''}"`,
    ]);
    const csv =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csv));
    link.setAttribute(
      'download',
      `${staff.employeeCode}_salary_ledger_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 space-y-3">
        <div className="w-8 h-8 rounded-full border-4 border-slate-200 border-t-[#346CB0] animate-spin" />
        <span className="text-sm font-medium text-[#84909D]">Loading staff profile...</span>
      </div>
    );
  }

  if (!staff) {
    return (
      <div className="space-y-4">
        <Breadcrumbs items={[{ label: 'Staff Management', to: '/staff' }, { label: 'Not Found' }]} />
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-xs">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-bold text-[#303943]">{errorMsg || 'Staff member not found'}</p>
          <Button variant="secondary" onClick={() => navigate('/staff')}>
            Back to Staff Directory
          </Button>
        </div>
      </div>
    );
  }

  const isOwner = staff.roles.some((r) => r.slug === 'owner');
  const initials = getInitials(staff.fullName);
  const netPackage = staff.currentSalary?.netReference ?? staff.salary ?? 0;
  const payoutSummary = staff.salaryPaymentSummary;
  const totalPaidLifetime = payoutSummary?.totalPaidLifetime ?? 0;
  const paidThisMonth = payoutSummary?.paidCurrentPeriod ?? 0;
  const monthRemaining = payoutSummary?.currentMonthRemaining ?? 0;

  return (
    <div className="space-y-6 pb-12">
      {/* =====================================================================
          SECTION A: TOP HEADER & SUMMARY CARD BANNER (Matches MemberDetailPage)
      ===================================================================== */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <Breadcrumbs
            items={[
              { label: 'Staff Management', to: '/staff' },
              { label: staff.fullName, badge: staff.employeeCode },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => navigate('/staff')}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#84909D] hover:text-[#303943] transition-colors cursor-pointer shadow-xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>

            {!staff.salaryRestricted && (
              <button
                onClick={openPaySalaryModal}
                className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-[#346CB0] hover:bg-blue-600 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                <Wallet className="w-3.5 h-3.5 text-blue-200" />
                <span>+ Pay Salary</span>
              </button>
            )}

            <button
              onClick={() => navigate(`/staff/${staff.id}/edit`)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5 text-blue-300" />
              <span>Edit Staff</span>
            </button>
          </div>
        </div>

        {/* Alerts */}
        {errorMsg && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between text-rose-700 text-xs sm:text-sm font-medium">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg(null)} className="p-1 hover:bg-rose-100 rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {successMsg && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-emerald-700 text-xs sm:text-sm font-medium">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg(null)} className="p-1 hover:bg-emerald-100 rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {tempPasswordInfo && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5 text-amber-900">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider">
                One-Time Temporary Password Generated
              </p>
              <button
                onClick={() => setTempPasswordInfo(null)}
                className="text-xs font-semibold hover:underline"
              >
                Dismiss
              </button>
            </div>
            <p className="text-xs">{tempPasswordInfo.notice}</p>
            <p className="font-mono text-sm font-bold bg-white/80 inline-block px-3 py-1 rounded-lg border border-amber-200">
              {tempPasswordInfo.password}
            </p>
          </div>
        )}

        {/* Top Summary Card Banner */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            {/* Identity line */}
            <div className="flex items-center space-x-4">
              {staff.profilePhoto ? (
                <img
                  src={staff.profilePhoto}
                  alt={staff.fullName}
                  className="w-14 h-14 rounded-2xl object-cover shadow-sm border border-slate-300/40 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#303943] to-[#1E293B] text-white flex items-center justify-center font-extrabold text-xl shadow-sm border border-slate-300/40 shrink-0">
                  {initials}
                </div>
              )}

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold text-[#303943] tracking-tight">{staff.fullName}</h1>
                  <span className="px-2.5 py-0.5 rounded-md bg-[#EBF3FB] text-[#346CB0] font-mono text-xs font-bold border border-blue-200/80">
                    {staff.employeeCode}
                  </span>
                  <StatusBadge status={staff.status} />
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#84909D]">
                  <span className="flex items-center space-x-1">
                    <Building2 className="w-3.5 h-3.5 text-[#346CB0]" />
                    <span className="font-semibold text-slate-700">
                      {staff.designation || 'Staff Member'}
                      {staff.department ? ` • ${staff.department}` : ''}
                    </span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      Joined: {formatDateOnly(staff.joiningDate || staff.createdAt)}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {/* 4 Top Metric Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-center sm:text-left">
                <span className="block text-[11px] font-semibold text-[#84909D] uppercase tracking-wider">
                  Net Package
                </span>
                <span className="text-base font-extrabold text-[#303943]">
                  {staff.salaryRestricted ? 'Restricted' : formatINR(netPackage)}
                </span>
              </div>

              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/60 text-center sm:text-left">
                <span className="block text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
                  Paid This Month
                </span>
                <span className="text-base font-extrabold text-emerald-800">
                  {staff.salaryRestricted ? '—' : formatINR(paidThisMonth)}
                </span>
              </div>

              <div className="px-3.5 py-2.5 rounded-xl bg-blue-50/60 border border-blue-200/60 text-center sm:text-left">
                <span className="block text-[11px] font-semibold text-blue-700 uppercase tracking-wider">
                  Total Disbursed
                </span>
                <span className="text-base font-extrabold text-blue-900">
                  {staff.salaryRestricted ? '—' : formatINR(totalPaidLifetime)}
                </span>
              </div>

              <div
                className={`px-3.5 py-2.5 rounded-xl text-center sm:text-left ${
                  !staff.salaryRestricted && monthRemaining > 0
                    ? 'bg-amber-50/70 border border-amber-200/80 text-amber-900'
                    : 'bg-slate-50 border border-slate-200/70 text-[#303943]'
                }`}
              >
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#84909D]">
                  Month Balance
                </span>
                <span
                  className={`text-base font-extrabold ${
                    !staff.salaryRestricted && monthRemaining > 0
                      ? 'text-amber-700'
                      : 'text-slate-600'
                  }`}
                >
                  {staff.salaryRestricted ? '—' : formatINR(monthRemaining)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          MAIN WORKSPACE: LEFT SUMMARY SIDEBAR + RIGHT TABBED CONTENT
      ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ===================================================================
            SECTION B: LEFT SIDEBAR – STAFF SUMMARY
        =================================================================== */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-5">
            {/* Avatar & Quick Badges */}
            <div className="flex flex-col items-center text-center space-y-3 pb-4 border-b border-slate-100">
              {staff.profilePhoto ? (
                <img
                  src={staff.profilePhoto}
                  alt={staff.fullName}
                  className="w-20 h-20 rounded-3xl object-cover shadow-md border-2 border-white"
                />
              ) : (
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-[#1E293B] to-[#346CB0] text-white flex items-center justify-center font-extrabold text-2xl shadow-md border-2 border-white">
                  {initials}
                </div>
              )}

              <div>
                <h2 className="text-lg font-bold text-[#303943]">{staff.fullName}</h2>
                <div className="flex items-center justify-center space-x-2 mt-1">
                  <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {staff.employeeCode}
                  </span>
                  <StatusBadge status={staff.status} />
                </div>
              </div>

              {/* Quick Communication Actions */}
              <div className="flex items-center space-x-2 pt-2">
                <a
                  href={`tel:${staff.phone}`}
                  title="Call Staff"
                  className="w-8 h-8 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#346CB0] flex items-center justify-center transition-colors border border-blue-200/60"
                >
                  <Phone className="w-3.5 h-3.5" />
                </a>
                <a
                  href={`https://wa.me/${staff.phone.replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  title="WhatsApp"
                  className="w-8 h-8 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 flex items-center justify-center transition-colors border border-emerald-200/60"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                </a>
                {staff.email && (
                  <a
                    href={`mailto:${staff.email}`}
                    title="Send Email"
                    className="w-8 h-8 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 flex items-center justify-center transition-colors border border-purple-200/60"
                  >
                    <Mail className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            {/* Key-Value Staff Details */}
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-100/70">
                <span className="text-[#84909D] font-medium flex items-center space-x-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>Mobile:</span>
                </span>
                <span className="font-bold text-[#303943]">{staff.phone}</span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-100/70">
                <span className="text-[#84909D] font-medium flex items-center space-x-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>Email:</span>
                </span>
                <span
                  className="font-semibold text-slate-700 truncate max-w-[180px] text-right"
                  title={staff.email || '-'}
                >
                  {staff.email || '-'}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-100/70">
                <span className="text-[#84909D] font-medium flex items-center space-x-1.5">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  <span>Department:</span>
                </span>
                <span className="font-semibold text-slate-700">{staff.department || '—'}</span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-100/70">
                <span className="text-[#84909D] font-medium flex items-center space-x-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                  <span>Employment:</span>
                </span>
                <span className="font-semibold text-slate-700">
                  {formatEmploymentType(staff.employmentType)}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-100/70">
                <span className="text-[#84909D] font-medium flex items-center space-x-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Joined Date:</span>
                </span>
                <span className="font-semibold text-slate-700">
                  {formatDateOnly(staff.joiningDate || staff.createdAt)}
                </span>
              </div>

              <div className="flex items-center justify-between py-1">
                <span className="text-[#84909D] font-medium flex items-center space-x-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#346CB0]" />
                  <span>ERP Access:</span>
                </span>
                <span className="font-bold text-[#346CB0]">
                  {staff.hasLoginAccess
                    ? 'Enabled'
                    : staff.hasLoginAccount
                    ? 'Disabled'
                    : 'No Account'}
                </span>
              </div>
            </div>

            {/* 3 Mini Statistic Cards */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/60 text-center">
                <span className="block text-[10px] font-semibold text-[#84909D] uppercase">Roles</span>
                <span className="text-sm font-bold text-[#303943]">{staff.roles.length}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-blue-50/50 border border-blue-200/60 text-center">
                <span className="block text-[10px] font-semibold text-blue-700 uppercase">Payouts</span>
                <span className="text-sm font-bold text-blue-900">
                  {staff.salaryRestricted ? '—' : payoutSummary?.totalPaymentsCount ?? 0}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200/60 text-center">
                <span className="block text-[10px] font-semibold text-emerald-700 uppercase">
                  Last Paid
                </span>
                <span className="text-xs font-bold text-emerald-900">
                  {staff.salaryRestricted
                    ? '—'
                    : payoutSummary?.lastPaymentAmount
                    ? formatINR(payoutSummary.lastPaymentAmount)
                    : '₹0'}
                </span>
              </div>
            </div>

            {/* Assigned Roles Tags */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <span className="text-[11px] font-bold text-[#84909D] uppercase tracking-wider flex items-center space-x-1">
                <Tag className="w-3 h-3 text-[#346CB0]" />
                <span>Assigned Roles</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {staff.roles.length > 0 ? (
                  staff.roles.map((r) => (
                    <Badge key={r.id} variant={r.slug === 'owner' ? 'frozen' : 'info'}>
                      {r.name}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-[#84909D]">No ERP roles assigned</span>
                )}
              </div>
            </div>

            {/* Quick Staff Governance Actions */}
            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 gap-2">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ShieldCheck className="w-3.5 h-3.5" />}
                  onClick={() => {
                    if (!staff.hasLoginAccount) {
                      setShowLoginModal(true);
                    } else {
                      setShowRolesModal(true);
                    }
                  }}
                >
                  Manage Roles
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<KeyRound className="w-3.5 h-3.5" />}
                  disabled={isOwner && staff.hasLoginAccess}
                  onClick={() => setShowLoginModal(true)}
                >
                  {staff.hasLoginAccess ? 'Disable Login' : 'Enable Login'}
                </Button>
              </div>
              <Button
                variant={staff.status === 'active' ? 'danger' : 'primary'}
                size="sm"
                disabled={isOwner && staff.status === 'active'}
                icon={
                  staff.status === 'active' ? (
                    <PowerOff className="w-3.5 h-3.5" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )
                }
                onClick={() => setShowStatusModal(true)}
              >
                {staff.status === 'active' ? 'Deactivate Staff' : 'Activate Staff'}
              </Button>
            </div>
          </div>
        </div>

        {/* ===================================================================
            SECTION C: RIGHT SECTION – 5 TABS (Matches MemberDetailPage)
        =================================================================== */}
        <div className="lg:col-span-8 space-y-5">
          {/* Navigation Tab Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-1.5 shadow-xs flex items-center space-x-1 overflow-x-auto">
            {(
              [
                { id: 'profile', label: '1. Profile', icon: User },
                { id: 'employment', label: '2. Employment', icon: Briefcase },
                { id: 'account', label: '3. Account & Roles', icon: ShieldCheck },
                { id: 'salary', label: '4. Salary Package', icon: IndianRupee },
                { id: 'payouts', label: '5. Pay Salary & Ledger', icon: Wallet },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 min-w-[125px] inline-flex items-center justify-center space-x-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    active
                      ? 'bg-[#0F172A] text-white shadow-xs'
                      : 'text-[#84909D] hover:text-[#303943] hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: PROFILE */}
          {activeTab === 'profile' && (
            <div className="space-y-5">
              {/* Card 1: Personal Details */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-[#346CB0] flex items-center justify-center font-bold text-xs">
                      1
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">Personal Details</h3>
                  </div>
                  <span className="text-[11px] text-[#84909D] font-medium">
                    Core Staff Information
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <FieldTile label="Full Name" value={staff.fullName} bold />
                  <FieldTile label="Employee ID" value={staff.employeeCode} mono />
                  <FieldTile
                    label="Gender"
                    value={
                      staff.gender
                        ? staff.gender.charAt(0).toUpperCase() + staff.gender.slice(1)
                        : '—'
                    }
                  />
                  <FieldTile label="Date of Birth" value={formatDateOnly(staff.dateOfBirth)} />
                  <FieldTile label="Designation" value={staff.designation || '—'} />
                  <FieldTile label="Department" value={staff.department || '—'} />
                </div>
              </div>

              {/* Card 2: Contact & Address */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-[#346CB0] flex items-center justify-center font-bold text-xs">
                      2
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">Contact &amp; Address</h3>
                  </div>
                  <span className="text-[11px] text-[#84909D] font-medium">Reachability</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FieldTile label="Phone Number" value={staff.phone} mono bold />
                  <FieldTile label="Email Address" value={staff.email || '—'} />
                  <FieldTile label="Emergency Contact" value={staff.emergencyContact || '—'} />
                  <div className="sm:col-span-3 p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D]">
                      Residential Address
                    </span>
                    <span className="text-xs font-semibold text-[#303943] inline-flex items-center space-x-1.5 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{staff.address || 'No address recorded'}</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EMPLOYMENT */}
          {activeTab === 'employment' && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-[#346CB0] flex items-center justify-center font-bold text-xs">
                      1
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">Employment Details</h3>
                  </div>
                  <StatusBadge status={staff.status} />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <FieldTile label="Employee Code" value={staff.employeeCode} mono bold />
                  <FieldTile label="Department" value={staff.department || '—'} />
                  <FieldTile label="Designation" value={staff.designation || '—'} />
                  <FieldTile
                    label="Employment Type"
                    value={formatEmploymentType(staff.employmentType)}
                  />
                  <FieldTile label="Joining Date" value={formatDateOnly(staff.joiningDate)} />
                  <FieldTile
                    label="Employment Status"
                    value={staff.status === 'active' ? 'Active' : 'Inactive'}
                  />
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-[#346CB0] flex items-center justify-center font-bold text-xs">
                      2
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">Record Audit Metadata</h3>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FieldTile label="Profile Created On" value={formatDateOnly(staff.createdAt)} />
                  <FieldTile label="Last Updated On" value={formatDateOnly(staff.updatedAt)} />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ACCOUNT & ROLES */}
          {activeTab === 'account' && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-[#346CB0] flex items-center justify-center font-bold text-xs">
                      1
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">ERP Login Account</h3>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={isOwner && staff.hasLoginAccess}
                    onClick={() => setShowLoginModal(true)}
                  >
                    {staff.hasLoginAccess
                      ? 'Disable Login'
                      : staff.hasLoginAccount
                      ? 'Re-enable Login'
                      : 'Create Login Account'}
                  </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
                    <span className="block text-[11px] font-semibold text-[#84909D] mb-1">
                      Account Status
                    </span>
                    {staff.hasLoginAccess ? (
                      <Badge variant="active">Active (Login Allowed)</Badge>
                    ) : staff.hasLoginAccount ? (
                      <Badge variant="pending">Disabled (Login Blocked)</Badge>
                    ) : (
                      <Badge variant="inactive">No Login Account</Badge>
                    )}
                  </div>
                  <FieldTile
                    label="Login Email"
                    value={staff.hasLoginAccount ? staff.email || '—' : '—'}
                  />
                  <FieldTile
                    label="Last Login"
                    value={
                      staff.lastLoginAt
                        ? new Date(staff.lastLoginAt).toLocaleString('en-IN')
                        : 'Never logged in'
                    }
                  />
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-lg bg-blue-100 text-[#346CB0] flex items-center justify-center font-bold text-xs">
                      2
                    </span>
                    <h3 className="text-sm font-bold text-[#303943]">
                      Assigned Roles &amp; Effective Permissions
                    </h3>
                  </div>
                  {staff.hasLoginAccount && (
                    <Button size="sm" variant="secondary" onClick={() => setShowRolesModal(true)}>
                      Edit Roles
                    </Button>
                  )}
                </div>

                {!staff.hasLoginAccount ? (
                  <p className="text-xs text-[#64748B]">
                    This employee does not have an ERP login account. Click &ldquo;Create Login
                    Account&rdquo; above to grant access and assign roles.
                  </p>
                ) : staff.roles.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No roles assigned yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {staff.roles.map((r) => (
                      <Badge key={r.id} variant={r.slug === 'owner' ? 'frozen' : 'info'}>
                        {r.name}
                      </Badge>
                    ))}
                  </div>
                )}

                {staff.effectivePermissions.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-slate-100">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-[#84909D]">
                      Effective Permissions ({staff.effectivePermissions.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {staff.effectivePermissions.map((perm) => (
                        <span
                          key={perm}
                          className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono text-[#334155]"
                        >
                          {perm}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: SALARY PACKAGE & REVISION HISTORY */}
          {activeTab === 'salary' && (
            <div className="space-y-5">
              {staff.salaryRestricted ? (
                <RestrictedSalaryCard />
              ) : (
                <>
                  {/* Dark Hero Banner (Matches MemberDetailPage Current Subscription Banner) */}
                  <div className="bg-gradient-to-r from-[#0F172A] to-[#1E293B] border border-slate-700 text-white rounded-2xl p-6 shadow-md">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center space-x-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                            Current Compensation Package
                          </span>
                          {staff.currentSalary && (
                            <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold uppercase tracking-wider">
                              <CheckCircle2 className="w-3 h-3" />
                              <span className="capitalize">{staff.currentSalary.salaryType}</span>
                            </span>
                          )}
                        </div>

                        <h3 className="text-2xl font-extrabold text-white">
                          {staff.currentSalary
                            ? formatINR(staff.currentSalary.netReference)
                            : staff.salary
                            ? formatINR(staff.salary)
                            : 'Not Configured'}
                        </h3>

                        {staff.currentSalary ? (
                          <p className="text-xs text-slate-300">
                            Basic: <strong className="text-white">{formatINR(staff.currentSalary.basicSalary)}</strong>{' '}
                            &bull; Allowances:{' '}
                            <strong className="text-emerald-300">
                              +{formatINR(staff.currentSalary.allowances)}
                            </strong>{' '}
                            &bull; Deductions:{' '}
                            <strong className="text-rose-300">
                              -{formatINR(staff.currentSalary.deductions)}
                            </strong>{' '}
                            &bull; Effective {formatDateOnly(staff.currentSalary.effectiveFrom)}
                          </p>
                        ) : (
                          <p className="text-xs text-slate-400">
                            Configure basic salary, allowances, and deductions to track payroll accurately.
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                          onClick={() => setShowSalaryModal(true)}
                          className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Revise Package</span>
                        </button>
                        <button
                          onClick={openPaySalaryModal}
                          className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-[#346CB0] hover:bg-blue-600 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          <span>Pay Salary</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Salary Revision History Table */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/60 flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-[#303943]">
                          Salary Revision History
                        </h3>
                        <span className="text-[11px] text-[#84909D]">
                          Historical compensation packages remain preserved on every revision
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
                        Revisions: {staff.salaryHistory.length}
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50/80 text-[#84909D] font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                            <th className="py-3 px-4 border-r border-slate-200">Effective From</th>
                            <th className="py-3 px-4 border-r border-slate-200">Type</th>
                            <th className="py-3 px-4 border-r border-slate-200">Basic (₹)</th>
                            <th className="py-3 px-4 border-r border-slate-200">Allowances</th>
                            <th className="py-3 px-4 border-r border-slate-200">Deductions</th>
                            <th className="py-3 px-4 border-r border-slate-200">Net Package</th>
                            <th className="py-3 px-4 border-r border-slate-200">Status</th>
                            <th className="py-3 px-4">Notes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium text-[#303943]">
                          {staff.salaryHistory.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-8 text-center text-xs text-[#84909D]">
                                No salary package configured yet. Click &ldquo;Revise Package&rdquo; to set up.
                              </td>
                            </tr>
                          ) : (
                            staff.salaryHistory.map((h) => (
                              <tr key={h.id} className="hover:bg-slate-50/60 transition-colors">
                                <td className="py-3 px-4 font-semibold border-r border-slate-200/60">
                                  {formatDateOnly(h.effectiveFrom)}
                                </td>
                                <td className="py-3 px-4 capitalize border-r border-slate-200/60">
                                  {h.salaryType}
                                </td>
                                <td className="py-3 px-4 font-mono border-r border-slate-200/60">
                                  {formatINR(h.basicSalary)}
                                </td>
                                <td className="py-3 px-4 font-mono text-emerald-700 border-r border-slate-200/60">
                                  +{formatINR(h.allowances)}
                                </td>
                                <td className="py-3 px-4 font-mono text-rose-700 border-r border-slate-200/60">
                                  -{formatINR(h.deductions)}
                                </td>
                                <td className="py-3 px-4 font-mono font-bold text-[#303943] border-r border-slate-200/60">
                                  {formatINR(h.netReference)}
                                </td>
                                <td className="py-3 px-4 border-r border-slate-200/60">
                                  {h.isCurrent ? (
                                    <Badge variant="active">Current</Badge>
                                  ) : (
                                    <Badge variant="inactive">Previous</Badge>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-[#64748B]">{h.notes || '—'}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 5: PAY SALARY & PAYOUT LEDGER (Supplier-Profile Ledger Style) */}
          {activeTab === 'payouts' && (
            <div className="space-y-5">
              {staff.salaryRestricted ? (
                <RestrictedSalaryCard />
              ) : (
                <>
                  {/* Dark Payroll Ledger Summary Banner */}
                  <div className="bg-gradient-to-r from-[#0F172A] to-[#1E293B] border border-slate-700 text-white rounded-2xl p-6 shadow-md">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center space-x-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                            Staff Salary Account &amp; Ledger
                          </span>
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30 text-[10px] font-bold uppercase tracking-wider">
                            <Clock className="w-3 h-3" />
                            <span>{formatPayPeriod(currentMonthStr)}</span>
                          </span>
                        </div>
                        <h3 className="text-xl font-extrabold text-white">
                          Salary Disbursements &amp; Advances
                        </h3>
                        <p className="text-xs text-slate-300">
                          Monthly Net Package:{' '}
                          <strong className="text-white">{formatINR(netPackage)}</strong> &bull;
                          Paid ({formatPayPeriod(currentMonthStr)}):{' '}
                          <strong className="text-emerald-300">{formatINR(paidThisMonth)}</strong>{' '}
                          &bull; Remaining:{' '}
                          <strong className={monthRemaining > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                            {formatINR(monthRemaining)}
                          </strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <div className="px-4 py-2 rounded-xl bg-white/10 backdrop-blur-sm border border-white/20 text-center">
                          <span className="block text-[10px] font-semibold text-slate-300 uppercase">
                            Lifetime Paid
                          </span>
                          <span className="text-base font-extrabold text-emerald-400">
                            {formatINR(totalPaidLifetime)}
                          </span>
                        </div>
                        <button
                          onClick={openPaySalaryModal}
                          className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-[#346CB0] hover:bg-blue-600 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Pay Salary</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Ledger Filter Toolbar */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1 min-w-[260px]">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#84909D] mb-1">
                            Pay Month
                          </label>
                          <input
                            type="month"
                            value={filterPeriod}
                            onChange={(e) => setFilterPeriod(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#303943] bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#84909D] mb-1">
                            Payment Type
                          </label>
                          <select
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#303943] bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20"
                          >
                            <option value="all">All Types</option>
                            <option value="salary">Monthly Salary</option>
                            <option value="advance">Salary Advance</option>
                            <option value="bonus">Bonus / Incentive</option>
                            <option value="settlement">Full Settlement</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#84909D] mb-1">
                            Status
                          </label>
                          <select
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#303943] bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20"
                          >
                            <option value="all">All Statuses</option>
                            <option value="paid">Paid</option>
                            <option value="voided">Voided</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        {(filterPeriod || filterType !== 'all' || filterStatus !== 'all') && (
                          <button
                            onClick={() => {
                              setFilterPeriod('');
                              setFilterType('all');
                              setFilterStatus('all');
                            }}
                            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#64748B] hover:bg-slate-50 cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                        <button
                          onClick={handleExportLedger}
                          disabled={filteredPayments.length === 0}
                          className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-bold text-[#303943] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[#346CB0]" />
                          <span>Export CSV</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Salary Payment Ledger Table */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-slate-200/80 bg-slate-50/60 flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-[#303943]">
                          Salary Payment Ledger
                        </h3>
                        <span className="text-[11px] text-[#84909D]">
                          Auditable voucher history for salaries, advances, and bonuses
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200">
                        Entries: {filteredPayments.length}
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50/80 text-[#84909D] font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                            <th className="py-3 px-4 border-r border-slate-200">Voucher #</th>
                            <th className="py-3 px-4 border-r border-slate-200">Pay Month</th>
                            <th className="py-3 px-4 border-r border-slate-200">Paid Date</th>
                            <th className="py-3 px-4 border-r border-slate-200">Type</th>
                            <th className="py-3 px-4 border-r border-slate-200">Method / Ref</th>
                            <th className="py-3 px-4 border-r border-slate-200">Amount (₹)</th>
                            <th className="py-3 px-4 border-r border-slate-200">Status</th>
                            <th className="py-3 px-4 text-center">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium text-[#303943]">
                          {filteredPayments.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-10 text-center text-xs text-[#84909D]">
                                No salary payments recorded yet. Click &ldquo;Pay Salary&rdquo; to
                                disburse salary or an advance.
                              </td>
                            </tr>
                          ) : (
                            filteredPayments.map((p) => (
                              <tr
                                key={p.id}
                                className={`hover:bg-slate-50/60 transition-colors ${
                                  p.status === 'voided' ? 'opacity-65 bg-slate-50/40' : ''
                                }`}
                              >
                                <td className="py-3 px-4 font-mono font-bold text-[#346CB0] border-r border-slate-200/60">
                                  {p.paymentCode}
                                </td>
                                <td className="py-3 px-4 font-semibold border-r border-slate-200/60">
                                  {formatPayPeriod(p.payPeriod)}
                                </td>
                                <td className="py-3 px-4 border-r border-slate-200/60">
                                  {formatDateOnly(p.paymentDate)}
                                </td>
                                <td className="py-3 px-4 border-r border-slate-200/60">
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                                    {formatPaymentType(p.paymentType)}
                                  </span>
                                </td>
                                <td className="py-3 px-4 border-r border-slate-200/60">
                                  <div className="font-semibold text-[#303943]">
                                    {formatPaymentMethod(p.paymentMethod)}
                                  </div>
                                  {p.transactionReference && (
                                    <div className="text-[10px] font-mono text-[#84909D]">
                                      Ref: {p.transactionReference}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-4 font-mono font-bold border-r border-slate-200/60">
                                  <span
                                    className={
                                      p.status === 'voided'
                                        ? 'line-through text-slate-400'
                                        : 'text-emerald-700'
                                    }
                                  >
                                    {formatINR(p.paidAmount)}
                                  </span>
                                  {(p.bonusAmount > 0 || p.extraDeduction > 0) && (
                                    <div className="text-[10px] font-normal text-[#84909D]">
                                      {p.bonusAmount > 0 ? `+${formatINR(p.bonusAmount)} bonus ` : ''}
                                      {p.extraDeduction > 0
                                        ? `-${formatINR(p.extraDeduction)} ded.`
                                        : ''}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-4 border-r border-slate-200/60">
                                  {p.status === 'paid' ? (
                                    <Badge variant="paid">Paid</Badge>
                                  ) : (
                                    <Badge variant="inactive">Voided</Badge>
                                  )}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex items-center justify-center space-x-1.5">
                                    <button
                                      onClick={() => setSelectedSlip(p)}
                                      title="View / Print Salary Slip"
                                      className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#346CB0] text-[11px] font-bold transition-colors cursor-pointer"
                                    >
                                      <Receipt className="w-3 h-3" />
                                      <span>Slip</span>
                                    </button>
                                    {p.status === 'paid' && (
                                      <button
                                        onClick={() => {
                                          setVoidTarget(p);
                                          setVoidReason('');
                                        }}
                                        title="Void Payment"
                                        className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold transition-colors cursor-pointer"
                                      >
                                        <Ban className="w-3 h-3" />
                                        <span>Void</span>
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* =====================================================================
          MODALS
      ===================================================================== */}

      {/* Activate / Deactivate Confirmation Modal */}
      <ConfirmationModal
        isOpen={showStatusModal}
        onClose={() => setShowStatusModal(false)}
        onConfirm={handleToggleStatus}
        title={staff.status === 'active' ? 'Deactivate Staff Member?' : 'Activate Staff Member?'}
        message={
          staff.status === 'active'
            ? `Deactivating ${staff.fullName} will preserve all historical records and immediately revoke any ERP login access.`
            : `Reactivating ${staff.fullName} will mark their employment status as active.`
        }
        confirmLabel={staff.status === 'active' ? 'Deactivate' : 'Activate'}
        confirmVariant={staff.status === 'active' ? 'danger' : 'primary'}
        isLoading={actionLoading}
      />

      {/* Manage Roles Modal */}
      {showRolesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#303943]/30 backdrop-blur-xs"
            onClick={() => setShowRolesModal(false)}
          />
          <div className="relative bg-white rounded-3xl p-6 max-w-lg w-full shadow-glass-lg space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#303943]">
                Manage Roles — {staff.fullName}
              </h3>
              <button
                onClick={() => setShowRolesModal(false)}
                className="p-1 rounded-xl text-[#84909D] hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {roles.map((r) => {
                const checked = selectedRoleIds.includes(r.id);
                return (
                  <label
                    key={r.id}
                    className={`flex items-start space-x-3 p-3 rounded-2xl border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[#EBF3FB]/70 border-[#346CB0]/40'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedRoleIds((prev) =>
                          prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id]
                        )
                      }
                      className="mt-0.5 rounded text-[#346CB0]"
                    />
                    <div>
                      <p className="text-xs font-bold text-[#1E293B]">{r.name}</p>
                      {r.description && (
                        <p className="text-[11px] text-[#64748B]">{r.description}</p>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end space-x-2.5 pt-2">
              <Button variant="secondary" size="sm" onClick={() => setShowRolesModal(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={actionLoading}
                onClick={handleSaveRoles}
              >
                Save Roles
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Login Access Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#303943]/30 backdrop-blur-xs"
            onClick={() => setShowLoginModal(false)}
          />
          <div className="relative bg-white rounded-3xl p-6 max-w-lg w-full shadow-glass-lg space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#303943]">
                {staff.hasLoginAccess
                  ? 'Disable ERP Login Access'
                  : staff.hasLoginAccount
                  ? 'Re-enable ERP Login Access'
                  : 'Create ERP Login Account'}
              </h3>
              <button
                onClick={() => setShowLoginModal(false)}
                className="p-1 rounded-xl text-[#84909D] hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {staff.hasLoginAccess ? (
              <p className="text-xs text-[#64748B] leading-relaxed">
                Disabling login access will prevent <strong>{staff.fullName}</strong> from logging
                into the ERP while keeping their employment profile and historical records intact.
              </p>
            ) : (
              <div className="space-y-4">
                {!staff.hasLoginAccount && (
                  <TextInput
                    label="Login Email"
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="staff@ironpulse.com"
                  />
                )}
                <TextInput
                  label={
                    staff.hasLoginAccount ? 'Reset Password (Optional)' : 'Password (Optional)'
                  }
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Leave blank to keep existing or auto-generate"
                />
                {!staff.hasLoginAccount && roles.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
                      Assign Initial Roles
                    </label>
                    <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                      {roles.map((r) => (
                        <label
                          key={r.id}
                          className="flex items-center space-x-2 p-2 rounded-xl border border-slate-200 text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={loginRoleIds.includes(r.id)}
                            onChange={() =>
                              setLoginRoleIds((prev) =>
                                prev.includes(r.id)
                                  ? prev.filter((x) => x !== r.id)
                                  : [...prev, r.id]
                              )
                            }
                          />
                          <span className="font-semibold">{r.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end space-x-2.5 pt-2">
              <Button variant="secondary" size="sm" onClick={() => setShowLoginModal(false)}>
                Cancel
              </Button>
              <Button
                variant={staff.hasLoginAccess ? 'danger' : 'primary'}
                size="sm"
                loading={actionLoading}
                onClick={() => handleLoginAccessSubmit(!staff.hasLoginAccess)}
              >
                {staff.hasLoginAccess ? 'Disable Login Access' : 'Enable Login Access'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Revise Salary Package Modal */}
      {showSalaryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#303943]/30 backdrop-blur-xs"
            onClick={() => setShowSalaryModal(false)}
          />
          <form
            onSubmit={handleSaveSalary}
            className="relative bg-white rounded-3xl p-6 max-w-lg w-full shadow-glass-lg space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#303943]">
                Revise Salary Package — {staff.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setShowSalaryModal(false)}
                className="p-1 rounded-xl text-[#84909D] hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SelectInput
                label="Salary Type"
                value={salaryForm.salaryType}
                onChange={(e) =>
                  setSalaryForm((prev) => ({ ...prev, salaryType: e.target.value }))
                }
                options={[
                  { label: 'Monthly', value: 'monthly' },
                  { label: 'Hourly', value: 'hourly' },
                ]}
              />
              <TextInput
                label="Basic Salary"
                type="number"
                min="1"
                step="0.01"
                required
                value={salaryForm.basicSalary}
                onChange={(e) =>
                  setSalaryForm((prev) => ({ ...prev, basicSalary: e.target.value }))
                }
              />
              <TextInput
                label="Allowances"
                type="number"
                min="0"
                step="0.01"
                value={salaryForm.allowances}
                onChange={(e) =>
                  setSalaryForm((prev) => ({ ...prev, allowances: e.target.value }))
                }
              />
              <TextInput
                label="Deductions"
                type="number"
                min="0"
                step="0.01"
                value={salaryForm.deductions}
                onChange={(e) =>
                  setSalaryForm((prev) => ({ ...prev, deductions: e.target.value }))
                }
              />
              <TextInput
                label="Effective From Date"
                type="date"
                required
                value={salaryForm.effectiveFrom}
                onChange={(e) =>
                  setSalaryForm((prev) => ({ ...prev, effectiveFrom: e.target.value }))
                }
              />
              <TextInput
                label="Salary Notes"
                value={salaryForm.notes}
                onChange={(e) => setSalaryForm((prev) => ({ ...prev, notes: e.target.value }))}
                placeholder="Optional increment/revision notes"
              />
            </div>

            <div className="flex justify-end space-x-2.5 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowSalaryModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={actionLoading}>
                Save Salary Package
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Pay Salary Modal */}
      {showPaySalaryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#303943]/30 backdrop-blur-xs"
            onClick={() => setShowPaySalaryModal(false)}
          />
          <form
            onSubmit={handlePaySalarySubmit}
            className="relative bg-white rounded-3xl p-6 max-w-xl w-full shadow-glass-lg space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-[#303943]">
                  Pay Staff Salary — {staff.fullName}
                </h3>
                <p className="text-[11px] text-[#84909D]">
                  {staff.employeeCode} &bull; Current Net Package: {formatINR(netPackage)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPaySalaryModal(false)}
                className="p-1 rounded-xl text-[#84909D] hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Period Payable Snapshot */}
            {(() => {
              const alreadyPaidForPeriod =
                staff.salaryPayments
                  ?.filter(
                    (p) =>
                      p.status === 'paid' &&
                      p.payPeriod === payForm.payPeriod &&
                      p.paymentType !== 'bonus'
                  )
                  .reduce((sum, p) => sum + p.paidAmount, 0) ?? 0;
              const remainingForPeriod = Math.max(0, netPackage - alreadyPaidForPeriod);
              return (
                <div className="grid grid-cols-3 gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-[#84909D]">
                      Package Net
                    </span>
                    <span className="text-xs font-extrabold text-[#303943]">
                      {formatINR(netPackage)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-emerald-700">
                      Paid ({formatPayPeriod(payForm.payPeriod)})
                    </span>
                    <span className="text-xs font-extrabold text-emerald-800">
                      {formatINR(alreadyPaidForPeriod)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-amber-700">
                      Balance Due
                    </span>
                    <span className="text-xs font-extrabold text-amber-800">
                      {formatINR(remainingForPeriod)}
                    </span>
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B] mb-1.5">
                  Pay Month <span className="text-rose-500">*</span>
                </label>
                <input
                  type="month"
                  required
                  value={payForm.payPeriod}
                  onChange={(e) =>
                    handlePayPeriodOrTypeChange(
                      e.target.value,
                      payForm.paymentType,
                      payForm.bonusAmount,
                      payForm.extraDeduction
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#1E293B] bg-white focus:outline-none focus:ring-2 focus:ring-[#346CB0]/20"
                />
              </div>

              <TextInput
                label="Payment Date"
                type="date"
                required
                value={payForm.paymentDate}
                onChange={(e) =>
                  setPayForm((prev) => ({ ...prev, paymentDate: e.target.value }))
                }
              />

              <SelectInput
                label="Payment Type"
                value={payForm.paymentType}
                onChange={(e) =>
                  handlePayPeriodOrTypeChange(
                    payForm.payPeriod,
                    e.target.value as SalaryPaymentType,
                    payForm.bonusAmount,
                    payForm.extraDeduction
                  )
                }
                options={[
                  { label: 'Monthly Salary', value: 'salary' },
                  { label: 'Salary Advance', value: 'advance' },
                  { label: 'Bonus / Incentive', value: 'bonus' },
                  { label: 'Full Settlement', value: 'settlement' },
                ]}
              />

              <SelectInput
                label="Payment Method"
                value={payForm.paymentMethod}
                onChange={(e) =>
                  setPayForm((prev) => ({
                    ...prev,
                    paymentMethod: e.target.value as SalaryPaymentMethod,
                  }))
                }
                options={[
                  { label: 'Bank Transfer / NEFT / IMPS', value: 'bank_transfer' },
                  { label: 'UPI', value: 'upi' },
                  { label: 'Cash', value: 'cash' },
                  { label: 'Card', value: 'card' },
                  { label: 'Cheque', value: 'cheque' },
                ]}
              />

              <TextInput
                label="Bonus / Extra Incentive (₹)"
                type="number"
                min="0"
                step="0.01"
                value={payForm.bonusAmount}
                onChange={(e) =>
                  handlePayPeriodOrTypeChange(
                    payForm.payPeriod,
                    payForm.paymentType,
                    e.target.value,
                    payForm.extraDeduction
                  )
                }
              />

              <TextInput
                label="Leave / Other Deduction (₹)"
                type="number"
                min="0"
                step="0.01"
                value={payForm.extraDeduction}
                onChange={(e) =>
                  handlePayPeriodOrTypeChange(
                    payForm.payPeriod,
                    payForm.paymentType,
                    payForm.bonusAmount,
                    e.target.value
                  )
                }
              />

              <TextInput
                label="Amount to Pay Now (₹)"
                type="number"
                min="1"
                step="0.01"
                required
                value={payForm.paidAmount}
                onChange={(e) =>
                  setPayForm((prev) => ({ ...prev, paidAmount: e.target.value }))
                }
              />

              <TextInput
                label="Transaction / UTR Reference"
                value={payForm.transactionReference}
                onChange={(e) =>
                  setPayForm((prev) => ({ ...prev, transactionReference: e.target.value }))
                }
                placeholder="UPI ID, UTR, or Cheque #"
              />
            </div>

            <TextAreaInput
              label="Remarks / Notes"
              rows={2}
              value={payForm.notes}
              onChange={(e) => setPayForm((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="Optional note for this salary voucher"
            />

            <div className="flex justify-end space-x-2.5 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowPaySalaryModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={actionLoading}>
                Confirm &amp; Pay Salary
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Void Salary Payment Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#303943]/30 backdrop-blur-xs"
            onClick={() => setVoidTarget(null)}
          />
          <form
            onSubmit={handleVoidPaymentSubmit}
            className="relative bg-white rounded-3xl p-6 max-w-md w-full shadow-glass-lg space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#303943]">
                Void Salary Voucher {voidTarget.paymentCode}
              </h3>
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="p-1 rounded-xl text-[#84909D] hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#64748B]">
              Voiding marks this <strong>{formatINR(voidTarget.paidAmount)}</strong> payout as
              reversed in the audit trail without deleting the voucher record.
            </p>
            <TextAreaInput
              label="Reason for Voiding"
              required
              rows={3}
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="e.g., Duplicate entry or bank transfer bounced"
            />
            <div className="flex justify-end space-x-2.5 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setVoidTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="danger" size="sm" loading={actionLoading}>
                Void Voucher
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Salary Voucher / Slip Modal */}
      {selectedSlip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#303943]/40 backdrop-blur-xs"
            onClick={() => setSelectedSlip(null)}
          />
          <div className="relative bg-white rounded-3xl p-6 max-w-lg w-full shadow-glass-lg space-y-5">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#346CB0]">
                  IronPulse Fitness Club &bull; Salary Payout Voucher
                </span>
                <h3 className="text-lg font-extrabold text-[#303943] font-mono mt-0.5">
                  {selectedSlip.paymentCode}
                </h3>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-[#0F172A] text-white text-xs font-bold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  onClick={() => setSelectedSlip(null)}
                  className="p-1.5 rounded-xl text-[#84909D] hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <FieldTile label="Staff Name" value={staff.fullName} bold />
              <FieldTile label="Employee ID" value={staff.employeeCode} mono />
              <FieldTile
                label="Department / Role"
                value={`${staff.department || '—'} • ${staff.designation || '—'}`}
              />
              <FieldTile label="Pay Period" value={formatPayPeriod(selectedSlip.payPeriod)} bold />
              <FieldTile label="Payment Date" value={formatDateOnly(selectedSlip.paymentDate)} />
              <FieldTile label="Payment Type" value={formatPaymentType(selectedSlip.paymentType)} />
            </div>

            <div className="rounded-2xl border border-slate-200 overflow-hidden text-xs">
              <div className="px-4 py-2 bg-slate-50 font-bold text-[#84909D] uppercase text-[10px] border-b border-slate-200">
                Compensation Snapshot &amp; Breakdown
              </div>
              <div className="p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Package Basic Salary</span>
                  <span className="font-mono font-semibold">
                    {formatINR(selectedSlip.baseSalarySnapshot)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Package Allowances</span>
                  <span className="font-mono text-emerald-700">
                    +{formatINR(selectedSlip.allowancesSnapshot)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Package Deductions</span>
                  <span className="font-mono text-rose-700">
                    -{formatINR(selectedSlip.deductionsSnapshot)}
                  </span>
                </div>
                {selectedSlip.bonusAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Bonus / Incentive</span>
                    <span className="font-mono text-emerald-700">
                      +{formatINR(selectedSlip.bonusAmount)}
                    </span>
                  </div>
                )}
                {selectedSlip.extraDeduction > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Leave / Extra Deduction</span>
                    <span className="font-mono text-rose-700">
                      -{formatINR(selectedSlip.extraDeduction)}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-sm font-extrabold text-[#303943]">
                  <span>Amount Disbursed</span>
                  <span className="font-mono text-emerald-700">
                    {formatINR(selectedSlip.paidAmount)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B] pt-1">
              <span>
                Method: <strong>{formatPaymentMethod(selectedSlip.paymentMethod)}</strong>
                {selectedSlip.transactionReference
                  ? ` (Ref: ${selectedSlip.transactionReference})`
                  : ''}
              </span>
              <span>
                Status:{' '}
                <strong className={selectedSlip.status === 'voided' ? 'text-rose-600' : 'text-emerald-700'}>
                  {selectedSlip.status.toUpperCase()}
                </strong>
              </span>
            </div>

            {selectedSlip.notes && (
              <p className="text-xs text-[#64748B] bg-slate-50 p-3 rounded-xl border border-slate-200">
                <strong>Notes:</strong> {selectedSlip.notes}
              </p>
            )}
            {selectedSlip.voidReason && (
              <p className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl border border-rose-200">
                <strong>Void Reason:</strong> {selectedSlip.voidReason}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const FieldTile: React.FC<{
  label: string;
  value: string;
  mono?: boolean;
  bold?: boolean;
}> = ({ label, value, mono, bold }) => (
  <div className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/50">
    <span className="block text-[11px] font-semibold text-[#84909D]">{label}</span>
    <span
      className={`text-xs ${bold ? 'font-bold' : 'font-semibold'} text-[#303943] ${
        mono ? 'font-mono' : ''
      } break-words`}
    >
      {value}
    </span>
  </div>
);

const RestrictedSalaryCard: React.FC = () => (
  <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2 shadow-xs">
    <Lock className="w-7 h-7 text-slate-400 mx-auto" />
    <p className="text-sm font-bold text-[#303943]">Salary Information Restricted</p>
    <p className="text-xs text-[#64748B]">
      You do not have permission to view or disburse salary details for staff members.
    </p>
  </div>
);
