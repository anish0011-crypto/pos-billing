import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { apiRequest } from '../utils/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function SettingsPage() {
  const { user, settings, setSettings } = useAuth();
  const [form, setForm] = useState({
    shopName: '',
    tagline: '',
    address: '',
    phone: '',
    email: '',
    gstin: '',
    invoicePrefix: 'VH',
    gstMode: 'inclusive',
    terms: '',
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (settings) {
      setForm({
        shopName: settings.shopName || '',
        tagline: settings.tagline || '',
        address: settings.address || '',
        phone: settings.phone || '',
        email: settings.email || '',
        gstin: settings.gstin || '',
        invoicePrefix: settings.invoicePrefix || 'VH',
        gstMode: settings.gstMode || 'inclusive',
        terms: settings.terms || '',
      });
    }
  }, [settings]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const updated = await apiRequest('/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setSettings(updated);
      setMessage('Shop settings saved successfully!');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const isAdmin = user?.role === 'admin';

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
      <h3 className="text-base font-bold text-stone-900">Garments Shop & Invoice Settings</h3>
      <p className="mt-1 text-xs text-stone-500">
        These details appear on your printed A4 Tax Invoices & 80mm thermal receipts.
      </p>

      {!isAdmin && (
        <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Only Admin users can modify shop settings.
        </div>
      )}
      {message && (
        <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
          {message}
        </div>
      )}
      {error && (
        <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="mt-5 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1 block font-semibold text-stone-700">Shop Name</label>
          <input
            disabled={!isAdmin}
            value={form.shopName}
            onChange={(e) => setForm({ ...form, shopName: e.target.value })}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 disabled:bg-stone-50"
          />
        </div>

        <div>
          <label className="mb-1 block font-semibold text-stone-700">Phone</label>
          <input
            disabled={!isAdmin}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 disabled:bg-stone-50"
          />
        </div>

        <div>
          <label className="mb-1 block font-semibold text-stone-700">Email</label>
          <input
            disabled={!isAdmin}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 disabled:bg-stone-50"
          />
        </div>

        <div>
          <label className="mb-1 block font-semibold text-stone-700">Shop GSTIN</label>
          <input
            disabled={!isAdmin}
            value={form.gstin}
            onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono disabled:bg-stone-50"
          />
        </div>

        <div>
          <label className="mb-1 block font-semibold text-stone-700">Invoice Number Prefix</label>
          <input
            disabled={!isAdmin}
            value={form.invoicePrefix}
            onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value.toUpperCase() })}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono disabled:bg-stone-50"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block font-semibold text-stone-700">Default GST Pricing Mode</label>
          <select
            disabled={!isAdmin}
            value={form.gstMode}
            onChange={(e) => setForm({ ...form, gstMode: e.target.value })}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 disabled:bg-stone-50"
          >
            <option value="inclusive">GST Inclusive (Standard Apparel MRP Retail)</option>
            <option value="exclusive">GST Exclusive (Add GST on top of Selling Price)</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block font-semibold text-stone-700">Shop Address</label>
          <textarea
            rows={2}
            disabled={!isAdmin}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 disabled:bg-stone-50"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block font-semibold text-stone-700">
            Invoice Terms & Conditions
          </label>
          <textarea
            rows={3}
            disabled={!isAdmin}
            value={form.terms}
            onChange={(e) => setForm({ ...form, terms: e.target.value })}
            className="w-full rounded-lg border border-stone-300 px-3 py-2 disabled:bg-stone-50"
          />
        </div>

        {isAdmin && (
          <div className="flex justify-end sm:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2.5 font-bold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
