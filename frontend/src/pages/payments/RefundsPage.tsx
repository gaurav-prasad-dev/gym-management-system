import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { DataTable, ColumnDef } from '../../components/common/DataTable';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { formatINR, formatDateTimeIN, formatPaymentMethod } from '../../utils/formatCurrency';
import { RotateCcw, CheckCircle2, Clock, X, AlertCircle } from 'lucide-react';

interface RefundRow {
  id: string;
  refundNumber: string;
  amount: number;
  reason: string;
  refundMethod: string;
  refundStatus: 'PENDING' | 'COMPLETED' | 'FAILED';
  referenceNumber?: string | null;
  refundDate: string;
  payment: {
    id: string;
    receiptNumber: string;
    transactionNumber: string;
    amount: number;
    paymentMethod: string;
    member: {
      id: string;
      memberCode: string;
      fullName: string;
      phone: string;
    };
  };
  createdBy?: { fullName: string } | null;
}

interface RefundablePaymentOption {
  id: string;
  receiptNumber: string;
  transactionNumber: string;
  amount: number;
  refundedAmount: number;
  pendingRefundAmount: number;
  refundableAmount: number;
  paymentMethod: string;
  receivedAt: string;
  member: {
    id: string;
    memberCode: string;
    fullName: string;
  };
}

