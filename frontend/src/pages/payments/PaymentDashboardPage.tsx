import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ReceiptModal, ReceiptData } from '../../components/payments/ReceiptModal';
import { formatINR, formatDateTimeIN, formatPaymentMethod } from '../../utils/formatCurrency';
import {
  IndianRupee,
  TrendingUp,
  AlertCircle,
  RotateCcw,
  Receipt,
  CreditCard,
  Plus,
  Clock,
  FileText,
  ArrowUpRight,
  BarChart3,
  PieChart,
  RefreshCw,
} from 'lucide-react';

interface DashboardData {
  kpis: {
    totalCollection: number;
    netCollection: number;
    todayCollection: number;
    todayTransactions: number;
    monthlyCollection: number;
    monthlyTransactions: number;
    totalOutstanding: number;
    pendingInvoicesCount: number;
    overdueInvoicesCount: number;
    totalRefundAmount: number;
    refundCount: number;
    transactionCount: number;
    pendingGatewayCount: number;
    failedTransactionsCount: number;
  };
  charts: {
    dailyCollection: Array<{ date: string; label: string; amount: number; count: number }>;
    monthlyRevenue: Array<{
      month: string;
      label: string;
      grossCollection: number;
      refunds: number;
      netRevenue: number;
    }>;
    methodDistribution: Array<{ method: string; count: number; amount: number }>;
    invoiceSplit: {
      paidCount: number;
      paidAmount: number;
      pendingCount: number;
      pendingAmount: number;
      overdueCount: number;
      overdueAmount: number;
    };
  };
  recentTransactions: Array<{
    id: string;
    transactionNumber: string;
    receiptNumber: string;
    memberId: string;
    memberCode: string;
    memberName: string;
    invoiceNumbers: string[];
    amount: number;
    refundedAmount: number;
    paymentMethod: string;
    status: string;
    transactionReference?: string | null;
    receivedAt: string;
  }>;
}

const METHOD_COLORS: Record<string, string> = {
  upi: 'bg-[#346CB0]',
  cash: 'bg-emerald-500',
  card: 'bg-[#644EA6]',
  bank_transfer: 'bg-sky-500',
  online: 'bg-amber-500',
};

