import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ReceiptModal, ReceiptData } from '../../components/payments/ReceiptModal';
import { formatINR, formatDateIN } from '../../utils/formatCurrency';
import {
  CreditCard,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Search,
  User,
  FileText,
  Receipt,
  ShieldAlert,
} from 'lucide-react';

interface MemberOption {
  id: string;
  memberCode: string;
  fullName: string;
  phone: string;
}

interface InvoiceOption {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  effectiveStatus: string;
  membership?: {
    id: string;
    membershipCode: string;
    planNameSnapshot: string;
  } | null;
}

interface PaymentLine {
  id: string;
  amount: string;
  paymentMethod: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'online';
  transactionReference: string;
}

export const CollectPaymentPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialMemberId = searchParams.get('memberId') || '';
  const initialInvoiceId = searchParams.get('invoiceId') || '';

  const [members, setMembers] = useState<MemberOption[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState(initialMemberId);

  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(initialInvoiceId);

  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<PaymentLine[]>([
    { id: 'line-1', amount: '', paymentMethod: 'upi', transactionReference: '' },
  ]);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successPayments, setSuccessPayments] = useState<ReceiptData[]>([]);
  const [activeReceiptIdx, setActiveReceiptIdx] = useState(0);

  useEffect(() => {
    const loadMembers = async () => {
      try {
        const res = await fetch('/api/v1/members?limit=100');
        const json = await res.json();
        if (res.ok && json.success) {
          setMembers(json.data || []);
        }
      } catch (err) {
        console.error('Failed loading members:', err);
      }
    };
    loadMembers();
  }, []);

  const loadMemberInvoices = async (memberId: string, preferredInvoiceId?: string) => {
    if (!memberId) {
      setInvoices([]);
      setSelectedInvoiceId('');
      return;
    }
    setLoadingInvoices(true);
    try {
      const res = await fetch(`/api/v1/invoices?memberId=${memberId}&status=unpaid&limit=50`);
      const json = await res.json();
      if (res.ok && json.success) {
        const list: InvoiceOption[] = (json.data || []).filter(
          (inv: InvoiceOption) => inv.outstandingAmount > 0
        );
        setInvoices(list);

        const target =
          (preferredInvoiceId && list.find((i) => i.id === preferredInvoiceId)) || list[0] || null;
        if (target) {
          setSelectedInvoiceId(target.id);
          setLines([
            {
              id: 'line-1',
              amount: String(target.outstandingAmount),
              paymentMethod: 'upi',
              transactionReference: '',
            },
          ]);
        } else {
          setSelectedInvoiceId('');
          setLines([{ id: 'line-1', amount: '', paymentMethod: 'upi', transactionReference: '' }]);
        }
      }
    } catch (err) {
      console.error('Failed loading member invoices:', err);
    } finally {
      setLoadingInvoices(false);
    }
  };

  useEffect(() => {
    if (selectedMemberId) {
      loadMemberInvoices(selectedMemberId, initialInvoiceId);
    } else {
      setInvoices([]);
      setSelectedInvoiceId('');
    }
  }, [selectedMemberId]);

  const selectedInvoice = invoices.find((i) => i.id === selectedInvoiceId) || null;
  const selectedMember = members.find((m) => m.id === selectedMemberId) || null;

  const handleInvoiceSelect = (invId: string) => {
    setSelectedInvoiceId(invId);
    setError(null);
    const inv = invoices.find((i) => i.id === invId);
    if (inv) {
      setLines([
        {
          id: 'line-1',
          amount: String(inv.outstandingAmount),
          paymentMethod: lines[0]?.paymentMethod || 'upi',
          transactionReference: '',
        },
      ]);
    }
  };

  const addSplitLine = () => {
    const currentTotal = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
    const remaining = selectedInvoice
      ? Math.max(0, Number((selectedInvoice.outstandingAmount - currentTotal).toFixed(2)))
      : 0;
    setLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}`,
        amount: remaining > 0 ? String(remaining) : '',
        paymentMethod: 'cash',
        transactionReference: '',
      },
    ]);
  };

  const removeSplitLine = (id: string) => {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const updateLine = (id: string, patch: Partial<PaymentLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const totalReceiving = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0);
  const outstanding = selectedInvoice?.outstandingAmount ?? 0;
  const exceedsOutstanding =
    selectedInvoice !== null && Math.round(totalReceiving * 100) > Math.round(outstanding * 100);
  const hasOnlineLine = lines.some((l) => l.paymentMethod === 'online');

  const filteredMembers = members.filter((m) => {
    if (!memberSearch.trim()) return true;
    const q = memberSearch.toLowerCase();
    return (
      m.fullName.toLowerCase().includes(q) ||
      m.memberCode.toLowerCase().includes(q) ||
      m.phone.includes(q)
    );
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedMemberId) {
      setError('Please select a member.');
      return;
    }
    if (!selectedInvoiceId) {
      setError('Please select an invoice with an outstanding balance.');
      return;
    }
    if (totalReceiving <= 0) {
      setError('Total receiving amount must be greater than zero.');
      return;
    }
    if (exceedsOutstanding) {
      setError(
        `Total payment (${formatINR(totalReceiving)}) exceeds outstanding balance (${formatINR(outstanding)}).`
      );
      return;
    }
    for (const l of lines) {
      if (!Number(l.amount) || Number(l.amount) <= 0) {
        setError('Every split payment line must have an amount greater than zero.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/v1/payments/collect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: selectedMemberId,
          invoiceId: selectedInvoiceId,
          paymentDate,
          notes: notes.trim() || undefined,
          idempotencyKey,
          payments: lines.map((l) => ({
            amount: Number(l.amount),
            paymentMethod: l.paymentMethod,
            transactionReference: l.transactionReference.trim() || undefined,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to collect payment');
      }

      const createdList = json.data?.payments || [];
      setSuccessPayments(createdList);
      setActiveReceiptIdx(0);
      setIdempotencyKey(crypto.randomUUID());
      setNotes('');
      await loadMemberInvoices(selectedMemberId);
    } catch (err: any) {
      setError(err.message || 'Failed to record payment');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Breadcrumbs
          items={[
            { label: 'Payment & Billing', to: '/payments' },
            { label: 'Collect Payment' },
          ]}
        />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-1">
          <div>
            <h1 className="text-2xl sm:text-[26px] font-bold text-[#303943] tracking-tight">
              Collect Payment
            </h1>
            <p className="text-xs sm:text-sm text-[#84909D] mt-0.5">
              Accept full, partial, or split payments and generate instant receipts
            </p>
          </div>
          <button
            onClick={() => navigate('/payments/records')}
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#303943] cursor-pointer self-start sm:self-auto"
          >
            <Receipt className="w-4 h-4 text-[#346CB0]" />
            <span>Payment Records</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start space-x-2.5 text-xs text-rose-700 font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successPayments.length > 0 && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2.5 text-xs text-emerald-800 font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="font-bold">
                {successPayments.length > 1
                  ? `${successPayments.length} split payment transactions recorded!`
                  : 'Payment recorded successfully!'}
              </p>
              <p className="text-[11px] text-emerald-700">
                Receipt(s): {successPayments.map((p) => p.receiptNumber).join(', ')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {successPayments.map((p, idx) => (
              <button
                key={p.receiptNumber}
                type="button"
                onClick={() => setActiveReceiptIdx(idx)}
                className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
              >
                View Receipt {p.receiptNumber}
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Member, Invoice & Split Payment Lines */}
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Select Member & Invoice */}
          <div className="glass-panel rounded-3xl p-6 space-y-5">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-100">
              <div className="p-2 bg-[#DCECF7] text-[#346CB0] rounded-xl">
                <User className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold text-[#303943]">1. Member &amp; Invoice Selection</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
                  Search &amp; Select Member <span className="text-rose-500">*</span>
                </label>
                <div className="relative mb-2">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Filter member by name, code or phone..."
                    className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-[#303943] focus:outline-none focus:border-[#346CB0]"
                  />
                </div>
                <select
                  value={selectedMemberId}
                  onChange={(e) => setSelectedMemberId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#346CB0]"
                  required
                >
                  <option value="">-- Choose a Member --</option>
                  {filteredMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.memberCode}) • {m.phone}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#1E293B]">
                  Select Existing Invoice <span className="text-rose-500">*</span>
                </label>
                {loadingInvoices ? (
                  <div className="p-3 text-xs text-[#84909D] bg-slate-50 rounded-xl border border-slate-200">
                    Loading pending invoices...
                  </div>
                ) : (
                  <select
                    value={selectedInvoiceId}
                    onChange={(e) => handleInvoiceSelect(e.target.value)}
                    disabled={!selectedMemberId || invoices.length === 0}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-[#1E293B] focus:outline-none focus:border-[#346CB0] disabled:bg-slate-50"
                    required
                  >
                    <option value="">
                      {!selectedMemberId
                        ? '-- Select Member First --'
                        : invoices.length === 0
                        ? 'No unpaid invoices for this member'
                        : '-- Choose Unpaid Invoice --'}
                    </option>
                    {invoices.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoiceNumber} • {inv.membership?.planNameSnapshot || 'Invoice'} (Due:{' '}
                        {formatINR(inv.outstandingAmount)})
                      </option>
                    ))}
                  </select>
                )}

                {selectedMemberId && !loadingInvoices && invoices.length === 0 && (
                  <p className="text-[11px] text-[#84909D] pt-1">
                    No open invoices found.{' '}
                    <button
                      type="button"
                      onClick={() => navigate(`/payments/invoices?memberId=${selectedMemberId}`)}
                      className="text-[#346CB0] font-bold hover:underline cursor-pointer"
                    >
                      Create an Invoice
                    </button>
                  </p>
                )}
              </div>
            </div>

            {selectedInvoice && (
              <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#84909D]">Invoice Amount</span>
                  <p className="text-base font-extrabold text-[#303943] mt-0.5">
                    {formatINR(selectedInvoice.totalAmount)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#84909D]">Previously Paid</span>
                  <p className="text-base font-extrabold text-emerald-700 mt-0.5">
                    {formatINR(selectedInvoice.paidAmount)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-[#84909D]">Outstanding Balance</span>
                  <p className="text-base font-extrabold text-amber-700 mt-0.5">
                    {formatINR(selectedInvoice.outstandingAmount)}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* 2. Payment Method(s) & Split Collection */}
          <div className="glass-panel rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-[#DCFCE7] text-[#166534] rounded-xl">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#303943]">2. Payment Breakdown</h2>
                  <p className="text-[11px] text-[#84909D]">
                    Record single or split payment methods in one collection
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={addSplitLine}
                disabled={!selectedInvoice}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#EBF3FB] hover:bg-blue-100 text-[#346CB0] text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Split Method</span>
              </button>
            </div>

            <div className="space-y-3">
              {lines.map((line, index) => (
                <div
                  key={line.id}
                  className="p-4 rounded-2xl bg-white border border-slate-200/90 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#84909D]">
                      Payment Transaction #{index + 1}
                    </span>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSplitLine(line.id)}
                        className="text-rose-500 hover:text-rose-700 p-1 rounded-lg hover:bg-rose-50 cursor-pointer"
                        title="Remove split line"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                        Amount Receiving (₹) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={line.amount}
                        onChange={(e) => updateLine(line.id, { amount: e.target.value })}
                        placeholder="0.00"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-[#303943] focus:outline-none focus:border-[#346CB0]"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                        Payment Method *
                      </label>
                      <select
                        value={line.paymentMethod}
                        onChange={(e) =>
                          updateLine(line.id, { paymentMethod: e.target.value as any })
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-[#303943] focus:outline-none focus:border-[#346CB0]"
                      >
                        <option value="upi">UPI</option>
                        <option value="cash">Cash</option>
                        <option value="card">Card</option>
                        <option value="bank_transfer">Bank Transfer</option>
                        <option value="online">Online Payment (Gateway)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                        Transaction Reference
                      </label>
                      <input
                        type="text"
                        value={line.transactionReference}
                        onChange={(e) =>
                          updateLine(line.id, { transactionReference: e.target.value })
                        }
                        placeholder="UPI Ref / UTR / Card Auth"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-[#303943] focus:outline-none focus:border-[#346CB0]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {hasOnlineLine && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start space-x-2.5 text-xs text-amber-800">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <p className="font-bold">Online Payment Verification Policy</p>
                  <p className="text-[11px] mt-0.5">
                    Online gateway transactions are created with status <strong>Pending</strong> and
                    will only update invoice paid balances after server-side gateway verification.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                  Payment Date
                </label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-[#303943]"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional payment remarks"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-[#303943]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Live Summary & Submit */}
        <div className="space-y-6">
          <div className="glass-panel rounded-3xl p-6 space-y-5 sticky top-6">
            <div className="flex items-center space-x-2.5 pb-3 border-b border-slate-100">
              <div className="p-2 bg-[#E9E3F7] text-[#644EA6] rounded-xl">
                <FileText className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold text-[#303943]">Collection Summary</h2>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-[#84909D]">Member</span>
                <span className="font-bold text-[#303943]">
                  {selectedMember ? selectedMember.fullName : '-'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#84909D]">Invoice #</span>
                <span className="font-mono font-bold text-[#346CB0]">
                  {selectedInvoice ? selectedInvoice.invoiceNumber : '-'}
                </span>
              </div>
              {selectedInvoice && (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#84909D]">Due Date</span>
                    <span className="font-semibold text-[#303943]">
                      {formatDateIN(selectedInvoice.dueDate)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#84909D]">Status</span>
                    <StatusBadge status={selectedInvoice.effectiveStatus} />
                  </div>
                </>
              )}

              <div className="border-t border-slate-100 pt-3 space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#84909D]">Outstanding Before</span>
                  <span className="font-bold text-[#303943]">{formatINR(outstanding)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#84909D]">Collecting Now ({lines.length} txn)</span>
                  <span
                    className={`font-extrabold ${
                      exceedsOutstanding ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {formatINR(totalReceiving, true)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#84909D]">Remaining After</span>
                  <span className="font-bold text-amber-700">
                    {formatINR(Math.max(0, outstanding - totalReceiving), true)}
                  </span>
                </div>
              </div>
            </div>

            {exceedsOutstanding && (
              <p className="text-[11px] font-bold text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                Amount receiving exceeds invoice outstanding balance.
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting || !selectedInvoice || exceedsOutstanding || totalReceiving <= 0}
              className="w-full py-3 px-4 rounded-2xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isSubmitting
                ? 'Processing Collection...'
                : lines.length > 1
                ? `Record ${lines.length} Split Payments & Issue Receipts`
                : 'Collect Payment & Generate Receipt'}
            </button>
          </div>
        </div>
      </form>

      {/* Instant Receipt Modal after Collection */}
      {successPayments.length > 0 && (
        <ReceiptModal
          receipt={successPayments[activeReceiptIdx] || null}
          onClose={() => setSuccessPayments([])}
        />
      )}
    </div>
  );
};
