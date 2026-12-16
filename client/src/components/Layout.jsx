import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingBag,
  Shirt,
  Truck,
  ReceiptText,
  Settings,
  LogOut,
  Menu,
  X,
  BookOpen,
  CalendarClock,
  FileSpreadsheet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

const navItems = [
  { to: '/', label: 'Gateway / Dashboard', icon: LayoutDashboard },
  { to: '/billing', label: 'POS Billing', shortcut: 'Alt+B', icon: ShoppingBag },
  { to: '/khata', label: 'Party Khata (Udhaar)', shortcut: 'Alt+K', icon: BookOpen },
  { to: '/daybook', label: 'Day Book (Roznamcha)', shortcut: 'Alt+D', icon: CalendarClock },
  { to: '/inventory', label: 'Garment Stock', shortcut: 'Alt+I', icon: Shirt },
  { to: '/purchases', label: 'Purchases & Suppliers', shortcut: 'Alt+P', icon: Truck },
  { to: '/invoices', label: 'Invoices & Returns', icon: ReceiptText },
  { to: '/reports', label: 'GST & Profit Reports', shortcut: 'Alt+R', icon: FileSpreadsheet },
  { to: '/settings', label: 'Shop Settings', icon: Settings },
];

export default function Layout() {
  const { user, settings, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const activeNav = navItems.find((n) => n.to === location.pathname) || navItems[0];

  useEffect(() => {
    function handleKeyDown(e) {
      if (!e.altKey) return;
      const key = e.key.toLowerCase();
      const map = {
        b: '/billing',
        k: '/khata',
        d: '/daybook',
        i: '/inventory',
        p: '/purchases',
        r: '/reports',
        h: '/',
      };
      if (map[key]) {
        e.preventDefault();
        navigate(map[key]);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-[#0B241E] text-stone-100">
      <div className="flex items-center gap-3 border-b border-emerald-900/70 px-5 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-stone-950 shadow-md">
          <Shirt className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h1 className="font-display truncate text-base font-bold tracking-tight text-white">
            {settings?.shopName || 'VastraHub'}
          </h1>
          <p className="text-[11px] font-medium text-emerald-300/80">Garments Billing & Khata</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-emerald-950/40'
                    : 'text-stone-300 hover:bg-emerald-950/70 hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.shortcut && (
                <span className="hidden rounded-md bg-emerald-950/90 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300/90 xl:inline-block">
                  {item.shortcut}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-emerald-900/70 p-4">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400/15 text-sm font-bold text-amber-300 ring-1 ring-amber-400/30">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
            <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-300/80">
              {user?.role}
            </p>
          </div>
        </div>
        <button
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-800/80 bg-emerald-950/60 px-3 py-2 text-xs font-semibold text-stone-200 transition hover:bg-emerald-900/70 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#FAF8F5]">
      <aside className="hidden w-64 shrink-0 lg:block">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-stone-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-xs">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1 text-stone-300 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-stone-200/90 bg-white/90 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h2 className="font-display text-base font-bold text-stone-800">{activeNav.label}</h2>
          </div>

          <div className="flex items-center gap-2 text-xs text-stone-500">
            <span className="hidden rounded-full border border-teal-200 bg-teal-50 px-3 py-1 font-semibold text-teal-800 sm:inline-block">
              GST: {settings?.gstMode === 'exclusive' ? 'Exclusive' : 'Inclusive (MRP)'}
            </span>
            {settings?.gstin && (
              <span className="hidden rounded-full border border-stone-200 bg-stone-100 px-3 py-1 font-mono text-stone-700 md:inline-block">
                GSTIN: {settings.gstin}
              </span>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
