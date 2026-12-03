import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Breadcrumbs } from '../../components/common/Breadcrumbs';
import { DataTable, ColumnDef } from '../../components/common/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ReceiptModal, ReceiptData } from '../../components/payments/ReceiptModal';
import { formatINR, formatDateIN } from '../../utils/formatCurrency';
import { Eye, CreditCard, Plus, Trash2, X, AlertCircle, FileText, Receipt } from 'lucide-react';

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  effectiveStatus: string;
  isOverdue: boolean;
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
  allocations: Array<{
    allocatedAmount: string | number;
    payment: {
      id: string;
      receiptNumber: string;
      status: string;
    };
  }>;
}

interface MemberOption {
  id: string;
  memberCode: string;
  fullName: string;
  phone: string;
}

interface PlanOption {
  id: string;
  name: string;
  price: number;
  status: string;
}

export const InvoicesReceiptsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedMemberId = searchParams.get('memberId') || '';

  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptData | null>(null);

  // Create Invoice Modal
  const [isCreateOpen, setIsCreateOpen] = useState(Boolean(preselectedMemberId));
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [formMemberId, setFormMemberId] = useState(preselectedMemberId);
  const [formIssueDate, setFormIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [formDueDate, setFormDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [formTaxRate, setFormTaxRate] = useState('0');
  const [formNotes, setFormNotes] = useState('');
  const [formItems, setFormItems] = useState([
    { planId: '', description: '', quantity: 1, unitPrice: 0, discountAmount: 0 },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchInvoices = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortBy,
        sortOrder,
      });
      if (search.trim()) params.append('search', search.trim());
      if (statusFilter !== 'all') params.append('status', statusFilter);

      const res = await fetch(`/api/v1/invoices?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setRows(json.data || []);
        if (json.pagination) {
          setTotal(json.pagination.total);
          setTotalPages(json.pagination.totalPages || 1);
        }
      }
    } catch (err) {
      console.error('Failed loading invoices:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [page, limit, search, statusFilter, sortBy, sortOrder]);

  useEffect(() => {
    const loadDropdowns = async () => {
      try {
        const [mRes, pRes] = await Promise.all([
          fetch('/api/v1/members?limit=100'),
          fetch('/api/v1/memberships/plans'),
        ]);
        const mJson = await mRes.json();
        const pJson = await pRes.json();
        if (mRes.ok && mJson.success) setMembers(mJson.data || []);
        if (pRes.ok && pJson.success) {
          setPlans((pJson.data || []).filter((p: PlanOption) => p.status !== 'inactive'));
        }
      } catch {
        // ignore
      }
    };
    loadDropdowns();
  }, []);

  const openReceipt = async (paymentId: string) => {
    const res = await fetch(`/api/v1/payments/${paymentId}/receipt`);
    const json = await res.json();
    if (res.ok && json.success) {
      setSelectedReceipt(json.data);
    }
  };

  const handlePlanSelect = (idx: number, planId: string) => {
    const plan = plans.find((p) => p.id === planId);
    setFormItems((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              planId,
              description: plan ? plan.name : item.description,
              unitPrice: plan ? Number(plan.price) : item.unitPrice,
            }
          : item
      )
    );
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formMemberId) {
      setFormError('Please select a member.');
      return;
    }
    if (formItems.some((i) => !i.description.trim() || i.unitPrice < 0 || i.quantity < 1)) {
      setFormError('All invoice line items must have a valid description, quantity, and price.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/v1/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: formMemberId,
          issueDate: formIssueDate,
          dueDate: formDueDate,
          taxRate: Number(formTaxRate) || 0,
          notes: formNotes.trim() || undefined,
          items: formItems.map((i) => ({
            planId: i.planId || null,
            description: i.description.trim(),
            quantity: Number(i.quantity),
            unitPrice: Number(i.unitPrice),
            discountAmount: Number(i.discountAmount) || 0,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Failed to create invoice');
      }
      setIsCreateOpen(false);
      setFormItems([{ planId: '', description: '', quantity: 1, unitPrice: 0, discountAmount: 0 }]);
      setFormNotes('');
      await fetchInvoices();
    } catch (err: any) {
      setFormError(err.message || 'Failed to create invoice');
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns: ColumnDef<InvoiceRow>[] = [
    {
      key: 'invoiceNumber',
      label: 'Invoice #',
      sortable: true,
      render: (r) => (
        <button
          onClick={() => navigate(`/payments/invoices/${r.id}`)}
          className="font-mono font-bold text-[#346CB0] hover:underline cursor-pointer"
        >
          {r.invoiceNumber}
        </button>
      ),
    },
    {
      key: 'member',
      label: 'Member',
      render: (r) => (
        <div>
          <span className="font-bold text-[#303943] block">{r.member.fullName}</span>
          <span className="font-mono text-[10px] text-[#84909D]">{r.member.memberCode}</span>
        </div>
      ),
    },
    {
      key: 'membership',
      label: 'Plan / Description',
      render: (r) => (
        <span className="text-slate-700 font-medium">
          {r.membership?.planNameSnapshot || 'Custom Charge'}
        </span>
      ),
    },
    {
      key: 'issueDate',
      label: 'Issue Date',
      sortable: true,
      render: (r) => <span>{formatDateIN(r.issueDate)}</span>,
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      sortable: true,
      render: (r) => (
        <span className={r.isOverdue ? 'font-bold text-rose-600' : ''}>
          {formatDateIN(r.dueDate)}
        </span>
      ),
    },
    {
      key: 'totalAmount',
      label: 'Final Amount',
      sortable: true,
      render: (r) => <span className="font-bold text-[#303943]">{formatINR(r.totalAmount)}</span>,
    },
    {
      key: 'paidAmount',
      label: 'Paid',
      render: (r) => <span className="font-semibold text-emerald-700">{formatINR(r.paidAmount)}</span>,
    },
    {
      key: 'outstandingAmount',
      label: 'Balance',
      render: (r) => (
        <span className={r.outstandingAmount > 0 ? 'font-bold text-amber-700' : 'text-slate-500'}>
          {formatINR(r.outstandingAmount)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.effectiveStatus} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center space-x-1.5">
          <button
            onClick={() => navigate(`/payments/invoices/${r.id}`)}
            title="View / Print / PDF Invoice"
            className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#303943] text-[11px] font-bold cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Invoice</span>
          </button>
          {r.allocations[0]?.payment?.id && (
            <button
              onClick={() => openReceipt(r.allocations[0].payment.id)}
              title="Latest Receipt"
              className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#346CB0] cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
            </button>
          )}
          {r.outstandingAmount > 0 && r.effectiveStatus !== 'CANCELLED' && (
            <button
              onClick={() =>
                navigate(`/payments/collect?memberId=${r.member.id}&invoiceId=${r.id}`)
              }
              title="Collect Payment"
              className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const previewSubtotal = formItems.reduce(
    (s, i) => s + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0),
    0
  );
  const previewDiscount = formItems.reduce((s, i) => s + (Number(i.discountAmount) || 0), 0);
  const previewTaxable = Math.max(0, previewSubtotal - previewDiscount);
  const previewTax = (previewTaxable * (Number(formTaxRate) || 0)) / 100;
  const previewTotal = previewTaxable + previewTax;

  return (
    <div className="space-y-5">
      <Breadcrumbs
        items={[
          { label: 'Payment & Billing', to: '/payments' },
          { label: 'Invoices & Receipts' },
        ]}
      />

      <div className="glass-panel rounded-2xl p-3 flex flex-wrap items-center gap-2">
        {[
          { key: 'all', label: 'All Invoices' },
          { key: 'PAID', label: 'Paid' },
          { key: 'PARTIALLY_PAID', label: 'Partially Paid' },
          { key: 'ISSUED', label: 'Issued' },
          { key: 'OVERDUE', label: 'Overdue' },
          { key: 'CANCELLED', label: 'Cancelled' },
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
        title="Invoices & Receipts"
        subtitle="Manage historical invoices, plan price snapshots, and payment receipts"
        totalCountText={`${total} Invoices`}
        primaryAction={{
          label: 'Create Invoice',
          onClick: () => {
            setFormError(null);
            setIsCreateOpen(true);
          },
        }}
        columns={columns}
        data={rows}
        isLoading={isLoading}
        emptyMessage="No invoices found"
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search invoice #, member name, member code..."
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

      {/* Create Invoice Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full p-6 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <FileText className="w-5 h-5 text-[#346CB0]" />
                <h3 className="text-sm font-bold text-[#303943]">Create New Invoice</h3>
              </div>
              <button
                onClick={() => setIsCreateOpen(false)}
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

            <form onSubmit={handleCreateInvoice} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                    Member *
                  </label>
                  <select
                    value={formMemberId}
                    onChange={(e) => setFormMemberId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium"
                    required
                  >
                    <option value="">-- Select Member --</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName} ({m.memberCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                    Issue Date *
                  </label>
                  <input
                    type="date"
                    value={formIssueDate}
                    onChange={(e) => setFormIssueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                    Due Date *
                  </label>
                  <input
                    type="date"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase text-[#1E293B]">
                    Invoice Line Items
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormItems((prev) => [
                        ...prev,
                        { planId: '', description: '', quantity: 1, unitPrice: 0, discountAmount: 0 },
                      ])
                    }
                    className="inline-flex items-center space-x-1 text-xs font-bold text-[#346CB0] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                {formItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select
                        value={item.planId}
                        onChange={(e) => handlePlanSelect(idx, e.target.value)}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                      >
                        <option value="">-- Optional: Pick Membership Plan --</option>
                        {plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({formatINR(p.price)})
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Item description *"
                        value={item.description}
                        onChange={(e) =>
                          setFormItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, description: e.target.value } : it
                            )
                          )
                        }
                        className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-4 gap-2 items-end">
                      <div>
                        <label className="block text-[10px] font-bold text-[#84909D] mb-0.5">
                          Qty
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) =>
                            setFormItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, quantity: Number(e.target.value) } : it
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[#84909D] mb-0.5">
                          Unit Price (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={item.unitPrice}
                          onChange={(e) =>
                            setFormItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, unitPrice: Number(e.target.value) } : it
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-[#84909D] mb-0.5">
                          Discount (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={item.discountAmount}
                          onChange={(e) =>
                            setFormItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, discountAmount: Number(e.target.value) } : it
                              )
                            )
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                      <div className="flex justify-end">
                        {formItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setFormItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                    Tax / GST (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={formTaxRate}
                    onChange={(e) => setFormTaxRate(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#1E293B] mb-1">
                    Notes
                  </label>
                  <input
                    type="text"
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Optional invoice notes"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <div className="space-x-4 text-[#84909D]">
                  <span>Subtotal: {formatINR(previewSubtotal)}</span>
                  <span>Discount: -{formatINR(previewDiscount)}</span>
                  <span>Tax: {formatINR(previewTax, true)}</span>
                </div>
                <span className="text-base font-extrabold text-[#303943]">
                  Total: {formatINR(previewTotal, true)}
                </span>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-[#84909D] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Creating...' : 'Issue Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ReceiptModal receipt={selectedReceipt} onClose={() => setSelectedReceipt(null)} />
    </div>
  );
};
