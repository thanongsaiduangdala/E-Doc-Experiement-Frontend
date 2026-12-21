import { useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api';
import { A4Page, ScaledA4, type PageValues } from '../components/A4Page';
import { STATUS_PILL } from '../components/DocTable';
import type { CreateOptions, DocumentView } from '../types';

const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

/** Not submitted yet, or sent back to the author (EDITABLE_STATUSES in the API) */
const EDITABLE = ['draft', 'returned'];

export function pageOf(d: DocumentView, opts: CreateOptions | null) {
  return {
    title: d.title,
    bodyHtml: d.current_version?.content ?? '',
    docNo: d.doc_number ?? '',
    date: fmtDate(d.submitted_at ?? d.created_at).slice(0, 10),
    position: d.created_position?.title ?? d.org_unit?.name_lo ?? '',
    userName: d.creator.full_name ?? opts?.author.full_name ?? '',
    watermark: d.status === 'draft' ? 'ຮ່າງ' : undefined,
    layout: (d.form_data?.layout as PageValues['layout']) ?? undefined,
    // in a group step only the person who approved signs
    signers: (d.route ?? []).flatMap((r) => {
      const done = r.seats.filter((x) => x.status === 'approved');
      return (done.length ? done : r.seats).map((x) => ({
        title: x.title,
        name: x.acted_by || x.holders[0]?.display_name || x.holders[0]?.full_name || '',
        signed: x.status === 'approved' ? fmtDate(x.acted_at).slice(0, 10) : undefined,
      }));
    }),
  };
}

/** "ເອກະສານຂອງຂ້ອຍ" gallery with the big "ສ້າງເອກະສານໃໝ່" button (prototype v2new, step 0) */
export function MyDocuments({
  opts,
  reloadKey,
  onNew,
  onEdit,
  onOpen,
  toast,
}: {
  opts: CreateOptions | null;
  reloadKey: number;
  onNew: () => void;
  onEdit: (d: DocumentView) => void;
  /** the approval page of a submitted document */
  onOpen: (id: number) => void;
  toast: (m: string, bad?: boolean) => void;
}) {
  const [items, setItems] = useState<DocumentView[] | null>(null);
  const [full, setFull] = useState<Map<number, DocumentView>>(new Map());
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<DocumentView | null>(null);
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .mine({ status: status || undefined, search: q.trim() || undefined })
      .then(async ({ data }) => {
        if (!alive) return;
        setItems(data.items);
        // the list has no content; fetch each card's page for the thumbnails
        const loaded = await Promise.all(data.items.slice(0, 24).map((d) => api.one(d.id).then((r) => r.data).catch(() => null)));
        if (alive) setFull(new Map(loaded.filter(Boolean).map((d) => [d!.id, d!])));
      })
      .catch((e: ApiError) => alive && toast(e.message, true));
    return () => {
      alive = false;
    };
  }, [status, q, reloadKey, tick, toast]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    (items ?? []).forEach((d) => m.set(d.status, (m.get(d.status) ?? 0) + 1));
    return m;
  }, [items]);

  /** The gallery may hold only a summary (no page text) or an old status, so read the document again first */
  async function show(d: DocumentView) {
    setOpen(d);
    if (d.current_version?.content !== undefined) return;
    try {
      const { data } = await api.one(d.id);
      setOpen((x) => (x?.id === d.id ? data : x));
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }
  async function edit(d: DocumentView) {
    setBusy(true);
    try {
      const { data } = await api.one(d.id);
      if (EDITABLE.includes(data.status)) {
        setOpen(null);
        onEdit(data);
      } else {
        setOpen(data);
        setTick((t) => t + 1);
        toast(`ແກ້ໄຂບໍ່ໄດ້ແລ້ວ · ສະຖານະ: ${data.status_label}`, true);
      }
    } catch (e) {
      toast((e as ApiError).message, true);
    } finally {
      setBusy(false);
    }
  }

  async function cancel(d: DocumentView) {
    if (!window.confirm(`ຍົກເລີກສະບັບຮ່າງ “${d.title}”?`)) return;
    try {
      await api.cancel(d.id);
      toast('ຍົກເລີກສະບັບຮ່າງແລ້ວ');
      setOpen(null);
      setTick((t) => t + 1);
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }

  return (
    <div className="page">
      <button className="btn ndfab" onClick={onNew} disabled={!opts}>
        <span>ສ້າງເອກະສານໃໝ່</span>
        <i className="ndfabi" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </i>
      </button>

      <div className="dghead">
        <h2>ເອກະສານຂອງຂ້ອຍ</h2>
        <span className="pill gray">{items?.length ?? '…'}</span>
        <span className="sp" />
        <select className="inp" style={{ width: 180 }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="ສະຖານະ">
          <option value="">ສະຖານະ: ທັງໝົດ</option>
          <option value="draft">ສະບັບຮ່າງ</option>
          <option value="in_approval">ລໍຖ້າອະນຸມັດ</option>
          <option value="approved">ອະນຸມັດແລ້ວ</option>
          <option value="returned">ສົ່ງກັບໃຫ້ແກ້ໄຂ</option>
          <option value="rejected">ປະຕິເສດ</option>
          <option value="cancelled">ຍົກເລີກ</option>
        </select>
        <input className="inp" type="search" placeholder="🔍 ຄົ້ນຫາ ຫົວເລື່ອງ / ເລກທີ" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {items === null ? (
        <div className="dempty">ກຳລັງໂຫຼດ…</div>
      ) : items.length === 0 ? (
        <div className="dempty">ຍັງບໍ່ມີເອກະສານ · ກົດ “ສ້າງເອກະສານໃໝ່” ເພື່ອເລີ່ມ</div>
      ) : (
        <>
          {!status && (
            <p className="muted" style={{ margin: '-4px 0 12px', fontSize: 12.5 }}>
              {[...counts.entries()].map(([k, n]) => `${items.find((d) => d.status === k)?.status_label} ${n}`).join(' · ')}
            </p>
          )}
          <div className="dgrid">
            {items.map((d) => {
              const f = full.get(d.id);
              return (
                <button type="button" className="dcard" key={d.id} onClick={() => (d.status === 'draft' || d.status === 'cancelled' ? show(f ?? d) : onOpen(d.id))}>
                  <div className="dthumb">
                    {f ? <ScaledA4 v={pageOf(f, opts)} maxHeight={160} /> : <div style={{ height: 160 }} />}
                  </div>
                  <div className="dcap">
                    <div className="dttl" title={d.title}>
                      {d.is_urgent && '⚡ '}
                      {d.title}
                    </div>
                    <div className="dmeta">
                      📄 {d.document_type?.name_lo} · {d.doc_number ?? 'ຍັງບໍ່ອອກເລກ'} · {fmtDate(d.updated_at)}
                    </div>
                    <span className={'pill ' + (STATUS_PILL[d.status] ?? 'gray')}>{d.status_label}</span>{' '}
                    <span className="pill gray">{d.current_version?.version_label}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {open && (
        <div className="drw" onClick={(e) => e.target === e.currentTarget && setOpen(null)}>
          <div className="drwp" role="dialog" aria-modal="true" aria-label={open.title}>
            <div className="drwh">
              <h3>{open.title}</h3>
              {open.status === 'draft' && (
                <button className="btn sec sm" style={{ color: '#fff', borderColor: '#fff' }} onClick={() => cancel(open)}>
                  ຍົກເລີກສະບັບຮ່າງ
                </button>
              )}
              {EDITABLE.includes(open.status) && (
                <button className="btn sm" style={{ background: '#fff', color: 'var(--accent)' }} disabled={busy} onClick={() => edit(open)}>
                  ✎ ແກ້ໄຂ
                </button>
              )}
              <button className="ndx" onClick={() => setOpen(null)} aria-label="ປິດ">
                ✕
              </button>
            </div>
            <div className="drwb">
              <div className="pv">
                <div style={{ width: 794, transform: 'scale(.72)', transformOrigin: 'top left', height: 1123 * 0.72 }}>
                  <A4Page v={pageOf(open, opts)} />
                </div>
              </div>
              <div className="side">
                <span className={'pill ' + (STATUS_PILL[open.status] ?? 'gray')}>{open.status_label}</span>{' '}
                <span className="pill gray">{open.secrecy_label}</span>
                <h4>ເລກທີ</h4>
                <div className="mono">{open.doc_number ?? '— (ອອກເມື່ອສົ່ງອະນຸມັດ)'}</div>
                <h4>ລາຍລະອຽດ</h4>
                <div>
                  {open.document_type?.name_lo} · {open.org_unit?.name_lo}
                  <br />
                  {open.amount !== null && (
                    <>
                      {open.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })} {open.currency}
                      <br />
                    </>
                  )}
                  📁 {open.folder?.name_lo ?? 'ທົ່ວໄປ'}
                </div>
                <h4>ສາຍອະນຸມັດ</h4>
                {(open.route ?? []).map((s) => (
                  <div key={s.step_order} style={{ marginBottom: 6 }}>
                    <b>{s.step_order}.</b>{' '}
                    {s.seats.map((x) => (
                      <span key={x.step_id} style={{ display: 'block', marginLeft: 16 }}>
                        {x.holders[0]?.full_name ?? x.code} · {x.title}{' '}
                        <span className={'pill ' + (x.status === 'current' ? 'sent' : 'gray')}>{x.status === 'current' ? 'ລໍຖ້າເຊັນ' : x.status === 'waiting' ? 'ລໍຖ້າ' : x.status}</span>
                      </span>
                    ))}
                  </div>
                ))}
                {!open.route?.length && <div className="muted">—</div>}
                <h4>ປະຫວັດເວີຊັນ</h4>
                <ul className="vlist">
                  {(open.versions ?? []).map((v) => (
                    <li key={v.id}>
                      <b>{v.version_label}</b> <span className="muted">{fmtDate(v.created_at)}</span>
                      {v.change_note && <div className="muted">{v.change_note}</div>}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
