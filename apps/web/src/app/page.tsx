'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Circle,
  CreditCard,
  FileText,
  Flame,
  Gem,
  HeartPulse,
  Moon,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useAuth } from '@/context/auth-context';
import { dashboardApi, lifestyleApi, tasksApi } from '@/lib/api';
import type { DashboardOverview } from '@/lib/types';
import { cn, formatCurrency, formatDateTime } from '@/lib/utils';

export default function OverviewPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    try {
      const res = await dashboardApi.overview();
      setData(res);
    } catch (err) {
      console.error('Failed to load overview:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) loadOverview();
  }, [user, loadOverview]);

  const toggleTask = async (id: string, completed: boolean) => {
    await tasksApi.updateTask(id, { completed: !completed });
    loadOverview();
  };

  const toggleHabit = async (id: string) => {
    await lifestyleApi.toggleHabit(id);
    loadOverview();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Greeting */}
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
              Personal OS Overview
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
              Welcome back, {user?.name?.split(' ')[0] || 'there'}
            </h1>
          </div>
          <p className="text-sm text-slate-400">
            {new Intl.DateTimeFormat('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            }).format(new Date())}
          </p>
        </div>

        {/* Finance Hero Summary */}
        <section className="rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-indigo-950/70 via-surface-900 to-surface-900 p-6 shadow-lg">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-indigo-300">
                <Wallet className="h-4 w-4" />
                <span>Total Net Worth</span>
              </div>
              <p className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                {loading ? '—' : formatCurrency(data?.finance.totalNetWorth ?? 0)}
              </p>
            </div>
            <Link
              href="/finance"
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-300 transition hover:bg-indigo-500/20"
            >
              <span>Open Finance</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-800/90 bg-surface-950/60 p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <CreditCard className="h-3.5 w-3.5 text-sky-400" />
                <span>Accounts & Cards</span>
              </div>
              <p className="mt-1.5 text-lg font-semibold text-white">
                {loading ? '—' : formatCurrency(data?.finance.accountsCards.subtotal ?? 0)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {data?.finance.accountsCards.count ?? 0} tracked accounts
              </p>
            </div>

            <div className="rounded-xl border border-slate-800/90 bg-surface-950/60 p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Gem className="h-3.5 w-3.5 text-emerald-400" />
                <span>Physical Assets</span>
              </div>
              <p className="mt-1.5 text-lg font-semibold text-white">
                {loading ? '—' : formatCurrency(data?.finance.physicalAssets.subtotal ?? 0)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {data?.finance.physicalAssets.count ?? 0} tangible items
              </p>
            </div>

            <div className="rounded-xl border border-slate-800/90 bg-surface-950/60 p-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <TrendingUp className="h-3.5 w-3.5 text-violet-400" />
                <span>Platform Investments</span>
              </div>
              <p className="mt-1.5 text-lg font-semibold text-white">
                {loading ? '—' : formatCurrency(data?.finance.investments.subtotal ?? 0)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {data?.finance.investments.count ?? 0} holdings across{' '}
                {data?.finance.investments.byPlatform.length ?? 0} platforms
              </p>
            </div>
          </div>
        </section>

        {/* Main 2-Column Widgets */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Today's Tasks */}
          <section className="rounded-2xl border border-slate-800 bg-surface-900 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">Tasks & Priorities</h2>
                <p className="text-xs text-slate-400">
                  {data?.tasks.completedCount ?? 0} of {data?.tasks.totalCount ?? 0} completed
                </p>
              </div>
              <Link
                href="/tasks"
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                View all →
              </Link>
            </div>

            {!data || data.tasks.items.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No tasks yet. Add your daily priorities in Tasks & Goals.
              </p>
            ) : (
              <div className="space-y-2">
                {data.tasks.items.slice(0, 5).map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => toggleTask(task.id, task.completed)}
                    className="flex w-full items-center gap-3 rounded-xl border border-slate-800/80 bg-surface-950/50 px-3.5 py-2.5 text-left transition hover:border-slate-700"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-slate-500" />
                    )}
                    <span
                      className={cn(
                        'flex-1 truncate text-sm',
                        task.completed ? 'text-slate-500 line-through' : 'text-slate-200',
                      )}
                    >
                      {task.title}
                    </span>
                    <span
                      className={cn(
                        'rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase',
                        task.priority === 'HIGH' && 'bg-red-500/15 text-red-300',
                        task.priority === 'MEDIUM' && 'bg-amber-500/15 text-amber-300',
                        task.priority === 'LOW' && 'bg-slate-700/70 text-slate-300',
                      )}
                    >
                      {task.priority}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Upcoming Calendar Events */}
          <section className="rounded-2xl border border-slate-800 bg-surface-900 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-indigo-400" />
                <div>
                  <h2 className="text-base font-semibold text-white">Upcoming Events</h2>
                  <p className="text-xs text-slate-400">Next items on your schedule</p>
                </div>
              </div>
              <Link
                href="/calendar"
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                Open calendar →
              </Link>
            </div>

            {!data || data.upcomingEvents.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No upcoming events scheduled.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.upcomingEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center gap-3 rounded-xl border border-slate-800/80 bg-surface-950/50 p-3"
                  >
                    <span
                      className="h-8 w-1 rounded-full shrink-0"
                      style={{ backgroundColor: ev.color || '#6366f1' }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{ev.title}</p>
                      <p className="text-xs text-slate-400">
                        {ev.allDay ? 'All day' : formatDateTime(ev.startTime)} · {ev.category}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Lifestyle & Daily Habits */}
          <section className="rounded-2xl border border-slate-800 bg-surface-900 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HeartPulse className="h-4 w-4 text-emerald-400" />
                <div>
                  <h2 className="text-base font-semibold text-white">Lifestyle Habits</h2>
                  <p className="text-xs text-slate-400">
                    {data?.lifestyle.completedTodayCount ?? 0} of{' '}
                    {data?.lifestyle.totalHabitsCount ?? 0} checked in today
                  </p>
                </div>
              </div>
              <Link
                href="/lifestyle"
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                Lifestyle →
              </Link>
            </div>

            {data?.lifestyle.latestCheckIn && (
              <div className="mb-3 flex flex-wrap items-center gap-4 rounded-xl border border-slate-800 bg-surface-950/60 px-3.5 py-2.5 text-xs text-slate-300">
                <span>
                  Mood: <strong className="text-white">{data.lifestyle.latestCheckIn.mood}/5</strong>
                </span>
                <span>
                  Energy:{' '}
                  <strong className="text-white">{data.lifestyle.latestCheckIn.energy}/5</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Moon className="h-3.5 w-3.5 text-indigo-400" />
                  <strong className="text-white">{data.lifestyle.latestCheckIn.sleepHours}h</strong>
                </span>
              </div>
            )}

            {!data || data.lifestyle.habits.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No habits created yet. Start building streaks in Lifestyle.
              </p>
            ) : (
              <div className="space-y-2">
                {data.lifestyle.habits.slice(0, 5).map((habit) => (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() => toggleHabit(habit.id)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-800/80 bg-surface-950/50 px-3.5 py-2.5 text-left transition hover:border-slate-700"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          'flex h-5 w-5 items-center justify-center rounded-md border text-xs',
                          habit.completedToday
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                            : 'border-slate-600 text-transparent',
                        )}
                      >
                        ✓
                      </span>
                      <span className="text-sm font-medium text-slate-200">{habit.name}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-400">
                      <Flame className="h-3.5 w-3.5" />
                      {habit.streak}d
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Pinned & Recent Notes */}
          <section className="rounded-2xl border border-slate-800 bg-surface-900 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-amber-400" />
                <div>
                  <h2 className="text-base font-semibold text-white">Recent Notes</h2>
                  <p className="text-xs text-slate-400">Pinned thoughts & quick references</p>
                </div>
              </div>
              <Link
                href="/notes"
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                All notes →
              </Link>
            </div>

            {!data || data.recentNotes.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No notes yet. Capture your ideas in Notes.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {data.recentNotes.map((note) => (
                  <Link
                    key={note.id}
                    href="/notes"
                    className="rounded-xl border border-slate-800/80 bg-surface-950/50 p-3.5 transition hover:border-slate-700"
                  >
                    <p className="truncate text-sm font-semibold text-white">{note.title}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {note.body || 'Empty note'}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
