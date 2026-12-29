'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { LayoutDashboard, Users, ArrowLeftRight, Settings, ChevronRight, LogOut, Home, ShieldAlert, ShieldCheck, History, Megaphone, Menu, X, Wifi, GraduationCap, PiggyBank, Repeat, Bell, Scale, Fingerprint, Gift, Search, Mail } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { useUnreadCount } from '@/hooks/useUnreadCount';
import { atLeast, staffLevel, type StaffLevel } from '@/lib/staff';

const NAV: { href: string; icon: typeof Users; label: string; min: StaffLevel }[] = [
  { href: '/admin',                icon: LayoutDashboard, label: 'Overview', min: 'finance' },
  { href: '/admin/search',         icon: Search,          label: 'Search', min: 'support' },
  { href: '/admin/notifications',  icon: Bell,            label: 'Notifications', min: 'support' },
  { href: '/admin/referrals',      icon: Gift,            label: 'Referrals & Bonuses', min: 'support' },
  { href: '/admin/duplicates',     icon: Fingerprint,     label: 'Shared IDs', min: 'support' },
  { href: '/admin/money',          icon: Scale,           label: 'Money Check', min: 'finance' },
  { href: '/admin/users',          icon: Users,           label: 'Users', min: 'support' },
  { href: '/admin/transactions',   icon: ArrowLeftRight,  label: 'Transactions', min: 'support' },
  { href: '/admin/savings',        icon: PiggyBank,       label: 'Savings', min: 'finance' },
  { href: '/admin/ajo',            icon: Repeat,          label: 'Ajo', min: 'support' },
  { href: '/admin/reconciliation', icon: ShieldAlert,     label: 'Reconciliation', min: 'finance' },
  { href: '/admin/kyc',            icon: ShieldCheck,     label: 'KYC Review', min: 'support' },
  { href: '/admin/data-plans',     icon: Wifi,            label: 'Data Plans', min: 'admin' },
  { href: '/admin/exam-plans',     icon: GraduationCap,   label: 'Exam Plans', min: 'admin' },
  { href: '/admin/email',          icon: Mail,            label: 'Email Users', min: 'admin' },
  { href: '/admin/announcements',  icon: Megaphone,       label: 'Announcements', min: 'admin' },
  { href: '/admin/audit-log',      icon: History,         label: 'Audit Log', min: 'admin' },
  { href: '/admin/settings',       icon: Settings,        label: 'Settings', min: 'admin' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router   = useRouter();
  const pathname = usePathname();
  const { user, _hasHydrated, clearAuth } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Collapse the mobile drawer whenever navigation actually happens.
  useEffect(() => { setSidebarOpen(false); }, [pathname]);

  const unread = useUnreadCount(!!staffLevel(user?.role));
  const visibleNav = NAV.filter((n) => atLeast(user?.role, n.min));
  const badge = unread > 99 ? '99+' : unread;

  useEffect(() => {
    if (!_hasHydrated) return;
    if (!user) { router.replace('/login'); return; }
    if (!staffLevel(user.role)) {
      router.replace('/home');
      return;
    }
    // Send staff away from a page their role can't use (e.g. support opening
    // the Overview, which shows revenue).
    const page = [...NAV].sort((a, b) => b.href.length - a.href.length)
      .find((n) => n.href === pathname || (n.href !== '/admin' && pathname.startsWith(n.href)));
    if (page && !atLeast(user.role, page.min)) {
      router.replace((NAV.find((n) => atLeast(user.role, n.min)) ?? NAV[1]).href);
    }
  }, [user, _hasHydrated, pathname, router]);

  if (!_hasHydrated || !user) return null;
  if (!staffLevel(user.role)) return null;

  return (
    // Pinned dark — the admin panel is always dark by design, not
    // theme-following. Routing through the shared tokens (instead of
    // hardcoded slate-*) still buys one thing: this `dark` class is the
    // SAME variable set the consumer dashboard's dark mode uses
    // (globals.css's dark values were deliberately matched to this exact
    // slate palette), so there's one source of truth for "what is surface
    // vs. canvas vs. ink" across the whole app, not two parallel palettes.
    <div className="dark min-h-screen bg-canvas flex">
      {/* Mobile top bar — sidebar is off-canvas below lg, this is what opens it */}
      <div className="lg:hidden fixed top-0 inset-x-0 z-30 flex items-center justify-between px-4 py-3 bg-surface border-b border-line">
        <button onClick={() => setSidebarOpen(true)} className="text-ink-muted hover:text-ink p-1 -ml-1">
          <Menu size={22} />
        </button>
        <div className="bg-white rounded-lg px-2 py-1">
          <Image src="/icons/wordmark.png" alt="Paycen" width={88} height={23} className="h-5 w-auto" />
        </div>
        <Link href="/admin/notifications" aria-label={`Notifications, ${unread} unread`} className="relative text-ink-muted hover:text-ink p-1 -mr-1">
          <Bell size={22} />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
              {badge}
            </span>
          )}
        </Link>
      </div>

      {/* Backdrop for the mobile drawer */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/60"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar — fixed overlay drawer on mobile, sticky in-flow on desktop */}
      <aside className={`w-60 shrink-0 h-screen fixed lg:sticky top-0 z-50 flex flex-col bg-surface border-r border-line transition-transform duration-200 lg:translate-x-0 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        {/* Logo */}
        <div className="px-5 py-5 border-b border-line flex items-center justify-between">
          <div>
            <div className="bg-white rounded-xl px-2.5 py-1.5 inline-block mb-1.5 shadow-sm">
              <Image src="/icons/wordmark.png" alt="Paycen" width={104} height={27} className="h-[26px] w-auto" />
            </div>
            <p className="text-ink-muted text-xs">Admin Panel</p>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-ink-muted hover:text-ink p-1">
            <X size={20} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleNav.map(({ href, icon: Icon, label }) => {
            const active = pathname === href || (href !== '/admin' && pathname.startsWith(href));
            return (
              <Link key={href} href={href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-brand-blue text-white shadow-lg shadow-blue-500/20'
                    : 'text-ink-muted hover:text-ink hover:bg-surface-2'
                }`}>
                <Icon size={17} />
                {label}
                {href === '/admin/notifications' && unread > 0 && (
                  <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center">
                    {badge}
                  </span>
                )}
                {active && !(href === '/admin/notifications' && unread > 0) && <ChevronRight size={14} className="ml-auto" />}
              </Link>
            );
          })}
        </nav>

        {/* Bottom actions */}
        <div className="px-3 py-4 border-t border-line space-y-1">
          <Link href="/home"
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-ink-muted hover:text-ink hover:bg-surface-2 transition-all">
            <Home size={17} />
            Main App
          </Link>
          <button onClick={() => { clearAuth(); router.push('/login'); }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-all">
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Content */}
      <main className="flex-1 min-h-screen overflow-y-auto pt-14 lg:pt-0 min-w-0">
        {children}
      </main>
    </div>
  );
}
