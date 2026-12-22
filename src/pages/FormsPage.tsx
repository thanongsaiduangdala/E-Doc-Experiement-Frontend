import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api';
import { ScaledA4 } from '../components/A4Page';
import { Fab, hasWords, Modal, SearchBar, type FilterValue } from '../components/AdminUi';
import type { ChainStep, FormAccessMode, FormInput, FormRow, OrgUnitRow, PositionRow } from '../types';

type Toast = (m: string, bad?: boolean) => void;

const ACCESS: [FormAccessMode, string][] = [
  ['all', 'ທຸກຄົນ (ໃຊ້ຮ່ວມກັນ)'],
  ['dept', 'ສະເພາະພະແນກ'],
  ['self', 'ສະເພາະຕົນເອງ'],
];
/** Same tokens as the prototype (FM_TOK) */
const TOKENS: [string, string, string][] = [
  ['{User_Name}', 'ຊື່ຜູ້ສ້າງ', '👤'],
  ['{Position}', 'ຕຳແໜ່ງ', '💼'],
  ['{Department}', 'ພະແນກ', '🏢'],
  ['{Current_Date}', 'ວັນທີ', '📅'],
];
/** The head of the creator's own unit (prototype FM_OWN) */
const OWN: Record<number, string> = { 3: 'ຫົວໜ້າໜ່ວຍ (ພະແນກຂອງຜູ້ສ້າງ)', 2: 'ຫົວໜ້າພະແນກ (ພະແນກຂອງຜູ້ສ້າງ)' };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const textToHtml = (t: string) => (t ? t.split('\n').map((l) => (l.trim() ? `<p>${esc(l)}</p>` : '<p><br></p>')).join('') : '');

/** Chain as the API stores it: own-unit steps and groups of seats */
const toSteps = (f: FormRow): ChainStep[] =>
  f.chain.map((c) => (c.own_level != null ? { own_level: c.own_level } : { position_ids: c.positions.map((p) => p.id) }));

function accessText(f: FormRow, units: Map<number, OrgUnitRow>) {
  if (f.access.mode === 'all') return 'ທຸກຄົນ';
  if (f.access.mode === 'dept') return 'ພະແນກ: ' + (f.access.org_unit_ids.map((id) => units.get(id)?.name_lo ?? id).join(', ') || '—');
  return 'ສະເພາະຜູ້ຕັ້ງຄ່າ';
}

