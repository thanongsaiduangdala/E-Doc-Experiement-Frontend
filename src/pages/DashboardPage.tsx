import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { EVENTS, fmt } from '../components/DocTable';
import { FollowCards } from '../components/FollowCards';
import type { CreateOptions, DashboardData } from '../types';
import { L, nm } from '../i18n';

const AGES = [L('0–3 ວັນ'), L('4–7 ວັນ'), L('8–14 ວັນ'), L('15+ ວັນ')];

/** Documents still pending, by how long they have waited (prototype agingMatrix) */
function AgingChart({ values }: { values: number[] }) {
  const max = Math.max(...values, 0);
  const step = Math.max(1, Math.ceil(max / 4));
  const top = step * Math.max(1, Math.ceil(max / step));
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  return (
    <figure className="agc" role="img" aria-label={L('ເອກະສານຄ້າງອະນຸມັດ ແຍກຕາມອາຍຸ: ') + AGES.map((a, i) => `${a} ${values[i]}`).join(', ')}>
      <div className="agp">
        {ticks.map((t) => (
          <div className="agl" key={t} style={{ bottom: `${(t / top) * 100}%` }}>
            <span>{t}</span>
          </div>
        ))}
        <div className="agb">
          {values.map((v, i) => (
            <div className="agcol" key={AGES[i]} title={L('{0}: {1} ເອກະສານ', AGES[i], v)}>
              <b>{v}</b>
              <i style={{ height: `${(v / top) * 100}%` }} />
            </div>
          ))}
        </div>
      </div>
      <div className="agx">
        {AGES.map((a) => (
          <span key={a}>{a}</span>
        ))}
      </div>
    </figure>
  );
}

/** Pending against approved (prototype mgPie) */
function Donut({ pending, approved }: { pending: number; approved: number }) {
  const total = pending + approved;
  const C = 2 * Math.PI * 42;
  const gap = pending && approved ? 2 : 0;
  const arc = (from: number, n: number, color: string, label: string) =>
    n > 0 && (
      <circle
        cx="60"
        cy="60"
        r="42"
        fill="none"
        stroke={color}
        strokeWidth="20"
        strokeDasharray={`${(n / total) * C - gap} ${C}`}
        strokeDashoffset={-(from / total) * C}
        transform="rotate(-90 60 60)"
      >
        <title>
          {label}: {n}
        </title>
      </circle>
    );
  return (
    <div className="donut">
      <svg viewBox="0 0 120 120" role="img" aria-label={L('ຄ້າງ {0}, ອະນຸມັດແລ້ວ {1}', pending, approved)}>
        {!total && <circle cx="60" cy="60" r="42" fill="none" stroke="var(--line)" strokeWidth="20" />}
        {arc(0, pending, 'var(--warn)', L('ຄ້າງ'))}
        {arc(pending, approved, 'var(--ok)', L('ອະນຸມັດແລ້ວ'))}
        <text x="60" y="66" textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--fg)">
          {total}
        </text>
      </svg>
      <ul>
        <li>
          <i style={{ background: 'var(--warn)' }} />{' '}{L('ຄ້າງ')}{' '}<b>{pending}</b>
        </li>
        <li>
          <i style={{ background: 'var(--ok)' }} />{' '}{L('ອະນຸມັດແລ້ວ')}{' '}<b>{approved}</b>
        </li>
      </ul>
    </div>
  );
}

