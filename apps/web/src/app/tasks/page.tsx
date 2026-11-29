'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Minus,
  Pencil,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Modal } from '@/components/ui/modal';
import { useAuth } from '@/context/auth-context';
import { ApiError, tasksApi } from '@/lib/api';
import type { Goal, GoalPeriod, Task, TaskPriority } from '@/lib/types';
import { cn, formatDate } from '@/lib/utils';

type TaskFilter = 'ALL' | 'ACTIVE' | 'COMPLETED';

export default function TasksPage() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [filter, setFilter] = useState<TaskFilter>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'ALL'>('ALL');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Task Modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    priority: 'MEDIUM' as TaskPriority,
    dueDate: '',
  });

  // Goal Modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [goalForm, setGoalForm] = useState({
    title: '',
    period: 'DAILY' as GoalPeriod,
    targetCount: '3',
    currentCount: '0',
    unit: 'tasks',
  });

  const loadData = useCallback(async () => {
    try {
      const [t, g] = await Promise.all([tasksApi.listTasks(), tasksApi.listGoals()]);
      setTasks(t);
      setGoals(g);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load tasks and goals');
    }
  }, []);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filter === 'ACTIVE' && t.completed) return false;
      if (filter === 'COMPLETED' && !t.completed) return false;
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      return true;
    });
  }, [tasks, filter, priorityFilter]);

  // Task CRUD
  const openCreateTask = () => {
    setEditingTask(null);
    setTaskForm({ title: '', description: '', priority: 'MEDIUM', dueDate: '' });
    setTaskModalOpen(true);
  };

  const openEditTask = (task: Task) => {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      description: task.description ?? '',
      priority: task.priority,
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
    });
    setTaskModalOpen(true);
  };

  const saveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: taskForm.title.trim(),
        description: taskForm.description.trim() || undefined,
        priority: taskForm.priority,
        dueDate: taskForm.dueDate ? new Date(`${taskForm.dueDate}T12:00:00.000Z`).toISOString() : undefined,
      };
      if (editingTask) {
        await tasksApi.updateTask(editingTask.id, payload);
      } else {
        await tasksApi.createTask(payload);
      }
      setTaskModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save task');
    } finally {
      setSaving(false);
    }
  };

  const toggleTask = async (task: Task) => {
    await tasksApi.updateTask(task.id, { completed: !task.completed });
    await loadData();
  };

  const deleteTask = async (id: string) => {
    await tasksApi.deleteTask(id);
    await loadData();
  };

  // Goal CRUD
  const openCreateGoal = () => {
    setEditingGoal(null);
    setGoalForm({ title: '', period: 'DAILY', targetCount: '3', currentCount: '0', unit: 'sessions' });
    setGoalModalOpen(true);
  };

  const openEditGoal = (goal: Goal) => {
    setEditingGoal(goal);
    setGoalForm({
      title: goal.title,
      period: goal.period,
      targetCount: String(goal.targetCount),
      currentCount: String(goal.currentCount),
      unit: goal.unit ?? '',
    });
    setGoalModalOpen(true);
  };

  const saveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: goalForm.title.trim(),
        period: goalForm.period,
        targetCount: Math.max(1, Number(goalForm.targetCount)),
        currentCount: Math.max(0, Number(goalForm.currentCount)),
        unit: goalForm.unit.trim() || undefined,
      };
      if (editingGoal) {
        await tasksApi.updateGoal(editingGoal.id, payload);
      } else {
        await tasksApi.createGoal(payload);
      }
      setGoalModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save goal');
    } finally {
      setSaving(false);
    }
  };

  const stepGoal = async (goal: Goal, delta: number) => {
    const next = Math.max(0, goal.currentCount + delta);
    await tasksApi.updateGoal(goal.id, { currentCount: next });
    await loadData();
  };

  const deleteGoal = async (id: string) => {
    await tasksApi.deleteGoal(id);
    await loadData();
  };

  const completedCount = tasks.filter((t) => t.completed).length;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
              Execution
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">Daily Tasks & Goals</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openCreateGoal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-300 transition hover:bg-indigo-500/20"
            >
              <Target className="h-4 w-4" />
              <span>Add Goal</span>
            </button>
            <button
              type="button"
              onClick={openCreateTask}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              <span>Add Task</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Tasks Column */}
          <section className="lg:col-span-2 rounded-2xl border border-slate-800 bg-surface-900 p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-white">Task Checklist</h2>
                <p className="text-xs text-slate-400">
                  {completedCount} of {tasks.length} tasks completed
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-slate-800 bg-surface-950 p-1">
                  {(['ALL', 'ACTIVE', 'COMPLETED'] as TaskFilter[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFilter(f)}
                      className={cn(
                        'rounded-lg px-2.5 py-1 text-[11px] font-semibold transition',
                        filter === f ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white',
                      )}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'ALL')}
                  className="rounded-xl border border-slate-800 bg-surface-950 px-2.5 py-1.5 text-xs text-slate-300 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="ALL">All Priorities</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No tasks match this view.
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-800/80 bg-surface-950/60 p-3.5 transition hover:border-slate-700"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask(task)}
                      className="mt-0.5 shrink-0"
                      aria-label="Toggle task completion"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      ) : (
                        <Circle className="h-5 w-5 text-slate-500 hover:text-indigo-400" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={cn(
                            'text-sm font-medium',
                            task.completed ? 'text-slate-500 line-through' : 'text-white',
                          )}
                        >
                          {task.title}
                        </p>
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
                      </div>
                      {task.description && (
                        <p className="mt-1 text-xs text-slate-400">{task.description}</p>
                      )}
                      {task.dueDate && (
                        <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <Calendar className="h-3 w-3" />
                          Due {formatDate(task.dueDate)}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditTask(task)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTask(task.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Daily & Weekly Goals Column */}
          <section className="rounded-2xl border border-slate-800 bg-surface-900 p-6">
            <div className="mb-4 border-b border-slate-800 pb-4">
              <h2 className="text-lg font-semibold text-white">Daily & Weekly Goals</h2>
              <p className="text-xs text-slate-400">Track momentum toward key targets</p>
            </div>

            {goals.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No goals yet. Add a daily or weekly target!
              </p>
            ) : (
              <div className="space-y-3.5">
                {goals.map((goal) => {
                  const pct = Math.min(100, Math.round((goal.currentCount / Math.max(1, goal.targetCount)) * 100));
                  return (
                    <div
                      key={goal.id}
                      className="rounded-xl border border-slate-800/80 bg-surface-950/60 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span
                            className={cn(
                              'rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase',
                              goal.period === 'DAILY'
                                ? 'bg-indigo-500/15 text-indigo-300'
                                : 'bg-emerald-500/15 text-emerald-300',
                            )}
                          >
                            {goal.period}
                          </span>
                          <p className="mt-1.5 text-sm font-semibold text-white">{goal.title}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditGoal(goal)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteGoal(goal.id)}
                            className="rounded-lg p-1 text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3">
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                          <span className="text-slate-400">
                            {goal.currentCount} / {goal.targetCount} {goal.unit || ''}
                          </span>
                          <span className="font-semibold text-white">{pct}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              pct >= 100 ? 'bg-emerald-500' : 'bg-indigo-500',
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => stepGoal(goal, -1)}
                          className="rounded-lg border border-slate-700 p-1 text-slate-300 hover:bg-slate-800"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => stepGoal(goal, 1)}
                          className="rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-300 hover:bg-indigo-500/25"
                        >
                          +1 Progress
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Task Modal */}
      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'New Task'}
      >
        <form onSubmit={saveTask} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Title</label>
            <input
              type="text"
              required
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              placeholder="e.g. Review monthly budget"
              className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Priority</label>
              <select
                value={taskForm.priority}
                onChange={(e) =>
                  setTaskForm({ ...taskForm, priority: e.target.value as TaskPriority })
                }
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Due Date</label>
              <input
                type="date"
                value={taskForm.dueDate}
                onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Description (optional)
            </label>
            <textarea
              rows={3}
              value={taskForm.description}
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTaskModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingTask ? 'Save Task' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Goal Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? 'Edit Goal' : 'New Goal'}
      >
        <form onSubmit={saveGoal} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Goal Title</label>
            <input
              type="text"
              required
              value={goalForm.title}
              onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
              placeholder="e.g. Deep work sessions"
              className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Period</label>
              <select
                value={goalForm.period}
                onChange={(e) => setGoalForm({ ...goalForm, period: e.target.value as GoalPeriod })}
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Unit</label>
              <input
                type="text"
                value={goalForm.unit}
                onChange={(e) => setGoalForm({ ...goalForm, unit: e.target.value })}
                placeholder="sessions, pages, km..."
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Current Count</label>
              <input
                type="number"
                min="0"
                required
                value={goalForm.currentCount}
                onChange={(e) => setGoalForm({ ...goalForm, currentCount: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Target Count</label>
              <input
                type="number"
                min="1"
                required
                value={goalForm.targetCount}
                onChange={(e) => setGoalForm({ ...goalForm, targetCount: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingGoal ? 'Save Goal' : 'Create Goal'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