export const PaymentDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptData | null>(null);

  const loadDashboard = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/payments/dashboard');
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to load payment dashboard');
      }
      setData(json.data);
    } catch (err: any) {
      setError(err.message || 'Unable to load financial dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const openReceipt = async (paymentId: string) => {
    try {
      const res = await fetch(`/api/v1/payments/${paymentId}/receipt`);
      const json = await res.json();
      if (res.ok && json.success) {
        setSelectedReceipt(json.data);
      }
    } catch {
      // silent
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-3 text-xs text-[#84909D]">
        <div className="w-7 h-7 border-2 border-[#346CB0] border-t-transparent rounded-full animate-spin" />
        <span>Loading financial dashboard...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass-panel rounded-3xl p-8 text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
        <p className="text-sm font-bold text-[#303943]">{error || 'Unable to load dashboard'}</p>
        <button
          onClick={loadDashboard}
          className="px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const { kpis, charts, recentTransactions } = data;
  const maxDaily = Math.max(1, ...charts.dailyCollection.map((d) => d.amount));
  const maxMonthly = Math.max(1, ...charts.monthlyRevenue.map((m) => m.grossCollection));
  const totalMethodAmount = Math.max(
    1,
    charts.methodDistribution.reduce((sum, m) => sum + m.amount, 0)
  );
  const totalInvoicesCount = Math.max(
    1,
    charts.invoiceSplit.paidCount + charts.invoiceSplit.pendingCount
  );
  const paidPct = Math.round((charts.invoiceSplit.paidCount / totalInvoicesCount) * 100);

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs items={[{ label: 'Payment & Billing' }]} />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-1">
          <div>
            <h1 className="text-2xl sm:text-[26px] font-bold text-[#303943] tracking-tight">
              Payment &amp; Billing Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-[#84909D] mt-0.5">
              Live revenue analytics, outstanding dues, method breakdown &amp; refunds
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={loadDashboard}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#303943] shadow-2xs cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#346CB0]" />
              <span>Refresh</span>
            </button>
            <button
              onClick={() => navigate('/payments/pending')}
              className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#303943] shadow-2xs cursor-pointer"
            >
              <Clock className="w-4 h-4 text-amber-600" />
              <span>Pending Dues ({kpis.pendingInvoicesCount})</span>
            </button>
            <button
              onClick={() => navigate('/payments/collect')}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-bold shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Collect Payment</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        <StatCard
          title="Total Collection"
          value={formatINR(kpis.totalCollection)}
          icon={<IndianRupee className="w-5 h-5" />}
          change={`Net: ${formatINR(kpis.netCollection)}`}
          trend="up"
          accent="blue"
        />
        <StatCard
          title="Today's Collection"
          value={formatINR(kpis.todayCollection)}
          icon={<Receipt className="w-5 h-5" />}
          change={`${kpis.todayTransactions} txn(s) today`}
          trend="up"
          accent="green"
        />
        <StatCard
          title="Monthly Collection"
          value={formatINR(kpis.monthlyCollection)}
          icon={<TrendingUp className="w-5 h-5" />}
          change={`${kpis.monthlyTransactions} txn(s) this month`}
          trend="up"
          accent="purple"
        />
        <StatCard
          title="Total Outstanding"
          value={formatINR(kpis.totalOutstanding)}
          icon={<AlertCircle className="w-5 h-5" />}
          change={`${kpis.overdueInvoicesCount} overdue`}
          trend={kpis.totalOutstanding > 0 ? 'down' : 'neutral'}
          accent="yellow"
        />
        <StatCard
          title="Total Refunds"
          value={formatINR(kpis.totalRefundAmount)}
          icon={<RotateCcw className="w-5 h-5" />}
          change={`${kpis.refundCount} completed`}
          trend="neutral"
          accent="cyan"
        />
        <StatCard
          title="Transactions"
          value={kpis.transactionCount}
          icon={<CreditCard className="w-5 h-5" />}
          change={
            kpis.pendingGatewayCount > 0
              ? `${kpis.pendingGatewayCount} online pending`
              : 'All settled/verified'
          }
          trend="neutral"
          accent="blue"
        />
      </div>

      {/* Charts Row 1: Daily Collection & Monthly Revenue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        {/* Daily Collection (Last 14 Days) */}
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 bg-[#DCECF7] text-[#346CB0] rounded-xl">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#303943]">Daily Collection (14 Days)</h3>
                <p className="text-[11px] text-[#84909D]">Successful collections per day</p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[#346CB0] bg-[#EBF3FB] px-2.5 py-0.5 rounded-full">
              INR
            </span>
          </div>

          <div className="flex items-end justify-between h-44 gap-1.5 pt-4">
            {charts.dailyCollection.map((d) => {
              const heightPct = d.amount > 0 ? Math.max(8, Math.round((d.amount / maxDaily) * 100)) : 4;
              return (
                <div
                  key={d.date}
                  className="flex-1 flex flex-col items-center justify-end h-full group"
                  title={`${d.label}: ${formatINR(d.amount)} (${d.count} txns)`}
                >
                  <span className="text-[9px] font-bold text-[#84909D] opacity-0 group-hover:opacity-100 transition-opacity mb-1 truncate">
                    {d.amount > 0 ? formatINR(d.amount) : ''}
                  </span>
                  <div
                    className={`w-full max-w-[26px] rounded-t-lg transition-all duration-200 ${
                      d.amount > 0 ? 'bg-[#346CB0] hover:bg-[#25548F]' : 'bg-slate-200/70'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="text-[9px] font-semibold text-[#84909D] mt-1.5 rotate-0 truncate w-full text-center">
                    {d.label.split(' ')[0]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Monthly Revenue Trends */}
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 bg-[#E9E3F7] text-[#644EA6] rounded-xl">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#303943]">Monthly Revenue Trends</h3>
                <p className="text-[11px] text-[#84909D]">6-month gross collection vs refunds</p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[#644EA6] bg-[#E9E3F7]/70 px-2.5 py-0.5 rounded-full">
              6 Months
            </span>
          </div>

          <div className="space-y-3 pt-1">
            {charts.monthlyRevenue.map((m) => {
              const barPct =
                m.grossCollection > 0
                  ? Math.max(5, Math.round((m.grossCollection / maxMonthly) * 100))
                  : 2;
              return (
                <div key={m.month} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#303943]">{m.label}</span>
                    <div className="flex items-center space-x-3">
                      {m.refunds > 0 && (
                        <span className="text-[11px] text-rose-600 font-semibold">
                          -{formatINR(m.refunds)} refund
                        </span>
                      )}
                      <span className="font-bold text-[#346CB0]">{formatINR(m.netRevenue)}</span>
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#346CB0] to-[#644EA6] rounded-full transition-all"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Charts Row 2: Payment Method Distribution & Paid vs Pending Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        {/* Payment Method Distribution */}
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-[#CDE9ED] text-[#1B6F7B] rounded-xl">
              <PieChart className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#303943]">Payment Method Distribution</h3>
              <p className="text-[11px] text-[#84909D]">Share of successful collections</p>
            </div>
          </div>

          {charts.methodDistribution.length === 0 ? (
            <p className="text-xs text-[#84909D] py-8 text-center">No successful collections recorded yet.</p>
          ) : (
            <div className="space-y-3.5 pt-1">
              {charts.methodDistribution.map((item) => {
                const pct = Math.round((item.amount / totalMethodAmount) * 100);
                const colorClass = METHOD_COLORS[item.method] || 'bg-slate-500';
                return (
                  <div key={item.method} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${colorClass}`} />
                        <span className="font-bold text-[#303943]">
                          {formatPaymentMethod(item.method)}
                        </span>
                        <span className="text-[11px] text-[#84909D]">({item.count} txns)</span>
                      </div>
                      <span className="font-bold text-[#303943]">
                        {formatINR(item.amount)} <span className="text-[#84909D] font-medium">({pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${colorClass}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Paid vs Pending Invoices */}
        <div className="glass-panel rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 bg-[#DCFCE7] text-[#166534] rounded-xl">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#303943]">Paid vs Pending Invoices</h3>
                <p className="text-[11px] text-[#84909D]">Invoice settlement health</p>
              </div>
            </div>
            <button
              onClick={() => navigate('/payments/invoices')}
              className="text-xs font-bold text-[#346CB0] hover:underline flex items-center space-x-1 cursor-pointer"
            >
              <span>All Invoices</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-emerald-700">Paid ({paidPct}%)</span>
              <span className="text-amber-700">Pending / Overdue ({100 - paidPct}%)</span>
            </div>
            <div className="w-full h-4 bg-amber-100 rounded-full overflow-hidden flex">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${paidPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/60">
              <span className="text-[10px] font-bold uppercase text-emerald-700">Paid Invoices</span>
              <p className="text-lg font-extrabold text-emerald-800 mt-0.5">
                {charts.invoiceSplit.paidCount}
              </p>
              <p className="text-[11px] text-emerald-700 font-semibold">
                {formatINR(charts.invoiceSplit.paidAmount)}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/60">
              <span className="text-[10px] font-bold uppercase text-amber-700">Pending Dues</span>
              <p className="text-lg font-extrabold text-amber-800 mt-0.5">
                {charts.invoiceSplit.pendingCount}
              </p>
              <p className="text-[11px] text-amber-700 font-semibold">
                {formatINR(charts.invoiceSplit.pendingAmount)}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200/60">
              <span className="text-[10px] font-bold uppercase text-rose-700">Overdue</span>
              <p className="text-lg font-extrabold text-rose-800 mt-0.5">
                {charts.invoiceSplit.overdueCount}
              </p>
              <p className="text-[11px] text-rose-700 font-semibold">
                {formatINR(charts.invoiceSplit.overdueAmount)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-slate-200/80 shadow-glass overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/80 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#303943]">Recent Transactions</h3>
            <p className="text-[11px] text-[#84909D]">Latest recorded receipts &amp; gateway transactions</p>
          </div>
          <button
            onClick={() => navigate('/payments/records')}
            className="text-xs font-bold text-[#346CB0] hover:underline flex items-center space-x-1 cursor-pointer"
          >
            <span>View All Records</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] text-[#475569] font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
                <th className="py-3 px-4">Transaction / Receipt</th>
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Invoice(s)</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentTransactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#84909D]">
                    No payment transactions recorded yet.
                  </td>
                </tr>
              ) : (
                recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-mono font-bold text-[#346CB0]">{tx.transactionNumber}</p>
                      <p className="font-mono text-[10px] text-[#84909D]">{tx.receiptNumber}</p>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => navigate(`/members/${tx.memberId}?tab=payments`)}
                        className="text-left hover:underline cursor-pointer"
                      >
                        <p className="font-bold text-[#303943]">{tx.memberName}</p>
                        <p className="font-mono text-[10px] text-[#84909D]">{tx.memberCode}</p>
                      </button>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                      {tx.invoiceNumbers.length > 0 ? tx.invoiceNumbers.join(', ') : '-'}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#303943]">
                      {formatPaymentMethod(tx.paymentMethod)}
                    </td>
                    <td className="py-3 px-4 font-extrabold text-emerald-700">
                      {formatINR(tx.amount)}
                      {tx.refundedAmount > 0 && (
                        <span className="block text-[10px] font-semibold text-rose-600">
                          -{formatINR(tx.refundedAmount)} refunded
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={tx.status} />
                    </td>
                    <td className="py-3 px-4 text-[#84909D]">{formatDateTimeIN(tx.receivedAt)}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => openReceipt(tx.id)}
                        className="text-xs font-bold text-[#346CB0] hover:underline cursor-pointer"
                      >
                        Receipt
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReceiptModal receipt={selectedReceipt} onClose={() => setSelectedReceipt(null)} />
    </div>
  );
};