/** Dashboard (prototype views[8]): own work for everyone, unit figures for heads and the board */
export function DashboardPage({
  opts,
  reloadKey,
  onOpen,
  onEdit,
  onInbox,
  toast,
}: {
  opts: CreateOptions | null;
  reloadKey: number;
  onOpen: (id: number) => void;
  /** opens a draft in the editor */
  onEdit: (id: number) => void;
  onInbox: () => void;
  toast: (m: string, bad?: boolean) => void;
}) {
  const [d, setD] = useState<DashboardData | null>(null);
  const [unit, setUnit] = useState('');
  /** ເບິ່ງເພີ່ມ: the latest activity as a list */
  const [more, setMore] = useState(false);
  useEffect(() => {
    let alive = true;
    api
      .dashboard()
      .then(({ data }) => alive && setD(data))
      .catch((e: ApiError) => alive && toast(e.message, true));
    return () => {
      alive = false;
    };
  }, [reloadKey, toast]);
  if (!d) return <div className="page adm dashp"><h1>Dashboard</h1><div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div></div>;

  const shown = d.units.filter((u) => !unit || String(u.id) === unit);
  const sum = (f: (u: DashboardData['units'][0]) => number) => shown.reduce((s, u) => s + f(u), 0);
  const pending = sum((u) => u.pending);
  const kpi = (n: number, label: string, go?: () => void) => (
    <button type="button" className="kpi" onClick={go} disabled={!go}>
      <b>{n}</b>
      <span>{label}</span>
    </button>
  );
  return (
    <div className="page adm dashp">
      <h1>Dashboard</h1>
      <div className="kpis">
        {kpi(d.me.waiting, L('ລໍຂ້ອຍອະນຸມັດ'), onInbox)}
        {d.me.opinions > 0 && kpi(d.me.opinions, L('ຂໍຄວາມເຫັນຈາກຂ້ອຍ'), onInbox)}
        {kpi(d.me.in_progress, L('ທີ່ຂ້ອຍສົ່ງ ກຳລັງເດີນ'))}
        {kpi(d.me.drafts + d.me.returned, L('ຮ່າງ / ຖືກສົ່ງກັບ'))}
        {kpi(d.me.approved, L('ຂອງຂ້ອຍ ອະນຸມັດແລ້ວ'))}
      </div>
      {d.scope !== 'own' && (
        <>
          <div className="dghead" style={{ marginTop: 22 }}>
            <h2>{d.scope === 'all' ? L('ທຸກພະແນກ') : L('ພະແນກຂອງຂ້ອຍ')}</h2>
            <span className="sp" />
            {d.units.length > 1 && (
              <select className="inp" style={{ width: 220 }} value={unit} onChange={(e) => setUnit(e.target.value)} aria-label={L('ພະແນກ')}>
                <option value="">{L('ທັງໝົດ')}</option>
                {d.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {nm(u)}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="dbrow">
            <section className="dbcard" style={{ flex: '2 1 440px' }}>
              <h3>{L('ເອກະສານຄ້າງ ຕາມຈຳນວນວັນ')}</h3>
              <AgingChart values={[0, 1, 2, 3].map((i) => sum((u) => u.aging[i]))} />
            </section>
            <section className="dbcard" style={{ flex: '1 1 280px' }}>
              <h3>{L('ຄ້າງ / ອະນຸມັດແລ້ວ')}</h3>
              <Donut pending={pending} approved={sum((u) => u.approved)} />
            </section>
          </div>
          {d.units.length > 0 && (
            <div className="rgtcard" style={{ marginTop: 14 }}>
              <table className="rgtbl">
                <thead>
                  <tr>
                    <th>{L('ພະແນກ')}</th>
                    <th className="num">{L('ຄ້າງ')}</th>
                    <th className="num">{L('ຄ້າງເກີນ 7 ວັນ')}</th>
                    <th className="num">{L('ອາຍຸສະເລ່ຍຄ້າງ')}</th>
                    <th className="num">{L('ອະນຸມັດແລ້ວ')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <b>{nm(u)}</b>
                      </td>
                      <td className="num">{u.pending}</td>
                      <td className="num">{u.over_7 ? <span className="pill bad">{u.over_7}</span> : 0}</td>
                      <td className="num">{u.pending ? L('{0} ວັນ', u.avg_age) : '—'}</td>
                      <td className="num">{u.approved}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      <div className="dghead" style={{ marginTop: 22 }}>
        <h2>{L('ຕິດຕາມເອກະສານ')}</h2>
        <span className="sp" />
        {d.recent.length > 0 && (
          <button type="button" className="fumore" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? L('ເບິ່ງໜ້ອຍລົງ') : L('ເບິ່ງເພີ່ມ')} <span aria-hidden="true">{more ? '▾' : '▸'}</span>
          </button>
        )}
      </div>
      {d.follow?.length ? <FollowCards cards={d.follow} opts={opts} onOpen={onOpen} onEdit={onEdit} /> : <div className="dempty">{L('📭 ຍັງບໍ່ມີເອກະສານທີ່ກ່ຽວຂ້ອງກັບທ່ານ')}</div>}
      {more && (
        <div className="dbcard recent" style={{ marginTop: 14 }}>
          {d.recent.map((e) => (
            <button type="button" key={e.id} onClick={() => onOpen(e.document_id)}>
              <i className={'edot ' + EVENTS[e.kind][1]} />
              <span className="t">
                <b>{e.title}</b>
                <small>
                  {e.user_name} · {EVENTS[e.kind][0]}
                  {(e.kind === 'opinion_ask' || e.kind === 'opinion_remove') && ` ${e.target}`}
                </small>
              </span>
              <small>{fmt(e.created_at)}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
