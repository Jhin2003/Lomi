'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pin, Plus, Save, Search, Tag, Trash2 } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useAuth } from '@/context/auth-context';
import { ApiError, notesApi } from '@/lib/api';
import type { Note } from '@/lib/types';
import { cn, formatDateTime } from '@/lib/utils';

export default function NotesPage() {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Editor state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [pinned, setPinned] = useState(false);

  const loadNotes = useCallback(async (query?: string, tag?: string | null) => {
    try {
      const list = await notesApi.list(query || undefined, tag || undefined);
      setNotes(list);
      return list;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load notes');
      return [];
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      loadNotes(search, selectedTag);
    }, 150);
    return () => clearTimeout(timer);
  }, [user, search, selectedTag, loadNotes]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    notes.forEach((n) => n.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [notes]);

  const selectNote = (note: Note) => {
    setActiveId(note.id);
    setTitle(note.title);
    setBody(note.body);
    setTagsText(note.tags.join(', '));
    setPinned(note.pinned);
  };

  const startNewNote = () => {
    setActiveId(null);
    setTitle('');
    setBody('');
    setTagsText('');
    setPinned(false);
  };

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const tags = tagsText
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      if (activeId) {
        const updated = await notesApi.update(activeId, {
          title: title.trim(),
          body,
          tags,
          pinned,
        });
        selectNote(updated);
      } else {
        const created = await notesApi.create({
          title: title.trim(),
          body,
          tags,
          pinned,
        });
        selectNote(created);
      }
      await loadNotes(search, selectedTag);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save note');
    } finally {
      setSaving(false);
    }
  };

  const togglePin = async (note: Note) => {
    const updated = await notesApi.update(note.id, { pinned: !note.pinned });
    if (activeId === note.id) setPinned(updated.pinned);
    await loadNotes(search, selectedTag);
  };

  const deleteNote = async (id: string) => {
    await notesApi.remove(id);
    if (activeId === id) startNewNote();
    await loadNotes(search, selectedTag);
  };

  const activeNote = notes.find((n) => n.id === activeId) ?? null;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
              Knowledge Base
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">Notes</h1>
          </div>
          <button
            type="button"
            onClick={startNewNote}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            <span>New Note</span>
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Notes List */}
          <section className="lg:col-span-5 flex flex-col rounded-2xl border border-slate-800 bg-surface-900 p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes..."
                className="w-full rounded-xl border border-slate-700 bg-surface-950 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {allTags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedTag(null)}
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-[11px] font-medium transition',
                    selectedTag === null
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-400 hover:text-white',
                  )}
                >
                  All
                </button>
                {allTags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSelectedTag(selectedTag === t ? null : t)}
                    className={cn(
                      'rounded-lg px-2.5 py-1 text-[11px] font-medium transition',
                      selectedTag === t
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800 text-slate-400 hover:text-white',
                    )}
                  >
                    #{t}
                  </button>
                ))}
              </div>
            )}

            <div className="mt-4 flex-1 space-y-2 overflow-y-auto max-h-[60vh]">
              {notes.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  No notes found. Write your first note on the right.
                </p>
              ) : (
                notes.map((note) => (
                  <div
                    key={note.id}
                    onClick={() => selectNote(note)}
                    className={cn(
                      'cursor-pointer rounded-xl border p-3.5 transition',
                      activeId === note.id
                        ? 'border-indigo-500/50 bg-indigo-500/10'
                        : 'border-slate-800/80 bg-surface-950/60 hover:border-slate-700',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-white">{note.title}</p>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            togglePin(note);
                          }}
                          className={cn(
                            'rounded-md p-1 transition',
                            note.pinned
                              ? 'text-amber-400 hover:bg-amber-500/10'
                              : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300',
                          )}
                          aria-label="Pin note"
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNote(note.id);
                          }}
                          className="rounded-md p-1 text-slate-500 hover:bg-red-500/10 hover:text-red-400"
                          aria-label="Delete note"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {note.body || 'Empty note'}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1">
                        {note.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                      <span className="text-[10px] text-slate-500">
                        {formatDateTime(note.updatedAt)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Right Note Editor */}
          <section className="lg:col-span-7 rounded-2xl border border-slate-800 bg-surface-900 p-6">
            <form onSubmit={saveNote} className="flex h-full flex-col space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <span className="text-xs font-medium text-slate-400">
                  {activeNote
                    ? `Updated ${formatDateTime(activeNote.updatedAt)}`
                    : 'Creating a new note'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPinned((p) => !p)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition',
                      pinned
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                        : 'border-slate-700 text-slate-400 hover:text-white',
                    )}
                  >
                    <Pin className="h-3.5 w-3.5" />
                    <span>{pinned ? 'Pinned' : 'Pin'}</span>
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{saving ? 'Saving...' : 'Save Note'}</span>
                  </button>
                </div>
              </div>

              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note title..."
                className="w-full bg-transparent text-xl font-bold text-white placeholder-slate-600 focus:outline-none"
              />

              <div className="flex items-center gap-2">
                <Tag className="h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="Tags separated by commas (e.g. ideas, finance, journal)"
                  className="w-full rounded-lg border border-slate-800 bg-surface-950 px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <textarea
                rows={14}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write markdown or plain text notes here..."
                className="w-full flex-1 resize-none rounded-xl border border-slate-800 bg-surface-950/70 p-4 font-mono text-sm leading-relaxed text-slate-200 placeholder-slate-600 focus:border-indigo-500 focus:outline-none"
              />
            </form>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
