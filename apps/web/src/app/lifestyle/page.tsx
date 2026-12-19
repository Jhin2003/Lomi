'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Flame, Moon, Pencil, Plus, Smile, Trash2, Zap } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Modal } from '@/components/ui/modal';
import { useAuth } from '@/context/auth-context';
import { ApiError, lifestyleApi } from '@/lib/api';
import type { DailyCheckIn, Habit } from '@/lib/types';
import { cn, todayISO } from '@/lib/utils';

const HABIT_DOT_COLORS = ['#e4e4e7', '#10b981', '#f59e0b', '#38bdf8', '#f43f5e', '#a78bfa'];

const INPUT_CLASS =
  'w-full rounded-lg border border-white/[0.08] bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 transition hover:border-white/[0.14] focus:border-white/[0.24] focus:outline-none';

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

  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [habitForm, setHabitForm] = useState({
    name: '',
    description: '',
    color: '#e4e4e7',
    targetPerWeek: '7',
  });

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
    setHabitForm({ name: '', description: '', color: '#e4e4e7', targetPerWeek: '7' });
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
            <h1 className="text-xl font-medium tracking-tight text-zinc-100">Lifestyle</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Daily recurring habits, streak tracking, and reflection logs.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateHabit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-white"
          >
            <Plus size={15} strokeWidth={1.75} />
            <span>Add Habit</span>
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Flat Daily Habit Tracker */}
          <section className="rounded-xl border border-white/[0.06] bg-[#111113] lg:col-span-7">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
              <div>
                <h2 className="text-sm font-medium text-zinc-100">Daily Habit Tracker</h2>
                <p className="text-xs text-zinc-500 tabular-nums">
                  {habits.filter((h) => h.completedToday).length} of {habits.length} completed today
                </p>
              </div>
              <span className="text-xs text-zinc-500">Last 7 days</span>
            </div>

            {habits.length === 0 ? (
              <p className="py-12 text-center text-sm text-zinc-500">
                No habits yet. Create habits like Workout, Reading, or Hydration.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {habits.map((habit) => (
                  <div
                    key={habit.id}
                    className="px-5 py-4 transition hover:bg-white/[0.03]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleHabit(habit.id)}
                          className={cn(
                            'flex h-5 w-5 items-center justify-center rounded-md border transition',
                            habit.completedToday
                              ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                              : 'border-white/20 bg-transparent text-transparent hover:border-white/40',
                          )}
                          aria-label="Toggle today's check-in"
                        >
                          <Check size={12} strokeWidth={2.5} />
                        </button>
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: habit.color || '#e4e4e7' }}
                            />
                            <p className="text-sm font-medium text-zinc-100">{habit.name}</p>
                          </div>
                          {habit.description && (
                            <p className="mt-0.5 text-xs text-zinc-500">{habit.description}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-2 py-0.5 text-xs font-medium text-zinc-300 tabular-nums">
                          <Flame size={12} strokeWidth={1.5} className="text-zinc-400" />
                          {habit.streak}d
                        </span>
                        <button
                          type="button"
                          onClick={() => openEditHabit(habit)}
                          className="rounded-md p-1 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-100"
                          aria-label="Edit habit"
                        >
                          <Pencil size={14} strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteHabit(habit.id)}
                          className="rounded-md p-1 text-zinc-500 transition hover:bg-white/[0.06] hover:text-red-400"
                          aria-label="Delete habit"
                        >
                          <Trash2 size={14} strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>

                    {/* Compact 20px flat squares */}
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-[11px] text-zinc-500 tabular-nums">
                        Best {habit.longestStreak}d · {habit.targetPerWeek}x/wk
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
                                'flex h-5 w-5 items-center justify-center rounded-[5px] text-[10px] font-medium tabular-nums transition',
                                done
                                  ? 'bg-zinc-100 text-zinc-950'
                                  : 'bg-white/[0.05] text-zinc-500 hover:bg-white/[0.1]',
                              )}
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
          <section className="space-y-6 lg:col-span-5">
            <div className="rounded-xl border border-white/[0.06] bg-[#111113] p-5">
              <div className="mb-4 border-b border-white/[0.06] pb-3">
                <h2 className="text-sm font-medium text-zinc-100">Daily Check-In</h2>
                <p className="text-xs text-zinc-500">Mood, energy, sleep, and reflection</p>
              </div>

              <form onSubmit={saveCheckIn} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-400">Date</label>
                  <input
                    type="date"
                    value={checkInDate}
                    onChange={(e) => setCheckInDate(e.target.value)}
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>

                <div>
                  <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Smile size={14} strokeWidth={1.5} className="text-zinc-500" /> Mood
                    </span>
                    <span className="text-zinc-200 tabular-nums">{mood} / 5</span>
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setMood(n)}
                        className={cn(
                          'rounded-md py-1.5 text-xs font-medium tabular-nums transition',
                          mood === n
                            ? 'bg-white/[0.08] text-zinc-100'
                            : 'bg-zinc-950 text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200',
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Zap size={14} strokeWidth={1.5} className="text-zinc-500" /> Energy
                    </span>
                    <span className="text-zinc-200 tabular-nums">{energy} / 5</span>
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setEnergy(n)}
                        className={cn(
                          'rounded-md py-1.5 text-xs font-medium tabular-nums transition',
                          energy === n
                            ? 'bg-white/[0.08] text-zinc-100'
                            : 'bg-zinc-950 text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200',
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                    <Moon size={14} strokeWidth={1.5} className="text-zinc-500" /> Sleep Hours
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="24"
                    required
                    value={sleepHours}
                    onChange={(e) => setSleepHours(e.target.value)}
                    className={cn(INPUT_CLASS, 'tabular-nums')}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                    Reflection
                  </label>
                  <textarea
                    rows={3}
                    value={reflection}
                    onChange={(e) => setReflection(e.target.value)}
                    placeholder="What went well today?"
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  {checkInSaved ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Saved
                    </span>
                  ) : (
                    <span />
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save Check-In'}
                  </button>
                </div>
              </form>
            </div>

            {/* Recent Check-Ins */}
            <div className="rounded-xl border border-white/[0.06] bg-[#111113]">
              <div className="border-b border-white/[0.06] px-5 py-3">
                <h3 className="text-xs font-medium text-zinc-300">Recent Check-Ins</h3>
              </div>
              {checkIns.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-500">No check-ins logged yet.</p>
              ) : (
                <div className="max-h-64 divide-y divide-white/[0.06] overflow-y-auto">
                  {checkIns.map((log) => (
                    <div key={log.id} className="px-5 py-3 transition hover:bg-white/[0.02]">
                      <div className="flex items-center justify-between tabular-nums">
                        <span className="text-xs font-medium text-zinc-200">{log.date}</span>
                        <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                          <span>Mood {log.mood}/5</span>
                          <span>·</span>
                          <span>Energy {log.energy}/5</span>
                          <span>·</span>
                          <span>{log.sleepHours}h</span>
                          <button
                            type="button"
                            onClick={() => deleteCheckIn(log.id)}
                            className="ml-1 text-zinc-600 transition hover:text-red-400"
                            aria-label="Delete check-in"
                          >
                            <Trash2 size={12} strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>
                      {log.reflection && (
                        <p className="mt-1 text-xs text-zinc-400">{log.reflection}</p>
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
        title={editingHabit ? 'Edit Habit' : 'New Habit'}
      >
        <form onSubmit={saveHabit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">Habit Name</label>
            <input
              type="text"
              required
              value={habitForm.name}
              onChange={(e) => setHabitForm({ ...habitForm, name: e.target.value })}
              placeholder="e.g. Workout, Read 20 pages, Drink 2L water"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Description (optional)
            </label>
            <input
              type="text"
              value={habitForm.description}
              onChange={(e) => setHabitForm({ ...habitForm, description: e.target.value })}
              placeholder="Short cue or goal"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Weekly Target (days per week)
            </label>
            <input
              type="number"
              min="1"
              max="7"
              required
              value={habitForm.targetPerWeek}
              onChange={(e) => setHabitForm({ ...habitForm, targetPerWeek: e.target.value })}
              className={cn(INPUT_CLASS, 'tabular-nums')}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">Indicator Dot</label>
            <div className="flex items-center gap-2">
              {HABIT_DOT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setHabitForm({ ...habitForm, color: c })}
                  className={cn(
                    'flex h-7 w-7 items-center justify-center rounded-md border transition',
                    habitForm.color === c
                      ? 'border-white/30 bg-white/[0.08]'
                      : 'border-white/[0.06] bg-zinc-950 hover:border-white/[0.14]',
                  )}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c }} />
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setHabitModalOpen(false)}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingHabit ? 'Save Habit' : 'Create Habit'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
