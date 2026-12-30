import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import type { ApprovalView, DocRow, LinkNode, OutsideRef } from '../types';
import { dmy } from '../dates';
import { L, nm } from '../i18n';
import { pageOf } from '../pages/MyDocuments';
import { ScaledA4, type PageValues } from './A4Page';
import { Modal } from './AdminUi';
import { fmt, STATUS_PILL } from './DocTable';
import { ViewerWatermark } from './Watermark';

type Toast = (m: string, bad?: boolean) => void;

/** Documents linked to each other; pick one to read it */
export function LinkTree({ nodes, sel, onSel }: { nodes: LinkNode[]; sel: number | null; onSel: (id: number) => void }) {
  return (
    <ul className="lktree">
      {nodes.map((n) => (
        <li key={n.id}>
          {n.title === null ? (
            <span className="lknode off">{L('🔒 ເອກະສານທີ່ທ່ານບໍ່ມີສິດເບິ່ງ')}</span>
          ) : (
            <button type="button" className={'lknode' + (sel === n.id ? ' on' : '')} onClick={() => onSel(n.id)}>
              <b>{n.title}</b>
              <small>
                <span className="mono">{n.doc_number ?? L('ຮ່າງ')}</span> · {n.document_type}
                {n.date && ` · ${fmt(n.date, false)}`}
              </small>
            </button>
          )}
          {n.children.length > 0 && <LinkTree nodes={n.children} sel={sel} onSel={onSel} />}
        </li>
      ))}
    </ul>
  );
}

/**
 * Heading and A4 page of the document picked in the tree; id null = `own`, the document being edited.
 * What was shown stays until the next one is loaded, so the panel does not blink.
 */
export function LinkPreview({ id, own, viewer, onOpen, toast }: { id: number | null; own?: ReactNode; viewer: string; onOpen: (id: number) => void; toast: Toast }) {
  /** null: could not be opened */
  const [loaded, setLoaded] = useState<Map<number, ApprovalView | null>>(new Map());
  useEffect(() => {
    if (id === null) return;
    let alive = true;
    const keep = (d: ApprovalView | null) => alive && setLoaded((m) => new Map(m).set(id, d));
    api
      .approval(id)
      .then(({ data }) => keep(data))
      .catch((e: ApiError) => alive && (keep(null), toast(e.message, true)));
    return () => {
      alive = false;
    };
  }, [id, toast]);
  const last = useRef(id);
  const ready = id === null || loaded.has(id);
  if (ready) last.current = id;
  const at = last.current;
  const doc = at === null ? null : loaded.get(at);
  return (
    <div className={'lkpv' + (ready ? '' : ' wait')} aria-busy={!ready}>
      {/* loads the watermark settings ahead, so it is there together with the first page */}
      <div hidden>
        <ViewerWatermark viewer={viewer} />
      </div>
      {at === null ? own : doc ? <DocSheet doc={doc} viewer={viewer} onOpen={onOpen} /> : <div className="dempty">{doc === null ? L('ເປີດເອກະສານບໍ່ໄດ້') : L('ກຳລັງໂຫຼດ…')}</div>}
    </div>
  );
}

function DocSheet({ doc, viewer, onOpen }: { doc: ApprovalView; viewer: string; onOpen: (id: number) => void }) {
  return (
    <>
      <div className="lkhead">
        <div>
          <h3>{doc.title}</h3>
          <small className="muted">
            <span className="mono">{doc.doc_number ?? L('ຮ່າງ')}</span> · {nm(doc.document_type)} · {fmt(doc.submitted_at ?? doc.created_at, false)} · {L('ຜູ້ສ້າງ:')} {doc.creator.full_name}{' '}
            <span className={'pill ' + (STATUS_PILL[doc.status] ?? 'gray')}>{doc.status_label}</span>
          </small>
        </div>
        <button type="button" className="btn sm" onClick={() => onOpen(doc.id)}>
          {L('ເປີດເອກະສານ →')}
        </button>
      </div>
      {doc.locked ? (
        <div className="dempty">{L('🔑 ເອກະສານນີ້ມີລະຫັດເປີດ')}</div>
      ) : (
        <div className="wmwrap">
          <ScaledA4 v={pageOf(doc, null)} />
          <ViewerWatermark viewer={viewer} />
        </div>
      )}
    </>
  );
}

/** a document is not shown again under itself */
const without = (nodes: LinkNode[], id?: number): LinkNode[] => nodes.filter((n) => n.id !== id).map((n) => ({ ...n, children: without(n.children, id) }));

