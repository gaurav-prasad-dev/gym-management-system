import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { DataTable, ColumnDef } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ReceiptModal, ReceiptData } from '../../components/payments/ReceiptModal';
import { formatINR, formatDateTimeIN, formatPaymentMethod } from '../../utils/formatCurrency';
import { Eye, Receipt, FileText, X, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';

interface PaymentRow {
  id: string;
  transactionNumber: string;
  receiptNumber: string;
  amount: number;
  refundedAmount: number;
  pendingRefundAmount: number;
  refundableAmount: number;
  paymentMethod: string;
  status: string;
  transactionReference?: string | null;
  receivedAt: string;
  notes?: string | null;
  gatewayVerified?: boolean;
  member: {
    id: string;
    memberCode: string;
    fullName: string;
    phone: string;
  };
  recordedBy?: { id: string; fullName: string } | null;
  allocations: Array<{
    allocatedAmount: string | number;
    invoice: {
      id: string;
      invoiceNumber: string;
      totalAmount: string | number;
      paidAmount: string | number;
      status: string;
    };
  }>;
  refunds: Array<{
    id: string;
    refundNumber: string;
    amount: string | number;
    refundStatus: string;
    refundDate: string;
    reason: string;
  }>;
}

export const PaymentRecordsPage: React.FC = () => {
  const navigate = useNavigate();

  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [sortBy, setSortBy] = useState('receivedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [selectedDetail, setSelectedDetail] = useState<PaymentRow | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptData | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);

  const fetchPayments = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortBy,
        sortOrder,
      });
      if (search.trim()) params.append('search', search.trim());
      if (methodFilter !== 'all') params.append('paymentMethod', methodFilter);
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const res = await fetch(`/api/v1/payments?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setRows(json.data || []);
        if (json.pagination) {
          setTotal(json.pagination.total);
          setTotalPages(json.pagination.totalPages || 1);
        }
      }
    } catch (err) {
      console.error('Failed to fetch payment records:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, [page, limit, search, methodFilter, statusFilter, startDate, endDate, sortBy, sortOrder]);

  const openReceipt = async (paymentId: string) => {
    const res = await fetch(`/api/v1/payments/${paymentId}/receipt`);
    const json = await res.json();
    if (res.ok && json.success) {
      setSelectedReceipt(json.data);
    }
  };

  const handleVerifyOnline = async (paymentId: string, status: 'successful' | 'failed') => {
    setVerifying(true);
    setVerifyMsg(null);
    try {
      const res = await fetch(`/api/v1/payments/${paymentId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status,
          gatewayPaymentId: status === 'successful' ? `GW-VER-${Date.now()}` : undefined,
          notes: status === 'successful' ? 'Verified via server gateway check' : 'Marked failed by admin',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Verification failed');
      }
      setSelectedDetail(null);
      await fetchPayments();
    } catch (err: any) {
      setVerifyMsg(err.message || 'Verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const columns: ColumnDef<PaymentRow>[] = [
    {
      key: 'transactionNumber',
      label: 'Transaction ID',
      sortable: true,
      render: (r) => (
        <div>
          <span className="font-mono font-bold text-[#346CB0] block">{r.transactionNumber}</span>
          <span className="font-mono text-[10px] text-[#84909D]">{r.receiptNumber}</span>
        </div>
      ),
    },
    {
      key: 'member',
      label: 'Member',
      render: (r) => (
        <button
          onClick={() => navigate(`/members/${r.member.id}?tab=payments`)}
          className="text-left hover:underline cursor-pointer"
        >
          <span className="font-bold text-[#303943] block">{r.member.fullName}</span>
          <span className="font-mono text-[10px] text-[#84909D]">{r.member.memberCode}</span>
        </button>
      ),
    },
    {
      key: 'invoices',
      label: 'Invoice #',
      render: (r) =>
        r.allocations.length > 0 ? (
          <div className="space-y-0.5">
            {r.allocations.map((a) => (
              <button
                key={a.invoice.id}
                onClick={() => navigate(`/payments/invoices/${a.invoice.id}`)}
                className="font-mono text-[11px] font-bold text-[#346CB0] hover:underline block cursor-pointer"
              >
                {a.invoice.invoiceNumber}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-[#84909D]">-</span>
        ),
    },
    {
      key: 'receivedAt',
      label: 'Payment Date',
      sortable: true,
      render: (r) => <span className="text-slate-600">{formatDateTimeIN(r.receivedAt)}</span>,
    },
    {
      key: 'paymentMethod',
      label: 'Method',
      render: (r) => (
        <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">
          {formatPaymentMethod(r.paymentMethod)}
        </span>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      sortable: true,
      render: (r) => (
        <div>
          <span className="font-extrabold text-emerald-700">{formatINR(r.amount)}</span>
          {r.refundedAmount > 0 && (
            <span className="block text-[10px] font-semibold text-rose-600">
              Refunded: {formatINR(r.refundedAmount)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'transactionReference',
      label: 'Reference',
      render: (r) => (
        <span className="font-mono text-[11px] text-slate-500">
          {r.transactionReference || 'N/A'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center space-x-2">
          <button
            onClick={() => {
              setVerifyMsg(null);
              setSelectedDetail(r);
            }}
            title="View Transaction Details"
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#303943] cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => openReceipt(r.id)}
            title="View Receipt"
            className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#346CB0] cursor-pointer"
          >
            <Receipt className="w-3.5 h-3.5" />
          </button>
          {r.allocations[0]?.invoice?.id && (
            <button
              onClick={() => navigate(`/payments/invoices/${r.allocations[0].invoice.id}`)}
              title="View Invoice"
              className="p-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-[#644EA6] cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { label: 'Payment & Billing', to: '/payments' },
          { label: 'Payment Records' },
        ]}
      />

      {/* Filter Bar */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#84909D] mb-1">
            Payment Method
          </label>
          <select
            value={methodFilter}
            onChange={(e) => {
              setMethodFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#303943]"
          >
            <option value="all">All Methods</option>
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="card">Card</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="online">Online Payment</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#84909D] mb-1">
            Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#303943]"
          >
            <option value="all">All Statuses</option>
            <option value="successful">Successful</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#84909D] mb-1">
            From Date
          </label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#303943]"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-[#84909D] mb-1">
            To Date
          </label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#303943]"
          />
        </div>

        {(methodFilter !== 'all' || statusFilter !== 'all' || startDate || endDate || search) && (
          <button
            onClick={() => {
              setMethodFilter('all');
              setStatusFilter('all');
              setStartDate('');
              setEndDate('');
              setSearch('');
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#303943] cursor-pointer"
          >
            Reset Filters
          </button>
        )}
      </div>

      <DataTable
        title="Payment Records"
        subtitle="Immutable ledger of all collected, pending, and failed transactions"
        totalCountText={`${total} Transactions`}
        primaryAction={{
          label: 'Collect Payment',
          onClick: () => navigate('/payments/collect'),
        }}
        columns={columns}
        data={rows}
        isLoading={isLoading}
        emptyMessage="No payment records match your filters"
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search member name, member ID, transaction ID, receipt #..."
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={(key) => {
          if (sortBy === key) {
            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
          } else {
            setSortBy(key);
            setSortOrder('desc');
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

      {/* Transaction Details Modal */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-[#303943]">Transaction Details</h3>
                <p className="font-mono text-xs text-[#346CB0] font-bold">
                  {selectedDetail.transactionNumber} &bull; {selectedDetail.receiptNumber}
                </p>
              </div>
              <button
                onClick={() => setSelectedDetail(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {verifyMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                {verifyMsg}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80">
              <div>
                <span className="text-[#84909D] text-[11px]">Member</span>
                <p className="font-bold text-[#303943]">{selectedDetail.member.fullName}</p>
                <p className="font-mono text-[10px] text-[#84909D]">{selectedDetail.member.memberCode}</p>
              </div>
              <div>
                <span className="text-[#84909D] text-[11px]">Status</span>
                <div className="mt-1">
                  <StatusBadge status={selectedDetail.status} />
                </div>
              </div>
              <div>
                <span className="text-[#84909D] text-[11px]">Amount</span>
                <p className="font-extrabold text-emerald-700 text-sm">
                  {formatINR(selectedDetail.amount, true)}
                </p>
              </div>
              <div>
                <span className="text-[#84909D] text-[11px]">Payment Method</span>
                <p className="font-bold text-[#303943]">
                  {formatPaymentMethod(selectedDetail.paymentMethod)}
                </p>
              </div>
              <div>
                <span className="text-[#84909D] text-[11px]">Payment Date</span>
                <p className="font-semibold text-[#303943]">
                  {formatDateTimeIN(selectedDetail.receivedAt)}
                </p>
              </div>
              <div>
                <span className="text-[#84909D] text-[11px]">Reference</span>
                <p className="font-mono text-[11px] text-[#303943]">
                  {selectedDetail.transactionReference || 'N/A'}
                </p>
              </div>
            </div>

            {selectedDetail.allocations.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#84909D]">
                  Invoice Allocations
                </h4>
                <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100">
                  {selectedDetail.allocations.map((a) => (
                    <div
                      key={a.invoice.id}
                      className="px-3.5 py-2.5 flex items-center justify-between text-xs"
                    >
                      <button
                        onClick={() => navigate(`/payments/invoices/${a.invoice.id}`)}
                        className="font-mono font-bold text-[#346CB0] hover:underline cursor-pointer"
                      >
                        {a.invoice.invoiceNumber}
                      </button>
                      <span className="font-bold text-[#303943]">
                        {formatINR(a.allocatedAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedDetail.refunds.length > 0 && (
              <div className="space-y-1.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#84909D]">
                  Refund History
                </h4>
                <div className="border border-rose-200/70 bg-rose-50/40 rounded-2xl divide-y divide-rose-100">
                  {selectedDetail.refunds.map((ref) => (
                    <div key={ref.id} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-mono font-bold text-rose-700">{ref.refundNumber}</span>
                        <p className="text-[11px] text-[#84909D]">{ref.reason}</p>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-rose-700">{formatINR(ref.amount)}</span>
                        <div className="mt-0.5">
                          <StatusBadge status={ref.refundStatus} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Pending Online Verification Actions */}
            {selectedDetail.status === 'pending' && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-2.5">
                <p className="text-xs font-bold text-amber-800">
                  Pending Online Gateway Verification
                </p>
                <div className="flex items-center space-x-2">
                  <button
                    disabled={verifying}
                    onClick={() => handleVerifyOnline(selectedDetail.id, 'successful')}
                    className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center space-x-1 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Confirm Gateway Success</span>
                  </button>
                  <button
                    disabled={verifying}
                    onClick={() => handleVerifyOnline(selectedDetail.id, 'failed')}
                    className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center justify-center space-x-1 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Mark Failed</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              {selectedDetail.refundableAmount > 0 ? (
                <button
                  onClick={() =>
                    navigate(`/payments/refunds?paymentId=${selectedDetail.id}`)
                  }
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Issue Refund ({formatINR(selectedDetail.refundableAmount)})</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => openReceipt(selectedDetail.id)}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Open Receipt</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ReceiptModal receipt={selectedReceipt} onClose={() => setSelectedReceipt(null)} />
    </div>
  );
};
