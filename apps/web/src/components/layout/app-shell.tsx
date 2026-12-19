'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Calendar,
  CheckSquare,
  Command,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { useCalendarNotifications } from '@/hooks/use-calendar-notifications';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/finance', label: 'Finance', icon: Wallet },
  { href: '/calendar', label: 'Calendar', icon: Calendar },
  { href: '/tasks', label: 'Daily Tasks & Goals', icon: CheckSquare },
  { href: '/notes', label: 'Notes', icon: FileText },
  { href: '/mind-graph', label: 'Mind Graph', icon: Network },
  { href: '/lifestyle', label: 'Lifestyle', icon: HeartPulse },
  { href: '/tools', label: 'Tools', icon: Wrench },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Monitor today's calendar events globally across all sections
  useCalendarNotifications(Boolean(user));

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090B]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border border-zinc-600 border-t-zinc-100" />
          <p className="text-xs text-zinc-500">Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-white/[0.06] bg-[#09090B]">
      {/* Monochrome Brand */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-white/[0.06]">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-zinc-900 text-zinc-100">
            <Command size={16} strokeWidth={1.5} />
          </div>
          <div>
            <span className="text-sm font-semibold tracking-tight text-zinc-100">Lomi</span>
            <p className="text-[11px] leading-none text-zinc-500">Personal OS</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100 lg:hidden"
          aria-label="Close navigation"
        >
          <X size={16} strokeWidth={1.5} />
        </button>
      </div>

      {/* Flat Navigation */}
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-white/[0.08] text-zinc-100'
                  : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200',
              )}
            >
              <Icon
                size={16}
                strokeWidth={1.5}
                className={cn('shrink-0', active ? 'text-zinc-100' : 'text-zinc-500')}
              />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Borderless User Profile Footer */}
      <div className="border-t border-white/[0.06] px-3 py-3">
        <div className="flex items-center gap-2.5 px-1.5 py-1">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/[0.06] text-[11px] font-medium text-zinc-200">
            {initials || 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-zinc-100">{user.name}</p>
            <p className="truncate text-[11px] text-zinc-500">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="mt-1.5 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-100"
        >
          <LogOut size={14} strokeWidth={1.5} className="text-zinc-500" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#09090B] text-zinc-100">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-60">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-60">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Dynamic Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/[0.06] bg-[#09090B]/90 px-4 py-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
            aria-label="Open navigation"
          >
            <Menu size={16} strokeWidth={1.5} />
          </button>
          <span className="text-sm font-medium text-zinc-100">Lomi</span>
          <div className="w-7" />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
