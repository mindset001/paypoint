'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Wallet, Grid3X3, History, User } from 'lucide-react';
import { cn } from '@/lib/cn';

const navItems = [
  { href: '/home', label: 'Home', icon: Home },
  { href: '/wallet', label: 'Wallet', icon: Wallet },
  { href: '/services', label: 'Services', icon: Grid3X3 },
  { href: '/transactions', label: 'History', icon: History },
  { href: '/profile', label: 'Profile', icon: User },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-surface/95 backdrop-blur border-t border-line shadow-[0_-8px_30px_rgba(15,23,42,0.06)] pb-safe">
      <div className="flex px-1">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/');
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex-1 flex flex-col items-center py-2 gap-0.5 transition-colors',
                active ? 'text-brand-blue' : 'text-ink-muted hover:text-ink'
              )}
            >
              <span className={cn('flex items-center justify-center w-14 h-8 rounded-full transition-colors', active && 'bg-blue-100 dark:bg-blue-500/20')}>
                <Icon size={22} strokeWidth={active ? 2.5 : 1.8} />
              </span>
              <span className={cn('text-xs', active ? 'font-bold' : 'font-medium')}>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
