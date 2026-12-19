'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Grid3X3,
  Image as ImageIcon,
  Lock,
  Palette,
  RotateCcw,
  Sparkles,
  Unlock,
  Upload,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type FitMode = 'contain' | 'cover' | 'stretch';
type PaletteOption = 0 | 8 | 16 | 32 | 64;
type ExportScale = 1 | 4 | 8 | 16;
type ExportFormat = 'image/png' | 'image/webp';
type PreviewLayout = 'side-by-side' | 'pixelated';

const PRESETS = [16, 32, 64, 128, 256] as const;
const PALETTE_OPTIONS: { value: PaletteOption; label: string }[] = [
  { value: 0, label: 'Full Color' },
  { value: 8, label: '8 Colors' },
  { value: 16, label: '16 Colors' },
  { value: 32, label: '32 Colors' },
  { value: 64, label: '64 Colors' },
];

function clampDim(n: number) {
  if (!Number.isFinite(n)) return 64;
  return Math.max(8, Math.min(512, Math.round(n)));
}

/**
 * Fast median-cut color quantization on an ImageData buffer.
 * Preserves alpha channel cleanly for transparent PNGs.
 */
function quantizeImageData(imageData: ImageData, maxColors: number): ImageData {
  if (maxColors <= 0) return imageData;

  const data = new Uint8ClampedArray(imageData.data);
  const opaquePixels: Array<[number, number, number]> = [];

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] >= 16) {
      opaquePixels.push([data[i], data[i + 1], data[i + 2]]);
    }
  }

  if (opaquePixels.length <= maxColors) {
    return new ImageData(data, imageData.width, imageData.height);
  }

  // Build color buckets via recursive median-cut
  let buckets: Array<Array<[number, number, number]>> = [opaquePixels];

  while (buckets.length < maxColors) {
    // Pick bucket with largest color channel range
    let bestIdx = -1;
    let bestRange = -1;
    let bestChannel = 0;

    for (let b = 0; b < buckets.length; b++) {
      const bucket = buckets[b];
      if (bucket.length < 2) continue;
      for (let c = 0; c < 3; c++) {
        let min = 255;
        let max = 0;
        for (let i = 0; i < bucket.length; i++) {
          const v = bucket[i][c];
          if (v < min) min = v;
          if (v > max) max = v;
        }
        const range = max - min;
        if (range > bestRange) {
          bestRange = range;
          bestIdx = b;
          bestChannel = c;
        }
      }
    }

    if (bestIdx === -1 || bestRange === 0) break;

    const toSplit = buckets[bestIdx];
    toSplit.sort((a, b) => a[bestChannel] - b[bestChannel]);
    const mid = Math.floor(toSplit.length / 2);
    buckets.splice(bestIdx, 1, toSplit.slice(0, mid), toSplit.slice(mid));
  }

  // Average each bucket into a palette color
  const palette: Array<[number, number, number]> = buckets.map((bucket) => {
    let r = 0;
    let g = 0;
    let b = 0;
    for (let i = 0; i < bucket.length; i++) {
      r += bucket[i][0];
      g += bucket[i][1];
      b += bucket[i][2];
    }
    const len = Math.max(bucket.length, 1);
    return [Math.round(r / len), Math.round(g / len), Math.round(b / len)];
  });

  // Map every opaque pixel to nearest palette color
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 16) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    let bestDist = Infinity;
    let best = palette[0];
    for (let p = 0; p < palette.length; p++) {
      const dr = r - palette[p][0];
      const dg = g - palette[p][1];
      const db = b - palette[p][2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        best = palette[p];
      }
    }
    data[i] = best[0];
    data[i + 1] = best[1];
    data[i + 2] = best[2];
  }

  return new ImageData(data, imageData.width, imageData.height);
}

/**
 * Generates a vibrant, clean sample artwork on an offscreen canvas
 * so users can try Pixel Converter in one click without hunting for a file.
 */