export const RefundsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedPaymentId = searchParams.get('paymentId') || '';

  const [rows, setRows] = useState<RefundRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Process Refund Modal
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(Boolean(preselectedPaymentId));
  const [refundablePayments, setRefundablePayments] = useState<RefundablePaymentOption[]>([]);
  const [selectedPaymentId, setSelectedPaymentId] = useState(preselectedPaymentId);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundMethod, setRefundMethod] = useState<
    'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'ORIGINAL_METHOD'
  >('CASH');
  const [refundStatus, setRefundStatus] = useState<'COMPLETED' | 'PENDING'>('COMPLETED');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [refundDate, setRefundDate] = useState(new Date().toISOString().slice(0, 10));
  const [formError, setFormError] = useState<string | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchRefunds = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (search.trim()) params.append('search', search.trim());
      if (statusFilter !== 'all') params.append('refundStatus', statusFilter);

      const res = await fetch(`/api/v1/payments/refunds?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setRows(json.data || []);
        if (json.pagination) {
          setTotal(json.pagination.total);
          setTotalPages(json.pagination.totalPages || 1);
        }
      }
    } catch (err) {
      console.error('Failed loading refunds:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchRefundablePayments = async () => {
    try {
      const res = await fetch('/api/v1/payments?status=successful&limit=100');
      const json = await res.json();
      if (res.ok && json.success) {
        const eligible: RefundablePaymentOption[] = (json.data || []).filter(
          (p: RefundablePaymentOption) => p.refundableAmount > 0
        );
        setRefundablePayments(eligible);
        if (preselectedPaymentId) {
          const found = eligible.find((p) => p.id === preselectedPaymentId);
          if (found) {
            setSelectedPaymentId(found.id);
            setRefundAmount(String(found.refundableAmount));
          }
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchRefunds();
  }, [page, limit, search, statusFilter]);

  useEffect(() => {
    fetchRefundablePayments();
  }, []);

  const selectedPayment =
    refundablePayments.find((p) => p.id === selectedPaymentId) || null;

  const handlePaymentSelect = (id: string) => {
    setSelectedPaymentId(id);
    setFormError(null);
    const p = refundablePayments.find((x) => x.id === id);
    if (p) {
      setRefundAmount(String(p.refundableAmount));
    } else {
      setRefundAmount('');
    }
  };

  const handleValidateAndOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedPayment) {
      setFormError('Please select a refundable payment transaction.');
      return;
    }
    const amt = Number(refundAmount);
    if (!amt || amt <= 0) {
      setFormError('Refund amount must be greater than zero.');
      return;
    }
    if (Math.round(amt * 100) > Math.round(selectedPayment.refundableAmount * 100)) {
      setFormError(
        `Refund amount exceeds refundable balance (${formatINR(selectedPayment.refundableAmount)}).`
      );
      return;
    }
    if (!refundReason.trim() || refundReason.trim().length < 2) {
      setFormError('Please provide a clear refund reason.');
      return;
    }
    setIsConfirmOpen(true);
  };

  const handleConfirmRefund = async () => {
    if (!selectedPayment) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/v1/payments/${selectedPayment.id}/refunds`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: Number(refundAmount),
          reason: refundReason.trim(),
          refundMethod,
          refundStatus,
          referenceNumber: referenceNumber.trim() || undefined,
          refundDate,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Refund failed');
      }
      setIsConfirmOpen(false);
      setIsRefundModalOpen(false);
      setRefundReason('');
      setReferenceNumber('');
      setSelectedPaymentId('');
      setRefundAmount('');
      await Promise.all([fetchRefunds(), fetchRefundablePayments()]);
    } catch (err: any) {
      setFormError(err.message || 'Failed to process refund');
      setIsConfirmOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusTransition = async (
    refundId: string,
    nextStatus: 'COMPLETED' | 'FAILED'
  ) => {
    try {
      const res = await fetch(`/api/v1/payments/refunds/${refundId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refundStatus: nextStatus }),
      });
      if (res.ok) {
        await Promise.all([fetchRefunds(), fetchRefundablePayments()]);
      }
    } catch {
      // ignore
    }
  };

  const completedSum = rows
    .filter((r) => r.refundStatus === 'COMPLETED')
    .reduce((sum, r) => sum + r.amount, 0);
  const pendingCount = rows.filter((r) => r.refundStatus === 'PENDING').length;

  const columns: ColumnDef<RefundRow>[] = [
    {
      key: 'refundNumber',
      label: 'Refund #',
      render: (r) => <span className="font-mono font-bold text-rose-700">{r.refundNumber}</span>,
    },
    {
      key: 'payment',
      label: 'Original Transaction',
      render: (r) => (
        <div>
          <span className="font-mono font-bold text-[#346CB0] block">
            {r.payment.transactionNumber}
          </span>
          <span className="text-[10px] text-[#84909D]">
            {r.payment.receiptNumber} &bull; Orig: {formatINR(r.payment.amount)}
          </span>
        </div>
      ),
    },
    {
      key: 'member',
      label: 'Member',
      render: (r) => (
        <button
          onClick={() => navigate(`/members/${r.payment.member.id}?tab=payments`)}
          className="text-left hover:underline cursor-pointer"
        >
          <span className="font-bold text-[#303943] block">{r.payment.member.fullName}</span>
          <span className="font-mono text-[10px] text-[#84909D]">{r.payment.member.memberCode}</span>
        </button>
      ),
    },
    {
      key: 'amount',
      label: 'Refund Amount',
      render: (r) => <span className="font-extrabold text-rose-700">{formatINR(r.amount)}</span>,
    },
    {
      key: 'refundMethod',
      label: 'Method',
      render: (r) => (
        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
          {formatPaymentMethod(r.refundMethod)}
        </span>
      ),
    },
    {
      key: 'refundDate',
      label: 'Refund Date',
      render: (r) => <span>{formatDateTimeIN(r.refundDate)}</span>,
    },
    {
      key: 'reason',
      label: 'Reason',
      render: (r) => <span className="max-w-[200px] block truncate" title={r.reason}>{r.reason}</span>,
    },
    {
      key: 'refundStatus',
      label: 'Status',
      render: (r) => <StatusBadge status={r.refundStatus} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) =>
        r.refundStatus === 'PENDING' ? (
          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => handleStatusTransition(r.id, 'COMPLETED')}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
            >
              Complete
            </button>
            <button
              onClick={() => handleStatusTransition(r.id, 'FAILED')}
              className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
            >
              Fail
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-[#84909D]">{r.createdBy?.fullName || 'System'}</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Payment & Billing', to: '/payments' },
          { label: 'Refund Management' },
        ]}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Refunds (Current View)"
          value={formatINR(completedSum)}
          icon={<RotateCcw className="w-5 h-5" />}
          accent="yellow"
        />
        <StatCard
          title="Total Refund Records"
          value={total}
          icon={<CheckCircle2 className="w-5 h-5" />}
          accent="blue"
        />
        <StatCard
          title="Pending Refunds"
          value={pendingCount}
          icon={<Clock className="w-5 h-5" />}
          accent="purple"
        />
      </div>

      <div className="glass-panel rounded-2xl p-3 flex flex-wrap items-center gap-2">
        {[
          { key: 'all', label: 'All Refunds' },
          { key: 'COMPLETED', label: 'Completed' },
          { key: 'PENDING', label: 'Pending' },
          { key: 'FAILED', label: 'Failed' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setStatusFilter(tab.key);
              setPage(1);
            }}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              statusFilter === tab.key
                ? 'bg-[#0F172A] text-white shadow-xs'
                : 'bg-white border border-slate-200 text-[#84909D] hover:text-[#303943]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <DataTable
        title="Refund Management"
        subtitle="Issue full or partial refunds while keeping original payment records immutable"
        totalCountText={`${total} Refunds`}
        primaryAction={{
          label: 'Process Refund',
          onClick: () => {
            setFormError(null);
            setIsRefundModalOpen(true);
          },
        }}
        columns={columns}
        data={rows}
        isLoading={isLoading}
        emptyMessage="No refund records found"
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search refund #, receipt #, member name or reason..."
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

      {/* Process Refund Modal */}
      {isRefundModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <RotateCcw className="w-5 h-5 text-rose-600" />
                <h3 className="text-sm font-bold text-[#303943]">Issue Full or Partial Refund</h3>
              </div>
              <button
                onClick={() => setIsRefundModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleValidateAndOpenConfirm} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                  Original Payment Transaction *
                </label>
                <select
                  value={selectedPaymentId}
                  onChange={(e) => handlePaymentSelect(e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                  required
                >
                  <option value="">-- Select Successful Payment --</option>
                  {refundablePayments.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.transactionNumber} ({p.receiptNumber}) • {p.member.fullName} • Max:{' '}
                      {formatINR(p.refundableAmount)}
                    </option>
                  ))}
                </select>
              </div>

              {selectedPayment && (
                <div className="grid grid-cols-3 gap-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#84909D]">Original Paid</span>
                    <p className="font-bold text-[#303943]">{formatINR(selectedPayment.amount)}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#84909D]">Already Refunded</span>
                    <p className="font-bold text-rose-600">
                      {formatINR(selectedPayment.refundedAmount + selectedPayment.pendingRefundAmount)}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#84909D]">Max Refundable</span>
                    <p className="font-extrabold text-emerald-700">
                      {formatINR(selectedPayment.refundableAmount)}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                    Refund Amount (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={selectedPayment?.refundableAmount}
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                    Refund Method *
                  </label>
                  <select
                    value={refundMethod}
                    onChange={(e) => setRefundMethod(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="CARD">Card Reversal</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="ORIGINAL_METHOD">Original Method</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                    Refund Date
                  </label>
                  <input
                    type="date"
                    value={refundDate}
                    onChange={(e) => setRefundDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                    Status
                  </label>
                  <select
                    value={refundStatus}
                    onChange={(e) => setRefundStatus(e.target.value as any)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold"
                  >
                    <option value="COMPLETED">Completed</option>
                    <option value="PENDING">Pending Processing</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                  Reference Number
                </label>
                <input
                  type="text"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="Optional UTR / Refund slip #"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                  Refund Reason *
                </label>
                <textarea
                  rows={3}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="Explain why this refund is being issued..."
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs resize-none"
                  required
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRefundModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#84909D] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  Review &amp; Issue Refund
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirmRefund}
        title="Confirm Financial Refund"
        message={`Issue a ${refundStatus.toLowerCase()} refund of ${formatINR(refundAmount, true)} against ${selectedPayment?.receiptNumber || ''} (${selectedPayment?.member.fullName || ''})? The original transaction record will remain unchanged.`}
        confirmLabel="Confirm Refund"
        confirmVariant="danger"
        isLoading={isSubmitting}
      />
    </div>
  );
};
