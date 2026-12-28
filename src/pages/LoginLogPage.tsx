import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { SearchBar, type FilterValue } from '../components/AdminUi';
import { fmt } from '../components/DocTable';
import { Pager } from '../components/Pager';
import type { LoginRow } from '../types';
import { L, historyText } from '../i18n';

const RESULT: Record<LoginRow['result'], [string, string]> = {
  ok: [L('ສຳເລັດ'), 'ok'],
  failed: [L('ລົ້ມເຫຼວ'), 'warn'],
  locked: [L('ລັອກບັນຊີ'), 'bad'],
};
const LIMIT = 30;

/** "Chrome · Windows" out of the user agent */
function device(ua: string | null) {
  if (!ua) return '—';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : ua.split(/[ /]/)[0];
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return [browser, os].filter(Boolean).join(' · ');
}

/** ບັນຊີ ແລະ ການເຂົ້າລະບົບ: everyone's for audit:read, else only your own */
export function LoginLogPage({ toast }: { toast: (m: string, bad?: boolean) => void }) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<FilterValue>({});
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ rows: LoginRow[]; total: number; everyone: boolean } | null>(null);
  const result = (filter.res ?? []).join(',');
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      api
        .logins({ search: q.trim(), result, page, limit: LIMIT })
        .then(({ data }) => alive && setData({ rows: data.items, total: data.pagination.total, everyone: data.everyone }))
        .catch((e: ApiError) => alive && toast(e.message, true));
    }, 200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, result, page, toast]);
  return (
    <div className="page adm">
      <h1>{data?.everyone === false ? L('ການເຂົ້າລະບົບຂອງຂ້ອຍ') : L('ບັນຊີ ແລະ ການເຂົ້າລະບົບ')}</h1>
      <SearchBar
        q={q}
        onQ={(v) => (setQ(v), setPage(1))}
        placeholder={L('ຄົ້ນຫາ ຊື່ / ອີເມວ / IP / ອຸປະກອນ…')}
        value={filter}
        onChange={(v) => (setFilter(v), setPage(1))}
        resultLabel={L('ສະແດງ {0} ລາຍການ', data?.total ?? 0)}
        sections={[{ key: 'res', label: L('ຜົນ'), options: Object.entries(RESULT).map(([value, [label]]) => ({ value, label })) }]}
      />
      {!data ? (
        <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>
      ) : !data.rows.length ? (
        <div className="dempty">{L('ບໍ່ພົບລາຍການ')}</div>
      ) : (
        <div className="rgtcard">
          <table className="rgtbl">
            <thead>
              <tr>
                <th>{L('ເວລາ')}</th>
                <th>{L('ອີເມວ')}</th>
                <th>{L('ຜົນ')}</th>
                <th>{L('ລາຍລະອຽດ')}</th>
                <th>IP</th>
                <th>{L('ອຸປະກອນ')}</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmt(r.at)}</td>
                  <td>
                    {r.email}
                    {r.full_name && <small>{r.full_name}</small>}
                  </td>
                  <td>
                    <span className={'pill ' + RESULT[r.result][1]}>{RESULT[r.result][0]}</span>
                  </td>
                  <td>{r.detail ? historyText(L(r.detail)) : '—'}</td>
                  <td className="mono">{r.ip ?? '—'}</td>
                  <td title={r.user_agent ?? undefined}>{device(r.user_agent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={page} total={data?.total ?? 0} limit={LIMIT} onPage={setPage} />
    </div>
  );
}
