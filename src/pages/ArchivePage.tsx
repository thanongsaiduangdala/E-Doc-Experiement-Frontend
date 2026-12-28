import { useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import type { ArchiveDoc, ArchiveOverview, ArchiveResult, Cabinet } from '../types';
import { L, nm } from '../i18n';
import { dmy, isoToday } from '../dates';
import { fmt } from '../components/DocTable';

const SCOPES = [
  ['all', L('ທັງໝົດ')],
  ['doc', L('ເອກະສານ')],
  ['letter', L('ຈົດໝາຍ')],
];
/** The matching words in yellow */
function Mark({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      <Mark text={text.slice(i + q.length)} q={q} />
    </>
  );
}
const Row = ({ onClick, title, sub, side }: { onClick: () => void; title: ReactNode; sub?: ReactNode; side: ReactNode }) => (
  <button type="button" className="s6row" onClick={onClick}>
    <span className="s6t">
      <span>{title}</span>
      {sub && <small>{sub}</small>}
    </span>
    <span className="s6m">{side}</span>
  </button>
);
const daysLeft = (d: string) => Math.round((Date.parse(d) - Date.parse(isoToday())) / 86_400_000);

/** ຄົ້ນຫາ ແລະ ຈັດເກັບ (prototype views[6]) */
export function ArchivePage({ onOpen, onLetter, toast }: { onOpen: (id: number) => void; onLetter: (id: number) => void; toast: (m: string, bad?: boolean) => void }) {
  const [over, setOver] = useState<ArchiveOverview | null>(null);
  const [types, setTypes] = useState<{ id: number; name_lo: string; name_en: string | null }[]>([]);
  const [q, setQ] = useState('');
  const [scope, setScope] = useState('all');
  const [type, setType] = useState('');
  const [year, setYear] = useState('');
  const [res, setRes] = useState<{ q: string; r: ArchiveResult } | null>(null);
  const [cab, setCab] = useState<{ c: Cabinet; docs: ArchiveDoc[] } | null>(null);
  const active = !!(q.trim() || type || year || scope !== 'all');

  useEffect(() => {
    api
      .archive()
      .then(({ data }) => setOver(data))
      .catch((e: ApiError) => toast(e.message, true));
    api
      .documentTypes()
      .then(({ data }) => setTypes(data))
      .catch(() => undefined); // the search works without this list
  }, [toast]);
  useEffect(() => {
    if (!active) return setRes(null);
    let alive = true;
    const t = setTimeout(() => {
      api
        .searchArchive({ q: q.trim(), scope, type, year })
        .then(({ data }) => alive && setRes({ q: q.trim(), r: data }))
        .catch((e: ApiError) => alive && toast(e.message, true));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, scope, type, year, active, toast]);

  async function openCab(c: Cabinet) {
    try {
      setCab({ c, docs: (await api.cabinet(c.document_type_id, c.year)).data });
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }
  const count = res ? res.r.documents.length + res.r.letters.length : 0;
  const full = res && (res.r.documents.length === res.r.limit || res.r.letters.length === res.r.limit);
  return (
    <div className="page adm">
      <h1>{L('ຄົ້ນຫາ ແລະ ຈັດເກັບ')}</h1>
      <section className="dbcard">
        <input
          className="inp s6q"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={L('ຄົ້ນຫາຈາກຫົວເລື່ອງ, ເລກທີ ຫຼື ເນື້ອໃນ… ເຊັ່ນ: ເຊີເວີ, ສັນຍາ')}
          aria-label={L('ຄົ້ນຫາ')}
        />
        <div className="s6bar">
          {SCOPES.map(([v, t]) => (
            <button key={v} type="button" className={'stab' + (scope === v ? ' on' : '')} aria-pressed={scope === v} onClick={() => setScope(v)}>
              {t}
            </button>
          ))}
          <select className="inp" value={type} onChange={(e) => setType(e.target.value)} aria-label={L('ທຸກປະເພດ')} disabled={scope === 'letter'}>
            <option value="">{L('ທຸກປະເພດ')}</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {nm(t)}
              </option>
            ))}
          </select>
          <select className="inp" value={year} onChange={(e) => setYear(e.target.value)} aria-label={L('ທຸກປີ')}>
            <option value="">{L('ທຸກປີ')}</option>
            {(over?.years ?? []).map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
          {active && (
            <button
              type="button"
              className="xrlink"
              onClick={() => {
                setQ('');
                setScope('all');
                setType('');
                setYear('');
              }}
            >
              {L('ລ້າງ')}
            </button>
          )}
        </div>
        {!active && <p className="muted s6hint">{L('ພິມເພື່ອຄົ້ນຫາ ຫຼື ເລືອກຕົວກອງ · ຜົນລັບຈະສະແດງຢູ່ບ່ອນນີ້')}</p>}
        {active && !res && <p className="muted s6hint">{L('ກຳລັງໂຫຼດ…')}</p>}
        {active && res && (
          <div style={{ marginTop: 12 }}>
            <p className="muted" style={{ margin: '0 0 6px' }}>
              {L('{0} ຜົນລັບ', count)}
              {full && ` · ${L('ສະແດງສະເພາະ {0} ລາຍການຫຼ້າສຸດ · ພິມຄຳທີ່ລະອຽດກວ່ານີ້', res.r.limit)}`}
            </p>
            {res.r.documents.map((d) => (
              <Row
                key={'d' + d.id}
                onClick={() => onOpen(d.id)}
                title={<Mark text={d.title} q={res.q} />}
                sub={d.snippet && <Mark text={d.snippet} q={res.q} />}
                side={
                  <>
                    <span className="pill gray">{d.document_type}</span>
                    <span className="mono">{d.doc_number ?? L('ຮ່າງ')}</span>
                  </>
                }
              />
            ))}
            {res.r.letters.map((l) => (
              <Row
                key={'l' + l.id}
                onClick={() => onLetter(l.id)}
                title={l.subject === null ? L('ຊັ້ນຄວາມລັບ (ບໍ່ສະແດງຫົວເລື່ອງ)') : <Mark text={l.subject} q={res.q} />}
                sub={l.snippet && <Mark text={l.snippet} q={res.q} />}
                side={
                  <>
                    <span className="pill sent">{l.direction === 'in' ? L('ຈົດໝາຍຂາເຂົ້າ') : L('ຈົດໝາຍຂາອອກ')}</span>
                    <span className="mono">{l.doc_number ?? l.track_no}</span>
                  </>
                }
              />
            ))}
            {!count && <p className="muted">{L('ບໍ່ພົບຜົນ · ລອງຄຳອື່ນ ຫຼື ລ້າງຕົວກອງ')}</p>}
          </div>
        )}
      </section>

      {!active && over && (
        <>
          <section className={'dbcard s6att' + (over.expiring.length ? ' hot' : '')}>
            <h3>
              {L('ຕ້ອງເອົາໃຈໃສ່ · ຄົບກຳນົດເກັບຮັກສາພາຍໃນ 90 ວັນ')} {over.expiring.length > 0 && <span className="pill warn">{over.expiring.length}</span>}
            </h3>
            {over.expiring.map((d) => {
              const left = daysLeft(d.retention_until!);
              return (
                <Row
                  key={d.id}
                  onClick={() => onOpen(d.id)}
                  title={d.title}
                  sub={L('ອະນຸມັດ {0} · ຄົບກຳນົດ {1} → ທຳລາຍ / ຍ້າຍ Archive', fmt(d.approved_at, false), dmy(d.retention_until))}
                  side={
                    <>
                      <span className={'pill dot ' + (left <= 0 ? 'bad' : 'warn')}>{left <= 0 ? L('ຄົບກຳນົດແລ້ວ') : L('ເຫຼືອ {0} ວັນ', left)}</span>
                      <span className="mono">{d.doc_number}</span>
                    </>
                  }
                />
              );
            })}
            {!over.expiring.length && <p className="muted">{L('ບໍ່ມີເອກະສານໃກ້ຄົບກຳນົດໃນ 90 ວັນຂ້າງໜ້າ.')}</p>}
          </section>
          <section className="dbcard" style={{ marginTop: 14 }}>
            {cab ? (
              <>
                <div className="lkhead">
                  <button type="button" className="btn sm sec" onClick={() => setCab(null)}>
                    {L('← ແຟ້ມທັງໝົດ')}
                  </button>
                  <h3 style={{ flex: 1 }}>
                    📁 {nm(cab.c)} · {cab.c.year}{' '}
                    <small className="muted">
                      {L('{0} ເອກະສານ', cab.docs.length)}
                      {cab.c.retention_years && ` · ${L('ເກັບ {0} ປີ', cab.c.retention_years)}`}
                    </small>
                  </h3>
                </div>
                {cab.docs.map((d) => (
                  <Row
                    key={d.id}
                    onClick={() => onOpen(d.id)}
                    title={d.title}
                    sub={
                      L('ອະນຸມັດ {0}', fmt(d.approved_at, false)) + (d.retention_until ? ` · ${L('ເກັບຮອດ {0}', dmy(d.retention_until))}` : ` · ${L('ເກັບຖາວອນ')}`)
                    }
                    side={<span className="mono">{d.doc_number}</span>}
                  />
                ))}
              </>
            ) : (
              <>
                <h3>{L('ຕູ້ເອກະສານ')}</h3>
                <p className="muted" style={{ marginTop: -4 }}>
                  {L('ເອກະສານທີ່ອະນຸມັດແລ້ວ ຈັດເປັນແຟ້ມຕາມປະເພດ ແລະ ປີ · ກົດເພື່ອເປີດ')}
                </p>
                <div className="fldrow">
                  {over.cabinets.map((c) => (
                    <button type="button" className="fld" key={`${c.document_type_id}-${c.year}`} onClick={() => openCab(c)}>
                      <span aria-hidden="true">📁</span>
                      <span className="t">
                        <b>{nm(c)}</b>
                        <small>{c.year}</small>
                      </span>
                      <span className="pill gray">{c.count}</span>
                    </button>
                  ))}
                </div>
                {!over.cabinets.length && <p className="muted">{L('ຍັງບໍ່ມີເອກະສານອະນຸມັດແລ້ວ')}</p>}
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
