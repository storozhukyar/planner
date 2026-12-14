import { type ReactNode } from 'react';
import { CheckSquare, Square } from 'lucide-react';
import { isSafeNoteHref } from '../utils/markdown';

interface RichNotePreviewProps {
  content: string;
  emptyText?: string;
  onToggleCheckboxLine?: (lineIndex: number) => void;
  className?: string;
}

function renderInlineTokens(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Matches: [label](url) | **bold** | ~~strike~~ | `code` | *italic*
  const tokenRe =
    /(\[([^\]]+)\]\(([^)]+)\)|\*\*([^*\n]+)\*\*|~~([^~\n]+)~~|`([^`\n]+)`|\*([^*\n]+)\*)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const key = `${keyPrefix}-${idx++}`;

    if (match[2] !== undefined && match[3] !== undefined) {
      const href = match[3].trim();
      if (isSafeNoteHref(href)) {
        nodes.push(
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary-ink underline underline-offset-2 hover:opacity-80 break-all"
          >
            {match[2]}
          </a>
        );
      } else {
        nodes.push(match[2]);
      }
    } else if (match[4] !== undefined) {
      nodes.push(
        <strong key={key} className="font-semibold text-foreground">
          {renderInlineTokens(match[4], `${key}-b`)}
        </strong>
      );
    } else if (match[5] !== undefined) {
      nodes.push(
        <del key={key} className="line-through text-muted-foreground">
          {renderInlineTokens(match[5], `${key}-s`)}
        </del>
      );
    } else if (match[6] !== undefined) {
      nodes.push(
        <code
          key={key}
          className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground"
        >
          {match[6]}
        </code>
      );
    } else if (match[7] !== undefined) {
      nodes.push(
        <em key={key} className="italic">
          {renderInlineTokens(match[7], `${key}-i`)}
        </em>
      );
    }

    lastIndex = tokenRe.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function parseTableCells(rowLine: string): string[] {
  return rowLine
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map(c => c.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(line.trim());
}

export function RichNotePreview({
  content,
  emptyText,
  onToggleCheckboxLine,
  className = '',
}: RichNotePreviewProps) {
  if (!content.trim()) {
    return (
      <p className={`text-sm text-muted-foreground italic ${className}`}>
        {emptyText || 'Нотатка поки порожня.'}
      </p>
    );
  }

  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      const startLine = i;
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push(
        <pre
          key={`code-${startLine}`}
          className="overflow-x-auto rounded-xl border border-border bg-muted/70 p-3 font-mono text-xs leading-relaxed text-foreground"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${i}`} className="border-border my-2" />);
      i += 1;
      continue;
    }

    // Headings
    const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const text = hMatch[2];
      if (level === 1) {
        blocks.push(
          <h1 key={`h-${i}`} className="text-lg font-bold tracking-tight text-foreground pt-1">
            {renderInlineTokens(text, `h-${i}`)}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2 key={`h-${i}`} className="text-base font-semibold tracking-tight text-foreground pt-1">
            {renderInlineTokens(text, `h-${i}`)}
          </h2>
        );
      } else {
        blocks.push(
          <h3 key={`h-${i}`} className="text-sm font-semibold text-foreground pt-0.5">
            {renderInlineTokens(text, `h-${i}`)}
          </h3>
        );
      }
      i += 1;
      continue;
    }

    // Markdown table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headerCells = parseTableCells(line);
      const startLine = i;
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        bodyRows.push(parseTableCells(lines[i]));
        i += 1;
      }
      blocks.push(
        <div key={`tbl-${startLine}`} className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-muted/70 text-foreground font-semibold">
              <tr>
                {headerCells.map((cell, ci) => (
                  <th key={ci} className="border-b border-border px-3 py-2">
                    {renderInlineTokens(cell, `th-${startLine}-${ci}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {bodyRows.map((row, ri) => (
                <tr key={ri}>
                  {headerCells.map((_, ci) => (
                    <td key={ci} className="px-3 py-2 text-foreground/90">
                      {renderInlineTokens(row[ci] || '', `td-${startLine}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (line.startsWith('>')) {
      const quoteLines: string[] = [];
      const startLine = i;
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`q-${startLine}`}
          className="rounded-lg border border-border bg-muted/50 px-3.5 py-2 text-sm text-foreground/90 italic space-y-1"
        >
          {quoteLines.map((ql, qi) => (
            <p key={qi}>{renderInlineTokens(ql, `q-${startLine}-${qi}`)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Checklist / Bullet list
    if (/^\s*(- \[[ xX]\]|[-*])\s+/.test(line)) {
      const startLine = i;
      const items: { lineIndex: number; isTask: boolean; checked: boolean; text: string }[] = [];
      while (i < lines.length && /^\s*(- \[[ xX]\]|[-*])\s+/.test(lines[i])) {
        const cur = lines[i];
        const taskMatch = cur.match(/^\s*- \[([ xX])\]\s+(.*)$/);
        if (taskMatch) {
          items.push({
            lineIndex: i,
            isTask: true,
            checked: taskMatch[1].toLowerCase() === 'x',
            text: taskMatch[2],
          });
        } else {
          items.push({
            lineIndex: i,
            isTask: false,
            checked: false,
            text: cur.replace(/^\s*[-*]\s+/, ''),
          });
        }
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${startLine}`} className="space-y-1.5 text-sm leading-relaxed">
          {items.map((item, idx) =>
            item.isTask ? (
              <li key={idx} className="flex items-start gap-2">
                <button
                  type="button"
                  disabled={!onToggleCheckboxLine}
                  onClick={() => onToggleCheckboxLine?.(item.lineIndex)}
                  className="mt-0.5 text-muted-foreground hover:text-primary-ink disabled:cursor-default shrink-0"
                >
                  {item.checked ? (
                    <CheckSquare className="h-4 w-4 text-primary-ink" />
                  ) : (
                    <Square className="h-4 w-4" />
                  )}
                </button>
                <span className={item.checked ? 'line-through text-muted-foreground' : 'text-foreground'}>
                  {renderInlineTokens(item.text, `chk-${startLine}-${idx}`)}
                </span>
              </li>
            ) : (
              <li key={idx} className="flex items-start gap-2 text-foreground">
                <span className="mt-2 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                <span>{renderInlineTokens(item.text, `li-${startLine}-${idx}`)}</span>
              </li>
            )
          )}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const startLine = i;
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${startLine}`} className="list-decimal pl-5 space-y-1 text-sm leading-relaxed text-foreground">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineTokens(item, `ol-${startLine}-${idx}`)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    const startLine = i;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,3}\s+|```|>|[-*]\s+|\d+\.\s+|(-{3,}|\*{3,}|_{3,})$)/.test(lines[i].trim()) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={`p-${startLine}`} className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">
        {renderInlineTokens(paraLines.join('\n'), `p-${startLine}`)}
      </p>
    );
  }

  return <div className={`space-y-2.5 ${className}`}>{blocks}</div>;
}
