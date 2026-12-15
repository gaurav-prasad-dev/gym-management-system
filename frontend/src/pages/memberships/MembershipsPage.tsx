import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DataTable,
  ColumnDef,
  StatPill,
  BulkActionItem,
  SegmentedTabItem,
} from '../../components/common/DataTable';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { StatusBadge } from '../../components/common/StatusBadge';
import {
  Plus,
  Dumbbell,
  AlertCircle,
  CheckCircle2,
  Edit2,
  Trash2,
  Clock,
  X,
  Receipt,
  Users,
  Eye,
  Layers,
  Download,
  Calendar,
  CreditCard,
  User,
  FileText,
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
  const [isLoading, setIsLoading] = useState(true);

  // Plans controls
  const [planSearch, setPlanSearch] = useState('');
  const [planColumnFilters, setPlanColumnFilters] = useState<Record<string, string>>({});
  const [planSortBy, setPlanSortBy] = useState<string>('price');
  const [planSortOrder, setPlanSortOrder] = useState<'asc' | 'desc'>('asc');
  const [planPage, setPlanPage] = useState(1);
  const [planLimit, setPlanLimit] = useState(25);
  const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>([]);

  // Subscriptions controls
  const [subSearch, setSubSearch] = useState('');
  const [subColumnFilters, setSubColumnFilters] = useState<Record<string, string>>({});
  const [subSortBy, setSubSortBy] = useState<string>('startDate');
  const [subSortOrder, setSubSortOrder] = useState<'asc' | 'desc'>('desc');
  const [subPage, setSubPage] = useState(1);
  const [subLimit, setSubLimit] = useState(25);
  const [subTotalCount, setSubTotalCount] = useState(0);
  const [subTotalPages, setSubTotalPages] = useState(1);
  const [selectedSubIds, setSelectedSubIds] = useState<string[]>([]);

  // Delete & feedback states
  const [planToDelete, setPlanToDelete] = useState<Plan | null>(null);
  const [bulkDeletePlansOpen, setBulkDeletePlansOpen] = useState(false);
  const [isDeletingPlan, setIsDeletingPlan] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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

  const fetchPlans = async () => {
    try {
      const res = await fetch('/api/v1/memberships/plans');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const loaded = json.data as Plan[];
          setPlans(loaded);
          const loadedSet = new Set(loaded.map((p) => p.id));
          setSelectedPlanIds((prev) => prev.filter((id) => loadedSet.has(id)));
        }
      }
    } catch (e) {
      console.error('Error loading plans:', e);
    }
  };

  const fetchSubscriptions = async () => {
    try {
      const params = new URLSearchParams({
        page: String(subPage),
        limit: String(subLimit),
      });
      if (subSearch.trim()) params.append('search', subSearch.trim());
      if (subColumnFilters.status) params.append('status', subColumnFilters.status);

      const res = await fetch(`/api/v1/memberships/subscriptions?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const loaded = json.data as Subscription[];
          setSubscriptions(loaded);
          const loadedSet = new Set(loaded.map((s) => s.id));
          setSelectedSubIds((prev) => prev.filter((id) => loadedSet.has(id)));
          if (json.pagination) {
            setSubTotalCount(json.pagination.total);
            setSubTotalPages(Math.max(1, json.pagination.totalPages || 1));
          }
        }
      }
    } catch (e) {
      console.error('Error loading subscriptions:', e);
    }
  };

  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      await Promise.all([fetchMetrics(), fetchPlans(), fetchSubscriptions()]);
      setIsLoading(false);
    };
    init();
  }, []);

  useEffect(() => {
    fetchSubscriptions();
  }, [subPage, subLimit, subSearch, subColumnFilters.status]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const escapeCsvCell = (value: unknown) =>
    `"${String(value ?? '').replace(/"/g, '""')}"`;

  const downloadCsv = (headers: string[], rows: unknown[][], filename: string) => {
    const csv = [headers.join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Filtered & sorted plans
  const filteredPlans = plans
    .filter((p) => {
      const q = planSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q));
      const nameFilter = (planColumnFilters.name || '').trim().toLowerCase();
      const matchesName = !nameFilter || p.name.toLowerCase().includes(nameFilter);
      const statusFilter = planColumnFilters.status || '';
      const matchesStatus = !statusFilter || p.status === statusFilter;
      return matchesSearch && matchesName && matchesStatus;
    })
    .sort((a, b) => {
      const dir = planSortOrder === 'asc' ? 1 : -1;
      if (planSortBy === 'price') return (Number(a.price) - Number(b.price)) * dir;
      if (planSortBy === 'duration') return (a.durationValue - b.durationValue) * dir;
      if (planSortBy === 'subscribers')
        return ((a.activeMembersCount || 0) - (b.activeMembersCount || 0)) * dir;
      return a.name.localeCompare(b.name) * dir;
    });

  const planTotalPages = Math.max(1, Math.ceil(filteredPlans.length / planLimit));
  const safePlanPage = Math.min(planPage, planTotalPages);
  const paginatedPlans = filteredPlans.slice(
    (safePlanPage - 1) * planLimit,
    safePlanPage * planLimit
  );
  const selectedPlans = filteredPlans.filter((p) => selectedPlanIds.includes(p.id));

  // Filtered & sorted subscriptions (client-side refinement for inline column filters)
  const filteredSubscriptions = subscriptions
    .filter((sub) => {
      const codeF = (subColumnFilters.membershipCode || '').trim().toLowerCase();
      const memberF = (subColumnFilters.memberName || '').trim().toLowerCase();
      const planF = (subColumnFilters.planName || '').trim().toLowerCase();
      const matchesCode = !codeF || sub.membershipCode.toLowerCase().includes(codeF);
      const matchesMember =
        !memberF ||
        sub.member.fullName.toLowerCase().includes(memberF) ||
        sub.member.memberCode.toLowerCase().includes(memberF) ||
        sub.member.phone.includes(memberF);
      const matchesPlan = !planF || sub.planNameSnapshot.toLowerCase().includes(planF);
      return matchesCode && matchesMember && matchesPlan;
    })
    .sort((a, b) => {
      const dir = subSortOrder === 'asc' ? 1 : -1;
      if (subSortBy === 'finalAmount') return (Number(a.finalAmount) - Number(b.finalAmount)) * dir;
      if (subSortBy === 'endDate')
        return (new Date(a.endDate).getTime() - new Date(b.endDate).getTime()) * dir;
      if (subSortBy === 'memberName') return a.member.fullName.localeCompare(b.member.fullName) * dir;
      if (subSortBy === 'membershipCode')
        return a.membershipCode.localeCompare(b.membershipCode) * dir;
      return (new Date(a.startDate).getTime() - new Date(b.startDate).getTime()) * dir;
    });

  const selectedSubscriptions = filteredSubscriptions.filter((s) =>
    selectedSubIds.includes(s.id)
  );

  // Delete single or bulk plans
  const deletePlansByIds = async (targets: Plan[]) => {
    if (targets.length === 0) return;
    setIsDeletingPlan(true);
    setActionError(null);

    try {
      const results = await Promise.allSettled(
        targets.map(async (plan) => {
          const res = await fetch(`/api/v1/memberships/plans/${plan.id}`, {
            method: 'DELETE',
          });
          const json = await res.json().catch(() => ({}));
          if (!res.ok || json.success === false) {
            throw new Error(json.message || `Failed to delete ${plan.name}`);
          }
          return plan.id;
        })
      );

      const succeeded = results.filter((r) => r.status === 'fulfilled').length;
      const failures = results
        .filter((r): r is PromiseRejectedResult => r.status === 'rejected')
        .map((r) => r.reason?.message || 'Delete failed');

      setPlanToDelete(null);
      setBulkDeletePlansOpen(false);
      setSelectedPlanIds([]);
      await Promise.all([fetchPlans(), fetchMetrics()]);

      if (succeeded > 0) {
        setToastMessage(
          targets.length === 1
            ? `"${targets[0].name}" deleted`
            : `${succeeded} membership plan${succeeded === 1 ? '' : 's'} deleted`
        );
      }

      if (failures.length > 0) {
        setActionError(
          `${failures.length} plan${failures.length === 1 ? '' : 's'} could not be deleted: ${failures[0]}`
        );
      }
    } catch (err: any) {
      setPlanToDelete(null);
      setBulkDeletePlansOpen(false);
      setActionError(err?.message || 'Error occurred while deleting plan');
    } finally {
      setIsDeletingPlan(false);
    }
  };

  const handleExportPlans = (target?: Plan[]) => {
    const list = target && target.length > 0 ? target : filteredPlans;
    if (list.length === 0) return;
    downloadCsv(
      ['Plan Name', 'Duration', 'Price', 'Active Subscribers', 'Status', 'Description'],
      list.map((p) => [
        p.name,
        `${p.durationValue} ${p.durationUnit}`,
        Number(p.price),
        p.activeMembersCount || 0,
        p.status,
        p.description || '',
      ]),
      `membership-plans-${new Date().toISOString().slice(0, 10)}.csv`
    );
    setToastMessage(`${list.length} plan${list.length === 1 ? '' : 's'} exported`);
  };

  const handleExportSubscriptions = (target?: Subscription[]) => {
    const list = target && target.length > 0 ? target : filteredSubscriptions;
    if (list.length === 0) return;
    downloadCsv(
      ['Code', 'Member', 'Phone', 'Plan', 'Start Date', 'End Date', 'Price', 'Discount', 'Final', 'Pending', 'Status'],
      list.map((s) => [
        s.membershipCode,
        s.member.fullName,
        s.member.phone,
        s.planNameSnapshot,
        new Date(s.startDate).toLocaleDateString('en-GB'),
        new Date(s.endDate).toLocaleDateString('en-GB'),
        Number(s.planPriceSnapshot),
        Number(s.discountAmount),
        Number(s.finalAmount),
        Number(s.pendingAmount),
        s.isExpired ? 'expired' : s.status,
      ]),
      `membership-subscriptions-${new Date().toISOString().slice(0, 10)}.csv`
    );
    setToastMessage(`${list.length} subscription${list.length === 1 ? '' : 's'} exported`);
  };

  const statPills: StatPill[] = [
    {
      label: 'Total Plans',
      count: metrics.totalPlans,
      color: 'sky',
      icon: <Layers className="w-3.5 h-3.5" />,
      onClick: () => setActiveTab('plans'),
      active: activeTab === 'plans',
    },
    {
      label: 'Active Members',
      count: metrics.activeSubscriptions,
      color: 'green',
      icon: <Users className="w-3.5 h-3.5" />,
      onClick: () => setActiveTab('subscriptions'),
      active: activeTab === 'subscriptions' && subColumnFilters.status !== 'expired',
    },
    {
      label: 'Expiring Soon',
      count: metrics.expiringSoon,
      color: 'amber',
      icon: <Clock className="w-3.5 h-3.5" />,
      onClick: () => navigate('/memberships/renewals'),
    },
    {
      label: 'Collections',
      count: `₹${metrics.totalRevenue.toLocaleString('en-IN')}`,
      color: 'blue',
      icon: <Receipt className="w-3.5 h-3.5" />,
    },
  ];

  const segmentedTabs: SegmentedTabItem[] = [
    {
      key: 'plans',
      label: `Plans (${plans.length})`,
      active: activeTab === 'plans',
      onClick: () => setActiveTab('plans'),
    },
    {
      key: 'subscriptions',
      label: `Subscriptions (${subTotalCount || subscriptions.length})`,
      active: activeTab === 'subscriptions',
      onClick: () => setActiveTab('subscriptions'),
    },
  ];

  const planColumns: ColumnDef<Plan>[] = [
    {
      key: 'srNo',
      label: 'Sr No',
      width: 'w-14 text-center',
      hideable: false,
      render: (_row, idx) => (
        <span className="text-slate-600 font-semibold tabular-nums">
          {(safePlanPage - 1) * planLimit + idx + 1}
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Plan Name',
      headerIcon: <Dumbbell className="w-3.5 h-3.5 text-slate-500" />,
      sortable: true,
      filterable: true,
      filterPlaceholder: 'Plan...',
      render: (row) => (
        <div>
          <button
            type="button"
            onClick={() => navigate(`/memberships/plans/${row.id}/edit`)}
            className="font-bold text-slate-900 hover:text-blue-700 text-left cursor-pointer"
          >
            {row.name}
          </button>
          <p className="text-[11px] text-slate-500 line-clamp-1">
            {row.description || 'Full gym and standard fitness facility access'}
          </p>
        </div>
      ),
    },
    {
      key: 'duration',
      label: 'Duration',
      headerIcon: <Clock className="w-3.5 h-3.5 text-slate-500" />,
      sortable: true,
      render: (row) => (
        <span className="inline-flex rounded border border-blue-100 bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-blue-700">
          {row.durationValue} {row.durationUnit}
        </span>
      ),
    },
    {
      key: 'price',
      label: 'Price',
      headerIcon: <CreditCard className="w-3.5 h-3.5 text-slate-500" />,
      sortable: true,
      render: (row) => (
        <span className="font-bold text-slate-900 tabular-nums">
          ₹{Number(row.price).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'subscribers',
      label: 'Subscribers',
      headerIcon: <Users className="w-3.5 h-3.5 text-slate-500" />,
      sortable: true,
      render: (row) => (
        <span className="inline-flex rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 tabular-nums">
          {row.activeMembersCount || 0} Active
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      headerIcon: <CheckCircle2 className="w-3.5 h-3.5 text-slate-500" />,
      filterable: true,
      filterPlaceholder: 'All Status',
      filterOptions: [
        { label: 'Active', value: 'active' },
        { label: 'Inactive', value: 'inactive' },
      ],
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      width: 'w-40 text-right',
      hideable: false,
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => navigate(`/memberships/new?planId=${row.id}`)}
            title="Assign to Member"
            className="h-7 px-2 rounded-md border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3 text-blue-600" />
            <span>Assign</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(`/memberships/plans/${row.id}/edit`)}
            title="Edit Plan"
            className="w-7 h-7 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 inline-flex items-center justify-center cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setPlanToDelete(row);
            }}
            title="Delete Plan"
            className="w-7 h-7 rounded-md border border-slate-200 bg-white text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 inline-flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const subColumns: ColumnDef<Subscription>[] = [
    {
      key: 'srNo',
      label: 'Sr No',
      width: 'w-14 text-center',
      hideable: false,
      render: (_row, idx) => (
        <span className="text-slate-600 font-semibold tabular-nums">
          {(subPage - 1) * subLimit + idx + 1}
        </span>
      ),
    },
    {
      key: 'membershipCode',
      label: 'Series',
      headerIcon: <FileText className="w-3.5 h-3.5 text-slate-500" />,
      sortable: true,
      filterable: true,
      filterPlaceholder: 'Code...',
      render: (row) => (
        <button
          type="button"
          onClick={() => navigate(`/members/${row.member.id}`)}
          className="inline-flex rounded border border-blue-100 bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
        >
          {row.membershipCode}
        </button>
      ),
    },
    {
      key: 'status',
      label: 'Workflow Status',
      headerIcon: <CheckCircle2 className="w-3.5 h-3.5 text-slate-500" />,
      filterable: true,
      filterPlaceholder: 'All Status',
      filterOptions: [
        { label: 'Active', value: 'active' },
        { label: 'Expired', value: 'expired' },
      ],
      render: (row) => <StatusBadge status={row.isExpired ? 'expired' : row.status} />,
    },
    {
      key: 'memberName',
      label: 'Member Name',
      headerIcon: <User className="w-3.5 h-3.5 text-blue-600" />,
      sortable: true,
      filterable: true,
      filterPlaceholder: 'Member...',
      render: (row) => (
        <div>
          <button
            type="button"
            onClick={() => navigate(`/members/${row.member.id}`)}
            className="font-bold text-slate-900 hover:text-blue-700 text-left block cursor-pointer"
          >
            {row.member.fullName}
          </button>
          <span className="text-[11px] text-slate-500 font-mono">
            {row.member.memberCode} · {row.member.phone}
          </span>
        </div>
      ),
    },
    {
      key: 'planName',
      label: 'Plan',
      headerIcon: <Dumbbell className="w-3.5 h-3.5 text-slate-500" />,
      filterable: true,
      filterPlaceholder: 'Plan...',
      render: (row) => (
        <span className="font-semibold text-slate-800">{row.planNameSnapshot}</span>
      ),
    },
    {
      key: 'startDate',
      label: 'Start Date',
      headerIcon: <Calendar className="w-3.5 h-3.5 text-slate-500" />,
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-slate-700 tabular-nums">
          {new Date(row.startDate).toLocaleDateString('en-GB')}
        </span>
      ),
    },
    {
      key: 'endDate',
      label: 'End Date',
      headerIcon: <Calendar className="w-3.5 h-3.5 text-slate-500" />,
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-slate-700 tabular-nums">
          {new Date(row.endDate).toLocaleDateString('en-GB')}
        </span>
      ),
    },
    {
      key: 'finalAmount',
      label: 'Final Amount',
      headerIcon: <Receipt className="w-3.5 h-3.5 text-slate-500" />,
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-bold text-slate-900 tabular-nums">
            ₹{Number(row.finalAmount).toLocaleString('en-IN')}
          </span>
          {Number(row.discountAmount) > 0 && (
            <span className="block text-[10px] font-semibold text-rose-600">
              -₹{Number(row.discountAmount).toLocaleString('en-IN')} disc.
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'paymentStatus',
      label: 'Payment Status',
      headerIcon: <CreditCard className="w-3.5 h-3.5 text-slate-500" />,
      render: (row) => {
        const isFullyPaid = row.pendingAmount <= 0;
        return (
          <span
            className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-bold ${
              isFullyPaid
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-700'
            }`}
          >
            {isFullyPaid ? 'Paid' : `Due ₹${Number(row.pendingAmount).toLocaleString('en-IN')}`}
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      width: 'w-24 text-center',
      hideable: false,
      render: (row) => (
        <button
          type="button"
          onClick={() => navigate(`/members/${row.member.id}`)}
          title="View Member Profile"
          className="h-7 px-2.5 rounded-md border border-slate-200 bg-white text-[11px] font-semibold text-blue-700 hover:bg-blue-50 inline-flex items-center gap-1 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>View</span>
        </button>
      ),
    },
  ];

  const planBulkActions: BulkActionItem[] = [
    {
      key: 'export',
      label: 'Export',
      icon: <Download className="w-3.5 h-3.5" />,
      tone: 'default',
      onClick: () => handleExportPlans(selectedPlans),
    },
    {
      key: 'delete',
      label: 'Delete',
      icon: <Trash2 className="w-3.5 h-3.5" />,
      tone: 'danger',
      onClick: () => setBulkDeletePlansOpen(true),
    },
  ];

  const subBulkActions: BulkActionItem[] = [
    {
      key: 'export',
      label: 'Export',
      icon: <Download className="w-3.5 h-3.5" />,
      tone: 'default',
      onClick: () => handleExportSubscriptions(selectedSubscriptions),
    },
  ];

  const headerExtraAction = (
    <button
      type="button"
      onClick={() => navigate('/memberships/plans/new')}
      className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50 cursor-pointer"
    >
      <Plus className="w-3.5 h-3.5 text-slate-500" />
      <span>New Plan</span>
    </button>
  );

  return (
    <div className="space-y-2 pb-8">
      {actionError && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between gap-2">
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

      {activeTab === 'plans' ? (
        <DataTable<Plan>
          title="Membership Management"
          statPills={statPills}
          statPillsPosition="below"
          extraHeaderActions={headerExtraAction}
          primaryAction={{
            label: 'Assign Membership',
            onClick: () => navigate('/memberships/new'),
          }}
          segmentedTabs={segmentedTabs}
          totalCountText={`${filteredPlans.length} Total Plans`}
          columns={planColumns}
          data={paginatedPlans}
          isLoading={isLoading}
          emptyMessage="No membership plans found"
          searchValue={planSearch}
          onSearchChange={(val) => {
            setPlanSearch(val);
            setPlanPage(1);
          }}
          searchPlaceholder="Search plan name or description..."
          columnFilters={planColumnFilters}
          onColumnFilterChange={(key, val) => {
            setPlanColumnFilters((prev) => ({ ...prev, [key]: val }));
            setPlanPage(1);
          }}
          onClearFilters={() => {
            setPlanSearch('');
            setPlanColumnFilters({});
            setPlanPage(1);
          }}
          sortBy={planSortBy}
          sortOrder={planSortOrder}
          onSort={(key) => {
            if (planSortBy === key) {
              setPlanSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
            } else {
              setPlanSortBy(key);
              setPlanSortOrder('asc');
            }
          }}
          onExport={() => handleExportPlans(selectedPlans.length > 0 ? selectedPlans : undefined)}
          selectedIds={selectedPlanIds}
          onSelectAll={(checked) => {
            if (checked) setSelectedPlanIds(paginatedPlans.map((p) => p.id));
            else setSelectedPlanIds([]);
          }}
          onSelectRow={(id, checked) => {
            if (checked) {
              setSelectedPlanIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
            } else {
              setSelectedPlanIds((prev) => prev.filter((i) => i !== id));
            }
          }}
          getRowId={(row) => row.id}
          bulkActions={planBulkActions}
          bulkActionLabel={(count) => (count === 1 ? 'plan selected' : 'plans selected')}
          bulkActionLoading={isDeletingPlan}
          onClearSelection={() => setSelectedPlanIds([])}
          pagination={{
            page: safePlanPage,
            limit: planLimit,
            total: filteredPlans.length,
            totalPages: planTotalPages,
            onPageChange: setPlanPage,
            onLimitChange: (l) => {
              setPlanLimit(l);
              setPlanPage(1);
            },
          }}
        />
      ) : (
        <DataTable<Subscription>
          title="Membership Management"
          statPills={statPills}
          statPillsPosition="below"
          extraHeaderActions={headerExtraAction}
          primaryAction={{
            label: 'Assign Membership',
            onClick: () => navigate('/memberships/new'),
          }}
          segmentedTabs={segmentedTabs}
          totalCountText={`${subTotalCount} Total Subscriptions`}
          columns={subColumns}
          data={filteredSubscriptions}
          isLoading={isLoading}
          emptyMessage="No subscriptions found"
          searchValue={subSearch}
          onSearchChange={(val) => {
            setSubSearch(val);
            setSubPage(1);
          }}
          searchPlaceholder="Search member, code, phone, or plan..."
          columnFilters={subColumnFilters}
          onColumnFilterChange={(key, val) => {
            setSubColumnFilters((prev) => ({ ...prev, [key]: val }));
            setSubPage(1);
          }}
          onClearFilters={() => {
            setSubSearch('');
            setSubColumnFilters({});
            setSubPage(1);
          }}
          sortBy={subSortBy}
          sortOrder={subSortOrder}
          onSort={(key) => {
            if (subSortBy === key) {
              setSubSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
            } else {
              setSubSortBy(key);
              setSubSortOrder('desc');
            }
          }}
          onExport={() =>
            handleExportSubscriptions(
              selectedSubscriptions.length > 0 ? selectedSubscriptions : undefined
            )
          }
          selectedIds={selectedSubIds}
          onSelectAll={(checked) => {
            if (checked) setSelectedSubIds(filteredSubscriptions.map((s) => s.id));
            else setSelectedSubIds([]);
          }}
          onSelectRow={(id, checked) => {
            if (checked) {
              setSelectedSubIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
            } else {
              setSelectedSubIds((prev) => prev.filter((i) => i !== id));
            }
          }}
          getRowId={(row) => row.id}
          bulkActions={subBulkActions}
          bulkActionLabel={(count) =>
            count === 1 ? 'subscription selected' : 'subscriptions selected'
          }
          onClearSelection={() => setSelectedSubIds([])}
          pagination={{
            page: subPage,
            limit: subLimit,
            total: subTotalCount,
            totalPages: subTotalPages,
            onPageChange: setSubPage,
            onLimitChange: (l) => {
              setSubLimit(l);
              setSubPage(1);
            },
          }}
        />
      )}

      {planToDelete && (
        <ConfirmationModal
          isOpen={true}
          title="Delete Membership Plan"
          message={`Are you sure you want to permanently delete "${planToDelete.name}"? Plans with existing member subscriptions cannot be deleted and should be deactivated instead.`}
          confirmLabel="Delete Plan"
          confirmVariant="danger"
          isLoading={isDeletingPlan}
          onConfirm={() => deletePlansByIds([planToDelete])}
          onClose={() => {
            if (!isDeletingPlan) setPlanToDelete(null);
          }}
        />
      )}

      {bulkDeletePlansOpen && (
        <ConfirmationModal
          isOpen={true}
          title={`Delete ${selectedPlans.length} plan${selectedPlans.length === 1 ? '' : 's'}?`}
          message={`Are you sure you want to permanently delete ${selectedPlans.length} selected membership plan${selectedPlans.length === 1 ? '' : 's'}? Plans with existing member subscriptions cannot be deleted.`}
          confirmLabel="Delete Selected"
          confirmVariant="danger"
          isLoading={isDeletingPlan}
          onConfirm={() => deletePlansByIds(selectedPlans)}
          onClose={() => {
            if (!isDeletingPlan) setBulkDeletePlansOpen(false);
          }}
        />
      )}

      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg border border-slate-700/60">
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
    </div>
  );
};
