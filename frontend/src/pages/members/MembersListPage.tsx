import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { DataTable, ColumnDef, StatPill, BulkActionItem } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import {
  MapPin,
  Eye,
  SquarePen,
  Archive,
  PowerOff,
  CheckCircle2,
  CreditCard,
  Trash2,
  RotateCcw,
  AlertCircle,
  FileText,
  Calendar,
  User,
  Phone,
  CalendarClock,
  Snowflake,
  AlertTriangle,
  PauseCircle,
  MoreVertical,
  ShieldCheck,
  Download,
  X,
} from 'lucide-react';

export interface MemberRecord {
  id: string;
  memberCode: string;
  firstName: string;
  lastName: string;
  fullName: string;
  profileImage?: string | null;
  phone: string;
  alternatePhone?: string | null;
  email?: string | null;
  gender?: string | null;
  city?: string | null;
  state?: string | null;
  status: string;
  membershipStatus?: string;
  currentMembership?: {
    id: string;
    planNameSnapshot: string;
    status: string;
    startDate: string;
    endDate: string;
  } | null;
  source?: string | null;
  occupation?: string | null;
  joiningDate?: string | null;
  createdAt: string;
  memberships?: {
    id: string;
    planNameSnapshot: string;
    status: string;
    startDate: string;
    endDate: string;
  }[];
}

interface MemberStats {
  totalMembers: number;
  activeMembers: number;
  inactiveMembers: number;
  frozenMembers: number;
  expiredMembers: number;
  archivedMembers: number;
  newThisMonth: number;
}

export interface MembersListPageProps {
  onNavigateAdd?: () => void;
  onNavigateDetail?: (id: string) => void;
  onNavigateEdit?: (id: string) => void;
}

type StatusFilterKey = 'all' | 'active' | 'frozen' | 'expired' | 'inactive' | 'archived';
type ActivityPreset = 'all' | 'today' | '7d' | 'month' | 'custom';

