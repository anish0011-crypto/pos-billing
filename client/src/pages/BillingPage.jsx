import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ScanBarcode,
  Plus,
  Minus,
  Trash2,
  User,
  Phone,
  CheckCircle2,
  ShoppingCart,
  PauseCircle,
  PlayCircle,
  LayoutGrid,
  Table2,
  AlertCircle,
} from 'lucide-react';
import { apiRequest, formatCurrency } from '../utils/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import InvoiceModal from '../components/InvoiceModal.jsx';

const CATEGORIES = ['All', 'Men', 'Women', 'Kids', 'Ethnic', 'Winterwear', 'Accessories'];

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export default function BillingPage() {
  const { settings } = useAuth();
  const searchInputRef = useRef(null);

  const [garments, setGarments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [entryMode, setEntryMode] = useState('cards'); // 'cards' | 'tally'

  const [cart, setCart] = useState([]);
  const [heldBills, setHeldBills] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('vh_held_bills') || '[]');
    } catch {
      return [];
    }
  });

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [customerUdhaar, setCustomerUdhaar] = useState(0);
  const [billDiscountPercent, setBillDiscountPercent] = useState(0);
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [amountPaid, setAmountPaid] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdInvoice, setCreatedInvoice] = useState(null);

  const gstMode = settings?.gstMode || 'inclusive';

  async function loadGarments() {
    setLoading(true);
    try {
      const data = await apiRequest('/garments');
      setGarments(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGarments();
  }, []);

  useEffect(() => {
    localStorage.setItem('vh_held_bills', JSON.stringify(heldBills));
  }, [heldBills]);

  // Keyboard shortcuts inside POS (F2 = focus search/scanner)
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Auto-lookup customer name & existing Udhaar balance by phone
  useEffect(() => {
    const clean = customerPhone.trim();
    if (clean.length >= 10) {
      apiRequest(`/customers?search=${encodeURIComponent(clean)}`)
        .then((list) => {
          const match = list.find((c) => c.phone === clean);
          if (match) {
            if (!customerName) setCustomerName(match.name);
            if (match.gstin) setCustomerGstin(match.gstin);
            setCustomerUdhaar(match.creditBalance || 0);
          } else {
            setCustomerUdhaar(0);
          }
        })
        .catch(() => {});
    } else {
      setCustomerUdhaar(0);
    }
  }, [customerPhone]);

  const filteredGarments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return garments.filter((g) => {
      if (category !== 'All' && g.category !== category) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.sku.toLowerCase().includes(q) ||
        g.brand.toLowerCase().includes(q) ||
        g.color.toLowerCase().includes(q) ||
        g.size.toLowerCase().includes(q)
      );
    });
  }, [garments, search, category]);

  function addToCart(garment) {
    setError('');
    if (garment.stockQty <= 0) {
      setError(`${garment.name} (${garment.size}) is out of stock.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((item) => item.garmentId === garment._id);
      if (existing) {
        if (existing.qty >= garment.stockQty) {
          setError(`Only ${garment.stockQty} units available for ${garment.sku}.`);
          return prev;
        }
        return prev.map((item) =>
          item.garmentId === garment._id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [
        ...prev,
        {
          garmentId: garment._id,
          name: garment.name,
          sku: garment.sku,
          size: garment.size,
          color: garment.color,
          maxStock: garment.stockQty,
          mrp: garment.mrp,
          unitPrice: garment.sellingPrice,
          discountPercent: 0,
          gstRate: garment.gstRate,
          qty: 1,
        },
      ];
    });
  }

  function handleSearchKeyDown(e) {
    if (e.key === 'Enter' && search.trim()) {
      const exactSku = garments.find(
        (g) => g.sku.toUpperCase() === search.trim().toUpperCase()
      );
      if (exactSku) {
        e.preventDefault();
        addToCart(exactSku);
        setSearch('');
      } else if (filteredGarments.length === 1) {
        e.preventDefault();
        addToCart(filteredGarments[0]);
        setSearch('');
      }
    }
  }

  function updateQty(garmentId, deltaOrValue, isAbsolute = false) {
    setError('');
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.garmentId !== garmentId) return item;
          const nextQty = isAbsolute ? Number(deltaOrValue) : item.qty + deltaOrValue;
          if (nextQty <= 0) return isAbsolute ? { ...item, qty: 1 } : null;
          if (nextQty > item.maxStock) {
            setError(`Max stock available for ${item.sku} is ${item.maxStock}.`);
            return item;
          }
          return { ...item, qty: nextQty };
        })
        .filter(Boolean)
    );
  }

  function updateItemField(garmentId, field, value) {
    const num = Math.max(0, Number(value || 0));
    const bounded = field === 'discountPercent' ? Math.min(100, num) : num;
    setCart((prev) =>
      prev.map((item) =>
        item.garmentId === garmentId ? { ...item, [field]: bounded } : item
      )
    );
  }

  function removeItem(garmentId) {
    setCart((prev) => prev.filter((item) => item.garmentId !== garmentId));
  }

  function handleHoldBill() {
    if (cart.length === 0) return;
    const held = {
      id: Date.now(),
      label: customerName.trim() || customerPhone.trim() || `Customer #${heldBills.length + 1}`,
      customerName,
      customerPhone,
      customerGstin,
      billDiscountPercent,
      cart,
      savedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    };
    setHeldBills((prev) => [held, ...prev]);
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerGstin('');
    setBillDiscountPercent(0);
    setAmountPaid('');
    setError('');
  }

  function handleResumeBill(held) {
    setCart(held.cart);
    setCustomerName(held.customerName || '');
    setCustomerPhone(held.customerPhone || '');
    setCustomerGstin(held.customerGstin || '');
    setBillDiscountPercent(held.billDiscountPercent || 0);
    setHeldBills((prev) => prev.filter((b) => b.id !== held.id));
  }

  const summary = useMemo(() => {
    let subtotal = 0;
    let itemDiscountTotal = 0;
    const prelim = cart.map((item) => {
      const gross = round2(item.unitPrice * item.qty);
      const disc = round2((gross * Number(item.discountPercent || 0)) / 100);
      const net = round2(gross - disc);
      subtotal = round2(subtotal + gross);
      itemDiscountTotal = round2(itemDiscountTotal + disc);
      return { ...item, net };
    });

    const netAfterItem = round2(subtotal - itemDiscountTotal);
    const billPct = Math.min(100, Math.max(0, Number(billDiscountPercent || 0)));
    const billDisc = round2((netAfterItem * billPct) / 100);

    let taxableTotal = 0;
    let gstTotal = 0;
    let exactTotal = 0;

    prelim.forEach((item) => {
      const share = netAfterItem > 0 ? (item.net / netAfterItem) * billDisc : 0;
      const effectiveNet = Math.max(0, item.net - share);
      if (gstMode === 'inclusive') {
        const taxable = effectiveNet / (1 + item.gstRate / 100);
        taxableTotal += taxable;
        gstTotal += effectiveNet - taxable;
        exactTotal += effectiveNet;
      } else {
        const gst = (effectiveNet * item.gstRate) / 100;
        taxableTotal += effectiveNet;
        gstTotal += gst;
        exactTotal += effectiveNet + gst;
      }
    });

    const grandTotal = Math.round(exactTotal);
    return {
      subtotal,
      itemDiscountTotal,
      billDisc,
      taxableTotal: round2(taxableTotal),
      gstTotal: round2(gstTotal),
      grandTotal,
    };
  }, [cart, billDiscountPercent, gstMode]);

  const paidNumeric =
    amountPaid !== ''
      ? Number(amountPaid)
      : paymentMode === 'Credit'
      ? 0
      : summary.grandTotal;

  const dueNow = Math.max(0, summary.grandTotal - paidNumeric);
  const changeToReturn = Math.max(0, paidNumeric - summary.grandTotal);

  function selectPaymentMode(mode) {
    setPaymentMode(mode);
    if (mode === 'Credit') {
      setAmountPaid('0');
    } else if (amountPaid === '0') {
      setAmountPaid('');
    }
  }

  async function handleCheckout(e) {
    e.preventDefault();
    if (cart.length === 0) {
      setError('Add at least one garment item to generate a bill.');
      return;
    }
    if (dueNow > 0 && !customerPhone.trim()) {
      setError('Credit / Udhaar bill ke liye Customer Phone Number daalna zaroori hai.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const invoice = await apiRequest('/invoices', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((i) => ({
            garmentId: i.garmentId,
            qty: i.qty,
            unitPrice: i.unitPrice,
            discountPercent: i.discountPercent,
          })),
          customerName: customerName.trim() || 'Walk-in Customer',
          customerPhone: customerPhone.trim(),
          customerGstin: customerGstin.trim(),
          billDiscountPercent: Number(billDiscountPercent || 0),
          paymentMode,
          amountPaid: paidNumeric,
          gstMode,
          notes,
        }),
      });

      setCreatedInvoice(invoice);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerGstin('');
      setCustomerUdhaar(0);
      setBillDiscountPercent(0);
      setPaymentMode('Cash');
      setAmountPaid('');
      setNotes('');
      await loadGarments();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Held Bills Bar */}
      {heldBills.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs">
          <span className="font-bold text-amber-800">Held Bills ({heldBills.length}):</span>
          {heldBills.map((hb) => (
            <button
              key={hb.id}
              type="button"
              onClick={() => handleResumeBill(hb)}
              className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-900 shadow-2xs hover:bg-amber-100"
            >
              <PlayCircle className="h-3.5 w-3.5 text-amber-600" />
              {hb.label} ({hb.cart.length} items • {hb.savedAt})
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Catalog / Tally Voucher Grid */}
        <div className="flex flex-col space-y-4 lg:col-span-7 xl:col-span-8">
          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[240px] flex-1">
                <ScanBarcode className="absolute left-3.5 top-3 h-4 w-4 text-teal-500" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="[F2] Scan SKU/Barcode or search garment, brand, size, color..."
                  className="w-full rounded-lg border border-stone-300 bg-stone-50 py-2.5 pl-10 pr-10 text-sm focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
                <Search className="absolute right-3.5 top-3 h-4 w-4 text-stone-400" />
              </div>

              <div className="flex rounded-lg border border-stone-200 bg-stone-50 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setEntryMode('cards')}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 transition ${
                    entryMode === 'cards'
                      ? 'bg-teal-700 text-white'
                      : 'text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" /> Cards
                </button>
                <button
                  type="button"
                  onClick={() => setEntryMode('tally')}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 transition ${
                    entryMode === 'tally'
                      ? 'bg-teal-700 text-white'
                      : 'text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" /> Tally Grid
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    category === cat
                      ? 'bg-teal-700 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-stone-500">
              Loading garments catalog...
            </div>
          ) : entryMode === 'tally' ? (
            /* Tally-style Fast Voucher Entry Grid */
            <div className="space-y-4">
              {cart.length > 0 && (
                <div className="overflow-hidden rounded-xl border border-teal-200 bg-white shadow-xs">
                  <div className="border-b border-teal-100 bg-teal-50/70 px-4 py-2 text-xs font-bold text-teal-800">
                    Sales Voucher Entry (Edit Qty, Rate, or Disc% directly)
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-stone-200 bg-stone-50 text-stone-600">
                          <th className="px-3 py-2 font-semibold">Item & Variant</th>
                          <th className="px-2 py-2 text-right font-semibold">Qty</th>
                          <th className="px-2 py-2 text-right font-semibold">Rate (₹)</th>
                          <th className="px-2 py-2 text-right font-semibold">Disc%</th>
                          <th className="px-2 py-2 text-right font-semibold">GST%</th>
                          <th className="px-3 py-2 text-right font-semibold">Amount</th>
                          <th className="px-2 py-2" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {cart.map((item) => (
                          <tr key={item.garmentId}>
                            <td className="px-3 py-2">
                              <div className="font-semibold text-stone-900">{item.name}</div>
                              <div className="text-[11px] text-stone-500">
                                {item.sku} • {item.size} / {item.color} (Stock: {item.maxStock})
                              </div>
                            </td>
                            <td className="px-2 py-2 text-right">
                              <input
                                type="number"
                                min="1"
                                max={item.maxStock}
                                value={item.qty}
                                onChange={(e) => updateQty(item.garmentId, e.target.value, true)}
                                className="w-16 rounded border border-stone-300 px-2 py-1 text-right font-semibold tabular-nums"
                              />
                            </td>
                            <td className="px-2 py-2 text-right">
                              <input
                                type="number"
                                min="0"
                                value={item.unitPrice}
                                onChange={(e) =>
                                  updateItemField(item.garmentId, 'unitPrice', e.target.value)
                                }
                                className="w-20 rounded border border-stone-300 px-2 py-1 text-right font-semibold tabular-nums"
                              />
                            </td>
                            <td className="px-2 py-2 text-right">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={item.discountPercent}
                                onChange={(e) =>
                                  updateItemField(item.garmentId, 'discountPercent', e.target.value)
                                }
                                className="w-14 rounded border border-stone-300 px-1.5 py-1 text-right tabular-nums"
                              />
                            </td>
                            <td className="px-2 py-2 text-right tabular-nums text-stone-600">
                              {item.gstRate}%
                            </td>
                            <td className="px-3 py-2 text-right font-bold tabular-nums text-stone-900">
                              {formatCurrency(
                                item.unitPrice *
                                  item.qty *
                                  (1 - (item.discountPercent || 0) / 100)
                              )}
                            </td>
                            <td className="px-2 py-2 text-right">
                              <button
                                type="button"
                                onClick={() => removeItem(item.garmentId)}
                                className="text-stone-400 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Quick Pick Table */}
              <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs">
                <div className="border-b border-stone-100 bg-stone-50 px-4 py-2 text-xs font-semibold text-stone-600">
                  Quick Item Picker (Click any row to add)
                </div>
                <div className="max-h-96 overflow-y-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <tbody className="divide-y divide-stone-100">
                      {filteredGarments.map((g) => (
                        <tr
                          key={g._id}
                          onClick={() => g.stockQty > 0 && addToCart(g)}
                          className={`transition ${
                            g.stockQty > 0
                              ? 'cursor-pointer hover:bg-teal-50/70'
                              : 'cursor-not-allowed opacity-50'
                          }`}
                        >
                          <td className="px-4 py-2.5">
                            <span className="font-semibold text-stone-900">{g.name}</span>{' '}
                            <span className="text-stone-500">
                              ({g.size} / {g.color})
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-stone-500">
                            {g.sku}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold tabular-nums text-stone-800">
                            {formatCurrency(g.sellingPrice)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                g.stockQty === 0
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              {g.stockQty} pcs
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            /* Visual Product Cards */
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredGarments.map((g) => {
                const outOfStock = g.stockQty <= 0;
                return (
                  <button
                    key={g._id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(g)}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                      outOfStock
                        ? 'cursor-not-allowed border-stone-200 bg-stone-100/70 opacity-60'
                        : 'border-stone-200 bg-white hover:border-teal-400 hover:shadow-md active:scale-[0.99]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase text-teal-700">
                          {g.category}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                            outOfStock
                              ? 'bg-rose-100 text-rose-700'
                              : g.stockQty <= g.lowStockThreshold
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {outOfStock ? 'Out of stock' : `${g.stockQty} in stock`}
                        </span>
                      </div>

                      <h4 className="mt-2 line-clamp-2 text-sm font-semibold text-stone-900">
                        {g.name}
                      </h4>
                      <p className="mt-0.5 text-xs text-stone-500">
                        {g.brand ? `${g.brand} • ` : ''}
                        Size <strong className="text-stone-700">{g.size}</strong> • {g.color}
                      </p>
                    </div>

                    <div className="mt-3 flex items-end justify-between border-t border-stone-100 pt-2.5">
                      <div>
                        <span className="font-mono text-[10px] text-stone-400">{g.sku}</span>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-base font-bold tabular-nums text-stone-900">
                            {formatCurrency(g.sellingPrice)}
                          </span>
                          {g.mrp > g.sellingPrice && (
                            <span className="text-xs tabular-nums text-stone-400 line-through">
                              {formatCurrency(g.mrp)}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="rounded-lg bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-700">
                        + Add
                      </span>
                    </div>
                  </button>
                );
              })}
              {filteredGarments.length === 0 && (
                <div className="col-span-full rounded-xl border border-dashed border-stone-300 bg-white py-12 text-center text-sm text-stone-500">
                  No matching garments found.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Cart & Checkout */}
        <form
          onSubmit={handleCheckout}
          className="flex flex-col rounded-xl border border-stone-200 bg-white shadow-sm lg:col-span-5 xl:col-span-4"
        >
          <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-teal-600" />
              <h3 className="text-sm font-bold text-stone-800">Current Bill</h3>
            </div>
            {cart.length > 0 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleHoldBill}
                  className="flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline"
                >
                  <PauseCircle className="h-3.5 w-3.5" /> Hold
                </button>
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs font-medium text-rose-600 hover:underline"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="mx-4 mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Customer Info */}
          <div className="border-b border-stone-100 p-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <Phone className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-stone-400" />
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Customer Phone"
                  className="w-full rounded-lg border border-stone-200 py-1.5 pl-8 pr-2 text-xs focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div className="relative">
                <User className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-stone-400" />
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in Customer"
                  className="w-full rounded-lg border border-stone-200 py-1.5 pl-8 pr-2 text-xs focus:border-teal-500 focus:outline-none"
                />
              </div>
            </div>
            {customerUdhaar > 0 && (
              <div className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                Existing Khata Udhaar: {formatCurrency(customerUdhaar)}
              </div>
            )}
          </div>

          {/* Cart Items */}
          <div className="max-h-72 flex-1 divide-y divide-stone-100 overflow-y-auto px-4">
            {cart.length === 0 ? (
              <div className="py-10 text-center text-xs text-stone-400">
                Click garments on the left or scan SKU to add to bill.
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.garmentId} className="py-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-stone-800">{item.name}</p>
                      <p className="text-[11px] text-stone-500">
                        {item.size} • {item.color} • GST {item.gstRate}%
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.garmentId)}
                      className="text-stone-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="flex items-center rounded-lg border border-stone-200">
                      <button
                        type="button"
                        onClick={() => updateQty(item.garmentId, -1)}
                        className="px-2 py-1 text-stone-600 hover:bg-stone-100"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="px-2.5 font-semibold tabular-nums">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.garmentId, 1)}
                        className="px-2 py-1 text-stone-600 hover:bg-stone-100"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-stone-400">Disc%</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={item.discountPercent}
                        onChange={(e) =>
                          updateItemField(item.garmentId, 'discountPercent', e.target.value)
                        }
                        className="w-12 rounded border border-stone-200 px-1.5 py-0.5 text-right text-xs tabular-nums"
                      />
                    </div>

                    <span className="font-bold tabular-nums text-stone-900">
                      {formatCurrency(
                        item.unitPrice * item.qty * (1 - (item.discountPercent || 0) / 100)
                      )}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Summary & Payment */}
          <div className="space-y-3 border-t border-stone-200 bg-stone-50 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-600">Extra Bill Discount (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                value={billDiscountPercent}
                onChange={(e) => setBillDiscountPercent(e.target.value)}
                className="w-16 rounded-md border border-stone-300 bg-white px-2 py-1 text-right text-xs font-semibold tabular-nums"
              />
            </div>

            <div className="space-y-1 text-xs text-stone-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatCurrency(summary.subtotal)}</span>
              </div>
              {(summary.itemDiscountTotal > 0 || summary.billDisc > 0) && (
                <div className="flex justify-between text-emerald-700">
                  <span>Total Discount</span>
                  <span className="tabular-nums">
                    -{formatCurrency(summary.itemDiscountTotal + summary.billDisc)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Taxable Amount</span>
                <span className="tabular-nums">{formatCurrency(summary.taxableTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>GST (CGST + SGST)</span>
                <span className="tabular-nums">{formatCurrency(summary.gstTotal)}</span>
              </div>
              <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-bold text-stone-900">
                <span>Grand Total</span>
                <span className="tabular-nums text-teal-700">
                  {formatCurrency(summary.grandTotal)}
                </span>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-stone-600">
                Payment Mode
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {['Cash', 'UPI', 'Card', 'Credit'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => selectPaymentMode(mode)}
                    className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                      paymentMode === mode
                        ? mode === 'Credit'
                          ? 'border-amber-600 bg-amber-600 text-white'
                          : 'border-teal-600 bg-teal-700 text-white'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {mode === 'Credit' ? 'Udhaar' : mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-stone-500">
                  Amount Received Now
                </label>
                <input
                  type="number"
                  min="0"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  placeholder={paymentMode === 'Credit' ? '0' : String(summary.grandTotal)}
                  className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-stone-500">
                  {dueNow > 0 ? 'Udhaar Added to Khata' : 'Change Return'}
                </label>
                <div
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold tabular-nums ${
                    dueNow > 0
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-stone-200 bg-stone-100 text-stone-700'
                  }`}
                >
                  {dueNow > 0 ? formatCurrency(dueNow) : formatCurrency(changeToReturn)}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || cart.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting
                ? 'Generating Bill...'
                : dueNow > 0
                ? `Save Udhaar Bill (${formatCurrency(summary.grandTotal)})`
                : `Generate Bill (${formatCurrency(summary.grandTotal)})`}
            </button>
          </div>
        </form>
      </div>

      <InvoiceModal invoice={createdInvoice} onClose={() => setCreatedInvoice(null)} />
    </div>
  );
}
