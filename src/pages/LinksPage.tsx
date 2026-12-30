import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { BackButton } from '../components/BackButton';
import { LinkPreview, LinkTree } from '../components/DocLinks';
import { DocSelect, useMyDocs } from '../components/DocPicker';
import type { LinkNode } from '../types';
import { L } from '../i18n';

type Toast = (m: string, bad?: boolean) => void;

/** ເອກະສານເຊື່ອມໂຍງ (prototype v2link) */
export function LinksPage({ id, viewer, onBack, onPick, onOpen, toast }: { id: number | null; viewer: string; /** only when another page led here */ onBack?: () => void; onPick: (id: number) => void; onOpen: (id: number) => void; toast: Toast }) {
  const docs = useMyDocs(toast);
  const cur = id ?? docs?.[0]?.id ?? null;
  const [tree, setTree] = useState<{ id: number; out: LinkNode[]; in: LinkNode[] } | null>(null);
  const [sel, setSel] = useState<number | null>(null);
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

  const row = docs?.find((d) => d.id === cur);
  const ready = tree?.id === cur ? tree : null;
  return (
    <div className="page adm">
      <div className="backh">
        {onBack && <BackButton label={L('ກັບ')} onClick={onBack} />}
        <h1>{L('ເອກະສານເຊື່ອມໂຍງ')}</h1>
      </div>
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
                {ready && (ready.out.length ? <LinkTree nodes={ready.out} sel={shown!} onSel={setSel} /> : <p className="muted">{L('ເອກະສານນີ້ບໍ່ໄດ້ອ້າງອີງເຖິງເອກະສານອື່ນ')}</p>)}
              </section>
              {ready &&
                (ready.in.length ? (
                  <section className="dbcard" style={{ marginTop: 12 }}>
                    <h3>{L('📥 ເອກະສານທີ່ອ້າງອີງເຖິງເອກະສານນີ້')}</h3>
                    <LinkTree nodes={ready.in} sel={shown!} onSel={setSel} />
                  </section>
                ) : (
                  <p className="muted" style={{ margin: '12px 4px' }}>
                    {L('ບໍ່ມີເອກະສານທີ່ອ້າງອີງເຖິງເອກະສານນີ້')}
                  </p>
                ))}
            </div>
            <section className="dbcard">
              <LinkPreview id={shown!} viewer={viewer} onOpen={onOpen} toast={toast} />
            </section>
          </div>
        </>
      )}
    </div>
  );
}
