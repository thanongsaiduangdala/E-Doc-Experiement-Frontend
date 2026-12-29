import { useState } from 'react';
import { api, ApiError, auth } from '../api';
import type { DevUser } from '../types';
import { L, allNames, nm } from '../i18n';
import { FilterButton, hasWords, Modal, type FilterValue } from './AdminUi';
import { initials, LEVEL_ROLE } from './RouteEditor';

/** Developer login: every user of the program, one click signs in as that person */
export function DevLogin({ users, onClose, onDone }: { users: DevUser[]; onClose: () => void; onDone: () => void }) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<FilterValue>({});
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState('');

  const people = users
    .map((u) => {
      // someone with two seats is listed once, under the first
      const seat = u.positions[0];
      return {
        id: u.id,
        name: u.full_name,
        title: u.positions.map((p) => p.title).join(' · ') || (u.email ?? ''),
        dept: seat?.org_unit ? nm(seat.org_unit) : L('ບໍ່ມີພະແນກ'),
        level: seat?.level ?? 9,
        role: seat ? (LEVEL_ROLE[seat.level] ?? '') : '',
        text: [allNames(u, 'full_name'), u.email, ...u.positions.map((p) => [allNames(p, 'title'), p.org_unit?.name_lo, p.org_unit?.name_en].join(' '))].join(' '),
      };
    })
    .sort((a, b) => a.level - b.level);
  type Person = (typeof people)[number];
  const found = people.filter((x) => hasWords(x.text, q));
  const passes = (x: Person, skip?: string) => (['dept', 'role'] as const).every((k) => k === skip || !filter[k]?.length || filter[k].includes(x[k]));
  const list = found.filter((x) => passes(x));
  const options = (k: 'dept' | 'role') =>
    [...new Set(people.map((x) => x[k]).filter(Boolean))].map((v) => ({ value: v, label: v, count: found.filter((x) => passes(x, k) && x[k] === v).length }));
  const groups = new Map<string, Person[]>();
  list.forEach((x) => groups.set(x.dept, [...(groups.get(x.dept) ?? []), x]));

  async function enter(id: number) {
    setBusy(id);
    setErr('');
    try {
      auth.token = (await api.devLogin(id)).data.accessToken;
      onDone();
    } catch (e) {
      setErr((e as ApiError).message);
      setBusy(0);
    }
  }

  return (
    <Modal
      title={L('ເຂົ້າລະບົບສຳລັບນັກພັດທະນາ')}
      shield={false}
      onClose={onClose}
      footer={
        <button type="button" className="btn sec" onClick={onClose}>
          {L('ຍົກເລີກ')}
        </button>
      }
    >
      <p className="muted" style={{ marginTop: 0 }}>
        {L('ກົດໃສ່ຊື່ເພື່ອເຂົ້າລະບົບເປັນຄົນນັ້ນ ໂດຍບໍ່ຕ້ອງໃສ່ລະຫັດ.')}
      </p>
      <div className="xr2s">
        <label className="xrl">
          <span aria-hidden="true">🔍</span>
          <input
            type="search"
            autoFocus
            autoComplete="off"
            placeholder={L('ຄົ້ນຫາ ຊື່ / ຕຳແໜ່ງ / ພະແນກ…')}
            aria-label={L('ຄົ້ນຫາຄົນ')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <FilterButton
          value={filter}
          onChange={setFilter}
          resultLabel={L('ສະແດງ {0} ຄົນ', list.length)}
          sections={[
            { key: 'dept', label: L('ພະແນກ'), options: options('dept') },
            { key: 'role', label: L('ບົດບາດ'), options: options('role') },
          ]}
        />
      </div>
      {err && (
        <div className="note bad" role="alert" style={{ marginTop: 10, fontSize: 13 }}>
          {err}
        </div>
      )}
      <div className="xrlist shlist">
        {!list.length && <div className="xrnone muted">{L('ບໍ່ພົບ')}</div>}
        {[...groups].map(([dept, members]) => (
          <div key={dept}>
            <div className="xrgh">{dept}</div>
            {members.map((x) => (
              <button type="button" key={x.id} className={'xropt' + (busy === x.id ? ' on' : '')} disabled={!!busy} onClick={() => enter(x.id)}>
                <span className="av" aria-hidden="true">
                  {initials(x.name)}
                </span>
                <span className="t">
                  <b>{x.name}</b>
                  <span>{x.title}</span>
                </span>
                {x.role && <span className="pill dot info">{x.role}</span>}
              </button>
            ))}
          </div>
        ))}
      </div>
    </Modal>
  );
}
