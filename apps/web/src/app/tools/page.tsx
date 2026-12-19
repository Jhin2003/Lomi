'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  ArrowUp,
  Bot,
  ChevronDown,
  ChevronRight,
  FileText,
  Grid2X2,
  Link2,
  MessageSquare,
  Network,
  RefreshCw,
  RotateCcw,
  User as UserIcon,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PixelConverter } from '@/components/tools/pixel-converter';
import { useAuth } from '@/context/auth-context';
import { ApiError, toolsApi } from '@/lib/api';
import type { AiChatMessage, AiTalkRagContext, AiTalkStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

type ActiveTool = 'ai-talk' | 'pixel-converter';

const TOOLS_LIST: {
  id: ActiveTool;
  name: string;
  description: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
}[] = [
  {
    id: 'ai-talk',
    name: 'AI Talk',
    description: 'Private local assistant with Notes & Mind Graph RAG',
    icon: MessageSquare,
  },
  {
    id: 'pixel-converter',
    name: 'Pixel Converter',
    description: 'Crisp image-to-pixel resolution downscaler',
    icon: Grid2X2,
  },
];

/**
 * Renders assistant text with clickable inline [Note Title] citation pills
 * when the note is present in the message's ragContext.
 */
function AssistantMessageContent({
  content,
  ragContext,
}: {
  content: string;
  ragContext?: AiTalkRagContext;
}) {
  if (!ragContext || (!ragContext.seedNotes.length && !ragContext.graphNotes.length)) {
    return <>{content}</>;
  }

  const allSources = [...ragContext.seedNotes, ...ragContext.graphNotes];
  const byLowerTitle = new Map(allSources.map((n) => [n.title.toLowerCase(), n]));

  // Split on [Note Title] brackets or **bold** spans
  const parts = content.split(/(\[[^\]\n]{2,120}\]|\*\*[^*\n]+\*\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={idx} className="font-semibold text-zinc-100">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('[') && part.endsWith(']')) {
          const inner = part.slice(1, -1).trim();
          const match = byLowerTitle.get(inner.toLowerCase());
          if (match) {
            return (
              <Link
                key={idx}
                href={`/notes?note=${match.id}`}
                className="mx-0.5 inline-flex items-center gap-1 rounded border border-indigo-400/30 bg-indigo-500/15 px-1.5 py-0.5 text-[12px] font-medium text-indigo-200 transition hover:border-indigo-400/60 hover:bg-indigo-500/25 align-baseline"
                title={`Open note: ${match.title}`}
              >
                <FileText size={10} className="shrink-0" />
                <span>{match.title}</span>
              </Link>
            );
          }
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}

function RagSourcesDrawer({ ragContext }: { ragContext: AiTalkRagContext }) {
  const [open, setOpen] = useState(false);
  const allNotes = [...ragContext.seedNotes, ...ragContext.graphNotes];
  if (allNotes.length === 0) return null;

  return (
    <div className="mt-2.5 space-y-2 border-t border-white/[0.06] pt-2.5">
      {/* Clickable Source Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
          Sources
        </span>
        {allNotes.map((note) => {
          const isCited = ragContext.citedNoteIds.includes(note.id);
          return (
            <Link
              key={note.id}
              href={`/notes?note=${note.id}`}
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition',
                note.role === 'seed'
                  ? isCited
                    ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25'
                    : 'border-white/[0.1] bg-white/[0.05] text-zinc-300 hover:bg-white/[0.09]'
                  : 'border-violet-400/30 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20',
              )}
              title={
                note.role === 'seed'
                  ? `Primary note match (${note.folder})`
                  : `Graph hop ${note.hop} via ${note.via || 'Mind Graph'}`
              }
            >
              {note.role === 'seed' ? <FileText size={10} /> : <Network size={10} />}
              <span>{note.title}</span>
            </Link>
          );
        })}
      </div>

      {/* Collapsible Sources & Graph Path Used Drawer */}
      <div className="rounded-lg border border-white/[0.06] bg-[#09090B]/80">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between px-3 py-1.5 text-[11px] font-medium text-zinc-400 transition hover:text-zinc-200"
        >
          <span className="inline-flex items-center gap-1.5">
            {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            <span>Sources &amp; Graph Path Used</span>
          </span>
          <span className="text-[10px] text-zinc-500 tabular-nums">
            {ragContext.seedNotes.length} seed
            {ragContext.graphEnabled
              ? ` · ${ragContext.graphNotes.length} graph hops · ${ragContext.relationships.length} edges`
              : ''}
          </span>
        </button>

        {open && (
          <div className="space-y-3 border-t border-white/[0.06] px-3 py-2.5 text-xs">
            {/* Seed Notes */}
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Primary Retrieved Notes
              </p>
              <div className="space-y-1.5">
                {ragContext.seedNotes.map((n) => (
                  <Link
                    key={n.id}
                    href={`/notes?note=${n.id}`}
                    className="block rounded-md border border-white/[0.05] bg-white/[0.02] px-2.5 py-1.5 transition hover:border-white/[0.14]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-zinc-200">{n.title}</span>
                      <span className="text-[10px] text-zinc-500">{n.folder}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-zinc-500">{n.excerpt}</p>
                  </Link>
                ))}
              </div>
            </div>

            {/* Graph Relationships */}
            {ragContext.graphEnabled && ragContext.relationships.length > 0 && (
              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Mind Graph Paths Traversed
                </p>
                <div className="space-y-1">
                  {ragContext.relationships.slice(0, 8).map((rel, i) => (
                    <div
                      key={i}
                      className="flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-400"
                    >
                      <Link
                        href={`/notes?note=${rel.sourceId}`}
                        className="font-medium text-zinc-200 hover:underline"
                      >
                        {rel.sourceTitle}
                      </Link>
                      <span className="inline-flex items-center gap-1 rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-indigo-300">
                        <Link2 size={9} />
                        {rel.label}
                        <ArrowRight size={9} />
                      </span>
                      <Link
                        href={`/notes?note=${rel.targetId}`}
                        className="font-medium text-zinc-200 hover:underline"
                      >
                        {rel.targetTitle}
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Expanded Graph Neighbor Notes */}
            {ragContext.graphEnabled && ragContext.graphNotes.length > 0 && (
              <div>
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  Connected Graph Neighbors (1–2 Hops)
                </p>
                <div className="space-y-1.5">
                  {ragContext.graphNotes.map((n) => (
                    <Link
                      key={n.id}
                      href={`/notes?note=${n.id}`}
                      className="block rounded-md border border-violet-500/15 bg-violet-500/[0.04] px-2.5 py-1.5 transition hover:border-violet-400/30"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-violet-200">{n.title}</span>
                        <span className="text-[10px] text-zinc-500">
                          Hop {n.hop} {n.via ? `via ${n.via}` : ''}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-zinc-500">{n.excerpt}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ToolsPageInner() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const requestedTool = searchParams.get('tool');

  const [activeTool, setActiveTool] = useState<ActiveTool>(
    requestedTool === 'pixel-converter' ? 'pixel-converter' : 'ai-talk',
  );
  const [status, setStatus] = useState<AiTalkStatus | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Notes RAG + Mind Graph Context toggles
  const [useNotes, setUseNotes] = useState(true);
  const [includeGraphContext, setIncludeGraphContext] = useState(true);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (requestedTool === 'pixel-converter') {
      setActiveTool('pixel-converter');
    } else if (requestedTool === 'ai-talk') {
      setActiveTool('ai-talk');
    }
  }, [requestedTool]);

  const checkStatus = useCallback(async () => {
    setCheckingStatus(true);
    try {
      const s = await toolsApi.aiStatus();
      setStatus(s);
    } catch {
      setStatus(null);
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    if (user) checkStatus();
  }, [user, checkStatus]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    const nextMessages: AiChatMessage[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setError(null);
    setSending(true);

    try {
      const res = await toolsApi.aiTalk(nextMessages, {
        useNotes,
        includeGraphContext: useNotes && includeGraphContext,
      });
      setMessages((prev) => [
        ...prev,
        {
          ...res.message,
          ragContext: res.ragContext,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to get a response from AI Talk. Check Ollama status.',
      );
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const resetChat = () => {
    setMessages([]);
    setError(null);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-medium tracking-tight text-zinc-100">Tools</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Built-in local utilities integrated into your Personal OS.
            </p>
          </div>
        </div>

        {/* Extensible Tool Switcher */}
        <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] pb-4">
          {TOOLS_LIST.map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition',
                  activeTool === tool.id
                    ? 'bg-white/[0.08] text-zinc-100'
                    : 'text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200',
                )}
              >
                <Icon
                  size={15}
                  strokeWidth={1.5}
                  className={activeTool === tool.id ? 'text-zinc-200' : 'text-zinc-500'}
                />
                <span>{tool.name}</span>
              </button>
            );
          })}
        </div>

        {/* AI Talk Workspace */}
        {activeTool === 'ai-talk' && (
          <section className="flex h-[calc(100vh-14.5rem)] min-h-[520px] flex-col overflow-hidden rounded-xl border border-white/[0.06] bg-[#111113]">
            {/* Top Status & Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    checkingStatus
                      ? 'bg-zinc-500'
                      : status?.reachable && status?.modelReady
                        ? 'bg-emerald-400'
                        : status?.reachable
                          ? 'bg-amber-400'
                          : 'bg-red-400',
                  )}
                />
                <span className="text-sm font-medium text-zinc-100">AI Talk</span>
                <span className="rounded bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] text-zinc-400">
                  {status?.model || 'ministral-3:3b'}
                </span>
                {useNotes && (
                  <span className="hidden rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium text-indigo-300 sm:inline">
                    {includeGraphContext ? 'Notes + Graph RAG' : 'Notes RAG'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={checkStatus}
                  disabled={checkingStatus}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.06] px-2.5 py-1 text-xs text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-100"
                  title="Refresh Ollama status"
                >
                  <RefreshCw
                    size={13}
                    strokeWidth={1.5}
                    className={cn(checkingStatus && 'animate-spin')}
                  />
                  <span>Status</span>
                </button>
                <button
                  type="button"
                  onClick={resetChat}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.06] px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.04] hover:text-zinc-100"
                >
                  <RotateCcw size={13} strokeWidth={1.5} />
                  <span>New Chat</span>
                </button>
              </div>
            </div>

            {/* Connection / Model Pull Banner when not ready */}
            {!checkingStatus && status && (!status.reachable || !status.modelReady) && (
              <div className="border-b border-white/[0.06] bg-white/[0.02] px-5 py-2.5 text-xs text-zinc-400">
                {status.message}
              </div>
            )}

            {/* Message History */}
            <div className="flex-1 overflow-y-auto px-5 py-5">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-zinc-950 text-zinc-400">
                    <Bot size={18} strokeWidth={1.5} />
                  </div>
                  <p className="mt-3 text-sm font-medium text-zinc-200">
                    Start a conversation with AI Talk
                  </p>
                  <p className="mt-1 max-w-md text-xs text-zinc-500">
                    Runs locally on your Ollama container. Enable{' '}
                    <span className="text-zinc-300">Use Notes</span> and{' '}
                    <span className="text-zinc-300">Mind Graph Context</span> below to ground
                    answers in your personal notes and linked knowledge graph.
                  </p>
                </div>
              ) : (
                <div className="mx-auto max-w-3xl space-y-4">
                  {messages.map((msg, idx) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div
                        key={idx}
                        className={cn('flex items-start gap-3', isUser && 'flex-row-reverse')}
                      >
                        <div
                          className={cn(
                            'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.08]',
                            isUser ? 'bg-zinc-100 text-zinc-950' : 'bg-zinc-950 text-zinc-400',
                          )}
                        >
                          {isUser ? (
                            <UserIcon size={14} strokeWidth={1.75} />
                          ) : (
                            <Bot size={14} strokeWidth={1.5} />
                          )}
                        </div>
                        <div
                          className={cn(
                            'max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed',
                            isUser
                              ? 'whitespace-pre-wrap bg-white/[0.08] text-zinc-100'
                              : 'border border-white/[0.06] bg-zinc-950/80 text-zinc-200',
                          )}
                        >
                          <div className="whitespace-pre-wrap">
                            {isUser ? (
                              msg.content
                            ) : (
                              <AssistantMessageContent
                                content={msg.content}
                                ragContext={msg.ragContext}
                              />
                            )}
                          </div>
                          {!isUser && msg.ragContext?.enabled && (
                            <RagSourcesDrawer ragContext={msg.ragContext} />
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {sending && (
                    <div className="flex items-start gap-3">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-zinc-950 text-zinc-400">
                        <Bot size={14} strokeWidth={1.5} />
                      </div>
                      <div className="rounded-xl border border-white/[0.06] bg-zinc-950/80 px-3.5 py-2.5 text-xs text-zinc-400">
                        {useNotes
                          ? includeGraphContext
                            ? 'Searching notes & traversing Mind Graph...'
                            : 'Searching notes...'
                          : 'Thinking...'}
                      </div>
                    </div>
                  )}

                  <div ref={bottomRef} />
                </div>
              )}
            </div>

            {error && (
              <div className="mx-5 mb-2 rounded-lg border border-red-500/20 bg-red-500/10 px-3.5 py-2 text-xs text-red-300">
                {error}
              </div>
            )}

            {/* Input Bar + Subtle Notes / Mind Graph Toggles */}
            <div className="border-t border-white/[0.06] p-3.5">
              <div className="mx-auto max-w-3xl space-y-2">
                {/* Clean Grounding Toggles */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setUseNotes((v) => !v)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                      useNotes
                        ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200'
                        : 'border-white/[0.08] bg-zinc-950 text-zinc-500 hover:text-zinc-300',
                    )}
                  >
                    <FileText size={11} />
                    <span>Use Notes</span>
                    <span
                      className={cn(
                        'ml-0.5 h-1.5 w-1.5 rounded-full',
                        useNotes ? 'bg-indigo-400' : 'bg-zinc-600',
                      )}
                    />
                  </button>

                  <button
                    type="button"
                    disabled={!useNotes}
                    onClick={() => setIncludeGraphContext((v) => !v)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40',
                      useNotes && includeGraphContext
                        ? 'border-violet-400/40 bg-violet-500/15 text-violet-200'
                        : 'border-white/[0.08] bg-zinc-950 text-zinc-500 hover:text-zinc-300',
                    )}
                  >
                    <Network size={11} />
                    <span>Include Mind Graph Context</span>
                    <span
                      className={cn(
                        'ml-0.5 h-1.5 w-1.5 rounded-full',
                        useNotes && includeGraphContext ? 'bg-violet-400' : 'bg-zinc-600',
                      )}
                    />
                  </button>
                </div>

                {/* Composer */}
                <div className="flex items-end gap-2 rounded-lg border border-white/[0.08] bg-zinc-950 p-2 focus-within:border-white/[0.2]">
                  <textarea
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      useNotes
                        ? 'Ask about your notes, habits, plans, or linked ideas...'
                        : 'Ask anything... (Enter to send, Shift+Enter for new line)'
                    }
                    className="max-h-36 flex-1 resize-none bg-transparent px-2 py-1 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={sendMessage}
                    disabled={sending || !input.trim()}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-zinc-100 text-zinc-950 transition hover:bg-white disabled:opacity-40"
                    aria-label="Send message"
                  >
                    <ArrowUp size={15} strokeWidth={2} />
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Pixel Converter Workspace */}
        {activeTool === 'pixel-converter' && <PixelConverter />}
      </div>
    </AppShell>
  );
}

export default function ToolsPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="flex min-h-[400px] items-center justify-center text-xs text-zinc-500">
            Loading tools...
          </div>
        </AppShell>
      }
    >
      <ToolsPageInner />
    </Suspense>
  );
}