/** ແບບຟອມ & ສາຍອະນຸມັດ (prototype formsHtml): every form with its default approval chain */
export function FormsPage({ can, toast, onChanged }: { can: (p: string) => boolean; toast: Toast; onChanged: () => void }) {
  const [forms, setForms] = useState<FormRow[] | null>(null);
  const [positions, setPositions] = useState<PositionRow[]>([]);
  const [units, setUnits] = useState<OrgUnitRow[]>([]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<FilterValue>({});
  const [edit, setEdit] = useState<FormRow | 'new' | null>(null);

  const load = useCallback(async () => {
    try {
      setForms((await api.forms()).data);
      // the seat and unit lists are only needed by the editor; people without them can still read the forms
      const [p, u] = await Promise.all([api.positions().catch(() => []), api.orgUnits().catch(() => [])]);
      setPositions(p);
      setUnits(u);
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }, [toast]);
  useEffect(() => void load(), [load]);

  const unitMap = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const val = (f: FormRow): Record<string, string> => ({
    st: f.is_active ? 'on' : 'off',
    kind: f.chain.length ? 'chain' : 'none',
    acc: f.access.mode,
  });
  const passes = (f: FormRow, skip?: string) => ['st', 'kind', 'acc'].every((k) => k === skip || !filter[k]?.length || filter[k].includes(val(f)[k]));
  const chainText = (f: FormRow) => f.chain.map((c) => (c.own_level != null ? OWN[c.own_level] : c.positions.map((p) => `${p.title} ${p.org_unit ?? ''}`).join(' '))).join(' ');
  const found = (forms ?? []).filter((f) => hasWords([f.name_lo, f.name_en, f.code, chainText(f)].join(' '), q));
  const list = found.filter((f) => passes(f));
  const opt = (k: string, value: string, label: string) => ({ value, label, count: found.filter((f) => passes(f, k) && val(f)[k] === value).length });

  async function remove(f: FormRow) {
    if (!window.confirm(`ລຶບແບບຟອມ "${f.name_lo}"?`)) return;
    try {
      await api.deleteForm(f.id);
      toast('ລຶບແບບຟອມແລ້ວ');
      load();
      onChanged();
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }

  return (
    <div className="page adm">
      <h1>ແບບຟອມ &amp; ສາຍອະນຸມັດ</h1>
      <SearchBar
        q={q}
        onQ={setQ}
        placeholder="ຄົ້ນຫາ ຊື່ແບບຟອມ / ຂັ້ນອະນຸມັດ / ຕຳແໜ່ງ…"
        value={filter}
        onChange={setFilter}
        resultLabel={`ສະແດງ ${list.length} ແບບຟອມ`}
        sections={[
          { key: 'st', label: 'ສະຖານະ', options: [opt('st', 'on', 'ເປີດໃຊ້'), opt('st', 'off', 'ປິດ')] },
          { key: 'kind', label: 'ສາຍອະນຸມັດ', options: [opt('kind', 'chain', 'ມີສາຍເລີ່ມຕົ້ນ'), opt('kind', 'none', 'ຜູ້ສ້າງເລືອກເອງ')] },
          { key: 'acc', label: 'ໃຜໃຊ້ໄດ້', options: ACCESS.map(([v, l]) => opt('acc', v, l)) },
        ]}
      />
      {forms === null ? (
        <div className="dempty">ກຳລັງໂຫຼດ…</div>
      ) : !list.length ? (
        <div className="dempty">{q ? `ບໍ່ພົບແບບຟອມທີ່ກົງກັບ “${q}”` : 'ບໍ່ມີແບບຟອມທີ່ກົງກັບຕົວກັ່ນຕອງ'}</div>
      ) : (
        <div className="rgtcard">
          <table className="rgtbl">
            <thead>
              <tr>
                <th>ແບບຟອມ</th>
                <th>ສາຍອະນຸມັດເລີ່ມຕົ້ນ</th>
                <th>ອາຍຸການເກັບ</th>
                <th>ໃຜໃຊ້ໄດ້</th>
                <th>ສະຖານະ</th>
                <th>ໃຊ້ຢູ່</th>
                <th className="rpact">ຈັດການ</th>
              </tr>
            </thead>
            <tbody>
              {list.map((f) => (
                <tr key={f.id}>
                  <td className="rpname">
                    <span>
                      <button type="button" className="fmlink" onClick={() => setEdit(f)}>
                        {f.name_lo}
                      </button>
                      <small>
                        {f.code}
                        {f.template && ` · ຂໍ້ຄວາມ v${f.template.version}`}
                      </small>
                    </span>
                  </td>
                  <td>
                    <ChainChips chain={f.chain} />
                  </td>
                  <td>{f.retention_years ?? '—'} ປີ</td>
                  <td>
                    <span className={'pill ' + (f.access.mode === 'all' ? 'gray' : 'info')}>{accessText(f, unitMap)}</span>
                  </td>
                  <td>{f.is_active ? <span className="pill ok">ເປີດໃຊ້</span> : <span className="pill gray">ປິດ</span>}</td>
                  <td className="muted">{f.document_count} ເອກະສານ</td>
                  <td className="rpact">
                    <button type="button" className="rpbtn" onClick={() => setEdit(f)}>
                      {can('forms:update') ? 'ແກ້ໄຂ' : 'ເບິ່ງ'}
                    </button>{' '}
                    {can('forms:delete') && (
                      <button type="button" className="rpbtn del" onClick={() => remove(f)}>
                        ລຶບ
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {can('forms:create') && <Fab label="ແບບຟອມໃໝ່" onClick={() => setEdit('new')} />}
      {edit && (
        <FormModal
          form={edit === 'new' ? null : edit}
          positions={positions}
          units={units}
          can={can}
          toast={toast}
          onClose={() => setEdit(null)}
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

function ChainChips({ chain }: { chain: FormRow['chain'] }) {
  if (!chain.length) return <span className="muted">— ຜູ້ສ້າງເລືອກເອງ</span>;
  return (
    <span className="fmchain">
      {chain.map((c, i) => (
        <span key={i}>
          {i > 0 && <span className="fmarrow">→</span>}
          <span className="mxchip">
            {c.own_level != null ? OWN[c.own_level] : c.positions.map((p) => p.title ?? `#${p.id}`).join(' / ')}
            {c.own_level == null && c.positions.length > 1 && <small>ກຸ່ມ · ຄົນໃດຄົນໜຶ່ງອະນຸມັດ</small>}
          </span>
        </span>
      ))}
    </span>
  );
}

function FormModal({
  form,
  positions,
  units,
  can,
  toast,
  onClose,
  onSaved,
}: {
  form: FormRow | null;
  positions: PositionRow[];
  units: OrgUnitRow[];
  can: (p: string) => boolean;
  toast: Toast;
  onClose: () => void;
  onSaved: () => void;
}) {
  const ed = can(form ? 'forms:update' : 'forms:create');
  const [f, setF] = useState<FormInput>({
    name_lo: form?.name_lo ?? '',
    code: form?.code ?? '',
    retention_years: form?.retention_years ?? 5,
    is_active: form?.is_active ?? true,
    body: form?.template?.body ?? '',
    chain: form ? toSteps(form) : [],
    access: { mode: form?.access.mode ?? 'all', org_unit_ids: form?.access.org_unit_ids ?? [] },
  });
  const [err, setErr] = useState<{ name?: string; code?: string }>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof FormInput>(k: K, v: FormInput[K]) => setF((x) => ({ ...x, [k]: v }));

  const seat = useMemo(() => new Map(positions.map((p) => [p.id, p])), [positions]);
  const unitName = useMemo(() => new Map(units.map((u) => [u.id, u.name_lo])), [units]);
  const holder = (id: number) => seat.get(id)?.holders.map((h) => h.full_name).join(', ') || 'ວ່າງ';
  const seatText = (id: number) => seat.get(id)?.title ?? `#${id}`;

  // ---------- chain editing ----------
  const used = new Set(f.chain.flatMap((c) => c.position_ids ?? []));
  const usedOwn = new Set(f.chain.flatMap((c) => (c.own_level != null ? [c.own_level] : [])));
  const setChain = (c: ChainStep[]) => set('chain', c);
  const move = (i: number, d: number) => {
    const c = [...f.chain];
    [c[i], c[i + d]] = [c[i + d], c[i]];
    setChain(c);
  };
  const addStep = (v: string) => {
    if (!v) return;
    setChain([...f.chain, v.startsWith('@') ? { own_level: Number(v.slice(1)) } : { position_ids: [Number(v)] }]);
  };
  const addToGroup = (i: number, v: string) => {
    if (!v) return;
    setChain(f.chain.map((c, k) => (k === i ? { position_ids: [...(c.position_ids ?? []), Number(v)] } : c)));
  };
  const dropFromGroup = (i: number, id: number) =>
    setChain(f.chain.map((c, k) => (k === i ? { position_ids: (c.position_ids ?? []).filter((x) => x !== id) } : c)).filter((c) => c.own_level != null || c.position_ids?.length));
  const splitGroup = (i: number) =>
    setChain(f.chain.flatMap((c, k) => (k === i ? (c.position_ids ?? []).map((id) => ({ position_ids: [id] })) : [c])));

  const choices = useMemo(() => {
    const byUnit = new Map<number, PositionRow[]>();
    positions
      .filter((p) => p.is_active && p.level >= 1 && p.level <= 3)
      .forEach((p) => byUnit.set(p.org_unit_id, [...(byUnit.get(p.org_unit_id) ?? []), p]));
    return [...byUnit].sort((a, b) => (unitName.get(a[0]) ?? '').localeCompare(unitName.get(b[0]) ?? ''));
  }, [positions, unitName]);
  const seatOptions = (skip: Set<number>) =>
    choices.map(([uid, ps]) => (
      <optgroup key={uid} label={unitName.get(uid) ?? `#${uid}`}>
        {ps
          .filter((p) => !skip.has(p.id))
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.title} · {holder(p.id)}
            </option>
          ))}
      </optgroup>
    ));

  async function save() {
    const e: typeof err = {};
    if (!f.name_lo.trim()) e.name = 'ໃສ່ຊື່ແບບຟອມ';
    if (!form && !/^[A-Za-z0-9_-]{2,10}$/.test((f.code ?? '').trim())) e.code = 'ລະຫັດ 2-10 ຕົວ (A-Z, 0-9)';
    setErr(e);
    if (e.name || e.code) return;
    if (f.access.mode === 'dept' && !f.access.org_unit_ids.length) return toast('ເລືອກພະແນກຢ່າງໜ້ອຍ 1 ພະແນກ', true);
    setBusy(true);
    try {
      const body = { ...f, name_lo: f.name_lo.trim(), retention_years: Math.max(1, Math.min(99, f.retention_years || 1)) };
      if (form) {
        const { code: _code, ...rest } = body;
        await api.updateForm(form.id, rest);
      } else await api.createForm({ ...body, code: body.code!.trim().toUpperCase() });
      toast(form ? 'ບັນທຶກແບບຟອມແລ້ວ' : 'ສ້າງແບບຟອມແລ້ວ');
      onSaved();
    } catch (x) {
      toast((x as ApiError).message, true);
      setBusy(false);
    }
  }

  // sample merge values for the A4 preview (prototype fmSampleHtml)
  const sample = useMemo(() => {
    const today = new Date().toLocaleDateString('en-GB');
    return f.body
      .replaceAll('{User_Name}', 'ນ. ຕົວຢ່າງ ຜູ້ສ້າງ')
      .replaceAll('{Position}', 'ເຈົ້າໜ້າທີ່')
      .replaceAll('{Department}', 'ພະແນກໄອທີ')
      .replaceAll('{Current_Date}', today);
  }, [f.body]);
  const insert = (t: string) => set('body', f.body + (f.body && !f.body.endsWith('\n') && !f.body.endsWith(' ') ? ' ' : '') + t);

  return (
    <Modal
      wide
      title={form ? (ed ? 'ແກ້ໄຂແບບຟອມ' : 'ແບບຟອມ') : 'ສ້າງແບບຟອມໃໝ່'}
      onClose={onClose}
      footer={
        <>
          <span className="muted fmftn">
            {f.chain.length ? `${f.chain.length} ຂັ້ນອະນຸມັດ` : 'ບໍ່ມີສາຍເລີ່ມຕົ້ນ'} · ອາຍຸການເກັບ {f.retention_years || 5} ປີ
          </span>
          <button type="button" className="btn sec" onClick={onClose}>
            {ed ? 'ຍົກເລີກ' : 'ປິດ'}
          </button>
          {ed && (
            <button type="button" className="btn" onClick={save} disabled={busy}>
              ✓ ບັນທຶກແບບຟອມ
            </button>
          )}
        </>
      }
    >
      <div className="fmgrid">
        <div className="fmcol">
          <section className="fmsec">
            <h4>ຂໍ້ມູນແບບຟອມ</h4>
            <div className="row">
              <label className={'field' + (err.name ? ' bad' : '')} style={{ flex: '2 1 220px' }}>
                <span>ຊື່ແບບຟອມ *</span>
                <input
                  value={f.name_lo}
                  maxLength={150}
                  disabled={!ed}
                  autoFocus={!form}
                  placeholder="ເຊັ່ນ: ໃບຂໍລາພັກ"
                  onChange={(e) => {
                    set('name_lo', e.target.value);
                    setErr({ ...err, name: undefined });
                  }}
                />
                {err.name && <div className="ndslot">{err.name}</div>}
              </label>
              {!form && (
                <label className={'field' + (err.code ? ' bad' : '')} style={{ flex: '0 1 130px' }}>
                  <span>ລະຫັດ * (ໃຊ້ໃນເລກທີ)</span>
                  <input value={f.code} maxLength={10} placeholder="LEAVE" onChange={(e) => set('code', e.target.value.toUpperCase())} />
                  {err.code && <div className="ndslot">{err.code}</div>}
                </label>
              )}
              <label className="field" style={{ flex: '0 1 140px' }}>
                <span>ອາຍຸການເກັບ (ປີ) *</span>
                <input type="number" min={1} max={99} value={f.retention_years} disabled={!ed} onChange={(e) => set('retention_years', Number(e.target.value))} />
              </label>
              <label className="field" style={{ flex: '0 1 160px' }}>
                <span>ສະຖານະ</span>
                <select value={f.is_active ? '1' : '0'} disabled={!ed} onChange={(e) => set('is_active', e.target.value === '1')}>
                  <option value="1">🟢 ເປີດໃຊ້</option>
                  <option value="0">⚪ ປິດ (ເຊື່ອງ)</option>
                </select>
              </label>
            </div>
          </section>

          <section className="fmsec">
            <h4>ໃຜໃຊ້ແບບຟອມນີ້ໄດ້</h4>
            <div className="row">
              {ACCESS.map(([v, label]) => (
                <label className="fmacc" key={v}>
                  <input type="radio" name="fm-acc" checked={f.access.mode === v} disabled={!ed} onChange={() => set('access', { ...f.access, mode: v })} /> {label}
                </label>
              ))}
            </div>
            {f.access.mode === 'dept' && (
              <div className="row" style={{ marginTop: 8 }}>
                {units.map((u) => (
                  <label key={u.id} className="fmacc">
                    <input
                      type="checkbox"
                      checked={f.access.org_unit_ids.includes(u.id)}
                      disabled={!ed}
                      onChange={(e) =>
                        set('access', {
                          ...f.access,
                          org_unit_ids: e.target.checked ? [...f.access.org_unit_ids, u.id] : f.access.org_unit_ids.filter((x) => x !== u.id),
                        })
                      }
                    />{' '}
                    {u.name_lo}
                  </label>
                ))}
              </div>
            )}
          </section>

          {ed && (
            <section className="fmsec">
              <h4>
                ຂໍ້ຄວາມເລີ່ມຕົ້ນ <span className="pill gray">ບໍ່ບັງຄັບ</span>
              </h4>
              <div className="fmtoks">
                <span>ກົດເພື່ອໃສ່ຂໍ້ມູນອັດຕະໂນມັດ:</span>
                {TOKENS.map(([t, label, ic]) => (
                  <button key={t} type="button" className="fmtok" title={t} onClick={() => insert(t)}>
                    {ic} {label}
                  </button>
                ))}
              </div>
              <textarea
                className="inp"
                rows={7}
                value={f.body}
                placeholder={'ເຊັ່ນ: ໃບຂໍລາພັກ\nຜູ້ຂໍ: {User_Name} ({Position}) · {Department}\nວັນທີ: {Current_Date}'}
                onChange={(e) => set('body', e.target.value)}
              />
              {form && <small className="muted">ແກ້ຂໍ້ຄວາມ = ບັນທຶກເປັນເວີຊັນໃໝ່ (ປັດຈຸບັນ v{form.template?.version ?? 1}) · ເອກະສານທີ່ສ້າງແລ້ວບໍ່ປ່ຽນ</small>}
            </section>
          )}

          <section className="fmsec">
            <div className="xrvh">
              <h4 style={{ margin: 0 }}>ສາຍອະນຸມັດເລີ່ມຕົ້ນ</h4>
              {f.chain.length > 0 && <span className="pill gray">{f.chain.length} ຂັ້ນ</span>}
            </div>
            <p className="muted fmhint">ຕາມລຳດັບ · ໃສ່ໃນລາຍຊື່ຜູ້ອະນຸມັດອັດຕະໂນມັດເມື່ອເລືອກແບບຟອມນີ້ ແລະ ຜູ້ສ້າງແກ້ໄຂຕໍ່ໄດ້</p>
            {f.chain.length ? (
              <ol className="mxedl">
                {f.chain.map((c, i) => (
                  <li key={i}>
                    <div className="mxedc">
                      <span className="fmn">{i + 1}</span>
                      <div className="fmsteps">
                        {c.own_level != null ? (
                          <span className="mxchip">
                            {OWN[c.own_level]}
                            <small>ຕາມພະແນກທີ່ສ້າງ</small>
                          </span>
                        ) : (
                          <>
                            {(c.position_ids?.length ?? 0) > 1 && <div className="xrgrph">⇉ ກຸ່ມ · ຄົນໃດຄົນໜຶ່ງອະນຸມັດ ກໍ່ຜ່ານ</div>}
                            {c.position_ids?.map((id) => (
                              <span className="mxchip" key={id}>
                                {seatText(id)}
                                <small>
                                  {seat.get(id) ? `${unitName.get(seat.get(id)!.org_unit_id) ?? ''} · ` : ''}
                                  {holder(id)}
                                </small>
                                {ed && (c.position_ids?.length ?? 0) > 1 && (
                                  <button type="button" className="xrib xrx" onClick={() => dropFromGroup(i, id)} aria-label={`ເອົາ ${seatText(id)} ອອກຈາກຂັ້ນ ${i + 1}`}>
                                    ✕
                                  </button>
                                )}
                              </span>
                            ))}
                            {ed && (
                              <select className="fmgsel" value="" aria-label="ເພີ່ມຕຳແໜ່ງໃນຂັ້ນນີ້" onChange={(e) => addToGroup(i, e.target.value)}>
                                <option value="">＋ ລວມກຸ່ມ…</option>
                                {seatOptions(used)}
                              </select>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    {ed && (
                      <span className="mxeda">
                        <button type="button" className="btn sm sec" onClick={() => move(i, -1)} disabled={!i} aria-label="ຂຶ້ນ">
                          ↑
                        </button>
                        <button type="button" className="btn sm sec" onClick={() => move(i, 1)} disabled={i === f.chain.length - 1} aria-label="ລົງ">
                          ↓
                        </button>
                        {(c.position_ids?.length ?? 0) > 1 && (
                          <button type="button" className="btn sm sec" onClick={() => splitGroup(i)}>
                            ແຍກກຸ່ມ
                          </button>
                        )}
                        <button type="button" className="btn sm sec" onClick={() => setChain(f.chain.filter((_, k) => k !== i))}>
                          ລຶບຂັ້ນ
                        </button>
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted" style={{ margin: '8px 0' }}>
                ຍັງບໍ່ມີຂັ້ນ · ຜູ້ສ້າງຈະເລືອກຜູ້ອະນຸມັດເອງທັງໝົດ
              </p>
            )}
            {ed && (
              <select className="inp fmadd" value="" aria-label="ເພີ່ມຂັ້ນອະນຸມັດ" onChange={(e) => addStep(e.target.value)}>
                <option value="">ເພີ່ມຂັ້ນ: ເລືອກຕຳແໜ່ງ…</option>
                <optgroup label="ຕາມພະແນກທີ່ສ້າງເອກະສານ">
                  {([3, 2] as const)
                    .filter((l) => !usedOwn.has(l))
                    .map((l) => (
                      <option key={l} value={`@${l}`}>
                        {OWN[l]}
                      </option>
                    ))}
                </optgroup>
                {seatOptions(used)}
              </select>
            )}
          </section>
        </div>

        <div className="fmpv">
          <div className="ndmph">
            <b>ຕົວຢ່າງ (A4)</b>
            <span className="muted">ຂໍ້ມູນຕົວຢ່າງ</span>
          </div>
          <ScaledA4
            v={{
              title: f.name_lo.trim() || '(ຊື່ແບບຟອມ)',
              bodyHtml: textToHtml(sample),
              docNo: `APB/IT/${new Date().getFullYear()}/0000`,
              date: new Date().toLocaleDateString('en-GB'),
              position: 'ເຈົ້າໜ້າທີ່',
              userName: 'ນ. ຕົວຢ່າງ ຜູ້ສ້າງ',
              watermark: 'ຕົວຢ່າງ',
            }}
            maxHeight={620}
          />
        </div>
      </div>
    </Modal>
  );
}
