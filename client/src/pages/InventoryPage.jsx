import { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  ArrowUpDown,
  History,
  X,
  Trash2,
} from 'lucide-react';
import { apiRequest, formatCurrency, formatDateTime } from '../utils/api.js';

const CATEGORIES = ['Men', 'Women', 'Kids', 'Ethnic', 'Winterwear', 'Accessories'];
const COMMON_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '28', '30', '32', '34', '36', 'Free Size'];

const EMPTY_FORM = {
  name: '',
  brand: '',
  category: 'Men',
  subCategory: 'Shirt',
  size: 'M',
  sizes: ['M'],
  color: '',
  sku: '',
  hsnCode: '6205',
  gstRate: 5,
  purchasePrice: '',
  mrp: '',
  sellingPrice: '',
  stockQty: 10,
  lowStockThreshold: 5,
  supplier: '',
};

export default function InventoryPage() {
  const [tab, setTab] = useState('stock'); // 'stock' | 'ledger'
  const [garments, setGarments] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState('all');

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [multiSizeMode, setMultiSizeMode] = useState(false);
  const [saving, setSaving] = useState(false);

  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustType, setAdjustType] = useState('ADJUSTMENT_IN');
  const [adjustQty, setAdjustQty] = useState(1);
  const [adjustReason, setAdjustReason] = useState('');

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (categoryFilter !== 'All') params.set('category', categoryFilter);
      if (stockFilter !== 'all') params.set('stockStatus', stockFilter);

      const [gRes, sRes, mRes] = await Promise.all([
        apiRequest(`/garments?${params.toString()}`),
        apiRequest('/suppliers'),
        apiRequest('/garments/movements?limit=100'),
      ]);
      setGarments(gRes.items || []);
      setSuppliers(sRes || []);
      setMovements(mRes || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [categoryFilter, stockFilter]);

  function openCreateModal() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setMultiSizeMode(false);
    setShowFormModal(true);
  }

  function openEditModal(item) {
    setEditingId(item._id);
    setMultiSizeMode(false);
    setForm({
      name: item.name,
      brand: item.brand || '',
      category: item.category,
      subCategory: item.subCategory || '',
      size: item.size,
      sizes: [item.size],
      color: item.color,
      sku: item.sku,
      hsnCode: item.hsnCode || '6205',
      gstRate: item.gstRate,
      purchasePrice: item.purchasePrice,
      mrp: item.mrp,
      sellingPrice: item.sellingPrice,
      stockQty: item.stockQty,
      lowStockThreshold: item.lowStockThreshold,
      supplier: item.supplier?._id || '',
    });
    setShowFormModal(true);
  }

  function toggleSizeSelection(sz) {
    setForm((prev) => {
      const exists = prev.sizes.includes(sz);
      const next = exists ? prev.sizes.filter((s) => s !== sz) : [...prev.sizes, sz];
      return { ...prev, sizes: next.length ? next : [sz] };
    });
  }

  async function handleSaveGarment(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        gstRate: Number(form.gstRate),
        purchasePrice: Number(form.purchasePrice),
        mrp: Number(form.mrp),
        sellingPrice: Number(form.sellingPrice),
        stockQty: Number(form.stockQty),
        lowStockThreshold: Number(form.lowStockThreshold),
        supplier: form.supplier || null,
      };
      if (!multiSizeMode || editingId) {
        delete payload.sizes;
      }

      if (editingId) {
        await apiRequest(`/garments/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/garments', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setShowFormModal(false);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAdjustStock(e) {
    e.preventDefault();
    if (!adjustTarget) return;
    setError('');
    try {
      await apiRequest(`/garments/${adjustTarget._id}/adjust-stock`, {
        method: 'POST',
        body: JSON.stringify({
          type: adjustType,
          qty: Number(adjustQty),
          reason: adjustReason,
        }),
      });
      setAdjustTarget(null);
      setAdjustQty(1);
      setAdjustReason('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleArchive(item) {
    if (!window.confirm(`Archive "${item.name} (${item.size})"?`)) return;
    try {
      await apiRequest(`/garments/${item._id}`, { method: 'DELETE' });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-xl border border-stone-200 bg-white p-1 text-xs font-semibold">
          <button
            onClick={() => setTab('stock')}
            className={`rounded-lg px-3.5 py-1.5 transition ${
              tab === 'stock' ? 'bg-teal-700 text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            Garment Stock ({garments.length})
          </button>
          <button
            onClick={() => setTab('ledger')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 transition ${
              tab === 'ledger' ? 'bg-teal-700 text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <History className="h-3.5 w-3.5" /> Stock Movement Ledger
          </button>
        </div>

        <button
          onClick={openCreateModal}
          className="flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" /> Add Garment / Variants
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {tab === 'stock' ? (
        <>
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-white p-3.5 shadow-xs">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadAll()}
                placeholder="Search garment name, brand, SKU, color..."
                className="w-full rounded-lg border border-stone-200 py-2 pl-9 pr-3 text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-700"
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-700"
            >
              <option value="all">All Stock Levels</option>
              <option value="low">Low Stock</option>
              <option value="out">Out of Stock</option>
            </select>

            <button
              onClick={loadAll}
              className="rounded-lg bg-stone-100 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-200"
            >
              Apply
            </button>
          </div>

          {/* Inventory Table */}
          <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50 text-stone-600">
                    <th className="px-4 py-3 font-semibold">Garment & Brand</th>
                    <th className="px-4 py-3 font-semibold">SKU / HSN</th>
                    <th className="px-4 py-3 font-semibold">Size / Color</th>
                    <th className="px-4 py-3 text-right font-semibold">Cost</th>
                    <th className="px-4 py-3 text-right font-semibold">MRP / Selling</th>
                    <th className="px-4 py-3 text-right font-semibold">GST</th>
                    <th className="px-4 py-3 text-right font-semibold">Stock</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {loading ? (
                    <tr>
                      <td colSpan="8" className="py-10 text-center text-stone-400">
                        Loading inventory...
                      </td>
                    </tr>
                  ) : garments.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="py-10 text-center text-stone-400">
                        No garments match your filter.
                      </td>
                    </tr>
                  ) : (
                    garments.map((item) => (
                      <tr key={item._id} className="hover:bg-stone-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-stone-900">{item.name}</div>
                          <div className="text-[11px] text-stone-500">
                            {item.brand || 'Unbranded'} • {item.category} ({item.subCategory})
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono font-semibold text-stone-700">{item.sku}</div>
                          <div className="text-[11px] text-stone-400">HSN: {item.hsnCode}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-block rounded bg-stone-100 px-2 py-0.5 font-semibold text-stone-800">
                            {item.size}
                          </span>{' '}
                          <span className="text-stone-600">{item.color}</span>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-stone-600">
                          {formatCurrency(item.purchasePrice)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          <div className="font-bold text-stone-900">
                            {formatCurrency(item.sellingPrice)}
                          </div>
                          <div className="text-[11px] text-stone-400">
                            MRP {formatCurrency(item.mrp)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-stone-600">
                          {item.gstRate}%
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 font-bold tabular-nums ${
                              item.stockQty === 0
                                ? 'bg-rose-100 text-rose-700'
                                : item.stockQty <= item.lowStockThreshold
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {item.stockQty} pcs
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setAdjustTarget(item);
                                setAdjustType('ADJUSTMENT_IN');
                                setAdjustQty(1);
                                setAdjustReason('');
                              }}
                              title="Adjust Stock"
                              className="rounded-lg border border-stone-200 p-1.5 text-teal-600 hover:bg-teal-50"
                            >
                              <ArrowUpDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => openEditModal(item)}
                              title="Edit Garment"
                              className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => handleArchive(item)}
                              title="Archive Garment"
                              className="rounded-lg border border-stone-200 p-1.5 text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
        </>
      ) : (
        /* Stock Movement Ledger */
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-stone-600">
                  <th className="px-4 py-3 font-semibold">Date & Time</th>
                  <th className="px-4 py-3 font-semibold">Garment & SKU</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 text-right font-semibold">Qty Change</th>
                  <th className="px-4 py-3 text-right font-semibold">Balance</th>
                  <th className="px-4 py-3 font-semibold">Reference / Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {movements.map((m) => (
                  <tr key={m._id} className="hover:bg-stone-50">
                    <td className="px-4 py-2.5 text-stone-500">{formatDateTime(m.createdAt)}</td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-stone-900">{m.garmentName}</div>
                      <div className="font-mono text-[11px] text-stone-400">{m.sku}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="rounded bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                        {m.type}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-bold tabular-nums ${
                        m.qtyChange >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {m.qtyChange > 0 ? `+${m.qtyChange}` : m.qtyChange}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-stone-800">
                      {m.newQty}
                    </td>
                    <td className="px-4 py-2.5 text-stone-600">
                      {m.referenceId ? `${m.referenceId} — ` : ''}
                      {m.reason}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Garment Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-base font-bold text-stone-900">
                {editingId ? 'Edit Garment Details' : 'Add New Garment'}
              </h3>
              <button
                onClick={() => setShowFormModal(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGarment} className="grid grid-cols-1 gap-3.5 text-xs sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-semibold text-stone-700">Garment Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Raymond Slim Fit Cotton Shirt"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-stone-700">Brand</label>
                <input
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  placeholder="e.g. Raymond, Biba, Levi's"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-stone-700">Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-stone-700">Sub-Category</label>
                <input
                  value={form.subCategory}
                  onChange={(e) => setForm({ ...form, subCategory: e.target.value })}
                  placeholder="Shirt, Jeans, Kurti, Saree..."
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-stone-700">Color *</label>
                <input
                  required
                  value={form.color}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  placeholder="e.g. Navy Blue"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </div>

              {!editingId && (
                <div className="sm:col-span-2">
                  <label className="flex items-center gap-2 font-semibold text-teal-700">
                    <input
                      type="checkbox"
                      checked={multiSizeMode}
                      onChange={(e) => setMultiSizeMode(e.target.checked)}
                    />
                    Quick-add multiple sizes at once (creates separate SKUs per size)
                  </label>
                </div>
              )}

              {multiSizeMode && !editingId ? (
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block font-semibold text-stone-700">Select Sizes *</label>
                  <div className="flex flex-wrap gap-1.5">
                    {COMMON_SIZES.map((sz) => (
                      <button
                        type="button"
                        key={sz}
                        onClick={() => toggleSizeSelection(sz)}
                        className={`rounded-lg border px-2.5 py-1 font-semibold ${
                          form.sizes.includes(sz)
                            ? 'border-teal-600 bg-teal-700 text-white'
                            : 'border-stone-200 bg-stone-50 text-stone-700'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block font-semibold text-stone-700">Size *</label>
                    <input
                      required
                      value={form.size}
                      onChange={(e) => setForm({ ...form, size: e.target.value })}
                      placeholder="S, M, L, XL, 32, Free Size"
                      className="w-full rounded-lg border border-stone-300 px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-stone-700">
                      SKU / Barcode (auto if blank)
                    </label>
                    <input
                      value={form.sku}
                      onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                      placeholder="e.g. RAY-SHRT-M-NVY"
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="mb-1 block font-semibold text-stone-700">Purchase Cost (₹) *</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={form.purchasePrice}
                  onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-stone-700">MRP (₹) *</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={form.mrp}
                  onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-stone-700">Selling Price (₹) *</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={form.sellingPrice}
                  onChange={(e) => {
                    const priceVal = e.target.value;
                    const numeric = Number(priceVal || 0);
                    setForm((prev) => ({
                      ...prev,
                      sellingPrice: priceVal,
                      ...(editingId ? {} : { gstRate: numeric > 1000 ? 12 : 5 }),
                    }));
                  }}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-stone-700">GST Rate (%)</label>
                <select
                  value={form.gstRate}
                  onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                >
                  <option value={0}>0% (Exempt)</option>
                  <option value={5}>5% (Apparel ≤ ₹1000)</option>
                  <option value={12}>12% (Apparel &gt; ₹1000)</option>
                  <option value={18}>18%</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-stone-700">HSN Code</label>
                <input
                  value={form.hsnCode}
                  onChange={(e) => setForm({ ...form, hsnCode: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono"
                />
              </div>

              {!editingId && (
                <div>
                  <label className="mb-1 block font-semibold text-stone-700">
                    Opening Stock Qty
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.stockQty}
                    onChange={(e) => setForm({ ...form, stockQty: e.target.value })}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block font-semibold text-stone-700">Low Stock Alert At</label>
                <input
                  type="number"
                  min="0"
                  value={form.lowStockThreshold}
                  onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-stone-700">Supplier</label>
                <select
                  value={form.supplier}
                  onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                >
                  <option value="">-- Select Supplier --</option>
                  {suppliers.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-2 flex justify-end gap-2 border-t border-stone-100 pt-4 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="rounded-lg border border-stone-200 px-4 py-2 font-semibold text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-700 px-5 py-2 font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Garment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-stone-900">Adjust Stock Quantity</h3>
            <p className="mt-1 text-xs text-stone-500">
              {adjustTarget.name} ({adjustTarget.size}/{adjustTarget.color}) — Current:{' '}
              <strong>{adjustTarget.stockQty} pcs</strong>
            </p>

            <form onSubmit={handleAdjustStock} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-stone-700">Adjustment Type</label>
                <select
                  value={adjustType}
                  onChange={(e) => setAdjustType(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                >
                  <option value="ADJUSTMENT_IN">Stock In (+ Add)</option>
                  <option value="ADJUSTMENT_OUT">Damage / Shrinkage (- Deduct)</option>
                  <option value="RETURN">Customer Exchange Return (+ Add)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-stone-700">Quantity</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-stone-700">Reason / Note</label>
                <input
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="e.g. Defective piece, Physical count correction"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="rounded-lg border border-stone-200 px-4 py-2 font-semibold text-stone-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800"
                >
                  Update Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
