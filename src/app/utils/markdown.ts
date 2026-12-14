export interface TextSelectionChange {
  nextText: string;
  nextStart: number;
  nextEnd: number;
}

export function applyInlineFormat(
  text: string,
  selStart: number,
  selEnd: number,
  marker: string,
  placeholder = 'текст'
): TextSelectionChange {
  const start = Math.max(0, Math.min(selStart, text.length));
  const end = Math.max(start, Math.min(selEnd, text.length));
  const selected = text.slice(start, end);
  const mLen = marker.length;

  // Toggle off if marker already surrounds selection
  if (
    start >= mLen &&
    text.slice(start - mLen, start) === marker &&
    text.slice(end, end + mLen) === marker
  ) {
    const nextText =
      text.slice(0, start - mLen) + selected + text.slice(end + mLen);
    return {
      nextText,
      nextStart: start - mLen,
      nextEnd: end - mLen,
    };
  }

  // Toggle off if user selected including markers
  if (
    selected.length >= mLen * 2 &&
    selected.startsWith(marker) &&
    selected.endsWith(marker)
  ) {
    const inner = selected.slice(mLen, selected.length - mLen);
    const nextText = text.slice(0, start) + inner + text.slice(end);
    return {
      nextText,
      nextStart: start,
      nextEnd: start + inner.length,
    };
  }

  const content = selected || placeholder;
  const wrapped = `${marker}${content}${marker}`;
  const nextText = text.slice(0, start) + wrapped + text.slice(end);
  return {
    nextText,
    nextStart: start + mLen,
    nextEnd: start + mLen + content.length,
  };
}

export function applyLinkFormat(
  text: string,
  selStart: number,
  selEnd: number,
  placeholderLabel = 'посилання'
): TextSelectionChange {
  const start = Math.max(0, Math.min(selStart, text.length));
  const end = Math.max(start, Math.min(selEnd, text.length));
  const selected = text.slice(start, end).trim();

  if (/^https?:\/\//i.test(selected)) {
    const snippet = `[${placeholderLabel}](${selected})`;
    const nextText = text.slice(0, start) + snippet + text.slice(end);
    return {
      nextText,
      nextStart: start + 1,
      nextEnd: start + 1 + placeholderLabel.length,
    };
  }

  const label = selected || placeholderLabel;
  const url = 'https://';
  const snippet = `[${label}](${url})`;
  const nextText = text.slice(0, start) + snippet + text.slice(end);
  const urlStart = start + label.length + 3;
  return {
    nextText,
    nextStart: urlStart,
    nextEnd: urlStart + url.length,
  };
}

const HEADING_PREFIX_RE = /^#{1,6}\s+/;
const LIST_OR_QUOTE_PREFIX_RE = /^(?:- \[(?: |x|X)\] |- |\* |\d+\.\s+|>\s+)/;

export function toggleLinePrefix(
  text: string,
  selStart: number,
  selEnd: number,
  kind: 'h1' | 'h2' | 'h3' | 'bullet' | 'ordered' | 'checkbox' | 'quote'
): TextSelectionChange {
  const start = Math.max(0, Math.min(selStart, text.length));
  const end = Math.max(start, Math.min(selEnd, text.length));

  const blockStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const nextNewline = text.indexOf('\n', end);
  const blockEnd = nextNewline === -1 ? text.length : nextNewline;

  const block = text.slice(blockStart, blockEnd);
  const lines = block.split('\n');

  const prefixFor = (index: number): string => {
    switch (kind) {
      case 'h1':
        return '# ';
      case 'h2':
        return '## ';
      case 'h3':
        return '### ';
      case 'bullet':
        return '- ';
      case 'ordered':
        return `${index + 1}. `;
      case 'checkbox':
        return '- [ ] ';
      case 'quote':
        return '> ';
    }
  };

  const matchesKind = (line: string): boolean => {
    switch (kind) {
      case 'h1':
        return line.startsWith('# ');
      case 'h2':
        return line.startsWith('## ');
      case 'h3':
        return line.startsWith('### ');
      case 'bullet':
        return /^[-*]\s+/.test(line) && !/^- \[[ xX]\]\s+/.test(line);
      case 'ordered':
        return /^\d+\.\s+/.test(line);
      case 'checkbox':
        return /^- \[[ xX]\]\s+/.test(line);
      case 'quote':
        return line.startsWith('> ');
    }
  };

  const nonEmptyLines = lines.filter(l => l.trim().length > 0);
  const allAlreadyMatched =
    nonEmptyLines.length > 0 && nonEmptyLines.every(l => matchesKind(l));

  const transformed = lines.map((line, idx) => {
    if (allAlreadyMatched) {
      if (kind === 'h1' || kind === 'h2' || kind === 'h3') {
        return line.replace(HEADING_PREFIX_RE, '');
      }
      return line.replace(LIST_OR_QUOTE_PREFIX_RE, '');
    }
    const clean =
      kind === 'h1' || kind === 'h2' || kind === 'h3'
        ? line.replace(HEADING_PREFIX_RE, '')
        : line.replace(LIST_OR_QUOTE_PREFIX_RE, '');
    return `${prefixFor(idx)}${clean}`;
  });

  const nextBlock = transformed.join('\n');
  const nextText = text.slice(0, blockStart) + nextBlock + text.slice(blockEnd);

  return {
    nextText,
    nextStart: blockStart,
    nextEnd: blockStart + nextBlock.length,
  };
}

