import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { L } from '../i18n';
import type { DocEvent, NoteAnchor } from '../types';
import { Modal } from './AdminUi';
import { DocNotes } from './DocNotes';
import { fmt } from './DocTable';

/** The quoted words and the text of the comments that go back with a document */
export function NoteList({ notes, by }: { notes: DocEvent[]; /** whose card it is in: comments of others get their name */ by?: number }) {
  if (!notes.length) return null;
  return (
    <ol className="rmcl">
      {notes.map((n) => (
        <li key={n.id} data-note={n.id}>
          {by !== undefined && n.user_id !== by && <b>{n.user_name}</b>}
          {n.quote && <span className="hlq">“{n.quote}”</span>}
          <span>{n.text}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * ສົ່ງກັບແກ້ໄຂ (prototype #apdlg, dlgDraw): the document on the left, on the right the comments that are already there
 * and the list that will be sent back. Text can be selected here too; what is written goes straight into the list.
 */
export function ReturnDialog({ title, sub, help, sheet, notes, busy, toast, onAdd, onSend, onClose }: {
  title: string;
  sub: string;
  help: string;
  /** the page, without its marks */
  sheet: ReactNode;
  /** comments on the current version */
  notes: DocEvent[];
  busy: boolean;
  toast: (m: string, bad?: boolean) => void;
  /** saves a comment; gives back its id, or null when that failed */
  onAdd: (text: string, on?: { quote: string; anchors: NoteAnchor[] }) => Promise<number | null>;
  onSend: (ids: number[]) => void;
  onClose: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const listEnd = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [text, setText] = useState('');
  const [adding, setAdding] = useState(false);
  const [sure, setSure] = useState(false);
  const [found, setFound] = useState<number[]>([]);
  /** height of the upper list once the line was dragged */
  const [split, setSplit] = useState<number | null>(null);
  const chosen = picked.map((id) => notes.find((n) => n.id === id)).filter((n) => !!n);
  const rest = notes.filter((n) => !picked.includes(n.id));

  const closing = useRef(onClose);
  closing.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    root.current?.focus();
    // Esc closes the question on top of this window first
    const key = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.rpmo') && closing.current();
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      before?.focus();
    };
  }, []);

  const pick = (ids: number[]) => {
    setPicked((p) => [...p, ...ids.filter((id) => !p.includes(id))]);
    requestAnimationFrame(() => listEnd.current?.scrollIntoView({ block: 'nearest' }));
  };
  const drop = (id: number) => setPicked((p) => p.filter((x) => x !== id));
  async function add(t: string, on?: { quote: string; anchors: NoteAnchor[] }) {
    const id = await onAdd(t, on);
    if (id) pick([id]);
    return !!id;
  }
  async function addTyped() {
    if (!text.trim()) return;
    setAdding(true);
    if (await add(text.trim())) setText('');
    setAdding(false);
  }
  function send() {
    if (text.trim()) {
      toast(L('ມີຄຳເຫັນທີ່ຂຽນແລ້ວ ແຕ່ຍັງບໍ່ໄດ້ເພີ່ມເຂົ້າລາຍການ'), true);
      input.current?.focus();
      return;
    }
    setSure(true);
  }

  /** a card and its mark light up together (prototype dlgHov) */
  function hover(target: EventTarget | null) {
    const at = (target as Element | null)?.closest?.('[data-n]') as HTMLElement | null;
    root.current?.querySelectorAll('.hov').forEach((x) => x.classList.remove('hov'));
    if (at) root.current?.querySelectorAll(`[data-n="${at.dataset.n}"]`).forEach((x) => x.classList.add('hov'));
  }
  const show = (id: number) => root.current?.querySelector(`mark.hl[data-n="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  const resize = (h: number) => {
    const all = top.current?.parentElement?.clientHeight ?? 600;
    setSplit(Math.max(70, Math.min(all - 290, h)));
  };
  function drag(e: PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    const line = e.currentTarget;
    const from = e.clientY;
    const h = top.current!.getBoundingClientRect().height;
    line.setPointerCapture(e.pointerId);
    const move = (x: globalThis.PointerEvent) => resize(h + x.clientY - from);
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
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    resize(top.current!.getBoundingClientRect().height + (e.key === 'ArrowUp' ? -24 : 24));
  }

  const toggle = (n: DocEvent) =>
    picked.includes(n.id) ? (
      <button type="button" className="btn sm sec" onClick={() => drop(n.id)}>
        {L('✕ ເອົາອອກ')}
      </button>
    ) : (
      <button type="button" className="btn sm" onClick={() => pick([n.id])}>
        {L('＋ ເພີ່ມເຂົ້າລາຍການ')}
      </button>
    );
  const card = (n: DocEvent) => (
    <div className={'dlc' + (picked.includes(n.id) ? ' on' : '')} key={n.id} data-n={n.id}>
      <div className="dlch">
        <b>{n.user_name}</b>
        <small>{fmt(n.created_at)}</small>
      </div>
      {n.quote &&
        (found.includes(n.id) ? (
          <button type="button" className="hlq" title={L('ໄປຫາຂໍ້ຄວາມໃນເອກະສານ')} onClick={() => show(n.id)}>
            “{n.quote}”
          </button>
        ) : (
          <div className="hlq">“{n.quote}”</div>
        ))}
      <p>{n.text}</p>
      <div className="dla">{toggle(n)}</div>
    </div>
  );

  return (
    <div className="retd" role="dialog" aria-modal="true" aria-label={title} ref={root} tabIndex={-1} onMouseOver={(e) => hover(e.target)} onMouseLeave={() => hover(null)}>
      <div className="retp">
        <div className="reth">
          <div>
            <b>{title}</b>
            <small>{sub}</small>
          </div>
          <button type="button" onClick={onClose}>
            {L('ປິດ ✕')}
          </button>
        </div>
        <div className="retm">
          <div className="retdoc">
            <DocNotes notes={notes} picked={picked} canAdd onAdd={(t, quote, anchors) => add(t, { quote, anchors })} onFound={setFound} action={toggle}>
              {sheet}
            </DocNotes>
          </div>
          <div className="rets">
            <div className="rett" ref={top} style={split === null ? undefined : { flex: `0 0 ${split}px` }}>
              <h3>
                {L('ຄຳເຫັນອື່ນໃນເອກະສານ')} <span className="pill gray">{rest.length}</span>
                {rest.length > 0 && (
                  <button type="button" className="btn sm sec" onClick={() => pick(rest.map((n) => n.id))}>
                    {L('＋ ເພີ່ມທັງໝົດ')}
                  </button>
                )}
              </h3>
              {rest.length ? rest.map(card) : <p className="muted">{L('ບໍ່ມີ')}</p>}
            </div>
            <div className="retl" role="separator" aria-orientation="horizontal" aria-label={L('ລາກເພື່ອປັບຂະໜາດ · ກົດສອງຄັ້ງເພື່ອຣີເຊັດ')} title={L('ລາກເພື່ອປັບຂະໜາດ · ກົດສອງຄັ້ງເພື່ອຣີເຊັດ')} tabIndex={0} onPointerDown={drag} onDoubleClick={() => setSplit(null)} onKeyDown={nudge}>
              <span>
                <svg width="14" height="16" viewBox="0 0 14 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M7 1.5v13M3.5 5 7 1.5 10.5 5M3.5 11 7 14.5 10.5 11" />
                </svg>
              </span>
            </div>
            <div className="retb">
              <div className="retc">
                <h3>
                  {L('ລາຍການທີ່ຈະສົ່ງກັບແກ້ໄຂ')} <span className="pill sent">{chosen.length}</span>
                </h3>
                {chosen.length ? chosen.map(card) : <p className="muted">{L('ເລືອກຂໍ້ຄວາມໃນເອກະສານ, ເພີ່ມຄຳເຫັນທີ່ມີ ຫຼື ຂຽນໃໝ່ຢູ່ລຸ່ມນີ້')}</p>}
                <div ref={listEnd} />
              </div>
              <label className="field">
                <span>{L('ຂຽນຄຳເຫັນໃໝ່')}</span>
                <textarea ref={input} rows={3} maxLength={2000} placeholder={L('ຂຽນສິ່ງທີ່ຕ້ອງການໃຫ້ແກ້ໄຂ…')} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !adding && void addTyped()} />
              </label>
              <button type="button" className="btn sm retadd" disabled={adding || !text.trim()} onClick={() => void addTyped()}>
                {L('＋ ເພີ່ມເຂົ້າລາຍການທີ່ຈະສົ່ງ')}
              </button>
            </div>
          </div>
        </div>
        <div className="retf">
          <span className="muted">{chosen.length ? L('ຈະສົ່ງ {0} ຄຳເຫັນ', chosen.length) : L('ຍັງບໍ່ໄດ້ເລືອກຄຳເຫັນ')}</span>
          <button type="button" className="btn sec" onClick={onClose}>
            {L('ຍົກເລີກ')}
          </button>
          <button type="button" className="btn bad" disabled={busy || !chosen.length} onClick={send}>
            {title} ({chosen.length})
          </button>
        </div>
      </div>
      {sure && (
        <Modal
          title={title}
          onClose={() => setSure(false)}
          footer={
            <>
              <button type="button" className="btn sec" onClick={() => setSure(false)}>
                {L('ຍົກເລີກ')}
              </button>
              <button type="button" className="btn bad" autoFocus disabled={busy} onClick={() => onSend(chosen.map((n) => n.id))}>
                {L('ຢືນຢັນ')}
              </button>
            </>
          }
        >
          <p className="muted" style={{ marginTop: 0 }}>
            {help}
          </p>
          <NoteList notes={chosen} />
        </Modal>
      )}
    </div>
  );
}
