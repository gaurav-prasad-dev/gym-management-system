import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { DataTable, ColumnDef } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatINR, formatDateIN, formatPaymentMethod } from '../../utils/formatCurrency';
import { CreditCard, FileText, History, Bell, X, AlertTriangle } from 'lucide-react';

interface PreviousPaymentItem {
  id: string;
  receiptNumber: string;
  transactionNumber: string;
  allocatedAmount: number;
  paymentMethod: string;
  status: string;
  receivedAt: string;
}

interface PendingRow {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: string;
  isOverdue: boolean;
  overdueDays: number;
  member: {
    id: string;
    memberCode: string;
    fullName: string;
    phone: string;
  };
  membership?: {
    id: string;
    membershipCode: string;
    planNameSnapshot: string;
  } | null;
  previousPayments: PreviousPaymentItem[];
}

export const PendingPaymentsPage: React.FC = () => {
  const navigate = useNavigate();

  const [rows, setRows] = useState<PendingRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'overdue' | 'PARTIALLY_PAID' | 'ISSUED'>('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [sortBy, setSortBy] = useState('dueDate');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const [historyRow, setHistoryRow] = useState<PendingRow | null>(null);
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);

  const fetchPending = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortBy,
        sortOrder,
      });
      if (search.trim()) params.append('search', search.trim());
      if (filterMode === 'overdue') {
        params.append('overdueOnly', 'true');
      } else if (filterMode !== 'all') {
        params.append('status', filterMode);
      }

      const res = await fetch(`/api/v1/payments/pending?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setRows(json.data || []);
        if (json.pagination) {
          setTotal(json.pagination.total);
          setTotalPages(json.pagination.totalPages || 1);
        }
      }
    } catch (err) {
      console.error('Failed loading pending payments:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPending();
  }, [page, limit, search, filterMode, sortBy, sortOrder]);

  const handleSendReminder = async (row: PendingRow) => {
    try {
      const res = await fetch(`/api/v1/payments/reminders/${row.id}`, {
        method: 'POST',
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setReminderNotice(`Payment reminder queued for ${row.member.fullName} (${row.invoiceNumber}).`);
        setTimeout(() => setReminderNotice(null), 4000);
      }
    } catch {
      // ignore
    }
  };

  const columns: ColumnDef<PendingRow>[] = [
    {
      key: 'memberCode',
      label: 'Member ID',
      render: (r) => <span className="font-mono font-bold text-[#346CB0]">{r.member.memberCode}</span>,
    },
    {
      key: 'memberName',
      label: 'Member Name',
      render: (r) => (
        <button
          onClick={() => navigate(`/members/${r.member.id}?tab=payments`)}
          className="text-left hover:underline cursor-pointer"
        >
          <span className="font-bold text-[#303943] block">{r.member.fullName}</span>
          <span className="text-[10px] text-[#84909D]">{r.member.phone}</span>
        </button>
      ),
    },
    {
      key: 'invoiceNumber',
      label: 'Invoice #',
      render: (r) => (
        <button
          onClick={() => navigate(`/payments/invoices/${r.id}`)}
          className="text-left hover:underline cursor-pointer"
        >
          <span className="font-mono font-bold text-[#346CB0] block">{r.invoiceNumber}</span>
          {r.membership?.planNameSnapshot && (
            <span className="text-[10px] text-[#84909D]">{r.membership.planNameSnapshot}</span>
          )}
        </button>
      ),
    },
    {
      key: 'issueDate',
      label: 'Invoice Date',
      sortable: true,
      render: (r) => <span>{formatDateIN(r.issueDate)}</span>,
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      sortable: true,
      render: (r) => (
        <div>
          <span className={r.isOverdue ? 'font-bold text-rose-600' : 'text-slate-700'}>
            {formatDateIN(r.dueDate)}
          </span>
          {r.isOverdue && (
            <span className="inline-flex items-center space-x-1 text-[10px] font-bold text-rose-600 block">
              <AlertTriangle className="w-3 h-3" />
              <span>{r.overdueDays}d overdue</span>
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'totalAmount',
      label: 'Total',
      sortable: true,
      render: (r) => <span className="font-semibold">{formatINR(r.totalAmount)}</span>,
    },
    {
      key: 'paidAmount',
      label: 'Paid',
      render: (r) => <span className="font-semibold text-emerald-700">{formatINR(r.paidAmount)}</span>,
    },
    {
      key: 'outstandingAmount',
      label: 'Outstanding',
      render: (r) => (
        <span className="font-extrabold text-amber-700">{formatINR(r.outstandingAmount)}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center space-x-1.5">
          <button
            onClick={() =>
              navigate(`/payments/collect?memberId=${r.member.id}&invoiceId=${r.id}`)
            }
            className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer"
          >
            <CreditCard className="w-3 h-3" />
            <span>Collect</span>
          </button>
          <button
            onClick={() => navigate(`/payments/invoices/${r.id}`)}
            title="View Invoice"
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#303943] cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setHistoryRow(r)}
            title="Previous Payments"
            className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#346CB0] cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => handleSendReminder(r)}
            title="Queue Payment Reminder"
            className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { label: 'Payment & Billing', to: '/payments' },
          { label: 'Pending Payments' },
        ]}
      />

      {reminderNotice && (
        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-xs font-bold text-[#346CB0] flex items-center justify-between">
          <span>{reminderNotice}</span>
          <button onClick={() => setReminderNotice(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Quick Status Tabs */}
      <div className="glass-panel rounded-2xl p-3 flex flex-wrap items-center gap-2">
        {[
          { key: 'all', label: 'All Outstanding' },
          { key: 'overdue', label: 'Overdue Only' },
          { key: 'PARTIALLY_PAID', label: 'Partially Paid' },
          { key: 'ISSUED', label: 'Unpaid / Issued' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setFilterMode(tab.key as any);
              setPage(1);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              filterMode === tab.key
                ? 'bg-[#0F172A] text-white shadow-xs'
                : 'bg-white border border-slate-200 text-[#84909D] hover:text-[#303943]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <DataTable
        title="Pending Payments"
        subtitle="Track outstanding member balances, overdue invoices, and partial installments"
        totalCountText={`${total} Pending Invoices`}
        columns={columns}
        data={rows}
        isLoading={isLoading}
        emptyMessage="No outstanding invoices found"
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search member name, member ID, phone or invoice #..."
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={(key) => {
          if (sortBy === key) {
            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
          } else {
            setSortBy(key);
            setSortOrder('asc');
          }
        }}
        pagination={{
          page,
          limit,
          total,
          totalPages,
          onPageChange: setPage,
          onLimitChange: (newLimit) => {
            setLimit(newLimit);
            setPage(1);
          },
        }}
      />

      {/* Previous Payments Modal */}
      {historyRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-[#303943]">
                  Payment History • {historyRow.invoiceNumber}
                </h3>
                <p className="text-xs text-[#84909D]">
                  {historyRow.member.fullName} ({historyRow.member.memberCode})
                </p>
              </div>
              <button
                onClick={() => setHistoryRow(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {historyRow.previousPayments.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#84909D]">
                No payments have been made against this invoice yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                {historyRow.previousPayments.map((p) => (
                  <div key={p.id} className="px-4 py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-mono font-bold text-[#346CB0]">{p.receiptNumber}</p>
                      <p className="text-[11px] text-[#84909D]">
                        {formatDateIN(p.receivedAt)} &bull; {formatPaymentMethod(p.paymentMethod)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-extrabold text-emerald-700">
                        {formatINR(p.allocatedAmount)}
                      </p>
                      <StatusBadge status={p.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setHistoryRow(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#84909D] cursor-pointer"
              >
                Close
              </button>
              <button
                onClick={() =>
                  navigate(
                    `/payments/collect?memberId=${historyRow.member.id}&invoiceId=${historyRow.id}`
                  )
                }
                className="px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold cursor-pointer"
              >
                Collect Remaining ({formatINR(historyRow.outstandingAmount)})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
