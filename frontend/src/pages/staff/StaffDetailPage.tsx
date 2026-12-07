import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { TextInput, SelectInput } from '../../components/common/FormFields';
import { formatINR } from '../../utils/formatCurrency';
import {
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
} from 'lucide-react';
import {
  StaffDetailRecord,
  StaffRoleItem,
  formatDateOnly,
  formatEmploymentType,
  getInitials,
} from './staffTypes';

type DetailTab = 'personal' | 'employment' | 'account' | 'salary';

export const StaffDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const navState = (location.state || {}) as {
    createdSuccess?: boolean;
    updatedSuccess?: boolean;
    temporaryPassword?: string | null;
    temporaryPasswordNotice?: string | null;
  };

  const [staff, setStaff] = useState<StaffDetailRecord | null>(null);
  const [roles, setRoles] = useState<StaffRoleItem[]>([]);
  const [activeTab, setActiveTab] = useState<DetailTab>('personal');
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

  // Modals
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showRolesModal, setShowRolesModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showSalaryModal, setShowSalaryModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Role editor state
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);

  // Login modal state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginRoleIds, setLoginRoleIds] = useState<string[]>([]);

  // Salary modal state
  const todayStr = new Date().toISOString().split('T')[0];
  const [salaryForm, setSalaryForm] = useState({
    salaryType: 'monthly',
    basicSalary: '',
    allowances: '0',
    deductions: '0',
    effectiveFrom: todayStr,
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
    } catch (e) {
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
    } catch (e) {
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
        setSuccessMsg(
          enable ? 'ERP login access enabled.' : 'ERP login access disabled.'
        );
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
    } catch (e) {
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
        setSuccessMsg('Salary record added and history updated.');
        setShowSalaryModal(false);
        setSalaryForm((prev) => ({ ...prev, basicSalary: '', notes: '' }));
        await fetchStaffDetail();
      }
    } catch (e) {
      setErrorMsg('Network error while saving salary record.');
    } finally {
      setActionLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 text-center text-xs font-medium text-[#84909D]">
        Loading staff profile...
      </div>
    );
  }

  if (!staff) {
    return (
      <div className="space-y-4">
        <Breadcrumbs items={[{ label: 'Staff Management', to: '/staff' }, { label: 'Not Found' }]} />
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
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

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Staff Management', to: '/staff' },
          { label: staff.fullName, badge: staff.employeeCode },
        ]}
      />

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

      {/* Profile Header Card */}
      <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-slate-200/80 shadow-glass p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          {staff.profilePhoto ? (
            <img
              src={staff.profilePhoto}
              alt={staff.fullName}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-slate-200 shadow-sm shrink-0"
            />
          ) : (
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#1E293B] text-white flex items-center justify-center font-bold text-xl shadow-sm shrink-0">
              {getInitials(staff.fullName)}
            </div>
          )}

          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-[#303943]">{staff.fullName}</h1>
              <span className="px-2.5 py-0.5 rounded-lg bg-[#EBF3FB] text-[#346CB0] font-mono text-xs font-bold border border-blue-200/70">
                {staff.employeeCode}
              </span>
              <StatusBadge status={staff.status} />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
              {staff.designation && (
                <span className="font-semibold text-[#303943]">{staff.designation}</span>
              )}
              {staff.department && (
                <span className="inline-flex items-center space-x-1">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{staff.department}</span>
                </span>
              )}
              <span className="inline-flex items-center space-x-1 font-mono">
                <Phone className="w-3.5 h-3.5" />
                <span>{staff.phone}</span>
              </span>
              {staff.email && (
                <span className="inline-flex items-center space-x-1">
                  <Mail className="w-3.5 h-3.5" />
                  <span>{staff.email}</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {staff.hasLoginAccess ? (
                <Badge variant="active">Login Enabled</Badge>
              ) : staff.hasLoginAccount ? (
                <Badge variant="pending">Login Disabled</Badge>
              ) : (
                <Badge variant="inactive">No Login Account</Badge>
              )}
              {staff.roles.map((r) => (
                <Badge key={r.id} variant={r.slug === 'owner' ? 'frozen' : 'info'}>
                  {r.name}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            icon={<Edit2 className="w-3.5 h-3.5" />}
            onClick={() => navigate(`/staff/${staff.id}/edit`)}
          >
            Edit Staff
          </Button>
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
            {staff.status === 'active' ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'personal', label: 'Personal Information', icon: User },
            { id: 'employment', label: 'Employment Details', icon: Briefcase },
            { id: 'account', label: 'Account & Roles', icon: ShieldCheck },
            { id: 'salary', label: 'Salary Information', icon: IndianRupee },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center space-x-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#0F172A] text-white shadow-sm'
                  : 'bg-white/80 text-[#64748B] border border-slate-200/80 hover:text-[#303943] hover:bg-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-slate-200/80 shadow-glass p-6">
        {activeTab === 'personal' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <InfoItem label="Full Name" value={staff.fullName} />
            <InfoItem label="Phone Number" value={staff.phone} mono />
            <InfoItem label="Email Address" value={staff.email || '—'} />
            <InfoItem
              label="Gender"
              value={
                staff.gender
                  ? staff.gender.charAt(0).toUpperCase() + staff.gender.slice(1)
                  : '—'
              }
            />
            <InfoItem label="Date of Birth" value={formatDateOnly(staff.dateOfBirth)} />
            <InfoItem label="Emergency Contact" value={staff.emergencyContact || '—'} />
            <div className="sm:col-span-2 lg:col-span-3">
              <InfoItem
                label="Address"
                value={staff.address || '—'}
                icon={<MapPin className="w-3.5 h-3.5 text-slate-400" />}
              />
            </div>
          </div>
        )}

        {activeTab === 'employment' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <InfoItem label="Employee ID" value={staff.employeeCode} mono />
            <InfoItem
              label="Joining Date"
              value={formatDateOnly(staff.joiningDate)}
              icon={<Calendar className="w-3.5 h-3.5 text-slate-400" />}
            />
            <InfoItem label="Department" value={staff.department || '—'} />
            <InfoItem label="Designation" value={staff.designation || '—'} />
            <InfoItem
              label="Employment Type"
              value={formatEmploymentType(staff.employmentType)}
            />
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[#84909D] mb-1.5">
                Employment Status
              </span>
              <StatusBadge status={staff.status} />
            </div>
            <InfoItem label="Record Created" value={formatDateOnly(staff.createdAt)} />
            <InfoItem label="Last Updated" value={formatDateOnly(staff.updatedAt)} />
          </div>
        )}

        {activeTab === 'account' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pb-5 border-b border-slate-100">
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#84909D] mb-1.5">
                  ERP Login Account Status
                </span>
                {staff.hasLoginAccess ? (
                  <Badge variant="active">Active (Login Allowed)</Badge>
                ) : staff.hasLoginAccount ? (
                  <Badge variant="pending">Disabled (Login Blocked)</Badge>
                ) : (
                  <Badge variant="inactive">No Login Account</Badge>
                )}
              </div>
              <InfoItem label="Login Email" value={staff.hasLoginAccount ? staff.email || '—' : '—'} />
              <InfoItem
                label="Last Login"
                value={
                  staff.lastLoginAt
                    ? new Date(staff.lastLoginAt).toLocaleString('en-IN')
                    : 'Never logged in'
                }
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#1E293B]">Assigned Roles</h3>
                {staff.hasLoginAccount && (
                  <Button size="sm" variant="secondary" onClick={() => setShowRolesModal(true)}>
                    Edit Roles
                  </Button>
                )}
              </div>

              {!staff.hasLoginAccount ? (
                <p className="text-xs text-[#64748B]">
                  This employee does not have an ERP login account. Click &ldquo;Enable Login&rdquo; above to create one and assign roles.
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
            </div>

            {staff.effectivePermissions.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <h3 className="text-sm font-bold text-[#1E293B]">
                  Effective Permissions ({staff.effectivePermissions.length})
                </h3>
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
        )}

        {activeTab === 'salary' && (
          <div className="space-y-6">
            {staff.salaryRestricted ? (
              <div className="p-8 text-center space-y-2 bg-slate-50 rounded-2xl border border-slate-200">
                <Lock className="w-6 h-6 text-slate-400 mx-auto" />
                <p className="text-sm font-bold text-[#303943]">
                  Salary Information Restricted
                </p>
                <p className="text-xs text-[#64748B]">
                  You do not have permission to view salary details for staff members.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#1E293B]">
                      Basic Salary Configuration
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      Updates preserve full historical salary records.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={() => setShowSalaryModal(true)}
                  >
                    Update Salary
                  </Button>
                </div>

                {staff.currentSalary ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                    <InfoItem
                      label="Salary Type"
                      value={staff.currentSalary.salaryType === 'hourly' ? 'Hourly' : 'Monthly'}
                    />
                    <InfoItem
                      label="Basic Salary"
                      value={formatINR(staff.currentSalary.basicSalary)}
                      mono
                    />
                    <InfoItem
                      label="Allowances"
                      value={formatINR(staff.currentSalary.allowances)}
                      mono
                    />
                    <InfoItem
                      label="Deductions"
                      value={formatINR(staff.currentSalary.deductions)}
                      mono
                    />
                    <InfoItem
                      label="Effective From"
                      value={formatDateOnly(staff.currentSalary.effectiveFrom)}
                    />
                    {staff.currentSalary.notes && (
                      <div className="col-span-full pt-2 border-t border-slate-200/70">
                        <InfoItem label="Salary Notes" value={staff.currentSalary.notes} />
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    No salary record configured yet.
                  </p>
                )}

                {staff.salaryHistory.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#84909D]">
                      Salary History
                    </h4>
                    <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-[#475569] uppercase text-[11px] font-bold">
                          <tr>
                            <th className="py-2.5 px-3.5 border-b border-slate-200">Effective From</th>
                            <th className="py-2.5 px-3.5 border-b border-slate-200">Type</th>
                            <th className="py-2.5 px-3.5 border-b border-slate-200">Basic</th>
                            <th className="py-2.5 px-3.5 border-b border-slate-200">Allowances</th>
                            <th className="py-2.5 px-3.5 border-b border-slate-200">Deductions</th>
                            <th className="py-2.5 px-3.5 border-b border-slate-200">Status</th>
                            <th className="py-2.5 px-3.5 border-b border-slate-200">Notes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {staff.salaryHistory.map((h) => (
                            <tr key={h.id} className="border-b last:border-b-0 border-slate-100">
                              <td className="py-2.5 px-3.5 font-medium">
                                {formatDateOnly(h.effectiveFrom)}
                              </td>
                              <td className="py-2.5 px-3.5 capitalize">{h.salaryType}</td>
                              <td className="py-2.5 px-3.5 font-mono">{formatINR(h.basicSalary)}</td>
                              <td className="py-2.5 px-3.5 font-mono">{formatINR(h.allowances)}</td>
                              <td className="py-2.5 px-3.5 font-mono">{formatINR(h.deductions)}</td>
                              <td className="py-2.5 px-3.5">
                                {h.isCurrent ? (
                                  <Badge variant="active">Current</Badge>
                                ) : (
                                  <Badge variant="inactive">Previous</Badge>
                                )}
                              </td>
                              <td className="py-2.5 px-3.5 text-[#64748B]">{h.notes || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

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
            <p className="text-xs text-[#64748B]">
              Select one or more roles for this staff member. Changes apply immediately on the backend.
            </p>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {roles.map((r) => {
                const checked = selectedRoleIds.includes(r.id);
                return (
                  <label
                    key={r.id}
                    className={`flex items-start space-x-2.5 p-3 rounded-xl border cursor-pointer ${
                      checked ? 'bg-[#EBF3FB] border-[#346CB0]' : 'border-slate-200'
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
                  label={staff.hasLoginAccount ? 'Reset Password (Optional)' : 'Password (Optional)'}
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

      {/* Update Salary Modal */}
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
                Update Salary — {staff.fullName}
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
                onChange={(e) =>
                  setSalaryForm((prev) => ({ ...prev, notes: e.target.value }))
                }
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
                Save Salary Record
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

const InfoItem: React.FC<{
  label: string;
  value: string;
  mono?: boolean;
  icon?: React.ReactNode;
}> = ({ label, value, mono, icon }) => (
  <div>
    <span className="block text-[11px] font-bold uppercase tracking-wider text-[#84909D] mb-1">
      {label}
    </span>
    <div className="flex items-center space-x-1.5 text-sm font-semibold text-[#1E293B]">
      {icon}
      <span className={mono ? 'font-mono' : ''}>{value}</span>
    </div>
  </div>
);
