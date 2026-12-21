import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { Fab, hasWords, Modal, PermChips, SearchBar, type FilterValue } from '../components/AdminUi';
import type { AdminUser, OrgUnitRow, PositionRow, Role } from '../types';

type Toast = (m: string, bad?: boolean) => void;
type Can = (p: string) => boolean;

const STATUS = {
  active: ['ເປີດໃຊ້ງານ', 'ok'],
  locked: ['ລັອກ', 'bad'],
  inactive: ['ປິດໃຊ້ງານ', 'gray'],
} as const;
const LEVELS: [number, string][] = [
  [4, 'ພະນັກງານ · ຜູ້ສ້າງ (Maker)'],
  [3, 'ຫົວໜ້າໜ່ວຍ · ຜູ້ກວດ (Checker)'],
  [2, 'ຫົວໜ້າພະແນກ · ຜູ້ອະນຸມັດ (Approver)'],
  [1, 'ຄະນະອຳນວຍການ · ຜູ້ອະນຸມັດ (Approver)'],
  [0, 'ຜູ້ດູແລລະບົບ (Admin)'],
];
const roleClass = (code: string) =>
  ({ 'R-ADMIN': 'admin', 'R-APPROVER': 'approver', 'R-CHECKER': 'checker', 'R-MAKER': 'maker' })[code] ?? 'custom';
const mainSeat = (u: AdminUser) => u.positions.find((p) => p.is_primary) ?? u.positions[0];

