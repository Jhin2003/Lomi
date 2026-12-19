'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { FileText, RefreshCw } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { MindGraph } from '@/components/notes/mind-graph';
import { useAuth } from '@/context/auth-context';
import { ApiError, notesApi } from '@/lib/api';
import type { NoteGraphPayload } from '@/lib/types';

function MindGraphInner() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const initialSelectedId = searchParams.get('select');
  const [graph, setGraph] = useState<NoteGraphPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadGraph = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await notesApi.graph();
      setGraph(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load Mind Graph');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) loadGraph();
  }, [user, loadGraph]);

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-medium tracking-tight text-zinc-100">Mind Graph</h1>
            <p className="mt-0.5 text-sm text-zinc-500">
              Explore how your notes connect through{' '}
              <code className="rounded bg-white/[0.06] px-1 py-0.5 font-mono text-xs text-zinc-300">
                [[wikilinks]]
              </code>
              , shared <code className="rounded bg-white/[0.06] px-1 py-0.5 font-mono text-xs text-zinc-300">#tags</code>, and semantic similarity.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadGraph}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/[0.04] hover:text-zinc-100"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <Link
              href="/notes"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-white"
            >
              <FileText size={14} strokeWidth={1.75} />
              <span>Notes Editor</span>
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {loading && !graph ? (
          <div className="flex h-[560px] items-center justify-center rounded-xl border border-white/[0.06] bg-[#111113] text-xs text-zinc-500">
            Mapping your Mind Graph...
          </div>
        ) : graph ? (
          <MindGraph graph={graph} initialSelectedId={initialSelectedId} />
        ) : null}
      </div>
    </AppShell>
  );
}

export default function MindGraphPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="flex h-[560px] items-center justify-center text-xs text-zinc-500">
            Mapping your Mind Graph...
          </div>
        </AppShell>
      }
    >
      <MindGraphInner />
    </Suspense>
  );
}
