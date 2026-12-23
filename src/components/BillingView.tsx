import { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import type { BillingInvoice, InvoiceStatus } from '../types';
import { formatCurrency, formatShortDate } from '../lib/validation';

interface BillingViewProps {
  invoices: BillingInvoice[];
  onRecordPayment: (invoiceId: string, amount: number) => void;
  onDisputeInvoice: (invoiceId: string, details: string) => void;
}

export function BillingView({
  invoices,
  onRecordPayment,
  onDisputeInvoice,
}: BillingViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [selectedInvoice, setSelectedInvoice] = useState<BillingInvoice | null>(null);
  const [disputeTarget, setDisputeTarget] = useState<BillingInvoice | null>(null);
  const [disputeText, setDisputeText] = useState('');
  const [payTarget, setPayTarget] = useState<BillingInvoice | null>(null);

  const summary = useMemo(() => {
    const totalBilled = invoices.reduce((s, i) => s + i.amount, 0);
    const totalPaid = invoices.reduce((s, i) => s + i.patientPaid + i.insuranceCovered, 0);
    const totalDue = invoices.reduce((s, i) => s + i.balanceDue, 0);
    const disputes = invoices.filter((i) => i.status === 'Dispute Review').length;
    return { totalBilled, totalPaid, totalDue, disputes };
  }, [invoices]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.patientName.toLowerCase().includes(q) ||
        inv.description.toLowerCase().includes(q)
      );
    });
  }, [invoices, query, statusFilter]);

  function handleConfirmDispute(e: React.FormEvent) {
    e.preventDefault();
    if (!disputeTarget || !disputeText.trim()) return;
    onDisputeInvoice(disputeTarget.id, disputeText.trim());
    setDisputeTarget(null);
    setDisputeText('');
  }

  function handleConfirmPayment() {
    if (!payTarget) return;
    onRecordPayment(payTarget.id, payTarget.balanceDue);
    setPayTarget(null);
    if (selectedInvoice?.id === payTarget.id) {
      setSelectedInvoice(null);
    }
  }

  return (
    <div className="p-5 sm:p-7 max-w-[1280px] mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-[#0F1F2E]">Billing &amp; Invoices</h2>
        <p className="text-sm text-[#435666] mt-0.5">
          Review itemized charges, insurance adjustments, and outstanding balances. Payment disputes are escalated to human billing staff.
        </p>
      </div>

      {/* Flat Hairline KPI Strip */}
      <dl className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#DDE4E8] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#DDE4E8]">
        <div className="p-4 sm:p-5">
          <dt className="text-xs text-[#647786]">Total Billed</dt>
          <dd className="mt-1 text-xl font-semibold font-mono text-[#0F1F2E] tabular-nums">
            {formatCurrency(summary.totalBilled)}
          </dd>
        </div>
        <div className="p-4 sm:p-5">
          <dt className="text-xs text-[#647786]">Covered &amp; Paid</dt>
          <dd className="mt-1 text-xl font-semibold font-mono text-[#15803D] tabular-nums">
            {formatCurrency(summary.totalPaid)}
          </dd>
        </div>
        <div className="p-4 sm:p-5">
          <dt className="text-xs text-[#647786]">Outstanding Balance</dt>
          <dd className="mt-1 text-xl font-semibold font-mono text-[#B45309] tabular-nums">
            {formatCurrency(summary.totalDue)}
          </dd>
        </div>
        <div className="p-4 sm:p-5">
          <dt className="text-xs text-[#647786]">In Dispute Review</dt>
          <dd className="mt-1 text-xl font-semibold font-mono text-[#0F1F2E] tabular-nums">
            {summary.disputes}
          </dd>
        </div>
      </dl>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#DDE4E8]">
        <div className="relative w-full sm:w-80">
          <Search
            className="h-4 w-4 text-[#647786] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search invoice #, patient, or visit..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DDE4E8] rounded-md focus:border-[#0E6F78] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF3F5] rounded-md w-fit">
          {(['all', 'Balance Due', 'Overdue', 'Paid', 'Dispute Review'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab
                  ? 'bg-white text-[#0F1F2E] shadow-xs'
                  : 'text-[#435666] hover:text-[#0F1F2E]'
              }`}
            >
              {tab === 'all' ? 'All Invoices' : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white border border-[#DDE4E8] rounded-lg overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-[#647786]">
            No invoices match this filter.
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-[#DDE4E8] text-xs font-medium text-[#647786] bg-[#FAFBFB]">
                <th className="py-2.5 px-4">Invoice</th>
                <th className="py-2.5 px-4">Patient &amp; Service</th>
                <th className="py-2.5 px-4">Due Date</th>
                <th className="py-2.5 px-4 text-right">Total</th>
                <th className="py-2.5 px-4 text-right">Balance Due</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE4E8] text-sm">
              {filtered.map((inv) => (
                <tr key={inv.id} className="hover:bg-[#F8FAFB] transition-colors">
                  <td className="py-3 px-4 font-mono text-xs text-[#435666] whitespace-nowrap">
                    {inv.invoiceNumber}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => setSelectedInvoice(inv)}
                      className="font-medium text-[#0F1F2E] hover:text-[#0E6F78] cursor-pointer text-left"
                    >
                      {inv.patientName}
                    </button>
                    <div className="text-xs text-[#647786]">{inv.description}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#435666] tabular-nums whitespace-nowrap">
                    {formatShortDate(inv.dueDate)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-[#435666] tabular-nums whitespace-nowrap">
                    {formatCurrency(inv.amount)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs font-medium text-[#0F1F2E] tabular-nums whitespace-nowrap">
                    {formatCurrency(inv.balanceDue)}
                  </td>
                  <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                    <span
                      className={
                        inv.status === 'Paid'
                          ? 'text-[#15803D]'
                          : inv.status === 'Overdue'
                            ? 'text-[#B91C1C]'
                            : 'text-[#B45309]'
                      }
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right text-xs whitespace-nowrap space-x-3">
                    <button
                      type="button"
                      onClick={() => setSelectedInvoice(inv)}
                      className="font-medium text-[#0E6F78] hover:underline cursor-pointer"
                    >
                      Explain
                    </button>
                    {inv.balanceDue > 0 && inv.status !== 'Dispute Review' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setPayTarget(inv)}
                          className="font-medium text-[#435666] hover:text-[#0F1F2E] cursor-pointer"
                        >
                          Record Payment
                        </button>
                        <button
                          type="button"
                          onClick={() => setDisputeTarget(inv)}
                          className="font-medium text-[#B91C1C] hover:underline cursor-pointer"
                        >
                          Dispute
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Invoice Explanation Drawer */}
      {selectedInvoice && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1F2E]/30 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Invoice explanation"
        >
          <div className="w-full max-w-md bg-white h-full border-l border-[#DDE4E8] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#DDE4E8]">
              <div>
                <div className="font-mono text-xs text-[#647786]">
                  {selectedInvoice.invoiceNumber}
                </div>
                <h3 className="text-base font-semibold text-[#0F1F2E]">
                  {selectedInvoice.patientName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                aria-label="Close invoice drawer"
                className="p-2 text-[#435666] hover:text-[#0F1F2E] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm">
              <div>
                <div className="text-xs text-[#647786] mb-1">Service Summary</div>
                <p className="text-[#0F1F2E] font-medium">{selectedInvoice.description}</p>
                <p className="text-xs text-[#647786] mt-0.5 tabular-nums">
                  Service Date: {formatShortDate(selectedInvoice.serviceDate)} · Due:{' '}
                  {formatShortDate(selectedInvoice.dueDate)}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-[#0F1F2E] mb-2">Itemized Charges</h4>
                <dl className="divide-y divide-[#DDE4E8] border-y border-[#DDE4E8] text-xs">
                  {selectedInvoice.lineItems.map((item) => (
                    <div key={item.code} className="flex justify-between py-2.5 gap-3">
                      <dt className="text-[#435666]">
                        <span className="font-mono text-[#647786] mr-2">{item.code}</span>
                        {item.description}
                      </dt>
                      <dd className="font-mono text-[#0F1F2E] tabular-nums shrink-0">
                        {formatCurrency(item.amount)}
                      </dd>
                    </div>
                  ))}
                  <div className="flex justify-between py-2.5 font-medium">
                    <dt className="text-[#0F1F2E]">Total Billed</dt>
                    <dd className="font-mono tabular-nums text-[#0F1F2E]">
                      {formatCurrency(selectedInvoice.amount)}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#435666]">Insurance Adjustment / Covered</dt>
                    <dd className="font-mono tabular-nums text-[#15803D]">
                      −{formatCurrency(selectedInvoice.insuranceCovered)}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-[#435666]">Patient Payments</dt>
                    <dd className="font-mono tabular-nums text-[#15803D]">
                      −{formatCurrency(selectedInvoice.patientPaid)}
                    </dd>
                  </div>
                  <div className="flex justify-between py-3 text-sm font-semibold">
                    <dt className="text-[#0F1F2E]">Remaining Balance</dt>
                    <dd className="font-mono tabular-nums text-[#0F1F2E]">
                      {formatCurrency(selectedInvoice.balanceDue)}
                    </dd>
                  </div>
                </dl>
              </div>

              {selectedInvoice.notes && (
                <div className="text-xs text-[#435666] bg-[#F8FAFB] border border-[#DDE4E8] rounded-md p-3.5 leading-relaxed">
                  <span className="font-medium text-[#0F1F2E]">Billing Note: </span>
                  {selectedInvoice.notes}
                </div>
              )}

              <p className="text-xs text-[#647786] leading-relaxed">
                Accepted payment procedures: front desk check/card terminal, mailed check referencing the invoice number, or an approved payment plan coordinated with Billing Staff. Never share full card numbers or bank PINs in chat.
              </p>
            </div>
            {selectedInvoice.balanceDue > 0 && selectedInvoice.status !== 'Dispute Review' && (
              <div className="px-6 py-4 border-t border-[#DDE4E8] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const inv = selectedInvoice;
                    setSelectedInvoice(null);
                    setDisputeTarget(inv);
                  }}
                  className="px-4 py-2 text-xs font-medium text-[#B91C1C] border border-[#FECACA] bg-white rounded-md hover:bg-[#FEF2F2] cursor-pointer"
                >
                  Open Dispute
                </button>
                <button
                  type="button"
                  onClick={() => setPayTarget(selectedInvoice)}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] cursor-pointer"
                >
                  Record Payment
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Record Authorized Payment Modal */}
      {payTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1F2E]/35 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm payment recording"
        >
          <div className="w-full max-w-md bg-white border border-[#DDE4E8] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#DDE4E8]">
              <h3 className="text-base font-semibold text-[#0F1F2E]">
                Confirm Authorized Payment Entry
              </h3>
              <p className="text-xs text-[#647786] mt-0.5 font-mono">
                {payTarget.invoiceNumber} · {payTarget.patientName}
              </p>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <p className="text-[#435666]">
                Record full receipt of{' '}
                <strong className="font-mono text-[#0F1F2E] tabular-nums">
                  {formatCurrency(payTarget.balanceDue)}
                </strong>{' '}
                against this invoice? This marks the local invoice status as Paid. No external card charge is performed here.
              </p>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#DDE4E8]">
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-[#435666] border border-[#DDE4E8] rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPayment}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0E6F78] rounded-md hover:bg-[#0A5960] cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Confirm Receipt
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dispute Escalation Modal */}
      {disputeTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1F2E]/35 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Escalate billing dispute"
        >
          <div className="w-full max-w-md bg-white border border-[#DDE4E8] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#DDE4E8]">
              <h3 className="text-base font-semibold text-[#0F1F2E]">
                Escalate Billing Dispute to Staff
              </h3>
              <p className="text-xs text-[#647786] mt-0.5 font-mono">
                {disputeTarget.invoiceNumber} · {formatCurrency(disputeTarget.balanceDue)} due
              </p>
            </div>
            <form onSubmit={handleConfirmDispute} className="p-6 space-y-4">
              <p className="text-xs text-[#435666]">
                Disputes, refund requests, and coding questions are reviewed by human billing specialists. The balance will not be altered automatically.
              </p>
              <div>
                <label className="block text-xs font-medium text-[#435666] mb-1">
                  Reason for Dispute *
                </label>
                <textarea
                  rows={3}
                  required
                  value={disputeText}
                  onChange={(e) => setDisputeText(e.target.value)}
                  placeholder="Describe the discrepancy or question for billing staff..."
                  className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md focus:border-[#0E6F78] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#DDE4E8]">
                <button
                  type="button"
                  onClick={() => setDisputeTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-[#435666] border border-[#DDE4E8] rounded-md cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#B91C1C] rounded-md hover:bg-[#991B1B] cursor-pointer"
                >
                  Submit Dispute
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
