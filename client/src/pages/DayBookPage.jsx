import { useEffect, useState } from 'react';
import { Calendar, Download } from 'lucide-react';
import { apiRequest, formatCurrency, formatDateTime } from '../utils/api.js';

export default function DayBookPage() {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [typeFilter, setTypeFilter] = useState('All');
  const [data, setData] = useState({
    summary: {
      totalSales: 0,
      cashIn: 0,
      digitalIn: 0,
      cashOut: 0,
      totalCreditGiven: 0,
      netCashRegister: 0,
      voucherCount: 0,
    },
    entries: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDayBook() {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(
        `/reports/daybook?date=${encodeURIComponent(date)}&type=${encodeURIComponent(typeFilter)}`
      );
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDayBook();
  }, [date, typeFilter]);

  function exportCsv() {
    const rows = [
      ['Time', 'Voucher #', 'Type', 'Particulars', 'Mode', 'Inflow (INR)', 'Outflow (INR)', 'Bill Amt', 'Due Amt', 'Notes'],
      ...data.entries.map((e) => [
        formatDateTime(e.time),
        e.voucherNo,
        e.type,
        `"${String(e.particulars || '').replace(/"/g, '""')}"`,
        e.mode,
        e.inflow,
        e.outflow,
        e.billAmount,
        e.dueAmount,
        `"${String(e.notes || '').replace(/"/g, '""')}"`,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daybook-${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const { summary } = data;

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5">
            <Calendar className="h-4 w-4 text-teal-600" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-transparent text-xs font-semibold text-stone-800 focus:outline-none"
            />
          </div>

          <button
            onClick={() => setDate(today)}
            className="rounded-lg bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-200"
          >
            Today
          </button>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700"
          >
            <option value="All">All Vouchers</option>
            <option value="SALE">Sales Bills</option>
            <option value="RECEIPT">Customer Receipts</option>
            <option value="PURCHASE">Purchases</option>
            <option value="PAYMENT">Supplier Payments</option>
          </select>
        </div>

        <button
          onClick={exportCsv}
          disabled={data.entries.length === 0}
          className="flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      {/* Daily Register Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-stone-500">Total Sales</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-stone-900">
            {formatCurrency(summary.totalSales)}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-[11px] font-semibold uppercase text-emerald-800">Cash In</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-emerald-900">
            {formatCurrency(summary.cashIn)}
          </p>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4">
          <p className="text-[11px] font-semibold uppercase text-teal-800">UPI / Card In</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-teal-900">
            {formatCurrency(summary.digitalIn)}
          </p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
          <p className="text-[11px] font-semibold uppercase text-rose-800">Cash / Bank Out</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-rose-900">
            {formatCurrency(summary.cashOut)}
          </p>
        </div>
        <div className="col-span-2 rounded-xl border border-emerald-900 bg-[#0B241E] p-4 text-white lg:col-span-1">
          <p className="text-[11px] font-semibold uppercase text-emerald-300">Net Cash Drawer</p>
          <p className="font-display mt-1 text-lg font-bold tabular-nums text-amber-300">
            {formatCurrency(summary.netCashRegister)}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Day Book Table */}
      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-stone-600">
                <th className="px-4 py-3 font-semibold">Time</th>
                <th className="px-4 py-3 font-semibold">Voucher #</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Party / Particulars</th>
                <th className="px-4 py-3 font-semibold">Mode</th>
                <th className="px-4 py-3 text-right font-semibold">Inflow (₹)</th>
                <th className="px-4 py-3 text-right font-semibold">Outflow (₹)</th>
                <th className="px-4 py-3 text-right font-semibold">Udhaar / Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-stone-400">
                    Loading Day Book...
                  </td>
                </tr>
              ) : data.entries.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-stone-400">
                    No transactions recorded on {date}.
                  </td>
                </tr>
              ) : (
                data.entries.map((row) => (
                  <tr key={`${row.type}-${row.id}`} className="hover:bg-stone-50">
                    <td className="px-4 py-2.5 text-stone-500">
                      {new Date(row.time).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-teal-700">
                      {row.voucherNo}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          row.type === 'SALE' || row.type === 'RECEIPT'
                            ? 'bg-emerald-100 text-emerald-700'
                            : row.type === 'PURCHASE' || row.type === 'PAYMENT'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {row.type}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-medium text-stone-800">
                      {row.particulars}
                      {row.notes && (
                        <span className="ml-1.5 text-[11px] text-stone-400">• {row.notes}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-stone-600">{row.mode}</td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums text-emerald-700">
                      {row.inflow > 0 ? formatCurrency(row.inflow) : '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums text-rose-600">
                      {row.outflow > 0 ? formatCurrency(row.outflow) : '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-amber-700">
                      {row.dueAmount > 0 ? formatCurrency(row.dueAmount) : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
