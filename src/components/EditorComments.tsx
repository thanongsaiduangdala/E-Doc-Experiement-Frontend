import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { api, ApiError } from '../api';
import { L } from '../i18n';
import { rangesOf } from '../noteAnchors';
import type { ApprovalView, DocEvent } from '../types';
import { CommentBox, talkOf, Thread } from './CommentFeed';
import { fmt } from './DocTable';

const MIN = 320;
const MAX = 480;
const KEYS = 'Ctrl+Alt+M';
/** how long the panel swings; the same times are in styles.css (.ecp.moving) */
const SWING = { open: 520, close: 280 };
type Source = 'appr' | 'share' | 'own';

/** what this browser tab remembers; nothing when storage is blocked */
const memo = {
  get(k: string) {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      sessionStorage.setItem(k, v);
    } catch {
      /* only until the editor is closed */
    }
  },
};

/** The page is being typed in, so its text is painted (CSS highlights), never wrapped in marks that would be saved with it */
function paint(name: string, ranges: Range[]) {
  if (!('highlights' in CSS)) return;
  if (ranges.length) CSS.highlights.set(name, new Highlight(...ranges));
  else CSS.highlights.delete(name);
}
const PAINTS = ['cm-ap', 'cm-sh', 'cm-hov', 'cm-flash'];

/**
 * ຄຳເຫັນ beside the page while a document that was sent back, or a draft with comments, is edited (prototype #elcmb, fixCmHtml):
 * what the approver sent back, the conversation about the version to come, and where the words are in the text.
 */
