'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Calendar,
  Check,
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
import { cn, formatCurrency, formatDate, formatTime } from '@/lib/utils';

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
      <div className="space-y-8">
        {/* Clean Header */}
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl font-medium tracking-tight text-zinc-100">
              Welcome back, {user?.name?.split(' ')[0] || 'there'}
            </h1>
            <p className="mt-0.5 text-sm text-zinc-500">
              Your daily snapshot across finances, schedule, tasks, and habits.
            </p>
          </div>
          <p className="text-xs text-zinc-500 tabular-nums">
            {new Intl.DateTimeFormat('en-US', {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }).format(new Date())}
          </p>
        </div>

        {/* Finance Net Worth Summary */}
        <section className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#111113]">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <Wallet size={16} strokeWidth={1.5} className="text-zinc-400" />
                <span>Total Net Worth</span>
              </div>
              <p className="mt-1.5 text-3xl font-medium tracking-tight text-zinc-100 tabular-nums">
                {loading ? '—' : formatCurrency(data?.finance.totalNetWorth ?? 0)}
              </p>
            </div>
            <Link
              href="/finance"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/[0.14] hover:bg-white/[0.08]"
            >
              <span>Finance</span>
              <ArrowUpRight size={14} strokeWidth={1.5} />
            </Link>
          </div>

          <div className="grid grid-cols-1 divide-y divide-white/[0.06] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="px-5 py-4">
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <CreditCard size={15} strokeWidth={1.5} className="text-zinc-500" />
                <span>Accounts &amp; Cards</span>
              </div>
              <p className="mt-1.5 text-base font-medium text-zinc-100 tabular-nums">
                {loading ? '—' : formatCurrency(data?.finance.accountsCards.subtotal ?? 0)}
              </p>
              <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                {data?.finance.accountsCards.count ?? 0} tracked accounts
              </p>
            </div>

            <div className="px-5 py-4">
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <Gem size={15} strokeWidth={1.5} className="text-zinc-500" />
                <span>Physical Assets</span>
              </div>
              <p className="mt-1.5 text-base font-medium text-zinc-100 tabular-nums">
                {loading ? '—' : formatCurrency(data?.finance.physicalAssets.subtotal ?? 0)}
              </p>
              <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                {data?.finance.physicalAssets.count ?? 0} tangible items
              </p>
            </div>

            <div className="px-5 py-4">
              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <TrendingUp size={15} strokeWidth={1.5} className="text-zinc-500" />
                <span>Platform Investments</span>
              </div>
              <p className="mt-1.5 text-base font-medium text-zinc-100 tabular-nums">
                {loading ? '—' : formatCurrency(data?.finance.investments.subtotal ?? 0)}
              </p>
              <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                {data?.finance.investments.count ?? 0} holdings ·{' '}
                {data?.finance.investments.byPlatform.length ?? 0} platforms
              </p>
            </div>
          </div>
        </section>

        {/* 2-Column Flat Sections */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Tasks */}
          <section className="rounded-xl border border-white/[0.06] bg-[#111113]">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
              <div>
                <h2 className="text-sm font-medium text-zinc-100">Tasks &amp; Priorities</h2>
                <p className="text-xs text-zinc-500 tabular-nums">
                  {data?.tasks.completedCount ?? 0} of {data?.tasks.totalCount ?? 0} completed
                </p>
              </div>
              <Link href="/tasks" className="text-xs text-zinc-400 transition hover:text-zinc-100">
                View all →
              </Link>
            </div>

            {!data || data.tasks.items.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">No tasks yet.</p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {data.tasks.items.slice(0, 5).map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => toggleTask(task.id, task.completed)}
                    className="flex w-full items-center gap-3 px-5 py-3 text-left transition hover:bg-white/[0.03]"
                  >
                    {task.completed ? (
                      <CheckCircle2 size={16} strokeWidth={1.5} className="shrink-0 text-zinc-400" />
                    ) : (
                      <Circle size={16} strokeWidth={1.5} className="shrink-0 text-zinc-600" />
                    )}
                    <span
                      className={cn(
                        'flex-1 truncate text-sm',
                        task.completed ? 'text-zinc-500 line-through' : 'text-zinc-200',
                      )}
                    >
                      {task.title}
                    </span>
                    <span
                      className={cn(
                        'h-1.5 w-1.5 shrink-0 rounded-full',
                        task.priority === 'HIGH' && 'bg-red-400',
                        task.priority === 'MEDIUM' && 'bg-amber-400',
                        task.priority === 'LOW' && 'bg-zinc-600',
                      )}
                      title={task.priority}
                    />
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Upcoming Events */}
          <section className="rounded-xl border border-white/[0.06] bg-[#111113]">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Calendar size={16} strokeWidth={1.5} className="text-zinc-400" />
                <div>
                  <h2 className="text-sm font-medium text-zinc-100">Upcoming Events</h2>
                  <p className="text-xs text-zinc-500">Scheduled times</p>
                </div>
              </div>
              <Link
                href="/calendar"
                className="text-xs text-zinc-400 transition hover:text-zinc-100"
              >
                Calendar →
              </Link>
            </div>

            {!data || data.upcomingEvents.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">
                No upcoming events scheduled.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {data.upcomingEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-white/[0.03]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: ev.color || '#a1a1aa' }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-zinc-100">{ev.title}</p>
                        <p className="text-xs text-zinc-500">{ev.category}</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="text-xs font-medium text-zinc-200">
                        {ev.allDay ? 'All day' : formatTime(ev.startTime)}
                      </p>
                      <p className="text-[11px] text-zinc-500">{formatDate(ev.startTime)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Lifestyle */}
          <section className="rounded-xl border border-white/[0.06] bg-[#111113]">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <HeartPulse size={16} strokeWidth={1.5} className="text-zinc-400" />
                <div>
                  <h2 className="text-sm font-medium text-zinc-100">Lifestyle Habits</h2>
                  <p className="text-xs text-zinc-500 tabular-nums">
                    {data?.lifestyle.completedTodayCount ?? 0} of{' '}
                    {data?.lifestyle.totalHabitsCount ?? 0} today
                  </p>
                </div>
              </div>
              <Link
                href="/lifestyle"
                className="text-xs text-zinc-400 transition hover:text-zinc-100"
              >
                Lifestyle →
              </Link>
            </div>

            {data?.lifestyle.latestCheckIn && (
              <div className="flex flex-wrap items-center gap-4 border-b border-white/[0.06] bg-white/[0.02] px-5 py-2.5 text-xs text-zinc-400 tabular-nums">
                <span>
                  Mood <strong className="font-medium text-zinc-100">{data.lifestyle.latestCheckIn.mood}/5</strong>
                </span>
                <span>
                  Energy{' '}
                  <strong className="font-medium text-zinc-100">{data.lifestyle.latestCheckIn.energy}/5</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Moon size={13} strokeWidth={1.5} className="text-zinc-500" />
                  <strong className="font-medium text-zinc-100">
                    {data.lifestyle.latestCheckIn.sleepHours}h
                  </strong>
                </span>
              </div>
            )}

            {!data || data.lifestyle.habits.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">No habits created yet.</p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {data.lifestyle.habits.slice(0, 5).map((habit) => (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() => toggleHabit(habit.id)}
                    className="flex w-full items-center justify-between px-5 py-3 text-left transition hover:bg-white/[0.03]"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          'flex h-4 w-4 items-center justify-center rounded border transition',
                          habit.completedToday
                            ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                            : 'border-white/20 text-transparent',
                        )}
                      >
                        <Check size={11} strokeWidth={2.5} />
                      </span>
                      <span className="text-sm text-zinc-200">{habit.name}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-zinc-400 tabular-nums">
                      <Flame size={13} strokeWidth={1.5} className="text-zinc-500" />
                      {habit.streak}d
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Recent Notes */}
          <section className="rounded-xl border border-white/[0.06] bg-[#111113]">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <FileText size={16} strokeWidth={1.5} className="text-zinc-400" />
                <div>
                  <h2 className="text-sm font-medium text-zinc-100">Recent Notes</h2>
                  <p className="text-xs text-zinc-500">Pinned &amp; latest entries</p>
                </div>
              </div>
              <Link href="/notes" className="text-xs text-zinc-400 transition hover:text-zinc-100">
                All notes →
              </Link>
            </div>

            {!data || data.recentNotes.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">No notes yet.</p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {data.recentNotes.map((note) => (
                  <Link
                    key={note.id}
                    href={`/notes?note=${note.id}`}
                    className="block px-5 py-3 transition hover:bg-white/[0.03]"
                  >
                    <p className="truncate text-sm font-medium text-zinc-100">{note.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-zinc-500">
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
