import type { NoteAnchor } from './types';

/**
 * Comments on a piece of the document (prototype hlAnchors, hlLoc, hlWrap).
 * A comment remembers its text and the text around it. In a later version it is only found again where that same spot
 * still exists, never on another copy of the same words.
 */
const AREAS = { title: '.aft', body: '.afb' } as const;
const CONTEXT = 24;
const area = (root: ParentNode, k: NoteAnchor['k']) => root.querySelector<HTMLElement>(AREAS[k]);

/** The selected text as anchors, one for the title and one for the body when both are selected */
export function anchorsOf(root: ParentNode, r: Range): NoteAnchor[] {
  const out: NoteAnchor[] = [];
  for (const k of ['title', 'body'] as const) {
    const el = area(root, k);
    if (!el || !r.intersectsNode(el)) continue;
    const raw = el.textContent ?? '';
    const offset = (node: Node, at: number) => {
      const q = document.createRange();
      q.selectNodeContents(el);
      q.setEnd(node, at);
      return q.toString().length;
    };
    const s = el.contains(r.startContainer) ? offset(r.startContainer, r.startOffset) : 0;
    const e = el.contains(r.endContainer) ? offset(r.endContainer, r.endOffset) : raw.length;
    const t = raw.slice(s, e);
    if (t.trim()) out.push({ k, s, t, pre: raw.slice(Math.max(0, s - CONTEXT), s), suf: raw.slice(e, e + CONTEXT) });
  }
  return out;
}

const flat = (x: string) => x.replace(/\s+/g, ' ');
function sameEnd(a: string, b: string) {
  let n = 0;
  while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
  return n;
}
function sameStart(a: string, b: string) {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
}

/** Where the anchor's text is now, or null */
function locate(a: NoteAnchor, raw: string): number | null {
  const pre = flat(a.pre);
  const suf = flat(a.suf);
  const hits: number[] = [];
  for (let i = raw.indexOf(a.t); i >= 0; i = raw.indexOf(a.t, i + 1)) {
    const before = sameEnd(flat(raw.slice(Math.max(0, i - 2 * CONTEXT), i)), pre);
    const after = sameStart(flat(raw.slice(i + a.t.length, i + a.t.length + 2 * CONTEXT)), suf);
    if (before >= Math.min(pre.length, 10) && after >= Math.min(suf.length, 10)) hits.push(i);
  }
  return hits.length ? hits.sort((x, y) => Math.abs(x - a.s) - Math.abs(y - a.s))[0] : null;
}

function wrap(el: HTMLElement, s: number, e: number, id: number, cls: string) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const parts: [Text, number, number][] = [];
  let at = 0;
  for (let n = walker.nextNode() as Text | null; n && at < e; n = walker.nextNode() as Text | null) {
    const len = n.data.length;
    if (at + len > s) parts.push([n, Math.max(s, at) - at, Math.min(e, at + len) - at]);
    at += len;
  }
  for (const [n, from, to] of parts) {
    if (to <= from) continue;
    const t = from > 0 ? n.splitText(from) : n;
    if (to - from < t.data.length) t.splitText(to - from);
    const m = document.createElement('mark');
    m.className = 'hl' + cls;
    m.dataset.n = String(id);
    t.replaceWith(m);
    m.append(t);
  }
}

/** Where a comment's words are now, without touching the page: for text that is being typed in. Empty = no longer there. */
export function rangesOf(root: ParentNode, anchors: NoteAnchor[]): Range[] {
  const out: Range[] = [];
  for (const a of anchors) {
    const el = area(root, a.k);
    const s = el && locate(a, el.textContent ?? '');
    if (!el || s === null) continue;
    const e = s + a.t.length;
    const r = document.createRange();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let at = 0;
    let begun = false;
    for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
      const end = at + n.data.length;
      if (!begun && s < end) {
        r.setStart(n, s - at);
        begun = true;
      }
      if (begun && e <= end) {
        r.setEnd(n, e - at);
        out.push(r);
        break;
      }
      at = end;
    }
  }
  return out;
}

export function clearMarks(root: ParentNode) {
  root.querySelectorAll('mark.hl').forEach((m) => {
    const parent = m.parentNode;
    m.replaceWith(...m.childNodes);
    parent?.normalize();
  });
}

/** Marks every comment on the page; gives back the ids of those whose text is still there */
export function applyMarks(root: ParentNode, notes: { id: number; anchors: NoteAnchor[]; picked?: boolean }[]): number[] {
  clearMarks(root);
  const found: number[] = [];
  for (const { id, anchors, picked } of notes) {
    for (const a of anchors) {
      const el = area(root, a.k);
      const i = el && locate(a, el.textContent ?? '');
      if (!el || i === null) continue;
      wrap(el, i, i + a.t.length, id, picked ? ' sel' : '');
      if (!found.includes(id)) found.push(id);
    }
  }
  return found;
}
