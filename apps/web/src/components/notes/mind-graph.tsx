'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Compass,
  Folder,
  GitFork,
  Link2,
  Maximize2,
  Search,
  Sparkles,
  Tag,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { GraphEdgeType, NoteGraphEdge, NoteGraphNode, NoteGraphPayload } from '@/lib/types';
import { cn } from '@/lib/utils';

interface SimNode extends NoteGraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
}

const FOLDER_PALETTE = [
  '#818cf8', // indigo-400
  '#34d399', // emerald-400
  '#fbbf24', // amber-400
  '#38bdf8', // sky-400
  '#f472b6', // pink-400
  '#a78bfa', // violet-400
  '#fb923c', // orange-400
  '#2dd4bf', // teal-400
];

function getFolderColor(folder: string, folders: string[]): string {
  const idx = folders.indexOf(folder);
  if (idx === -1) return '#a1a1aa';
  return FOLDER_PALETTE[idx % FOLDER_PALETTE.length];
}

interface MindGraphProps {
  graph: NoteGraphPayload;
  initialSelectedId?: string | null;
}

export function MindGraph({ graph, initialSelectedId }: MindGraphProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Layer toggles
  const [showExplicit, setShowExplicit] = useState(true);
  const [showTags, setShowTags] = useState(true);
  const [showSuggested, setShowSuggested] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Selection & Local Graph mode
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(initialSelectedId ?? null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [localGraphMode, setLocalGraphMode] = useState(false);
  const [localHops, setLocalHops] = useState<1 | 2>(1);

  // Camera transform ref (pan & zoom)
  const cameraRef = useRef({ x: 0, y: 0, scale: 1 });
  const simNodesRef = useRef<SimNode[]>([]);
  const draggingNodeRef = useRef<SimNode | null>(null);
  const isPanningRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const pointerDownPosRef = useRef({ x: 0, y: 0 });
  const hoveredRef = useRef<string | null>(null);
  const selectedRef = useRef<string | null>(null);

  useEffect(() => {
    hoveredRef.current = hoveredNodeId;
  }, [hoveredNodeId]);

  useEffect(() => {
    selectedRef.current = selectedNodeId;
  }, [selectedNodeId]);

  // Enabled edges based on toggles
  const enabledEdges = useMemo(() => {
    return graph.edges.filter((e) => {
      if (e.type === 'explicit') return showExplicit;
      if (e.type === 'tag') return showTags;
      if (e.type === 'suggested') return showSuggested;
      return true;
    });
  }, [graph.edges, showExplicit, showTags, showSuggested]);

  // Compute local neighborhood set if Local Graph mode is active
  const localNeighborhoodIds = useMemo(() => {
    if (!localGraphMode || !selectedNodeId) return null;
    const adj = new Map<string, Set<string>>();
    for (const n of graph.nodes) adj.set(n.id, new Set());
    for (const e of enabledEdges) {
      adj.get(e.source)?.add(e.target);
      adj.get(e.target)?.add(e.source);
    }
    const visited = new Set<string>([selectedNodeId]);
    let frontier = [selectedNodeId];
    for (let h = 0; h < localHops; h++) {
      const next: string[] = [];
      for (const id of frontier) {
        for (const nbr of adj.get(id) ?? []) {
          if (!visited.has(nbr)) {
            visited.add(nbr);
            next.push(nbr);
          }
        }
      }
      frontier = next;
    }
    return visited;
  }, [localGraphMode, selectedNodeId, localHops, graph.nodes, enabledEdges]);

  // Filtered visible nodes & edges
  const { visibleNodes, visibleEdges } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const nodeSet = new Set<string>();

    const nodes = graph.nodes.filter((n) => {
      if (localNeighborhoodIds && !localNeighborhoodIds.has(n.id)) return false;
      if (selectedFolder && n.folder !== selectedFolder) return false;
      if (selectedTag && !n.tags.includes(selectedTag)) return false;
      if (
        q &&
        !n.title.toLowerCase().includes(q) &&
        !n.folder.toLowerCase().includes(q) &&
        !n.tags.some((t) => t.toLowerCase().includes(q))
      ) {
        return false;
      }
      nodeSet.add(n.id);
      return true;
    });

    const edges = enabledEdges.filter((e) => nodeSet.has(e.source) && nodeSet.has(e.target));
    return { visibleNodes: nodes, visibleEdges: edges };
  }, [graph.nodes, enabledEdges, search, selectedFolder, selectedTag, localNeighborhoodIds]);

  // Build adjacency for hover 1-hop highlighting
  const adjacencyMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const n of visibleNodes) map.set(n.id, new Set());
    for (const e of visibleEdges) {
      map.get(e.source)?.add(e.target);
      map.get(e.target)?.add(e.source);
    }
    return map;
  }, [visibleNodes, visibleEdges]);

  // Fit all visible nodes nicely inside the viewport
  const fitToScreen = useCallback(() => {
    const container = containerRef.current;
    const nodes = simNodesRef.current;
    if (!container || nodes.length === 0) return;

    const width = container.clientWidth || 900;
    const height = container.clientHeight || 600;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x - 45);
      maxX = Math.max(maxX, n.x + 45);
      minY = Math.min(minY, n.y - 35);
      maxY = Math.max(maxY, n.y + 35);
    }

    const graphW = Math.max(maxX - minX, 180);
    const graphH = Math.max(maxY - minY, 180);
    const scale = Math.min(1.35, Math.max(0.45, Math.min((width * 0.82) / graphW, (height * 0.82) / graphH)));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    cameraRef.current = {
      x: width / 2 - centerX * scale,
      y: height / 2 - centerY * scale,
      scale,
    };
  }, []);

  // Initialize & run deterministic force-directed layout when visible graph changes
  useEffect(() => {
    const prevMap = new Map(simNodesRef.current.map((n) => [n.id, n]));
    const count = Math.max(visibleNodes.length, 1);

    const simNodes: SimNode[] = visibleNodes.map((n, i) => {
      const prev = prevMap.get(n.id);
      const angle = (i / count) * Math.PI * 2;
      const spread = 130 + Math.sqrt(count) * 42;
      return {
        ...n,
        x: prev ? prev.x : Math.cos(angle) * spread,
        y: prev ? prev.y : Math.sin(angle) * spread,
        vx: 0,
        vy: 0,
        radius: 7 + Math.min(11, n.connectionCount * 1.9),
        color: getFolderColor(n.folder, graph.folders),
      };
    });

    const nodeById = new Map(simNodes.map((n) => [n.id, n]));

    // Run 160 ticks of force simulation synchronously so graph opens cleanly settled
    const ticks = prevMap.size === 0 ? 180 : 80;
    for (let t = 0; t < ticks; t++) {
      const alpha = Math.max(0.08, 1 - t / ticks);

      // Node-node repulsion
      for (let i = 0; i < simNodes.length; i++) {
        for (let j = i + 1; j < simNodes.length; j++) {
          const a = simNodes[i];
          const b = simNodes[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let distSq = dx * dx + dy * dy;
          if (distSq < 1) {
            dx = (Math.random() - 0.5) * 2;
            dy = (Math.random() - 0.5) * 2;
            distSq = dx * dx + dy * dy;
          }
          const dist = Math.sqrt(distSq);
          const force = (15000 / distSq) * alpha;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }

      // Edge spring attraction
      for (const edge of visibleEdges) {
        const a = nodeById.get(edge.source);
        const b = nodeById.get(edge.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const targetDist = edge.type === 'explicit' ? 165 : edge.type === 'tag' ? 225 : 250;
        const strength = edge.type === 'explicit' ? 0.042 : edge.type === 'tag' ? 0.015 : 0.01;
        const force = (dist - targetDist) * strength * alpha;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }

      // Gentle gravity toward origin
      for (const n of simNodes) {
        n.vx += -n.x * 0.008 * alpha;
        n.vy += -n.y * 0.008 * alpha;
        n.vx *= 0.82;
        n.vy *= 0.82;
        n.x += n.vx;
        n.y += n.vy;
      }
    }

    simNodesRef.current = simNodes;
    fitToScreen();
  }, [visibleNodes, visibleEdges, graph.folders, fitToScreen]);

  // Animation & Canvas Render Loop
  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      const width = container.clientWidth || 900;
      const height = container.clientHeight || 600;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background
      ctx.fillStyle = '#09090B';
      ctx.fillRect(0, 0, width, height);

      // Subtle dot grid
      const cam = cameraRef.current;
      const gridStep = 32 * cam.scale;
      if (gridStep > 10) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
        const startX = ((cam.x % gridStep) + gridStep) % gridStep;
        const startY = ((cam.y % gridStep) + gridStep) % gridStep;
        for (let gx = startX; gx < width; gx += gridStep) {
          for (let gy = startY; gy < height; gy += gridStep) {
            ctx.fillRect(gx, gy, 1.2, 1.2);
          }
        }
      }

      ctx.translate(cam.x, cam.y);
      ctx.scale(cam.scale, cam.scale);

      const nodes = simNodesRef.current;
      const nodeById = new Map(nodes.map((n) => [n.id, n]));
      const activeFocus = hoveredRef.current || selectedRef.current;
      const focusNeighbors = activeFocus ? adjacencyMap.get(activeFocus) ?? new Set<string>() : null;

      // Draw edges
      for (const edge of visibleEdges) {
        const a = nodeById.get(edge.source);
        const b = nodeById.get(edge.target);
        if (!a || !b) continue;

        const isHighlighted =
          !activeFocus || edge.source === activeFocus || edge.target === activeFocus;

        ctx.save();
        ctx.beginPath();
        if (edge.type === 'tag') {
          ctx.setLineDash([5, 5]);
        } else if (edge.type === 'suggested') {
          ctx.setLineDash([2, 4]);
        }

        if (edge.type === 'explicit') {
          ctx.strokeStyle = isHighlighted
            ? 'rgba(165, 180, 252, 0.72)'
            : 'rgba(255, 255, 255, 0.06)';
          ctx.lineWidth = isHighlighted ? 1.8 : 1;
        } else if (edge.type === 'tag') {
          ctx.strokeStyle = isHighlighted
            ? 'rgba(161, 161, 170, 0.42)'
            : 'rgba(255, 255, 255, 0.04)';
          ctx.lineWidth = 1.1;
        } else {
          ctx.strokeStyle = isHighlighted
            ? 'rgba(167, 139, 250, 0.45)'
            : 'rgba(255, 255, 255, 0.03)';
          ctx.lineWidth = 1.1;
        }

        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        // Directional arrowhead for explicit [[wikilinks]]
        if (edge.type === 'explicit' && isHighlighted) {
          const angle = Math.atan2(b.y - a.y, b.x - a.x);
          const arrowDist = b.radius + 5;
          const ax = b.x - Math.cos(angle) * arrowDist;
          const ay = b.y - Math.sin(angle) * arrowDist;
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(165, 180, 252, 0.85)';
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax - 6 * Math.cos(angle - Math.PI / 6), ay - 6 * Math.sin(angle - Math.PI / 6));
          ctx.lineTo(ax - 6 * Math.cos(angle + Math.PI / 6), ay - 6 * Math.sin(angle + Math.PI / 6));
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw nodes
      for (const node of nodes) {
        const isSelected = node.id === selectedRef.current;
        const isHovered = node.id === hoveredRef.current;
        const isNeighbor = Boolean(focusNeighbors?.has(node.id));
        const isDimmed = Boolean(activeFocus && !isSelected && !isHovered && !isNeighbor);

        ctx.save();
        ctx.globalAlpha = isDimmed ? 0.2 : 1;

        // Subtle outer halo for selected / hovered
        if (isSelected || isHovered) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, node.radius + 6, 0, Math.PI * 2);
          ctx.fillStyle = `${node.color}28`;
          ctx.fill();
        }

        // Node circle
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
        ctx.fillStyle = node.color;
        ctx.fill();
        ctx.lineWidth = isSelected || isHovered ? 2.2 : 1.2;
        ctx.strokeStyle = isSelected || isHovered ? '#ffffff' : '#09090B';
        ctx.stroke();

        // Node title label
        const showLabel = cam.scale >= 0.55 || isSelected || isHovered || isNeighbor;
        if (showLabel) {
          ctx.font = `${isSelected || isHovered ? '600' : '500'} 11.5px Inter, system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          const label = node.title.length > 26 ? `${node.title.slice(0, 25)}…` : node.title;
          const labelY = node.y + node.radius + 6;

          // Subtle dark pill behind text for high readability
          const metrics = ctx.measureText(label);
          const padX = 5;
          const pillW = metrics.width + padX * 2;
          ctx.fillStyle = 'rgba(9, 9, 11, 0.78)';
          ctx.beginPath();
          ctx.roundRect(node.x - pillW / 2, labelY - 2, pillW, 16, 4);
          ctx.fill();

          ctx.fillStyle = isSelected || isHovered ? '#ffffff' : '#d4d4d8';
          ctx.fillText(label, node.x, labelY);
        }

        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [visibleEdges, adjacencyMap]);

  // Screen <-> World coordinate helpers
  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = cameraRef.current;
    return {
      x: (sx - cam.x) / cam.scale,
      y: (sy - cam.y) / cam.scale,
    };
  };

  const findNodeAt = (worldX: number, worldY: number): SimNode | null => {
    const nodes = simNodesRef.current;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const dx = worldX - n.x;
      const dy = worldY - n.y;
      const hitR = n.radius + 7;
      if (dx * dx + dy * dy <= hitR * hitR) return n;
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const world = screenToWorld(e.clientX, e.clientY);
    const hit = findNodeAt(world.x, world.y);
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };

    if (hit) {
      draggingNodeRef.current = hit;
    } else {
      isPanningRef.current = true;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const world = screenToWorld(e.clientX, e.clientY);

    if (draggingNodeRef.current) {
      draggingNodeRef.current.x = world.x;
      draggingNodeRef.current.y = world.y;
      return;
    }

    if (isPanningRef.current) {
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;
      cameraRef.current.x += dx;
      cameraRef.current.y += dy;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    const hit = findNodeAt(world.x, world.y);
    setHoveredNodeId(hit ? hit.id : null);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const moveDist = Math.hypot(
      e.clientX - pointerDownPosRef.current.x,
      e.clientY - pointerDownPosRef.current.y,
    );
    const dragged = draggingNodeRef.current;
    draggingNodeRef.current = null;
    isPanningRef.current = false;

    if (moveDist < 5) {
      if (dragged) {
        setSelectedNodeId(dragged.id);
      } else {
        setSelectedNodeId(null);
        setLocalGraphMode(false);
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const cam = cameraRef.current;
    const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextScale = Math.min(2.6, Math.max(0.32, cam.scale * zoomFactor));
    const ratio = nextScale / cam.scale;
    cam.x = sx - (sx - cam.x) * ratio;
    cam.y = sy - (sy - cam.y) * ratio;
    cam.scale = nextScale;
  };

  const zoomBy = (factor: number) => {
    const container = containerRef.current;
    if (!container) return;
    const cx = container.clientWidth / 2;
    const cy = container.clientHeight / 2;
    const cam = cameraRef.current;
    const nextScale = Math.min(2.6, Math.max(0.32, cam.scale * factor));
    const ratio = nextScale / cam.scale;
    cam.x = cx - (cx - cam.x) * ratio;
    cam.y = cy - (cy - cam.y) * ratio;
    cam.scale = nextScale;
  };

  const selectedNode = useMemo(
    () => graph.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [graph.nodes, selectedNodeId],
  );

  const selectedConnections = useMemo(() => {
    if (!selectedNode) return [];
    const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
    const items: Array<{ note: NoteGraphNode; type: GraphEdgeType; label?: string }> = [];
    const seen = new Set<string>();

    for (const e of enabledEdges) {
      if (e.source === selectedNode.id || e.target === selectedNode.id) {
        const otherId = e.source === selectedNode.id ? e.target : e.source;
        const other = nodeMap.get(otherId);
        if (other && !seen.has(`${other.id}:${e.type}`)) {
          seen.add(`${other.id}:${e.type}`);
          items.push({ note: other, type: e.type, label: e.label });
        }
      }
    }
    return items;
  }, [selectedNode, graph.nodes, enabledEdges]);

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-white/[0.06] bg-[#111113]">
      {/* Top Toolbar */}
      <div className="space-y-2.5 border-b border-white/[0.06] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search */}
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search
              size={14}
              strokeWidth={1.5}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter nodes by title, folder, #tag..."
              className="w-full rounded-lg border border-white/[0.08] bg-zinc-950 py-1.5 pl-8 pr-3 text-xs text-zinc-100 placeholder-zinc-600 focus:border-white/[0.2] focus:outline-none"
            />
          </div>

          {/* Edge Layer Toggles */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowExplicit((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition',
                showExplicit
                  ? 'border-indigo-400/35 bg-indigo-500/15 text-indigo-200'
                  : 'border-white/[0.06] text-zinc-500 hover:bg-white/[0.04]',
              )}
            >
              <Link2 size={12} />
              <span>Explicit Links</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTags((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition',
                showTags
                  ? 'border-white/[0.18] bg-white/[0.08] text-zinc-100'
                  : 'border-white/[0.06] text-zinc-500 hover:bg-white/[0.04]',
              )}
            >
              <Tag size={12} />
              <span>Shared Tags</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSuggested((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition',
                showSuggested
                  ? 'border-violet-400/35 bg-violet-500/15 text-violet-200'
                  : 'border-white/[0.06] text-zinc-500 hover:bg-white/[0.04]',
              )}
            >
              <Sparkles size={12} />
              <span>Suggested</span>
            </button>
          </div>
        </div>

        {/* Folder & Tag Filter Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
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
              <Folder size={11} />
              <span>All Folders</span>
            </button>
            {graph.folders.map((folder) => {
              const color = getFolderColor(folder, graph.folders);
              return (
                <button
                  key={folder}
                  type="button"
                  onClick={() => setSelectedFolder(selectedFolder === folder ? null : folder)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium transition',
                    selectedFolder === folder
                      ? 'bg-white/[0.1] text-zinc-100 ring-1 ring-white/20'
                      : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200',
                  )}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                  <span>{folder}</span>
                </button>
              );
            })}

            {graph.tags.length > 0 && <span className="mx-1 h-3 w-px bg-white/[0.08]" />}

            {graph.tags.slice(0, 8).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                className={cn(
                  'rounded px-1.5 py-0.5 text-[10px] font-medium transition',
                  selectedTag === tag
                    ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-indigo-400/30'
                    : 'bg-white/[0.04] text-zinc-500 hover:bg-white/[0.08] hover:text-zinc-200',
                )}
              >
                #{tag}
              </button>
            ))}
          </div>

          <span className="text-[11px] text-zinc-500 tabular-nums">
            {visibleNodes.length} notes · {visibleEdges.length} connections
          </span>
        </div>
      </div>

      {/* Interactive Canvas Container */}
      <div
        ref={containerRef}
        className="relative h-[600px] w-full select-none overflow-hidden bg-[#09090B]"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onWheel={handleWheel}
          className={cn(
            'block h-full w-full touch-none',
            hoveredNodeId ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing',
          )}
        />

        {/* Empty state */}
        {visibleNodes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <GitFork size={24} className="text-zinc-600" />
            <p className="mt-2 text-sm text-zinc-400">No notes match the current filter.</p>
          </div>
        )}

        {/* Bottom-Left Legend + Zoom Controls */}
        <div className="absolute bottom-4 left-4 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#111113]/90 p-1 backdrop-blur">
            <button
              type="button"
              onClick={() => zoomBy(1.22)}
              className="rounded p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
              title="Zoom in"
            >
              <ZoomIn size={14} />
            </button>
            <button
              type="button"
              onClick={() => zoomBy(0.82)}
              className="rounded p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
              title="Zoom out"
            >
              <ZoomOut size={14} />
            </button>
            <div className="mx-0.5 h-4 w-px bg-white/[0.08]" />
            <button
              type="button"
              onClick={() => {
                setLocalGraphMode(false);
                fitToScreen();
              }}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-zinc-300 transition hover:bg-white/[0.06] hover:text-zinc-100"
              title="Reset view & fit to screen"
            >
              <Maximize2 size={12} />
              <span>Fit to Screen</span>
            </button>
          </div>

          <div className="hidden items-center gap-3 rounded-lg border border-white/[0.08] bg-[#111113]/90 px-3 py-1.5 text-[10px] text-zinc-400 backdrop-blur sm:flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 bg-indigo-300" />
              Wiki-link
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t border-dashed border-zinc-400" />
              Shared tag
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t border-dotted border-violet-400" />
              Suggested
            </span>
          </div>
        </div>

        {/* Selected Node Floating Preview Card */}
        {selectedNode && (
          <div className="absolute right-4 top-4 z-20 w-80 max-w-[calc(100%-2rem)] overflow-hidden rounded-xl border border-white/[0.12] bg-[#111113]/95 shadow-2xl backdrop-blur">
            <div className="flex items-start justify-between gap-2 border-b border-white/[0.06] px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: getFolderColor(selectedNode.folder, graph.folders) }}
                  />
                  <span className="text-[11px] font-medium text-zinc-400">
                    {selectedNode.folder}
                  </span>
                </div>
                <h3 className="mt-1 truncate text-sm font-semibold text-zinc-100">
                  {selectedNode.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedNodeId(null);
                  setLocalGraphMode(false);
                }}
                className="rounded-md p-1 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200"
                aria-label="Close preview"
              >
                <X size={14} />
              </button>
            </div>

            <div className="space-y-3 p-4">
              {selectedNode.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {selectedNode.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-zinc-300"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              <p className="line-clamp-3 text-xs leading-relaxed text-zinc-400">
                {selectedNode.excerpt || 'Empty note'}
              </p>

              {/* Local Graph Toggle */}
              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-zinc-950/80 px-2.5 py-2">
                <button
                  type="button"
                  onClick={() => setLocalGraphMode((v) => !v)}
                  className={cn(
                    'inline-flex items-center gap-1.5 text-xs font-medium transition',
                    localGraphMode ? 'text-indigo-300' : 'text-zinc-300 hover:text-zinc-100',
                  )}
                >
                  <Compass size={13} />
                  <span>{localGraphMode ? 'Local Graph Active' : 'Local Graph'}</span>
                </button>
                {localGraphMode && (
                  <div className="inline-flex rounded border border-white/[0.08] bg-[#111113] p-0.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setLocalHops(1)}
                      className={cn(
                        'rounded px-1.5 py-0.5 transition',
                        localHops === 1 ? 'bg-white/[0.12] text-zinc-100' : 'text-zinc-500',
                      )}
                    >
                      1-hop
                    </button>
                    <button
                      type="button"
                      onClick={() => setLocalHops(2)}
                      className={cn(
                        'rounded px-1.5 py-0.5 transition',
                        localHops === 2 ? 'bg-white/[0.12] text-zinc-100' : 'text-zinc-500',
                      )}
                    >
                      2-hop
                    </button>
                  </div>
                )}
              </div>

              {/* Connected Notes */}
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-zinc-400">
                  Connected Notes ({selectedConnections.length})
                </p>
                {selectedConnections.length === 0 ? (
                  <p className="text-[11px] text-zinc-600">No active connections.</p>
                ) : (
                  <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                    {selectedConnections.slice(0, 8).map((conn) => (
                      <button
                        key={`${conn.note.id}-${conn.type}`}
                        type="button"
                        onClick={() => setSelectedNodeId(conn.note.id)}
                        className="flex w-full items-center justify-between gap-2 rounded-md border border-white/[0.05] bg-white/[0.02] px-2.5 py-1.5 text-left text-xs transition hover:border-white/[0.14] hover:bg-white/[0.05]"
                      >
                        <span className="truncate text-zinc-200">{conn.note.title}</span>
                        <span
                          className={cn(
                            'shrink-0 rounded px-1.5 py-0.5 text-[9px] uppercase tracking-wide',
                            conn.type === 'explicit'
                              ? 'bg-indigo-500/20 text-indigo-300'
                              : conn.type === 'tag'
                                ? 'bg-white/[0.06] text-zinc-400'
                                : 'bg-violet-500/20 text-violet-300',
                          )}
                        >
                          {conn.type === 'explicit' ? 'link' : conn.type}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Jump to Editor */}
              <Link
                href={`/notes?note=${selectedNode.id}`}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white"
              >
                <span>Open in Notes Editor</span>
                <ArrowUpRight size={14} strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
