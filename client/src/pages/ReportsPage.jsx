import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { apiRequest, formatCurrency } from '../utils/api.js';

export default function ReportsPage() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const today = now.toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(today);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadReport() {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(
        `/reports/gst?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`
      );
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReport();
  }, []);

  function exportGstCsv() {
    if (!data) return;
    const rows = [
      ['HSN Code', 'GST %', 'Qty Sold', 'Taxable Value', 'CGST', 'SGST', 'Total Sales'],
      ...data.hsnSummary.map((h) => [
        h.hsnCode,
        `${h.gstRate}%`,
        h.qty,
        h.taxableAmount,
        h.cgstAmount,
        h.sgstAmount,
        h.totalAmount,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gst-hsn-report-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Date Range Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-stone-600">From:</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-lg border border-stone-200 px-2.5 py-1.5 font-semibold"
          />
          <span className="font-semibold text-stone-600">To:</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-lg border border-stone-200 px-2.5 py-1.5 font-semibold"
          />
          <button
            onClick={loadReport}
            className="rounded-lg bg-teal-700 px-4 py-1.5 font-bold text-white hover:bg-teal-800"
          >
            Generate Report
          </button>
        </div>

        <button
          onClick={exportGstCsv}
          disabled={!data || data.hsnSummary.length === 0}
          className="flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" /> Export HSN CSV (for CA)
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {loading || !data ? (
        <div className="py-12 text-center text-sm text-stone-500">Generating GST & Profit summary...</div>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <div className="rounded-xl border border-stone-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase text-stone-500">Total Sales ({data.totals.totalBills} bills)</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-stone-900">
                {formatCurrency(data.totals.totalGrand)}
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase text-stone-500">Taxable Value</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-stone-900">
                {formatCurrency(data.totals.totalTaxable)}
              </p>
            </div>
            <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4">
              <p className="text-[11px] font-semibold uppercase text-teal-800">CGST + SGST</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-teal-900">
                {formatCurrency(data.totals.totalGst)}
              </p>
              <p className="text-[11px] text-teal-700">
                CGST {formatCurrency(data.totals.totalCgst)} • SGST {formatCurrency(data.totals.totalSgst)}
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase text-stone-500">Garments Cost</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-stone-700">
                {formatCurrency(data.totals.totalCost)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="text-[11px] font-semibold uppercase text-emerald-800">Est. Gross Profit</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-emerald-900">
                {formatCurrency(data.totals.estimatedGrossProfit)}
              </p>
            </div>
          </div>

          {/* GST Slab & HSN Breakdown */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs">
              <div className="flex items-center gap-2 border-b border-stone-200 bg-stone-50 px-4 py-3 text-xs font-bold text-stone-800">
                <FileSpreadsheet className="h-4 w-4 text-teal-600" /> GST Slab-wise Summary
              </div>
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-100 text-stone-500">
                    <th className="px-4 py-2.5 font-semibold">GST Rate</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Taxable</th>
                    <th className="px-4 py-2.5 text-right font-semibold">CGST</th>
                    <th className="px-4 py-2.5 text-right font-semibold">SGST</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {data.slabBreakdown.map((s) => (
                    <tr key={s.gstRate}>
                      <td className="px-4 py-2.5 font-bold">{s.gstRate}%</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {formatCurrency(s.taxableAmount)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {formatCurrency(s.cgstAmount)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {formatCurrency(s.sgstAmount)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold tabular-nums">
                        {formatCurrency(s.totalAmount)}
                      </td>
                    </tr>
                  ))}
                  {data.slabBreakdown.length === 0 && (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-stone-400">
                        No sales in this date range.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs">
              <div className="border-b border-stone-200 bg-stone-50 px-4 py-3 text-xs font-bold text-stone-800">
                HSN-wise Tax Register (GSTR-1 Helper)
              </div>
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-100 text-stone-500">
                    <th className="px-4 py-2.5 font-semibold">HSN</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Qty</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Taxable</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Total GST</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {data.hsnSummary.map((h) => (
                    <tr key={`${h.hsnCode}-${h.gstRate}`}>
                      <td className="px-4 py-2.5 font-mono font-semibold">
                        {h.hsnCode} <span className="text-stone-400">({h.gstRate}%)</span>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{h.qty}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {formatCurrency(h.taxableAmount)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {formatCurrency(h.cgstAmount + h.sgstAmount)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold tabular-nums">
                        {formatCurrency(h.totalAmount)}
                      </td>
                    </tr>
                  ))}
                  {data.hsnSummary.length === 0 && (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-stone-400">
                        No HSN data in this date range.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top Selling Garments & Profit */}
          <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs">
            <div className="border-b border-stone-200 bg-stone-50 px-4 py-3 text-xs font-bold text-stone-800">
              Item-wise Sales & Profit Margin
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-100 text-stone-500">
                    <th className="px-4 py-2.5 font-semibold">Garment & SKU</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Units Sold</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Sales Revenue</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Purchase Cost</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Gross Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {data.topSellingItems.map((item) => (
                    <tr key={item.sku} className="hover:bg-stone-50">
                      <td className="px-4 py-2.5">
                        <span className="font-semibold text-stone-900">{item.name}</span>{' '}
                        <span className="text-stone-500">({item.size}/{item.color})</span>
                        <div className="font-mono text-[11px] text-stone-400">{item.sku}</div>
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                        {item.qtySold}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        {formatCurrency(item.revenue)}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-stone-600">
                        {formatCurrency(item.cost)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold tabular-nums text-emerald-700">
                        {formatCurrency(item.profit)}
                      </td>
                    </tr>
                  ))}
                  {data.topSellingItems.length === 0 && (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-stone-400">
                        No items sold in this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
