import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  TrendingUp,
  Package,
  AlertTriangle,
  ShoppingBag,
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  FileSpreadsheet,
} from 'lucide-react';
import { apiRequest, formatCurrency, formatDateTime } from '../utils/api.js';
import InvoiceModal from '../components/InvoiceModal.jsx';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  useEffect(() => {
    apiRequest('/dashboard/summary')
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-stone-500">
        Loading shop overview...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  const { kpis, salesTrend, categoryBreakdown, lowStockItems, recentInvoices } = data;
  const maxTrendSale = Math.max(1, ...salesTrend.map((d) => d.sales));

  return (
    <div className="space-y-6">
      {/* Tally-Style Gateway Quick Menu */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#0B241E] via-[#123B31] to-[#0F5243] p-6 text-white shadow-md">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">
            VastraHub Gateway — Easy Billing &amp; Accounting
          </h2>
          <p className="mt-1 text-xs text-emerald-100/90">
            Shortcuts: <span className="font-mono text-amber-300">Alt+B</span> Sale Bill •{' '}
            <span className="font-mono text-amber-300">Alt+K</span> Party Khata •{' '}
            <span className="font-mono text-amber-300">Alt+D</span> Day Book •{' '}
            <span className="font-mono text-amber-300">Alt+R</span> GST Reports
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/billing"
            className="flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950 shadow-sm transition hover:bg-amber-300"
          >
            <ShoppingBag className="h-4 w-4" /> Sale Bill
          </Link>
          <Link
            to="/khata"
            className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <BookOpen className="h-4 w-4" /> Party Khata
          </Link>
          <Link
            to="/daybook"
            className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <CalendarClock className="h-4 w-4" /> Day Book
          </Link>
          <Link
            to="/reports"
            className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <FileSpreadsheet className="h-4 w-4" /> GST Reports
          </Link>
          <Link
            to="/inventory"
            className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            Stock <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Today&apos;s Sales
            </span>
            <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p className="font-display mt-2 text-2xl font-bold tabular-nums text-stone-900">
            {formatCurrency(kpis.todaySales)}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {kpis.todayInvoicesCount} bills generated today
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              This Month Sales
            </span>
            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="font-display mt-2 text-2xl font-bold tabular-nums text-stone-900">
            {formatCurrency(kpis.monthSales)}
          </p>
          <p className="mt-1 text-xs font-medium text-emerald-700">
            Est. Gross Margin: {formatCurrency(kpis.monthEstimatedProfit)}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Stock Valuation
            </span>
            <div className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
              <Package className="h-4 w-4" />
            </div>
          </div>
          <p className="font-display mt-2 text-2xl font-bold tabular-nums text-stone-900">
            {formatCurrency(kpis.totalStockCostValue)}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {kpis.totalStockUnits} pcs across {kpis.totalSkus} SKUs
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Low Stock Alerts
            </span>
            <div className="rounded-xl bg-rose-50 p-2.5 text-rose-600">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p className="font-display mt-2 text-2xl font-bold tabular-nums text-stone-900">
            {kpis.lowStockCount}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Items at or below reorder threshold
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 7-Day Sales Trend */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-stone-800">Last 7 Days Sales</h3>
              <p className="text-xs text-stone-500">Daily garment billing revenue</p>
            </div>
          </div>
          <div className="flex h-52 items-end gap-3 pt-4">
            {salesTrend.map((day) => {
              const heightPct = Math.max(6, Math.round((day.sales / maxTrendSale) * 100));
              return (
                <div key={day.date} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[11px] font-semibold tabular-nums text-stone-600">
                    {day.sales > 0 ? `₹${Math.round(day.sales)}` : '₹0'}
                  </span>
                  <div className="flex h-32 w-full items-end justify-center rounded-xl bg-stone-100/80 p-1">
                    <div
                      className="w-full max-w-[40px] rounded-lg bg-gradient-to-t from-teal-700 to-emerald-500 transition-all hover:from-teal-800 hover:to-emerald-600"
                      style={{ height: `${day.sales > 0 ? heightPct : 4}%` }}
                      title={`${day.label}: ${formatCurrency(day.sales)} (${day.bills} bills)`}
                    />
                  </div>
                  <span className="text-[11px] text-stone-500">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
          <h3 className="font-display text-sm font-bold text-stone-800">Stock by Category</h3>
          <p className="mb-4 text-xs text-stone-500">Retail valuation &amp; units</p>
          <div className="space-y-3">
            {categoryBreakdown.map((cat) => {
              const pct =
                kpis.totalStockUnits > 0
                  ? Math.round((cat.units / kpis.totalStockUnits) * 100)
                  : 0;
              return (
                <div key={cat.category}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-700">{cat.category}</span>
                    <span className="tabular-nums text-stone-500">
                      {cat.units} pcs ({formatCurrency(cat.stockValue)})
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-teal-600 to-amber-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
            {categoryBreakdown.length === 0 && (
              <p className="text-xs text-stone-400">No garment stock recorded yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Low Stock Alert List */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-stone-800">Low Stock Reorder List</h3>
            <Link to="/inventory" className="text-xs font-semibold text-teal-700 hover:underline">
              View Inventory
            </Link>
          </div>
          {lowStockItems.length === 0 ? (
            <p className="py-6 text-center text-xs text-stone-400">
              All garments are well stocked!
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {lowStockItems.map((item) => (
                <div key={item._id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-stone-800">
                      {item.name}{' '}
                      <span className="font-normal text-stone-500">
                        ({item.size} / {item.color})
                      </span>
                    </p>
                    <p className="font-mono text-[11px] text-stone-400">SKU: {item.sku}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold tabular-nums ${
                      item.stockQty === 0
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {item.stockQty} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Invoices */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-stone-800">Recent Bills</h3>
            <Link to="/invoices" className="text-xs font-semibold text-teal-700 hover:underline">
              All Invoices
            </Link>
          </div>
          {recentInvoices.length === 0 ? (
            <p className="py-6 text-center text-xs text-stone-400">No invoices billed yet.</p>
          ) : (
            <div className="divide-y divide-stone-100">
              {recentInvoices.map((inv) => (
                <button
                  key={inv._id}
                  onClick={() => setSelectedInvoice(inv)}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-2.5 text-left text-xs transition hover:bg-stone-50"
                >
                  <div>
                    <p className="font-mono font-semibold text-teal-700">{inv.invoiceNumber}</p>
                    <p className="text-stone-500">
                      {inv.customerName} • {formatDateTime(inv.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold tabular-nums text-stone-900">
                      {formatCurrency(inv.grandTotal)}
                    </p>
                    <span className="text-[11px] text-stone-500">{inv.paymentMode}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <InvoiceModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
    </div>
  );
}
