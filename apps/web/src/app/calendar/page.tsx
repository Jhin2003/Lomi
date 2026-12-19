'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Modal } from '@/components/ui/modal';
import { useAuth } from '@/context/auth-context';
import { useToast } from '@/context/toast-context';
import {
  type BrowserNotificationPermission,
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
} from '@/hooks/use-calendar-notifications';
import { ApiError, calendarApi } from '@/lib/api';
import type { CalendarEvent } from '@/lib/types';
import { cn, formatTime } from '@/lib/utils';

type ViewMode = 'month' | 'week' | 'day';

const DOT_COLORS = ['#a1a1aa', '#10b981', '#f59e0b', '#38bdf8', '#f43f5e', '#a78bfa'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const INPUT_CLASS =
  'w-full rounded-lg border border-white/[0.08] bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 transition hover:border-white/[0.14] focus:border-white/[0.24] focus:outline-none';

function toLocalDateTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export default function CalendarPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [view, setView] = useState<ViewMode>('month');
  const [cursor, setCursor] = useState<Date>(() => new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notifPerm, setNotifPerm] = useState<BrowserNotificationPermission>('default');

  const [form, setForm] = useState({
    title: '',
    description: '',
    startTime: '',
    endTime: '',
    category: 'General',
    color: '#a1a1aa',
    allDay: false,
  });

  useEffect(() => {
    setNotifPerm(getBrowserNotificationPermission());
  }, []);

  const handleEnableNotifications = async () => {
    const result = await requestBrowserNotificationPermission();
    setNotifPerm(result);
    if (result === 'granted') {
      pushToast({
        title: 'Calendar reminders enabled',
        description: 'You will be alerted 30 minutes before and at exact event start times.',
      });
    } else if (result === 'denied') {
      pushToast({
        title: 'Browser notifications blocked',
        description: 'In-app toast reminders will still appear automatically.',
      });
    }
  };

  const loadEvents = useCallback(async () => {
    try {
      const list = await calendarApi.listEvents();
      setEvents(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load events');
    }
  }, []);

  useEffect(() => {
    if (user) loadEvents();
  }, [user, loadEvents]);

  const navigate = (dir: -1 | 1) => {
    const next = new Date(cursor);
    if (view === 'month') next.setMonth(next.getMonth() + dir);
    else if (view === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setDate(next.getDate() + dir);
    setCursor(next);
  };

  const monthDays = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 42 }, (_, idx) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + idx);
      return d;
    });
  }, [cursor]);

  const weekDays = useMemo(() => {
    const start = new Date(cursor);
    start.setDate(cursor.getDate() - cursor.getDay());
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(start);
      d.setDate(start.getDate() + idx);
      return d;
    });
  }, [cursor]);

  const eventsOnDay = (day: Date) =>
    events
      .filter((ev) => {
        const start = new Date(ev.startTime);
        const end = new Date(ev.endTime);
        const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0);
        const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59);
        return start <= dayEnd && end >= dayStart;
      })
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const openCreateModal = (date?: Date) => {
    const base = date ? new Date(date) : new Date(cursor);
    base.setHours(9, 0, 0, 0);
    const end = new Date(base);
    end.setHours(10, 0, 0, 0);
    setEditing(null);
    setForm({
      title: '',
      description: '',
      startTime: toLocalDateTimeInput(base),
      endTime: toLocalDateTimeInput(end),
      category: 'General',
      color: '#a1a1aa',
      allDay: false,
    });
    setModalOpen(true);
  };

  const openEditModal = (ev: CalendarEvent) => {
    setEditing(ev);
    setForm({
      title: ev.title,
      description: ev.description ?? '',
      startTime: toLocalDateTimeInput(new Date(ev.startTime)),
      endTime: toLocalDateTimeInput(new Date(ev.endTime)),
      category: ev.category,
      color: ev.color,
      allDay: ev.allDay,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        startTime: new Date(form.startTime).toISOString(),
        endTime: new Date(form.endTime).toISOString(),
        category: form.category.trim() || 'General',
        color: form.color,
        allDay: form.allDay,
      };
      if (editing) {
        await calendarApi.updateEvent(editing.id, payload);
      } else {
        await calendarApi.createEvent(payload);
      }
      setModalOpen(false);
      await loadEvents();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save event');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await calendarApi.deleteEvent(id);
    setModalOpen(false);
    await loadEvents();
  };

  const headerTitle = useMemo(() => {
    if (view === 'month') {
      return cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    if (view === 'week') {
      const start = weekDays[0];
      const end = weekDays[6];
      return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    return cursor.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, [cursor, view, weekDays]);

  const today = new Date();

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-medium tracking-tight text-zinc-100">Calendar</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Schedule events with 30-minute advance and start-time alerts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {notifPerm === 'granted' ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-[#111113] px-3 py-1.5 text-xs text-zinc-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>Alerts active</span>
              </span>
            ) : notifPerm !== 'unsupported' ? (
              <button
                type="button"
                onClick={handleEnableNotifications}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#111113] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/[0.14] hover:text-zinc-100"
              >
                {notifPerm === 'denied' ? (
                  <BellOff size={15} strokeWidth={1.5} className="text-zinc-500" />
                ) : (
                  <Bell size={15} strokeWidth={1.5} className="text-zinc-400" />
                )}
                <span>{notifPerm === 'denied' ? 'In-app alerts only' : 'Enable notifications'}</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-white"
            >
              <Plus size={15} strokeWidth={1.75} />
              <span>New Event</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#111113] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-md border border-white/[0.08] p-1.5 text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-100"
              aria-label="Previous"
            >
              <ChevronLeft size={15} strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => setCursor(new Date())}
              className="rounded-md border border-white/[0.08] px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.04] hover:text-zinc-100"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigate(1)}
              className="rounded-md border border-white/[0.08] p-1.5 text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-100"
              aria-label="Next"
            >
              <ChevronRight size={15} strokeWidth={1.5} />
            </button>
            <h2 className="ml-2 text-sm font-medium text-zinc-100 tabular-nums">{headerTitle}</h2>
          </div>

          <div className="inline-flex rounded-lg border border-white/[0.06] bg-zinc-950 p-0.5">
            {(['month', 'week', 'day'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                className={cn(
                  'rounded-md px-3 py-1 text-xs font-medium capitalize transition',
                  view === mode
                    ? 'bg-white/[0.08] text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-200',
                )}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Month View */}
        {view === 'month' && (
          <div className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#111113]">
            <div className="grid grid-cols-7 border-b border-white/[0.06] bg-zinc-950/60">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-2 text-center text-[11px] font-medium text-zinc-500"
                >
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthDays.map((day, idx) => {
                const inMonth = day.getMonth() === cursor.getMonth();
                const isToday = sameDay(day, today);
                const dayEvents = eventsOnDay(day);
                return (
                  <div
                    key={idx}
                    onClick={() => openCreateModal(day)}
                    className={cn(
                      'min-h-[112px] cursor-pointer border-b border-r border-white/[0.05] p-2 transition hover:bg-white/[0.02]',
                      !inMonth && 'bg-zinc-950/40',
                    )}
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <span
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-md text-xs font-medium tabular-nums',
                          isToday
                            ? 'bg-zinc-100 text-zinc-950'
                            : inMonth
                              ? 'text-zinc-300'
                              : 'text-zinc-600',
                        )}
                      >
                        {day.getDate()}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(ev);
                          }}
                          className="flex w-full items-center gap-1.5 rounded-md bg-white/[0.05] px-1.5 py-1 text-left transition hover:bg-white/[0.1]"
                        >
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: ev.color || '#a1a1aa' }}
                          />
                          <span className="shrink-0 text-[10px] text-zinc-400 tabular-nums">
                            {ev.allDay ? 'All day' : formatTime(ev.startTime)}
                          </span>
                          <span className="truncate text-[11px] font-medium text-zinc-200">
                            {ev.title}
                          </span>
                        </button>
                      ))}
                      {dayEvents.length > 3 && (
                        <p className="px-1 text-[10px] text-zinc-500 tabular-nums">
                          +{dayEvents.length - 3} more
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Week View */}
        {view === 'week' && (
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.06] md:grid-cols-7">
            {weekDays.map((day) => {
              const isToday = sameDay(day, today);
              const dayEvents = eventsOnDay(day);
              return (
                <div
                  key={day.toISOString()}
                  className="flex min-h-[280px] flex-col bg-[#111113] p-3"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-white/[0.06] pb-2">
                    <div>
                      <p className="text-[11px] text-zinc-500">{WEEKDAYS[day.getDay()]}</p>
                      <p
                        className={cn(
                          'mt-0.5 text-sm font-medium tabular-nums',
                          isToday ? 'text-zinc-100' : 'text-zinc-400',
                        )}
                      >
                        {day.getDate()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCreateModal(day)}
                      className="rounded-md p-1 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-100"
                      aria-label="Add event"
                    >
                      <Plus size={14} strokeWidth={1.5} />
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {dayEvents.length === 0 ? (
                      <p className="text-xs text-zinc-600">No events</p>
                    ) : (
                      dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => openEditModal(ev)}
                          className="w-full rounded-lg border border-white/[0.06] bg-zinc-950/70 p-2 text-left transition hover:border-white/[0.12] hover:bg-white/[0.03]"
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: ev.color || '#a1a1aa' }}
                            />
                            <p className="truncate text-xs font-medium text-zinc-100">{ev.title}</p>
                          </div>
                          <p className="mt-1 text-[11px] text-zinc-500 tabular-nums">
                            {ev.allDay
                              ? 'All day'
                              : `${formatTime(ev.startTime)} – ${formatTime(ev.endTime)}`}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Day Agenda View */}
        {view === 'day' && (
          <div className="rounded-xl border border-white/[0.06] bg-[#111113]">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
              <h3 className="text-sm font-medium text-zinc-100">Day Agenda</h3>
              <button
                type="button"
                onClick={() => openCreateModal(cursor)}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 transition hover:text-zinc-100"
              >
                <Plus size={14} strokeWidth={1.5} />
                <span>Add to day</span>
              </button>
            </div>
            {eventsOnDay(cursor).length === 0 ? (
              <p className="py-12 text-center text-sm text-zinc-500">
                Nothing scheduled for this day.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {eventsOnDay(cursor).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-white/[0.03]"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: ev.color || '#a1a1aa' }}
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-zinc-100">{ev.title}</p>
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                            {ev.category}
                          </span>
                        </div>
                        {ev.description && (
                          <p className="mt-0.5 text-xs text-zinc-500">{ev.description}</p>
                        )}
                        <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-zinc-400 tabular-nums">
                          <Clock size={13} strokeWidth={1.5} className="text-zinc-500" />
                          {ev.allDay
                            ? 'All day'
                            : `${formatTime(ev.startTime)} – ${formatTime(ev.endTime)}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(ev)}
                        className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-100"
                        aria-label="Edit event"
                      >
                        <Pencil size={15} strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(ev.id)}
                        className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-red-400"
                        aria-label="Delete event"
                      >
                        <Trash2 size={15} strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Event Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Event' : 'New Event'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">Title</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Portfolio Review"
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Start</label>
              <input
                type="datetime-local"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">End</label>
              <input
                type="datetime-local"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex-1">
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Category</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="Work, Personal, Health..."
                className={INPUT_CLASS}
              />
            </div>
            <label className="mt-5 inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
              <input
                type="checkbox"
                checked={form.allDay}
                onChange={(e) => setForm({ ...form, allDay: e.target.checked })}
                className="h-4 w-4 rounded border-white/20 bg-zinc-950 accent-zinc-100"
              />
              <span>All-day</span>
            </label>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">Indicator Dot</label>
            <div className="flex items-center gap-2.5">
              {DOT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm({ ...form, color: c })}
                  className={cn(
                    'flex h-7 w-7 items-center justify-center rounded-md border transition',
                    form.color === c
                      ? 'border-white/30 bg-white/[0.08]'
                      : 'border-white/[0.06] bg-zinc-950 hover:border-white/[0.14]',
                  )}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c }} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Description (optional)
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Location, link, or notes..."
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            {editing ? (
              <button
                type="button"
                onClick={() => handleDelete(editing.id)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-red-400 transition hover:bg-red-500/10"
              >
                Delete
              </button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg px-3.5 py-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:opacity-60"
              >
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Event'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
