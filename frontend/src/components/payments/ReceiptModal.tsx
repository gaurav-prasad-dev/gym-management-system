import React from 'react';
import { Receipt, X, Printer, Download, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { formatINR, formatDateTimeIN, formatPaymentMethod } from '../../utils/formatCurrency';

export interface ReceiptData {
  id?: string;
  receiptNumber: string;
  transactionNumber?: string | null;
  paymentDate?: string;
  receivedAt?: string;
  paymentMethod: string;
  amountReceived?: number;
  amount?: number;
  status: string;
  transactionReference?: string | null;
  notes?: string | null;
  collectedBy?: string;
  recordedBy?: { fullName: string } | null;
  gym?: {
    name?: string;
    code?: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
  } | null;
  member?: {
    id?: string;
    memberCode: string;
    fullName: string;
    phone?: string | null;
    email?: string | null;
  } | null;
  invoices?: Array<{
    invoiceId?: string;
    invoiceNumber: string;
    allocatedAmount?: number;
    invoiceTotal?: number;
    invoicePaidAmount?: number;
    invoiceStatus?: string;
  }>;
  allocations?: Array<{
    allocatedAmount: number | string;
    invoice: {
      id: string;
      invoiceNumber: string;
      totalAmount?: number | string;
      paidAmount?: number | string;
      status?: string;
    };
  }>;
}

interface ReceiptModalProps {
  receipt: ReceiptData | null;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ receipt, onClose }) => {
  if (!receipt) return null;

  const amountValue = receipt.amountReceived ?? receipt.amount ?? 0;
  const dateValue = receipt.paymentDate || receipt.receivedAt;
  const collector = receipt.collectedBy || receipt.recordedBy?.fullName || 'Front Desk';
  const invoiceList =
    receipt.invoices ||
    (receipt.allocations || []).map((a) => ({
      invoiceId: a.invoice.id,
      invoiceNumber: a.invoice.invoiceNumber,
      allocatedAmount: Number(a.allocatedAmount),
      invoiceTotal: Number(a.invoice.totalAmount ?? 0),
      invoicePaidAmount: Number(a.invoice.paidAmount ?? 0),
      invoiceStatus: a.invoice.status,
    }));

  const gymName = receipt.gym?.name || 'IronPulse Fitness Club';
  const gymSub = [receipt.gym?.address, receipt.gym?.city, receipt.gym?.phone]
    .filter(Boolean)
    .join(' • ') || 'Main Commercial Hub • Ph: +91 9876543210';

  const handlePrintOrDownload = () => {
    const win = window.open('', '_blank', 'width=720,height=840');
    if (!win) {
      window.print();
      return;
    }

    const invoiceRowsHtml =
      invoiceList.length > 0
        ? invoiceList
            .map(
              (inv) => `
          <tr>
            <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-family:monospace;font-weight:700;">${inv.invoiceNumber}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right;">${formatINR(inv.allocatedAmount ?? amountValue)}</td>
          </tr>`
            )
            .join('')
        : `<tr><td colspan="2" style="padding:8px 10px;color:#64748b;">General Account Settlement</td></tr>`;

    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Receipt-${receipt.receiptNumber}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color:#1e293b; padding:32px; max-width:680px; margin:0 auto; }
            .card { border:1px solid #cbd5e1; border-radius:16px; padding:28px; }
            .header { display:flex; justify-content:space-between; border-bottom:2px solid #e2e8f0; padding-bottom:16px; margin-bottom:20px; }
            .title { font-size:20px; font-weight:800; margin:0; color:#0f172a; }
            .muted { font-size:12px; color:#64748b; margin-top:4px; }
            .badge { display:inline-block; padding:4px 10px; border-radius:999px; font-size:11px; font-weight:700; text-transform:uppercase; background:#ecfdf5; color:#047857; border:1px solid #a7f3d0; }
            .grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; font-size:13px; margin-bottom:20px; }
            .label { font-size:11px; text-transform:uppercase; color:#64748b; font-weight:700; display:block; margin-bottom:2px; }
            .val { font-weight:600; color:#0f172a; }
            table { width:100%; border-collapse:collapse; font-size:13px; margin-bottom:20px; }
            th { text-align:left; background:#f8fafc; padding:8px 10px; font-size:11px; text-transform:uppercase; color:#64748b; border-bottom:1px solid #cbd5e1; }
            .total-box { background:#f8fafc; border:1px solid #cbd5e1; border-radius:12px; padding:14px 18px; display:flex; justify-content:space-between; align-items:center; }
            .footer { margin-top:20px; font-size:11px; color:#64748b; display:flex; justify-content:space-between; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="header">
              <div>
                <h1 class="title">${gymName}</h1>
                <div class="muted">${gymSub}</div>
              </div>
              <div style="text-align:right;">
                <span class="label">Official Payment Receipt</span>
                <div style="font-family:monospace;font-size:15px;font-weight:800;color:#2563eb;">${receipt.receiptNumber}</div>
                <div class="muted">Txn: ${receipt.transactionNumber || receipt.receiptNumber}</div>
              </div>
            </div>
            <div class="grid">
              <div><span class="label">Member Name</span><span class="val">${receipt.member?.fullName || '-'}</span></div>
              <div><span class="label">Member ID</span><span class="val" style="font-family:monospace;">${receipt.member?.memberCode || '-'}</span></div>
              <div><span class="label">Payment Date</span><span class="val">${formatDateTimeIN(dateValue)}</span></div>
              <div><span class="label">Payment Method</span><span class="val">${formatPaymentMethod(receipt.paymentMethod)}</span></div>
              <div><span class="label">Reference Number</span><span class="val" style="font-family:monospace;">${receipt.transactionReference || 'N/A'}</span></div>
              <div><span class="label">Status</span><span class="badge">${receipt.status}</span></div>
            </div>
            <table>
              <thead><tr><th>Associated Invoice</th><th style="text-align:right;">Allocated Amount</th></tr></thead>
              <tbody>${invoiceRowsHtml}</tbody>
            </table>
            <div class="total-box">
              <span style="font-weight:700;font-size:14px;">Total Amount Received</span>
              <span style="font-weight:800;font-size:20px;color:#047857;">${formatINR(amountValue, true)}</span>
            </div>
            <div class="footer">
              <span>Collected By: ${collector}</span>
              <span>Computer-generated receipt</span>
            </div>
          </div>
          <script>window.onload = function(){ window.print(); }</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full p-6 space-y-5 max-h-[92vh] overflow-y-auto print-area">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 no-print">
          <div className="flex items-center space-x-2">
            <Receipt className="w-5 h-5 text-[#346CB0]" />
            <h3 className="text-sm font-bold text-[#303943]">Official Payment Receipt</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200/90 bg-slate-50/50 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h4 className="text-base font-extrabold text-[#303943]">{gymName}</h4>
              <p className="text-[11px] text-[#84909D]">{gymSub}</p>
            </div>
            <div className="sm:text-right">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#84909D]">
                Receipt Number
              </span>
              <span className="font-mono text-sm font-bold text-[#346CB0]">{receipt.receiptNumber}</span>
              {receipt.transactionNumber && (
                <p className="font-mono text-[10px] text-[#84909D]">Txn: {receipt.transactionNumber}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[#84909D] text-[11px]">Member Name</span>
              <p className="font-bold text-[#303943]">{receipt.member?.fullName || '-'}</p>
            </div>
            <div>
              <span className="text-[#84909D] text-[11px]">Member Code</span>
              <p className="font-mono font-bold text-[#303943]">{receipt.member?.memberCode || '-'}</p>
            </div>
            <div>
              <span className="text-[#84909D] text-[11px]">Payment Date</span>
              <p className="font-semibold text-[#303943]">{formatDateTimeIN(dateValue)}</p>
            </div>
            <div>
              <span className="text-[#84909D] text-[11px]">Payment Method</span>
              <p className="font-bold text-slate-700">{formatPaymentMethod(receipt.paymentMethod)}</p>
            </div>
            <div>
              <span className="text-[#84909D] text-[11px]">Reference Number</span>
              <p className="font-mono text-[11px] text-slate-700">
                {receipt.transactionReference || 'N/A'}
              </p>
            </div>
            <div>
              <span className="text-[#84909D] text-[11px]">Status</span>
              <div className="mt-0.5">
                {receipt.status === 'successful' ? (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Successful</span>
                  </span>
                ) : receipt.status === 'pending' ? (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold uppercase">
                    <Clock className="w-3 h-3" />
                    <span>Pending Verification</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold uppercase">
                    <XCircle className="w-3 h-3" />
                    <span>{receipt.status}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {invoiceList.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-[#84909D]">
                Associated Invoice(s)
              </div>
              <div className="divide-y divide-slate-100">
                {invoiceList.map((inv, idx) => (
                  <div key={idx} className="px-3 py-2 flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-[#346CB0]">{inv.invoiceNumber}</span>
                    <span className="font-bold text-[#303943]">
                      {formatINR(inv.allocatedAmount ?? amountValue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {receipt.notes && (
            <div className="text-[11px] text-[#84909D] bg-white px-3 py-2 rounded-xl border border-slate-200">
              <span className="font-bold text-[#303943]">Notes: </span>
              {receipt.notes}
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-[#303943]">Amount Received</span>
            <span className="text-lg font-extrabold text-emerald-700">
              {formatINR(amountValue, true)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 no-print">
          <span className="text-[11px] text-[#84909D]">Collected by: {collector}</span>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#84909D] hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handlePrintOrDownload}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-[#303943] text-xs font-bold flex items-center space-x-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#346CB0]" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={handlePrintOrDownload}
              className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold flex items-center space-x-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-blue-300" />
              <span>Print Receipt</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