export function insertBlockAtCursor(
  text: string,
  selStart: number,
  selEnd: number,
  snippet: string
): TextSelectionChange {
  const start = Math.max(0, Math.min(selStart, text.length));
  const end = Math.max(start, Math.min(selEnd, text.length));
  const before = text.slice(0, start);
  const after = text.slice(end);
  const lead = before.length > 0 && !before.endsWith('\n') ? '\n\n' : before.endsWith('\n') && !before.endsWith('\n\n') ? '\n' : '';
  const trail = after.length > 0 && !after.startsWith('\n') ? '\n\n' : '';
  const inserted = `${lead}${snippet}${trail}`;
  const nextText = before + inserted + after;
  const cursor = before.length + inserted.length;
  return {
    nextText,
    nextStart: cursor,
    nextEnd: cursor,
  };
}

export function continueListOnEnter(
  text: string,
  selStart: number,
  selEnd: number
): TextSelectionChange | null {
  if (selStart !== selEnd) return null;
  const lineStart = text.lastIndexOf('\n', Math.max(0, selStart - 1)) + 1;
  const line = text.slice(lineStart, selStart);

  // Empty list item -> exit list
  const emptyListMatch = line.match(/^(\s*)(- \[[ xX]\] |- |\* |\d+\. |> )$/);
  if (emptyListMatch) {
    const nextText = text.slice(0, lineStart) + '\n' + text.slice(selStart);
    return {
      nextText,
      nextStart: lineStart + 1,
      nextEnd: lineStart + 1,
    };
  }

  const checkboxMatch = line.match(/^(\s*)- \[[ xX]\]\s+(.+)$/);
  if (checkboxMatch) {
    const insert = `\n${checkboxMatch[1]}- [ ] `;
    const nextText = text.slice(0, selStart) + insert + text.slice(selEnd);
    return {
      nextText,
      nextStart: selStart + insert.length,
      nextEnd: selStart + insert.length,
    };
  }

  const bulletMatch = line.match(/^(\s*)([-*])\s+(.+)$/);
  if (bulletMatch) {
    const insert = `\n${bulletMatch[1]}${bulletMatch[2]} `;
    const nextText = text.slice(0, selStart) + insert + text.slice(selEnd);
    return {
      nextText,
      nextStart: selStart + insert.length,
      nextEnd: selStart + insert.length,
    };
  }

  const orderedMatch = line.match(/^(\s*)(\d+)\.\s+(.+)$/);
  if (orderedMatch) {
    const nextNum = Number(orderedMatch[2]) + 1;
    const insert = `\n${orderedMatch[1]}${nextNum}. `;
    const nextText = text.slice(0, selStart) + insert + text.slice(selEnd);
    return {
      nextText,
      nextStart: selStart + insert.length,
      nextEnd: selStart + insert.length,
    };
  }

  return null;
}

export function toggleChecklistLineAt(text: string, lineIndex: number): string {
  const lines = text.split('\n');
  if (lineIndex < 0 || lineIndex >= lines.length) return text;
  const line = lines[lineIndex];
  if (/^(\s*)- \[ \]\s+/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*)- \[ \]\s+/, '$1- [x] ');
  } else if (/^(\s*)- \[[xX]\]\s+/.test(line)) {
    lines[lineIndex] = line.replace(/^(\s*)- \[[xX]\]\s+/, '$1- [ ] ');
  }
  return lines.join('\n');
}

export function isSafeNoteHref(url: string): boolean {
  return /^(https?:\/\/|mailto:)/i.test(url.trim());
}

export function stripMarkdownPreview(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s+/gm, '')
    .replace(/^- \[[ xX]\]\s+/gm, '')
    .replace(/^[-*]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_~`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