export function EditorComments({ id, page, text, saved, toast }: {
  id: number;
  /** the element with the page */
  page: React.RefObject<HTMLElement | null>;
  /** changes with every edit: the words are looked up again */
  text: string;
  /** goes up with every save, which can start a new version */
  saved: number;
  toast: (m: string, bad?: boolean) => void;
}) {
  const [doc, setDoc] = useState<ApprovalView | null>(null);
  const [open, setOpen] = useState(() => (memo.get('edoc.cmPanel.' + id) ?? (innerWidth > 1100 ? '1' : '0')) === '1');
  /** swinging open or shut: a closing panel stays on the page until it is shut */
  const [moving, setMoving] = useState(false);
  const shown = open || moving;
  const [width, setWidth] = useState(() => Math.max(MIN, Math.min(MAX, Number(memo.get('edoc.cmWidth')) || 380)));
  const [marks, setMarks] = useState(true);
  const [tab, setTab] = useState<'all' | Source>('all');
  const [gone, setGone] = useState<number[]>([]);
  const panel = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const ranges = useRef(new Map<number, Range[]>());

  const load = useCallback(() => api.approval(id).then(({ data }) => setDoc(data)), [id]);
  useEffect(() => {
    load().catch((e: ApiError) => toast(e.message, true));
  }, [load, saved, toast]);

  const list = useMemo(() => {
    if (!doc) return null;
    const { notes } = talkOf(doc, doc.current_version?.id);
    // only the last time it was sent back; what was written before that is about the old version
    const ret = [...doc.events].reverse().find((e) => e.kind === 'return');
    const sent = (ret?.comment_ids ?? []).map((n) => doc.events.find((e) => e.id === n)).filter((e) => !!e);
    if (ret?.text) sent.unshift(ret);
    const talk = notes.filter((e) => !e.reply_to && e.id > (ret?.id ?? 0)).reverse();
    return { ret, sent, talk, notes };
  }, [doc]);
  const sourceOf = useCallback((e: DocEvent): Source => (list?.sent.includes(e) ? 'appr' : e.user_id === doc?.creator.id ? 'own' : 'share'), [list, doc]);

  const swing = useRef(0);
  const refocus = useRef(false);
  useEffect(() => () => clearTimeout(swing.current), []);
  // the button pressed goes away: the keyboard continues on the one that replaces it, unless the reader is elsewhere by now
  useEffect(() => {
    if (!refocus.current || open !== shown) return;
    refocus.current = false;
    const at = document.activeElement;
    if (!at || at === document.body || panel.current?.contains(at)) opener.current?.focus({ preventScroll: true });
  }, [open, shown]);
  const toggle = useCallback(
    (to: boolean) => {
      refocus.current = true;
      setMoving(true);
      clearTimeout(swing.current);
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      swing.current = window.setTimeout(() => setMoving(false), still ? 0 : to ? SWING.open : SWING.close);
      setOpen(to);
      memo.set('edoc.cmPanel.' + id, to ? '1' : '0');
    },
    [id],
  );
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (document.querySelector('.ndmo, .rpmo, .xredo')) return; // a window on top
      if (e.ctrlKey && e.altKey && !e.shiftKey && !e.metaKey && e.code === 'KeyM') {
        e.preventDefault();
        toggle(!open);
      } else if (e.key === 'Escape' && open && !e.defaultPrevented && !(e.target as Element).closest?.('.fdbox.re, .rib')) {
        toggle(false);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open, toggle]);

  // where the words are now
  useEffect(() => {
    if (!list || !page.current) return;
    ranges.current = new Map([...list.sent, ...list.talk].filter((e) => e.anchors?.length).map((e) => [e.id, rangesOf(page.current!, e.anchors!)]));
    const lost = [...ranges.current].filter(([, r]) => !r.length).map(([n]) => n);
    setGone((g) => (g.join() === lost.join() ? g : lost));
    const of = (s: (x: Source) => boolean) => (open && marks ? [...list.sent, ...list.talk].filter((e) => s(sourceOf(e))).flatMap((e) => ranges.current.get(e.id) ?? []) : []);
    paint('cm-ap', of((s) => s === 'appr'));
    paint('cm-sh', of((s) => s !== 'appr'));
  }, [list, text, open, marks, page, sourceOf]);
  // the zoom buttons stand beside the panel (.zoomb in styles.css)
  useEffect(() => {
    page.current?.closest<HTMLElement>('.nws')?.style.setProperty('--zr', `${width}px`);
  }, [width, page]);
  useEffect(() => () => PAINTS.forEach((n) => paint(n, [])), []);

  const timer = useRef(0);
  function show(note: number) {
    const r = ranges.current.get(note);
    if (!r?.length) return;
    r[0].startContainer.parentElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    paint('cm-flash', r);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => paint('cm-flash', []), 1400);
  }
  // a click on painted words shows their card; the caret stays in the text
  useEffect(() => {
    const el = page.current;
    if (!el || !open) return;
    const click = (e: MouseEvent) => {
      for (const [note, all] of ranges.current) {
        if (!all.some((r) => [...r.getClientRects()].some((b) => e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom))) continue;
        const card = panel.current?.querySelector(`[data-card="${note}"]`);
        card?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        card?.classList.add('lit');
        setTimeout(() => card?.classList.remove('lit'), 1400);
        return;
      }
    };
    el.addEventListener('click', click);
    return () => el.removeEventListener('click', click);
  }, [open, page]);

  const resize = (w: number) => {
    const to = Math.max(MIN, Math.min(MAX, Math.round(w)));
    setWidth(to);
    memo.set('edoc.cmWidth', String(to));
  };
  function drag(e: PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    const line = e.currentTarget;
    const right = panel.current!.getBoundingClientRect().right;
    line.setPointerCapture(e.pointerId);
    const move = (x: globalThis.PointerEvent) => resize(right - x.clientX);
    const stop = () => {
      line.removeEventListener('pointermove', move);
      line.removeEventListener('pointerup', stop);
      line.removeEventListener('pointercancel', stop);
    };
    line.addEventListener('pointermove', move);
    line.addEventListener('pointerup', stop);
    line.addEventListener('pointercancel', stop);
  }
  function nudge(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    resize(width + (e.key === 'ArrowLeft' ? 16 : -16));
  }

  if (!doc || !list || !(doc.status === 'returned' || (doc.status === 'draft' && list.talk.length))) return null;

  async function send(t: string, reply_to?: number) {
    try {
      await api.comment(id, t, reply_to ? { reply_to } : undefined);
      await load();
      return true;
    } catch (e) {
      toast((e as ApiError).message, true);
      return false;
    }
  }

  const shares = list.talk.filter((e) => sourceOf(e) === 'share');
  const total = list.sent.length + list.talk.length;
  const now = shares.length ? tab : 'all';
  const current = doc.current_version?.version_label;
  const pick = (l: DocEvent[]) => l.filter((e) => now === 'all' || sourceOf(e) === now);
  const card = (e: DocEvent) => {
    const src = sourceOf(e);
    const lost = gone.includes(e.id);
    const there = !!e.anchors?.length && !lost;
    return (
      <article
        key={e.id}
        className={'ecard ' + src + (there ? ' there' : '')}
        data-card={e.id}
        onMouseEnter={() => there && paint('cm-hov', ranges.current.get(e.id) ?? [])}
        onMouseLeave={() => paint('cm-hov', [])}
        onClick={(x) => there && !(x.target as Element).closest('button, textarea, .fdth') && show(e.id)}
      >
        <div className="ecm">
          <b>{e.user_name}</b>
          {src !== 'own' && <span className={'pill ' + (src === 'appr' ? 'ok' : 'sent')}>{src === 'appr' ? L('✔ ຜູ້ອະນຸມັດ') : L('👥 ຜູ້ແບ່ງປັນ')}</span>}
          {current && <span className="pill gray">{current}</span>}
          <small>{fmt(e.created_at)}</small>
        </div>
        {e.quote &&
          (there ? (
            <button type="button" className="hlq" title={L('ໄປຫາຂໍ້ຄວາມໃນເອກະສານ')} onClick={() => show(e.id)}>
              “{e.quote}”
            </button>
          ) : (
            <div className="hlq">“{e.quote}”</div>
          ))}
        <p>{e.text}</p>
        {lost && <p className="hlgone">{L('⚠ ຂໍ້ຄວາມທີ່ອ້າງອີງນີ້ບໍ່ມີໃນເອກະສານແລ້ວ')}</p>}
        {src !== 'appr' && <Thread root={e} all={list.notes} onReply={(to, t) => send(t, to)} />}
      </article>
    );
  };
  const section = (title: string, items: DocEvent[], more?: string) =>
    items.length > 0 && (
      <section>
        <h4>
          {title} <span className="pill gray">{items.length}</span> {more && <small>{more}</small>}
        </h4>
        {items.map(card)}
      </section>
    );

  return (
    <aside className={'ecp' + (open ? ' open' : '') + (moving ? ' moving' : '')} ref={panel} style={{ '--cw': `${width}px` } as CSSProperties} aria-label={L('ຄຳເຫັນ¦tab')}>
      {/* closed: a tab at the side; open: the button is in the panel's header */}
      {!shown && (
        <button type="button" className="ectab" ref={opener} aria-expanded={false} aria-keyshortcuts="Control+Alt+M" title={`${L('ຄຳເຫັນ¦tab')} · ${KEYS}`} onClick={() => toggle(true)}>
          <span aria-hidden="true">‹</span>
          <em>{L('ຄຳເຫັນ¦tab')}</em>
          {total > 0 && <i>{total > 99 ? '99+' : total}</i>}
        </button>
      )}
      {shown && (
        <div className="ecin" inert={!open}>
          <div className="ecrz" role="separator" aria-orientation="vertical" aria-label={L('ປັບຄວາມກວ້າງ')} aria-valuemin={MIN} aria-valuemax={MAX} aria-valuenow={width} tabIndex={0} onPointerDown={drag} onKeyDown={nudge} />
          <header>
            <div>
              <button type="button" className="ecx" ref={opener} aria-expanded aria-keyshortcuts="Control+Alt+M" aria-label={L('ປິດຄຳເຫັນ')} title={`${L('ປິດຄຳເຫັນ')} · ${KEYS}`} onClick={() => toggle(false)}>
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 5l7 7-7 7" />
                </svg>
              </button>
              <b>{L('ຄຳເຫັນ¦tab')}</b> <span className="pill gray">{total}</span>
              <label title={L('ສະແດງສີໃນເອກະສານ')}>
                <input type="checkbox" checked={marks} onChange={(e) => setMarks(e.target.checked)} /> {L('ສະແດງ¦hl')}
              </label>
            </div>
            {shares.length > 0 && (
              <div className="ectabs" role="tablist">
                {([['all', L('ທັງໝົດ'), total], ['appr', L('ຜູ້ອະນຸມັດ'), list.sent.length], ['share', L('ຜູ້ແບ່ງປັນ'), shares.length]] as const).map(([k, l, n]) => (
                  <button type="button" key={k} role="tab" aria-selected={now === k} onClick={() => setTab(k)}>
                    {l} <span>{n}</span>
                  </button>
                ))}
              </div>
            )}
          </header>
          <div className="eclist">
            {section(L('ເວີຊັນນີ້') + (current ? ' · ' + current : ''), pick(list.talk))}
            {section(L('ຄຳເຫັນທີ່ສົ່ງກັບ') + (current ? ' · ' + current : ''), pick(list.sent), L('ຜູ້ອະນຸມັດເລືອກ {0} ຂໍ້', list.ret?.comment_ids?.length ?? 0))}
            {!total && <p className="muted">{L('ຍັງບໍ່ມີຄຳເຫັນ')}</p>}
          </div>
          {doc.can.comment && (
            <footer>
              <CommentBox onSend={(t) => send(t)} />
            </footer>
          )}
        </div>
      )}
    </aside>
  );
}
