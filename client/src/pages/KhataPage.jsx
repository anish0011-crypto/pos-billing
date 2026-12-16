import { useEffect, useState } from 'react';
import {
  Search,
  IndianRupee,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  X,
} from 'lucide-react';
import { apiRequest, formatCurrency, formatDateTime } from '../utils/api.js';

export default function KhataPage() {
  const [tab, setTab] = useState('customers'); // 'customers' | 'suppliers'
  const [search, setSearch] = useState('');
  const [data, setData] = useState({
    totalReceivable: 0,
    totalPayable: 0,
    customers: [],
    suppliers: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Voucher Modal (Receive from Customer / Pay Supplier)
  const [voucherTarget, setVoucherTarget] = useState(null); // { type: 'Customer'|'Supplier', party }
  const [voucherAmount, setVoucherAmount] = useState('');
  const [voucherMode, setVoucherMode] = useState('Cash');
  const [voucherNotes, setVoucherNotes] = useState('');
  const [savingVoucher, setSavingVoucher] = useState(false);

  // Passbook Statement Modal
  const [statementData, setStatementData] = useState(null);

  async function loadKhata() {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(
        `/khata/summary?search=${encodeURIComponent(search.trim())}`
      );
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadKhata();
  }, []);

  async function openPassbook(type, id) {
    try {
      const res = await apiRequest(`/khata/party/${type}/${id}`);
      setStatementData(res);
    } catch (err) {
      setError(err.message);
    }
  }

  function openVoucherModal(type, party) {
    const defaultAmt =
      type === 'Customer' ? Math.max(0, party.creditBalance || 0) : Math.max(0, party.payableBalance || 0);
    setVoucherTarget({ type, party });
    setVoucherAmount(defaultAmt > 0 ? String(defaultAmt) : '');
    setVoucherMode(type === 'Customer' ? 'Cash' : 'Bank');
    setVoucherNotes('');
  }

  async function handleSaveVoucher(e) {
    e.preventDefault();
    if (!voucherTarget) return;
    setSavingVoucher(true);
    setError('');
    try {
      if (voucherTarget.type === 'Customer') {
        await apiRequest('/khata/receipt', {
          method: 'POST',
          body: JSON.stringify({
            customerId: voucherTarget.party._id,
            amount: Number(voucherAmount),
            paymentMode: voucherMode,
            notes: voucherNotes,
          }),
        });
      } else {
        await apiRequest('/khata/payment', {
          method: 'POST',
          body: JSON.stringify({
            supplierId: voucherTarget.party._id,
            amount: Number(voucherAmount),
            paymentMode: voucherMode,
            notes: voucherNotes,
          }),
        });
      }
      setVoucherTarget(null);
      await loadKhata();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingVoucher(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
              Customer Udhaar (To Receive)
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-amber-950">
              {formatCurrency(data.totalReceivable)}
            </p>
            <p className="mt-0.5 text-xs text-amber-700">
              Total pending across {data.customers.filter((c) => c.creditBalance > 0).length} customers
            </p>
          </div>
          <div className="rounded-xl bg-amber-100 p-3 text-amber-700">
            <ArrowDownLeft className="h-6 w-6" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50/70 p-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-800">
              Supplier Payable (To Pay)
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-rose-950">
              {formatCurrency(data.totalPayable)}
            </p>
            <p className="mt-0.5 text-xs text-rose-700">
              Pending across {data.suppliers.filter((s) => s.payableBalance > 0).length} suppliers
            </p>
          </div>
          <div className="rounded-xl bg-rose-100 p-3 text-rose-700">
            <ArrowUpRight className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3.5 shadow-xs">
        <div className="flex rounded-xl border border-stone-200 bg-stone-50 p-1 text-xs font-semibold">
          <button
            onClick={() => setTab('customers')}
            className={`rounded-lg px-4 py-1.5 transition ${
              tab === 'customers' ? 'bg-teal-700 text-white' : 'text-stone-600 hover:bg-stone-200'
            }`}
          >
            Customer Khata ({data.customers.length})
          </button>
          <button
            onClick={() => setTab('suppliers')}
            className={`rounded-lg px-4 py-1.5 transition ${
              tab === 'suppliers' ? 'bg-teal-700 text-white' : 'text-stone-600 hover:bg-stone-200'
            }`}
          >
            Supplier Khata ({data.suppliers.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadKhata()}
              placeholder="Search name or phone..."
              className="rounded-lg border border-stone-200 py-1.5 pl-8 pr-3 text-xs focus:border-teal-500 focus:outline-none"
            />
          </div>
          <button
            onClick={loadKhata}
            className="rounded-lg bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-200"
          >
            Search
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Party Table */}
      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-stone-600">
                <th className="px-4 py-3 font-semibold">Party Name</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                {tab === 'customers' ? (
                  <>
                    <th className="px-4 py-3 text-right font-semibold">Total Bills</th>
                    <th className="px-4 py-3 text-right font-semibold">Total Business</th>
                    <th className="px-4 py-3 text-right font-semibold">Pending Udhaar</th>
                  </>
                ) : (
                  <>
                    <th className="px-4 py-3 font-semibold">GSTIN</th>
                    <th className="px-4 py-3 text-right font-semibold">Pending Payable</th>
                  </>
                )}
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-10 text-center text-stone-400">
                    Loading Khata ledgers...
                  </td>
                </tr>
              ) : tab === 'customers' ? (
                data.customers.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-stone-400">
                      No customers found. Add a customer phone during billing to start their Khata.
                    </td>
                  </tr>
                ) : (
                  data.customers.map((c) => (
                    <tr key={c._id} className="hover:bg-stone-50">
                      <td className="px-4 py-3 font-semibold text-stone-900">{c.name}</td>
                      <td className="px-4 py-3 font-mono text-stone-600">{c.phone}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{c.totalOrders || 0}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatCurrency(c.totalSpent)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold tabular-nums ${
                            (c.creditBalance || 0) > 0
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {formatCurrency(c.creditBalance || 0)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => openPassbook('Customer', c._id)}
                            className="flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 font-semibold text-stone-700 hover:bg-stone-100"
                          >
                            <BookOpen className="h-3.5 w-3.5" /> Passbook
                          </button>
                          <button
                            onClick={() => openVoucherModal('Customer', c)}
                            className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700"
                          >
                            <IndianRupee className="h-3.5 w-3.5" /> Receive
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )
              ) : data.suppliers.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-10 text-center text-stone-400">
                    No suppliers found.
                  </td>
                </tr>
              ) : (
                data.suppliers.map((s) => (
                  <tr key={s._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-semibold text-stone-900">{s.name}</td>
                    <td className="px-4 py-3 font-mono text-stone-600">{s.phone}</td>
                    <td className="px-4 py-3 font-mono text-stone-500">{s.gstin || '-'}</td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-bold tabular-nums ${
                          (s.payableBalance || 0) > 0
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {formatCurrency(s.payableBalance || 0)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => openPassbook('Supplier', s._id)}
                          className="flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 font-semibold text-stone-700 hover:bg-stone-100"
                        >
                          <BookOpen className="h-3.5 w-3.5" /> Passbook
                        </button>
                        <button
                          onClick={() => openVoucherModal('Supplier', s)}
                          className="flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1 font-semibold text-white hover:bg-teal-800"
                        >
                          <IndianRupee className="h-3.5 w-3.5" /> Pay
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receipt / Payment Voucher Modal */}
      {voucherTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-stone-900">
              {voucherTarget.type === 'Customer'
                ? 'Receive Payment (Receipt Voucher)'
                : 'Pay Supplier (Payment Voucher)'}
            </h3>
            <p className="mt-1 text-xs text-stone-500">
              Party: <strong>{voucherTarget.party.name}</strong> ({voucherTarget.party.phone})
            </p>

            <form onSubmit={handleSaveVoucher} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-stone-700">Amount (₹) *</label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={voucherAmount}
                  onChange={(e) => setVoucherAmount(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-bold"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-stone-700">Payment Mode</label>
                <select
                  value={voucherMode}
                  onChange={(e) => setVoucherMode(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                >
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank">Bank Transfer / Cheque</option>
                  <option value="Card">Card</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-stone-700">Notes / Reference</label>
                <input
                  value={voucherNotes}
                  onChange={(e) => setVoucherNotes(e.target.value)}
                  placeholder="e.g. GPay ref or settled old bill"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setVoucherTarget(null)}
                  className="rounded-lg border border-stone-200 px-4 py-2 font-semibold text-stone-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingVoucher}
                  className="rounded-lg bg-teal-700 px-5 py-2 font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {savingVoucher ? 'Saving...' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Party Passbook Statement Modal */}
      {statementData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 bg-stone-50 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-stone-900">
                  {statementData.party.name} — Khata Passbook
                </h3>
                <p className="text-xs text-stone-500">
                  {statementData.partyType} • Phone: {statementData.party.phone} • Current Balance:{' '}
                  <strong>
                    {formatCurrency(
                      statementData.partyType === 'Customer'
                        ? statementData.party.creditBalance || 0
                        : statementData.party.payableBalance || 0
                    )}
                  </strong>
                </p>
              </div>
              <button
                onClick={() => setStatementData(null)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {statementData.entries.length === 0 ? (
                <p className="py-10 text-center text-xs text-stone-400">
                  No ledger transactions recorded yet for this party.
                </p>
              ) : (
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50 text-stone-600">
                      <th className="px-3 py-2 font-semibold">Date</th>
                      <th className="px-3 py-2 font-semibold">Voucher #</th>
                      <th className="px-3 py-2 font-semibold">Type</th>
                      <th className="px-3 py-2 text-right font-semibold">
                        {statementData.partyType === 'Customer' ? 'Bill (Dr)' : 'Paid (Dr)'}
                      </th>
                      <th className="px-3 py-2 text-right font-semibold">
                        {statementData.partyType === 'Customer' ? 'Paid (Cr)' : 'Bill (Cr)'}
                      </th>
                      <th className="px-3 py-2 text-right font-semibold">Balance</th>
                      <th className="px-3 py-2 font-semibold">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {statementData.entries.map((entry) => (
                      <tr key={entry._id} className="hover:bg-stone-50">
                        <td className="px-3 py-2 text-stone-500">
                          {formatDateTime(entry.voucherDate)}
                        </td>
                        <td className="px-3 py-2 font-mono font-semibold text-teal-700">
                          {entry.voucherNumber}
                        </td>
                        <td className="px-3 py-2">
                          <span className="rounded bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                            {entry.voucherType}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {entry.debit > 0 ? formatCurrency(entry.debit) : '-'}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-emerald-700">
                          {entry.credit > 0 ? formatCurrency(entry.credit) : '-'}
                        </td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums">
                          {formatCurrency(entry.balanceAfter)}
                        </td>
                        <td className="px-3 py-2 text-stone-500">{entry.notes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
