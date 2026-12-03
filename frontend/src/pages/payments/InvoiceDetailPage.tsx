import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { ReceiptModal, ReceiptData } from '../../components/payments/ReceiptModal';
import { formatINR, formatDateIN, formatPaymentMethod } from '../../utils/formatCurrency';
import {
  Printer,
  Download,
  CreditCard,
  ChevronLeft,
  Receipt,
  Ban,
  AlertCircle,
} from 'lucide-react';

interface InvoiceDetail {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  subtotal: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  effectiveStatus: string;
  status: string;
  isOverdue: boolean;
  schemeNameSnapshot?: string | null;
  schemeCodeSnapshot?: string | null;
  notes?: string | null;
  gym: {
    name: string;
    code: string;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
  };
  member: {
    id: string;
    memberCode: string;
    fullName: string;
    phone: string;
    email?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
  };
  membership?: {
    id: string;
    membershipCode: string;
    planNameSnapshot: string;
    startDate: string;
    endDate: string;
  } | null;
  items: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPrice: string | number;
    discountAmount: string | number;
    taxAmount: string | number;
    totalAmount: string | number;
  }>;
  allocations: Array<{
    id: string;
    allocatedAmount: string | number;
    payment: {
      id: string;
      receiptNumber: string;
      transactionNumber: string;
      paymentMethod: string;
      status: string;
      receivedAt: string;
      transactionReference?: string | null;
      amount: string | number;
    };
  }>;
}

