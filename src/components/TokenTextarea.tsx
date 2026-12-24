import type { ComponentProps, KeyboardEvent, MouseEvent } from 'react';

/** Merge fields such as {User_Name} */
const TOKEN = /\{[A-Za-z][A-Za-z0-9_]*\}/g;

const tokensOf = (text: string) => [...text.matchAll(TOKEN)].map((m) => ({ start: m.index, end: m.index + m[0].length }));

/** Grow a selection that cuts through a merge field so it covers the whole field. True if it changed. */
function coverTokens(el: HTMLTextAreaElement) {
  let { selectionStart: s, selectionEnd: e } = el;
  const from = s;
  const to = e;
  for (const t of tokensOf(el.value)) {
    // a caret counts only inside the field, so text can still be typed right before or after it
    if (t.start < e && t.end > s) {
      s = Math.min(s, t.start);
      e = Math.max(e, t.end);
    }
  }
  if (s === from && e === to) return false;
  el.setSelectionRange(s, e);
  return true;
}

/**
 * A textarea where each merge field acts as one block: a click selects all of it, and
 * Backspace / Delete first selects it, then deletes it (by the browser, so Ctrl+Z works).
 */
export function TokenTextarea({ onKeyDown, onClick, ...props }: ComponentProps<'textarea'>) {
  const keyDown = (ev: KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(ev);
    const back = ev.key === 'Backspace';
    if (ev.defaultPrevented || ev.nativeEvent.isComposing || (!back && ev.key !== 'Delete')) return;
    const el = ev.currentTarget;
    if (el.readOnly) return;
    const p = el.selectionStart;
    if (p !== el.selectionEnd) {
      if (coverTokens(el)) ev.preventDefault();
      return;
    }
    const hit = tokensOf(el.value).find((t) => (back ? t.start < p && p <= t.end : t.start <= p && p < t.end));
    if (!hit) return;
    ev.preventDefault();
    el.setSelectionRange(hit.start, hit.end);
  };

  const click = (ev: MouseEvent<HTMLTextAreaElement>) => {
    onClick?.(ev);
    const el = ev.currentTarget;
    // the browser may still move the caret after the click event
    setTimeout(() => coverTokens(el));
  };

  return <textarea {...props} onKeyDown={keyDown} onClick={click} />;
}
