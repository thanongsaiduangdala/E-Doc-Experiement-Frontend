import { useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { A4Page, ScaledA4, type PageValues } from '../components/A4Page';
import { DEFAULT_LAYOUT, EditorRibbon, Ruler, ZoomBar } from '../components/EditorRibbon';
import { EditorComments } from '../components/EditorComments';
import { RouteEditor, RouteView } from '../components/RouteEditor';
import { ReferenceEditor } from '../components/DocPicker';
import { isOpenClass, ShareDialog, ShareEditor } from '../components/ShareEditor';
import type { CreateOptions, DocumentView, Draft, Folder, Preview, Secrecy } from '../types';
import { L, nm, skippedText, holderInLao, inLao } from '../i18n';

/** Same three steps as the prototype (ND_STEPS) */
const ND_STEPS = [L('ຂໍ້ມູນເອກະສານ'), L('ເນື້ອໃນ'), L('ຢືນຢັນ ແລະ ສົ່ງ')];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const textToHtml = (t: string) => (t ? t.split('\n').map((l) => (l.trim() ? `<p>${esc(l)}</p>` : '<p><br></p>')).join('') : '');

type Errors = Partial<Record<'title' | 'route' | 'code' | 'unit', string>>;

function initialDraft(o: CreateOptions, doc?: DocumentView, folder?: number | null): Draft {
  if (doc) {
    return {
      id: doc.id,
      document_type_id: doc.document_type!.id,
      position_id: doc.created_position?.id ?? null,
      org_unit_id: doc.org_unit?.id ?? null,
      title: doc.title,
      secrecy: doc.secrecy,
      access_code: '',
      doc_level: doc.doc_level,
      is_urgent: doc.is_urgent,
      folder_id: doc.folder?.id ?? null,
      content: doc.current_version?.content ?? '',
      route: (doc.route ?? []).map((s) => s.seats.map((x) => x.position_id)),
      shares: doc.shares ?? [],
      references: doc.references ?? [],
      layout: (doc.form_data?.layout as Draft['layout']) ?? DEFAULT_LAYOUT,
    };
  }
  const type = o.document_types[0];
  const seat = o.positions.find((p) => p.id === o.author.default_position_id) ?? o.positions[0];
  return {
    document_type_id: type?.id ?? 0,
    position_id: seat?.id ?? null,
    org_unit_id: seat?.org_unit.id ?? o.org_units[0]?.id ?? null,
    title: '',
    secrecy: type?.secrecy ?? 'internal',
    access_code: '',
    doc_level: 4,
    is_urgent: false,
    folder_id: folder ?? null,
    content: '',
    route: [],
    shares: [],
    references: [],
    layout: DEFAULT_LAYOUT,
  };
}

export function CreateDocument({
  opts,
  editing,
  folder,
  onClose,
  toast,
}: {
  opts: CreateOptions;
  editing?: DocumentView;
  /** where a new document is kept: the folder it was started from */
  folder?: number | null;
  onClose: (changed: boolean) => void;
  toast: (msg: string, bad?: boolean) => void;
}) {
  const [d, setD] = useState<Draft>(() => initialDraft(opts, editing, folder));
  // editing goes straight to the A4 page; ⚙ ເປີດຟອມ ຂັ້ນ 1 there leads back to the form
  const [step, setStep] = useState(editing ? 2 : 1);
  const [pv, setPv] = useState<Preview | null>(null);
  const [errs, setErrs] = useState<Errors>({});
  const [routeOpen, setRouteOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  /** the saved document already has an access code, so it need not be typed again */
  const [hasCode, setHasCode] = useState(!!editing?.has_access_code);
  const [busy, setBusy] = useState(false);
  const [folders, setFolders] = useState<Folder[]>(opts.folders);
  const [newFolder, setNewFolder] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);
  const [zoom, setZoom] = useState(100);
  /** 100% fits the page to the window, at most 1.25 × its real size (prototype) */
  const canvas = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const [saves, setSaves] = useState(0);
  const [fit, setFit] = useState(1);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const measure = () => setFit(Math.min(1.25, (el.clientWidth - 16) / 794));
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [step]);
  const bodyTouched = useRef(!!editing);
  const tplFor = useRef<number | null>(editing ? editing.document_type!.id : null);
  /** The chain we filled in from the form. Replaced when the form changes, unless the creator edited it */
  const routeAuto = useRef<string | null>(editing ? JSON.stringify(editing.route ?? []) : null);

  const type = opts.document_types.find((t) => t.id === d.document_type_id)!;
  const seat = opts.positions.find((p) => p.id === d.position_id) ?? null;
  const unit = opts.org_units.find((u) => u.id === d.org_unit_id) ?? seat?.org_unit ?? null;
  const canPickUnit = !editing && (!seat || seat.can_pick_unit);
  const secInfo = opts.secrecy_levels.find((s) => s.value === d.secrecy)!;
  const cands = useMemo(() => new Map(opts.approver_candidates.map((c) => [c.position_id, c])), [opts.approver_candidates]);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  // Peek at the number and the filled template whenever the form, seat or department changes
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      api
        .preview({ document_type_id: d.document_type_id, position_id: d.position_id, org_unit_id: d.org_unit_id })
        .then(({ data }) => {
          if (!alive) return;
          setPv(data);
          // prototype: the form brings its default approval chain; the creator can still change it
          if (!editing) {
            const next = JSON.stringify(data.suggested_route);
            setD((x) => {
              const untouched = !x.route.length || JSON.stringify(x.route) === routeAuto.current;
              if (!untouched) return x;
              routeAuto.current = next;
              return { ...x, route: data.suggested_route };
            });
            if (data.route_skipped.length) toast(L('ຂ້າມຂັ້ນ: ') + data.route_skipped.map(skippedText).join(' · '));
          }
          // prototype: switching ແບບຟອມ loads that form's text, unless you already typed your own
          if (!bodyTouched.current || tplFor.current !== d.document_type_id) {
            if (!bodyTouched.current) setD((x) => ({ ...x, content: textToHtml(data.body) }));
            tplFor.current = d.document_type_id;
          }
        })
        .catch((e: ApiError) => alive && toast(e.message, true));
    }, 150);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [d.document_type_id, d.position_id, d.org_unit_id, toast]);

  const docNo = editing?.doc_number ?? pv?.doc_number_preview ?? '';
  const page: PageValues = {
    title: d.title || 'ຫົວເລື່ອງເອກະສານ',
    bodyHtml: d.content,
    docNo,
    date: pv?.merge_values.Current_Date ?? '',
    position: (seat && inLao(seat, 'title')) ?? unit?.name_lo ?? '',
    userName: inLao(opts.author, 'full_name'),
    watermark: 'ຮ່າງ',
    layout: d.layout,
    signers: d.route.flat().flatMap((id) => {
      const c = cands.get(id);
      return c ? [{ title: inLao(c, 'title'), name: holderInLao(c.holders[0]) }] : [];
    }),
  };

  function validate(forSubmit: boolean): boolean {
    const e: Errors = {};
    if (!d.title.trim()) e.title = L('ໃສ່ຫົວເລື່ອງກ່ອນ');
    if (secInfo?.needs_access_code && !d.access_code && !hasCode) e.code = L('ຕັ້ງລະຫັດ 4–12 ຕົວ');
    else if (secInfo?.needs_access_code && d.access_code && (d.access_code.length < 4 || d.access_code.length > 12)) e.code = L('ລະຫັດ 4–12 ຕົວ');
    if (!unit) e.unit = L('ເລືອກພະແນກ');
    if (forSubmit && !d.route.length) e.route = L('ເລືອກຜູ້ອະນຸມັດຢ່າງໜ້ອຍ 1 ຄົນ');
    setErrs(e);
    return !Object.keys(e).length;
  }

  function goto(n: number) {
    if (n > 1 && !validate(true)) {
      setStep(1);
      return;
    }
    setStep(n);
  }

  async function save(submit: boolean) {
    if (!validate(submit)) {
      setStep(1);
      return false;
    }
    setBusy(true);
    try {
      let doc: DocumentView;
      let msg: string;
      if (d.id) {
        ({ data: doc, message: msg } = await api.update(d.id, d));
        if (submit) ({ data: doc, message: msg } = await api.submit(d.id));
      } else {
        ({ data: doc, message: msg } = await api.create(d, submit));
      }
      setChanged(true);
      setHasCode(doc.has_access_code);
      setSaves((n) => n + 1);
      if (submit) {
        toast(L('✓ {0} · ເລກທີ {1}', msg, doc.doc_number));
        onClose(true);
      } else {
        setD((x) => ({ ...x, id: doc.id, access_code: '' }));
        toast(`✓ ${msg} · ${doc.current_version?.version_label}`);
      }
      return true;
    } catch (e) {
      toast((e as ApiError).message, true);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addFolder() {
    const name = (newFolder ?? '').trim();
    if (!name) return;
    try {
      const { data } = await api.createFolder(name);
      setFolders((f) => [...f, data]);
      set('folder_id', data.id);
      setNewFolder(null);
    } catch (e) {
      toast((e as ApiError).message, true);
    }
  }

  const stepper = (
    <div className="wz">
      {ND_STEPS.map((t, i) => (
        <button type="button" key={t} className={'wzs' + (step === i + 1 ? ' on' : step > i + 1 ? ' done' : '')} onClick={() => goto(i + 1)}>
          <b>{step > i + 1 ? '✓' : i + 1}</b>
          <span>{t}</span>
        </button>
      ))}
    </div>
  );
  const noChip = (
    <span className="ndnochip" title={L('ເລກທີເອກະສານ · ລະບົບອອກໃຫ້ອັດຕະໂນມັດເມື່ອສົ່ງອະນຸມັດ')}>
      {L('ເລກທີ')}{' '}<span className="mono">{docNo}</span> {!editing?.doc_number && L('(ຍັງບໍ່ອອກເລກ)')}
    </span>
  );
  const close = () => onClose(changed);
  const folderName = d.folder_id ? (nm(folders.find((f) => f.id === d.folder_id)) ?? '') : L('ທົ່ວໄປ');

  // prototype ndWhoPlace: under ຊັ້ນຄວາມລັບ for Confidential / Restricted, inside ເພີ່ມເຕີມ otherwise
  const shareBox = <ShareEditor shares={d.shares} people={opts.share_candidates} onChange={(s) => set('shares', s)} />;

  // ------------------------------------------------------------ step 1 · ຂໍ້ມູນເອກະສານ
  const step1 = (
    <div className="ndmo">
      <div className="ndmd" role="dialog" aria-modal="true" aria-label={L('ຂັ້ນ 1 · ຂໍ້ມູນເອກະສານ')}>
        <div className="ndmh">
          {stepper}
          {noChip}
        </div>
        <div className="ndmb">
          <div className="ndmf">
            <div className="nd1dept">
              <span>
                {L('ຜູ້ສ້າງ:')}{' '}<b>{opts.author.full_name}</b>
              </span>
              {opts.positions.length > 1 && !editing ? (
                <label>
                  {L('ຕຳແໜ່ງ:')}{' '}
                  <select
                    value={d.position_id ?? ''}
                    onChange={(e) => {
                      const p = opts.positions.find((x) => x.id === Number(e.target.value))!;
                      setD((x) => ({ ...x, position_id: p.id, org_unit_id: p.org_unit.id }));
                    }}
                  >
                    {opts.positions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                        {p.is_acting ? L(' (ຮັກສາການ)') : ''}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                seat && (
                  <span>
                    {L('ຕຳແໜ່ງ:')}{' '}<b>{seat.title}</b>
                  </span>
                )
              )}
              {canPickUnit ? (
                <label>
                  {L('ພະແນກ:')}{' '}
                  <select value={d.org_unit_id ?? ''} onChange={(e) => set('org_unit_id', Number(e.target.value))}>
                    {opts.org_units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {nm(u)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <span>
                  {L('ພະແນກ:')}{' '}<b>{nm(unit)}</b>
                </span>
              )}
            </div>

            <div className="row">
              <label className="field" style={{ flex: '1 1 170px' }}>
                <span>{L('ແບບຟອມ')}</span>
                <select value={d.document_type_id} disabled={!!editing} onChange={(e) => set('document_type_id', Number(e.target.value))}>
                  {opts.document_types.map((t) => (
                    <option key={t.id} value={t.id}>
                      {nm(t)}
                    </option>
                  ))}
                </select>
                <div className="ndslot" />
              </label>
              <label className={'field' + (errs.title ? ' bad' : '')} style={{ flex: '2 1 280px' }}>
                <span>{L('ຫົວເລື່ອງ *')}</span>
                <input
                  value={d.title}
                  autoFocus
                  maxLength={255}
                  placeholder={L('ເຊັ່ນ: ບົດສະເໜີຈັດຊື້ຄອມພິວເຕີ')}
                  onChange={(e) => set('title', e.target.value)}
                />
                <div className="ndslot">{errs.title}</div>
              </label>
            </div>

            <div className="row">
              <label className="field" style={{ flex: '0 1 260px' }}>
                <span>{L('ຊັ້ນຄວາມລັບ')}</span>
                <select value={d.secrecy} onChange={(e) => set('secrecy', e.target.value as Secrecy)}>
                  {opts.secrecy_levels.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <div className="ndslot" />
              </label>
              {secInfo?.needs_access_code && (
                <div className="ndcodebox">
                  <label className={'field' + (errs.code ? ' bad' : '')}>
                    <span>{L('🔑 ລະຫັດເປີດເອກະສານ (4–12 ຕົວ) *')}</span>
                    <input
                      maxLength={12}
                      autoComplete="off"
                      value={d.access_code}
                      placeholder={hasCode ? L('ຕັ້ງແລ້ວ · ໃສ່ໃໝ່ເພື່ອປ່ຽນ') : L('ຕັ້ງລະຫັດ')}
                      onChange={(e) => set('access_code', e.target.value)}
                    />
                    <div className="ndslot">{errs.code}</div>
                  </label>
                </div>
              )}
            </div>

            {!isOpenClass(d.secrecy) && <div className="wzsub">{shareBox}</div>}

            <div className="wzsub">
              <div className="xrvh">
                <b style={{ fontSize: 13 }}>{L('ຜູ້ອະນຸມັດ / ຜູ້ເຊັນ ຕາມລຳດັບ *')}</b>
                {d.route.length > 0 && <span className="pill gray">{L('{0} ຂັ້ນ', d.route.length)}</span>}
                <span className="sp" />
                <button type="button" className="btn sm sec" onClick={() => setRouteOpen(true)}>
                  {L('✎ ແກ້ໄຂຜູ້ອະນຸມັດ')}
                </button>
              </div>
              <RouteView route={d.route} cands={cands} />
              <div className="ndslot">{errs.route}</div>
            </div>

            <details className="nd1more">
              <summary>
                <b>{L('ເພີ່ມເຕີມ')}</b>{' '}
                <span className="muted">
                  {L('· ເກັບໃນ: {0} · ລະດັບ: {1}', folderName, opts.doc_levels.find((l) => l.value === d.doc_level)?.label)}
                </span>
              </summary>
              <div className="row" style={{ marginTop: 8 }}>
                <label className="field" style={{ flex: '1 1 220px' }}>
                  <span>{L('ເກັບໃນ Folder')}</span>
                  <select
                    value={newFolder !== null ? 'new' : (d.folder_id ?? '')}
                    onChange={(e) => {
                      if (e.target.value === 'new') setNewFolder('');
                      else {
                        setNewFolder(null);
                        set('folder_id', e.target.value ? Number(e.target.value) : null);
                      }
                    }}
                  >
                    <option value="">{L('📁 ທົ່ວໄປ')}</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        📁 {nm(f)}
                      </option>
                    ))}
                    <option value="new">{L('＋ ສ້າງແຟ້ມໃໝ່…')}</option>
                  </select>
                </label>
                {newFolder !== null && (
                  <label className="field" style={{ flex: '1 1 220px' }}>
                    <span>{L('ຊື່ແຟ້ມໃໝ່')}</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        value={newFolder}
                        autoFocus
                        onChange={(e) => setNewFolder(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addFolder())}
                      />
                      <button type="button" className="btn sm" onClick={addFolder}>
                        {L('ສ້າງ')}
                      </button>
                    </div>
                  </label>
                )}
                <label className="field" style={{ flex: '1 1 220px' }}>
                  <span>{L('ລະດັບເອກະສານ')}</span>
                  <select value={d.doc_level} onChange={(e) => set('doc_level', Number(e.target.value))}>
                    {opts.doc_levels.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {isOpenClass(d.secrecy) && <div style={{ marginTop: 10 }}>{shareBox}</div>}
              <ReferenceEditor ids={d.references} selfId={d.id} onChange={(x) => set('references', x)} toast={toast} />
            </details>
          </div>
          <div className="ndmp">
            <div className="ndmph">
              <b>{L('ຕົວຢ່າງ (A4)')}</b>
              <span className="muted">{L('ເຕັມຂະໜາດໃນຂັ້ນ 2')}</span>
            </div>
            <ScaledA4 v={page} />
          </div>
        </div>
        <div className="ndmft">
          {d.id && <span className="muted sp">{L('ສະບັບຮ່າງ #{0} · ບັນທຶກແລ້ວ', d.id)}</span>}
          <button className="btn sec" onClick={close}>
            {L('ຍົກເລີກ')}
          </button>
          <button className="btn" onClick={() => goto(2)}>
            {L('ຕໍ່ໄປ →')}
          </button>
        </div>
      </div>
      {routeOpen && (
        <RouteEditor
          initial={d.route}
          candidates={opts.approver_candidates}
          excludeIds={d.position_id ? [d.position_id] : []}
          onCancel={() => setRouteOpen(false)}
          onSave={(r) => {
            set('route', r);
            setRouteOpen(false);
            setErrs((e) => ({ ...e, route: undefined }));
          }}
        />
      )}
    </div>
  );

  // ------------------------------------------------------------ step 2 · ເນື້ອໃນ (A4 workspace, prototype ribbon)
  /** pick up what the ribbon did to the page (formatting does not always fire an input event) */
  const syncFromPage = () => {
    const b = document.querySelector('.nws .afb');
    const t = document.querySelector('.nws .aft');
    bodyTouched.current = true;
    setD((x) => ({ ...x, content: b ? b.innerHTML : x.content, title: t ? (t.textContent ?? '') : x.title }));
  };
  useEffect(() => {
    if (step !== 2) return;
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        syncFromPage();
        setTimeout(() => document.getElementById('ws-save')?.click(), 0);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  const docInfo = (
    <div className="rfwrap">
      <label className="field rf" style={{ flex: '0 1 170px' }}>
        <span>{L('ແບບຟອມ')}</span>
        <select value={d.document_type_id} disabled title={L('ປ່ຽນແບບຟອມໄດ້ໃນຂັ້ນ 1')}>
          {opts.document_types.map((t) => (
            <option key={t.id} value={t.id}>
              {nm(t)}
            </option>
          ))}
        </select>
      </label>
      <label className="field rf" style={{ flex: '1 1 260px' }}>
        <span>{L('ຫົວເລື່ອງ *')}</span>
        <input value={d.title} placeholder={L('ເຊັ່ນ: ບົດສະເໜີຈັດຊື້ຄອມພິວເຕີ')} onChange={(e) => set('title', e.target.value)} />
      </label>
      <label className="field rf" style={{ flex: '0 1 220px' }}>
        <span>{L('ຊັ້ນຄວາມລັບ')}</span>
        <select value={d.secrecy} onChange={(e) => set('secrecy', e.target.value as Secrecy)}>
          {opts.secrecy_levels.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <div className="rfmeta">
        <span className="rfdept">
          {L('ສ້າງໃນນາມ:')}{' '}<b>{nm(unit)}</b>
        </span>
        <span className="rfchip" title={L('ເລກທີເອກະສານ · ອອກເມື່ອສົ່ງອະນຸມັດ')}>
          {L('ເລກທີ:')}{' '}<b className="mono">{docNo}</b>
          {d.id ? ` · ID D${d.id}` : ''}
        </span>
        <button type="button" className="btn sm sec" onClick={() => setStep(1)}>
          {L('⚙ ເປີດຟອມ ຂັ້ນ 1')}
        </button>
      </div>
    </div>
  );
  const mergeList: [string, string][] = [
    [L('ຊື່ຜູ້ສ້າງ'), inLao(opts.author, 'full_name')],
    [L('ຕຳແໜ່ງ'), seat ? inLao(seat, 'title') : ''],
    [L('ພະແນກ'), unit?.name_lo ?? ''],
    [L('ວັນທີ'), pv?.merge_values.Current_Date ?? ''],
    [L('ເລກທີ'), docNo],
    [L('ຫົວເລື່ອງ'), d.title],
    [L('ແບບຟອມ'), type.name_lo],
  ];
  const workspace = (
    <div className="nws">
      <EditorRibbon
        title={d.title}
        chip={d.id ? `D${d.id}` : L('ໃໝ່')}
        busy={busy}
        docInfo={docInfo}
        layout={d.layout}
        mergeValues={mergeList}
        onLayout={(l) => set('layout', l)}
        onChange={syncFromPage}
        onExit={close}
        onStep1={() => setStep(1)}
        onShare={() => setShareOpen(true)}
        onSave={() => save(false)}
        onNext={() => goto(3)}
        moreItems={[
          [L('💾 ບັນທຶກ ແລະ ປິດ'), async () => { if (await save(false)) onClose(true); }],
          [L('✕ ປິດໂດຍບໍ່ບັນທຶກ'), close],
        ]}
      />
      <button id="ws-save" hidden onClick={() => save(false)} />
      <div className="nwrow">
        <div className="ncanvas" ref={canvas}>
          <div className="pagewrap" ref={paper} style={{ zoom: (fit * zoom) / 100 }}>
            <Ruler />
            <A4Page
              v={{ ...page, title: d.title, watermark: undefined }}
              live
              onTitle={(t) => set('title', t)}
              onBody={(h) => {
                bodyTouched.current = true;
                set('content', h);
              }}
            />
          </div>
        </div>
        {editing?.status === 'returned' && <EditorComments id={editing.id} page={paper} text={d.title + d.content} saved={saves} toast={toast} />}
      </div>
      <ZoomBar zoom={zoom} setZoom={setZoom} />
    </div>
  );

  // ------------------------------------------------------------ step 3 · ຢືນຢັນ ແລະ ສົ່ງ
  const step3 = (
    <div className="ndmo">
      <div className="ndmd sm" role="dialog" aria-modal="true" aria-label={L('ຂັ້ນ 3 · ຢືນຢັນ ແລະ ສົ່ງ')}>
        <div className="ndmh">
          {stepper}
          <button type="button" className="ndx" onClick={() => setStep(2)} title={L('ປິດ ກັບໄປແກ້ເອກະສານ')} aria-label={L('ປິດ')}>
            ✕
          </button>
        </div>
        <div className="ndmb one">
          <div className="ndmf">
            <h2 className="s3title">{ND_STEPS[2]}</h2>
            <p className="s3help">{L('ກວດຂໍ້ມູນທັງໝົດກ່ອນສົ່ງ. ກົດ “ແກ້ໄຂ” ເພື່ອກັບໄປແກ້ຢູ່ຂັ້ນ 1 ຫຼື ຂັ້ນ 2.')}</p>
            <div className="s3sec">
              <h3>{L('ຂໍ້ມູນເອກະສານ')}</h3>
              <button className="btn link" onClick={() => setStep(1)}>
                {L('✎ ແກ້ໄຂ')}
              </button>
            </div>
            <table className="s3tbl">
              <tbody>
                <tr>
                  <th>{L('ຫົວເລື່ອງ')}</th>
                  <td>
                    <b>{d.title}</b>
                  </td>
                </tr>
                <tr>
                  <th>{L('ແບບຟອມ')}</th>
                  <td>{nm(type)}</td>
                </tr>
                <tr>
                  <th>{L('ເລກທີ')}</th>
                  <td>
                    <span className="mono">{docNo}</span> <span className="muted">{L('(ອອກເລກແທ້ເມື່ອກົດ “ສົ່ງອະນຸມັດ”)')}</span>
                  </td>
                </tr>
                <tr>
                  <th>{L('ຜູ້ສ້າງ · ພະແນກ')}</th>
                  <td>
                    {opts.author.full_name}
                    {seat ? ` (${seat.title})` : ''} · {nm(unit)}
                  </td>
                </tr>
                <tr>
                  <th>{L('ຊັ້ນຄວາມລັບ')}</th>
                  <td>
                    {secInfo?.label}
                    {secInfo?.needs_access_code && <span className="pill warn" style={{ marginLeft: 8 }}>{L('🔑 ມີລະຫັດເປີດ')}</span>}
                  </td>
                </tr>
                <tr>
                  <th>{L('ແບ່ງປັນໃຫ້')}</th>
                  <td>{d.shares.map((s) => s.display_name || s.full_name).join(', ') || '—'}</td>
                </tr>
                {d.references.length > 0 && (
                  <tr>
                    <th>{L('ອ້າງອີງເຖິງ')}</th>
                    <td>{L('{0} ເອກະສານ', d.references.length)}</td>
                  </tr>
                )}
                <tr>
                  <th>{L('ເກັບໃນ')}</th>
                  <td>
                    📁 {folderName}
                  </td>
                </tr>
              </tbody>
            </table>
            <div className="s3sec">
              <h3>{L('ເນື້ອໃນ')}</h3>
              <button className="btn link" onClick={() => setStep(2)}>
                {L('✎ ແກ້ໄຂ')}
              </button>
            </div>
            <div style={{ maxWidth: 300 }}>
              <ScaledA4 v={page} maxHeight={260} />
            </div>
            <div className="s3sec">
              <h3>{L('ຜູ້ອະນຸມັດ / ຜູ້ເຊັນ ຕາມລຳດັບ')}</h3>
              <button className="btn link" onClick={() => (setStep(1), setRouteOpen(true))}>
                {L('✎ ແກ້ໄຂ')}
              </button>
            </div>
            <RouteView route={d.route} cands={cands} />
          </div>
        </div>
        <div className="ndmft">
          <button className="btn sec" onClick={() => setStep(2)}>
            {L('← ກັບໄປແກ້ເອກະສານ')}
          </button>
          <span className="sp" />
          <button className="btn sec" disabled={busy} onClick={() => save(false)}>
            {L('💾 ບັນທຶກສະບັບຮ່າງ')}
          </button>
          <button className="btn" disabled={busy} onClick={() => save(true)}>
            {busy ? L('ກຳລັງສົ່ງ…') : L('ສົ່ງອະນຸມັດ')}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {step >= 2 && workspace}
      {step === 1 && step1}
      {step === 3 && step3}
      {shareOpen && (
        <ShareDialog
          docTitle={d.title}
          owner={{ user_id: opts.author.id, name: opts.author.display_name || opts.author.full_name, seat: [seat?.title, nm(unit)].filter(Boolean).join(' · ') }}
          initial={d.shares}
          people={opts.share_candidates}
          ok={L('✓ ຕົກລົງ')}
          busy={busy}
          onClose={() => setShareOpen(false)}
          onSave={async (shares) => {
            setShareOpen(false);
            if (!d.id) {
              set('shares', shares);
              toast(L('ຈະແບ່ງປັນເມື່ອບັນທຶກເອກະສານ'));
              return;
            }
            // already saved: share right away, without saving the text being typed
            setBusy(true);
            try {
              const { data, message } = await api.setShares(d.id, shares);
              set('shares', data.shares ?? shares);
              setChanged(true);
              toast(`✓ ${message}`);
            } catch (e) {
              toast((e as ApiError).message, true);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
    </>
  );
}