export const InvoiceDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptData | null>(null);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const loadInvoice = async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/invoices/${id}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Invoice not found');
      }
      setInvoice(json.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load invoice');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInvoice();
  }, [id]);

  const openReceipt = async (paymentId: string) => {
    const res = await fetch(`/api/v1/payments/${paymentId}/receipt`);
    const json = await res.json();
    if (res.ok && json.success) {
      setSelectedReceipt(json.data);
    }
  };

  const handleCancelInvoice = async () => {
    if (!invoice) return;
    setIsCancelling(true);
    try {
      const res = await fetch(`/api/v1/invoices/${invoice.id}/cancel`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Cancelled by administrator' }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to cancel invoice');
      }
      setIsCancelOpen(false);
      await loadInvoice();
    } catch (err: any) {
      setError(err.message);
      setIsCancelOpen(false);
    } finally {
      setIsCancelling(false);
    }
  };

  const handlePrintOrPdf = () => {
    if (!invoice) return;
    const win = window.open('', '_blank', 'width=860,height=960');
    if (!win) {
      window.print();
      return;
    }

    const itemsRows = invoice.items
      .map(
        (it) => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;">${it.description}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:center;">${it.quantity}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatINR(it.unitPrice)}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">-${formatINR(it.discountAmount)}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatINR(it.taxAmount)}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">${formatINR(it.totalAmount)}</td>
      </tr>`
      )
      .join('');

    const paymentRows =
      invoice.allocations.length > 0
        ? invoice.allocations
            .map(
              (a) => `
          <tr>
            <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-family:monospace;">${a.payment.receiptNumber}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${formatDateIN(a.payment.receivedAt)}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${formatPaymentMethod(a.payment.paymentMethod)}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;">${a.payment.status}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">${formatINR(a.allocatedAmount)}</td>
          </tr>`
            )
            .join('')
        : `<tr><td colspan="5" style="padding:10px;color:#64748b;text-align:center;">No payments recorded yet</td></tr>`;

    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Invoice-${invoice.invoiceNumber}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color:#1e293b; padding:36px; max-width:820px; margin:0 auto; }
            .top { display:flex; justify-content:space-between; border-bottom:2px solid #0f172a; padding-bottom:18px; margin-bottom:22px; }
            h1 { margin:0; font-size:24px; color:#0f172a; }
            .muted { font-size:12px; color:#64748b; margin-top:4px; }
            .grid { display:grid; grid-template-columns:1fr 1fr; gap:20px; margin-bottom:24px; font-size:13px; }
            .box { border:1px solid #e2e8f0; border-radius:12px; padding:14px; background:#f8fafc; }
            .label { font-size:10px; text-transform:uppercase; color:#64748b; font-weight:700; letter-spacing:.05em; }
            table { width:100%; border-collapse:collapse; font-size:12px; margin-bottom:22px; }
            th { text-align:left; background:#f1f5f9; padding:10px; font-size:11px; text-transform:uppercase; color:#475569; border-bottom:1px solid #cbd5e1; }
            .totals { width:300px; margin-left:auto; font-size:13px; border:1px solid #e2e8f0; border-radius:12px; padding:14px; background:#f8fafc; }
            .trow { display:flex; justify-content:space-between; padding:4px 0; }
            .tfinal { border-top:1px solid #cbd5e1; margin-top:8px; padding-top:8px; font-weight:800; font-size:15px; }
          </style>
        </head>
        <body>
          <div class="top">
            <div>
              <h1>${invoice.gym.name}</h1>
              <div class="muted">${[invoice.gym.address, invoice.gym.city, invoice.gym.state, invoice.gym.pincode].filter(Boolean).join(', ')}</div>
              <div class="muted">${[invoice.gym.phone, invoice.gym.email].filter(Boolean).join(' • ')}</div>
            </div>
            <div style="text-align:right;">
              <div class="label">Tax / Membership Invoice</div>
              <div style="font-family:monospace;font-size:18px;font-weight:800;color:#2563eb;">${invoice.invoiceNumber}</div>
              <div class="muted">Status: <strong>${invoice.effectiveStatus}</strong></div>
              <div class="muted">Issue: ${formatDateIN(invoice.issueDate)} | Due: ${formatDateIN(invoice.dueDate)}</div>
            </div>
          </div>
          <div class="grid">
            <div class="box">
              <div class="label">Billed To</div>
              <div style="font-weight:700;font-size:14px;margin-top:4px;">${invoice.member.fullName}</div>
              <div class="muted">Member ID: ${invoice.member.memberCode}</div>
              <div class="muted">Phone: ${invoice.member.phone}${invoice.member.email ? ' • ' + invoice.member.email : ''}</div>
              ${invoice.member.address ? `<div class="muted">${invoice.member.address}</div>` : ''}
            </div>
            <div class="box">
              <div class="label">Membership / Offer Details</div>
              ${
                invoice.membership
                  ? `<div style="font-weight:700;margin-top:4px;">${invoice.membership.planNameSnapshot}</div>
                     <div class="muted">Code: ${invoice.membership.membershipCode}</div>
                     <div class="muted">Validity: ${formatDateIN(invoice.membership.startDate)} – ${formatDateIN(invoice.membership.endDate)}</div>`
                  : `<div class="muted" style="margin-top:4px;">General Gym Billing Invoice</div>`
              }
              ${
                invoice.schemeNameSnapshot
                  ? `<div class="muted" style="color:#047857;font-weight:600;margin-top:4px;">Offer Applied: ${invoice.schemeNameSnapshot} (${invoice.schemeCodeSnapshot || ''})</div>`
                  : ''
              }
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th style="text-align:center;">Qty</th>
                <th style="text-align:right;">Unit Price</th>
                <th style="text-align:right;">Discount</th>
                <th style="text-align:right;">Tax</th>
                <th style="text-align:right;">Amount</th>
              </tr>
            </thead>
            <tbody>${itemsRows}</tbody>
          </table>
          <div class="totals">
            <div class="trow"><span>Subtotal</span><span>${formatINR(invoice.subtotal, true)}</span></div>
            <div class="trow"><span>Discount</span><span>-${formatINR(invoice.discountAmount, true)}</span></div>
            <div class="trow"><span>Tax (${invoice.taxRate}%)</span><span>${formatINR(invoice.taxAmount, true)}</span></div>
            <div class="trow tfinal"><span>Final Amount</span><span>${formatINR(invoice.totalAmount, true)}</span></div>
            <div class="trow" style="color:#047857;"><span>Paid Amount</span><span>${formatINR(invoice.paidAmount, true)}</span></div>
            <div class="trow" style="color:#b45309;font-weight:700;"><span>Balance Due</span><span>${formatINR(invoice.outstandingAmount, true)}</span></div>
          </div>
          <div style="margin-top:26px;">
            <div class="label" style="margin-bottom:8px;">Payment Summary</div>
            <table>
              <thead>
                <tr><th>Receipt #</th><th>Date</th><th>Method</th><th>Status</th><th style="text-align:right;">Allocated</th></tr>
              </thead>
              <tbody>${paymentRows}</tbody>
            </table>
          </div>
          <script>window.onload = function(){ window.print(); }</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-3 text-xs text-[#84909D]">
        <div className="w-7 h-7 border-2 border-[#346CB0] border-t-transparent rounded-full animate-spin" />
        <span>Loading invoice...</span>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="glass-panel rounded-3xl p-8 text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
        <p className="text-sm font-bold text-[#303943]">{error || 'Invoice not found'}</p>
        <button
          onClick={() => navigate('/payments/invoices')}
          className="px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold cursor-pointer"
        >
          Back to Invoices
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="no-print">
        <Breadcrumbs
          items={[
            { label: 'Payment & Billing', to: '/payments' },
            { label: 'Invoices & Receipts', to: '/payments/invoices' },
            { label: invoice.invoiceNumber },
          ]}
        />
        <div className="flex flex-wrap items-center justify-between gap-3 mt-2">
          <button
            onClick={() => navigate('/payments/invoices')}
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-[#84909D] hover:text-[#303943] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to Invoices</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {invoice.outstandingAmount > 0 &&
              invoice.status !== 'CANCELLED' &&
              invoice.status !== 'VOID' && (
                <button
                  onClick={() =>
                    navigate(`/payments/collect?memberId=${invoice.member.id}&invoiceId=${invoice.id}`)
                  }
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Collect {formatINR(invoice.outstandingAmount)}</span>
                </button>
              )}
            {invoice.paidAmount === 0 &&
              invoice.status !== 'CANCELLED' &&
              invoice.status !== 'VOID' && (
                <button
                  onClick={() => setIsCancelOpen(true)}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Cancel Invoice</span>
                </button>
              )}
            <button
              onClick={handlePrintOrPdf}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#303943] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#346CB0]" />
              <span>Download PDF</span>
            </button>
            <button
              onClick={handlePrintOrPdf}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-blue-300" />
              <span>Print Invoice</span>
            </button>
          </div>
        </div>
      </div>

      {/* Printable Invoice Card */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-glass p-6 sm:p-8 space-y-7 print-area">
        {/* Gym & Invoice Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#303943]">{invoice.gym.name}</h1>
            <p className="text-xs text-[#84909D] mt-1">
              {[invoice.gym.address, invoice.gym.city, invoice.gym.state, invoice.gym.pincode]
                .filter(Boolean)
                .join(', ')}
            </p>
            <p className="text-xs text-[#84909D]">
              {[invoice.gym.phone, invoice.gym.email].filter(Boolean).join(' • ')}
            </p>
          </div>
          <div className="sm:text-right space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#84909D] block">
              Invoice Number
            </span>
            <p className="font-mono text-xl font-extrabold text-[#346CB0]">
              {invoice.invoiceNumber}
            </p>
            <div>
              <StatusBadge status={invoice.effectiveStatus} />
            </div>
            <p className="text-xs text-[#84909D] pt-1">
              Issued: <strong className="text-[#303943]">{formatDateIN(invoice.issueDate)}</strong> &bull; Due:{' '}
              <strong className={invoice.isOverdue ? 'text-rose-600' : 'text-[#303943]'}>
                {formatDateIN(invoice.dueDate)}
              </strong>
            </p>
          </div>
        </div>

        {/* Member & Membership Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-1 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#84909D]">
              Billed To
            </span>
            <p className="text-sm font-bold text-[#303943]">{invoice.member.fullName}</p>
            <p className="font-mono text-[#346CB0] font-bold">{invoice.member.memberCode}</p>
            <p className="text-[#84909D]">
              {invoice.member.phone} {invoice.member.email ? `• ${invoice.member.email}` : ''}
            </p>
            {invoice.member.address && (
              <p className="text-[#84909D]">
                {[invoice.member.address, invoice.member.city, invoice.member.state]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-1 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#84909D]">
              Membership &amp; Offer Snapshot
            </span>
            {invoice.membership ? (
              <>
                <p className="text-sm font-bold text-[#303943]">
                  {invoice.membership.planNameSnapshot}
                </p>
                <p className="font-mono text-[#84909D]">{invoice.membership.membershipCode}</p>
                <p className="text-[#84909D]">
                  Validity: {formatDateIN(invoice.membership.startDate)} –{' '}
                  {formatDateIN(invoice.membership.endDate)}
                </p>
              </>
            ) : (
              <p className="text-xs text-[#84909D]">Standard Gym Billing Invoice</p>
            )}
            {invoice.schemeNameSnapshot && (
              <p className="text-emerald-700 font-bold pt-1">
                Scheme Applied: {invoice.schemeNameSnapshot} ({invoice.schemeCodeSnapshot})
              </p>
            )}
          </div>
        </div>

        {/* Invoice Items */}
        <div className="overflow-x-auto border border-slate-200 rounded-2xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-[#475569] font-bold uppercase text-[10px] tracking-wider border-b border-slate-200">
                <th className="py-3 px-4">Item Description</th>
                <th className="py-3 px-4 text-center">Qty</th>
                <th className="py-3 px-4 text-right">Unit Price</th>
                <th className="py-3 px-4 text-right">Discount</th>
                <th className="py-3 px-4 text-right">Tax</th>
                <th className="py-3 px-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 px-4 font-semibold text-[#303943]">{item.description}</td>
                  <td className="py-3 px-4 text-center">{item.quantity}</td>
                  <td className="py-3 px-4 text-right">{formatINR(item.unitPrice, true)}</td>
                  <td className="py-3 px-4 text-right text-emerald-700">
                    -{formatINR(item.discountAmount, true)}
                  </td>
                  <td className="py-3 px-4 text-right">{formatINR(item.taxAmount, true)}</td>
                  <td className="py-3 px-4 text-right font-bold text-[#303943]">
                    {formatINR(item.totalAmount, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals & Payment Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Payment Summary */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#84909D]">
              Payment Summary ({invoice.allocations.length} receipt(s))
            </h3>
            {invoice.allocations.length === 0 ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-[#84909D]">
                No payments have been allocated to this invoice yet.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-2xl divide-y divide-slate-100">
                {invoice.allocations.map((a) => (
                  <div
                    key={a.id}
                    className="px-4 py-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-mono font-bold text-[#346CB0]">
                        {a.payment.receiptNumber}
                      </p>
                      <p className="text-[11px] text-[#84909D]">
                        {formatDateIN(a.payment.receivedAt)} &bull;{' '}
                        {formatPaymentMethod(a.payment.paymentMethod)}
                      </p>
                    </div>
                    <div className="flex items-center space-x-3">
                      <div className="text-right">
                        <p className="font-extrabold text-emerald-700">
                          {formatINR(a.allocatedAmount, true)}
                        </p>
                        <StatusBadge status={a.payment.status} />
                      </div>
                      <button
                        onClick={() => openReceipt(a.payment.id)}
                        className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#346CB0] no-print cursor-pointer"
                        title="View Receipt"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Financial Totals */}
          <div className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200 space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#84909D]">Subtotal</span>
              <span className="font-semibold text-[#303943]">{formatINR(invoice.subtotal, true)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#84909D]">Discount</span>
              <span className="font-semibold text-emerald-700">
                -{formatINR(invoice.discountAmount, true)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#84909D]">Tax ({invoice.taxRate}%)</span>
              <span className="font-semibold text-[#303943]">{formatINR(invoice.taxAmount, true)}</span>
            </div>
            <div className="border-t border-slate-200 pt-2.5 flex justify-between text-sm font-extrabold text-[#303943]">
              <span>Final Amount</span>
              <span>{formatINR(invoice.totalAmount, true)}</span>
            </div>
            <div className="flex justify-between text-xs font-bold text-emerald-700">
              <span>Paid Amount</span>
              <span>{formatINR(invoice.paidAmount, true)}</span>
            </div>
            <div className="flex justify-between text-sm font-extrabold text-amber-700 pt-1">
              <span>Balance Due</span>
              <span>{formatINR(invoice.outstandingAmount, true)}</span>
            </div>
          </div>
        </div>
      </div>

      <ConfirmationModal
        isOpen={isCancelOpen}
        onClose={() => setIsCancelOpen(false)}
        onConfirm={handleCancelInvoice}
        title="Cancel Invoice"
        message={`Are you sure you want to cancel invoice ${invoice.invoiceNumber}? Cancelled invoices cannot receive payments.`}
        confirmLabel="Cancel Invoice"
        confirmVariant="danger"
        isLoading={isCancelling}
      />

      <ReceiptModal receipt={selectedReceipt} onClose={() => setSelectedReceipt(null)} />
    </div>
  );
};
