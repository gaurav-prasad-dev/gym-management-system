import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { DataTable, ColumnDef, StatPill } from '../../components/common/DataTable';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Badge } from '../../components/common/Badge';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import {
  Users,
  UserCheck,
  UserX,
  ShieldOff,
  Eye,
  Edit2,
  PowerOff,
  CheckCircle2,
  Building2,
  AlertCircle,
  KeyRound,
  X,
} from 'lucide-react';
import {
  StaffRecord,
  StaffStats,
  StaffRoleItem,
  formatDateOnly,
  getInitials,
} from './staffTypes';

export const StaffDirectoryPage: React.FC = () => {
  const navigate = useNavigate();

  const [staffList, setStaffList] = useState<StaffRecord[]>([]);
  const [stats, setStats] = useState<StaffStats>({
    totalStaff: 0,
    activeStaff: 0,
    inactiveStaff: 0,
    staffWithoutLogin: 0,
    departments: [],
  });
  const [roles, setRoles] = useState<StaffRoleItem[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [search, setSearch] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [departmentFilter, setDepartmentFilter] = useState<string>('');
  const [loginFilter, setLoginFilter] = useState<string>('');
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({});

  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [modalStaff, setModalStaff] = useState<{
    id: string;
    name: string;
    action: 'activate' | 'deactivate';
  } | null>(null);
  const [modalLoading, setModalLoading] = useState<boolean>(false);

  const fetchStatsAndRoles = useCallback(async () => {
    try {
      const [statsRes, rolesRes] = await Promise.all([
        fetch('/api/v1/staff/stats'),
        fetch('/api/v1/roles'),
      ]);

      if (statsRes.ok) {
        const statsJson = await statsRes.json();
        if (statsJson.success && statsJson.data) {
          setStats(statsJson.data);
        }
      }

      if (rolesRes.ok) {
        const rolesJson = await rolesRes.json();
        if (rolesJson.success && Array.isArray(rolesJson.data)) {
          setRoles(rolesJson.data.filter((r: StaffRoleItem) => r.status !== 'inactive'));
        }
      }
    } catch (e) {
      console.error('Error loading staff metadata:', e);
    }
  }, []);

  const fetchStaff = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortBy,
        sortOrder,
      });

      const effectiveSearch = search.trim() || columnFilters.fullName || columnFilters.employeeCode || '';
      if (effectiveSearch) params.append('search', effectiveSearch);

      const effectiveStatus = statusFilter || columnFilters.status || '';
      if (effectiveStatus) params.append('status', effectiveStatus);

      if (roleFilter) params.append('roleId', roleFilter);

      const effectiveDepartment = departmentFilter || columnFilters.department || '';
      if (effectiveDepartment) params.append('department', effectiveDepartment);

      if (columnFilters.designation) params.append('designation', columnFilters.designation);
      if (loginFilter) params.append('loginAccess', loginFilter);

      const res = await fetch(`/api/v1/staff?${params.toString()}`);
      const json = await res.json();

      if (!res.ok || !json.success) {
        setErrorMsg(json.message || 'Failed to load staff directory.');
        setStaffList([]);
        return;
      }

      setStaffList(json.data || []);
      if (json.pagination) {
        setTotalCount(json.pagination.total);
        setTotalPages(Math.max(1, json.pagination.totalPages));
      }
    } catch (e) {
      console.error('Error fetching staff:', e);
      setErrorMsg('Network error while loading staff directory.');
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, search, statusFilter, roleFilter, departmentFilter, loginFilter, columnFilters, sortBy, sortOrder]);

  useEffect(() => {
    fetchStatsAndRoles();
  }, [fetchStatsAndRoles]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const handleSort = (key: string) => {
    if (sortBy === key) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortOrder('asc');
    }
  };

  const handleColumnFilterChange = (key: string, val: string) => {
    setColumnFilters((prev) => ({ ...prev, [key]: val }));
    setPage(1);
  };

  const clearAllFilters = () => {
    setSearch('');
    setRoleFilter('');
    setStatusFilter('');
    setDepartmentFilter('');
    setLoginFilter('');
    setColumnFilters({});
    setPage(1);
  };

  const handleConfirmStatusChange = async () => {
    if (!modalStaff) return;
    setModalLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const nextStatus = modalStaff.action === 'activate' ? 'active' : 'inactive';
      const res = await fetch(`/api/v1/staff/${modalStaff.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setErrorMsg(json.message || 'Failed to update staff status.');
      } else {
        setSuccessMsg(
          `${modalStaff.name} has been ${nextStatus === 'active' ? 'activated' : 'deactivated'}.`
        );
        setModalStaff(null);
        await Promise.all([fetchStaff(), fetchStatsAndRoles()]);
      }
    } catch (e) {
      console.error('Error updating staff status:', e);
      setErrorMsg('Network error while updating staff status.');
    } finally {
      setModalLoading(false);
    }
  };

  const handleExport = () => {
    if (staffList.length === 0) return;
    const headers = [
      'Employee ID',
      'Full Name',
      'Phone',
      'Email',
      'Department',
      'Designation',
      'Roles',
      'Joining Date',
      'Employment Status',
      'Login Access',
    ];
    const rows = staffList.map((s) => [
      s.employeeCode,
      `"${s.fullName}"`,
      `"${s.phone}"`,
      `"${s.email || ''}"`,
      `"${s.department || ''}"`,
      `"${s.designation || ''}"`,
      `"${s.roles.map((r) => r.name).join(', ') || 'None'}"`,
      formatDateOnly(s.joiningDate),
      s.status,
      s.hasLoginAccess ? 'Enabled' : s.hasLoginAccount ? 'Disabled' : 'No Account',
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `staff_directory_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const statPills: StatPill[] = [
    { label: 'Active', count: stats.activeStaff, color: 'green' },
    { label: 'Inactive', count: stats.inactiveStaff, color: 'amber' },
    { label: 'No Login', count: stats.staffWithoutLogin, color: 'blue' },
  ];

  const columns: ColumnDef<StaffRecord>[] = [
    {
      key: 'employeeCode',
      label: 'Employee ID',
      sortable: true,
      filterable: true,
      filterPlaceholder: 'EMP-...',
      render: (row) => (
        <button
          onClick={() => navigate(`/staff/${row.id}`)}
          className="font-mono font-bold text-[#346CB0] hover:underline text-left cursor-pointer"
        >
          {row.employeeCode}
        </button>
      ),
    },
    {
      key: 'fullName',
      label: 'Employee Name',
      sortable: true,
      filterable: true,
      filterPlaceholder: 'Name...',
      render: (row) => (
        <div className="flex items-center space-x-3">
          {row.profilePhoto ? (
            <img
              src={row.profilePhoto}
              alt={row.fullName}
              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#1E293B] text-white flex items-center justify-center font-bold text-xs shrink-0">
              {getInitials(row.fullName)}
            </div>
          )}
          <div className="min-w-0">
            <button
              onClick={() => navigate(`/staff/${row.id}`)}
              className="font-bold text-[#1E293B] hover:text-[#346CB0] text-left block leading-tight truncate cursor-pointer"
            >
              {row.fullName}
            </button>
            {row.department && (
              <div className="flex items-center space-x-1 text-[11px] text-[#64748B] mt-0.5">
                <Building2 className="w-3 h-3 text-slate-400" />
                <span>{row.department}</span>
              </div>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'phone',
      label: 'Phone Number',
      sortable: false,
      render: (row) => (
        <span className="font-mono text-slate-700 font-medium">{row.phone}</span>
      ),
    },
    {
      key: 'email',
      label: 'Email',
      sortable: false,
      render: (row) => (
        <span className="text-slate-600 text-xs">{row.email || '—'}</span>
      ),
    },
    {
      key: 'designation',
      label: 'Designation',
      sortable: true,
      filterable: true,
      filterPlaceholder: 'Designation...',
      render: (row) => (
        <span className="text-[#303943] font-semibold">{row.designation || '—'}</span>
      ),
    },
    {
      key: 'roles',
      label: 'Assigned Role',
      sortable: false,
      render: (row) => {
        if (!row.hasLoginAccount) {
          return <Badge variant="inactive">No Login</Badge>;
        }
        if (row.roles.length === 0) {
          return <Badge variant="pending">Unassigned</Badge>;
        }
        return (
          <div className="flex flex-wrap gap-1">
            {row.roles.map((role) => (
              <Badge key={role.id} variant={role.slug === 'owner' ? 'frozen' : 'info'}>
                {role.name}
              </Badge>
            ))}
          </div>
        );
      },
    },
    {
      key: 'joiningDate',
      label: 'Joining Date',
      sortable: true,
      render: (row) => (
        <span className="text-slate-600 font-medium text-xs">
          {formatDateOnly(row.joiningDate)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Employment Status',
      sortable: true,
      render: (row) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge status={row.status} />
          <span className="inline-flex items-center space-x-1 text-[10px] font-semibold text-[#84909D]">
            <KeyRound className="w-2.5 h-2.5" />
            <span>
              {row.hasLoginAccess
                ? 'Login Active'
                : row.hasLoginAccount
                ? 'Login Disabled'
                : 'No Login'}
            </span>
          </span>
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      width: 'w-32 text-right',
      render: (row) => {
        const isOwner = row.roles.some((r) => r.slug === 'owner');
        return (
          <div className="flex items-center justify-end space-x-1.5">
            <button
              onClick={() => navigate(`/staff/${row.id}`)}
              title="View Profile"
              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#346CB0] hover:bg-blue-50 transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4" />
            </button>
            <button
              onClick={() => navigate(`/staff/${row.id}/edit`)}
              title="Edit Staff"
              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            {row.status === 'active' ? (
              <button
                onClick={() =>
                  setModalStaff({ id: row.id, name: row.fullName, action: 'deactivate' })
                }
                disabled={isOwner}
                title={isOwner ? 'Owner account cannot be deactivated' : 'Deactivate Staff'}
                className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-600 hover:bg-rose-50 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <PowerOff className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() =>
                  setModalStaff({ id: row.id, name: row.fullName, action: 'activate' })
                }
                title="Activate Staff"
                className="p-1.5 rounded-lg text-[#64748B] hover:text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
              </button>
            )}
          </div>
        );
      },
    },
  ];

  const hasActiveFilters = Boolean(
    search ||
      roleFilter ||
      statusFilter ||
      departmentFilter ||
      loginFilter ||
      Object.values(columnFilters).some(Boolean)
  );

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: 'Staff Management' }]} />

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <StatCard
          title="Total Staff"
          value={stats.totalStaff}
          icon={<Users className="w-5 h-5" />}
          accent="blue"
        />
        <StatCard
          title="Active Staff"
          value={stats.activeStaff}
          icon={<UserCheck className="w-5 h-5" />}
          accent="green"
        />
        <StatCard
          title="Inactive Staff"
          value={stats.inactiveStaff}
          icon={<UserX className="w-5 h-5" />}
          accent="yellow"
        />
        <StatCard
          title="Staff Without Login"
          value={stats.staffWithoutLogin}
          icon={<ShieldOff className="w-5 h-5" />}
          accent="purple"
        />
      </div>

      {/* Feedback Banners */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between text-rose-700 text-xs sm:text-sm font-medium">
          <div className="flex items-center space-x-2.5">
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
          <div className="flex items-center space-x-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="p-1 hover:bg-emerald-100 rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white/85 backdrop-blur-md rounded-2xl border border-slate-200/80 shadow-glass-sm p-4 flex flex-wrap items-center gap-3">
        <div className="min-w-[160px] flex-1 sm:flex-initial">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#84909D] mb-1">
            Role
          </label>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#303943] focus:outline-none focus:border-[#346CB0]"
          >
            <option value="">All Roles</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-[150px] flex-1 sm:flex-initial">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#84909D] mb-1">
            Employment Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#303943] focus:outline-none focus:border-[#346CB0]"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div className="min-w-[160px] flex-1 sm:flex-initial">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#84909D] mb-1">
            Department
          </label>
          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#303943] focus:outline-none focus:border-[#346CB0]"
          >
            <option value="">All Departments</option>
            {stats.departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-[160px] flex-1 sm:flex-initial">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#84909D] mb-1">
            Login Access
          </label>
          <select
            value={loginFilter}
            onChange={(e) => {
              setLoginFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#303943] focus:outline-none focus:border-[#346CB0]"
          >
            <option value="">All Accounts</option>
            <option value="enabled">Login Enabled</option>
            <option value="disabled">Login Disabled</option>
            <option value="none">Without Login Account</option>
          </select>
        </div>

        {hasActiveFilters && (
          <div className="self-end pb-0.5">
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-[#346CB0] bg-[#EBF3FB] hover:bg-[#DCECF7] transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* Staff Directory Table */}
      <DataTable<StaffRecord>
        title="Staff Directory"
        subtitle="Manage gym employees, designations, roles, and ERP login access"
        statPills={statPills}
        primaryAction={{
          label: 'Add Staff',
          onClick: () => navigate('/staff/add'),
        }}
        totalCountText={`Total ${totalCount} Staff`}
        columns={columns}
        data={staffList}
        isLoading={isLoading}
        emptyMessage="No staff members found"
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search by name, employee ID, phone, or email..."
        columnFilters={columnFilters}
        onColumnFilterChange={handleColumnFilterChange}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={handleSort}
        onExport={handleExport}
        pagination={{
          page,
          limit,
          total: totalCount,
          totalPages,
          onPageChange: (p) => setPage(p),
          onLimitChange: (l) => {
            setLimit(l);
            setPage(1);
          },
        }}
      />

      {/* Activate / Deactivate Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(modalStaff)}
        onClose={() => setModalStaff(null)}
        onConfirm={handleConfirmStatusChange}
        title={
          modalStaff?.action === 'deactivate'
            ? 'Deactivate Staff Member?'
            : 'Activate Staff Member?'
        }
        message={
          modalStaff?.action === 'deactivate'
            ? `Are you sure you want to deactivate ${modalStaff?.name}? Their historical records will be preserved, and any linked ERP login access will be suspended immediately.`
            : `Are you sure you want to reactivate ${modalStaff?.name}?`
        }
        confirmLabel={modalStaff?.action === 'deactivate' ? 'Deactivate Staff' : 'Activate Staff'}
        confirmVariant={modalStaff?.action === 'deactivate' ? 'danger' : 'primary'}
        isLoading={modalLoading}
      />
    </div>
  );
};