/** ຜູ້ໃຊ້ ແລະ ບົດບາດ (prototype rolesCard('users')), plus adding people */
export function UsersPage({ meId, can, toast, onChanged }: { meId: number; can: Can; toast: Toast; onChanged: () => void }) {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [units, setUnits] = useState<OrgUnitRow[]>([]);
  const [seats, setSeats] = useState<PositionRow[]>([]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<FilterValue>({});
  const [edit, setEdit] = useState<AdminUser | 'new' | null>(null);
  const [secret, setSecret] = useState<{ name: string; email: string; password: string; isNew: boolean } | null>(null);
  const seeRoles = can('roles:read');

  const load = useCallback(async () => {
    try {
      const [u, r, o, p] = await Promise.all([api.users(), seeRoles ? api.roles().then((x) => x.data) : [], api.orgUnits(), api.positions()]);
      setUsers(u);
      setRoles(r);
      setUnits(o.filter((x) => x.is_active));
      setSeats(p.filter((x) => x.is_active));
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }, [toast, seeRoles]);
  useEffect(() => void load(), [load]);

  const vals = (u: AdminUser): Record<string, string[]> => ({
    dept: u.positions.flatMap((p) => (p.org_unit ? [String(p.org_unit.id)] : [])),
    role: u.role ? [String(u.role.id)] : [],
    st: [u.status],
  });
  const passes = (u: AdminUser, skip?: string) =>
    ['dept', 'role', 'st'].every((k) => k === skip || !filter[k]?.length || vals(u)[k].some((v) => filter[k].includes(v)));
  const found = (users ?? []).filter((u) =>
    hasWords(
      [u.full_name, u.display_name, u.employee_code, u.email, u.phone, ...u.positions.flatMap((p) => [p.title, p.org_unit?.name_lo, p.org_unit?.name_en])].join(' '),
      q,
    ),
  );
  const list = found.filter((u) => passes(u));
  const opts = (k: string, items: [string, string][]) =>
    items.map(([value, label]) => ({ value, label, count: found.filter((u) => passes(u, k) && vals(u)[k].includes(value)).length }));
  const uniq = (pairs: [string, string][]) => [...new Map(pairs)];

  const saved = () => {
    load();
    onChanged();
  };

  return (
    <div className="page adm">
      <h1>ຜູ້ໃຊ້ ແລະ ບົດບາດ</h1>
      <SearchBar
        q={q}
        onQ={setQ}
        placeholder="ຄົ້ນຫາ ຊື່, ອີເມວ, ພະແນກ…"
        value={filter}
        onChange={setFilter}
        resultLabel={`ສະແດງ ${list.length} ຄົນ`}
        sections={[
          {
            key: 'dept',
            label: 'ພະແນກ',
            options: opts('dept', uniq((users ?? []).flatMap((u) => u.positions.flatMap((p): [string, string][] => (p.org_unit ? [[String(p.org_unit.id), p.org_unit.name_lo]] : []))))),
          },
          {
            key: 'role',
            label: 'ບົດບາດ',
            options: opts('role', uniq((users ?? []).flatMap((u): [string, string][] => (u.role ? [[String(u.role.id), u.role.name]] : [])))),
          },
          { key: 'st', label: 'ສະຖານະ', options: opts('st', Object.entries(STATUS).map(([k, v]) => [k, v[0]])) },
        ]}
      />
      {users === null ? (
        <div className="dempty">ກຳລັງໂຫຼດ…</div>
      ) : !list.length ? (
        <div className="dempty">ບໍ່ພົບຜູ້ໃຊ້</div>
      ) : (
        <div className="rgtcard">
          <table className="rgtbl">
            <thead>
              <tr>
                <th>ຜູ້ໃຊ້</th>
                <th>ອີເມວ</th>
                <th>ພະແນກ / ຕຳແໜ່ງ</th>
                <th>ບົດບາດ</th>
                <th>ສະຖານະ</th>
                <th className="rpact">ຈັດການ</th>
              </tr>
            </thead>
            <tbody>
              {list.map((u) => {
                const p = mainSeat(u);
                return (
                  <tr key={u.id}>
                    <td>
                      <b>{u.full_name}</b>
                      <small>
                        ລະຫັດ: {u.employee_code ?? '—'}
                        {u.display_name && ` · ${u.display_name}`}
                      </small>
                    </td>
                    <td>{u.email ?? '—'}</td>
                    <td>
                      {p ? (
                        <>
                          🏢 {p.org_unit?.name_lo}
                          <small>
                            {p.title}
                            {u.positions.length > 1 && ` · +${u.positions.length - 1} ຕຳແໜ່ງ`}
                          </small>
                        </>
                      ) : (
                        <span className="muted">ບໍ່ມີຕຳແໜ່ງ</span>
                      )}
                    </td>
                    <td>{u.role ? <span className={'rprole g-' + roleClass(u.role.code)}>{u.role.name}</span> : <span className="muted">ບໍ່ມີບົດບາດ</span>}</td>
                    <td>
                      <span className={'pill dot ' + STATUS[u.status][1]}>{STATUS[u.status][0]}</span>
                    </td>
                    <td className="rpact">
                      <button type="button" className="rpbtn" onClick={() => setEdit(u)}>
                        {can('users:update') || can('roles:update') ? 'ແກ້ໄຂ' : 'ເບິ່ງ'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {can('users:create') && users && <Fab label="ເພີ່ມຜູ້ໃຊ້" onClick={() => setEdit('new')} />}
      {edit && (
        <UserModal
          user={edit === 'new' ? null : edit}
          isMe={edit !== 'new' && edit.id === meId}
          roles={roles}
          units={units}
          seats={seats}
          onSeat={(p) => setSeats((x) => [...x, p])}
          can={can}
          toast={toast}
          onClose={() => setEdit(null)}
          onPartial={saved}
          onSaved={() => {
            setEdit(null);
            saved();
          }}
          onSecret={setSecret}
        />
      )}
      {secret && <PasswordModal {...secret} toast={toast} onClose={() => setSecret(null)} />}
    </div>
  );
}

function UserModal({
  user,
  isMe,
  roles,
  units,
  seats,
  onSeat,
  can,
  toast,
  onClose,
  onPartial,
  onSaved,
  onSecret,
}: {
  user: AdminUser | null;
  isMe: boolean;
  roles: Role[];
  units: OrgUnitRow[];
  seats: PositionRow[];
  onSeat: (p: PositionRow) => void;
  can: Can;
  toast: Toast;
  onClose: () => void;
  /** something was stored but the dialog stays open */
  onPartial: () => void;
  onSaved: () => void;
  onSecret: (s: { name: string; email: string; password: string; isNew: boolean }) => void;
}) {
  const ed = can(user ? 'users:update' : 'users:create');
  const edRole = can('roles:update') && roles.length > 0;
  const [f, setF] = useState({
    full_name: user?.full_name ?? '',
    display_name: user?.display_name ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
    employee_code: user?.employee_code ?? '',
  });
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState<number | null>(user?.role_id ?? null);
  const [gone, setGone] = useState<number[]>([]);
  const [unit, setUnit] = useState<number | null>(null);
  const [seat, setSeat] = useState<number | 'new' | null>(null);
  const [ns, setNs] = useState({ title: '', code: '', level: 4 });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const held = (user?.positions ?? []).filter((p) => !gone.includes(p.user_position_id));
  const unitSeats = seats.filter((s) => s.org_unit_id === unit && !held.some((h) => h.position_id === s.id));
  const picked = seats.find((s) => s.id === seat);

  const fixed = (...k: string[]) => setErr((e) => Object.fromEntries(Object.entries(e).filter(([x]) => !k.includes(x))));

  function pickUnit(id: number | null) {
    fixed('seat');
    setUnit(id);
    setSeat(null);
  }
  function pickSeat(v: string) {
    fixed('seat', 'title', 'code');
    if (v !== 'new') return setSeat(v ? Number(v) : null);
    const base = units.find((u) => u.id === unit)?.code ?? 'POS';
    let n = 1;
    while (seats.some((s) => s.code === `${base}-${n}`)) n++;
    setNs({ title: '', code: `${base}-${n}`, level: 4 });
    setSeat('new');
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!f.full_name.trim()) e.full_name = 'ໃສ່ຊື່ເຕັມ';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) && (!user || user.email || f.email.trim())) e.email = 'ອີເມວບໍ່ຖືກຕ້ອງ';
    if (password && !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/.test(password)) e.password = '8 ຕົວຂຶ້ນໄປ · ມີ A-Z, a-z ແລະ ຕົວເລກ';
    if (unit && !seat) e.seat = 'ເລືອກຕຳແໜ່ງ';
    if (seat === 'new') {
      if (!ns.title.trim()) e.title = 'ໃສ່ຊື່ຕຳແໜ່ງ';
      if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(ns.code)) e.code = 'ໃຊ້ A-Z, 0-9, - ຫຼື _';
      else if (seats.some((s) => s.code === ns.code)) e.code = 'ມີລະຫັດນີ້ແລ້ວ';
    }
    if (!user && !seat && !roleId) e.seat = edRole ? 'ເລືອກພະແນກ ແລະ ຕຳແໜ່ງ ຫຼື ກຳນົດບົດບາດ' : 'ເລືອກພະແນກ ແລະ ຕຳແໜ່ງ';
    setErr(e);
    return !Object.keys(e).length;
  }

  /** The seat to give; a new one is created first and kept selected, so trying again does not create it twice */
  async function seatId() {
    if (seat !== 'new') return seat ?? undefined;
    const { data } = await api.createPosition({ org_unit_id: unit!, code: ns.code, title: ns.title.trim(), level: ns.level });
    onSeat(data);
    setSeat(data.id);
    return data.id;
  }

  async function save() {
    if (!validate()) return;
    setBusy(true);
    try {
      const position_id = ed ? await seatId() : undefined;
      if (!user) {
        const { data } = await api.createUser({
          full_name: f.full_name.trim(),
          email: f.email.trim(),
          display_name: f.display_name.trim() || undefined,
          phone: f.phone.trim() || undefined,
          employee_code: f.employee_code.trim() || undefined,
          password: password || undefined,
          role_id: roleId ?? undefined,
          position_id,
        });
        toast(`ເພີ່ມ ${data.full_name} ແລ້ວ`);
        if (data.temporary_password) onSecret({ name: data.full_name, email: data.email ?? '', password: data.temporary_password, isNew: true });
        return onSaved();
      }
      if (ed) {
        await api.updateUser(user.id, {
          full_name: f.full_name.trim(),
          ...(f.email.trim() ? { email: f.email.trim() } : {}),
          // null clears the value: two people with an empty employee code would clash
          display_name: f.display_name.trim() || null,
          phone: f.phone.trim() || null,
          employee_code: f.employee_code.trim() || null,
        });
        if (position_id) {
          await api.addUserPosition(user.id, position_id);
          setUnit(null);
          setSeat(null);
        }
      }
      if (edRole && roleId !== user.role_id) await api.setUserRole(user.id, roleId);
      for (const id of gone) await closeSeat(id);
      toast('ບັນທຶກແລ້ວ');
      onSaved();
    } catch (e) {
      toast((e as ApiError).message, true);
      if (user) onPartial();
      setBusy(false);
    }
  }

  async function closeSeat(rowId: number) {
    const row = user!.positions.find((p) => p.user_position_id === rowId)!;
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    // given today by mistake: there is no last day to record, so the row goes; otherwise it ends and stays in the history
    if (row.start_date >= today) await api.deleteUserPosition(rowId);
    else await api.endUserPosition(rowId);
    setGone((g) => g.filter((x) => x !== rowId));
  }

  async function account(what: 'active' | 'unlock' | 'reset') {
    const u = user!;
    const ask = {
      active: u.status === 'inactive' ? '' : `ປິດໃຊ້ງານບັນຊີຂອງ ${u.full_name}? ລາວຈະເຂົ້າລະບົບບໍ່ໄດ້ ຈົນກວ່າຈະເປີດຄືນ.`,
      unlock: '',
      reset: `ຕັ້ງລະຫັດຜ່ານໃໝ່ໃຫ້ ${u.full_name}? ລະຫັດເກົ່າຈະໃຊ້ບໍ່ໄດ້ທັນທີ.`,
    }[what];
    if (ask && !window.confirm(ask)) return;
    setBusy(true);
    try {
      if (what === 'active') await api.setUserActive(u.id, u.status === 'inactive');
      if (what === 'unlock') await api.unlockUser(u.id);
      if (what === 'reset') {
        const { data } = await api.resetPassword(u.id);
        if (data.temporary_password) onSecret({ name: u.full_name, email: u.email ?? '', password: data.temporary_password, isNew: false });
      }
      toast('ບັນທຶກແລ້ວ');
      onSaved();
    } catch (e) {
      toast((e as ApiError).message, true);
      setBusy(false);
    }
  }

  const input = (k: keyof typeof f, label: string, max: number, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={'field' + (err[k] ? ' bad' : '')} style={{ flex: '1 1 240px' }}>
      <span>{label}</span>
      <input value={f[k]} maxLength={max} disabled={!ed} autoComplete="off" onChange={(e) => (setF({ ...f, [k]: e.target.value }), fixed(k))} {...props} />
      {err[k] && <div className="ndslot">{err[k]}</div>}
    </label>
  );
  const seatRole = seat === 'new' ? null : (picked?.role ?? null);

  return (
    <Modal
      title={user ? `${ed || edRole ? 'ແກ້ໄຂ' : 'ຂໍ້ມູນ'}: ${user.full_name}` : 'ເພີ່ມຜູ້ໃຊ້'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn sec" onClick={onClose}>
            {ed || edRole ? 'ຍົກເລີກ' : 'ປິດ'}
          </button>
          {(ed || edRole) && (
            <button type="button" className="btn" onClick={save} disabled={busy}>
              {user ? 'ບັນທຶກ' : 'ເພີ່ມຜູ້ໃຊ້'}
            </button>
          )}
        </>
      }
    >
      <div className="row">
        {input('full_name', 'ຊື່ ແລະ ນາມສະກຸນ *', 150, { autoFocus: !user })}
        {input('display_name', 'ຊື່ສັ້ນ (ຕົວຢ່າງ: ທ. ສົມຊາຍ)', 100)}
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        {input('email', 'ອີເມວ (ໃຊ້ເຂົ້າລະບົບ) *', 150, { type: 'email', placeholder: 'name@apb.la' })}
        {input('phone', 'ເບີໂທ', 30)}
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        {input('employee_code', 'ລະຫັດພະນັກງານ', 50)}
        {user ? (
          <div style={{ flex: '1 1 240px' }} />
        ) : (
          <label className={'field' + (err.password ? ' bad' : '')} style={{ flex: '1 1 240px' }}>
            <span>ລະຫັດຜ່ານ (ວ່າງໄວ້ = ລະບົບສ້າງໃຫ້)</span>
            <input type="password" value={password} maxLength={128} autoComplete="new-password" onChange={(e) => (setPassword(e.target.value), fixed('password'))} />
            {err.password && <div className="ndslot">{err.password}</div>}
          </label>
        )}
      </div>

      <div className="rplbl">
        <span>ພະແນກ / ຕຳແໜ່ງ</span>
      </div>
      {held.map((p) => (
        <div className="ruseat" key={p.user_position_id}>
          <span>
            <b>{p.title}</b>
            <small>
              {p.org_unit?.name_lo}
              {p.is_primary && user!.positions.length > 1 && ' · ຕຳແໜ່ງຫຼັກ'}
              {p.is_acting && ' · ຮັກສາການ'}
            </small>
          </span>
          {ed && (
            <button type="button" className="rpx" onClick={() => setGone([...gone, p.user_position_id])} aria-label={`ເອົາ ${p.title} ອອກ`} title="ເອົາອອກ">
              ✕
            </button>
          )}
        </div>
      ))}
      {user && !held.length && !ed && <p className="muted">ບໍ່ມີຕຳແໜ່ງ</p>}
      {ed && (
        <>
          <div className="row">
            <label className="field" style={{ flex: '1 1 240px' }}>
              <span>{held.length ? 'ເພີ່ມຕຳແໜ່ງ · ພະແນກ' : 'ພະແນກ'}</span>
              <select value={unit ?? ''} onChange={(e) => pickUnit(e.target.value ? Number(e.target.value) : null)}>
                <option value="">— ເລືອກ —</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name_lo}
                  </option>
                ))}
              </select>
            </label>
            <label className={'field' + (err.seat ? ' bad' : '')} style={{ flex: '1 1 240px' }}>
              <span>ຕຳແໜ່ງ</span>
              <select value={seat ?? ''} disabled={!unit} onChange={(e) => pickSeat(e.target.value)}>
                <option value="">— ເລືອກ —</option>
                {unitSeats.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} · {s.holders.length ? s.holders.map((h) => h.full_name).join(', ') : 'ວ່າງ'}
                  </option>
                ))}
                {can('users:create') && <option value="new">＋ ສ້າງຕຳແໜ່ງໃໝ່…</option>}
              </select>
              {err.seat && <div className="ndslot">{err.seat}</div>}
            </label>
          </div>
          {seat === 'new' && (
            <div className="rpadd row" style={{ marginTop: 10 }}>
              <label className={'field' + (err.title ? ' bad' : '')} style={{ flex: '2 1 200px' }}>
                <span>ຊື່ຕຳແໜ່ງ *</span>
                <input value={ns.title} maxLength={150} autoFocus onChange={(e) => (setNs({ ...ns, title: e.target.value }), fixed('title'))} />
                {err.title && <div className="ndslot">{err.title}</div>}
              </label>
              <label className={'field' + (err.code ? ' bad' : '')} style={{ flex: '1 1 100px' }}>
                <span>ລະຫັດ *</span>
                <input value={ns.code} maxLength={20} onChange={(e) => (setNs({ ...ns, code: e.target.value.toUpperCase() }), fixed('code'))} />
                {err.code && <div className="ndslot">{err.code}</div>}
              </label>
              <label className="field" style={{ flex: '2 1 220px' }}>
                <span>ລະດັບ</span>
                <select value={ns.level} onChange={(e) => setNs({ ...ns, level: Number(e.target.value) })}>
                  {LEVELS.filter(([l]) => l > 0 || can('roles:update')).map(([l, t]) => (
                    <option key={l} value={l}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </>
      )}

      {roles.length > 0 && (
        <>
          <div className="rplbl">
            <span>ບົດບາດ</span>
          </div>
          <label className="rpck rprl">
            <input type="radio" name="ru-role" checked={roleId === null} disabled={!edRole} onChange={() => setRoleId(null)} />
            <span>
              <b>ຕາມຕຳແໜ່ງ</b>
              <small>
                ໃຊ້ບົດບາດຂອງຕຳແໜ່ງທີ່ຖືຢູ່
                {seatRole ? `: ${seatRole.name}` : user?.role && user.role_from === 'position' && !seat ? `: ${user.role.name}` : ''}
              </small>
            </span>
          </label>
          {roles.map((r) => (
            <label className="rpck rprl" key={r.id}>
              <input type="radio" name="ru-role" checked={roleId === r.id} disabled={!edRole} onChange={() => (setRoleId(r.id), fixed('seat'))} />
              <span>
                <b>{r.name}</b>
                {r.description && <small>{r.description}</small>}
                <PermChips permissions={r.permissions} clearance={r.clearance} />
              </span>
            </label>
          ))}
        </>
      )}

      {user && ed && (
        <>
          <div className="rplbl">
            <span>
              ບັນຊີ <span className={'pill dot ' + STATUS[user.status][1]}>{STATUS[user.status][0]}</span>
            </span>
          </div>
          <div className="row">
            {user.status === 'locked' && (
              <button type="button" className="btn sm sec" disabled={busy} onClick={() => account('unlock')}>
                ປົດລັອກ
              </button>
            )}
            <button type="button" className="btn sm sec" disabled={busy} onClick={() => account('reset')}>
              ຕັ້ງລະຫັດຜ່ານໃໝ່
            </button>
            {!isMe && (
              <button type="button" className={'btn sm ' + (user.status === 'inactive' ? 'sec' : 'danger')} disabled={busy} onClick={() => account('active')}>
                {user.status === 'inactive' ? 'ເປີດໃຊ້ງານຄືນ' : 'ປິດໃຊ້ງານ'}
              </button>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}

/** The API returns a generated password only once, so it stays on screen until closed */
function PasswordModal({ name, email, password, isNew, toast, onClose }: { name: string; email: string; password: string; isNew: boolean; toast: Toast; onClose: () => void }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      toast('ກັອບປີ້ລະຫັດຜ່ານແລ້ວ');
    } catch {
      toast('ກັອບປີ້ບໍ່ໄດ້ · ເລືອກຂໍ້ຄວາມແລ້ວກົດ Ctrl+C', true);
    }
  }
  return (
    <Modal
      title={isNew ? 'ເພີ່ມຜູ້ໃຊ້ແລ້ວ' : 'ລະຫັດຜ່ານໃໝ່'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn sec" onClick={copy}>
            ກັອບປີ້ລະຫັດຜ່ານ
          </button>
          <button type="button" className="btn" onClick={onClose}>
            ປິດ
          </button>
        </>
      }
    >
      <p style={{ marginTop: 0 }}>
        <b>{name}</b> · {email}
      </p>
      <div className="rupw mono">{password}</div>
      <p className="muted">ລະຫັດນີ້ສະແດງພຽງຄັ້ງດຽວ. ສົ່ງໃຫ້ເຈົ້າຂອງບັນຊີກ່ອນປິດໜ້ານີ້.</p>
    </Modal>
  );
}
