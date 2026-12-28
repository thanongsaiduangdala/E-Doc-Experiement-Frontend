import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { Fab, hasWords, Modal, SearchBar, type FilterValue } from '../components/AdminUi';
import type { DelegationOptions, DelegationRow } from '../types';
import { L, nm } from '../i18n';
import { dmy, isoToday } from '../dates';

type Toast = (m: string, bad?: boolean) => void;
const STATE: Record<DelegationRow['state'], [string, string]> = {
  on: [L('ໃຊ້ງານ'), 'ok'],
  future: [L('ຍັງບໍ່ເລີ່ມ'), 'warn'],
  ended: [L('ໝົດອາຍຸ · ຄືນສິດແລ້ວ'), 'gray'],
};

/** ມອບສິດ / ຮັກສາການແທນ (prototype delegCard) */
export function DelegationPage({ toast, onChanged }: { toast: Toast; onChanged: () => void }) {
  const [rows, setRows] = useState<DelegationRow[] | null>(null);
  const [opts, setOpts] = useState<DelegationOptions | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<FilterValue>({});
  const [adding, setAdding] = useState(false);
  const load = useCallback(async () => {
    try {
      const [r, o] = await Promise.all([api.delegations(), api.delegationOptions()]);
      setRows(r.data);
      setOpts(o.data);
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }, [toast]);
  useEffect(() => void load(), [load]);

  async function end(g: DelegationRow) {
    if (!window.confirm(L('ຍົກເລີກການມອບສິດຂອງ “{0}” ໃຫ້ {1}?', g.position.title, g.to_user.full_name))) return;
    try {
      const { data, message } = await api.endDelegation(g.id);
      setRows(data);
      onChanged();
      toast('✓ ' + message);
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }
  const found = (rows ?? []).filter((g) => hasWords([g.position.title, g.position.code, g.holder, g.to_user.full_name, g.reason, g.org_unit].join(' '), q));
  const list = found.filter((g) => !filter.st?.length || filter.st.includes(g.state));
  return (
    <div className="page adm">
      <h1>{L('ມອບສິດ / ຮັກສາການແທນ')}</h1>
      <SearchBar
        q={q}
        onQ={setQ}
        placeholder={L('ຄົ້ນຫາ ຕຳແໜ່ງ / ຜູ້ຮັກສາການ / ເຫດຜົນ…')}
        value={filter}
        onChange={setFilter}
        resultLabel={L('ສະແດງ {0} ລາຍການ', list.length)}
        sections={[
          {
            key: 'st',
            label: L('ສະຖານະ'),
            options: (Object.keys(STATE) as DelegationRow['state'][]).map((value) => ({ value, label: STATE[value][0], count: found.filter((g) => g.state === value).length })),
          },
        ]}
      />
      {opts?.may && !opts.seats.length && <p className="muted">{L('ບັນຊີນີ້ບໍ່ມີຕຳແໜ່ງທີ່ມອບສິດໄດ້.')}</p>}
      {!rows ? (
        <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>
      ) : !list.length ? (
        <div className="dempty">{q || filter.st?.length ? L('ບໍ່ພົບລາຍການ') : L('ຍັງບໍ່ມີການມອບສິດ')}</div>
      ) : (
        <div className="rgtcard">
          <table className="rgtbl">
            <thead>
              <tr>
                <th>{L('ຕຳແໜ່ງ')}</th>
                <th>{L('ຜູ້ຮັກສາການ')}</th>
                <th>{L('ເຫດຜົນ')}</th>
                <th>{L('ໄລຍະ')}</th>
                <th>{L('ປະເພດ')}</th>
                <th>{L('ສະຖານະ')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((g) => (
                <tr key={g.id}>
                  <td>
                    <b>{g.position.title}</b>
                    <small>
                      <span className="mono">{g.position.code}</span> · {g.holder ?? L('ບໍ່ມີຜູ້ຮັບຜິດຊອບ')}
                    </small>
                  </td>
                  <td>{g.to_user.full_name}</td>
                  <td>{g.reason ?? '—'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {dmy(g.start_date)} – {dmy(g.end_date)}
                  </td>
                  <td>{g.document_types.length ? g.document_types.map((t) => nm(t)).join(', ') : L('ທຸກປະເພດ')}</td>
                  <td>
                    <span className={'pill dot ' + STATE[g.state][1]}>{STATE[g.state][0]}</span>
                  </td>
                  <td className="rpact">
                    {g.can_end && (
                      <button type="button" className="btn sm sec" onClick={() => end(g)}>
                        {L('ຍົກເລີກ')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {opts?.may && opts.seats.length > 0 && <Fab label={L('ເພີ່ມການມອບສິດ')} onClick={() => setAdding(true)} />}
      {adding && opts && (
        <AddDialog
          opts={opts}
          toast={toast}
          onClose={() => setAdding(false)}
          onSaved={(r) => {
            setRows(r);
            setAdding(false);
            onChanged();
          }}
        />
      )}
    </div>
  );
}

function AddDialog({ opts, toast, onClose, onSaved }: { opts: DelegationOptions; toast: Toast; onClose: () => void; onSaved: (r: DelegationRow[]) => void }) {
  const [seat, setSeat] = useState(opts.seats[0].position_id);
  const [to, setTo] = useState(0);
  const [from, setFrom] = useState(isoToday());
  const [until, setUntil] = useState(isoToday(7));
  const [why, setWhy] = useState('');
  const [types, setTypes] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const holders = opts.seats.find((s) => s.position_id === seat)?.holders.map((h) => h.user_id) ?? [];
  const people = opts.people.filter((p) => !holders.includes(p.user_id));
  const bad = until < from;
  async function save() {
    setBusy(true);
    try {
      const { data, message } = await api.createDelegation({ from_position_id: seat, to_user_id: to, start_date: from, end_date: until, reason: why.trim() || undefined, document_type_ids: types });
      toast('✓ ' + message);
      onSaved(data);
    } catch (e) {
      toast((e as ApiError).message, true);
      setBusy(false);
    }
  }
  return (
    <Modal
      title={L('ມອບສິດ / ຮັກສາການແທນ')}
      icon="🔄"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn sec" onClick={onClose}>
            {L('ຍົກເລີກ')}
          </button>
          <button type="button" className="btn" disabled={busy || !to || bad || !people.some((p) => p.user_id === to)} onClick={save}>
            {L('ບັນທຶກການມອບສິດ')}
          </button>
        </>
      }
    >
      <label className="field">
        <span>{L('ຜູ້ທີ່ຈະບໍ່ຢູ່ (ມອບສິດ)')}</span>
        <select value={seat} onChange={(e) => setSeat(Number(e.target.value))}>
          {opts.seats.map((s) => (
            <option key={s.position_id} value={s.position_id}>
              {s.holders.map((h) => h.full_name).join(', ')} · {s.title}
            </option>
          ))}
        </select>
      </label>
      <label className="field" style={{ marginTop: 10 }}>
        <span>{L('ຜູ້ທີ່ຈະມາແທນ')}</span>
        <select value={to} onChange={(e) => setTo(Number(e.target.value))}>
          <option value={0}>{L('— ເລືອກຜູ້ທີ່ຈະມາແທນ —')}</option>
          {people.map((p) => (
            <option key={p.user_id} value={p.user_id}>
              {p.full_name} · {p.title}
            </option>
          ))}
        </select>
      </label>
      <div className="row" style={{ marginTop: 10 }}>
        <label className="field" style={{ flex: '1 1 200px' }}>
          <span>{L('ເລີ່ມ')}</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className={'field' + (bad ? ' bad' : '')} style={{ flex: '1 1 200px' }}>
          <span>{L('ສິ້ນສຸດ (ຄືນສິດອັດຕະໂນມັດ)')}</span>
          <input type="date" value={until} min={from} onChange={(e) => setUntil(e.target.value)} />
        </label>
      </div>
      <label className="field" style={{ marginTop: 10 }}>
        <span>{L('ເຫດຜົນ')}</span>
        <input value={why} maxLength={200} list="dg-why" placeholder={L('ເຊັ່ນ ລາພັກ, ໄປລັດຖະການ, ເຈັບປ່ວຍ…')} onChange={(e) => setWhy(e.target.value)} />
        <datalist id="dg-why">
          {[L('ລາພັກ'), L('ວັນພັກ / ວັນບຸນ'), L('ເຈັບປ່ວຍ'), L('ໄປລັດຖະການ')].map((x) => (
            <option key={x} value={x} />
          ))}
        </datalist>
      </label>
      <div className="field" style={{ marginTop: 10 }}>
        <span>{L('ປະເພດເອກະສານ (ບໍ່ຕິກ = ທຸກປະເພດ)')}</span>
        <div className="ckrow">
          {opts.document_types.map((t) => (
            <label className="rpck" key={t.id}>
              <input type="checkbox" checked={types.includes(t.id)} onChange={() => setTypes((s) => (s.includes(t.id) ? s.filter((x) => x !== t.id) : [...s, t.id]))} />
              <span>{nm(t)}</span>
            </label>
          ))}
        </div>
      </div>
    </Modal>
  );
}
