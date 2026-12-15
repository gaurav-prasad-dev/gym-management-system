import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DataTable, ColumnDef, StatPill, SegmentedTabItem } from '../../components/common/DataTable';
import {
  Calendar,
  Clock,
  Phone,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  Users,
  ArrowRight,
  User,
  Dumbbell,
  CreditCard,
} from 'lucide-react';

interface SubscriptionItem {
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
}

export const RenewalsPage: React.FC = () => {
  const navigate = useNavigate();

  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>({});
  const [timeframeFilter, setTimeframeFilter] = useState<'7' | '15' | '30' | 'expired' | 'all'>('7');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  const fetchSubscriptions = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/v1/memberships/subscriptions?limit=100');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setSubscriptions(json.data);
        }
      }
    } catch (err) {
      console.error('Failed to load subscriptions for renewals:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const getDiffDays = (endDate: string) =>
    Math.ceil((new Date(endDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

  const expiringNext7Days = subscriptions.filter((s) => {
    const diff = getDiffDays(s.endDate);
    return diff >= 0 && diff <= 7 && s.status === 'active';
  });

  const expiringNext15Days = subscriptions.filter((s) => {
    const diff = getDiffDays(s.endDate);
    return diff >= 0 && diff <= 15 && s.status === 'active';
  });

  const expiringNext30Days = subscriptions.filter((s) => {
    const diff = getDiffDays(s.endDate);
    return diff >= 0 && diff <= 30 && s.status === 'active';
  });

  const expiredSubscriptions = subscriptions.filter(
    (s) => new Date(s.endDate) < now || s.status === 'expired'
  );

  const baseList =
    timeframeFilter === '7'
      ? expiringNext7Days
      : timeframeFilter === '15'
      ? expiringNext15Days
      : timeframeFilter === '30'
      ? expiringNext30Days
      : timeframeFilter === 'expired'
      ? expiredSubscriptions
      : subscriptions;

  const filteredList = baseList.filter((item) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      [
        item.member?.fullName,
        item.member?.phone,
        item.member?.memberCode,
        item.planNameSnapshot,
        item.membershipCode,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));

    const memberFilter = (columnFilters.memberName || '').trim().toLowerCase();
    const planFilter = (columnFilters.planName || '').trim().toLowerCase();
    const matchesMember =
      !memberFilter ||
      item.member?.fullName?.toLowerCase().includes(memberFilter) ||
      item.member?.memberCode?.toLowerCase().includes(memberFilter);
    const matchesPlan = !planFilter || item.planNameSnapshot.toLowerCase().includes(planFilter);

    return matchesSearch && matchesMember && matchesPlan;
  });

  const totalPages = Math.max(1, Math.ceil(filteredList.length / limit));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = filteredList.slice((safePage - 1) * limit, safePage * limit);

  const statPills: StatPill[] = [
    {
      label: 'Next 7 Days',
      count: expiringNext7Days.length,
      color: 'amber',
      icon: <Clock className="w-3.5 h-3.5" />,
      active: timeframeFilter === '7',
      onClick: () => {
        setTimeframeFilter('7');
        setPage(1);
      },
    },
    {
      label: 'Next 15 Days',
      count: expiringNext15Days.length,
      color: 'sky',
      icon: <Calendar className="w-3.5 h-3.5" />,
      active: timeframeFilter === '15',
      onClick: () => {
        setTimeframeFilter('15');
        setPage(1);
      },
    },
    {
      label: 'Next 30 Days',
      count: expiringNext30Days.length,
      color: 'blue',
      icon: <Users className="w-3.5 h-3.5" />,
      active: timeframeFilter === '30',
      onClick: () => {
        setTimeframeFilter('30');
        setPage(1);
      },
    },
    {
      label: 'Expired',
      count: expiredSubscriptions.length,
      color: 'rose',
      icon: <AlertCircle className="w-3.5 h-3.5" />,
      active: timeframeFilter === 'expired',
      onClick: () => {
        setTimeframeFilter('expired');
        setPage(1);
      },
    },
  ];

  const segmentedTabs: SegmentedTabItem[] = [
    {
      key: '7',
      label: '7 Days',
      active: timeframeFilter === '7',
      onClick: () => {
        setTimeframeFilter('7');
        setPage(1);
      },
    },
    {
      key: '15',
      label: '15 Days',
      active: timeframeFilter === '15',
      onClick: () => {
        setTimeframeFilter('15');
        setPage(1);
      },
    },
    {
      key: '30',
      label: '30 Days',
      active: timeframeFilter === '30',
      onClick: () => {
        setTimeframeFilter('30');
        setPage(1);
      },
    },
    {
      key: 'expired',
      label: 'Expired',
      active: timeframeFilter === 'expired',
      onClick: () => {
        setTimeframeFilter('expired');
        setPage(1);
      },
    },
    {
      key: 'all',
      label: 'All',
      active: timeframeFilter === 'all',
      onClick: () => {
        setTimeframeFilter('all');
        setPage(1);
      },
    },
  ];

  const columns: ColumnDef<SubscriptionItem>[] = [
    {
      key: 'srNo',
      label: 'Sr No',
      width: 'w-14 text-center',
      hideable: false,
      render: (_row, idx) => (
        <span className="text-slate-600 font-semibold tabular-nums">
          {(safePage - 1) * limit + idx + 1}
        </span>
      ),
    },
    {
      key: 'memberName',
      label: 'Member',
      headerIcon: <User className="w-3.5 h-3.5 text-blue-600" />,
      filterable: true,
      filterPlaceholder: 'Member...',
      render: (item) => (
        <div>
          <button
            type="button"
            onClick={() => navigate(`/members/${item.member?.id}`)}
            className="font-bold text-slate-900 hover:text-blue-700 text-left block cursor-pointer"
          >
            {item.member?.fullName}
          </button>
          <span className="text-[11px] text-slate-500 font-mono">
            {item.member?.memberCode} · {item.member?.phone}
          </span>
        </div>
      ),
    },
    {
      key: 'planName',
      label: 'Current Plan',
      headerIcon: <Dumbbell className="w-3.5 h-3.5 text-slate-500" />,
      filterable: true,
      filterPlaceholder: 'Plan...',
      render: (item) => (
        <div>
          <span className="font-semibold text-slate-800 block">{item.planNameSnapshot}</span>
          <span className="font-mono text-[11px] text-slate-500">
            ₹{Number(item.finalAmount).toLocaleString('en-IN')}
          </span>
        </div>
      ),
    },
    {
      key: 'endDate',
      label: 'Expiry Date',
      headerIcon: <Calendar className="w-3.5 h-3.5 text-slate-500" />,
      render: (item) => (
        <span className="font-mono text-xs text-slate-700 tabular-nums">
          {new Date(item.endDate).toLocaleDateString('en-GB')}
        </span>
      ),
    },
    {
      key: 'countdown',
      label: 'Countdown',
      headerIcon: <Clock className="w-3.5 h-3.5 text-slate-500" />,
      render: (item) => {
        const diffDays = getDiffDays(item.endDate);
        const isPast = diffDays < 0;
        if (isPast) {
          return (
            <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
              <Clock className="w-3 h-3" />
              Expired {Math.abs(diffDays)}d ago
            </span>
          );
        }
        if (diffDays <= 7) {
          return (
            <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
              <AlertCircle className="w-3 h-3 text-amber-600" />
              {diffDays === 0 ? 'Expires Today' : `${diffDays} days left`}
            </span>
          );
        }
        return (
          <span className="inline-flex rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
            {diffDays} days left
          </span>
        );
      },
    },
    {
      key: 'paymentStatus',
      label: 'Payment Status',
      headerIcon: <CreditCard className="w-3.5 h-3.5 text-slate-500" />,
      render: (item) =>
        item.pendingAmount > 0 ? (
          <span className="inline-flex rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
            Due ₹{item.pendingAmount.toLocaleString('en-IN')}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
            <CheckCircle2 className="w-3 h-3" />
            Settled
          </span>
        ),
    },
    {
      key: 'actions',
      label: 'Actions',
      width: 'w-56 text-right',
      hideable: false,
      render: (item) => (
        <div className="flex items-center justify-end gap-1">
          <a
            href={`tel:${item.member?.phone}`}
            title="Call Member"
            className="w-7 h-7 rounded-md border border-slate-200 bg-white text-blue-700 hover:bg-blue-50 inline-flex items-center justify-center"
          >
            <Phone className="w-3.5 h-3.5" />
          </a>
          <a
            href={`https://wa.me/${item.member?.phone?.replace(/[^0-9]/g, '')}`}
            target="_blank"
            rel="noreferrer"
            title="WhatsApp Reminder"
            className="w-7 h-7 rounded-md border border-slate-200 bg-white text-emerald-700 hover:bg-emerald-50 inline-flex items-center justify-center"
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </a>
          {item.pendingAmount > 0 && (
            <button
              type="button"
              onClick={() => navigate(`/payments/collect?memberId=${item.member?.id}`)}
              className="h-7 px-2 rounded-md border border-amber-200 bg-amber-50 text-[11px] font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              Pay Due
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              navigate(
                `/memberships/enroll?memberId=${item.member?.id}&planId=${item.plan?.id || ''}`
              )
            }
            className="h-7 px-2.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Renew</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-2 pb-8">
      <DataTable<SubscriptionItem>
        title="Renewals & Expirations"
        subtitle="Track expiring memberships, collect dues, and trigger renewals"
        inlineHeaderSubtitle={true}
        statPills={statPills}
        primaryAction={{
          label: 'Assign Membership',
          onClick: () => navigate('/memberships/enroll'),
        }}
        segmentedTabs={segmentedTabs}
        totalCountText={`${filteredList.length} Renewals`}
        columns={columns}
        data={paginatedRows}
        isLoading={isLoading}
        emptyMessage="No renewals pending in this period"
        searchValue={searchTerm}
        onSearchChange={(val) => {
          setSearchTerm(val);
          setPage(1);
        }}
        searchPlaceholder="Search member, phone, code, or plan..."
        columnFilters={columnFilters}
        onColumnFilterChange={(key, val) => {
          setColumnFilters((prev) => ({ ...prev, [key]: val }));
          setPage(1);
        }}
        onClearFilters={() => {
          setSearchTerm('');
          setColumnFilters({});
          setPage(1);
        }}
        pagination={{
          page: safePage,
          limit,
          total: filteredList.length,
          totalPages,
          onPageChange: setPage,
          onLimitChange: (l) => {
            setLimit(l);
            setPage(1);
          },
        }}
      />
    </div>
  );
};
