export interface GraphNoteInput {
  id: string;
  title: string;
  body: string;
  folder: string;
  tags: string[];
  pinned: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface NoteGraphNode {
  id: string;
  title: string;
  folder: string;
  tags: string[];
  pinned: boolean;
  excerpt: string;
  connectionCount: number;
  outgoingIds: string[];
  incomingIds: string[];
  updatedAt: string;
}

export type GraphEdgeType = 'explicit' | 'tag' | 'suggested';

export interface NoteGraphEdge {
  id: string;
  source: string;
  target: string;
  type: GraphEdgeType;
  weight: number;
  label?: string;
}

export interface NoteGraphPayload {
  nodes: NoteGraphNode[];
  edges: NoteGraphEdge[];
  folders: string[];
  tags: string[];
}

export interface RagRetrievedNote {
  id: string;
  title: string;
  folder: string;
  tags: string[];
  excerpt: string;
  score: number;
  role: 'seed' | 'graph-neighbor';
  hop: number;
  via?: string;
}

export interface RagRelationship {
  sourceId: string;
  sourceTitle: string;
  targetId: string;
  targetTitle: string;
  type: GraphEdgeType;
  label: string;
}

export interface RagRetrievalResult {
  seedNotes: RagRetrievedNote[];
  graphNotes: RagRetrievedNote[];
  relationships: RagRelationship[];
  contextBlock: string;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one',
  'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'man', 'new', 'now', 'old', 'see',
  'two', 'way', 'who', 'did', 'its', 'let', 'put', 'say', 'she', 'too', 'use', 'with', 'that',
  'this', 'from', 'have', 'they', 'will', 'what', 'when', 'make', 'like', 'time', 'just',
  'know', 'take', 'into', 'year', 'your', 'good', 'some', 'them', 'than', 'then', 'look',
  'only', 'come', 'over', 'also', 'back', 'after', 'work', 'well', 'even', 'want', 'give',
  'most', 'about', 'there', 'their', 'which', 'would', 'could', 'should', 'where', 'these',
  'those', 'being', 'using', 'notes', 'note', 'what', 'does', 'tell', 'show', 'give', 'help',
]);

/**
 * Extracts wiki-link targets from markdown text.
 * Supports [[Note Title]] and [[Note Title|Display Alias]].
 */
export function extractWikiLinks(body: string): string[] {
  if (!body) return [];
  const regex = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
  const targets: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(body)) !== null) {
    const target = match[1].trim();
    if (target) targets.push(target);
  }
  return Array.from(new Set(targets));
}

