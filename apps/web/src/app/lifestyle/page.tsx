'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Flame,
  Moon,
  Pencil,
  Plus,
  Smile,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Modal } from '@/components/ui/modal';
import { useAuth } from '@/context/auth-context';
import { ApiError, lifestyleApi } from '@/lib/api';
import type { DailyCheckIn, Habit } from '@/lib/types';
import { cn, todayISO } from '@/lib/utils';

const HABIT_COLORS = ['#10b981', '#6366f1', '#f59e0b', '#ec4899', '#06b6d4', '#8b5cf6'];

function last7Days(): string[] {
  const days: string[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    days.push(`${yyyy}-${mm}-${dd}`);
  }
  return days;
}

export default function LifestylePage() {
  const { user } = useAuth();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [checkIns, setCheckIns] = useState<DailyCheckIn[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Habit modal
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [habitForm, setHabitForm] = useState({
    name: '',
    description: '',
    color: '#10b981',
    targetPerWeek: '7',
  });

  // Daily Check-in form
  const [checkInDate, setCheckInDate] = useState(todayISO());
  const [mood, setMood] = useState(4);
  const [energy, setEnergy] = useState(4);
  const [sleepHours, setSleepHours] = useState('7.5');
  const [reflection, setReflection] = useState('');
  const [checkInSaved, setCheckInSaved] = useState(false);

  const loadLifestyle = useCallback(async () => {
    try {
      const [h, c] = await Promise.all([
        lifestyleApi.listHabits(),
        lifestyleApi.listCheckIns(),
      ]);
      setHabits(h);
      setCheckIns(c);

      const todayLog = c.find((entry) => entry.date === todayISO());
      if (todayLog) {
        setMood(todayLog.mood);
        setEnergy(todayLog.energy);
        setSleepHours(String(todayLog.sleepHours));
        setReflection(todayLog.reflection ?? '');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load lifestyle data');
    }
  }, []);

  useEffect(() => {
    if (user) loadLifestyle();
  }, [user, loadLifestyle]);

  const openCreateHabit = () => {
    setEditingHabit(null);
    setHabitForm({ name: '', description: '', color: '#10b981', targetPerWeek: '7' });
    setHabitModalOpen(true);
  };

  const openEditHabit = (habit: Habit) => {
    setEditingHabit(habit);
    setHabitForm({
      name: habit.name,
      description: habit.description ?? '',
      color: habit.color,
      targetPerWeek: String(habit.targetPerWeek),
    });
    setHabitModalOpen(true);
  };

  const saveHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: habitForm.name.trim(),
        description: habitForm.description.trim() || undefined,
        color: habitForm.color,
        targetPerWeek: Number(habitForm.targetPerWeek),
      };
      if (editingHabit) {
        await lifestyleApi.updateHabit(editingHabit.id, payload);
      } else {
        await lifestyleApi.createHabit(payload);
      }
      setHabitModalOpen(false);
      await loadLifestyle();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save habit');
    } finally {
      setSaving(false);
    }
  };

  const deleteHabit = async (id: string) => {
    await lifestyleApi.deleteHabit(id);
    await loadLifestyle();
  };

  const toggleHabit = async (id: string, date?: string) => {
    await lifestyleApi.toggleHabit(id, date);
    await loadLifestyle();
  };

  const saveCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setCheckInSaved(false);
    try {
      await lifestyleApi.upsertCheckIn({
        date: checkInDate,
        mood,
        energy,
        sleepHours: Number(sleepHours),
        reflection: reflection.trim() || undefined,
      });
      setCheckInSaved(true);
      await loadLifestyle();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save check-in');
    } finally {
      setSaving(false);
    }
  };

  const deleteCheckIn = async (id: string) => {
    await lifestyleApi.deleteCheckIn(id);
    await loadLifestyle();
  };

  const days = last7Days();

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Wellbeing & Consistency
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">Lifestyle</h1>
          </div>
          <button
            type="button"
            onClick={openCreateHabit}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" />
            <span>Add Habit</span>
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Daily Habit Tracker */}
          <section className="lg:col-span-7 rounded-2xl border border-slate-800 bg-surface-900 p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-white">Daily Habit Tracker</h2>
                <p className="text-xs text-slate-400">
                  {habits.filter((h) => h.completedToday).length} of {habits.length} completed today
                </p>
              </div>
              <span className="text-xs text-slate-500">Last 7 days</span>
            </div>

            {habits.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">
                No habits yet. Create habits like Workout, Reading, or Hydration.
              </p>
            ) : (
              <div className="space-y-3">
                {habits.map((habit) => (
                  <div
                    key={habit.id}
                    className="rounded-xl border border-slate-800/80 bg-surface-950/60 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleHabit(habit.id)}
                          className={cn(
                            'flex h-7 w-7 items-center justify-center rounded-lg border transition',
                            habit.completedToday
                              ? 'border-transparent text-white'
                              : 'border-slate-700 bg-surface-900 text-transparent hover:border-slate-500',
                          )}
                          style={habit.completedToday ? { backgroundColor: habit.color } : undefined}
                          aria-label="Toggle today's check-in"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <div>
                          <p className="text-sm font-semibold text-white">{habit.name}</p>
                          {habit.description && (
                            <p className="text-xs text-slate-400">{habit.description}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1 rounded-lg bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300">
                          <Flame className="h-3.5 w-3.5" />
                          <span>{habit.streak}d streak</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditHabit(habit)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteHabit(habit.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* 7-day strip */}
                    <div className="mt-3.5 flex items-center justify-between border-t border-slate-800/70 pt-3">
                      <span className="text-[11px] text-slate-500">
                        Best: {habit.longestStreak}d · Target {habit.targetPerWeek}x/wk
                      </span>
                      <div className="flex items-center gap-1.5">
                        {days.map((d) => {
                          const done = habit.recentDates.includes(d);
                          return (
                            <button
                              key={d}
                              type="button"
                              title={d}
                              onClick={() => toggleHabit(habit.id, d)}
                              className={cn(
                                'h-5 w-5 rounded-md border text-[9px] font-semibold transition',
                                done
                                  ? 'border-transparent text-white'
                                  : 'border-slate-700 bg-surface-900 text-slate-500 hover:border-slate-500',
                              )}
                              style={done ? { backgroundColor: habit.color } : undefined}
                            >
                              {d.slice(8)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Daily Check-In */}
          <section className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-slate-800 bg-surface-900 p-6">
              <div className="mb-4 flex items-center gap-2 border-b border-slate-800 pb-3">
                <Sparkles className="h-4 w-4 text-indigo-400" />
                <div>
                  <h2 className="text-lg font-semibold text-white">Daily Check-In</h2>
                  <p className="text-xs text-slate-400">Log mood, energy, sleep, and reflection</p>
                </div>
              </div>

              <form onSubmit={saveCheckIn} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Date</label>
                  <input
                    type="date"
                    value={checkInDate}
                    onChange={(e) => setCheckInDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Smile className="h-3.5 w-3.5 text-amber-400" /> Mood
                    </span>
                    <span className="font-semibold text-white">{mood} / 5</span>
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setMood(n)}
                        className={cn(
                          'rounded-xl border py-2 text-sm font-semibold transition',
                          mood === n
                            ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                            : 'border-slate-800 bg-surface-950 text-slate-400 hover:border-slate-700',
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Zap className="h-3.5 w-3.5 text-emerald-400" /> Energy Level
                    </span>
                    <span className="font-semibold text-white">{energy} / 5</span>
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setEnergy(n)}
                        className={cn(
                          'rounded-xl border py-2 text-sm font-semibold transition',
                          energy === n
                            ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                            : 'border-slate-800 bg-surface-950 text-slate-400 hover:border-slate-700',
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                    <Moon className="h-3.5 w-3.5 text-indigo-400" /> Sleep Hours
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="24"
                    required
                    value={sleepHours}
                    onChange={(e) => setSleepHours(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Daily Reflection
                  </label>
                  <textarea
                    rows={3}
                    value={reflection}
                    onChange={(e) => setReflection(e.target.value)}
                    placeholder="What went well today? What's one focus for tomorrow?"
                    className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between">
                  {checkInSaved ? (
                    <span className="text-xs font-medium text-emerald-400">Check-in saved!</span>
                  ) : (
                    <span />
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save Check-In'}
                  </button>
                </div>
              </form>
            </div>

            {/* Recent Check-Ins */}
            <div className="rounded-2xl border border-slate-800 bg-surface-900 p-5">
              <h3 className="mb-3 text-sm font-semibold text-white">Recent Check-Ins</h3>
              {checkIns.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500">No check-ins logged yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto">
                  {checkIns.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-slate-800/80 bg-surface-950/60 p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">{log.date}</span>
                        <div className="flex items-center gap-2 text-[11px] text-slate-300">
                          <span>Mood {log.mood}/5</span>
                          <span>·</span>
                          <span>Energy {log.energy}/5</span>
                          <span>·</span>
                          <span>{log.sleepHours}h</span>
                          <button
                            type="button"
                            onClick={() => deleteCheckIn(log.id)}
                            className="ml-1 text-slate-500 hover:text-red-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      {log.reflection && (
                        <p className="mt-1.5 text-xs text-slate-400">{log.reflection}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Habit Modal */}
      <Modal
        open={habitModalOpen}
        onClose={() => setHabitModalOpen(false)}
        title={editingHabit ? 'Edit Habit' : 'Create Habit'}
      >
        <form onSubmit={saveHabit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Habit Name</label>
            <input
              type="text"
              required
              value={habitForm.name}
              onChange={(e) => setHabitForm({ ...habitForm, name: e.target.value })}
              placeholder="e.g. Workout, Read 20 pages, Drink 2L water"
              className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Description (optional)
            </label>
            <input
              type="text"
              value={habitForm.description}
              onChange={(e) => setHabitForm({ ...habitForm, description: e.target.value })}
              placeholder="Short cue or goal"
              className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Weekly Target (days per week)
            </label>
            <input
              type="number"
              min="1"
              max="7"
              required
              value={habitForm.targetPerWeek}
              onChange={(e) => setHabitForm({ ...habitForm, targetPerWeek: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Accent Color</label>
            <div className="flex items-center gap-2">
              {HABIT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setHabitForm({ ...habitForm, color: c })}
                  className={cn(
                    'h-7 w-7 rounded-full transition',
                    habitForm.color === c &&
                      'ring-2 ring-white ring-offset-2 ring-offset-surface-900',
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setHabitModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingHabit ? 'Save Habit' : 'Create Habit'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
