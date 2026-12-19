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
import type { GraphEdgeType, NoteGraphNode, NoteGraphPayload } from '@/lib/types';
import { cn } from '@/lib/utils';

interface SimNode extends NoteGraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
}

/**
 * Refined, low-saturation editorial palette tuned for Lomi's monochrome #09090B dark canvas.
 */
const FOLDER_PALETTE = [
  '#93c5fd', // soft slate-blue
  '#6ee7b7', // muted sage-mint
  '#fcd34d', // champagne gold
  '#c4b5fd', // pale lavender
  '#fda4af', // muted rose-quartz
  '#67e8f9', // cool frost-cyan
  '#fdba74', // warm sand
  '#d4d4d8', // silver zinc
];

function getFolderColor(folder: string, folders: string[]): string {
  const idx = folders.indexOf(folder);
  if (idx === -1) return '#a1a1aa';
  return FOLDER_PALETTE[idx % FOLDER_PALETTE.length];
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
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

  // Camera & simulation refs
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

  const enabledEdges = useMemo(() => {
    return graph.edges.filter((e) => {
      if (e.type === 'explicit') return showExplicit;
      if (e.type === 'tag') return showTags;
      if (e.type === 'suggested') return showSuggested;
      return true;
    });
  }, [graph.edges, showExplicit, showTags, showSuggested]);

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

  const adjacencyMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const n of visibleNodes) map.set(n.id, new Set());
    for (const e of visibleEdges) {
      map.get(e.source)?.add(e.target);
      map.get(e.target)?.add(e.source);
    }
    return map;
  }, [visibleNodes, visibleEdges]);

  const fitToScreen = useCallback(() => {
    const container = containerRef.current;
    const nodes = simNodesRef.current;
    if (!container || nodes.length === 0) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 600;
    // Slight left bias when a node preview card is open so the graph breathes cleanly
    const rightReserve = selectedRef.current ? 150 : 0;
    const usableW = Math.max(width - rightReserve, 320);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x - 58);
      maxX = Math.max(maxX, n.x + 58);
      minY = Math.min(minY, n.y - 36);
      maxY = Math.max(maxY, n.y + 36);
    }

    const graphW = Math.max(maxX - minX, 200);
    const graphH = Math.max(maxY - minY, 200);
    const scale = Math.min(
      1.25,
      Math.max(0.45, Math.min((usableW * 0.84) / graphW, (height * 0.8) / graphH)),
    );
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    cameraRef.current = {
      x: usableW / 2 - centerX * scale,
      y: height / 2 - centerY * scale,
      scale,
    };
  }, []);

  // Deterministic force-directed layout with generous spacing
  useEffect(() => {
    const prevMap = new Map(simNodesRef.current.map((n) => [n.id, n]));
    const count = Math.max(visibleNodes.length, 1);

    const simNodes: SimNode[] = visibleNodes.map((n, i) => {
      const prev = prevMap.get(n.id);
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      const spread = 145 + Math.sqrt(count) * 46;
      return {
        ...n,
        x: prev ? prev.x : Math.cos(angle) * spread,
        y: prev ? prev.y : Math.sin(angle) * spread,
        vx: 0,
        vy: 0,
        // Precision jewel-like node sizing (4.5px – 9.5px radius)
        radius: 4.5 + Math.min(5, Math.sqrt(n.connectionCount) * 1.65),
        color: getFolderColor(n.folder, graph.folders),
      };
    });

    const nodeById = new Map(simNodes.map((n) => [n.id, n]));
    const ticks = prevMap.size === 0 ? 200 : 90;

    for (let t = 0; t < ticks; t++) {
      const alpha = Math.max(0.06, 1 - t / ticks);

      // Strong repulsion so labels never collide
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
          const force = (17500 / distSq) * alpha;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          a.vx -= fx;
          a.vy -= fy;
          b.vx += fx;
          b.vy += fy;
        }
      }

      // Graceful edge springs
      for (const edge of visibleEdges) {
        const a = nodeById.get(edge.source);
        const b = nodeById.get(edge.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const targetDist = edge.type === 'explicit' ? 168 : edge.type === 'tag' ? 235 : 260;
        const strength = edge.type === 'explicit' ? 0.042 : edge.type === 'tag' ? 0.014 : 0.009;
        const force = (dist - targetDist) * strength * alpha;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }

      // Soft centering gravity
      for (const n of simNodes) {
        n.vx += -n.x * 0.007 * alpha;
        n.vy += -n.y * 0.007 * alpha;
        n.vx *= 0.82;
        n.vy *= 0.82;
        n.x += n.vx;
        n.y += n.vy;
      }
    }

    simNodesRef.current = simNodes;
    fitToScreen();
  }, [visibleNodes, visibleEdges, graph.folders, fitToScreen]);

  // Sleek HiDPI Canvas Render Loop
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
      const width = container.clientWidth || 960;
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

      // Deep architectural radial canvas background
      const bgGrad = ctx.createRadialGradient(
        width * 0.42,
        height * 0.48,
        20,
        width * 0.45,
        height * 0.5,
        Math.max(width, height) * 0.78,
      );
      bgGrad.addColorStop(0, '#0E0E12');
      bgGrad.addColorStop(0.65, '#09090B');
      bgGrad.addColorStop(1, '#070709');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Ultra-subtle spatial dot matrix
      const cam = cameraRef.current;
      const gridStep = 36 * cam.scale;
      if (gridStep > 12) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.028)';
        const startX = ((cam.x % gridStep) + gridStep) % gridStep;
        const startY = ((cam.y % gridStep) + gridStep) % gridStep;
        for (let gx = startX; gx < width; gx += gridStep) {
          for (let gy = startY; gy < height; gy += gridStep) {
            ctx.fillRect(gx, gy, 1, 1);
          }
        }
      }

      ctx.translate(cam.x, cam.y);
      ctx.scale(cam.scale, cam.scale);

      const nodes = simNodesRef.current;
      const nodeById = new Map(nodes.map((n) => [n.id, n]));
      const activeFocus = hoveredRef.current || selectedRef.current;
      const focusNeighbors = activeFocus ? adjacencyMap.get(activeFocus) ?? new Set<string>() : null;

      // 1. Draw curved hairline edges
      for (const edge of visibleEdges) {
        const a = nodeById.get(edge.source);
        const b = nodeById.get(edge.target);
        if (!a || !b) continue;

        const isHighlighted =
          !activeFocus || edge.source === activeFocus || edge.target === activeFocus;

        // Subtle organic curve control point perpendicular to midpoint
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const curveOffset = Math.min(20, dist * 0.085);
        const cpx = mx - (dy / dist) * curveOffset;
        const cpy = my + (dx / dist) * curveOffset;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(cpx, cpy, b.x, b.y);

        if (edge.type === 'explicit') {
          if (isHighlighted) {
            const grad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
            grad.addColorStop(0, hexToRgba(a.color, activeFocus ? 0.65 : 0.34));
            grad.addColorStop(1, hexToRgba(b.color, activeFocus ? 0.85 : 0.45));
            ctx.strokeStyle = grad;
            ctx.lineWidth = activeFocus ? 1.35 : 1.05;
          } else {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
            ctx.lineWidth = 0.75;
          }
        } else if (edge.type === 'tag') {
          ctx.setLineDash([3, 5]);
          ctx.strokeStyle = isHighlighted
            ? 'rgba(212, 212, 216, 0.22)'
            : 'rgba(255, 255, 255, 0.025)';
          ctx.lineWidth = 0.8;
        } else {
          ctx.setLineDash([1.5, 4.5]);
          ctx.strokeStyle = isHighlighted
            ? 'rgba(196, 181, 253, 0.26)'
            : 'rgba(255, 255, 255, 0.02)';
          ctx.lineWidth = 0.8;
        }

        ctx.stroke();

        // Delicate micro-chevron near target on highlighted explicit links
        if (edge.type === 'explicit' && isHighlighted) {
          // Tangent at target end of quadratic Bezier is (b - cp)
          const angle = Math.atan2(b.y - cpy, b.x - cpx);
          const tipDist = b.radius + 6;
          const ax = b.x - Math.cos(angle) * tipDist;
          const ay = b.y - Math.sin(angle) * tipDist;
          const wing = 4.2;

          ctx.setLineDash([]);
          ctx.strokeStyle = hexToRgba(b.color, activeFocus ? 0.9 : 0.55);
          ctx.lineWidth = 1.15;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(ax - wing * Math.cos(angle - 0.55), ay - wing * Math.sin(angle - 0.55));
          ctx.lineTo(ax, ay);
          ctx.lineTo(ax - wing * Math.cos(angle + 0.55), ay - wing * Math.sin(angle + 0.55));
          ctx.stroke();
        }

        ctx.restore();
      }

      // 2. Draw jewel-like glass nodes & refined floating labels
      for (const node of nodes) {
        const isSelected = node.id === selectedRef.current;
        const isHovered = node.id === hoveredRef.current;
        const isNeighbor = Boolean(focusNeighbors?.has(node.id));
        const isDimmed = Boolean(activeFocus && !isSelected && !isHovered && !isNeighbor);
        const isActive = isSelected || isHovered;

        ctx.save();
        ctx.globalAlpha = isDimmed ? 0.16 : 1;

        // Soft ambient radial glow
        const glowRadius = isActive ? node.radius * 3.8 : node.radius * 2.2;
        const glow = ctx.createRadialGradient(
          node.x,
          node.y,
          node.radius * 0.4,
          node.x,
          node.y,
          glowRadius,
        );
        glow.addColorStop(0, hexToRgba(node.color, isActive ? 0.34 : 0.14));
        glow.addColorStop(1, hexToRgba(node.color, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(node.x, node.y, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        // Fine outer orbital ring when selected or hovered
        if (isActive) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, node.radius + 4.5, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba(node.color, 0.45);
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Sleek dark-glass node body with luminous rim
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
        const bodyGrad = ctx.createRadialGradient(
          node.x - node.radius * 0.25,
          node.y - node.radius * 0.25,
          0.5,
          node.x,
          node.y,
          node.radius,
        );
        if (isActive) {
          bodyGrad.addColorStop(0, '#ffffff');
          bodyGrad.addColorStop(0.55, node.color);
          bodyGrad.addColorStop(1, hexToRgba(node.color, 0.85));
        } else {
          bodyGrad.addColorStop(0, hexToRgba(node.color, 0.32));
          bodyGrad.addColorStop(0.75, '#121216');
          bodyGrad.addColorStop(1, '#18181c');
        }
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        // Crisp luminous rim
        ctx.lineWidth = isActive ? 1.75 : 1.35;
        ctx.strokeStyle = isActive ? '#ffffff' : hexToRgba(node.color, isNeighbor ? 0.95 : 0.78);
        ctx.stroke();

        // Pinpoint inner spark on non-active nodes for precision aesthetic
        if (!isActive) {
          ctx.beginPath();
          ctx.arc(node.x, node.y, Math.max(1.4, node.radius * 0.24), 0, Math.PI * 2);
          ctx.fillStyle = hexToRgba(node.color, 0.95);
          ctx.fill();
        }

        // Clean floating typography (no heavy dark boxes)
        const showLabel = cam.scale >= 0.5 || isActive || isNeighbor;
        if (showLabel) {
          const label = node.title.length > 26 ? `${node.title.slice(0, 25)}…` : node.title;
          const labelY = node.y + node.radius + (isActive ? 10 : 7);

          ctx.font = `${isActive ? '500' : '400'} ${isActive ? '11.5px' : '10.5px'} Inter, -apple-system, BlinkMacSystemFont, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.shadowColor = 'rgba(7, 7, 9, 0.95)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 1;

          ctx.fillStyle = isActive
            ? '#ffffff'
            : isNeighbor
              ? '#e4e4e7'
              : '#a1a1aa';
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
      const hitR = Math.max(12, n.radius + 8);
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
    <div className="flex flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0B0B0E] shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
      {/* Sleek Minimalist Top Toolbar */}
      <div className="space-y-2.5 border-b border-white/[0.06] bg-[#0E0E11]/90 px-4 py-3 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search */}
          <div className="relative min-w-[200px] flex-1 max-w-xs">
            <Search
              size={13}
              strokeWidth={1.5}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes, folders, #tags..."
              className="w-full rounded-lg border border-white/[0.07] bg-white/[0.02] py-1.5 pl-8 pr-3 text-xs text-zinc-200 placeholder-zinc-600 transition focus:border-white/[0.18] focus:bg-white/[0.04] focus:outline-none"
            />
          </div>

          {/* Refined Edge Layer Segmented Toggles */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.06] bg-white/[0.02] p-0.5">
            <button
              type="button"
              onClick={() => setShowExplicit((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition',
                showExplicit
                  ? 'bg-white/[0.09] text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-300',
              )}
            >
              <Link2 size={11} className={showExplicit ? 'text-sky-300' : 'text-zinc-600'} />
              <span>Links</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTags((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition',
                showTags
                  ? 'bg-white/[0.09] text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-300',
              )}
            >
              <Tag size={11} className={showTags ? 'text-zinc-300' : 'text-zinc-600'} />
              <span>Tags</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSuggested((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition',
                showSuggested
                  ? 'bg-white/[0.09] text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-300',
              )}
            >
              <Sparkles size={11} className={showSuggested ? 'text-violet-300' : 'text-zinc-600'} />
              <span>Suggested</span>
            </button>
          </div>
        </div>

        {/* Folder & Tag Filter Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedFolder(null)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium transition',
                selectedFolder === null
                  ? 'bg-white/[0.08] text-zinc-100'
                  : 'text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200',
              )}
            >
              <Folder size={10} />
              <span>All</span>
            </button>
            {graph.folders.map((folder) => {
              const color = getFolderColor(folder, graph.folders);
              const active = selectedFolder === folder;
              return (
                <button
                  key={folder}
                  type="button"
                  onClick={() => setSelectedFolder(active ? null : folder)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium transition',
                    active
                      ? 'bg-white/[0.09] text-zinc-100 ring-1 ring-white/[0.14]'
                      : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200',
                  )}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: color, boxShadow: `0 0 6px ${hexToRgba(color, 0.7)}` }}
                  />
                  <span>{folder}</span>
                </button>
              );
            })}

            {graph.tags.length > 0 && <span className="mx-1.5 h-3 w-px bg-white/[0.07]" />}

            {graph.tags.slice(0, 7).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                className={cn(
                  'rounded px-1.5 py-0.5 text-[10px] font-medium transition',
                  selectedTag === tag
                    ? 'bg-white/[0.1] text-zinc-100 ring-1 ring-white/[0.16]'
                    : 'text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-300',
                )}
              >
                #{tag}
              </button>
            ))}
          </div>

          <span className="font-mono text-[10px] tracking-wide text-zinc-500 tabular-nums">
            {visibleNodes.length} nodes · {visibleEdges.length} edges
          </span>
        </div>
      </div>

      {/* Interactive Canvas Viewport */}
      <div
        ref={containerRef}
        className="relative h-[610px] w-full select-none overflow-hidden bg-[#09090B]"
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

        {visibleNodes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <GitFork size={22} strokeWidth={1.5} className="text-zinc-600" />
            <p className="mt-2 text-xs text-zinc-500">No notes match the current filter.</p>
          </div>
        )}

        {/* Bottom-Left Floating Glass Controls + Minimal Legend */}
        <div className="absolute bottom-4 left-4 flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-xl border border-white/[0.08] bg-[#0D0D10]/80 p-1 shadow-lg backdrop-blur-xl">
            <button
              type="button"
              onClick={() => zoomBy(1.22)}
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
              title="Zoom in"
            >
              <ZoomIn size={13} strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={() => zoomBy(0.82)}
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
              title="Zoom out"
            >
              <ZoomOut size={13} strokeWidth={1.5} />
            </button>
            <div className="mx-1 h-3.5 w-px bg-white/[0.08]" />
            <button
              type="button"
              onClick={() => {
                setLocalGraphMode(false);
                fitToScreen();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-300 transition hover:bg-white/[0.06] hover:text-zinc-100"
              title="Reset view & fit to screen"
            >
              <Maximize2 size={11} strokeWidth={1.5} />
              <span>Fit</span>
            </button>
          </div>

          <div className="hidden items-center gap-3.5 rounded-xl border border-white/[0.07] bg-[#0D0D10]/75 px-3 py-1.5 text-[10px] tracking-wide text-zinc-400 backdrop-blur-xl sm:flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-[1.5px] w-3.5 rounded-full bg-sky-300/80" />
              Wiki-link
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0 w-3.5 border-t border-dashed border-zinc-400/60" />
              Shared tag
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0 w-3.5 border-t border-dotted border-violet-300/70" />
              Suggested
            </span>
          </div>
        </div>

        {/* Sleek Glassmorphic Floating Node Inspector Card */}
        {selectedNode && (
          <div className="absolute right-4 top-4 z-20 w-[304px] max-w-[calc(100%-2rem)] overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0D0D11]/88 shadow-[0_24px_64px_rgba(0,0,0,0.65)] backdrop-blur-2xl">
            <div className="flex items-start justify-between gap-2 border-b border-white/[0.06] px-4 py-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: getFolderColor(selectedNode.folder, graph.folders),
                      boxShadow: `0 0 8px ${hexToRgba(getFolderColor(selectedNode.folder, graph.folders), 0.8)}`,
                    }}
                  />
                  <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                    {selectedNode.folder}
                  </span>
                </div>
                <h3 className="mt-1 truncate text-sm font-medium tracking-tight text-zinc-100">
                  {selectedNode.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedNodeId(null);
                  setLocalGraphMode(false);
                }}
                className="rounded-lg p-1 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-200"
                aria-label="Close inspector"
              >
                <X size={13} strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-3.5 p-4">
              {selectedNode.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {selectedNode.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-white/[0.06] bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-zinc-400"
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
              <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <button
                  type="button"
                  onClick={() => setLocalGraphMode((v) => !v)}
                  className={cn(
                    'inline-flex items-center gap-1.5 text-xs font-medium transition',
                    localGraphMode ? 'text-sky-300' : 'text-zinc-300 hover:text-zinc-100',
                  )}
                >
                  <Compass size={13} strokeWidth={1.5} />
                  <span>{localGraphMode ? 'Local Graph' : 'Inspect Local Graph'}</span>
                </button>
                {localGraphMode && (
                  <div className="inline-flex rounded-md border border-white/[0.08] bg-black/40 p-0.5 text-[10px]">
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
                <p className="mb-2 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  Connections ({selectedConnections.length})
                </p>
                {selectedConnections.length === 0 ? (
                  <p className="text-[11px] text-zinc-600">No active connections.</p>
                ) : (
                  <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5">
                    {selectedConnections.slice(0, 7).map((conn) => (
                      <button
                        key={`${conn.note.id}-${conn.type}`}
                        type="button"
                        onClick={() => setSelectedNodeId(conn.note.id)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-transparent bg-white/[0.02] px-2.5 py-1.5 text-left text-xs transition hover:border-white/[0.08] hover:bg-white/[0.05]"
                      >
                        <span className="truncate text-zinc-300">{conn.note.title}</span>
                        <span
                          className={cn(
                            'shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider',
                            conn.type === 'explicit'
                              ? 'bg-sky-400/10 text-sky-300'
                              : conn.type === 'tag'
                                ? 'bg-white/[0.05] text-zinc-400'
                                : 'bg-violet-400/10 text-violet-300',
                          )}
                        >
                          {conn.type === 'explicit' ? 'link' : conn.type}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Open in Notes CTA */}
              <Link
                href={`/notes?note=${selectedNode.id}`}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white"
              >
                <span>Open in Notes</span>
                <ArrowUpRight size={13} strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
