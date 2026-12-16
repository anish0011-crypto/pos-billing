import { useEffect, useState } from 'react';
import { Plus, Truck, PackagePlus, Trash2 } from 'lucide-react';
import { apiRequest, formatCurrency, formatDateTime } from '../utils/api.js';

export default function PurchasesPage() {
  const [tab, setTab] = useState('purchases'); // 'purchases' | 'suppliers'
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [garments, setGarments] = useState([]);
  const [error, setError] = useState('');

  // New Purchase Form
  const [showPurchaseForm, setShowPurchaseForm] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('PAID');
  const [paidAmount, setPaidAmount] = useState('');
  const [purchaseItems, setPurchaseItems] = useState([
    { garmentId: '', qty: 10, purchasePrice: 0 },
  ]);

  // New Supplier Form
  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [supplierForm, setSupplierForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    email: '',
    gstin: '',
    address: '',
  });

  async function loadData() {
    try {
      const [pRes, sRes, gRes] = await Promise.all([
        apiRequest('/purchases'),
        apiRequest('/suppliers'),
        apiRequest('/garments'),
      ]);
      setPurchases(pRes || []);
      setSuppliers(sRes || []);
      setGarments(gRes.items || []);
      if (!supplierId && sRes?.length > 0) {
        setSupplierId(sRes[0]._id);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function updatePurchaseRow(index, field, value) {
    setPurchaseItems((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        if (field === 'garmentId') {
          const g = garments.find((x) => x._id === value);
          return { ...row, garmentId: value, purchasePrice: g ? g.purchasePrice : row.purchasePrice };
        }
        return { ...row, [field]: value };
      })
    );
  }

  async function handleCreatePurchase(e) {
    e.preventDefault();
    setError('');
    try {
      const validItems = purchaseItems.filter((i) => i.garmentId && Number(i.qty) > 0);
      if (validItems.length === 0) {
        setError('Please select at least one garment and quantity.');
        return;
      }
      await apiRequest('/purchases', {
        method: 'POST',
        body: JSON.stringify({
          supplierId,
          supplierInvoiceNo,
          paymentStatus,
          ...(paymentStatus === 'PARTIAL' && paidAmount !== ''
            ? { paidAmount: Number(paidAmount) }
            : {}),
          items: validItems.map((i) => ({
            garmentId: i.garmentId,
            qty: Number(i.qty),
            purchasePrice: Number(i.purchasePrice),
          })),
        }),
      });
      setShowPurchaseForm(false);
      setSupplierInvoiceNo('');
      setPaidAmount('');
      setPurchaseItems([{ garmentId: '', qty: 10, purchasePrice: 0 }]);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateSupplier(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/suppliers', {
        method: 'POST',
        body: JSON.stringify(supplierForm),
      });
      setShowSupplierForm(false);
      setSupplierForm({ name: '', contactPerson: '', phone: '', email: '', gstin: '', address: '' });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-xl border border-stone-200 bg-white p-1 text-xs font-semibold">
          <button
            onClick={() => setTab('purchases')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 ${
              tab === 'purchases' ? 'bg-teal-700 text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <PackagePlus className="h-3.5 w-3.5" /> Stock Inward / Purchases
          </button>
          <button
            onClick={() => setTab('suppliers')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 ${
              tab === 'suppliers' ? 'bg-teal-700 text-white' : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            <Truck className="h-3.5 w-3.5" /> Suppliers ({suppliers.length})
          </button>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setShowSupplierForm(true)}
            className="flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <Plus className="h-3.5 w-3.5" /> Add Supplier
          </button>
          <button
            onClick={() => setShowPurchaseForm(true)}
            className="flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" /> Record Purchase Bill
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {tab === 'purchases' ? (
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50 text-stone-600">
                <th className="px-4 py-3 font-semibold">PO #</th>
                <th className="px-4 py-3 font-semibold">Supplier</th>
                <th className="px-4 py-3 font-semibold">Supplier Bill #</th>
                <th className="px-4 py-3 font-semibold">Items</th>
                <th className="px-4 py-3 text-right font-semibold">Total Amount</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {purchases.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-10 text-center text-stone-400">
                    No purchase bills recorded yet. Click &quot;Record Purchase Bill&quot; to add stock.
                  </td>
                </tr>
              ) : (
                purchases.map((p) => (
                  <tr key={p._id} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-mono font-semibold text-teal-700">
                      {p.purchaseNumber}
                    </td>
                    <td className="px-4 py-3 font-medium text-stone-800">{p.supplierName}</td>
                    <td className="px-4 py-3 text-stone-500">{p.supplierInvoiceNo || '-'}</td>
                    <td className="px-4 py-3 text-stone-600">
                      {p.items.map((i) => `${i.name} (${i.size}) x${i.qty}`).join(', ')}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">
                      {formatCurrency(p.totalAmount)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        {p.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-stone-500">{formatDateTime(p.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {suppliers.map((s) => (
            <div key={s._id} className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
              <h4 className="text-sm font-bold text-stone-900">{s.name}</h4>
              <p className="mt-1 text-xs text-stone-500">
                {s.contactPerson ? `Contact: ${s.contactPerson} • ` : ''}
                {s.phone}
              </p>
              {s.gstin && <p className="mt-1 font-mono text-xs text-stone-600">GSTIN: {s.gstin}</p>}
              {s.address && <p className="mt-1 text-xs text-stone-500">{s.address}</p>}
            </div>
          ))}
        </div>
      )}

      {/* Record Purchase Modal */}
      {showPurchaseForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="mb-4 text-base font-bold text-stone-900">
              Record Supplier Purchase (Auto-Increments Stock)
            </h3>
            <form onSubmit={handleCreatePurchase} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-stone-700">Supplier *</label>
                  <select
                    required
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  >
                    <option value="">-- Select --</option>
                    {suppliers.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-stone-700">
                    Supplier Invoice #
                  </label>
                  <input
                    value={supplierInvoiceNo}
                    onChange={(e) => setSupplierInvoiceNo(e.target.value)}
                    placeholder="e.g. SUP-902"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-stone-700">Payment Status</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  >
                    <option value="PAID">PAID</option>
                    <option value="PENDING">PENDING (Credit)</option>
                    <option value="PARTIAL">PARTIAL</option>
                  </select>
                </div>
              </div>

              {paymentStatus === 'PARTIAL' && (
                <div>
                  <label className="mb-1 block font-semibold text-stone-700">
                    Paid Amount Now (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    placeholder="Amount paid immediately; remaining goes to Supplier Khata"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2"
                  />
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-stone-700">Garments Received</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPurchaseItems([...purchaseItems, { garmentId: '', qty: 5, purchasePrice: 0 }])
                    }
                    className="font-semibold text-teal-600 hover:underline"
                  >
                    + Add Row
                  </button>
                </div>

                {purchaseItems.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-12 items-center gap-2">
                    <select
                      required
                      value={row.garmentId}
                      onChange={(e) => updatePurchaseRow(idx, 'garmentId', e.target.value)}
                      className="col-span-6 rounded-lg border border-stone-300 px-2.5 py-2"
                    >
                      <option value="">Select Garment SKU...</option>
                      {garments.map((g) => (
                        <option key={g._id} value={g._id}>
                          {g.name} ({g.size}/{g.color}) [{g.sku}]
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      required
                      value={row.qty}
                      onChange={(e) => updatePurchaseRow(idx, 'qty', e.target.value)}
                      placeholder="Qty"
                      className="col-span-2 rounded-lg border border-stone-300 px-2 py-2 text-right"
                    />
                    <input
                      type="number"
                      min="0"
                      required
                      value={row.purchasePrice}
                      onChange={(e) => updatePurchaseRow(idx, 'purchasePrice', e.target.value)}
                      placeholder="Cost ₹"
                      className="col-span-3 rounded-lg border border-stone-300 px-2 py-2 text-right"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPurchaseItems(purchaseItems.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 flex justify-center text-rose-500 hover:text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowPurchaseForm(false)}
                  className="rounded-lg border border-stone-200 px-4 py-2 font-semibold text-stone-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-5 py-2 font-semibold text-white hover:bg-teal-800"
                >
                  Save & Add Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Supplier Modal */}
      {showSupplierForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="mb-4 text-base font-bold text-stone-900">Add Garment Supplier</h3>
            <form onSubmit={handleCreateSupplier} className="space-y-3 text-xs">
              <input
                required
                placeholder="Supplier / Mill Name *"
                value={supplierForm.name}
                onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2"
              />
              <input
                placeholder="Contact Person"
                value={supplierForm.contactPerson}
                onChange={(e) => setSupplierForm({ ...supplierForm, contactPerson: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2"
              />
              <input
                required
                placeholder="Phone Number *"
                value={supplierForm.phone}
                onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2"
              />
              <input
                placeholder="GSTIN (Optional)"
                value={supplierForm.gstin}
                onChange={(e) => setSupplierForm({ ...supplierForm, gstin: e.target.value.toUpperCase() })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono"
              />
              <input
                placeholder="Address"
                value={supplierForm.address}
                onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })}
                className="w-full rounded-lg border border-stone-300 px-3 py-2"
              />
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowSupplierForm(false)}
                  className="rounded-lg border border-stone-200 px-4 py-2 font-semibold text-stone-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white hover:bg-teal-800"
                >
                  Save Supplier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
