import React, { useEffect, useState } from 'react';
import { StatCard } from '../common/StatCard';
import { formatINR } from '../../utils/formatCurrency';
import {
  Users,
  UserCheck,
  UserX,
  CalendarCheck,
  IndianRupee,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';

interface DashboardMetricsState {
  totalMembers: number;
  activeMembers: number;
  inactiveMembers: number;
  newThisMonth: number;
  expiringSoon: number;
  activeSubscriptions: number;
  todayCollection: number;
  todayTransactions: number;
  totalOutstanding: number;
  overdueInvoicesCount: number;
  monthlyCollection: number;
  totalRefundAmount: number;
}

export const MetricGrid: React.FC = () => {
  const [metrics, setMetrics] = useState<DashboardMetricsState>({
    totalMembers: 0,
    activeMembers: 0,
    inactiveMembers: 0,
    newThisMonth: 0,
    expiringSoon: 0,
    activeSubscriptions: 0,
    todayCollection: 0,
    todayTransactions: 0,
    totalOutstanding: 0,
    overdueInvoicesCount: 0,
    monthlyCollection: 0,
    totalRefundAmount: 0,
  });

  useEffect(() => {
    const loadMetrics = async () => {
      try {
        const [memRes, shipRes, payRes] = await Promise.all([
          fetch('/api/v1/members/stats'),
          fetch('/api/v1/memberships/stats'),
          fetch('/api/v1/payments/dashboard'),
        ]);

        const [memJson, shipJson, payJson] = await Promise.all([
          memRes.ok ? memRes.json() : null,
          shipRes.ok ? shipRes.json() : null,
          payRes.ok ? payRes.json() : null,
        ]);

        setMetrics((prev) => ({
          ...prev,
          totalMembers: memJson?.data?.totalMembers ?? prev.totalMembers,
          activeMembers: memJson?.data?.activeMembers ?? prev.activeMembers,
          inactiveMembers: memJson?.data?.inactiveMembers ?? prev.inactiveMembers,
          newThisMonth: memJson?.data?.newThisMonth ?? prev.newThisMonth,
          expiringSoon: shipJson?.data?.expiringSoon ?? prev.expiringSoon,
          activeSubscriptions: shipJson?.data?.activeSubscriptions ?? prev.activeSubscriptions,
          todayCollection: payJson?.data?.kpis?.todayCollection ?? prev.todayCollection,
          todayTransactions: payJson?.data?.kpis?.todayTransactions ?? prev.todayTransactions,
          totalOutstanding: payJson?.data?.kpis?.totalOutstanding ?? prev.totalOutstanding,
          overdueInvoicesCount:
            payJson?.data?.kpis?.overdueInvoicesCount ?? prev.overdueInvoicesCount,
          monthlyCollection: payJson?.data?.kpis?.monthlyCollection ?? prev.monthlyCollection,
          totalRefundAmount: payJson?.data?.kpis?.totalRefundAmount ?? prev.totalRefundAmount,
        }));
      } catch (err) {
        console.error('Failed loading dashboard metrics:', err);
      }
    };

    loadMetrics();
  }, []);

  const activeRate =
    metrics.totalMembers > 0
      ? Math.round((metrics.activeMembers / metrics.totalMembers) * 100)
      : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
      <StatCard
        title="Total Members"
        value={metrics.totalMembers}
        icon={<Users className="w-5 h-5" />}
        change={`+${metrics.newThisMonth} this month`}
        trend="up"
        accent="blue"
      />
      <StatCard
        title="Active Members"
        value={metrics.activeMembers}
        icon={<UserCheck className="w-5 h-5" />}
        change={`${activeRate}% active rate`}
        trend="up"
        accent="green"
      />
      <StatCard
        title="Expiring in 7 Days"
        value={metrics.expiringSoon}
        icon={<UserX className="w-5 h-5" />}
        change="Needs renewal"
        trend={metrics.expiringSoon > 0 ? 'down' : 'neutral'}
        accent="yellow"
      />
      <StatCard
        title="Active Subscriptions"
        value={metrics.activeSubscriptions}
        icon={<CalendarCheck className="w-5 h-5" />}
        change={`${metrics.inactiveMembers} inactive`}
        trend="neutral"
        accent="cyan"
      />
      <StatCard
        title="Today's Collection"
        value={formatINR(metrics.todayCollection)}
        icon={<IndianRupee className="w-5 h-5" />}
        change={`${metrics.todayTransactions} transaction(s)`}
        trend="up"
        accent="green"
      />
      <StatCard
        title="Pending Payments"
        value={formatINR(metrics.totalOutstanding)}
        icon={<AlertCircle className="w-5 h-5" />}
        change={`${metrics.overdueInvoicesCount} overdue`}
        trend={metrics.totalOutstanding > 0 ? 'down' : 'neutral'}
        accent="yellow"
      />
      <StatCard
        title="Monthly Revenue"
        value={formatINR(metrics.monthlyCollection)}
        icon={<TrendingUp className="w-5 h-5" />}
        change={
          metrics.totalRefundAmount > 0
            ? `Refunds: ${formatINR(metrics.totalRefundAmount)}`
            : 'Live DB ledger'
        }
        trend="up"
        accent="purple"
      />
    </div>
  );
};
