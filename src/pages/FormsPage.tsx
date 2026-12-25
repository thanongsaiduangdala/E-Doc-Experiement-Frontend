import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api';
import { ScaledA4 } from '../components/A4Page';
import { Fab, hasWords, Modal, SearchBar, type FilterValue } from '../components/AdminUi';
import { TokenTextarea } from '../components/TokenTextarea';
import { GhostStep, RouteEditor, RouteView } from '../components/RouteEditor';
import type { Candidate, ChainStep, FormAccessMode, FormInput, FormRow, OrgUnitRow, PositionRow } from '../types';
import { L, nm } from '../i18n';

type Toast = (m: string, bad?: boolean) => void;

const ACCESS: [FormAccessMode, string][] = [
  ['all', L('ທຸກຄົນ (ໃຊ້ຮ່ວມກັນ)')],
  ['dept', L('ສະເພາະພະແນກ')],
  ['self', L('ສະເພາະຕົນເອງ')],
];
/** Same tokens as the prototype (FM_TOK) */
const TOKENS: [string, string, string][] = [
  ['{User_Name}', L('ຊື່ຜູ້ສ້າງ'), '👤'],
  ['{Position}', L('ຕຳແໜ່ງ'), '💼'],
  ['{Department}', L('ພະແນກ'), '🏢'],
  ['{Current_Date}', L('ວັນທີ'), '📅'],
];
/** The head of the creator's own unit (prototype FM_OWN) */
const OWN: Record<number, string> = { 3: L('ຫົວໜ້າໜ່ວຍ (ພະແນກຂອງຜູ້ສ້າງ)'), 2: L('ຫົວໜ້າພະແນກ (ພະແນກຂອງຜູ້ສ້າງ)') };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const textToHtml = (t: string) => (t ? t.split('\n').map((l) => (l.trim() ? `<p>${esc(l)}</p>` : '<p><br></p>')).join('') : '');

/** Chain as the API stores it: own-unit steps and groups of seats */
const toSteps = (f: FormRow): ChainStep[] =>
  f.chain.map((c) => (c.own_level != null ? { own_level: c.own_level } : { position_ids: c.positions.map((p) => p.id) }));

/** The approver editor works with position ids; "head of the creator's own unit" goes in as minus its level */
const toRoute = (chain: ChainStep[]) => chain.map((c) => (c.own_level != null ? [-c.own_level] : (c.position_ids ?? [])));
const fromRoute = (route: number[][]): ChainStep[] => route.map((s) => (s[0] < 0 ? { own_level: -s[0] } : { position_ids: s }));

const ownSeat = (level: number): Candidate => ({
  position_id: -level,
  code: '',
  title: OWN[level] ?? L('ຫົວໜ້າລະດັບ {0} (ພະແນກຂອງຜູ້ສ້າງ)', level),
  level,
  level_label: null,
  is_c_level: false,
  org_unit: { id: 0, code: '', name_lo: L('ຕາມພະແນກທີ່ສ້າງເອກະສານ'), name_en: null },
  holders: [{ user_id: 0, full_name: L('ຜູ້ຖືຕຳແໜ່ງນີ້ໃນພະແນກທີ່ສ້າງເອກະສານ'), display_name: null, is_acting: false }],
  vacant: false,
});

