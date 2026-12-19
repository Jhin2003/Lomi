'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Bold,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Code,
  Columns2,
  Download,
  Eye,
  FilePlus2,
  Folder,
  Heading1,
  Heading2,
  Info,
  Italic,
  Link2,
  Network,
  Pencil,
  Pin,
  Plus,
  Save,
  Search,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { MarkdownPreview } from '@/components/notes/markdown-preview';
import { DEFAULT_FOLDERS, getNoteTemplates } from '@/components/notes/note-templates';
import { useAuth } from '@/context/auth-context';
import { ApiError, notesApi } from '@/lib/api';
import type { Note } from '@/lib/types';
import { cn, formatDateTime } from '@/lib/utils';

type ViewMode = 'edit' | 'split' | 'preview';
type SortOption = 'updatedAt' | 'createdAt' | 'title';

function normalizeTitle(t: string) {
  return t.trim().toLowerCase().replace(/\s+/g, ' ');
}

function extractWikiLinkTitles(body: string): string[] {
  if (!body) return [];
  const regex = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
  const result: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(body)) !== null) {
    const t = match[1].trim();
    if (t) result.push(t);
  }
  return Array.from(new Set(result));
}

function extractBacklinkSnippet(body: string, targetTitle: string): string {
  const escaped = targetTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\[\\[${escaped}(?:\\|[^\\]]+)?\\]\\]`, 'i');
  const lines = body.split('\n');
  const matchingLine = lines.find((line) => regex.test(line));
  if (!matchingLine) return '';
  const cleaned = matchingLine.replace(/[#>*_`]/g, '').trim();
  return cleaned.length > 110 ? `${cleaned.slice(0, 110)}…` : cleaned;
}

