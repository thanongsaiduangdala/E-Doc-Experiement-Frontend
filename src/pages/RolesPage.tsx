import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api';
import { CLEARANCE, Fab, hasWords, Modal, PermChips, SearchBar, Shield, toMatrix, type FilterValue } from '../components/AdminUi';
import type { PermissionRow, Role, RoleInput } from '../types';
import { L, lang, pick } from '../i18n';

type Toast = (m: string, bad?: boolean) => void;
const NEW = '__new__';

/** "docs export" → "docs-export": the key the API stores (lower case, max 30) */
const slug = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
    .replace(/-+$/, '');

/** ບົດບາດ ແລະ ສິດ (prototype rolesCard('perms')) */
export function RolesPage({ can, toast, onChanged }: { can: (p: string) => boolean; toast: Toast; onChanged: () => void }) {
  const [roles, setRoles] = useState<Role[] | null>(null);
  const [perms, setPerms] = useState<PermissionRow[]>([]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<FilterValue>({});
  const [edit, setEdit] = useState<Role | 'new' | null>(null);

  const load = useCallback(async () => {
    try {
      const [r, p] = await Promise.all([api.roles(), api.permissions()]);
      setRoles(r.data);
      setPerms(p.data);
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }, [toast]);
  useEffect(() => void load(), [load]);

  const val = (r: Role): Record<string, string> => ({ type: r.is_system ? 'sys' : 'own', mfa: r.mfa_required ? 'on' : 'off' });
  const passes = (r: Role, skip?: string) => ['type', 'mfa'].every((k) => k === skip || !filter[k]?.length || filter[k].includes(val(r)[k]));
  const found = (roles ?? []).filter((r) => hasWords([r.name, L(r.name), L(r.description ?? ''), r.code, r.description, ...r.permissions].join(' '), q));
  const list = found.filter((r) => passes(r));
  const opt = (k: string, value: string, label: string) => ({ value, label, count: found.filter((r) => passes(r, k) && val(r)[k] === value).length });

  async function remove(r: Role) {
    if (r.user_count) return toast(L('ມີຜູ້ໃຊ້ {0} ຄົນໃຊ້ບົດບາດນີ້ · ປ່ຽນບົດບາດໃຫ້ເຂົາກ່ອນ ແລ້ວຈຶ່ງລຶບ', r.user_count), true);
    if (!window.confirm(L('ລຶບບົດບາດ "{0}"?', L(r.name)))) return;
    try {
      await api.deleteRole(r.id);
      toast(L('ລຶບບົດບາດແລ້ວ'));
      load();
      onChanged();
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }

  return (
    <div className="page adm">
      <h1>{L('ບົດບາດ ແລະ ສິດ')}</h1>
      <SearchBar
        q={q}
        onQ={setQ}
        placeholder={L('ຄົ້ນຫາ ຊື່ບົດບາດ / ສິດ…')}
        value={filter}
        onChange={setFilter}
        resultLabel={L('ສະແດງ {0} ບົດບາດ', list.length)}
        sections={[
          { key: 'type', label: L('ປະເພດ'), options: [opt('type', 'sys', L('ບົດບາດລະບົບ')), opt('type', 'own', L('ກຳນົດເອງ'))] },
          { key: 'mfa', label: 'MFA', options: [opt('mfa', 'on', L('ຕ້ອງ MFA')), opt('mfa', 'off', L('ບໍ່ຕ້ອງ MFA'))] },
        ]}
      />
      {roles === null ? (
        <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>
      ) : !list.length ? (
        <div className="dempty">{L('ບໍ່ພົບບົດບາດ')}</div>
      ) : (
        <div className="rgtcard">
          <table className="rgtbl">
            <thead>
              <tr>
                <th>{L('ບົດບາດ')}</th>
                <th>{L('ປະເພດ')}</th>
                <th>{L('ສິດ (Permissions)')}</th>
                <th>{L('ຜູ້ໃຊ້')}</th>
                <th className="rpact">{L('ຈັດການ')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td className="rpname">
                    <Shield /> <b>{L(r.name)}</b>
                    <small>
                      ID: {r.code}
                      {r.description && ` · ${L(r.description)}`}
                    </small>
                    {r.mfa_required && <small className="rpmfa">{L('🔐 ຕ້ອງ MFA')}</small>}
                  </td>
                  <td>{r.is_system ? <span className="rpsys">{L('🔒 ບົດບາດລະບົບ')}</span> : <span className="rpcus">{L('ກຳນົດເອງ')}</span>}</td>
                  <td>
                    <PermChips permissions={r.permissions} clearance={r.clearance} />
                  </td>
                  <td className="rpcnt">{L('{0} ຄົນ', r.user_count)}</td>
                  <td className="rpact">
                    <button type="button" className="rpbtn" onClick={() => setEdit(r)}>
                      {can('roles:update') ? L('ແກ້ໄຂ') : L('ເບິ່ງ')}
                    </button>{' '}
                    {can('roles:delete') && !r.is_system && (
                      <button type="button" className="rpbtn del" onClick={() => remove(r)}>
                        {L('ລຶບ')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {can('roles:create') && <Fab label={L('ສ້າງບົດບາດໃໝ່')} onClick={() => setEdit('new')} />}
      {edit && (
        <RoleModal
          role={edit === 'new' ? null : edit}
          perms={perms}
          setPerms={setPerms}
          can={can}
          toast={toast}
          onClose={() => {
            setEdit(null);
            load(); // permissions may have been added or removed even when the role was not saved
          }}
          onSaved={() => {
            setEdit(null);
            load();
            onChanged();
          }}
        />
      )}
    </div>
  );
}

function RoleModal({
  role,
  perms,
  setPerms,
  can,
  toast,
  onClose,
  onSaved,
}: {
  role: Role | null;
  perms: PermissionRow[];
  setPerms: React.Dispatch<React.SetStateAction<PermissionRow[]>>;
  can: (p: string) => boolean;
  toast: Toast;
  onClose: () => void;
  onSaved: () => void;
}) {
  const ed = can(role ? 'roles:update' : 'roles:create');
  const [f, setF] = useState<RoleInput>({
    name: role?.name ?? '',
    description: role?.description ?? '',
    clearance: role?.clearance ?? 1,
    mfa_required: role?.mfa_required ?? false,
    permissions: role?.permissions ?? ['docs:read'],
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const mx = useMemo(() => toMatrix(perms), [perms]);
  const custom = perms.filter((p) => !p.is_system);
  const on = new Set(f.permissions);
  const setOn = (keys: string[], v: boolean) =>
    setF((x) => ({ ...x, permissions: v ? [...new Set([...x.permissions, ...keys])] : x.permissions.filter((k) => !keys.includes(k)) }));

  async function save() {
    if (!f.name.trim()) return setErr(L('ໃສ່ຊື່ບົດບາດ'));
    setBusy(true);
    try {
      const body = { ...f, name: f.name.trim(), description: f.description.trim() };
      if (role) await api.updateRole(role.id, body);
      else await api.createRole(body);
      toast(role ? L('ບັນທຶກບົດບາດແລ້ວ') : L('ສ້າງບົດບາດແລ້ວ'));
      onSaved();
    } catch (e) {
      toast((e as ApiError).message, true);
      setBusy(false);
    }
  }

  async function removePerm(p: PermissionRow) {
    if (!window.confirm(L('ລຶບສິດ "{0} · {1}" ອອກຈາກລະບົບ? ທຸກບົດບາດທີ່ມີສິດນີ້ຈະເສຍສິດນີ້ທັນທີ.', pick(p.module_name_lo, p.module_name_en), pick(p.action_name_lo, p.action_name_en)))) return;
    try {
      await api.deletePermission(p.id);
      setPerms((x) => x.filter((y) => y.id !== p.id));
      setOn([p.key], false);
      toast(L('ລຶບສິດແລ້ວ'));
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }

  return (
    <Modal
      wide
      title={role ? (ed ? L('ແກ້ໄຂບົດບາດ') : L('ບົດບາດ')) : L('ສ້າງບົດບາດໃໝ່')}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn sec" onClick={onClose}>
            {ed ? L('ຍົກເລີກ') : L('ປິດ')}
          </button>
          {ed && (
            <button type="button" className="btn" onClick={save} disabled={busy}>
              {L('ບັນທຶກ')}
            </button>
          )}
        </>
      }
    >
      <div className="row">
        <label className={'field' + (err ? ' bad' : '')} style={{ flex: '1 1 240px' }}>
          <span>{L('ຊື່ບົດບາດ * (ຕົວຢ່າງ: ເລຂາພະແນກ)')}</span>
          <input
            value={f.name}
            maxLength={100}
            disabled={!ed}
            autoFocus={!role}
            onChange={(e) => {
              setF({ ...f, name: e.target.value });
              setErr('');
            }}
          />
          {err && <div className="ndslot">{err}</div>}
        </label>
        <label className="field" style={{ flex: '2 1 300px' }}>
          <span>{L('ຄຳອະທິບາຍ')}</span>
          <input value={f.description} maxLength={300} disabled={!ed} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </label>
      </div>

      <div className="rplbl">
        <span>{L('ກຳນົດສິດການເຂົ້າເຖິງແຕ່ລະໂມດູນ (Permissions)')}</span>
        {ed && can('roles:create') && !adding && (
          <button type="button" className="btn sm sec" onClick={() => setAdding(true)}>
            {L('＋ ເພີ່ມສິດໃໝ່')}
          </button>
        )}
      </div>
      {adding && (
        <PermissionForm
          perms={perms}
          toast={toast}
          onCancel={() => setAdding(false)}
          onAdded={(p) => {
            setPerms((x) => [...x, p]);
            setOn([p.key], true);
            setAdding(false);
          }}
        />
      )}
      <div className="rpmx">
        <table className="rpt rpm">
          <thead>
            <tr>
              <th>{L('ໂມດູນ')}</th>
              {mx.actions.map((a) => (
                <th key={a.key}>
                  {pick(a.lo, a.en)}
                  {lang === 'lo' && <small>({a.en})</small>}
                </th>
              ))}
              <th>{L('ທັງໝົດ')}</th>
            </tr>
          </thead>
          <tbody>
            {mx.modules.map((m) => {
              const keys = mx.actions.map((a) => `${m.key}:${a.key}`).filter((k) => mx.has.has(k));
              const allOn = keys.every((k) => on.has(k));
              return (
                <tr key={m.key}>
                  <td>
                    <b>{pick(m.lo, m.en)}</b>
                    {lang === 'lo' && <small>({m.en})</small>}
                  </td>
                  {mx.actions.map((a) => {
                    const k = `${m.key}:${a.key}`;
                    return mx.has.has(k) ? (
                      <td key={k}>
                        <input
                          type="checkbox"
                          aria-label={`${pick(m.lo, m.en)} · ${pick(a.lo, a.en)}`}
                          checked={on.has(k)}
                          disabled={!ed}
                          onChange={(e) => setOn([k], e.target.checked)}
                        />
                      </td>
                    ) : (
                      <td key={k} className="rpna">
                        —
                      </td>
                    );
                  })}
                  <td className="rpall">
                    <input type="checkbox" aria-label={L('ທັງໝົດ {0}', pick(m.lo, m.en))} checked={allOn} disabled={!ed} onChange={() => setOn(keys, !allOn)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {custom.length > 0 && can('roles:delete') && (
        <div className="rpcustom">
          <span className="muted">{L('ສິດທີ່ເພີ່ມເອງ:')}</span>
          {custom.map((p) => (
            <span className="rpchip" key={p.id}>
              {pick(p.module_name_lo, p.module_name_en)} · {pick(p.action_name_lo, p.action_name_en)}
              <button type="button" onClick={() => removePerm(p)} aria-label={L('ລຶບສິດ {0} · {1}', pick(p.module_name_lo, p.module_name_en), pick(p.action_name_lo, p.action_name_en))} title={L('ລຶບສິດນີ້')}>
                ✕
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="row" style={{ marginTop: 14, alignItems: 'flex-end' }}>
        <label className="field" style={{ flex: '0 1 260px' }}>
          <span>{L('ຊັ້ນຄວາມລັບສູງສຸດທີ່ເບິ່ງໄດ້')}</span>
          <select value={f.clearance} disabled={!ed} onChange={(e) => setF({ ...f, clearance: Number(e.target.value) })}>
            {CLEARANCE.map((c, i) => (
              <option key={c} value={i}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="rpck" style={{ paddingBottom: 8 }}>
          <input type="checkbox" checked={f.mfa_required} disabled={!ed} onChange={(e) => setF({ ...f, mfa_required: e.target.checked })} />
          <span>
            <b>{L('ຕ້ອງການຢືນຢັນຕົວຕົນສອງຊັ້ນ (MFA Required)')}</b>{' '}{L('ສຳລັບບົດບາດນີ້')}
          </span>
        </label>
      </div>
    </Modal>
  );
}

/** Adds one module × action pair to the matrix. Pick existing names, or type new ones. */
function PermissionForm({
  perms,
  toast,
  onCancel,
  onAdded,
}: {
  perms: PermissionRow[];
  toast: Toast;
  onCancel: () => void;
  onAdded: (p: PermissionRow) => void;
}) {
  const mx = useMemo(() => toMatrix(perms), [perms]);
  const [mod, setMod] = useState(NEW);
  const [act, setAct] = useState('read');
  const [m, setM] = useState({ lo: '', en: '' });
  const [a, setA] = useState({ lo: '', en: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function add() {
    const module = mod === NEW ? { key: slug(m.en), lo: m.lo.trim(), en: m.en.trim() } : mx.modules.find((x) => x.key === mod)!;
    const action = act === NEW ? { key: slug(a.en), lo: a.lo.trim(), en: a.en.trim() } : mx.actions.find((x) => x.key === act)!;
    if (!module.lo || !action.lo) return setErr(L('ໃສ່ຊື່ພາສາລາວ'));
    if (!module.key || !action.key) return setErr(L('ໃສ່ຊື່ພາສາອັງກິດ (ໃຊ້ເປັນລະຫັດສິດ)'));
    if (mx.has.has(`${module.key}:${action.key}`)) return setErr(L('ມີສິດ {0}:{1} ແລ້ວ', module.key, action.key));
    setBusy(true);
    try {
      const { data } = await api.createPermission({
        module: module.key,
        action: action.key,
        module_name_lo: module.lo,
        module_name_en: module.en,
        action_name_lo: action.lo,
        action_name_en: action.en,
      });
      toast(L('ເພີ່ມສິດ {0} ແລ້ວ', data.key));
      onAdded(data);
    } catch (e) {
      setErr((e as ApiError).message);
      setBusy(false);
    }
  }

  const names = (label: string, v: { lo: string; en: string }, set: (v: { lo: string; en: string }) => void) => (
    <div className="row" style={{ marginTop: 8 }}>
      <label className="field">
        <span>{L('{0} · ລາວ *', label)}</span>
        <input value={v.lo} maxLength={100} onChange={(e) => set({ ...v, lo: e.target.value })} />
      </label>
      <label className="field">
        <span>{label} · English *</span>
        <input value={v.en} maxLength={100} onChange={(e) => set({ ...v, en: e.target.value })} />
      </label>
    </div>
  );

  return (
    <div className="rpadd">
      <div className="row">
        <div style={{ flex: '1 1 320px' }}>
          <label className="field">
            <span>{L('ໂມດູນ')}</span>
            <select value={mod} onChange={(e) => setMod(e.target.value)}>
              <option value={NEW}>{L('＋ ໂມດູນໃໝ່…')}</option>
              {mx.modules.map((x) => (
                <option key={x.key} value={x.key}>
                  {pick(`${x.lo} (${x.en})`, x.en)}
                </option>
              ))}
            </select>
          </label>
          {mod === NEW && names(L('ຊື່ໂມດູນ'), m, setM)}
        </div>
        <div style={{ flex: '1 1 320px' }}>
          <label className="field">
            <span>{L('ສິດ')}</span>
            <select value={act} onChange={(e) => setAct(e.target.value)}>
              <option value={NEW}>{L('＋ ສິດໃໝ່…')}</option>
              {mx.actions.map((x) => (
                <option key={x.key} value={x.key}>
                  {pick(`${x.lo} (${x.en})`, x.en)}
                </option>
              ))}
            </select>
          </label>
          {act === NEW && names(L('ຊື່ສິດ'), a, setA)}
        </div>
      </div>
      <div className="rpaddf">
        <span className={err ? 'errt' : 'muted'}>{err || L('ສິດໃໝ່ຈະມີຜົນເມື່ອໜ້າວຽກ ຫຼື API ທີ່ກ່ຽວຂ້ອງກວດສິດນີ້.')}</span>
        <button type="button" className="btn sm sec" onClick={onCancel}>
          {L('ຍົກເລີກ')}
        </button>
        <button type="button" className="btn sm" onClick={add} disabled={busy}>
          {L('ເພີ່ມສິດ')}
        </button>
      </div>
    </div>
  );
}