function accessText(f: FormRow, units: Map<number, OrgUnitRow>) {
  if (f.access.mode === 'all') return L('ທຸກຄົນ');
  if (f.access.mode === 'dept') return L('ພະແນກ: ') + (f.access.org_unit_ids.map((id) => nm(units.get(id)) ?? id).join(', ') || '—');
  return L('ສະເພາະຜູ້ຕັ້ງຄ່າ');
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
    if (!window.confirm(L('ລຶບແບບຟອມ "{0}"?', nm(f)))) return;
    try {
      await api.deleteForm(f.id);
      toast(L('ລຶບແບບຟອມແລ້ວ'));
      load();
      onChanged();
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }

  return (
    <div className="page adm">
      <h1>{L('ແບບຟອມ & ສາຍອະນຸມັດ')}</h1>
      <SearchBar
        q={q}
        onQ={setQ}
        placeholder={L('ຄົ້ນຫາ ຊື່ແບບຟອມ / ຂັ້ນອະນຸມັດ / ຕຳແໜ່ງ…')}
        value={filter}
        onChange={setFilter}
        resultLabel={L('ສະແດງ {0} ແບບຟອມ', list.length)}
        sections={[
          { key: 'st', label: L('ສະຖານະ'), options: [opt('st', 'on', L('ເປີດໃຊ້')), opt('st', 'off', L('ປິດ¦off'))] },
          { key: 'kind', label: L('ສາຍອະນຸມັດ'), options: [opt('kind', 'chain', L('ມີສາຍເລີ່ມຕົ້ນ')), opt('kind', 'none', L('ຜູ້ສ້າງເລືອກເອງ'))] },
          { key: 'acc', label: L('ໃຜໃຊ້ໄດ້'), options: ACCESS.map(([v, l]) => opt('acc', v, l)) },
        ]}
      />
      {forms === null ? (
        <div className="dempty">{L('ກຳລັງໂຫຼດ…')}</div>
      ) : !list.length ? (
        <div className="dempty">{q ? L('ບໍ່ພົບແບບຟອມທີ່ກົງກັບ “{0}”', q) : L('ບໍ່ມີແບບຟອມທີ່ກົງກັບຕົວກັ່ນຕອງ')}</div>
      ) : (
        <div className="rgtcard">
          <table className="rgtbl">
            <thead>
              <tr>
                <th>{L('ແບບຟອມ')}</th>
                <th>{L('ສາຍອະນຸມັດເລີ່ມຕົ້ນ')}</th>
                <th>{L('ອາຍຸການເກັບ')}</th>
                <th>{L('ໃຜໃຊ້ໄດ້')}</th>
                <th>{L('ສະຖານະ')}</th>
                <th>{L('ໃຊ້ຢູ່')}</th>
                <th className="rpact">{L('ຈັດການ')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((f) => (
                <tr key={f.id}>
                  <td className="rpname">
                    <span>
                      <button type="button" className="fmlink" onClick={() => setEdit(f)}>
                        {nm(f)}
                      </button>
                      <small>
                        {f.code}
                        {f.template && L(' · ຂໍ້ຄວາມ v{0}', f.template.version)}
                      </small>
                    </span>
                  </td>
                  <td>
                    <ChainChips chain={f.chain} />
                  </td>
                  <td>{L('{0} ປີ', f.retention_years ?? '—')}</td>
                  <td>
                    <span className={'pill ' + (f.access.mode === 'all' ? 'gray' : 'info')}>{accessText(f, unitMap)}</span>
                  </td>
                  <td>{f.is_active ? <span className="pill ok">{L('ເປີດໃຊ້')}</span> : <span className="pill gray">{L('ປິດ¦off')}</span>}</td>
                  <td className="muted">{L('{0} ເອກະສານ', f.document_count)}</td>
                  <td className="rpact">
                    <button type="button" className="rpbtn" onClick={() => setEdit(f)}>
                      {can('forms:update') ? L('ແກ້ໄຂ') : L('ເບິ່ງ')}
                    </button>{' '}
                    {can('forms:delete') && (
                      <button type="button" className="rpbtn del" onClick={() => remove(f)}>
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
      {can('forms:create') && <Fab label={L('ແບບຟອມໃໝ່')} onClick={() => setEdit('new')} />}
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
  if (!chain.length) return <span className="muted">{L('— ຜູ້ສ້າງເລືອກເອງ')}</span>;
  return (
    <span className="fmchain">
      {chain.map((c, i) => (
        <span key={i}>
          {i > 0 && <span className="fmarrow">→</span>}
          <span className="mxchip">
            {c.own_level != null ? OWN[c.own_level] : c.positions.map((p) => p.title ?? `#${p.id}`).join(' / ')}
            {c.own_level == null && c.positions.length > 1 && <small>{L('ກຸ່ມ · ຄົນໃດຄົນໜຶ່ງອະນຸມັດ')}</small>}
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
    retention_years: form?.retention_years ?? 5,
    is_active: form?.is_active ?? true,
    body: form?.template?.body ?? '',
    chain: form ? toSteps(form) : [],
    access: { mode: form?.access.mode ?? 'all', org_unit_ids: form?.access.org_unit_ids ?? [] },
  });
  const [err, setErr] = useState<{ name?: string }>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof FormInput>(k: K, v: FormInput[K]) => setF((x) => ({ ...x, [k]: v }));

  // ---------- default chain: same editor as the approvers of a document ----------
  const [chainOpen, setChainOpen] = useState(false);
  const cands = useMemo(() => {
    const unit = new Map(units.map((u) => [u.id, u]));
    const own = new Set([3, 2, ...(form?.chain ?? []).flatMap((c) => (c.own_level != null ? [c.own_level] : []))]);
    const seats = positions
      .map((p): Candidate => {
        const u = unit.get(p.org_unit_id);
        return {
          position_id: p.id,
          code: p.code,
          title: p.title,
          level: p.level,
          level_label: null,
          is_c_level: false,
          org_unit: { id: p.org_unit_id, code: u?.code ?? '', name_lo: u?.name_lo ?? `#${p.org_unit_id}`, name_en: u?.name_en ?? null },
          holders: p.holders.map((h) => ({ ...h, display_name: null, is_acting: false })),
          vacant: !p.holders.length,
        };
      })
      .sort((a, b) => a.org_unit.name_lo.localeCompare(b.org_unit.name_lo) || a.level - b.level);
    // seats of the saved chain that this person cannot look up
    const known = new Set(positions.map((p) => p.id));
    const saved = (form?.chain ?? [])
      .flatMap((c) => c.positions)
      .filter((p) => !known.has(p.id))
      .map((p): Candidate => ({
        position_id: p.id,
        code: p.code ?? '',
        title: p.title ?? `#${p.id}`,
        level: p.level ?? 0,
        level_label: null,
        is_c_level: false,
        org_unit: { id: 0, code: '', name_lo: p.org_unit ?? '—', name_en: null },
        holders: [{ user_id: 0, full_name: '—', display_name: null, is_acting: false }],
        vacant: false,
      }));
    return [...[...own].map(ownSeat), ...seats, ...saved];
  }, [positions, units, form]);
  const candMap = useMemo(() => new Map(cands.map((c) => [c.position_id, c])), [cands]);
  /** shown when already in the chain, but not offered as a new step */
  const notOffered = useMemo(() => {
    const ok = new Set(positions.filter((p) => p.is_active && p.level >= 1 && p.level <= 3).map((p) => p.id));
    return cands.filter((c) => c.position_id > 0 && !ok.has(c.position_id)).map((c) => c.position_id);
  }, [cands, positions]);
  const route = toRoute(f.chain);

  async function save() {
    const e: typeof err = {};
    if (!f.name_lo.trim()) e.name = L('ໃສ່ຊື່ແບບຟອມ');
    setErr(e);
    if (e.name) return;
    if (f.access.mode === 'dept' && !f.access.org_unit_ids.length) return toast(L('ເລືອກພະແນກຢ່າງໜ້ອຍ 1 ພະແນກ'), true);
    setBusy(true);
    try {
      const body = { ...f, name_lo: f.name_lo.trim(), retention_years: Math.max(1, Math.min(99, f.retention_years || 1)) };
      if (form) await api.updateForm(form.id, body);
      else await api.createForm(body);
      toast(form ? L('ບັນທຶກແບບຟອມແລ້ວ') : L('ສ້າງແບບຟອມແລ້ວ'));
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
    <>
      <Modal
        wide
        title={form ? (ed ? L('ແກ້ໄຂແບບຟອມ') : L('ແບບຟອມ')) : L('ສ້າງແບບຟອມໃໝ່')}
        onClose={() => !chainOpen && onClose()}
        footer={
          <>
            <span className="muted fmftn">
              {L('{0} · ອາຍຸການເກັບ {1} ປີ', f.chain.length ? L('{0} ຂັ້ນອະນຸມັດ', f.chain.length) : L('ບໍ່ມີສາຍເລີ່ມຕົ້ນ'), f.retention_years || 5)}
            </span>
            <button type="button" className="btn sec" onClick={onClose}>
              {ed ? L('ຍົກເລີກ') : L('ປິດ¦off')}
            </button>
            {ed && (
              <button type="button" className="btn" onClick={save} disabled={busy}>
                {L('✓ ບັນທຶກແບບຟອມ')}
              </button>
            )}
          </>
        }
      >
        <div className="fmgrid">
          <div className="fmcol">
            <section className="fmsec">
              <h4>{L('ຂໍ້ມູນແບບຟອມ')}</h4>
              <div className="row">
                <label className={'field' + (err.name ? ' bad' : '')} style={{ flex: '2 1 220px' }}>
                  <span>{L('ຊື່ແບບຟອມ *')}</span>
                  <input
                    value={f.name_lo}
                    maxLength={150}
                    disabled={!ed}
                    autoFocus={!form}
                    placeholder={L('ເຊັ່ນ: ໃບຂໍລາພັກ')}
                    onChange={(e) => {
                      set('name_lo', e.target.value);
                      setErr({ ...err, name: undefined });
                    }}
                  />
                  {err.name && <div className="ndslot">{err.name}</div>}
                </label>
                <label className="field" style={{ flex: '0 1 140px' }}>
                  <span>{L('ອາຍຸການເກັບ (ປີ) *')}</span>
                  <input type="number" min={1} max={99} value={f.retention_years} disabled={!ed} onChange={(e) => set('retention_years', Number(e.target.value))} />
                </label>
                <label className="field" style={{ flex: '0 1 160px' }}>
                  <span>{L('ສະຖານະ')}</span>
                  <select value={f.is_active ? '1' : '0'} disabled={!ed} onChange={(e) => set('is_active', e.target.value === '1')}>
                    <option value="1">{L('🟢 ເປີດໃຊ້')}</option>
                    <option value="0">{L('⚪ ປິດ (ເຊື່ອງ)')}</option>
                  </select>
                </label>
              </div>
            </section>

            <section className="fmsec">
              <h4>{L('ໃຜໃຊ້ແບບຟອມນີ້ໄດ້')}</h4>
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
                      {nm(u)}
                    </label>
                  ))}
                </div>
              )}
            </section>

            {ed && (
              <section className="fmsec">
                <h4>
                  {L('ຂໍ້ຄວາມເລີ່ມຕົ້ນ')}{' '}<span className="pill gray">{L('ບໍ່ບັງຄັບ')}</span>
                </h4>
                <div className="fmtoks">
                  <span>{L('ກົດເພື່ອໃສ່ຂໍ້ມູນອັດຕະໂນມັດ:')}</span>
                  {TOKENS.map(([t, label, ic]) => (
                    <button key={t} type="button" className="fmtok" title={t} onClick={() => insert(t)}>
                      {ic} {label}
                    </button>
                  ))}
                </div>
                <TokenTextarea
                  className="inp"
                  rows={7}
                  value={f.body}
                  placeholder={L('ເຊັ່ນ: ໃບຂໍລາພັກ\nຜູ້ຂໍ: {User_Name} ({Position}) · {Department}\nວັນທີ: {Current_Date}')}
                  onChange={(e) => set('body', e.target.value)}
                />
                {form && <small className="muted">{L('ແກ້ຂໍ້ຄວາມ = ບັນທຶກເປັນເວີຊັນໃໝ່ (ປັດຈຸບັນ v{0}) · ເອກະສານທີ່ສ້າງແລ້ວບໍ່ປ່ຽນ', form.template?.version ?? 1)}</small>}
              </section>
            )}

            <section className="fmsec">
              <div className="xrvh">
                <h4 style={{ margin: 0 }}>{L('ສາຍອະນຸມັດເລີ່ມຕົ້ນ')}</h4>
                {route.length > 0 && <span className="pill gray">{L('{0} ຂັ້ນ', route.length)}</span>}
                <span className="sp" />
                {ed && (
                  <button type="button" className="btn sm sec" onClick={() => setChainOpen(true)} aria-haspopup="dialog">
                    {L('✎ ແກ້ໄຂສາຍອະນຸມັດ')}
                  </button>
                )}
              </div>
              <RouteView
                route={route}
                cands={candMap}
                empty={
                  ed ? (
                    <button type="button" className="xrview xrvempty" onClick={() => setChainOpen(true)}>
                      <GhostStep title={L('ຍັງບໍ່ມີສາຍເລີ່ມຕົ້ນ')} hint={L('ກົດ “✎ ແກ້ໄຂສາຍອະນຸມັດ” ເພື່ອເພີ່ມ · ຖ້າບໍ່ມີ ຜູ້ສ້າງເອກະສານຈະເລືອກເອງທັງໝົດ')} />
                    </button>
                  ) : (
                    <div className="xrview">
                      <GhostStep title={L('ຍັງບໍ່ມີສາຍເລີ່ມຕົ້ນ')} hint={L('ຜູ້ສ້າງເອກະສານເລືອກຜູ້ອະນຸມັດເອງ')} />
                    </div>
                  )
                }
              />
            </section>
          </div>

          <div className="fmpv">
            <div className="ndmph">
              <b>{L('ຕົວຢ່າງ (A4)')}</b>
              <span className="muted">{L('ຂໍ້ມູນຕົວຢ່າງ')}</span>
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
      {chainOpen && (
        <RouteEditor
          seats
          title={L('ແກ້ໄຂສາຍອະນຸມັດເລີ່ມຕົ້ນ')}
          initial={route}
          candidates={cands}
          excludeIds={notOffered}
          onCancel={() => setChainOpen(false)}
          onSave={(r) => {
            set('chain', fromRoute(r));
            setChainOpen(false);
          }}
        />
      )}
    </>
  );
}
