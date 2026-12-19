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
import { SelectField } from '@/components/ui/select';
import { useAuth } from '@/context/auth-context';
import { ApiError, tasksApi } from '@/lib/api';
import type { Goal, GoalPeriod, Task, TaskPriority } from '@/lib/types';
import { cn, formatDate } from '@/lib/utils';

type TaskFilter = 'ALL' | 'ACTIVE' | 'COMPLETED';

const INPUT_CLASS =
  'w-full rounded-lg border border-white/[0.08] bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 transition hover:border-white/[0.14] focus:border-white/[0.24] focus:outline-none';

export default function TasksPage() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [filter, setFilter] = useState<TaskFilter>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'ALL'>('ALL');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    priority: 'MEDIUM' as TaskPriority,
    dueDate: '',
  });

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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-medium tracking-tight text-zinc-100">
              Daily Tasks &amp; Goals
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Manage daily priorities and track recurring targets.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openCreateGoal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#111113] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/[0.14] hover:bg-white/[0.04]"
            >
              <Target size={15} strokeWidth={1.5} className="text-zinc-400" />
              <span>Add Goal</span>
            </button>
            <button
              type="button"
              onClick={openCreateTask}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-white"
            >
              <Plus size={15} strokeWidth={1.75} />
              <span>Add Task</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Tasks Column */}
          <section className="rounded-xl border border-white/[0.06] bg-[#111113] lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-3.5">
              <div>
                <h2 className="text-sm font-medium text-zinc-100">Task Checklist</h2>
                <p className="text-xs text-zinc-500 tabular-nums">
                  {completedCount} of {tasks.length} completed
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-white/[0.06] bg-zinc-950 p-0.5">
                  {(['ALL', 'ACTIVE', 'COMPLETED'] as TaskFilter[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFilter(f)}
                      className={cn(
                        'rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition',
                        filter === f
                          ? 'bg-white/[0.08] text-zinc-100'
                          : 'text-zinc-500 hover:text-zinc-200',
                      )}
                    >
                      {f.toLowerCase()}
                    </button>
                  ))}
                </div>
                <SelectField
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'ALL')}
                  className="py-1.5 text-xs"
                  wrapperClassName="w-36"
                >
                  <option value="ALL">All priorities</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="LOW">Low</option>
                </SelectField>
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <p className="py-12 text-center text-sm text-zinc-500">
                No tasks match this filter.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {filteredTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-start justify-between gap-3 px-5 py-3.5 transition hover:bg-white/[0.03]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask(task)}
                      className="mt-0.5 shrink-0"
                      aria-label="Toggle task completion"
                    >
                      {task.completed ? (
                        <CheckCircle2 size={16} strokeWidth={1.5} className="text-zinc-400" />
                      ) : (
                        <Circle
                          size={16}
                          strokeWidth={1.5}
                          className="text-zinc-600 transition hover:text-zinc-300"
                        />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={cn(
                            'text-sm font-medium',
                            task.completed ? 'text-zinc-500 line-through' : 'text-zinc-100',
                          )}
                        >
                          {task.title}
                        </p>
                        <span className="inline-flex items-center gap-1.5 rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                          <span
                            className={cn(
                              'h-1.5 w-1.5 rounded-full',
                              task.priority === 'HIGH' && 'bg-red-400',
                              task.priority === 'MEDIUM' && 'bg-amber-400',
                              task.priority === 'LOW' && 'bg-zinc-500',
                            )}
                          />
                          {task.priority}
                        </span>
                      </div>
                      {task.description && (
                        <p className="mt-0.5 text-xs text-zinc-500">{task.description}</p>
                      )}
                      {task.dueDate && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-zinc-500 tabular-nums">
                          <Calendar size={12} strokeWidth={1.5} />
                          Due {formatDate(task.dueDate)}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditTask(task)}
                        className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-100"
                        aria-label="Edit task"
                      >
                        <Pencil size={14} strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTask(task.id)}
                        className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-red-400"
                        aria-label="Delete task"
                      >
                        <Trash2 size={14} strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Goals Column */}
          <section className="rounded-xl border border-white/[0.06] bg-[#111113]">
            <div className="border-b border-white/[0.06] px-5 py-3.5">
              <h2 className="text-sm font-medium text-zinc-100">Daily &amp; Weekly Goals</h2>
              <p className="text-xs text-zinc-500">Progress tracking</p>
            </div>

            {goals.length === 0 ? (
              <p className="py-12 text-center text-sm text-zinc-500">No goals yet.</p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {goals.map((goal) => {
                  const pct = Math.min(
                    100,
                    Math.round((goal.currentCount / Math.max(1, goal.targetCount)) * 100),
                  );
                  return (
                    <div key={goal.id} className="px-5 py-4 transition hover:bg-white/[0.02]">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium uppercase text-zinc-400">
                            {goal.period}
                          </span>
                          <p className="mt-1.5 text-sm font-medium text-zinc-100">{goal.title}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditGoal(goal)}
                            className="rounded-md p-1 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-100"
                          >
                            <Pencil size={14} strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteGoal(goal.id)}
                            className="rounded-md p-1 text-zinc-500 transition hover:bg-white/[0.06] hover:text-red-400"
                          >
                            <Trash2 size={14} strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3">
                        <div className="mb-1.5 flex items-center justify-between text-xs tabular-nums">
                          <span className="text-zinc-500">
                            {goal.currentCount} / {goal.targetCount} {goal.unit || ''}
                          </span>
                          <span className="font-medium text-zinc-200">{pct}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-zinc-100 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => stepGoal(goal, -1)}
                          className="rounded-md border border-white/[0.08] p-1 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
                          aria-label="Decrement goal"
                        >
                          <Minus size={13} strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => stepGoal(goal, 1)}
                          className="rounded-md bg-white/[0.08] px-2.5 py-1 text-xs font-medium text-zinc-100 transition hover:bg-white/[0.14]"
                        >
                          +1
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
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">Title</label>
            <input
              type="text"
              required
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
              placeholder="e.g. Review monthly budget"
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Priority</label>
              <SelectField
                value={taskForm.priority}
                onChange={(e) =>
                  setTaskForm({ ...taskForm, priority: e.target.value as TaskPriority })
                }
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </SelectField>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Due Date</label>
              <input
                type="date"
                value={taskForm.dueDate}
                onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Description (optional)
            </label>
            <textarea
              rows={3}
              value={taskForm.description}
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTaskModalOpen(false)}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:opacity-60"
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
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">Goal Title</label>
            <input
              type="text"
              required
              value={goalForm.title}
              onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
              placeholder="e.g. Deep work sessions"
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Period</label>
              <SelectField
                value={goalForm.period}
                onChange={(e) => setGoalForm({ ...goalForm, period: e.target.value as GoalPeriod })}
              >
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
              </SelectField>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Unit</label>
              <input
                type="text"
                value={goalForm.unit}
                onChange={(e) => setGoalForm({ ...goalForm, unit: e.target.value })}
                placeholder="sessions, pages, km..."
                className={INPUT_CLASS}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Current Count</label>
              <input
                type="number"
                min="0"
                required
                value={goalForm.currentCount}
                onChange={(e) => setGoalForm({ ...goalForm, currentCount: e.target.value })}
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Target Count</label>
              <input
                type="number"
                min="1"
                required
                value={goalForm.targetCount}
                onChange={(e) => setGoalForm({ ...goalForm, targetCount: e.target.value })}
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingGoal ? 'Save Goal' : 'Create Goal'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