export function normalizeTitle(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function stripMarkdownForExcerpt(body: string, maxLen = 180): string {
  const cleaned = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, t, alias) => alias || t)
    .replace(/^>\s*\[!\w+\]\s*/gm, '')
    .replace(/[#>*_`~-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen).trimEnd()}…`;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9#\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^#+/, ''))
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

/**
 * Builds TF-IDF vectors for notes to compute lightweight keyword/semantic similarity.
 */
function buildTfIdfVectors(notes: GraphNoteInput[]): Map<string, Map<string, number>> {
  const docFreq = new Map<string, number>();
  const termCountsByNote = new Map<string, Map<string, number>>();

  for (const note of notes) {
    const tokens = [
      ...tokenize(note.title),
      ...tokenize(note.title), // title weight 2x
      ...note.tags.flatMap((t) => tokenize(t)),
      ...tokenize(note.body),
    ];
    const counts = new Map<string, number>();
    const seen = new Set<string>();
    for (const token of tokens) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
      if (!seen.has(token)) {
        seen.add(token);
        docFreq.set(token, (docFreq.get(token) ?? 0) + 1);
      }
    }
    termCountsByNote.set(note.id, counts);
  }

  const N = Math.max(notes.length, 1);
  const vectors = new Map<string, Map<string, number>>();

  for (const note of notes) {
    const counts = termCountsByNote.get(note.id) ?? new Map();
    const vec = new Map<string, number>();
    let normSq = 0;
    for (const [term, tf] of counts.entries()) {
      const df = docFreq.get(term) ?? 1;
      const idf = Math.log((N + 1) / (df + 1)) + 1;
      const val = (1 + Math.log(tf)) * idf;
      vec.set(term, val);
      normSq += val * val;
    }
    const norm = Math.sqrt(normSq) || 1;
    for (const [term, val] of vec.entries()) {
      vec.set(term, val / norm);
    }
    vectors.set(note.id, vec);
  }

  return vectors;
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
  for (const [term, val] of smaller.entries()) {
    const other = larger.get(term);
    if (other !== undefined) {
      dot += val * other;
    }
  }
  return dot;
}

export function buildNoteGraph(notes: GraphNoteInput[]): NoteGraphPayload {
  const titleMap = new Map<string, GraphNoteInput>();
  for (const note of notes) {
    titleMap.set(normalizeTitle(note.title), note);
  }

  const outgoingMap = new Map<string, Set<string>>();
  const incomingMap = new Map<string, Set<string>>();
  for (const note of notes) {
    outgoingMap.set(note.id, new Set());
    incomingMap.set(note.id, new Set());
  }

  const edges: NoteGraphEdge[] = [];
  const explicitPairKeys = new Set<string>();

  // 1. Explicit [[wikilink]] edges
  for (const note of notes) {
    const links = extractWikiLinks(note.body);
    for (const linkTitle of links) {
      const target = titleMap.get(normalizeTitle(linkTitle));
      if (!target || target.id === note.id) continue;
      outgoingMap.get(note.id)!.add(target.id);
      incomingMap.get(target.id)!.add(note.id);
      const directedKey = `${note.id}->${target.id}`;
      const undirectedKey = [note.id, target.id].sort().join('::');
      explicitPairKeys.add(undirectedKey);
      if (!edges.some((e) => e.id === `exp:${directedKey}`)) {
        edges.push({
          id: `exp:${directedKey}`,
          source: note.id,
          target: target.id,
          type: 'explicit',
          weight: 1,
          label: 'links to',
        });
      }
    }
  }

  // 2. Shared tag edges
  for (let i = 0; i < notes.length; i++) {
    for (let j = i + 1; j < notes.length; j++) {
      const a = notes[i];
      const b = notes[j];
      const shared = a.tags.filter((t) => b.tags.includes(t));
      if (shared.length > 0) {
        const pairKey = [a.id, b.id].sort().join('::');
        edges.push({
          id: `tag:${pairKey}`,
          source: a.id,
          target: b.id,
          type: 'tag',
          weight: Math.min(1, 0.35 + shared.length * 0.2),
          label: shared.map((t) => `#${t}`).join(', '),
        });
      }
    }
  }

  // 3. Suggested / semantic similarity edges (TF-IDF cosine)
  const vectors = buildTfIdfVectors(notes);
  for (let i = 0; i < notes.length; i++) {
    for (let j = i + 1; j < notes.length; j++) {
      const a = notes[i];
      const b = notes[j];
      const pairKey = [a.id, b.id].sort().join('::');
      if (explicitPairKeys.has(pairKey)) continue;
      const sim = cosineSimilarity(vectors.get(a.id)!, vectors.get(b.id)!);
      if (sim >= 0.16) {
        edges.push({
          id: `sug:${pairKey}`,
          source: a.id,
          target: b.id,
          type: 'suggested',
          weight: Number(sim.toFixed(2)),
          label: `${Math.round(sim * 100)}% related`,
        });
      }
    }
  }

  // Connection counts based on explicit + shared tags + suggested (weighted cleanly by degree)
  const degreeMap = new Map<string, Set<string>>();
  for (const note of notes) degreeMap.set(note.id, new Set());
  for (const edge of edges) {
    if (edge.type === 'explicit' || edge.type === 'tag') {
      degreeMap.get(edge.source)?.add(edge.target);
      degreeMap.get(edge.target)?.add(edge.source);
    }
  }

  const foldersSet = new Set<string>();
  const tagsSet = new Set<string>();

  const nodes: NoteGraphNode[] = notes.map((note) => {
    const folder = note.folder?.trim() || 'General';
    foldersSet.add(folder);
    note.tags.forEach((t) => tagsSet.add(t));

    return {
      id: note.id,
      title: note.title,
      folder,
      tags: note.tags,
      pinned: note.pinned,
      excerpt: stripMarkdownForExcerpt(note.body, 160),
      connectionCount: degreeMap.get(note.id)?.size ?? 0,
      outgoingIds: Array.from(outgoingMap.get(note.id) ?? []),
      incomingIds: Array.from(incomingMap.get(note.id) ?? []),
      updatedAt:
        typeof note.updatedAt === 'string' ? note.updatedAt : note.updatedAt.toISOString(),
    };
  });

  return {
    nodes,
    edges,
    folders: Array.from(foldersSet).sort(),
    tags: Array.from(tagsSet).sort(),
  };
}

/**
 * Hybrid BM25/TF-IDF + keyword/tag retrieval with optional 1-2 hop Mind Graph expansion.
 */
export function retrieveNotesWithGraphContext(
  notes: GraphNoteInput[],
  query: string,
  options: {
    includeGraphContext: boolean;
    maxSeedNotes?: number;
    maxHops?: number;
    charBudget?: number;
  },
): RagRetrievalResult {
  if (notes.length === 0 || !query.trim()) {
    return { seedNotes: [], graphNotes: [], relationships: [], contextBlock: '' };
  }

  const maxSeedNotes = options.maxSeedNotes ?? 4;
  const maxHops = options.maxHops ?? 2;
  const charBudget = options.charBudget ?? 6000;

  const queryLower = query.toLowerCase();
  const queryTokens = tokenize(query);
  const noteById = new Map(notes.map((n) => [n.id, n]));

  // Document frequency for BM25-like IDF weighting
  const N = notes.length;
  const df = new Map<string, number>();
  const noteTokensMap = new Map<string, { titleTokens: string[]; bodyTokens: string[] }>();
  let totalBodyLen = 0;

  for (const note of notes) {
    const titleTokens = tokenize(note.title);
    const bodyTokens = tokenize(note.body);
    totalBodyLen += bodyTokens.length;
    noteTokensMap.set(note.id, { titleTokens, bodyTokens });

    const unique = new Set([...titleTokens, ...bodyTokens, ...note.tags.map((t) => t.toLowerCase())]);
    for (const token of unique) {
      df.set(token, (df.get(token) ?? 0) + 1);
    }
  }
  const avgDocLen = Math.max(totalBodyLen / N, 1);

  // Score each note
  const scored = notes.map((note) => {
    const { titleTokens, bodyTokens } = noteTokensMap.get(note.id)!;
    const titleLower = note.title.toLowerCase();
    const bodyLower = note.body.toLowerCase();
    const folderLower = (note.folder || 'general').toLowerCase();

    let score = 0;

    // Exact phrase or title match boost
    if (queryLower.includes(titleLower) && titleLower.length >= 3) {
      score += 8;
    }

    // Tag direct hit boost
    for (const tag of note.tags) {
      const t = tag.toLowerCase();
      if (queryLower.includes(`#${t}`) || queryTokens.includes(t)) {
        score += 3.5;
      }
    }

    // Folder match boost
    if (queryLower.includes(folderLower) && folderLower !== 'general') {
      score += 1.5;
    }

    // BM25-like scoring over title + body
    const k1 = 1.2;
    const b = 0.75;
    const bodyCount = new Map<string, number>();
    for (const tok of bodyTokens) bodyCount.set(tok, (bodyCount.get(tok) ?? 0) + 1);
    const titleCount = new Map<string, number>();
    for (const tok of titleTokens) titleCount.set(tok, (titleCount.get(tok) ?? 0) + 1);

    for (const qt of queryTokens) {
      const docFreq = df.get(qt) ?? 0;
      const idf = Math.log((N - docFreq + 0.5) / (docFreq + 0.5) + 1);
      const tfBody = bodyCount.get(qt) ?? 0;
      const tfTitle = titleCount.get(qt) ?? 0;

      if (tfTitle > 0) {
        score += idf * 2.8 * ((tfTitle * (k1 + 1)) / (tfTitle + k1));
      }
      if (tfBody > 0) {
        const dlNorm = 1 - b + b * (bodyTokens.length / avgDocLen);
        score += idf * ((tfBody * (k1 + 1)) / (tfBody + k1 * dlNorm));
      }

      // Partial substring fallback for compound words
      if (tfTitle === 0 && tfBody === 0 && (titleLower.includes(qt) || bodyLower.includes(qt))) {
        score += 0.45;
      }
    }

    // Slight pinned preference when tied
    if (score > 0 && note.pinned) score += 0.25;

    return { note, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // Select top seed notes; if user asks a broad question ("summarize my notes"), fallback to pinned/recent notes
  let seeds = scored.filter((s) => s.score > 0.35).slice(0, maxSeedNotes);
  if (seeds.length === 0) {
    seeds = scored.slice(0, Math.min(3, notes.length));
  }

  const seedNotes: RagRetrievedNote[] = seeds.map(({ note, score }) => ({
    id: note.id,
    title: note.title,
    folder: note.folder || 'General',
    tags: note.tags,
    excerpt: stripMarkdownForExcerpt(note.body, 220),
    score: Number(score.toFixed(2)),
    role: 'seed',
    hop: 0,
  }));

  const graphNotes: RagRetrievedNote[] = [];
  const relationships: RagRelationship[] = [];

  if (options.includeGraphContext && seedNotes.length > 0) {
    const graph = buildNoteGraph(notes);
    const adjacency = new Map<string, Array<{ neighborId: string; edge: NoteGraphEdge }>>();
    for (const n of notes) adjacency.set(n.id, []);
    for (const edge of graph.edges) {
      adjacency.get(edge.source)?.push({ neighborId: edge.target, edge });
      adjacency.get(edge.target)?.push({ neighborId: edge.source, edge });
    }

    const visited = new Set<string>(seedNotes.map((s) => s.id));
    const frontier: Array<{ id: string; hop: number }> = seedNotes.map((s) => ({
      id: s.id,
      hop: 0,
    }));
    const seenRelKeys = new Set<string>();
    const maxGraphNeighbors = 5;

    while (frontier.length > 0 && graphNotes.length < maxGraphNeighbors) {
      const current = frontier.shift()!;
      if (current.hop >= maxHops) continue;

      const neighbors = (adjacency.get(current.id) ?? []).slice().sort((a, b) => {
        // Prioritize explicit wikilinks > shared tags > suggested similarity
        const typeOrder = (t: GraphEdgeType) => (t === 'explicit' ? 3 : t === 'tag' ? 2 : 1);
        const diff = typeOrder(b.edge.type) - typeOrder(a.edge.type);
        if (diff !== 0) return diff;
        return b.edge.weight - a.edge.weight;
      });

      for (const { neighborId, edge } of neighbors) {
        const sourceNote = noteById.get(edge.source);
        const targetNote = noteById.get(edge.target);
        if (!sourceNote || !targetNote) continue;

        const relKey = `${edge.source}:${edge.target}:${edge.type}`;
        if (!seenRelKeys.has(relKey)) {
          seenRelKeys.add(relKey);
          const label =
            edge.type === 'explicit'
              ? 'links to'
              : edge.type === 'tag'
                ? `shares ${edge.label}`
                : `related (${edge.label})`;
          relationships.push({
            sourceId: sourceNote.id,
            sourceTitle: sourceNote.title,
            targetId: targetNote.id,
            targetTitle: targetNote.title,
            type: edge.type,
            label,
          });
        }

        if (!visited.has(neighborId) && graphNotes.length < maxGraphNeighbors) {
          visited.add(neighborId);
          const neighborNote = noteById.get(neighborId);
          const fromNote = noteById.get(current.id);
          if (neighborNote) {
            graphNotes.push({
              id: neighborNote.id,
              title: neighborNote.title,
              folder: neighborNote.folder || 'General',
              tags: neighborNote.tags,
              excerpt: stripMarkdownForExcerpt(neighborNote.body, 200),
              score: edge.weight,
              role: 'graph-neighbor',
              hop: current.hop + 1,
              via: fromNote
                ? `${fromNote.title} (${edge.type === 'explicit' ? 'wikilink' : edge.label || edge.type})`
                : undefined,
            });
            frontier.push({ id: neighborId, hop: current.hop + 1 });
          }
        }
      }
    }
  }

  // Build structured context block within charBudget
  const lines: string[] = [];
  if (relationships.length > 0) {
    lines.push('### Mind Graph Relationships');
    for (const rel of relationships.slice(0, 12)) {
      lines.push(`- ${rel.sourceTitle} -[${rel.label}]-> ${rel.targetTitle}`);
    }
    lines.push('');
  }

  lines.push('### Retrieved Notes');
  let usedChars = lines.join('\n').length;

  const allSelected = [...seedNotes, ...graphNotes];
  for (const item of allSelected) {
    const fullNote = noteById.get(item.id);
    if (!fullNote) continue;

    const header =
      item.role === 'seed'
        ? `#### [${fullNote.title}] (Primary Match | Folder: ${fullNote.folder} | Tags: ${fullNote.tags.map((t) => `#${t}`).join(' ') || 'none'})`
        : `#### [${fullNote.title}] (Connected Hop ${item.hop} via ${item.via || 'graph'} | Folder: ${fullNote.folder} | Tags: ${fullNote.tags.map((t) => `#${t}`).join(' ') || 'none'})`;

    const remaining = charBudget - usedChars - header.length - 40;
    if (remaining <= 120) break;

    const bodyLimit = item.role === 'seed' ? Math.min(remaining, 1100) : Math.min(remaining, 650);
    const bodySnippet =
      fullNote.body.length > bodyLimit
        ? `${fullNote.body.slice(0, bodyLimit).trimEnd()}…`
        : fullNote.body;

    const block = `${header}\n${bodySnippet || '(Empty note)'}\n`;
    lines.push(block);
    usedChars += block.length;
  }

  return {
    seedNotes,
    graphNotes,
    relationships: relationships.slice(0, 12),
    contextBlock: lines.join('\n').trim(),
  };
}
