'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Info,
  Lightbulb,
  Link2,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface MarkdownPreviewProps {
  content: string;
  noteTitleMap: Map<string, { id: string; title: string }>;
  onNavigateWikiLink?: (targetTitle: string, resolvedId?: string) => void;
  onToggleCheckbox?: (lineIndex: number) => void;
  onClickTag?: (tag: string) => void;
  className?: string;
}

function normalizeKey(str: string) {
  return str.trim().toLowerCase().replace(/\s+/g, ' ');
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-white/[0.08] bg-[#09090B]">
      <div className="flex items-center justify-between border-b border-white/[0.06] bg-white/[0.02] px-3 py-1.5">
        <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
          {lang || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-200"
        >
          {copied ? <Check size={11} /> : <Copy size={11} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-zinc-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

const CALLOUT_STYLES: Record<
  string,
  { border: string; bg: string; titleColor: string; label: string; icon: React.ReactNode }
> = {
  NOTE: {
    border: 'border-sky-500/30',
    bg: 'bg-sky-500/[0.06]',
    titleColor: 'text-sky-300',
    label: 'Note',
    icon: <Info size={13} className="text-sky-400" />,
  },
  TIP: {
    border: 'border-emerald-500/30',
    bg: 'bg-emerald-500/[0.06]',
    titleColor: 'text-emerald-300',
    label: 'Tip',
    icon: <Lightbulb size={13} className="text-emerald-400" />,
  },
  IMPORTANT: {
    border: 'border-violet-500/30',
    bg: 'bg-violet-500/[0.06]',
    titleColor: 'text-violet-300',
    label: 'Important',
    icon: <Sparkles size={13} className="text-violet-400" />,
  },
  WARNING: {
    border: 'border-amber-500/30',
    bg: 'bg-amber-500/[0.06]',
    titleColor: 'text-amber-300',
    label: 'Warning',
    icon: <AlertTriangle size={13} className="text-amber-400" />,
  },
};

export function MarkdownPreview({
  content,
  noteTitleMap,
  onNavigateWikiLink,
  onToggleCheckbox,
  onClickTag,
  className,
}: MarkdownPreviewProps) {
  const renderInline = (text: string, keyPrefix: string): React.ReactNode[] => {
    // Tokenize: [[wikilink]], `code`, **bold**, *italic*, ~~strike~~, [link](url), #tag
    const pattern =
      /(\[\[[^\]|]+(?:\|[^\]]+)?\]\]|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|~~[^~]+~~|\[[^\]]+\]\([^)]+\)|(?:^|\s)#[a-zA-Z0-9_-]+)/g;

    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let idx = 0;

    while ((match = pattern.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(text.slice(lastIndex, match.index));
      }

      const token = match[0];
      const k = `${keyPrefix}-${idx++}`;

      if (token.startsWith('[[') && token.endsWith(']]')) {
        const inner = token.slice(2, -2);
        const [rawTarget, rawAlias] = inner.split('|');
        const target = rawTarget.trim();
        const display = (rawAlias || rawTarget).trim();
        const resolved = noteTitleMap.get(normalizeKey(target));

        parts.push(
          <button
            key={k}
            type="button"
            onClick={() => onNavigateWikiLink?.(target, resolved?.id)}
            className={cn(
              'mx-0.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[13px] font-medium transition align-baseline',
              resolved
                ? 'border border-indigo-400/25 bg-indigo-500/15 text-indigo-200 hover:border-indigo-400/50 hover:bg-indigo-500/25'
                : 'border border-dashed border-white/15 bg-white/[0.03] text-zinc-400 hover:border-white/30 hover:text-zinc-200',
            )}
            title={
              resolved
                ? `Open note: ${resolved.title}`
                : `Create linked note: "${target}"`
            }
          >
            <Link2 size={11} className="shrink-0 opacity-75" />
            <span>{display}</span>
          </button>,
        );
      } else if (token.startsWith('`') && token.endsWith('`')) {
        parts.push(
          <code
            key={k}
            className="rounded border border-white/[0.08] bg-white/[0.05] px-1.5 py-0.5 font-mono text-[12px] text-zinc-200"
          >
            {token.slice(1, -1)}
          </code>,
        );
      } else if (token.startsWith('**') && token.endsWith('**')) {
        parts.push(
          <strong key={k} className="font-semibold text-zinc-100">
            {token.slice(2, -2)}
          </strong>,
        );
      } else if (token.startsWith('*') && token.endsWith('*')) {
        parts.push(
          <em key={k} className="italic text-zinc-200">
            {token.slice(1, -1)}
          </em>,
        );
      } else if (token.startsWith('~~') && token.endsWith('~~')) {
        parts.push(
          <del key={k} className="text-zinc-500 line-through">
            {token.slice(2, -2)}
          </del>,
        );
      } else if (token.startsWith('[')) {
        const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
        if (linkMatch) {
          parts.push(
            <a
              key={k}
              href={linkMatch[2]}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-300 underline decoration-sky-400/40 underline-offset-2 hover:text-sky-200"
            >
              {linkMatch[1]}
            </a>,
          );
        } else {
          parts.push(token);
        }
      } else if (token.includes('#')) {
        const leadingSpace = token.startsWith(' ') ? ' ' : '';
        const tagText = token.trim().slice(1);
        if (leadingSpace) parts.push(leadingSpace);
        parts.push(
          <button
            key={k}
            type="button"
            onClick={() => onClickTag?.(tagText.toLowerCase())}
            className="inline-flex rounded bg-white/[0.06] px-1.5 py-0.5 text-[12px] font-medium text-zinc-300 transition hover:bg-white/[0.12] hover:text-zinc-100"
          >
            #{tagText}
          </button>,
        );
      } else {
        parts.push(token);
      }

      lastIndex = match.index + token.length;
    }

    if (lastIndex < text.length) {
      parts.push(text.slice(lastIndex));
    }

    return parts;
  };

  if (!content.trim()) {
    return (
      <div className={cn('text-sm italic text-zinc-600', className)}>
        Start writing markdown, checklists, code blocks, callouts, or [[wiki-links]]...
      </div>
    );
  }

  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Blank line
    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // skip closing ```
      blocks.push(<CodeBlock key={`code-${i}`} code={codeLines.join('\n')} lang={lang} />);
      continue;
    }

    // Callout block (> [!NOTE], > [!TIP], > [!WARNING], > [!IMPORTANT])
    const calloutMatch = /^>\s*\[!(NOTE|TIP|WARNING|IMPORTANT)\]\s*(.*)$/i.exec(trimmed);
    if (calloutMatch) {
      const type = calloutMatch[1].toUpperCase();
      const title = calloutMatch[2]?.trim();
      const style = CALLOUT_STYLES[type] || CALLOUT_STYLES.NOTE;
      const bodyLines: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        bodyLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <div
          key={`callout-${i}`}
          className={cn('my-3 rounded-lg border px-3.5 py-2.5', style.border, style.bg)}
        >
          <div className={cn('flex items-center gap-1.5 text-xs font-semibold', style.titleColor)}>
            {style.icon}
            <span>{title || style.label}</span>
          </div>
          {bodyLines.length > 0 && (
            <div className="mt-1.5 space-y-1 text-xs leading-relaxed text-zinc-300">
              {bodyLines.map((bl, idx) => (
                <p key={idx}>{renderInline(bl, `co-${i}-${idx}`)}</p>
              ))}
            </div>
          )}
        </div>,
      );
      continue;
    }

    // Regular blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={`quote-${i}`}
          className="my-2.5 border-l-2 border-white/20 pl-3.5 text-sm italic text-zinc-400"
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx}>{renderInline(ql, `q-${i}-${idx}`)}</p>
          ))}
        </blockquote>,
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="my-4 border-white/[0.08]" />);
      i++;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const headingClasses = [
        'mt-4 mb-2 text-lg font-semibold tracking-tight text-zinc-100',
        'mt-4 mb-1.5 text-base font-semibold tracking-tight text-zinc-100',
        'mt-3 mb-1 text-sm font-semibold text-zinc-200',
        'mt-2.5 mb-1 text-xs font-semibold uppercase tracking-wider text-zinc-400',
      ][level - 1];
      blocks.push(
        <div key={`h-${i}`} className={headingClasses}>
          {renderInline(text, `h-${i}`)}
        </div>,
      );
      i++;
      continue;
    }

    // Checklist items (- [ ] or - [x])
    if (/^[-*]\s+\[[ xX]\]\s+/.test(trimmed)) {
      const items: Array<{ lineIndex: number; checked: boolean; text: string }> = [];
      while (i < lines.length && /^[-*]\s+\[[ xX]\]\s+/.test(lines[i].trim())) {
        const m = /^[-*]\s+\[([ xX])\]\s+(.*)$/.exec(lines[i].trim())!;
        items.push({ lineIndex: i, checked: m[1].toLowerCase() === 'x', text: m[2] });
        i++;
      }
      blocks.push(
        <ul key={`chk-${i}`} className="my-2.5 space-y-1.5">
          {items.map((item) => (
            <li key={item.lineIndex} className="flex items-start gap-2.5 text-sm">
              <button
                type="button"
                onClick={() => onToggleCheckbox?.(item.lineIndex)}
                className={cn(
                  'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition',
                  item.checked
                    ? 'border-zinc-100 bg-zinc-100 text-zinc-950'
                    : 'border-white/25 bg-transparent hover:border-white/50',
                )}
                aria-label={item.checked ? 'Uncheck item' : 'Check item'}
              >
                {item.checked && <Check size={11} strokeWidth={2.5} />}
              </button>
              <span
                className={cn(
                  'leading-relaxed',
                  item.checked ? 'text-zinc-500 line-through' : 'text-zinc-200',
                )}
              >
                {renderInline(item.text, `chk-${item.lineIndex}`)}
              </span>
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (
        i < lines.length &&
        /^[-*]\s+/.test(lines[i].trim()) &&
        !/^[-*]\s+\[[ xX]\]\s+/.test(lines[i].trim())
      ) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-2 list-disc space-y-1 pl-5 text-sm text-zinc-300">
          {items.map((it, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(it, `ul-${i}-${idx}`)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-2 list-decimal space-y-1 pl-5 text-sm text-zinc-300">
          {items.map((it, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(it, `ol-${i}-${idx}`)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Regular paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push(
      <p key={`p-${i}`} className="my-2 text-sm leading-relaxed text-zinc-300">
        {renderInline(paraLines.join(' '), `p-${i}`)}
      </p>,
    );
  }

  return <div className={cn('space-y-1', className)}>{blocks}</div>;
}
