import { type RefObject } from 'react';
import {
  Bold,
  CheckSquare,
  Code,
  Columns2,
  Eye,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Pencil,
  Quote,
  Strikethrough,
} from 'lucide-react';
import {
  applyInlineFormat,
  applyLinkFormat,
  insertBlockAtCursor,
  toggleLinePrefix,
  type TextSelectionChange,
} from '../utils/markdown';

export type NoteEditorViewMode = 'edit' | 'split' | 'preview';

interface NoteFormattingToolbarProps {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (nextValue: string) => void;
  viewMode: NoteEditorViewMode;
  onViewModeChange: (mode: NoteEditorViewMode) => void;
  isUk: boolean;
}

export function NoteFormattingToolbar({
  textareaRef,
  value,
  onChange,
  viewMode,
  onViewModeChange,
  isUk,
}: NoteFormattingToolbarProps) {
  const runFormat = (compute: (selStart: number, selEnd: number) => TextSelectionChange) => {
    const el = textareaRef.current;
    const selStart = el ? el.selectionStart : value.length;
    const selEnd = el ? el.selectionEnd : value.length;
    const result = compute(selStart, selEnd);
    onChange(result.nextText);
    if (viewMode === 'preview') {
      onViewModeChange('edit');
    }
    requestAnimationFrame(() => {
      const target = textareaRef.current;
      if (target) {
        target.focus();
        target.setSelectionRange(result.nextStart, result.nextEnd);
      }
    });
  };

  const btnClass =
    'inline-flex h-7 min-w-7 items-center justify-center rounded-md px-1.5 text-xs font-medium text-muted-foreground hover:bg-card hover:text-foreground transition-colors';

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/60 px-2 py-1.5">
      <div className="flex flex-wrap items-center gap-0.5">
        <button
          type="button"
          title={isUk ? 'Жирний (Ctrl+B)' : 'Bold (Ctrl+B)'}
          onClick={() =>
            runFormat((s, e) =>
              applyInlineFormat(value, s, e, '**', isUk ? 'жирний текст' : 'bold text')
            )
          }
          className={btnClass}
        >
          <Bold className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={isUk ? 'Курсив (Ctrl+I)' : 'Italic (Ctrl+I)'}
          onClick={() =>
            runFormat((s, e) =>
              applyInlineFormat(value, s, e, '*', isUk ? 'курсив' : 'italic')
            )
          }
          className={btnClass}
        >
          <Italic className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={isUk ? 'Закреслений' : 'Strikethrough'}
          onClick={() =>
            runFormat((s, e) =>
              applyInlineFormat(value, s, e, '~~', isUk ? 'текст' : 'text')
            )
          }
          className={btnClass}
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={isUk ? 'Код' : 'Inline code'}
          onClick={() =>
            runFormat((s, e) => applyInlineFormat(value, s, e, '`', 'code'))
          }
          className={btnClass}
        >
          <Code className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-border" />

        <button
          type="button"
          title={isUk ? 'Заголовок 1' : 'Heading 1'}
          onClick={() => runFormat((s, e) => toggleLinePrefix(value, s, e, 'h1'))}
          className={btnClass}
        >
          <Heading1 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={isUk ? 'Заголовок 2' : 'Heading 2'}
          onClick={() => runFormat((s, e) => toggleLinePrefix(value, s, e, 'h2'))}
          className={btnClass}
        >
          <Heading2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={isUk ? 'Заголовок 3' : 'Heading 3'}
          onClick={() => runFormat((s, e) => toggleLinePrefix(value, s, e, 'h3'))}
          className={btnClass}
        >
          <Heading3 className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-border" />

        <button
          type="button"
          title={isUk ? 'Маркований список' : 'Bullet list'}
          onClick={() => runFormat((s, e) => toggleLinePrefix(value, s, e, 'bullet'))}
          className={btnClass}
        >
          <List className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={isUk ? 'Нумерований список' : 'Numbered list'}
          onClick={() => runFormat((s, e) => toggleLinePrefix(value, s, e, 'ordered'))}
          className={btnClass}
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={isUk ? 'Чекбокс у тексті' : 'Inline checkbox'}
          onClick={() => runFormat((s, e) => toggleLinePrefix(value, s, e, 'checkbox'))}
          className={btnClass}
        >
          <CheckSquare className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={isUk ? 'Цитата' : 'Quote'}
          onClick={() => runFormat((s, e) => toggleLinePrefix(value, s, e, 'quote'))}
          className={btnClass}
        >
          <Quote className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={isUk ? 'Розділювач' : 'Divider'}
          onClick={() => runFormat((s, e) => insertBlockAtCursor(value, s, e, '---'))}
          className={btnClass}
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          title={isUk ? 'Посилання' : 'Link'}
          onClick={() =>
            runFormat((s, e) =>
              applyLinkFormat(value, s, e, isUk ? 'посилання' : 'link')
            )
          }
          className={btnClass}
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* View mode switcher */}
      <div className="inline-flex items-center rounded-lg border border-border bg-card p-0.5 text-[11px]">
        <button
          type="button"
          onClick={() => onViewModeChange('edit')}
          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors ${
            viewMode === 'edit'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Pencil className="h-3 w-3" />
          <span>{isUk ? 'Текст' : 'Edit'}</span>
        </button>
        <button
          type="button"
          onClick={() => onViewModeChange('split')}
          className={`hidden md:inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors ${
            viewMode === 'split'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Columns2 className="h-3 w-3" />
          <span>{isUk ? 'Поруч' : 'Split'}</span>
        </button>
        <button
          type="button"
          onClick={() => onViewModeChange('preview')}
          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors ${
            viewMode === 'preview'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Eye className="h-3 w-3" />
          <span>{isUk ? 'Перегляд' : 'Preview'}</span>
        </button>
      </div>
    </div>
  );
}
