import { useEffect, useState } from 'react';
import { Search, Eye, RotateCcw } from 'lucide-react';
import { apiRequest, formatCurrency, formatDateTime } from '../utils/api.js';
import InvoiceModal from '../components/InvoiceModal.jsx';

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  async function loadInvoices() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'All') params.set('status', statusFilter);
      const data = await apiRequest(`/invoices?${params.toString()}`);
      setInvoices(data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInvoices();
  }, [statusFilter]);

  async function handleReturnOrCancel(inv, status) {
    const actionLabel = status === 'RETURNED' ? 'mark as Returned' : 'Cancel';
    if (
      !window.confirm(
        `${actionLabel} invoice ${inv.invoiceNumber}? Stock quantities will be restored to inventory.`
      )
    ) {
      return;
    }
    try {
      await apiRequest(`/invoices/${inv._id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({
          status,
          reason: `${status} via Invoices panel`,
        }),
      });
      await loadInvoices();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-white p-3.5 shadow-xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadInvoices()}
            placeholder="Search Invoice #, Customer name or phone..."
            className="w-full rounded-lg border border-stone-200 py-2 pl-9 pr-3 text-xs focus:border-teal-500 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-700"
        >
          <option value="All">All Status</option>
          <option value="PAID">PAID</option>
          <option value="RETURNED">RETURNED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>

        <button
          onClick={loadInvoices}
          className="rounded-lg bg-stone-100 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-200"
        >
          Search
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-stone-600">
                <th className="px-4 py-3 font-semibold">Invoice #</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Items</th>
                <th className="px-4 py-3 font-semibold">Payment</th>
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-stone-400">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-stone-400">
                    No invoices found.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-mono font-semibold text-teal-700">
                      {inv.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 text-stone-500">{formatDateTime(inv.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-stone-900">{inv.customerName}</div>
                      {inv.customerPhone && (
                        <div className="text-[11px] text-stone-400">{inv.customerPhone}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-600">{inv.items.length} item(s)</td>
                    <td className="px-4 py-3 font-medium text-stone-700">{inv.paymentMode}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-stone-900">
                      {formatCurrency(inv.grandTotal)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          inv.status === 'PAID'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedInvoice(inv)}
                          title="View / Print Invoice"
                          className="flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 font-semibold text-teal-600 hover:bg-teal-50"
                        >
                          <Eye className="h-3.5 w-3.5" /> View
                        </button>
                        {inv.status === 'PAID' && (
                          <button
                            onClick={() => handleReturnOrCancel(inv, 'RETURNED')}
                            title="Return & Restore Stock"
                            className="flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Return
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <InvoiceModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
    </div>
  );
}
