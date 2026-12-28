import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { L } from '../i18n';
import { anchorsOf, applyMarks } from '../noteAnchors';
import type { DocEvent, NoteAnchor } from '../types';
import { fmt } from './DocTable';

type Box = { left: number; right: number; top: number; bottom: number };
type Popup = { at: Box } & ({ kind: 'offer' | 'write'; quote: string; anchors: NoteAnchor[] } | { kind: 'read'; note: DocEvent });

/**
 * Comments on the text of the page inside it (prototype hlOnSel, hlOpen, hlShow): select text → 💬 → write.
 * Commented text is marked; a click on a mark shows its comment.
 */
export function DocNotes({ notes, picked, canAdd, onAdd, onFound, onRead, action, children }: { notes: DocEvent[]; /** comments whose marks stand out */ picked?: number[]; canAdd: boolean; onAdd: (text: string, quote: string, anchors: NoteAnchor[]) => Promise<boolean>; /** ids of the comments whose text is on this page */ onFound?: (ids: number[]) => void; onRead?: (id: number) => void; /** a button under a comment that is being read */ action?: (note: DocEvent) => ReactNode; children: ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [pop, setPop] = useState<Popup | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const found = useRef('');
  const writing = pop?.kind === 'write';

  // after every render: a new version or another font may have put fresh, unmarked text on the page
  useLayoutEffect(() => {
    if (!page.current || pop) return; // leave the text alone while somebody has it selected
    const ids = applyMarks(page.current, notes.filter((n) => n.anchors?.length).map((n) => ({ id: n.id, anchors: n.anchors!, picked: picked?.includes(n.id) })));
    if (ids.join() === found.current) return;
    found.current = ids.join();
    onFound?.(ids);
  });

  useEffect(() => {
    if (!canAdd) return;
    let timer = 0;
    const look = (e: Event) => {
      if (writing || box.current?.contains(e.target as Node)) return;
      clearTimeout(timer);
      // the browser finishes the selection after this event
      timer = window.setTimeout(() => {
        const sel = getSelection();
        if (!sel?.rangeCount || sel.isCollapsed || !page.current) return;
        const r = sel.getRangeAt(0);
        if (!page.current.contains(r.commonAncestorContainer)) return;
        const anchors = anchorsOf(page.current, r);
        if (!anchors.length) return;
        const quote = sel.toString().replace(/\s+/g, ' ').trim().slice(0, 300);
        setPop({ kind: 'offer', quote, anchors, at: r.getBoundingClientRect() });
      }, e.type === 'touchend' ? 350 : 10);
    };
    const key = (e: KeyboardEvent) => e.shiftKey && e.key.startsWith('Arrow') && look(e);
    document.addEventListener('mouseup', look);
    document.addEventListener('touchend', look);
    document.addEventListener('keyup', key);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mouseup', look);
      document.removeEventListener('touchend', look);
      document.removeEventListener('keyup', key);
    };
  }, [canAdd, writing]);

  // a click elsewhere puts the popup away, but never a comment that is being written
  useEffect(() => {
    if (!pop || writing) return;
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setPop(null);
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [pop, writing]);

  // under the text, or above it when the screen ends there; it scrolls with the page
  useLayoutEffect(() => {
    if (!pop || !box.current || !wrap.current) return;
    const o = wrap.current.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = box.current;
    const x = (pop.at.left + pop.at.right) / 2 - w / 2 - o.left;
    const below = pop.at.bottom + 8 + h < innerHeight - 80 || pop.at.top - h - 8 < 0;
    box.current.style.left = `${Math.max(4, Math.min(o.width - w - 4, x))}px`;
    box.current.style.top = `${(below ? pop.at.bottom + 8 : pop.at.top - h - 8) - o.top}px`;
    // the place on the screen is only right at this moment, so this runs when the popup changes, not on each key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pop]);

  const close = () => {
    setPop(null);
    setText('');
  };
  async function send() {
    if (pop?.kind !== 'write' || !text.trim()) return;
    setBusy(true);
    const ok = await onAdd(text.trim(), pop.quote, pop.anchors);
    setBusy(false);
    if (!ok) return; // keep what was written
    getSelection()?.removeAllRanges();
    close();
  }
  function click(e: React.MouseEvent) {
    const m = (e.target as Element).closest?.('mark.hl') as HTMLElement | null;
    if (!m || writing || !getSelection()?.isCollapsed) return;
    const note = notes.find((n) => n.id === Number(m.dataset.n));
    if (!note) return;
    setPop({ kind: 'read', note, at: m.getBoundingClientRect() });
    onRead?.(note.id);
  }

  return (
    <div className="hlwrap" ref={wrap}>
      <div ref={page} className={canAdd ? 'hlon' : undefined} onClick={click}>
        {children}
      </div>
      {pop && (
        <div ref={box} className={'hlp ' + pop.kind} role={pop.kind === 'offer' ? undefined : 'dialog'} aria-label={pop.kind === 'offer' ? undefined : L('ຄຳເຫັນ')} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), close())}>
          {pop.kind === 'offer' && (
            // mousedown would drop the selection
            <button type="button" className="btn sm" onMouseDown={(e) => e.preventDefault()} onClick={() => setPop({ ...pop, kind: 'write' })}>
              {L('💬 ເພີ່ມຄຳເຫັນ')}
            </button>
          )}
          {pop.kind === 'write' && (
            <>
              <div className="hlq">“{pop.quote}”</div>
              <textarea
                className="inp"
                autoFocus
                rows={3}
                maxLength={2000}
                placeholder={L('ຂຽນຄຳເຫັນ ເຊັ່ນ: ກະລຸນາແກ້ໄຂຈຸດນີ້…')}
                aria-label={L('ຄຳເຫັນ')}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && void send()}
              />
              <div className="hlb">
                <button type="button" className="btn sm sec" onClick={close}>
                  {L('ຍົກເລີກ')}
                </button>
                <button type="button" className="btn sm" disabled={busy || !text.trim()} onClick={() => void send()}>
                  {L('ສົ່ງຄຳເຫັນ')}
                </button>
              </div>
            </>
          )}
          {pop.kind === 'read' && (
            <>
              <div className="hlh">
                <b>{pop.note.user_name}</b>
                <small>{fmt(pop.note.created_at)}</small>
                <button type="button" onClick={close} aria-label={L('ປິດ')}>
                  ✕
                </button>
              </div>
              <div className="hlq">“{pop.note.quote}”</div>
              <p>{pop.note.text}</p>
              {action && (
                <div className="hlb" onClick={close}>
                  {action(pop.note)}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
