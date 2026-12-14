import { describe, expect, it } from 'vitest';
import {
  applyInlineFormat,
  applyLinkFormat,
  continueListOnEnter,
  isSafeNoteHref,
  stripMarkdownPreview,
  toggleChecklistLineAt,
  toggleLinePrefix,
} from '../markdown';

describe('markdown formatting helpers', () => {
  it('wraps selected text and toggles off when already wrapped', () => {
    const wrapped = applyInlineFormat('Привіт світ', 7, 11, '**');
    expect(wrapped.nextText).toBe('Привіт **світ**');
    expect(wrapped.nextStart).toBe(9);
    expect(wrapped.nextEnd).toBe(13);

    const unwrapped = applyInlineFormat(wrapped.nextText, wrapped.nextStart, wrapped.nextEnd, '**');
    expect(unwrapped.nextText).toBe('Привіт світ');
    expect(unwrapped.nextStart).toBe(7);
    expect(unwrapped.nextEnd).toBe(11);
  });

  it('inserts placeholder when selection is empty', () => {
    const res = applyInlineFormat('Текст ', 6, 6, '*', 'курсив');
    expect(res.nextText).toBe('Текст *курсив*');
    expect(res.nextText.slice(res.nextStart, res.nextEnd)).toBe('курсив');
  });

  it('formats links for labels or selected URLs', () => {
    const withLabel = applyLinkFormat('Документ тут', 0, 8, 'посилання');
    expect(withLabel.nextText).toBe('[Документ](https://) тут');

    const withUrl = applyLinkFormat('https://example.com', 0, 19, 'сайт');
    expect(withUrl.nextText).toBe('[сайт](https://example.com)');
  });

  it('toggles headings, bullet lists, ordered lists, and checkboxes on lines', () => {
    const h2 = toggleLinePrefix('Перший рядок', 2, 2, 'h2');
    expect(h2.nextText).toBe('## Перший рядок');

    const toggledOff = toggleLinePrefix(h2.nextText, 5, 5, 'h2');
    expect(toggledOff.nextText).toBe('Перший рядок');

    const list = toggleLinePrefix('Крок А\nКрок Б', 0, 13, 'ordered');
    expect(list.nextText).toBe('1. Крок А\n2. Крок Б');

    const chk = toggleLinePrefix('Купити хліб', 0, 4, 'checkbox');
    expect(chk.nextText).toBe('- [ ] Купити хліб');
  });

  it('continues lists on Enter and exits empty list lines', () => {
    const nextBullet = continueListOnEnter('- Перший', 8, 8);
    expect(nextBullet?.nextText).toBe('- Перший\n- ');

    const nextOrdered = continueListOnEnter('1. Крок', 7, 7);
    expect(nextOrdered?.nextText).toBe('1. Крок\n2. ');

    const nextCheckbox = continueListOnEnter('- [ ] Пункт', 11, 11);
    expect(nextCheckbox?.nextText).toBe('- [ ] Пункт\n- [ ] ');

    const exitEmpty = continueListOnEnter('- ', 2, 2);
    expect(exitEmpty?.nextText).toBe('\n');
  });

  it('toggles inline checkboxes cleanly', () => {
    const sample = '# План\n- [ ] Крок 1\n- [x] Крок 2';
    const checked = toggleChecklistLineAt(sample, 1);
    expect(checked).toBe('# План\n- [x] Крок 1\n- [x] Крок 2');

    const unchecked = toggleChecklistLineAt(checked, 2);
    expect(unchecked).toBe('# План\n- [x] Крок 1\n- [ ] Крок 2');
  });

  it('validates safe link schemes and strips markdown for list snippets', () => {
    expect(isSafeNoteHref('https://nexos.app')).toBe(true);
    expect(isSafeNoteHref('mailto:test@example.com')).toBe(true);
    expect(isSafeNoteHref('javascript:alert(1)')).toBe(false);

    expect(
      stripMarkdownPreview('## Заголовок\n- [ ] **Важливий** [лінк](https://example.com)')
    ).toBe('Заголовок Важливий лінк');
  });
});