function createSampleArtworkDataUrl(): string {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Dusk sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#0f172a');
  sky.addColorStop(0.45, '#312e81');
  sky.addColorStop(0.75, '#db2777');
  sky.addColorStop(1, '#f59e0b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 512);

  // Glowing sunset sun
  const sun = ctx.createRadialGradient(256, 265, 16, 256, 265, 118);
  sun.addColorStop(0, '#fef08a');
  sun.addColorStop(0.55, '#fb923c');
  sun.addColorStop(1, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(256, 265, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(256, 265, 62, 0, Math.PI * 2);
  ctx.fill();

  // Stars
  ctx.fillStyle = '#e0e7ff';
  const stars = [
    [64, 62, 3], [142, 95, 2.5], [380, 58, 3], [438, 118, 2.5],
    [210, 48, 2], [312, 86, 2], [95, 145, 2], [462, 62, 2.5],
  ];
  for (const [x, y, r] of stars) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far mountain silhouette
  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath();
  ctx.moveTo(0, 345);
  ctx.lineTo(105, 240);
  ctx.lineTo(205, 315);
  ctx.lineTo(325, 215);
  ctx.lineTo(435, 305);
  ctx.lineTo(512, 260);
  ctx.lineTo(512, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  // Near mountain ridge
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.moveTo(0, 390);
  ctx.lineTo(85, 310);
  ctx.lineTo(175, 375);
  ctx.lineTo(295, 330);
  ctx.lineTo(395, 385);
  ctx.lineTo(512, 325);
  ctx.lineTo(512, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  // Water reflection stripes
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 415, 512, 97);
  ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
  ctx.fillRect(195, 428, 122, 8);
  ctx.fillStyle = 'rgba(251, 146, 60, 0.45)';
  ctx.fillRect(212, 446, 88, 7);
  ctx.fillStyle = 'rgba(244, 114, 182, 0.38)';
  ctx.fillRect(228, 464, 56, 6);

  return c.toDataURL('image/png');
}

export function PixelConverter() {
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceName, setSourceName] = useState<string>('artwork');
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number } | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Conversion settings
  const [width, setWidth] = useState<number>(64);
  const [height, setHeight] = useState<number>(64);
  const [aspectLocked, setAspectLocked] = useState<boolean>(true);
  const [fitMode, setFitMode] = useState<FitMode>('contain');
  const [paletteLimit, setPaletteLimit] = useState<PaletteOption>(0);
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [preserveTransparency, setPreserveTransparency] = useState<boolean>(true);
  const [previewLayout, setPreviewLayout] = useState<PreviewLayout>('side-by-side');

  // Export settings
  const [exportScale, setExportScale] = useState<ExportScale>(8);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('image/png');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const nativeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const loadImageFromUrl = useCallback((url: string, name: string) => {
    const img = new window.Image();
    img.onload = () => {
      loadedImageRef.current = img;
      setSourceUrl(url);
      setSourceName(name);
      setSourceDims({ w: img.naturalWidth, h: img.naturalHeight });
    };
    img.src = url;
  }, []);

  const handleFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) return;
      const url = URL.createObjectURL(file);
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'pixel-art';
      loadImageFromUrl(url, baseName);
    },
    [loadImageFromUrl],
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const applyPreset = (size: number) => {
    setWidth(size);
    if (aspectLocked && sourceDims) {
      const ratio = sourceDims.h / sourceDims.w;
      setHeight(clampDim(size * ratio));
    } else {
      setHeight(size);
    }
  };

  const handleWidthChange = (val: number) => {
    const nextW = clampDim(val);
    setWidth(nextW);
    if (aspectLocked && sourceDims) {
      setHeight(clampDim(nextW * (sourceDims.h / sourceDims.w)));
    }
  };

  const handleHeightChange = (val: number) => {
    const nextH = clampDim(val);
    setHeight(nextH);
    if (aspectLocked && sourceDims) {
      setWidth(clampDim(nextH * (sourceDims.w / sourceDims.h)));
    }
  };

  // Re-render pixel art whenever source or settings change
  useEffect(() => {
    const img = loadedImageRef.current;
    if (!img || !sourceUrl) return;

    // 1. Render exact native resolution (width x height)
    if (!nativeCanvasRef.current) {
      nativeCanvasRef.current = document.createElement('canvas');
    }
    const nativeCanvas = nativeCanvasRef.current;
    nativeCanvas.width = width;
    nativeCanvas.height = height;
    const nCtx = nativeCanvas.getContext('2d', { willReadFrequently: true });
    if (!nCtx) return;

    nCtx.clearRect(0, 0, width, height);
    if (!preserveTransparency) {
      nCtx.fillStyle = '#09090B';
      nCtx.fillRect(0, 0, width, height);
    }

    nCtx.imageSmoothingEnabled = false;

    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    if (fitMode === 'stretch') {
      nCtx.drawImage(img, 0, 0, width, height);
    } else if (fitMode === 'cover') {
      const scale = Math.max(width / iw, height / ih);
      const sw = width / scale;
      const sh = height / scale;
      const sx = (iw - sw) / 2;
      const sy = (ih - sh) / 2;
      nCtx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
    } else {
      // contain
      const scale = Math.min(width / iw, height / ih);
      const dw = Math.max(1, Math.round(iw * scale));
      const dh = Math.max(1, Math.round(ih * scale));
      const dx = Math.floor((width - dw) / 2);
      const dy = Math.floor((height - dh) / 2);
      nCtx.drawImage(img, 0, 0, iw, ih, dx, dy, dw, dh);
    }

    // 2. Optional color palette quantization
    if (paletteLimit > 0) {
      const raw = nCtx.getImageData(0, 0, width, height);
      const quantized = quantizeImageData(raw, paletteLimit);
      nCtx.putImageData(quantized, 0, 0);
    }

    // 3. Draw crisp nearest-neighbor upscaled preview canvas
    const previewCanvas = previewCanvasRef.current;
    if (!previewCanvas) return;
    const previewMax = 440;
    const scale = Math.max(1, Math.floor(previewMax / Math.max(width, height)));
    const pw = Math.min(previewMax, Math.max(width * scale, width));
    const ph = Math.min(previewMax, Math.max(height * scale, height));

    previewCanvas.width = pw;
    previewCanvas.height = ph;
    const pCtx = previewCanvas.getContext('2d');
    if (!pCtx) return;

    pCtx.clearRect(0, 0, pw, ph);
    pCtx.imageSmoothingEnabled = false;
    pCtx.drawImage(nativeCanvas, 0, 0, width, height, 0, 0, pw, ph);

    // Optional pixel grid overlay
    if (showGrid && width <= 128 && height <= 128) {
      const cellW = pw / width;
      const cellH = ph / height;
      if (cellW >= 3 && cellH >= 3) {
        pCtx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        pCtx.lineWidth = 1;
        pCtx.beginPath();
        for (let x = 1; x < width; x++) {
          const px = Math.round(x * cellW) + 0.5;
          pCtx.moveTo(px, 0);
          pCtx.lineTo(px, ph);
        }
        for (let y = 1; y < height; y++) {
          const py = Math.round(y * cellH) + 0.5;
          pCtx.moveTo(0, py);
          pCtx.lineTo(pw, py);
        }
        pCtx.stroke();
      }
    }
  }, [sourceUrl, width, height, fitMode, paletteLimit, showGrid, preserveTransparency, previewLayout]);

  const handleDownload = () => {
    const nativeCanvas = nativeCanvasRef.current;
    if (!nativeCanvas) return;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = width * exportScale;
    outCanvas.height = height * exportScale;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(nativeCanvas, 0, 0, width, height, 0, 0, outCanvas.width, outCanvas.height);

    const ext = exportFormat === 'image/webp' ? 'webp' : 'png';
    const dataUrl = outCanvas.toDataURL(exportFormat, 0.96);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${sourceName}-${width}x${height}-${exportScale}x.${ext}`;
    a.click();
  };

  const resetAll = () => {
    setSourceUrl(null);
    setSourceDims(null);
    loadedImageRef.current = null;
    setWidth(64);
    setHeight(64);
    setPaletteLimit(0);
    setShowGrid(false);
  };

  return (
    <section className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#111113]">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <ImageIcon size={16} strokeWidth={1.5} className="text-zinc-400" />
          <span className="text-sm font-medium text-zinc-100">Pixel Converter</span>
          <span className="rounded bg-white/[0.05] px-2 py-0.5 font-mono text-[11px] text-zinc-400 tabular-nums">
            {width} × {height} px
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadImageFromUrl(createSampleArtworkDataUrl(), 'sunset-horizon')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-2.5 py-1 text-xs text-zinc-300 transition hover:bg-white/[0.05] hover:text-zinc-100"
          >
            <Sparkles size={13} />
            <span>Load Sample</span>
          </button>
          {sourceUrl && (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.06] px-2.5 py-1 text-xs text-zinc-400 transition hover:bg-white/[0.04] hover:text-zinc-100"
            >
              <RotateCcw size={13} />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left Controls Sidebar */}
        <div className="space-y-5 border-b border-white/[0.06] p-5 lg:col-span-4 lg:border-b-0 lg:border-r">
          {/* Upload Dropzone */}
          <div>
            <p className="mb-2 text-xs font-medium text-zinc-300">Source Image</p>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition',
                isDraggingFile
                  ? 'border-zinc-200 bg-white/[0.06]'
                  : 'border-white/[0.12] bg-zinc-950/60 hover:border-white/[0.24] hover:bg-zinc-950',
              )}
            >
              <Upload size={18} strokeWidth={1.5} className="text-zinc-400" />
              <p className="mt-2 text-xs font-medium text-zinc-200">
                Drop image or click to upload
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500">PNG, JPG, JPEG, WebP · Client-side</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
                className="hidden"
              />
            </div>
          </div>

          {/* Resolution Presets */}
          <div>
            <p className="mb-2 text-xs font-medium text-zinc-300">Resolution Presets</p>
            <div className="grid grid-cols-5 gap-1.5">
              {PRESETS.map((size) => {
                const isActive = width === size && (height === size || aspectLocked);
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => applyPreset(size)}
                    className={cn(
                      'rounded-lg border py-1.5 font-mono text-[11px] font-medium transition tabular-nums',
                      isActive
                        ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                        : 'border-white/[0.08] bg-zinc-950 text-zinc-300 hover:border-white/[0.2] hover:text-zinc-100',
                    )}
                  >
                    {size}×{size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Dimensions + Aspect Lock */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-zinc-300">Custom Size (8–512 px)</p>
              <button
                type="button"
                onClick={() => setAspectLocked((v) => !v)}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition',
                  aspectLocked
                    ? 'border-white/[0.16] bg-white/[0.08] text-zinc-100'
                    : 'border-white/[0.06] text-zinc-500 hover:text-zinc-300',
                )}
              >
                {aspectLocked ? <Lock size={11} /> : <Unlock size={11} />}
                <span>{aspectLocked ? 'Aspect Locked' : 'Unlocked'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-[11px] text-zinc-500">Width (px)</span>
                <input
                  type="number"
                  min={8}
                  max={512}
                  value={width}
                  onChange={(e) => handleWidthChange(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-white/[0.08] bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-100 focus:border-white/[0.22] focus:outline-none tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-zinc-500">Height (px)</span>
                <input
                  type="number"
                  min={8}
                  max={512}
                  value={height}
                  onChange={(e) => handleHeightChange(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-white/[0.08] bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-100 focus:border-white/[0.22] focus:outline-none tabular-nums"
                />
              </label>
            </div>

            {/* Fit Mode */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {(
                [
                  { id: 'contain', label: 'Contain' },
                  { id: 'cover', label: 'Cover Crop' },
                  { id: 'stretch', label: 'Stretch' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFitMode(m.id)}
                  className={cn(
                    'rounded-lg border py-1.5 text-[11px] font-medium transition',
                    fitMode === m.id
                      ? 'border-white/[0.18] bg-white/[0.08] text-zinc-100'
                      : 'border-white/[0.06] text-zinc-500 hover:bg-white/[0.03] hover:text-zinc-200',
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Pixel Art Enhancements */}
          <div className="space-y-3 border-t border-white/[0.06] pt-4">
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <Palette size={13} className="text-zinc-400" />
                <span>Color Palette</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PALETTE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPaletteLimit(opt.value)}
                    className={cn(
                      'rounded-md border px-2 py-1 text-[11px] font-medium transition',
                      paletteLimit === opt.value
                        ? 'border-white/[0.18] bg-white/[0.1] text-zinc-100'
                        : 'border-white/[0.06] text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200',
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowGrid((v) => !v)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition',
                  showGrid
                    ? 'border-white/[0.18] bg-white/[0.08] text-zinc-100'
                    : 'border-white/[0.06] text-zinc-400 hover:bg-white/[0.04]',
                )}
              >
                <Grid3X3 size={13} />
                <span>Grid Overlay</span>
              </button>

              <button
                type="button"
                onClick={() => setPreserveTransparency((v) => !v)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition',
                  preserveTransparency
                    ? 'border-white/[0.18] bg-white/[0.08] text-zinc-100'
                    : 'border-white/[0.06] text-zinc-400 hover:bg-white/[0.04]',
                )}
              >
                <span>Preserve Transparency</span>
              </button>
            </div>
          </div>

          {/* Export Controls */}
          <div className="space-y-3 border-t border-white/[0.06] pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-300">Export Scale</span>
              <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                {width * exportScale} × {height * exportScale} px
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {([1, 4, 8, 16] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setExportScale(sc)}
                  className={cn(
                    'rounded-lg border py-1.5 font-mono text-[11px] font-medium transition',
                    exportScale === sc
                      ? 'border-white/[0.2] bg-white/[0.1] text-zinc-100'
                      : 'border-white/[0.06] text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200',
                  )}
                >
                  {sc === 1 ? '1× Native' : `${sc}×`}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                className="rounded-lg border border-white/[0.08] bg-zinc-950 px-2.5 py-2 text-xs text-zinc-200 focus:border-white/[0.2] focus:outline-none"
                aria-label="Export format"
              >
                <option value="image/png">.PNG</option>
                <option value="image/webp">.WebP</option>
              </select>

              <button
                type="button"
                onClick={handleDownload}
                disabled={!sourceUrl}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:opacity-40"
              >
                <Download size={14} strokeWidth={1.75} />
                <span>Download Pixel Art</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Live Preview Pane */}
        <div className="flex flex-col p-5 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-zinc-400">
              {sourceDims ? (
                <span className="tabular-nums">
                  Original <strong className="text-zinc-200">{sourceDims.w}×{sourceDims.h}</strong> →{' '}
                  Pixelated <strong className="text-zinc-100">{width}×{height} px</strong>
                  {paletteLimit > 0 ? ` · ${paletteLimit}-color palette` : ''}
                </span>
              ) : (
                <span>Upload an image or load sample artwork to preview</span>
              )}
            </div>

            <div className="inline-flex rounded-lg border border-white/[0.08] bg-zinc-950 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setPreviewLayout('side-by-side')}
                className={cn(
                  'rounded-md px-2.5 py-1 font-medium transition',
                  previewLayout === 'side-by-side'
                    ? 'bg-white/[0.1] text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-300',
                )}
              >
                Side-by-Side
              </button>
              <button
                type="button"
                onClick={() => setPreviewLayout('pixelated')}
                className={cn(
                  'rounded-md px-2.5 py-1 font-medium transition',
                  previewLayout === 'pixelated'
                    ? 'bg-white/[0.1] text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-300',
                )}
              >
                Pixelated Only
              </button>
            </div>
          </div>

          {!sourceUrl ? (
            <div className="flex min-h-[420px] flex-1 flex-col items-center justify-center rounded-xl border border-white/[0.06] bg-[#09090B] p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.08] bg-[#111113] text-zinc-400">
                <ImageIcon size={20} strokeWidth={1.5} />
              </div>
              <p className="mt-3 text-sm font-medium text-zinc-200">
                Crisp Pixel Art &amp; Resolution Downscaler
              </p>
              <p className="mt-1 max-w-sm text-xs text-zinc-500">
                Convert any PNG, JPG, or WebP into razor-sharp 16×16 to 256×256 sprites with
                nearest-neighbor scaling, optional color palette quantization, and 1×–16× export.
              </p>
              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-white"
                >
                  <Upload size={13} />
                  <span>Choose Image</span>
                </button>
                <button
                  type="button"
                  onClick={() => loadImageFromUrl(createSampleArtworkDataUrl(), 'sunset-horizon')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.05]"
                >
                  <Sparkles size={13} />
                  <span>Try Sample Artwork</span>
                </button>
              </div>
            </div>
          ) : (
            <div
              className={cn(
                'grid flex-1 gap-4',
                previewLayout === 'side-by-side' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1',
              )}
            >
              {previewLayout === 'side-by-side' && (
                <div className="flex flex-col overflow-hidden rounded-xl border border-white/[0.06] bg-[#09090B]">
                  <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2 text-[11px] text-zinc-400">
                    <span>Original</span>
                    {sourceDims && (
                      <span className="font-mono text-zinc-500 tabular-nums">
                        {sourceDims.w} × {sourceDims.h} px
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 items-center justify-center p-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sourceUrl}
                      alt="Original upload preview"
                      className="max-h-[380px] max-w-full rounded-lg object-contain"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#09090B]">
                <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2 text-[11px] text-zinc-300">
                  <span>Pixelated Output</span>
                  <span className="font-mono text-indigo-300 tabular-nums">
                    {width} × {height} px
                  </span>
                </div>
                <div
                  className="flex flex-1 items-center justify-center p-4"
                  style={{
                    backgroundImage:
                      'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)',
                    backgroundSize: '14px 14px',
                  }}
                >
                  <canvas
                    ref={previewCanvasRef}
                    style={{ imageRendering: 'pixelated' }}
                    className="max-h-[380px] max-w-full rounded-lg border border-white/[0.08]"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