function NotesWorkspaceInner() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const requestedNoteId = searchParams.get('note');

  const [allNotes, setAllNotes] = useState<Note[]>([]);
  const [filteredNotes, setFilteredNotes] = useState<Note[]>([]);
  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('updatedAt');
  const [viewMode, setViewMode] = useState<ViewMode>('split');

  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle');
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [backlinksOpen, setBacklinksOpen] = useState(true);

  // Editor fields
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [folder, setFolder] = useState('General');
  const [tagsText, setTagsText] = useState('');
  const [pinned, setPinned] = useState(false);

  // [[Wiki-link]] autocomplete state
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [wikiSuggest, setWikiSuggest] = useState<{
    open: boolean;
    query: string;
    startIdx: number;
    endIdx: number;
    selectedIdx: number;
  }>({ open: false, query: '', startIdx: 0, endIdx: 0, selectedIdx: 0 });

  const templates = useMemo(() => getNoteTemplates(), []);

  // Track last saved snapshot for auto-save diffing
  const lastSavedRef = useRef<{
    id: string | null;
    title: string;
    body: string;
    folder: string;
    tagsText: string;
    pinned: boolean;
  }>({ id: null, title: '', body: '', folder: 'General', tagsText: '', pinned: false });

  const loadAllNotes = useCallback(async () => {
    try {
      const list = await notesApi.list();
      setAllNotes(list);
      return list;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load notes');
      return [];
    }
  }, []);

  const loadFilteredNotes = useCallback(async () => {
    try {
      const list = await notesApi.list(
        search || undefined,
        selectedTag || undefined,
        selectedFolder || undefined,
        sortBy,
      );
      setFilteredNotes(pinnedOnly ? list.filter((n) => n.pinned) : list);
      return list;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load notes');
      return [];
    }
  }, [search, selectedTag, selectedFolder, sortBy, pinnedOnly]);

  useEffect(() => {
    if (!user) return;
    loadAllNotes();
  }, [user, loadAllNotes]);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      loadFilteredNotes();
    }, 120);
    return () => clearTimeout(timer);
  }, [user, loadFilteredNotes]);

  const selectNote = useCallback((note: Note) => {
    setActiveId(note.id);
    setTitle(note.title);
    setBody(note.body);
    setFolder(note.folder || 'General');
    const joinedTags = note.tags.join(', ');
    setTagsText(joinedTags);
    setPinned(note.pinned);
    setSaveState('saved');
    setWikiSuggest((s) => ({ ...s, open: false }));
    lastSavedRef.current = {
      id: note.id,
      title: note.title,
      body: note.body,
      folder: note.folder || 'General',
      tagsText: joinedTags,
      pinned: note.pinned,
    };
  }, []);

  // Auto-select requested ?note=<id> or first note on initial load
  useEffect(() => {
    if (allNotes.length === 0) return;
    if (requestedNoteId) {
      const target = allNotes.find((n) => n.id === requestedNoteId);
      if (target && target.id !== activeId) {
        selectNote(target);
        return;
      }
    }
    if (!activeId && !title && !body) {
      selectNote(allNotes[0]);
    }
  }, [allNotes, requestedNoteId, activeId, title, body, selectNote]);

  const startNewNote = () => {
    setActiveId(null);
    setTitle('');
    setBody('');
    setFolder(selectedFolder || 'General');
    setTagsText(selectedTag || '');
    setPinned(false);
    setSaveState('idle');
    setViewMode('split');
    lastSavedRef.current = {
      id: null,
      title: '',
      body: '',
      folder: selectedFolder || 'General',
      tagsText: selectedTag || '',
      pinned: false,
    };
  };

  const applyTemplate = (tpl: (typeof templates)[number]) => {
    setActiveId(null);
    setTitle(tpl.title);
    setBody(tpl.body);
    setFolder(tpl.folder);
    setTagsText(tpl.tags.join(', '));
    setPinned(false);
    setSaveState('dirty');
    setTemplatesOpen(false);
  };

  const persistNote = useCallback(
    async (silent = false) => {
      if (!title.trim()) return;
      setSaveState('saving');
      if (!silent) setError(null);
      try {
        const tags = tagsText
          .split(',')
          .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
          .filter(Boolean);

        const payload = {
          title: title.trim(),
          body,
          folder: folder.trim() || 'General',
          tags,
          pinned,
        };

        let saved: Note;
        if (activeId) {
          saved = await notesApi.update(activeId, payload);
        } else {
          saved = await notesApi.create(payload);
          setActiveId(saved.id);
        }

        lastSavedRef.current = {
          id: saved.id,
          title: saved.title,
          body: saved.body,
          folder: saved.folder || 'General',
          tagsText: saved.tags.join(', '),
          pinned: saved.pinned,
        };
        setSaveState('saved');
        await Promise.all([loadAllNotes(), loadFilteredNotes()]);
      } catch (err) {
        setSaveState('dirty');
        setError(err instanceof ApiError ? err.message : 'Failed to save note');
      }
    },
    [activeId, title, body, folder, tagsText, pinned, loadAllNotes, loadFilteredNotes],
  );

  // Debounced auto-save for existing notes
  useEffect(() => {
    if (!activeId || !title.trim()) return;
    const prev = lastSavedRef.current;
    const changed =
      prev.id === activeId &&
      (prev.title !== title ||
        prev.body !== body ||
        prev.folder !== folder ||
        prev.tagsText !== tagsText ||
        prev.pinned !== pinned);

    if (!changed) return;
    setSaveState('dirty');
    const timer = setTimeout(() => {
      persistNote(true);
    }, 900);
    return () => clearTimeout(timer);
  }, [activeId, title, body, folder, tagsText, pinned, persistNote]);

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistNote(false);
  };

  const togglePinFromList = async (note: Note) => {
    const updated = await notesApi.update(note.id, { pinned: !note.pinned });
    if (activeId === note.id) {
      setPinned(updated.pinned);
      lastSavedRef.current.pinned = updated.pinned;
    }
    await Promise.all([loadAllNotes(), loadFilteredNotes()]);
  };

  const deleteNote = async (id: string) => {
    await notesApi.remove(id);
    if (activeId === id) startNewNote();
    await Promise.all([loadAllNotes(), loadFilteredNotes()]);
  };

  const exportMarkdown = () => {
    const safeName = (title.trim() || 'untitled-note')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const frontmatter = [
      '---',
      `title: "${title.trim() || 'Untitled Note'}"`,
      `folder: "${folder.trim() || 'General'}"`,
      `tags: [${tags.map((t) => `"${t}"`).join(', ')}]`,
      `updatedAt: "${activeNote?.updatedAt || new Date().toISOString()}"`,
      '---',
      '',
    ].join('\n');

    const blob = new Blob([`${frontmatter}${body}\n`], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName || 'note'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // All tags & folders across all notes
  const allTags = useMemo(() => {
    const set = new Set<string>();
    allNotes.forEach((n) => n.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [allNotes]);

  const allFolders = useMemo(() => {
    const set = new Set<string>(DEFAULT_FOLDERS);
    allNotes.forEach((n) => {
      if (n.folder) set.add(n.folder);
    });
    return Array.from(set);
  }, [allNotes]);

  const activeFoldersInUse = useMemo(() => {
    const set = new Set<string>();
    allNotes.forEach((n) => set.add(n.folder || 'General'));
    return Array.from(set).sort();
  }, [allNotes]);

  const noteTitleMap = useMemo(() => {
    const map = new Map<string, { id: string; title: string }>();
    allNotes.forEach((n) => map.set(normalizeTitle(n.title), { id: n.id, title: n.title }));
    return map;
  }, [allNotes]);

  const activeNote = useMemo(
    () => allNotes.find((n) => n.id === activeId) ?? null,
    [allNotes, activeId],
  );

  // Bi-directional links: outgoing & incoming backlinks
  const { outgoingLinks, incomingBacklinks } = useMemo(() => {
    const outgoingRaw = extractWikiLinkTitles(body);
    const outgoing = outgoingRaw.map((targetTitle) => {
      const resolved = allNotes.find((n) => normalizeTitle(n.title) === normalizeTitle(targetTitle));
      return { targetTitle, note: resolved ?? null };
    });

    const incoming: Array<{ note: Note; snippet: string }> = [];
    if (title.trim()) {
      const currentKey = normalizeTitle(title);
      for (const n of allNotes) {
        if (n.id === activeId) continue;
        const targets = extractWikiLinkTitles(n.body);
        if (targets.some((t) => normalizeTitle(t) === currentKey)) {
          incoming.push({
            note: n,
            snippet: extractBacklinkSnippet(n.body, title.trim()),
          });
        }
      }
    }

    return { outgoingLinks: outgoing, incomingBacklinks: incoming };
  }, [allNotes, activeId, title, body]);

  // [[ Autocomplete matching notes
  const wikiSuggestions = useMemo(() => {
    if (!wikiSuggest.open) return [];
    const q = wikiSuggest.query.trim().toLowerCase();
    return allNotes
      .filter((n) => n.id !== activeId && (!q || n.title.toLowerCase().includes(q)))
      .slice(0, 7);
  }, [wikiSuggest.open, wikiSuggest.query, allNotes, activeId]);

  const handleBodyChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextVal = e.target.value;
    const cursor = e.target.selectionStart ?? nextVal.length;
    setBody(nextVal);

    // Detect active [[ trigger before cursor
    const textBefore = nextVal.slice(0, cursor);
    const lastOpen = textBefore.lastIndexOf('[[');
    const lastClose = textBefore.lastIndexOf(']]');
    const lastNewline = textBefore.lastIndexOf('\n');

    if (lastOpen !== -1 && lastOpen > lastClose && lastOpen >= lastNewline) {
      const query = textBefore.slice(lastOpen + 2);
      if (!query.includes(']') && query.length <= 60) {
        setWikiSuggest({
          open: true,
          query,
          startIdx: lastOpen,
          endIdx: cursor,
          selectedIdx: 0,
        });
        return;
      }
    }
    if (wikiSuggest.open) {
      setWikiSuggest((s) => ({ ...s, open: false }));
    }
  };

  const insertWikiLink = (targetTitle: string) => {
    const el = textareaRef.current;
    const before = body.slice(0, wikiSuggest.startIdx);
    const after = body.slice(wikiSuggest.endIdx);
    const inserted = `[[${targetTitle}]]`;
    const nextBody = `${before}${inserted}${after}`;
    setBody(nextBody);
    setWikiSuggest((s) => ({ ...s, open: false }));
    requestAnimationFrame(() => {
      if (el) {
        const pos = before.length + inserted.length;
        el.focus();
        el.setSelectionRange(pos, pos);
      }
    });
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!wikiSuggest.open || wikiSuggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setWikiSuggest((s) => ({
        ...s,
        selectedIdx: (s.selectedIdx + 1) % wikiSuggestions.length,
      }));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setWikiSuggest((s) => ({
        ...s,
        selectedIdx: (s.selectedIdx - 1 + wikiSuggestions.length) % wikiSuggestions.length,
      }));
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      const chosen = wikiSuggestions[wikiSuggest.selectedIdx];
      if (chosen) insertWikiLink(chosen.title);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setWikiSuggest((s) => ({ ...s, open: false }));
    }
  };

  const insertFormatting = (prefix: string, suffix = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      setBody((prev) => `${prev}${prefix}${placeholder}${suffix}`);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const selected = body.slice(start, end) || placeholder;
    const next = `${body.slice(0, start)}${prefix}${selected}${suffix}${body.slice(end)}`;
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + prefix.length + selected.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const handleToggleCheckbox = (lineIndex: number) => {
    const lines = body.split('\n');
    const line = lines[lineIndex];
    if (!line) return;
    if (/^(\s*[-*]\s+)\[ \]/.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*[-*]\s+)\[ \]/, '$1[x]');
    } else if (/^(\s*[-*]\s+)\[[xX]\]/.test(line)) {
      lines[lineIndex] = line.replace(/^(\s*[-*]\s+)\[[xX]\]/, '$1[ ]');
    }
    setBody(lines.join('\n'));
  };

  const handleNavigateWikiLink = async (targetTitle: string, resolvedId?: string) => {
    if (resolvedId) {
      const target = allNotes.find((n) => n.id === resolvedId);
      if (target) {
        selectNote(target);
        return;
      }
    }
    // Create the linked note immediately so bi-directional linking feels effortless
    try {
      const created = await notesApi.create({
        title: targetTitle,
        body: `# ${targetTitle}\n\nLinked from [[${title || 'Notes'}]].\n`,
        folder: folder || 'General',
        tags: [],
      });
      await Promise.all([loadAllNotes(), loadFilteredNotes()]);
      selectNote(created);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create linked note');
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-medium tracking-tight text-zinc-100">Notes</h1>
            <p className="mt-0.5 text-sm text-zinc-500">
              Personal knowledge workspace with Markdown, folders, checklists, and{' '}
              <code className="rounded bg-white/[0.06] px-1 py-0.5 font-mono text-xs text-zinc-300">
                [[wikilinks]]
              </code>
              .
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/mind-graph"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/[0.16] hover:bg-white/[0.08]"
            >
              <Network size={14} strokeWidth={1.5} />
              <span>Mind Graph</span>
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setTemplatesOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#111113] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.05] hover:text-zinc-100"
              >
                <Sparkles size={13} strokeWidth={1.5} />
                <span>Templates</span>
                <ChevronDown size={13} />
              </button>
              {templatesOpen && (
                <div className="absolute right-0 z-30 mt-1.5 w-52 overflow-hidden rounded-xl border border-white/[0.1] bg-[#111113] p-1 shadow-2xl">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-zinc-200 transition hover:bg-white/[0.06]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <FilePlus2 size={13} className="text-zinc-500" />
                        {tpl.name}
                      </span>
                      <span className="text-[10px] text-zinc-500">{tpl.folder}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={startNewNote}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-white"
            >
              <Plus size={15} strokeWidth={1.75} />
              <span>New Note</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        {/* Main 2-Pane Knowledge Workspace */}
        <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-white/[0.06] bg-[#111113] lg:grid-cols-12">
          {/* Left Notes Sidebar */}
          <section className="flex flex-col border-b border-white/[0.06] lg:col-span-4 lg:border-b-0 lg:border-r">
            <div className="space-y-2.5 border-b border-white/[0.06] p-3.5">
              {/* Search */}
              <div className="relative">
                <Search
                  size={14}
                  strokeWidth={1.5}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search notes, #tags, folders..."
                  className="w-full rounded-lg border border-white/[0.08] bg-zinc-950 py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder-zinc-600 focus:border-white/[0.2] focus:outline-none"
                />
              </div>

              {/* Sort + Pinned Filter */}
              <div className="flex items-center justify-between gap-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="rounded-md border border-white/[0.08] bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300 focus:border-white/[0.2] focus:outline-none"
                  aria-label="Sort notes"
                >
                  <option value="updatedAt">Recently edited</option>
                  <option value="createdAt">Newest created</option>
                  <option value="title">Title (A–Z)</option>
                </select>

                <button
                  type="button"
                  onClick={() => setPinnedOnly((p) => !p)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition',
                    pinnedOnly
                      ? 'border-white/[0.16] bg-white/[0.08] text-zinc-100'
                      : 'border-white/[0.06] text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200',
                  )}
                >
                  <Pin size={11} strokeWidth={1.5} />
                  <span>Pinned</span>
                </button>
              </div>

              {/* Folder Filter Pills */}
              {activeFoldersInUse.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedFolder(null)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition',
                      selectedFolder === null
                        ? 'bg-white/[0.08] text-zinc-100'
                        : 'text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200',
                    )}
                  >
                    <Folder size={10} />
                    <span>All</span>
                  </button>
                  {activeFoldersInUse.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSelectedFolder(selectedFolder === f ? null : f)}
                      className={cn(
                        'rounded-md px-2 py-0.5 text-[11px] font-medium transition',
                        selectedFolder === f
                          ? 'bg-white/[0.08] text-zinc-100'
                          : 'text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200',
                      )}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              )}

              {/* Tag Filter Pills */}
              {allTags.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {allTags.slice(0, 14).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setSelectedTag(selectedTag === t ? null : t)}
                      className={cn(
                        'rounded px-1.5 py-0.5 text-[10px] font-medium transition',
                        selectedTag === t
                          ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-400/30'
                          : 'bg-white/[0.04] text-zinc-500 hover:bg-white/[0.08] hover:text-zinc-200',
                      )}
                    >
                      #{t}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notes List */}
            <div className="max-h-[68vh] flex-1 divide-y divide-white/[0.06] overflow-y-auto">
              {filteredNotes.length === 0 ? (
                <p className="py-12 text-center text-xs text-zinc-500">No matching notes.</p>
              ) : (
                filteredNotes.map((note) => {
                  const linkCount = extractWikiLinkTitles(note.body).length;
                  return (
                    <div
                      key={note.id}
                      onClick={() => selectNote(note)}
                      className={cn(
                        'cursor-pointer px-3.5 py-3 transition',
                        activeId === note.id ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-zinc-100">{note.title}</p>
                          <div className="mt-0.5 flex items-center gap-2 text-[10px] text-zinc-500">
                            <span className="inline-flex items-center gap-1">
                              <Folder size={10} />
                              {note.folder || 'General'}
                            </span>
                            {linkCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-indigo-300/80">
                                <Link2 size={10} />
                                {linkCount}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePinFromList(note);
                            }}
                            className={cn(
                              'rounded-md p-1 transition',
                              note.pinned
                                ? 'text-zinc-100 hover:bg-white/[0.08]'
                                : 'text-zinc-600 hover:bg-white/[0.06] hover:text-zinc-300',
                            )}
                            aria-label="Pin note"
                          >
                            <Pin size={13} strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteNote(note.id);
                            }}
                            className="rounded-md p-1 text-zinc-600 transition hover:bg-white/[0.06] hover:text-red-400"
                            aria-label="Delete note"
                          >
                            <Trash2 size={13} strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs text-zinc-500">
                        {note.body.replace(/[#>*_`]/g, '').trim() || 'Empty note'}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap gap-1">
                          {note.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-zinc-400"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                        <span className="text-[10px] text-zinc-500 tabular-nums">
                          {formatDateTime(note.updatedAt)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Right Editor & Live Preview */}
          <section className="flex flex-col p-4 sm:p-5 lg:col-span-8">
            <form onSubmit={handleSaveSubmit} className="flex flex-1 flex-col space-y-3.5">
              {/* Top Editor Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 tabular-nums">
                  {activeNote ? (
                    <>
                      <span>Updated {formatDateTime(activeNote.updatedAt)}</span>
                      <span className="text-zinc-700">·</span>
                      <span className="hidden sm:inline">
                        Created {formatDateTime(activeNote.createdAt)}
                      </span>
                    </>
                  ) : (
                    <span>New draft</span>
                  )}
                  {saveState === 'saving' && (
                    <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-zinc-400">
                      Saving…
                    </span>
                  )}
                  {saveState === 'saved' && activeNote && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-400">
                      <Check size={10} />
                      Saved
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {/* View Mode Switcher */}
                  <div className="inline-flex rounded-lg border border-white/[0.08] bg-zinc-950 p-0.5">
                    {(
                      [
                        { id: 'edit', label: 'Edit', icon: Pencil },
                        { id: 'split', label: 'Split', icon: Columns2 },
                        { id: 'preview', label: 'Preview', icon: Eye },
                      ] as const
                    ).map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setViewMode(id)}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition',
                          viewMode === id
                            ? 'bg-white/[0.1] text-zinc-100'
                            : 'text-zinc-500 hover:text-zinc-300',
                        )}
                      >
                        <Icon size={12} strokeWidth={1.5} />
                        <span className="hidden sm:inline">{label}</span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={exportMarkdown}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/[0.06] px-2 py-1.5 text-xs text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-100"
                    title="Export note as Markdown (.md)"
                  >
                    <Download size={13} strokeWidth={1.5} />
                    <span className="hidden sm:inline">.md</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPinned((p) => !p)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition',
                      pinned
                        ? 'border-white/[0.16] bg-white/[0.08] text-zinc-100'
                        : 'border-white/[0.06] text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100',
                    )}
                    title={pinned ? 'Unpin note' : 'Pin note'}
                  >
                    <Pin size={13} strokeWidth={1.5} />
                  </button>

                  <button
                    type="submit"
                    disabled={saveState === 'saving' || !title.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:opacity-50"
                  >
                    <Save size={13} strokeWidth={1.75} />
                    <span>Save</span>
                  </button>
                </div>
              </div>

              {/* Title */}
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note title..."
                className="w-full bg-transparent text-lg font-medium tracking-tight text-zinc-100 placeholder-zinc-600 focus:outline-none"
              />

              {/* Folder + Tags Metadata Row */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <div className="flex items-center gap-2 sm:col-span-4">
                  <Folder size={13} strokeWidth={1.5} className="shrink-0 text-zinc-500" />
                  <input
                    list="lomi-note-folders"
                    value={folder}
                    onChange={(e) => setFolder(e.target.value)}
                    placeholder="Folder..."
                    className="w-full rounded-lg border border-white/[0.06] bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 focus:border-white/[0.2] focus:outline-none"
                  />
                  <datalist id="lomi-note-folders">
                    {allFolders.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </div>

                <div className="flex items-center gap-2 sm:col-span-8">
                  <Tag size={13} strokeWidth={1.5} className="shrink-0 text-zinc-500" />
                  <input
                    type="text"
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="Tags separated by commas (e.g. health, sleep, routine)"
                    className="w-full rounded-lg border border-white/[0.06] bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 focus:border-white/[0.2] focus:outline-none"
                  />
                </div>
              </div>

              {/* Markdown Formatting Toolbar */}
              {viewMode !== 'preview' && (
                <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.06] bg-zinc-950/80 px-2 py-1">
                  <button
                    type="button"
                    onClick={() => insertFormatting('# ', '', 'Heading')}
                    className="rounded p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
                    title="Heading 1"
                  >
                    <Heading1 size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting('## ', '', 'Section')}
                    className="rounded p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
                    title="Heading 2"
                  >
                    <Heading2 size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting('**', '**', 'bold')}
                    className="rounded p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
                    title="Bold"
                  >
                    <Bold size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting('*', '*', 'italic')}
                    className="rounded p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
                    title="Italic"
                  >
                    <Italic size={13} />
                  </button>
                  <div className="mx-1 h-3.5 w-px bg-white/[0.08]" />
                  <button
                    type="button"
                    onClick={() => insertFormatting('\n- [ ] ', '', 'Task item')}
                    className="rounded p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
                    title="Checklist item"
                  >
                    <CheckSquare size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting('\n```ts\n', '\n```\n', '// code')}
                    className="rounded p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
                    title="Code block"
                  >
                    <Code size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertFormatting('\n> [!NOTE] Note\n> ', '', 'Callout text')}
                    className="rounded p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
                    title="Callout block"
                  >
                    <Info size={13} />
                  </button>
                  <div className="mx-1 h-3.5 w-px bg-white/[0.08]" />
                  <button
                    type="button"
                    onClick={() => {
                      insertFormatting('[[', '', '');
                      requestAnimationFrame(() => {
                        const el = textareaRef.current;
                        if (el) {
                          const pos = el.selectionStart ?? body.length;
                          setWikiSuggest({
                            open: true,
                            query: '',
                            startIdx: Math.max(0, pos - 2),
                            endIdx: pos,
                            selectedIdx: 0,
                          });
                        }
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-indigo-300 transition hover:bg-indigo-500/15"
                    title="Insert [[Wiki-Link]] to another note"
                  >
                    <Link2 size={12} />
                    <span>Link Note</span>
                  </button>
                  <span className="ml-auto hidden pr-1 text-[10px] text-zinc-600 sm:inline">
                    Type [[ to link notes
                  </span>
                </div>
              )}

              {/* Editor + Preview Area */}
              <div
                className={cn(
                  'relative grid min-h-[300px] flex-1 gap-3',
                  viewMode === 'split' ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1',
                )}
              >
                {viewMode !== 'preview' && (
                  <div className="relative flex flex-col">
                    <textarea
                      ref={textareaRef}
                      value={body}
                      onChange={handleBodyChange}
                      onKeyDown={handleTextareaKeyDown}
                      placeholder="Write Markdown, checklists (- [ ]), callouts (> [!TIP]), code blocks, or [[Note Title]] links..."
                      className="min-h-[300px] max-h-[360px] w-full flex-1 resize-none rounded-lg border border-white/[0.06] bg-zinc-950/80 p-3.5 font-mono text-xs leading-relaxed text-zinc-200 placeholder-zinc-600 focus:border-white/[0.2] focus:outline-none"
                    />

                    {/* Inline [[Wiki-Link]] Autocomplete Popup */}
                    {wikiSuggest.open && (
                      <div className="absolute bottom-3 left-3 z-20 w-72 overflow-hidden rounded-xl border border-white/[0.12] bg-[#141417] shadow-2xl">
                        <div className="flex items-center justify-between border-b border-white/[0.06] px-3 py-1.5 text-[10px] text-zinc-400">
                          <span className="inline-flex items-center gap-1">
                            <Link2 size={10} className="text-indigo-400" />
                            Link to note
                          </span>
                          <span className="font-mono text-zinc-500">↑↓ Enter · Esc</span>
                        </div>
                        {wikiSuggestions.length === 0 ? (
                          <div className="px-3 py-2.5 text-xs text-zinc-500">
                            No existing note matches &ldquo;{wikiSuggest.query}&rdquo;. Keep typing
                            to create a new link.
                          </div>
                        ) : (
                          <div className="max-h-48 overflow-y-auto p-1">
                            {wikiSuggestions.map((candidate, idx) => (
                              <button
                                key={candidate.id}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  insertWikiLink(candidate.title);
                                }}
                                className={cn(
                                  'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition',
                                  idx === wikiSuggest.selectedIdx
                                    ? 'bg-indigo-500/20 text-indigo-100'
                                    : 'text-zinc-300 hover:bg-white/[0.06]',
                                )}
                              >
                                <span className="truncate font-medium">{candidate.title}</span>
                                <span className="ml-2 shrink-0 text-[10px] text-zinc-500">
                                  {candidate.folder || 'General'}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {viewMode !== 'edit' && (
                  <div className="min-h-[300px] max-h-[360px] overflow-y-auto rounded-lg border border-white/[0.06] bg-zinc-950/40 p-4">
                    <MarkdownPreview
                      content={body}
                      noteTitleMap={noteTitleMap}
                      onNavigateWikiLink={handleNavigateWikiLink}
                      onToggleCheckbox={handleToggleCheckbox}
                      onClickTag={(t) => setSelectedTag(t)}
                    />
                  </div>
                )}
              </div>

              {/* Collapsible Backlinks & Linked Notes Panel */}
              <div className="rounded-lg border border-white/[0.06] bg-zinc-950/60">
                <button
                  type="button"
                  onClick={() => setBacklinksOpen((o) => !o)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium text-zinc-300 transition hover:bg-white/[0.03]"
                >
                  <span className="inline-flex items-center gap-2">
                    {backlinksOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    <Link2 size={13} className="text-indigo-400" />
                    <span>Backlinks &amp; Linked Notes</span>
                  </span>
                  <span className="text-[11px] text-zinc-500 tabular-nums">
                    {outgoingLinks.length} outgoing · {incomingBacklinks.length} incoming
                  </span>
                </button>

                {backlinksOpen && (
                  <div className="grid grid-cols-1 gap-3 border-t border-white/[0.06] p-3.5 sm:grid-cols-2">
                    {/* Outgoing Links */}
                    <div>
                      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                        <ArrowRight size={12} className="text-zinc-500" />
                        Outgoing Links ({outgoingLinks.length})
                      </p>
                      {outgoingLinks.length === 0 ? (
                        <p className="text-[11px] text-zinc-600">
                          No outgoing <code className="font-mono">[[wikilinks]]</code> yet.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {outgoingLinks.map(({ targetTitle, note }) => (
                            <button
                              key={targetTitle}
                              type="button"
                              onClick={() => handleNavigateWikiLink(targetTitle, note?.id)}
                              className={cn(
                                'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition',
                                note
                                  ? 'border-indigo-400/25 bg-indigo-500/10 text-indigo-200 hover:bg-indigo-500/20'
                                  : 'border-dashed border-white/15 text-zinc-400 hover:border-white/30 hover:text-zinc-200',
                              )}
                            >
                              <Link2 size={10} />
                              <span>{note ? note.title : `${targetTitle} (create)`}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Incoming Backlinks */}
                    <div>
                      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                        <ArrowLeft size={12} className="text-zinc-500" />
                        Incoming Backlinks ({incomingBacklinks.length})
                      </p>
                      {incomingBacklinks.length === 0 ? (
                        <p className="text-[11px] text-zinc-600">
                          No other notes link to this note yet.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {incomingBacklinks.map(({ note, snippet }) => (
                            <button
                              key={note.id}
                              type="button"
                              onClick={() => selectNote(note)}
                              className="block w-full rounded-md border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 text-left transition hover:border-white/[0.14] hover:bg-white/[0.05]"
                            >
                              <p className="truncate text-xs font-medium text-zinc-200">
                                {note.title}
                              </p>
                              {snippet && (
                                <p className="mt-0.5 line-clamp-1 text-[11px] text-zinc-500">
                                  {snippet}
                                </p>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </form>
          </section>
        </div>
      </div>
    </AppShell>
  );
}

export default function NotesPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="flex min-h-[400px] items-center justify-center text-xs text-zinc-500">
            Loading notes workspace...
          </div>
        </AppShell>
      }
    >
      <NotesWorkspaceInner />
    </Suspense>
  );
}
