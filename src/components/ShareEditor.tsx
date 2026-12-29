import { useState } from 'react';
import type { CreateOptions, Secrecy, Share, SharePerson } from '../types';
import { FilterButton, hasWords, Modal, type FilterValue } from './AdminUi';
import { COLORS } from './CommentFeed';
import { initials, LEVEL_ROLE } from './RouteEditor';
import { allNames, L } from '../i18n';

/** Prototype vbPermOpts */
const PERMS: [Share['permission'], string][] = [
  ['view', L('ເບິ່ງຢ່າງດຽວ')],
  ['comment', L('ຄຳເຫັນ')],
];
const nameOf = (p: SharePerson) => p.display_name || p.full_name;
const seatOf = (p: SharePerson) => [p.title, p.org_unit].filter(Boolean).join(' · ');

/** Prototype pubOk: once sent, everyone may open these */
export const isOpenClass = (s: Secrecy) => s === 'public' || s === 'internal';

/** One line per person: initials, name and seat, and the permission, where they can also be taken out */
function ShareRow({ s, onChange }: { s: Share; onChange: (permission: Share['permission'] | null) => void }) {
  return (
    <li>
      <span className="shav" style={{ background: COLORS[s.user_id % COLORS.length] }} aria-hidden="true">
        {initials(nameOf(s))}
      </span>
      <span className="w">
        <b>{nameOf(s)}</b>
        <small>{seatOf(s)}</small>
      </span>
      <select aria-label={L('ສິດຂອງ {0}', nameOf(s))} value={s.permission} onChange={(e) => onChange(e.target.value === 'remove' ? null : (e.target.value as Share['permission']))}>
        {PERMS.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
        <option value="remove">{L('ເອົາອອກ')}</option>
      </select>
    </li>
  );
}

export interface ShareOwner {
  user_id: number;
  name: string;
  /** seat and department */
  seat: string;
}

/** Who sees this document + ＋ ເພີ່ມຄົນ (prototype ndShareDraw) */
export function ShareEditor({
  shares,
  people,
  owner,
  onChange,
}: {
  shares: Share[];
  people: CreateOptions['share_candidates'];
  /** in the share window: shown as the first person */
  owner?: ShareOwner;
  onChange: (s: Share[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const free = people.filter((p) => !shares.some((s) => s.user_id === p.user_id));
  return (
    <div className="shbox">
      <div className="oph">
        {owner ? <span>{L('ເພີ່ມຄົນໃຫ້ເບິ່ງ ຫຼື ໃຫ້ຄຳເຫັນໃນເອກະສານນີ້')}</span> : <b>{L('👥 ໃຜເຫັນເອກະສານນີ້')}</b>}
        <button type="button" className={owner ? 'btn' : 'btn sm sec'} onClick={() => setAdding(true)}>
          {L('＋ ເພີ່ມຄົນ')}
        </button>
      </div>
      {owner && <h4>{L('{0} ຄົນມີສິດເຂົ້າເຖິງ', shares.length + 1)}</h4>}
      {(owner || shares.length > 0) && (
        <ul className="shlst">
          {owner && (
            <li>
              <span className="shav" style={{ background: COLORS[owner.user_id % COLORS.length] }} aria-hidden="true">
                {initials(owner.name)}
              </span>
              <span className="w">
                <b>{owner.name}</b>
                <small>{owner.seat}</small>
              </span>
              <span className="shown">{L('ເຈົ້າຂອງ')}</span>
            </li>
          )}
          {shares.map((s) => (
            <ShareRow
              key={s.user_id}
              s={s}
              onChange={(permission) => onChange(permission ? shares.map((x) => (x === s ? { ...x, permission } : x)) : shares.filter((x) => x !== s))}
            />
          ))}
        </ul>
      )}
      {adding && (
        <AddPeople
          people={free}
          onClose={() => setAdding(false)}
          onAdd={(list) => {
            onChange([...shares, ...list]);
            setAdding(false);
          }}
        />
      )}
    </div>
  );
}

const deptOf = (p: SharePerson) => p.org_unit ?? L('ບໍ່ມີພະແນກ');
const roleOf = (p: SharePerson) => LEVEL_ROLE[p.level ?? -1] ?? '';

/** Same look as the people list of ແກ້ໄຂຜູ້ອະນຸມັດ, with checkboxes to add several at once */
function AddPeople({ people, onClose, onAdd }: { people: SharePerson[]; onClose: () => void; onAdd: (s: Share[]) => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<number[]>([]);
  const [permission, setPermission] = useState<Share['permission']>('comment');
  const [filter, setFilter] = useState<FilterValue>({});
  const found = people
    .filter((p) => hasWords(allNames(p, 'full_name', 'display_name', 'title', 'org_unit'), q))
    .sort((a, b) => (a.level ?? 9) - (b.level ?? 9));
  const val = (p: SharePerson): Record<string, string> => ({ dept: deptOf(p), role: roleOf(p) });
  const passes = (p: SharePerson, skip?: string) => ['dept', 'role'].every((k) => k === skip || !filter[k]?.length || filter[k].includes(val(p)[k]));
  const list = found.filter((p) => passes(p));
  const options = (k: string) =>
    [...new Set(people.map((p) => val(p)[k]).filter(Boolean))].map((v) => ({ value: v, label: v, count: found.filter((p) => passes(p, k) && val(p)[k] === v).length }));
  const groups = new Map<string, SharePerson[]>();
  list.forEach((p) => groups.set(deptOf(p), [...(groups.get(deptOf(p)) ?? []), p]));
  /** ເລືອກທັງໝົດ works on the people shown, so search and filter narrow it */
  const shown = list.map((p) => p.user_id);
  const ticked = shown.filter((id) => sel.includes(id)).length;
  const allOn = shown.length > 0 && ticked === shown.length;
  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  return (
    <Modal
      title={L('ເພີ່ມຄົນ')}
      icon="👥"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn sec" onClick={onClose}>
            {L('ຍົກເລີກ')}
          </button>
          <button
            type="button"
            className="btn"
            disabled={!sel.length}
            onClick={() => onAdd(people.filter((p) => sel.includes(p.user_id)).map((p) => ({ ...p, permission })))}
          >
            {L('ເພີ່ມທີ່ເລືອກ{0}', sel.length ? ` (${sel.length})` : '')}
          </button>
        </>
      }
    >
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
      <label className="chk shall">
        <input
          type="checkbox"
          checked={allOn}
          disabled={!shown.length}
          ref={(el) => {
            if (el) el.indeterminate = ticked > 0 && !allOn;
          }}
          onChange={() => setSel((s) => (allOn ? s.filter((id) => !shown.includes(id)) : [...new Set([...s, ...shown])]))}
        />
        {L('ເລືອກທັງໝົດ ({0})', shown.length)}
      </label>
      <div className="xrlist shlist" role="group" aria-label={L('ຄົນທີ່ເລືອກໄດ້')}>
        {[...groups].map(([dept, members]) => (
          <div key={dept}>
            <div className="xrgh">{dept}</div>
            {members.map((p) => (
              <label key={p.user_id} className={'xropt' + (sel.includes(p.user_id) ? ' on' : '')}>
                <input type="checkbox" checked={sel.includes(p.user_id)} onChange={() => toggle(p.user_id)} />
                <span className="av" aria-hidden="true">
                  {initials(p.full_name)}
                </span>
                <span className="t">
                  <b>{nameOf(p)}</b>
                  <span>{seatOf(p)}</span>
                </span>
                {roleOf(p) && <span className="pill dot info">{roleOf(p)}</span>}
              </label>
            ))}
          </div>
        ))}
        {!list.length && <div className="xrnone muted">{people.length ? L('ບໍ່ພົບຄົນທີ່ກົງກັບການຄົ້ນຫາ') : L('ເພີ່ມຄົບທຸກຄົນແລ້ວ')}</div>}
      </div>
      <label className="field" style={{ maxWidth: 240 }}>
        <span>{L('ສິດ')}</span>
        <select value={permission} onChange={(e) => setPermission(e.target.value as Share['permission'])}>
          {PERMS.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </Modal>
  );
}

/** ແບ່ງປັນເອກະສານ (Share): changes count only after "save" */
export function ShareDialog({
  docTitle,
  owner,
  initial,
  people,
  ok,
  busy,
  onClose,
  onSave,
}: {
  docTitle: string;
  owner: ShareOwner;
  initial: Share[];
  people: SharePerson[];
  ok: string;
  busy?: boolean;
  onClose: () => void;
  onSave: (s: Share[]) => void;
}) {
  const [shares, setShares] = useState(initial);
  return (
    <Modal
      title={docTitle.trim() ? L('ແບ່ງປັນ “{0}”', docTitle.trim()) : L('ແບ່ງປັນເອກະສານ (Share)')}
      cls="shmod"
      shield={false}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn sec" onClick={onClose}>
            {L('ຍົກເລີກ')}
          </button>
          <button type="button" className="btn" disabled={busy} onClick={() => onSave(shares)}>
            {ok}
          </button>
        </>
      }
    >
      <ShareEditor shares={shares} people={people} owner={owner} onChange={setShares} />
    </Modal>
  );
}
