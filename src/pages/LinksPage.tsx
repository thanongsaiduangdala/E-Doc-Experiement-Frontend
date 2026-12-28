import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { ScaledA4 } from '../components/A4Page';
import { DocSelect, useMyDocs } from '../components/DocPicker';
import { ViewerWatermark } from '../components/Watermark';
import { fmt, STATUS_PILL } from '../components/DocTable';
import type { ApprovalView, LinkNode } from '../types';
import { pageOf } from './MyDocuments';
import { L, nm } from '../i18n';

type Toast = (m: string, bad?: boolean) => void;

function Tree({ nodes, sel, onSel }: { nodes: LinkNode[]; sel: number; onSel: (id: number) => void }) {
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
                <span className="mono">{n.doc_number ?? L('ຮ່າງ')}</span> · {n.document_type} · {fmt(n.date, false)}
              </small>
            </button>
          )}
          {n.children.length > 0 && <Tree nodes={n.children} sel={sel} onSel={onSel} />}
        </li>
      ))}
    </ul>
  );
}

/** ເອກະສານເຊື່ອມໂຍງ (prototype v2link) */
export function LinksPage({ id, viewer, onPick, onOpen, toast }: { id: number | null; viewer: string; onPick: (id: number) => void; onOpen: (id: number) => void; toast: Toast }) {
  const docs = useMyDocs(toast);
  const cur = id ?? docs?.[0]?.id ?? null;
  const [tree, setTree] = useState<{ id: number; out: LinkNode[]; in: LinkNode[] } | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [doc, setDoc] = useState<ApprovalView | null>(null);
  const shown = sel ?? cur;

  useEffect(() => {
    setSel(null);
    if (!cur) return;
    let alive = true;
    api
      .links(cur)
      .then(({ data }) => alive && setTree({ id: cur, ...data }))
      .catch((e: ApiError) => alive && toast(e.message, true));
    return () => {
      alive = false;
    };
  }, [cur, toast]);
  useEffect(() => {
    if (!shown) return;
    let alive = true;
    setDoc(null);
    api
      .approval(shown)
      .then(({ data }) => alive && setDoc(data))
      .catch((e: ApiError) => alive && toast(e.message, true));
    return () => {
      alive = false;
    };
  }, [shown, toast]);

  const row = docs?.find((d) => d.id === cur);
  const ready = tree?.id === cur ? tree : null;
  return (
    <div className="page adm">
      <h1>{L('ເອກະສານເຊື່ອມໂຍງ')}</h1>
      {!docs ? (
        <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>
      ) : !cur ? (
        <div className="dempty">{L('ບໍ່ມີເອກະສານທີ່ເບິ່ງໄດ້')}</div>
      ) : (
        <>
          <section className="dbcard pickbar">
            <DocSelect docs={docs} value={cur} onPick={onPick} />
            <p className="muted">{L('ເບິ່ງວ່າເອກະສານນີ້ອ້າງອີງເຖິງຫຍັງ ແລະ ເອກະສານນັ້ນອ້າງອີງເຖິງຫຍັງຕໍ່ (ສູງສຸດ 4 ຊັ້ນ) · ກົດເອກະສານໃດກໍ່ໄດ້ເພື່ອເບິ່ງເນື້ອໃນ')}</p>
          </section>
          <div className="lkgrid">
            <div>
              <section className="dbcard">
                <h3>{L('📤 ເອກະສານນີ້ອ້າງອີງເຖິງ')}</h3>
                <button type="button" className={'lknode' + (shown === cur ? ' on' : '')} onClick={() => setSel(null)}>
                  <b>{row?.title ?? `#${cur}`}</b>
                  <small>
                    <span className="mono">{row?.doc_number ?? L('ຮ່າງ')}</span>
                    {row && ` · ${row.document_type}`}
                  </small>
                </button>
                {ready && (ready.out.length ? <Tree nodes={ready.out} sel={shown!} onSel={setSel} /> : <p className="muted">{L('ເອກະສານນີ້ບໍ່ໄດ້ອ້າງອີງເຖິງເອກະສານອື່ນ')}</p>)}
              </section>
              {ready &&
                (ready.in.length ? (
                  <section className="dbcard" style={{ marginTop: 12 }}>
                    <h3>{L('📥 ເອກະສານທີ່ອ້າງອີງເຖິງເອກະສານນີ້')}</h3>
                    <Tree nodes={ready.in} sel={shown!} onSel={setSel} />
                  </section>
                ) : (
                  <p className="muted" style={{ margin: '12px 4px' }}>
                    {L('ບໍ່ມີເອກະສານທີ່ອ້າງອີງເຖິງເອກະສານນີ້')}
                  </p>
                ))}
            </div>
            <section className="dbcard">
              {doc ? (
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
                  {doc.locked ? <div className="dempty">{L('🔑 ເອກະສານນີ້ມີລະຫັດເປີດ')}</div> : (
                    <div className="wmwrap">
                      <ScaledA4 v={pageOf(doc, null)} />
                      <ViewerWatermark viewer={viewer} />
                    </div>
                  )}
                </>
              ) : (
                <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