/**
 * 🔀 ເບິ່ງການເຊື່ອມໂຍງ in the editor (prototype lkMDraw): the links as they are on the page now, saved or not.
 * Another document opens in a new tab, so the text being written stays.
 */
export function LinksDialog({
  selfId,
  page,
  ids,
  outside,
  docs,
  viewer,
  onClose,
  toast,
}: {
  /** missing while the document was never saved */
  selfId?: number;
  page: PageValues;
  ids: number[];
  outside: OutsideRef[];
  docs: DocRow[] | null;
  viewer: string;
  onClose: () => void;
  toast: Toast;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const [further, setFurther] = useState<Map<number, LinkNode[]>>(new Map());
  const [into, setInto] = useState<LinkNode[] | null>(selfId ? null : []);
  const key = ids.join();
  useEffect(() => {
    let alive = true;
    ids.forEach((id) =>
      api
        .links(id)
        .then(({ data }) => alive && setFurther((m) => new Map(m).set(id, without(data.out, selfId))))
        .catch(() => {}), // no longer allowed to open it: shown as locked below
    );
    return () => {
      alive = false;
    };
  }, [key, selfId]);
  useEffect(() => {
    if (!selfId) return;
    let alive = true;
    api
      .links(selfId)
      .then(({ data }) => alive && setInto(data.in))
      .catch((e: ApiError) => alive && (setInto([]), toast(e.message, true)));
    return () => {
      alive = false;
    };
  }, [selfId, toast]);
  const out = useMemo(
    () =>
      ids.map((id): LinkNode => {
        const d = docs?.find((x) => x.id === id);
        return {
          id,
          title: d?.title ?? null,
          doc_number: d?.doc_number ?? null,
          document_type: d?.document_type ?? null,
          status: d?.status ?? null,
          status_label: d?.status_label ?? null,
          date: d?.submitted_at ?? null,
          children: d ? (further.get(id) ?? []) : [],
        };
      }),
    [key, docs, further],
  );
  return (
    <Modal
      title={L('ການເຊື່ອມໂຍງເອກະສານ')}
      icon="🔀"
      cls="lkm"
      onClose={onClose}
      footer={
        <button type="button" className="btn sec" onClick={onClose}>
          {L('ປິດ')}
        </button>
      }
    >
      <div className="lkgrid">
        <div>
          <section className="dbcard">
            <h3>{L('📤 ເອກະສານນີ້ອ້າງອີງເຖິງ')}</h3>
            <button type="button" className={'lknode' + (sel === null ? ' on' : '')} onClick={() => setSel(null)}>
              <b>{page.title}</b>
              <small>
                <span className="mono">{page.docNo || L('ຮ່າງ')}</span> · {L('ກຳລັງແກ້ໄຂ')}
              </small>
            </button>
            {!ids.length && !outside.length && <p className="muted">{L('ເອກະສານນີ້ບໍ່ໄດ້ອ້າງອີງເຖິງເອກະສານອື່ນ')}</p>}
            {ids.length > 0 && (docs ? <LinkTree nodes={out} sel={sel} onSel={setSel} /> : <p className="muted">{L('ກຳລັງໂຫຼດ…')}</p>)}
            {outside.length > 0 && (
              <ul className="lktree">
                {outside.map((x, i) => (
                  <li key={i}>
                    <span className="lknode off">
                      📄 {x.name}
                      <small>
                        {L('ເອກະສານພາຍນອກ (ບໍ່ມີໃນລະບົບ)')}
                        {x.number && ` · ${L('ເລກທີ')} ${x.number}`}
                        {x.date && ` · ${dmy(x.date)}`}
                      </small>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="dbcard" style={{ marginTop: 12 }}>
            <h3>{L('📥 ເອກະສານທີ່ອ້າງອີງເຖິງເອກະສານນີ້')}</h3>
            {!into ? (
              <p className="muted">{L('ກຳລັງໂຫຼດ…')}</p>
            ) : into.length ? (
              <LinkTree nodes={into} sel={sel} onSel={setSel} />
            ) : (
              <p className="muted">{L('ບໍ່ມີເອກະສານທີ່ອ້າງອີງເຖິງເອກະສານນີ້')}</p>
            )}
          </section>
        </div>
        <section className="dbcard">
          <LinkPreview id={sel} own={<ScaledA4 v={page} />} viewer={viewer} onOpen={(id) => window.open(`#all/${id}`, '_blank')} toast={toast} />
        </section>
      </div>
    </Modal>
  );
}
