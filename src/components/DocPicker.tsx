import { useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api';
import type { DocRow } from '../types';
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

/** ເອກະສານອ້າງອີງ in step 1: the chosen ones as pills, and a dialog to tick more */
export function ReferenceEditor({ ids, selfId, onChange, toast }: { ids: number[]; selfId?: number; onChange: (ids: number[]) => void; toast: Toast }) {
  const docs = useMyDocs(toast);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<number[]>([]);
  const byId = useMemo(() => new Map((docs ?? []).map((d) => [d.id, d])), [docs]);
  const list = (docs ?? []).filter((d) => d.id !== selfId && hasWords(`${d.doc_number ?? ''} ${d.title} ${d.document_type}`, q));
  return (
    <div className="refbox">
      <div className="xrvh">
        <b style={{ fontSize: 13 }}>{L('🔗 ເອກະສານອ້າງອີງ')}</b>
        <span className="sp" />
        <button type="button" className="btn sm sec" onClick={() => (setSel(ids), setQ(''), setOpen(true))}>
          {L('＋ ເລືອກເອກະສານ')}
        </button>
      </div>
      {ids.length ? (
        <div className="flchips">
          {ids.map((id) => (
            <button type="button" className="xrpill" key={id} onClick={() => onChange(ids.filter((x) => x !== id))} title={L('ເອົາອອກ')}>
              <b>{byId.has(id) ? label(byId.get(id)!) : `#${id}`}</b> ✕
            </button>
          ))}
        </div>
      ) : (
        <p className="muted" style={{ margin: '4px 0 0', fontSize: 12.5 }}>
          {L('ບໍ່ໄດ້ອ້າງອີງເອກະສານອື່ນ')}
        </p>
      )}
      {open && (
        <Modal
          title={L('ເລືອກເອກະສານອ້າງອີງ')}
          icon="🔗"
          onClose={() => setOpen(false)}
          footer={
            <>
              <button type="button" className="btn sec" onClick={() => setOpen(false)}>
                {L('ຍົກເລີກ')}
              </button>
              <button type="button" className="btn" disabled={sel.length > 30} onClick={() => (onChange(sel), setOpen(false))}>
                {L('✓ ຕົກລົງ')} {sel.length > 0 && `(${sel.length})`}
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
        </Modal>
      )}
    </div>
  );
}
