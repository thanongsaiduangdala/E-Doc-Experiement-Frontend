import { useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { A4Page, ScaledA4, type PageValues } from '../components/A4Page';
import { DocToolbar } from '../components/DocToolbar';
import { STATUS_PILL } from '../components/DocTable';
import type { CreateOptions, DocumentView } from '../types';

const fmtDate = (s: string | null) => (s ? new Date(s).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

const STATUSES = [
  ['draft', 'ສະບັບຮ່າງ'],
  ['in_approval', 'ລໍຖ້າອະນຸມັດ'],
  ['approved', 'ອະນຸມັດແລ້ວ'],
  ['returned', 'ສົ່ງກັບໃຫ້ແກ້ໄຂ'],
  ['rejected', 'ປະຕິເສດ'],
  ['cancelled', 'ຍົກເລີກ'],
].map(([value, label]) => ({ value, label }));

/** card date, as in the prototype: 11/12 13:45 */
const shortDate = (s: string) => fmtDate(s).replace(/\/\d{4},?/, '');

const ICON = { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

/** prototype DG_SORT */
const SORTS: { value: string; label: string; by: (a: DocumentView, b: DocumentView) => number }[] = [
  { value: 'recent', label: 'ອັບເດດຫຼ້າສຸດ', by: (a, b) => b.updated_at.localeCompare(a.updated_at) },
  { value: 'oldest', label: 'ເກົ່າສຸດກ່ອນ', by: (a, b) => a.updated_at.localeCompare(b.updated_at) },
  { value: 'title', label: 'ຫົວເລື່ອງ ກ-ຮ', by: (a, b) => a.title.localeCompare(b.title, 'lo') },
  { value: 'amount', label: 'ງົບ ສູງ → ຕ່ຳ', by: (a, b) => (b.amount ?? 0) - (a.amount ?? 0) },
  { value: 'status', label: 'ສະຖານະ', by: (a, b) => a.status.localeCompare(b.status) },
];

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
  account,
  opts,
  reloadKey,
  onNew,
  onEdit,
  onOpen,
  toast,
}: {
  /** bell and account, shown at the end of the toolbar */
  account: ReactNode;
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

  const [type, setType] = useState('');
  const [sort, setSort] = useState('recent');
  const [view, setView] = useState<'grid' | 'list'>(() => (localStorage.getItem('edoc.docs.view') === 'list' ? 'list' : 'grid'));
  useEffect(() => localStorage.setItem('edoc.docs.view', view), [view]);

  // status and search are asked of the API; type and order are applied to what came back
  const types = [...new Set([...(items ?? []).map((d) => d.document_type?.name_lo ?? ''), type])].filter(Boolean);
  const shown = (items ?? []).filter((d) => !type || d.document_type?.name_lo === type).sort(SORTS.find((x) => x.value === sort)!.by);
  const filtering = !!(q || status || type);
  const openDoc = (d: DocumentView) => (d.status === 'draft' || d.status === 'cancelled' ? show(full.get(d.id) ?? d) : onOpen(d.id));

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

      <DocToolbar
        end={account}
        q={q}
        onQ={setQ}
        onClear={() => {
          setQ('');
          setStatus('');
          setType('');
        }}
        onReload={() => setTick((t) => t + 1)}
        filtering={filtering}
        filterLabel={[STATUSES.find((x) => x.value === status)?.label, type].filter(Boolean).join(' · ') || 'ທັງໝົດ'}
        filters={[
          { title: 'ສະຖານະ', value: status, onPick: setStatus, options: [{ value: '', label: 'ທັງໝົດ' }, ...STATUSES] },
          { title: 'ປະເພດ', value: type, onPick: setType, options: [{ value: '', label: 'ທັງໝົດ' }, ...types.map((t) => ({ value: t, label: t }))] },
        ]}
        view={view}
        onView={setView}
        sort={{ title: 'ຈັດລຽງ', value: sort, onPick: setSort, options: SORTS }}
      />

      {items === null ? (
        <div className="dempty">ກຳລັງໂຫຼດ…</div>
      ) : shown.length === 0 ? (
        <div className="dempty">{filtering ? 'ບໍ່ພົບເອກະສານຕາມຕົວກັ່ນຕອງ' : 'ຍັງບໍ່ມີເອກະສານ · ກົດ “ສ້າງເອກະສານໃໝ່” ເພື່ອເລີ່ມ'}</div>
      ) : view === 'list' ? (
        <div className="rgtcard">
          <table className="rgtbl">
            <thead>
              <tr>
                <th>ຫົວເລື່ອງ</th>
                <th>ປະເພດ</th>
                <th>ເລກທີ</th>
                <th>ອັບເດດ</th>
                <th>ສະຖານະ</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((d) => (
                <tr key={d.id} className="go" tabIndex={0} onClick={() => openDoc(d)} onKeyDown={(e) => e.key === 'Enter' && openDoc(d)}>
                  <td>
                    <b>
                      {d.is_urgent && '⚡ '}
                      {d.title}
                    </b>
                  </td>
                  <td>{d.document_type?.name_lo}</td>
                  <td className="mono">{d.doc_number ?? 'ຍັງບໍ່ອອກເລກ'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(d.updated_at)}</td>
                  <td>
                    <span className={'pill ' + (STATUS_PILL[d.status] ?? 'gray')}>{d.status_label}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="dgrid">
          {shown.map((d) => {
            const f = full.get(d.id);
            const approved = d.status === 'approved';
            return (
              <div
                className={'dcard' + (approved ? ' dapr' : '')}
                key={d.id}
                role="button"
                tabIndex={0}
                aria-label={d.title}
                onClick={() => openDoc(d)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
                  e.preventDefault();
                  openDoc(d);
                }}
              >
                <div className="dthumb">
                  {f && <ScaledA4 v={pageOf(f, opts)} />}
                  {approved && (
                    <span className="daprb">
                      {d.status_label}
                      <svg {...ICON}>
                        <circle cx="12" cy="12" r="9" />
                        <path d="m8 12 3 3 5-6" />
                      </svg>
                    </span>
                  )}
                </div>
                {EDITABLE.includes(d.status) ? (
                  <button
                    type="button"
                    className={'btn sm dedit' + (d.status === 'returned' ? ' dfix' : '')}
                    title={d.status_label}
                    disabled={busy}
                    onClick={(e) => {
                      e.stopPropagation();
                      edit(d);
                    }}
                  >
                    {d.status === 'returned' ? 'ແກ້ໄຂ' : 'ແກ້ໄຂຮ່າງ'}
                    <svg {...ICON}>
                      <path d="M4 20h4L19 9l-4-4L4 16z" />
                      <path d="m13.5 6.5 4 4" />
                    </svg>
                  </button>
                ) : (
                  !approved && (
                    <span className="dpend">
                      {d.status_label}
                      {d.status === 'in_approval' && (
                        <svg {...ICON}>
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 7v5l3 2" />
                        </svg>
                      )}
                    </span>
                  )
                )}
                <div className="dcap">
                  <div className="dttl" title={d.title}>
                    {d.is_urgent && '⚡ '}
                    {d.title}
                  </div>
                  <div className="dno">{d.doc_number ?? '—'}</div>
                  <div className="dmeta">
                    <span className="dic" aria-hidden="true">
                      📄
                    </span>
                    <span>{d.document_type?.name_lo}</span>
                    <span className="ddt" title={fmtDate(d.updated_at)}>
                      {shortDate(d.updated_at)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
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
