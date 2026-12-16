import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shirt, Lock, Mail, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@vastrahub.in');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#071B16] via-[#0F352C] to-[#132A24] p-4">
      <div className="w-full max-w-md rounded-3xl border border-emerald-900/40 bg-[#FAF8F5] p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-stone-950 shadow-md">
            <Shirt className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-stone-900">VastraHub POS</h1>
            <p className="text-xs font-medium text-stone-500">
              Garments Billing, Khata &amp; Stock Suite
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3 text-sm text-stone-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                placeholder="admin@vastrahub.in"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3 text-sm text-stone-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-700 to-emerald-700 py-3 text-sm font-bold text-white shadow-md shadow-teal-900/20 transition hover:from-teal-800 hover:to-emerald-800 disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign In to Dashboard'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-4 text-xs">
          <p className="mb-2.5 font-semibold text-stone-700">Quick Demo Accounts:</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setEmail('admin@vastrahub.in');
                setPassword('admin123');
              }}
              className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 font-semibold text-teal-800 transition hover:bg-teal-100"
            >
              Owner (Admin)
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail('cashier@vastrahub.in');
                setPassword('cashier123');
              }}
              className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 font-semibold text-stone-700 transition hover:bg-stone-100"
            >
              Staff (Cashier)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
