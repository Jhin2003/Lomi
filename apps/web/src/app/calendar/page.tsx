'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Pencil, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Modal } from '@/components/ui/modal';
import { useAuth } from '@/context/auth-context';
import { ApiError, calendarApi } from '@/lib/api';
import type { CalendarEvent } from '@/lib/types';
import { cn } from '@/lib/utils';

type ViewMode = 'month' | 'week' | 'day';

const COLOR_OPTIONS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#ef4444'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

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
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [view, setView] = useState<ViewMode>('month');
  const [cursor, setCursor] = useState<Date>(() => new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    startTime: '',
    endTime: '',
    category: 'General',
    color: '#6366f1',
    allDay: false,
  });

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
    events.filter((ev) => {
      const start = new Date(ev.startTime);
      const end = new Date(ev.endTime);
      const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0);
      const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59);
      return start <= dayEnd && end >= dayStart;
    });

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
      color: '#6366f1',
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
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
              Schedule
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">Calendar</h1>
          </div>
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            <span>New Event</span>
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-surface-900 px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCursor(new Date())}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigate(1)}
              className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <h2 className="ml-2 text-sm font-semibold text-white sm:text-base">{headerTitle}</h2>
          </div>

          <div className="inline-flex rounded-xl border border-slate-800 bg-surface-950 p-1">
            {(['month', 'week', 'day'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition',
                  view === mode
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200',
                )}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Month View */}
        {view === 'month' && (
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-surface-900">
            <div className="grid grid-cols-7 border-b border-slate-800 bg-surface-950/60">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-2.5 text-center text-xs font-semibold uppercase tracking-wider text-slate-400"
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
                      'min-h-[104px] cursor-pointer border-b border-r border-slate-800/70 p-2 transition hover:bg-slate-800/30',
                      !inMonth && 'bg-surface-950/40 text-slate-600',
                    )}
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <span
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
                          isToday
                            ? 'bg-indigo-600 text-white'
                            : inMonth
                              ? 'text-slate-200'
                              : 'text-slate-600',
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
                          className="block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium text-white"
                          style={{ backgroundColor: `${ev.color || '#6366f1'}cc` }}
                        >
                          {ev.title}
                        </button>
                      ))}
                      {dayEvents.length > 3 && (
                        <p className="text-[10px] text-slate-400">+{dayEvents.length - 3} more</p>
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
          <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
            {weekDays.map((day) => {
              const isToday = sameDay(day, today);
              const dayEvents = eventsOnDay(day);
              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    'flex min-h-[260px] flex-col rounded-2xl border bg-surface-900 p-3',
                    isToday ? 'border-indigo-500/50' : 'border-slate-800',
                  )}
                >
                  <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
                    <div>
                      <p className="text-[11px] uppercase text-slate-400">
                        {WEEKDAYS[day.getDay()]}
                      </p>
                      <p className={cn('text-base font-bold', isToday ? 'text-indigo-400' : 'text-white')}>
                        {day.getDate()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCreateModal(day)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-2">
                    {dayEvents.length === 0 ? (
                      <p className="text-xs text-slate-600">No events</p>
                    ) : (
                      dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => openEditModal(ev)}
                          className="w-full rounded-xl border border-slate-800 bg-surface-950/70 p-2.5 text-left transition hover:border-slate-700"
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: ev.color }}
                            />
                            <p className="truncate text-xs font-semibold text-white">{ev.title}</p>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {ev.allDay
                              ? 'All day'
                              : new Date(ev.startTime).toLocaleTimeString('en-US', {
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })}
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
          <div className="rounded-2xl border border-slate-800 bg-surface-900 p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Day Agenda</h3>
              <button
                type="button"
                onClick={() => openCreateModal(cursor)}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                <Plus className="h-3.5 w-3.5" /> Add to this day
              </button>
            </div>
            {eventsOnDay(cursor).length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">
                Nothing scheduled for this day.
              </p>
            ) : (
              <div className="space-y-3">
                {eventsOnDay(cursor).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-surface-950/60 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className="mt-1 h-10 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: ev.color }}
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-white">{ev.title}</p>
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                            {ev.category}
                          </span>
                        </div>
                        {ev.description && (
                          <p className="mt-1 text-xs text-slate-400">{ev.description}</p>
                        )}
                        <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-slate-400">
                          <Clock className="h-3.5 w-3.5" />
                          {ev.allDay
                            ? 'All day'
                            : `${new Date(ev.startTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} – ${new Date(ev.endTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(ev)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(ev.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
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
        title={editing ? 'Edit Calendar Event' : 'Create Calendar Event'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Title</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Dentist Appointment"
              className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Start</label>
              <input
                type="datetime-local"
                required
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">End</label>
              <input
                type="datetime-local"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-slate-300">Category</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="Work, Personal, Health..."
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <label className="mt-5 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={form.allDay}
                onChange={(e) => setForm({ ...form, allDay: e.target.checked })}
                className="h-4 w-4 rounded border-slate-600 bg-surface-950 text-indigo-600"
              />
              <span>All-day</span>
            </label>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Color Tag</label>
            <div className="flex items-center gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm({ ...form, color: c })}
                  className={cn(
                    'h-7 w-7 rounded-full transition',
                    form.color === c && 'ring-2 ring-white ring-offset-2 ring-offset-surface-900',
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Description (optional)
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Meeting link, agenda, or notes..."
              className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            {editing ? (
              <button
                type="button"
                onClick={() => handleDelete(editing.id)}
                className="rounded-xl px-3 py-2 text-xs font-semibold text-red-400 hover:bg-red-500/10"
              >
                Delete Event
              </button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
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
