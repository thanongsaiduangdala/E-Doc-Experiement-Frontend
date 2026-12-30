import { useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api';
import { dmy } from '../dates';
import type { DocRow, OutsideRef } from '../types';
import { L } from '../i18n';
import { hasWords, Modal } from './AdminUi';
import { STATUS_PILL } from './DocTable';

type Toast = (m: string, bad?: boolean) => void;

/** The documents this person may open, newest first (at most 200) */
export function useMyDocs(toast: Toast) {
  const [docs, setDocs] = useState<DocRow[] | null>(null);
  useEffect(() => {
    let alive = true;
    api
      .allDocuments({ search: '', status: '', page: 1, limit: 200 })
      .then(({ data }) => alive && setDocs(data.items))
      .catch((e: ApiError) => alive && toast(e.message, true));
    return () => {
      alive = false;
    };
  }, [toast]);
  return docs;
}

const label = (d: DocRow) => `${d.doc_number ?? L('ຮ່າງ')} · ${d.title}`;

export function DocSelect({ docs, value, onPick }: { docs: DocRow[]; value: number | null; onPick: (id: number) => void }) {
  return (
    <label className="field" style={{ flex: '1 1 420px', maxWidth: 640 }}>
      <span>{L('ເອກະສານ')}</span>
      <select value={value ?? ''} onChange={(e) => onPick(Number(e.target.value))}>
        {value !== null && !docs.some((d) => d.id === value) && <option value={value}>#{value}</option>}
        {docs.map((d) => (
          <option key={d.id} value={d.id}>
            {label(d)}
          </option>
        ))}
      </select>
    </label>
  );
}

const outsideLabel = (x: OutsideRef) => [x.name, x.number && `${L('ເລກທີ')} ${x.number}`, x.date && dmy(x.date)].filter(Boolean).join(' · ');
const NO_REF: OutsideRef = { name: '', number: '', date: '' };
const MAX = 30;

/** Tick the documents to refer to, and add ones that are not in E-Doc (prototype refOpen) */
export function ReferenceDialog({
  docs,
  ids,
  outside,
  selfId,
  ok,
  onClose,
  onSave,
}: {
  docs: DocRow[] | null;
  ids: number[];
  outside: OutsideRef[];
  selfId?: number;
  ok: string;
  onClose: () => void;
  onSave: (ids: number[], outside: OutsideRef[]) => void;
}) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(ids);
  const [out, setOut] = useState(outside);
  const [draft, setDraft] = useState<OutsideRef | null>(null);
  // the ones already chosen come first
  const list = (docs ?? [])
    .filter((d) => d.id !== selfId && hasWords(`${d.doc_number ?? ''} ${d.title} ${d.document_type}`, q))
    .sort((a, b) => Number(ids.includes(b.id)) - Number(ids.includes(a.id)));
  /** with what is still in the small form, the same one only once */
  const withDraft = () => {
    const x = draft && { name: draft.name.trim(), number: draft.number.trim(), date: draft.date };
    return x?.name && !out.some((o) => outsideLabel(o) === outsideLabel(x)) ? [...out, x] : out;
  };
  const add = () => {
    if (!draft?.name.trim()) return;
    setOut(withDraft());
    setDraft(null);
  };
  const enter = (e: React.KeyboardEvent) => e.key === 'Enter' && (e.preventDefault(), add());
  return (
    <Modal
      title={L('ເລືອກເອກະສານອ້າງອີງ')}
      icon="🔗"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn sec" onClick={onClose}>
            {L('ຍົກເລີກ')}
          </button>
          <button type="button" className="btn" disabled={sel.length > MAX || out.length > MAX} onClick={() => onSave(sel, withDraft())}>
            {ok} {sel.length + out.length > 0 && `(${sel.length + out.length})`}
          </button>
        </>
      }
    >
      <input className="inp" type="search" autoFocus placeholder={L('🔍 ຄົ້ນຫາ ເລກທີ / ຫົວເລື່ອງ…')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="picklist">
        {!docs && <p className="muted">{L('ກຳລັງໂຫຼດ…')}</p>}
        {docs && !list.length && <p className="muted">{L('ບໍ່ພົບເອກະສານ')}</p>}
        {list.map((d) => (
          <label className="rpck" key={d.id}>
            <input type="checkbox" checked={sel.includes(d.id)} onChange={() => setSel((s) => (s.includes(d.id) ? s.filter((x) => x !== d.id) : [...s, d.id]))} />
            <span>
              <b>{d.title}</b>
              <small>
                <span className="mono">{d.doc_number ?? L('ຮ່າງ')}</span> · {d.document_type} <span className={'pill ' + (STATUS_PILL[d.status] ?? 'gray')}>{d.status_label}</span>
              </small>
            </span>
          </label>
        ))}
      </div>
      <div className="xrvh">
        <b style={{ fontSize: 13 }}>{L('ເອກະສານທີ່ບໍ່ຢູ່ໃນລະບົບ')}</b>
        <span className="sp" />
        {!draft && (
          <button type="button" className="btn sm sec" onClick={() => setDraft(NO_REF)}>
            {L('＋ ເພີ່ມ')}
          </button>
        )}
      </div>
      {out.length > 0 && (
        <div className="flchips">
          {out.map((x, i) => (
            <button type="button" className="xrpill" key={i} onClick={() => setOut(out.filter((_, k) => k !== i))} title={L('ເອົາອອກ')}>
              <b>{outsideLabel(x)}</b> ✕
            </button>
          ))}
        </div>
      )}
      {draft && (
        <div className="row refout">
          <label className="field" style={{ flex: '2 1 200px' }}>
            <span>{L('ຊື່ເອກະສານ / ລະບຽບ *')}</span>
            <input autoFocus maxLength={255} value={draft.name} placeholder={L('ເຊັ່ນ: ລະບຽບຄຸ້ມຄອງພະນັກງານ')} onChange={(e) => setDraft({ ...draft, name: e.target.value })} onKeyDown={enter} />
          </label>
          <label className="field" style={{ flex: '1 1 110px' }}>
            <span>{L('ເລກທີ')}</span>
            <input maxLength={100} value={draft.number} placeholder="38/ທສກ" onChange={(e) => setDraft({ ...draft, number: e.target.value })} onKeyDown={enter} />
          </label>
          <label className="field" style={{ flex: '1 1 140px' }}>
            <span>{L('ລົງວັນທີ')}</span>
            <input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          </label>
          <button type="button" className="btn sm sec" onClick={() => setDraft(null)}>
            {L('ຍົກເລີກ')}
          </button>
          <button type="button" className="btn sm" disabled={!draft.name.trim()} onClick={add}>
            {L('ເພີ່ມ')}
          </button>
        </div>
      )}
    </Modal>
  );
}

/** ເອກະສານອ້າງອີງ in step 1: the chosen ones as pills */
export function ReferenceEditor({
  docs,
  ids,
  outside,
  onOpen,
  onChange,
}: {
  docs: DocRow[] | null;
  ids: number[];
  outside: OutsideRef[];
  onOpen: () => void;
  onChange: (ids: number[], outside: OutsideRef[]) => void;
}) {
  const byId = useMemo(() => new Map((docs ?? []).map((d) => [d.id, d])), [docs]);
  return (
    <div className="refbox">
      <div className="xrvh">
        <b style={{ fontSize: 13 }}>{L('🔗 ເອກະສານອ້າງອີງ')}</b>
        <span className="sp" />
        <button type="button" className="btn sm sec" onClick={onOpen}>
          {L('＋ ເລືອກເອກະສານ')}
        </button>
      </div>
      {ids.length + outside.length ? (
        <div className="flchips">
          {ids.map((id) => (
            <button type="button" className="xrpill" key={id} onClick={() => onChange(ids.filter((x) => x !== id), outside)} title={L('ເອົາອອກ')}>
              <b>{byId.has(id) ? label(byId.get(id)!) : `#${id}`}</b> ✕
            </button>
          ))}
          {outside.map((x, i) => (
            <button type="button" className="xrpill" key={'o' + i} onClick={() => onChange(ids, outside.filter((_, k) => k !== i))} title={L('ເອົາອອກ')}>
              <b>{outsideLabel(x)}</b> ✕
            </button>
          ))}
        </div>
      ) : (
        <p className="muted" style={{ margin: '4px 0 0', fontSize: 12.5 }}>
          {L('ບໍ່ໄດ້ອ້າງອີງເອກະສານອື່ນ')}
        </p>
      )}
    </div>
  );
}