export const MembersListPage: React.FC<MembersListPageProps> = ({
  onNavigateAdd,
  onNavigateDetail,
  onNavigateEdit,
}) => {
  const navigate = useNavigate();

  const handleAdd = () => {
    if (onNavigateAdd) onNavigateAdd();
    else navigate('/members/add');
  };

  const handleDetail = (id: string) => {
    if (onNavigateDetail) onNavigateDetail(id);
    else navigate(`/members/${id}`);
  };

  const handleEdit = (id: string) => {
    if (onNavigateEdit) onNavigateEdit(id);
    else navigate(`/members/${id}/edit`);
  };

  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [stats, setStats] = useState<MemberStats>({
    totalMembers: 0,
    activeMembers: 0,
    inactiveMembers: 0,
    frozenMembers: 0,
    expiredMembers: 0,
    archivedMembers: 0,
    newThisMonth: 0,
  });
  const [statusTab, setStatusTab] = useState<StatusFilterKey>('all');
  const [activityPreset, setActivityPreset] = useState<ActivityPreset>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkActionLoading, setBulkActionLoading] = useState<boolean>(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  // Modal State
  const [activeModalMember, setActiveModalMember] = useState<{
    id: string;
    name: string;
    action: 'activate' | 'deactivate' | 'archive' | 'restore' | 'delete';
  } | null>(null);
  const [modalLoading, setModalLoading] = useState<boolean>(false);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    if (openMenuId) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openMenuId]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const fetchStats = async () => {
    try {
      const res = await fetch('/api/v1/members/stats');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setStats(json.data);
        }
      }
    } catch (e) {
      console.error('Error fetching member stats:', e);
    }
  };

  const fetchMembers = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortBy,
        sortOrder,
      });

      if (search.trim()) params.append('search', search.trim());
      const effectiveStatus =
        columnFilters.membershipStatus ||
        columnFilters.status ||
        (statusTab !== 'all' ? statusTab : '');
      if (effectiveStatus) params.append('status', effectiveStatus);
      if (columnFilters.city) params.append('city', columnFilters.city);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const res = await fetch(`/api/v1/members?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const loadedMembers = json.data as MemberRecord[];
          setMembers(loadedMembers);
          const loadedIdSet = new Set(loadedMembers.map((m) => m.id));
          setSelectedIds((prev) => prev.filter((id) => loadedIdSet.has(id)));
          if (json.pagination) {
            setTotalCount(json.pagination.total);
            setTotalPages(json.pagination.totalPages);
          }
        }
      }
    } catch (e) {
      console.error('Error fetching members:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  useEffect(() => {
    fetchMembers();
  }, [page, limit, search, columnFilters, sortBy, sortOrder, statusTab, startDate, endDate]);

  const applyActivityPreset = (preset: ActivityPreset) => {
    setActivityPreset(preset);
    const today = new Date();
    const toIso = (d: Date) => d.toISOString().slice(0, 10);

    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'today') {
      const s = toIso(today);
      setStartDate(s);
      setEndDate(s);
    } else if (preset === '7d') {
      const prev = new Date(today);
      prev.setDate(today.getDate() - 7);
      setStartDate(toIso(prev));
      setEndDate(toIso(today));
    } else if (preset === 'month') {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      setStartDate(toIso(first));
      setEndDate(toIso(today));
    }
    setPage(1);
  };

  const toggleStatusPill = (key: StatusFilterKey) => {
    setStatusTab((prev) => (prev === key ? 'all' : key));
    setPage(1);
  };

  const handleSort = (key: string) => {
    if (sortBy === key) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(key);
      setSortOrder('asc');
    }
  };

  const handleColumnFilterChange = (key: string, val: string) => {
    setColumnFilters((prev) => ({ ...prev, [key]: val }));
    setPage(1);
  };

  const handleConfirmAction = async () => {
    if (!activeModalMember) return;
    setModalLoading(true);
    setActionError(null);
    try {
      let endpoint = '';
      let method: 'PATCH' | 'DELETE' = 'PATCH';
      if (activeModalMember.action === 'activate') {
        endpoint = `/api/v1/members/${activeModalMember.id}/activate`;
      } else if (activeModalMember.action === 'deactivate') {
        endpoint = `/api/v1/members/${activeModalMember.id}/deactivate`;
      } else if (activeModalMember.action === 'archive') {
        endpoint = `/api/v1/members/${activeModalMember.id}/archive`;
      } else if (activeModalMember.action === 'restore') {
        endpoint = `/api/v1/members/${activeModalMember.id}/restore`;
      } else if (activeModalMember.action === 'delete') {
        endpoint = `/api/v1/members/${activeModalMember.id}`;
        method = 'DELETE';
      }

      const res = await fetch(endpoint, { method });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        setActionError(json.message || `Failed to ${activeModalMember.action} member`);
        setActiveModalMember(null);
        return;
      }
      setActiveModalMember(null);
      await Promise.all([fetchMembers(), fetchStats()]);
    } catch (err: any) {
      setActionError(err?.message || 'Error performing member action');
      setActiveModalMember(null);
    } finally {
      setModalLoading(false);
    }
  };

  const selectedMembers = members.filter((m) => selectedIds.includes(m.id));
  const hasArchivedSelected = selectedMembers.some((m) => m.status === 'archived');
  const allActiveSelected =
    selectedMembers.length > 0 && selectedMembers.every((m) => m.status === 'active');
  const allInactiveSelected =
    selectedMembers.length > 0 && selectedMembers.every((m) => m.status === 'inactive');
  const allArchivedSelected =
    selectedMembers.length > 0 && selectedMembers.every((m) => m.status === 'archived');

  const runBulkMemberAction = async (
    action: 'activate' | 'deactivate' | 'archive' | 'restore' | 'delete'
  ) => {
    if (selectedMembers.length === 0) return;
    setBulkActionLoading(true);
    setActionError(null);

    const pastTenseMap = {
      activate: 'activated',
      deactivate: 'deactivated',
      archive: 'archived',
      restore: 'restored',
      delete: 'deleted',
    } as const;

    try {
      const results = await Promise.allSettled(
        selectedMembers.map(async (member) => {
          const isDelete = action === 'delete';
          const endpointAction =
            action === 'activate' && member.status === 'archived' ? 'restore' : action;
          const url = isDelete
            ? `/api/v1/members/${member.id}`
            : `/api/v1/members/${member.id}/${endpointAction}`;
          const res = await fetch(url, {
            method: isDelete ? 'DELETE' : 'PATCH',
          });
          const json = await res.json().catch(() => ({}));
          if (!res.ok || json.success === false) {
            throw new Error(json.message || `Failed to ${action} ${member.fullName}`);
          }
          return member.id;
        })
      );

      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failures = results
        .filter((r): r is PromiseRejectedResult => r.status === 'rejected')
        .map((r) => r.reason?.message || 'Action failed');

      if (action === 'delete') setBulkDeleteOpen(false);
      setSelectedIds([]);
      await Promise.all([fetchMembers(), fetchStats()]);

      if (succeeded > 0) {
        setToastMessage(
          `${succeeded} member${succeeded === 1 ? '' : 's'} ${pastTenseMap[action]}`
        );
      }

      if (failures.length > 0) {
        const verb = action === 'delete' ? 'deleted' : 'updated';
        setActionError(
          `${failures.length} member${failures.length === 1 ? '' : 's'} could not be ${verb}: ${failures[0]}`
        );
      }
    } catch (err: any) {
      if (action === 'delete') setBulkDeleteOpen(false);
      setActionError(err?.message || `Failed to ${action} selected members`);
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleBulkStatusAction = (
    action: 'activate' | 'deactivate' | 'archive' | 'restore'
  ) => runBulkMemberAction(action);

  const handleConfirmBulkDelete = () => runBulkMemberAction('delete');

  const escapeCsvCell = (value: string) => `"${String(value).replace(/"/g, '""')}"`;

  const handleExport = (targetMembers?: MemberRecord[]) => {
    const recordsToExport =
      targetMembers ?? (selectedMembers.length > 0 ? selectedMembers : members);
    if (recordsToExport.length === 0) return;
    const headers = [
      'Member Code',
      'Full Name',
      'Phone',
      'City',
      'Account Status',
      'Membership Status',
      'Joining Date',
    ];
    const rows = recordsToExport.map((m) => [
      escapeCsvCell(m.memberCode),
      escapeCsvCell(m.fullName),
      escapeCsvCell(m.phone),
      escapeCsvCell(m.city || ''),
      escapeCsvCell(m.status),
      escapeCsvCell(m.membershipStatus || 'none'),
      escapeCsvCell(new Date(m.joiningDate || m.createdAt).toLocaleDateString('en-GB')),
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `members_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setToastMessage(
      `${recordsToExport.length} member${recordsToExport.length === 1 ? '' : 's'} exported`
    );
  };

  const bulkActions: BulkActionItem[] = [
    {
      key: 'export',
      label: 'Export',
      icon: <Download className="w-3.5 h-3.5" />,
      tone: 'default',
      onClick: () => handleExport(selectedMembers),
    },
    {
      key: 'activate',
      label: 'Activate',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      tone: 'success',
      disabled: allActiveSelected,
      onClick: () => handleBulkStatusAction('activate'),
    },
    {
      key: 'deactivate',
      label: 'Deactivate',
      icon: <PowerOff className="w-3.5 h-3.5" />,
      tone: 'warning',
      disabled: allInactiveSelected,
      onClick: () => handleBulkStatusAction('deactivate'),
    },
    {
      key: 'archive',
      label: 'Archive',
      icon: <Archive className="w-3.5 h-3.5" />,
      tone: 'slate',
      disabled: allArchivedSelected,
      onClick: () => handleBulkStatusAction('archive'),
    },
    ...(hasArchivedSelected
      ? [
          {
            key: 'restore',
            label: 'Restore',
            icon: <RotateCcw className="w-3.5 h-3.5" />,
            tone: 'primary' as const,
            onClick: () => handleBulkStatusAction('restore'),
          },
        ]
      : []),
    {
      key: 'delete',
      label: 'Delete',
      icon: <Trash2 className="w-3.5 h-3.5" />,
      tone: 'danger',
      onClick: () => setBulkDeleteOpen(true),
    },
  ];

  // Header status pills styled like onefincorp ERP (clickable to filter!)
  const statPills: StatPill[] = [
    {
      label: 'Active',
      count: stats.activeMembers,
      color: 'green',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      active: statusTab === 'active',
      onClick: () => toggleStatusPill('active'),
    },
    {
      label: 'Frozen',
      count: stats.frozenMembers,
      color: 'sky',
      icon: <Snowflake className="w-3.5 h-3.5" />,
      active: statusTab === 'frozen',
      onClick: () => toggleStatusPill('frozen'),
    },
    {
      label: 'Expired',
      count: stats.expiredMembers,
      color: 'rose',
      icon: <AlertTriangle className="w-3.5 h-3.5" />,
      active: statusTab === 'expired',
      onClick: () => toggleStatusPill('expired'),
    },
    {
      label: 'Inactive',
      count: stats.inactiveMembers,
      color: 'amber',
      icon: <PauseCircle className="w-3.5 h-3.5" />,
      active: statusTab === 'inactive',
      onClick: () => toggleStatusPill('inactive'),
    },
  ];

  // Table Columns with reference ERP header icons
  const columns: ColumnDef<MemberRecord>[] = [
    {
      key: 'srNo',
      label: 'Sr No',
      width: 'w-14 text-center',
      hideable: false,
      render: (_row, idx) => (
        <span className="text-[#64748B] font-medium tabular-nums">
          {(page - 1) * limit + idx + 1}
        </span>
      ),
    },
    {
      key: 'memberCode',
      label: 'Member ID',
      headerIcon: <FileText className="w-3.5 h-3.5 text-[#64748B]" />,
      sortable: true,
      filterable: true,
      filterPlaceholder: 'ID...',
      render: (row) => (
        <button
          type="button"
          onClick={() => handleDetail(row.id)}
          className="font-semibold font-mono text-[#2563EB] hover:underline hover:text-[#1D4ED8] text-left transition-colors cursor-pointer"
        >
          {row.memberCode}
        </button>
      ),
    },
    {
      key: 'status',
      label: 'Member Status',
      headerIcon: <CheckCircle2 className="w-3.5 h-3.5 text-[#64748B]" />,
      sortable: true,
      filterable: true,
      filterPlaceholder: 'All Status',
      filterOptions: [
        { label: 'Active', value: 'active' },
        { label: 'Inactive', value: 'inactive' },
        { label: 'Archived', value: 'archived' },
      ],
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'joiningDate',
      label: 'Joining Date',
      headerIcon: <Calendar className="w-3.5 h-3.5 text-[#64748B]" />,
      sortable: true,
      filterable: false,
      render: (row) => {
        const d = new Date(row.joiningDate || row.createdAt);
        return (
          <span className="font-mono text-xs text-[#0F172A] font-medium tabular-nums">
            {d.toLocaleDateString('en-GB')}
          </span>
        );
      },
    },
    {
      key: 'fullName',
      label: 'Member Name & City',
      headerIcon: <User className="w-3.5 h-3.5 text-[#64748B]" />,
      sortable: true,
      filterable: true,
      filterPlaceholder: 'Member...',
      render: (row) => {
        const initials = `${row.firstName?.[0] || ''}${row.lastName?.[0] || ''}`.toUpperCase();
        return (
          <div className="flex items-center space-x-2.5 min-w-[180px]">
            {row.profileImage ? (
              <img
                src={row.profileImage}
                alt={row.fullName}
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#E2E8F0]"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#0F172A] text-white flex items-center justify-center font-semibold text-[11px] shrink-0">
                {initials || 'M'}
              </div>
            )}
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => handleDetail(row.id)}
                className="font-semibold text-[#0F172A] hover:text-[#2563EB] text-left block leading-tight truncate cursor-pointer"
              >
                {row.fullName}
              </button>
              <div className="flex items-center space-x-1 text-[11px] text-[#64748B] mt-0.5">
                <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="truncate">{row.city || '-'}</span>
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'phone',
      label: 'Mobile No',
      headerIcon: <Phone className="w-3.5 h-3.5 text-[#64748B]" />,
      sortable: true,
      filterable: true,
      filterPlaceholder: 'Mobile...',
      render: (row) => (
        <span className="font-mono text-xs text-[#334155] font-medium tabular-nums">
          {row.phone}
        </span>
      ),
    },
    {
      key: 'currentMembership',
      label: 'Membership Plan',
      headerIcon: <CreditCard className="w-3.5 h-3.5 text-[#64748B]" />,
      sortable: false,
      filterable: false,
      render: (row) => {
        const mem = row.currentMembership || row.memberships?.[0];
        return (
          <button
            type="button"
            onClick={() => handleDetail(row.id)}
            className="font-medium text-[#2563EB] hover:underline text-left cursor-pointer whitespace-nowrap"
            title="View or assign membership"
          >
            {mem ? mem.planNameSnapshot : '+ Assign Plan'}
          </button>
        );
      },
    },
    {
      key: 'membershipStatus',
      label: 'Plan Status',
      headerIcon: <ShieldCheck className="w-3.5 h-3.5 text-[#64748B]" />,
      sortable: false,
      filterable: true,
      filterPlaceholder: 'All Plans',
      filterOptions: [
        { label: 'Active', value: 'active' },
        { label: 'Frozen', value: 'frozen' },
        { label: 'Expired', value: 'expired' },
      ],
      render: (row) => {
        const mem = row.currentMembership || row.memberships?.[0];
        const mStatus = row.membershipStatus || mem?.status || 'none';
        return <StatusBadge status={mStatus === 'none' ? 'No Plan' : mStatus} variant={mStatus === 'none' ? 'none' : undefined} />;
      },
    },
    {
      key: 'expiryDate',
      label: 'Expiry Date',
      headerIcon: <CalendarClock className="w-3.5 h-3.5 text-[#64748B]" />,
      sortable: false,
      filterable: false,
      render: (row) => {
        const mem = row.currentMembership || row.memberships?.[0];
        if (!mem?.endDate) return <span className="text-slate-400">-</span>;
        const end = new Date(mem.endDate);
        const isExpired = row.membershipStatus === 'expired' || end < new Date();
        return (
          <span
            className={`font-mono text-xs tabular-nums ${
              row.membershipStatus === 'frozen'
                ? 'text-sky-600 font-semibold'
                : isExpired
                ? 'text-rose-600 font-semibold'
                : 'text-[#334155]'
            }`}
          >
            {end.toLocaleDateString('en-GB')}
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      width: 'w-32 text-right',
      hideable: false,
      render: (row) => {
        const isMenuOpen = openMenuId === row.id;
        return (
          <div className="flex items-center justify-end space-x-1 relative">
            <button
              type="button"
              onClick={() => handleDetail(row.id)}
              title="View Profile"
              className="w-7 h-7 rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:text-[#2563EB] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleEdit(row.id)}
              title="Edit Member"
              className="w-7 h-7 rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:text-[#0F172A] hover:border-slate-300 hover:bg-slate-50 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <SquarePen className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                setOpenMenuId((prev) => (prev === row.id ? null : row.id))
              }
              title="More Actions"
              className={`w-7 h-7 rounded-lg border inline-flex items-center justify-center transition-colors cursor-pointer ${
                isMenuOpen
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-slate-50'
              }`}
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>

            {isMenuOpen && (
              <div
                ref={menuContainerRef}
                className="absolute right-0 top-8 z-30 w-44 rounded-xl bg-white border border-[#E2E8F0] shadow-lg py-1.5 text-left"
              >
                {row.status === 'archived' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenuId(null);
                      setActiveModalMember({
                        id: row.id,
                        name: row.fullName,
                        action: 'restore',
                      });
                    }}
                    className="w-full px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 flex items-center space-x-2 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore Member</span>
                  </button>
                ) : row.status === 'active' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenuId(null);
                      setActiveModalMember({
                        id: row.id,
                        name: row.fullName,
                        action: 'deactivate',
                      });
                    }}
                    className="w-full px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-50 flex items-center space-x-2 cursor-pointer"
                  >
                    <PowerOff className="w-3.5 h-3.5" />
                    <span>Deactivate</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenuId(null);
                      setActiveModalMember({
                        id: row.id,
                        name: row.fullName,
                        action: 'activate',
                      });
                    }}
                    className="w-full px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 flex items-center space-x-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Activate</span>
                  </button>
                )}

                {row.status !== 'archived' && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenuId(null);
                      setActiveModalMember({
                        id: row.id,
                        name: row.fullName,
                        action: 'archive',
                      });
                    }}
                    className="w-full px-3 py-1.5 text-xs font-medium text-[#475569] hover:bg-slate-50 flex items-center space-x-2 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Archive</span>
                  </button>
                )}

                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenuId(null);
                    setActiveModalMember({
                      id: row.id,
                      name: row.fullName,
                      action: 'delete',
                    });
                  }}
                  className="w-full px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center space-x-2 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Permanently</span>
                </button>
              </div>
            )}
          </div>
        );
      },
    },
  ];

  const hasActiveActivityFilter =
    statusTab !== 'all' || activityPreset !== 'all' || Boolean(startDate || endDate);

  const activityPanelContent = (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mr-1">
          Joining Activity:
        </span>
        {(
          [
            { key: 'all', label: 'All Time' },
            { key: 'today', label: 'Joined Today' },
            { key: '7d', label: 'Last 7 Days' },
            { key: 'month', label: 'This Month' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => applyActivityPreset(item.key)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              activityPreset === item.key
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}

        <div className="flex items-center space-x-1.5 ml-1">
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setActivityPreset('custom');
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="px-2 py-1 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
          />
          <span className="text-xs text-[#94A3B8]">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setActivityPreset('custom');
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="px-2 py-1 bg-white border border-[#E2E8F0] rounded-lg text-xs text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mr-1">
          View:
        </span>
        {(
          [
            { key: 'all', label: `All (${stats.totalMembers})` },
            { key: 'archived', label: `Archived (${stats.archivedMembers})` },
          ] as const
        ).map((v) => (
          <button
            key={v.key}
            type="button"
            onClick={() => {
              setStatusTab(v.key);
              setPage(1);
            }}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              statusTab === v.key
                ? 'bg-[#EEF4FF] text-[#2563EB] border-[#93C5FD]'
                : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-slate-50'
            }`}
          >
            {v.label}
          </button>
        ))}

        {hasActiveActivityFilter && (
          <button
            type="button"
            onClick={() => {
              setStatusTab('all');
              applyActivityPreset('all');
            }}
            className="px-2.5 py-1 rounded-lg text-xs font-medium text-rose-600 border border-rose-200 bg-rose-50/70 hover:bg-rose-50 cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      {actionError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-rose-500 hover:text-rose-700 font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <DataTable
        title="Members"
        subtitle="Member profiles, active & frozen memberships, renewals, and tracking"
        inlineHeaderSubtitle={true}
        statPills={statPills}
        primaryAction={{
          label: 'New Member',
          onClick: handleAdd,
        }}
        totalCountText={`${totalCount} Total Members`}
        columns={columns}
        data={members}
        isLoading={isLoading}
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search member, phone, email, ID..."
        columnFilters={columnFilters}
        onColumnFilterChange={handleColumnFilterChange}
        onClearFilters={() => {
          setColumnFilters({});
          setPage(1);
        }}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={handleSort}
        onExport={() => handleExport()}
        activityPanel={activityPanelContent}
        hasActiveActivityFilter={hasActiveActivityFilter}
        pagination={{
          page,
          limit,
          total: totalCount,
          totalPages,
          onPageChange: (newPage) => setPage(newPage),
          onLimitChange: (newLimit) => {
            setLimit(newLimit);
            setPage(1);
          },
        }}
        selectedIds={selectedIds}
        onSelectAll={(checked) => {
          if (checked) setSelectedIds(members.map((m) => m.id));
          else setSelectedIds([]);
        }}
        onSelectRow={(id, checked) => {
          if (checked) {
            setSelectedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
          } else {
            setSelectedIds((prev) => prev.filter((i) => i !== id));
          }
        }}
        getRowId={(row) => row.id}
        bulkActions={bulkActions}
        bulkActionLabel={(count) => (count === 1 ? 'member selected' : 'members selected')}
        bulkActionLoading={bulkActionLoading}
        onClearSelection={() => setSelectedIds([])}
      />

      {bulkDeleteOpen && (
        <ConfirmationModal
          isOpen={true}
          title={`Delete ${selectedMembers.length} member${selectedMembers.length === 1 ? '' : 's'}?`}
          message={`Are you sure you want to permanently delete ${selectedMembers.length} selected member${selectedMembers.length === 1 ? '' : 's'}? Members with membership, invoice, or payment history cannot be permanently deleted and should be archived instead.`}
          confirmLabel="Delete Permanently"
          confirmVariant="danger"
          isLoading={bulkActionLoading}
          onConfirm={handleConfirmBulkDelete}
          onClose={() => {
            if (!bulkActionLoading) setBulkDeleteOpen(false);
          }}
        />
      )}

      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-white shadow-lg border border-slate-700/60">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="ml-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Close notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activeModalMember && (
        <ConfirmationModal
          isOpen={true}
          title={
            activeModalMember.action === 'activate'
              ? 'Activate Member'
              : activeModalMember.action === 'deactivate'
              ? 'Deactivate Member'
              : activeModalMember.action === 'restore'
              ? 'Restore Member'
              : activeModalMember.action === 'delete'
              ? 'Delete Member Permanently'
              : 'Archive Member'
          }
          message={
            activeModalMember.action === 'delete'
              ? `Are you sure you want to permanently delete ${activeModalMember.name}? Members with membership, invoice, or payment history cannot be permanently deleted and should be archived instead.`
              : `Are you sure you want to ${activeModalMember.action} ${activeModalMember.name}? This will update their account status immediately.`
          }
          confirmLabel={
            activeModalMember.action === 'activate'
              ? 'Activate'
              : activeModalMember.action === 'deactivate'
              ? 'Deactivate'
              : activeModalMember.action === 'restore'
              ? 'Restore'
              : activeModalMember.action === 'delete'
              ? 'Delete Permanently'
              : 'Archive'
          }
          confirmVariant={
            activeModalMember.action === 'activate' || activeModalMember.action === 'restore'
              ? 'primary'
              : activeModalMember.action === 'archive' || activeModalMember.action === 'delete'
              ? 'danger'
              : 'warning'
          }
          isLoading={modalLoading}
          onConfirm={handleConfirmAction}
          onClose={() => setActiveModalMember(null)}
        />
      )}
    </div>
  );
};
