import { sanitize } from './sanitize';

/** The page as lines of text: one for each paragraph, list item, table row or line break */
export function htmlLines(html: string): string[] {
  const root = document.createElement('div');
  root.innerHTML = sanitize(html);
  const out: string[] = [];
  let cur = '';
  const flush = () => {
    out.push(cur.replace(/\s+/g, ' ').trim());
    cur = '';
  };
  const walk = (n: Node) => {
    n.childNodes.forEach((c) => {
      if (c.nodeType === Node.TEXT_NODE) cur += c.textContent;
      else if (c instanceof HTMLElement) {
        if (c.tagName === 'BR') {
          // <p><br></p> is one empty line, not two
          if (cur.trim() || c.nextSibling) flush();
          return;
        }
        if (c.tagName === 'IMG') cur += ' [🖼] ';
        const block = /^(P|DIV|LI|TR|H[1-6]|BLOCKQUOTE|UL|OL|TABLE|HR)$/.test(c.tagName);
        if (block && cur.trim()) flush();
        walk(c);
        if (/^T[DH]$/.test(c.tagName)) cur += '  ';
        if (/^(P|DIV|LI|TR|H[1-6]|BLOCKQUOTE)$/.test(c.tagName) && (cur.trim() || c.tagName === 'P')) flush();
      }
    });
  };
  walk(root);
  if (cur.trim()) flush();
  return out;
}

export interface DiffRow {
  left: string | null;
  right: string | null;
  same: boolean;
}

/** Lines that stayed are side by side; what was removed stands on the left, what was added on the right (prototype diffHtml) */
export function diffLines(a: string[], b: string[]): DiffRow[] {
  const n = a.length;
  const m = b.length;
  const len = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) len[i][j] = a[i] === b[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      rows.push({ left: a[i++], right: b[j++], same: true });
    } else if (i < n && (j >= m || len[i + 1][j] >= len[i][j + 1])) rows.push({ left: a[i++], right: null, same: false });
    else rows.push({ left: null, right: b[j++], same: false });
  }
  return rows;
}
