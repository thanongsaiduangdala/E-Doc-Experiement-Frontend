import { useEffect, useMemo, useRef, useState } from 'react';
import type { Candidate } from '../types';
import { FilterButton, hasWords, type FilterValue } from './AdminUi';
import { allNames, L, nm } from '../i18n';

export const initials = (s: string) =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    // Lao writes some vowels before the consonant: ແກ້ວ starts with ກ
    .map((x) => x.match(/[ກ-ຮໜໝ]|[^\u0E80-\u0EFF]/)?.[0] ?? x[0])
    .join('')
    .toUpperCase();

export const LEVEL_ROLE: Record<number, string> = {
  1: L('ຜູ້ອະນຸມັດ'),
  2: L('ຜູ້ອະນຸມັດ'),
  3: L('ຜູ້ກວດ'),
  4: L('ຜູ້ສ້າງ'),
};

/** A step a form can have besides real seats: "the head of the creator's own unit". Stored as a negative id, never sent to the API as a seat. */
const isOwn = (pid: number) => pid < 0;

function whoText(c: Candidate) {
  return isOwn(c.position_id) ? holderName(c) : `${holderName(c)} · ${nm(c.org_unit)}`;
}

function holderName(c: Candidate) {
  return c.holders.length ? c.holders.map((h) => h.display_name || h.full_name).join(', ') : L('ບໍ່ມີຜູ້ຮັບຜິດຊອບ (vacant)');
}

/** Read-only chain under step 1 (prototype #nd-chainview) */
export function RouteView({ route, cands, empty }: { route: number[][]; cands: Map<number, Candidate>; empty?: React.ReactNode }) {
  if (!route.length && empty) return empty;
  if (!route.length) return <div className="xrempty">{L('ຍັງບໍ່ໄດ້ເລືອກຜູ້ອະນຸມັດ · ກົດ “✎ ແກ້ໄຂຜູ້ອະນຸມັດ”')}</div>;
  return (
    <ol className="xrview" aria-label={L('ລຳດັບການອະນຸມັດ')}>
      {route.map((step, i) => (
        <li className="xrvstep" key={i}>
          <div className="xrchev" aria-hidden="true">
            <span>{i + 1}</span>
          </div>
          <div className="xrvcard">
            {step.length > 1 && <div className="xrgrph">{L('⇉ ກຸ່ມ · ຄົນໃດຄົນໜຶ່ງອະນຸມັດ ກໍ່ຜ່ານ')}</div>}
            {step.map((pid) => {
              const c = cands.get(pid);
              if (!c) return null;
              return (
                <div className="xrci" key={pid}>
                  <b>
                    {LEVEL_ROLE[c.level] && <span className="xrlvt">{LEVEL_ROLE[c.level]} · </span>}
                    {c.title}
                  </b>
                  <small>{whoText(c)}</small>
                </div>
              );
            })}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The dashed "nothing chosen yet" step */
export function GhostStep({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="xrvstep">
      <div className="xrchev ghost" aria-hidden="true">
        <span>1</span>
      </div>
      <div className="xrvcard ghost">
        <div className="xrci">
          <b>{title}</b>
          <small>{hint}</small>
        </div>
      </div>
    </div>
  );
}

/** What is being dragged, and where it would land */
interface Drag {
  from: number;
  /** set when one person is dragged out of a group, null when the whole step moves */
  pid: number | null;
  dy: number;
  /** drop between steps: 0 = before the first */
  slot: number | null;
  /** drop onto this step = join it */
  into: number | null;
}

function dropped(route: number[][], d: Drag): number[][] {
  const moving = d.pid === null ? route[d.from] : [d.pid];
  if (d.into === d.from || (d.into === null && d.slot === null)) return route;
  const rest = route.map((s) => s.filter((x) => !moving.includes(x)));
  if (d.into !== null) rest[d.into] = [...rest[d.into], ...moving];
  else rest.splice(d.slot!, 0, moving);
  return rest.filter((s) => s.length);
}

/**
 * Dialog "ແກ້ໄຂຜູ້ອະນຸມັດ" (prototype #xr-edo): people grouped by department on the left, the chain on the right.
 * Drag a step to reorder it, drop it on another step to make a group (any one of them may approve), drag a person out of a group to split.
 * With `seats` it edits a form's default chain (prototype #fmc-edo): positions come first, vacant ones can be chosen too.
 */
export function RouteEditor({
  initial,
  candidates,
  excludeIds,
  seats = false,
  title = L('ແກ້ໄຂຜູ້ອະນຸມັດ'),
  onCancel,
  onSave,
}: {
  initial: number[][];
  candidates: Candidate[];
  excludeIds: number[];
  seats?: boolean;
  title?: string;
  onCancel: () => void;
  onSave: (route: number[][]) => void;
}) {
  const [route, setRoute] = useState<number[][]>(initial.map((s) => [...s]));
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<FilterValue>({});
  const [drag, setDrag] = useState<Drag | null>(null);
  const listEl = useRef<HTMLDivElement>(null);
  const paneEl = useRef<HTMLDivElement>(null);
  const stopDrag = useRef<(() => void) | null>(null);
  const byId = useMemo(() => new Map(candidates.map((c) => [c.position_id, c])), [candidates]);
  const used = new Set(route.flat());

  // ---------- people to choose from ----------
  const pickable = candidates.filter((c) => !excludeIds.includes(c.position_id));
  const free = pickable.filter((c) => !used.has(c.position_id));
  const vacant = seats ? 0 : free.filter((c) => c.vacant).length;
  const found = free.filter(
    (c) => (seats || !c.vacant) && hasWords([c.code, allNames(c, 'title'), c.org_unit.name_lo, c.org_unit.name_en, ...c.holders.map((h) => allNames(h, 'full_name', 'display_name'))].join(' '), q),
  );
  const val = (c: Candidate): Record<string, string> => ({ dept: String(c.org_unit.id), role: LEVEL_ROLE[c.level] ?? '' });
  const passes = (c: Candidate, skip?: string) => ['dept', 'role'].every((k) => k === skip || !filter[k]?.length || filter[k].includes(val(c)[k]));
  const list = found.filter((c) => passes(c));
  const options = (k: string, all: [string, string][]) =>
    [...new Map(all)].map(([value, label]) => ({ value, label, count: found.filter((c) => passes(c, k) && val(c)[k] === value).length }));
  const groups = new Map<string, Candidate[]>();
  list.forEach((c) => groups.set(nm(c.org_unit), [...(groups.get(nm(c.org_unit)) ?? []), c]));

  const add = (pid: number) => setRoute((r) => [...r, [pid]]);
  const remove = (pid: number) => setRoute((r) => r.map((s) => s.filter((x) => x !== pid)).filter((s) => s.length));

  // ---------- drag and drop (pointer events: mouse and touch) ----------
  function startDrag(e: React.PointerEvent, from: number, pid: number | null) {
    if (stopDrag.current || (e.pointerType === 'mouse' && e.button !== 0) || (e.target as HTMLElement).closest('button')) return;
    e.stopPropagation();
    const listBox = listEl.current!;
    const pane = paneEl.current!;
    const top = () => listBox.getBoundingClientRect().top;
    // measured once, relative to the list, so the moving card does not disturb the drop zones
    const zones = [...listBox.querySelectorAll('.xrvstep .xrvcard')].map((el) => {
      const b = el.getBoundingClientRect();
      return { top: b.top - top(), bottom: b.bottom - top() };
    });
    const id = e.pointerId;
    const y0 = e.clientY - top();
    let y = e.clientY;
    let now: Drag | null = null;
    let raf = 0;

    const place = () => {
      const at = y - top();
      if (!now && Math.abs(at - y0) < 4) return;
      const mid = zones.findIndex((z, i) => {
        const edge = (z.bottom - z.top) * 0.28;
        // the head of the creator's unit is not a fixed person, so it cannot be part of a group
        if (i !== from && [...route[i], ...(pid === null ? route[from] : [])].some(isOwn)) return false;
        return !(pid === null && i === from) && at > z.top + edge && at < z.bottom - edge;
      });
      const below = zones.findIndex((z) => at < (z.top + z.bottom) / 2);
      const slot = below < 0 ? zones.length : below;
      const same = pid === null && (slot === from || slot === from + 1);
      now = { from, pid, dy: at - y0, into: mid < 0 ? null : mid, slot: mid < 0 && !same ? slot : null };
      setDrag(now);
    };
    const scroll = () => {
      const b = pane.getBoundingClientRect();
      const by = y < b.top + 36 ? -10 : y > b.bottom - 36 ? 10 : 0;
      if (now && by) {
        pane.scrollTop += by;
        place();
      }
      raf = requestAnimationFrame(scroll);
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      y = ev.clientY;
      place();
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      stopDrag.current = null;
      setDrag(null);
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      const d = now;
      stop();
      if (d) setRoute((r) => dropped(r, d));
    };
    const cancel = (ev: PointerEvent) => ev.pointerId === id && stop();
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    stopDrag.current = stop;
    raf = requestAnimationFrame(scroll);
  }
  useEffect(() => () => stopDrag.current?.(), []);

  // Esc: drop the drag first, then the filter popup, then the dialog
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (!stopDrag.current && document.querySelector('.xredd .xrpop')) return;
      e.stopPropagation(); // a dialog under this one stays open
      if (stopDrag.current) stopDrag.current();
      else cancelRef.current();
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, []);

  /** a focused step moves with ↑ / ↓ */
  function onStepKey(e: React.KeyboardEvent, i: number) {
    if (e.target !== e.currentTarget || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const j = i + (e.key === 'ArrowUp' ? -1 : 1);
    if (j < 0 || j >= route.length) return;
    setRoute((r) => {
      const n = [...r];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
    requestAnimationFrame(() => (listEl.current?.querySelectorAll('.xrvstep')[j] as HTMLElement | undefined)?.focus());
  }

  const shift = (on: boolean) => (on && drag ? { transform: `translateY(${Math.round(drag.dy)}px)` } : undefined);
  const line = (at: number) => drag?.slot === at && <div className="xrline" aria-hidden="true" />;

  return (
    <div className="xredo" role="dialog" aria-modal="true" aria-labelledby="xr-edh">
      <div className="xredd">
        <div className="xredh">
          <h3 id="xr-edh">{title}</h3>
          <button type="button" className="rpx" onClick={onCancel} aria-label={L('ປິດ ໂດຍບໍ່ບັນທຶກ')} title={L('ປິດ ໂດຍບໍ່ບັນທຶກ')}>
            ✕
          </button>
        </div>
        <div className="xredb">
          <div className="xr2l">
            <div className="xr2s">
              <label className="xrl">
                <span aria-hidden="true">🔍</span>
                <input
                  type="search"
                  autoFocus
                  autoComplete="off"
                  placeholder={seats ? L('ຄົ້ນຫາ ຕຳແໜ່ງ / ຊື່ຜູ້ຖື / ພະແນກ…') : L('ຄົ້ນຫາ ຊື່ / ຕຳແໜ່ງ / ພະແນກ…')}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    e.preventDefault();
                    if (list.length === 1) add(list[0].position_id);
                  }}
                  aria-label={L('ຄົ້ນຫາຜູ້ອະນຸມັດ')}
                />
              </label>
              <FilterButton
                value={filter}
                onChange={setFilter}
                resultLabel={seats ? L('ສະແດງ {0} ຕຳແໜ່ງ', list.length) : L('ສະແດງ {0} ຄົນ', list.length)}
                sections={[
                  { key: 'dept', label: L('ພະແນກ'), options: options('dept', pickable.map((c) => [String(c.org_unit.id), nm(c.org_unit)])) },
                  { key: 'role', label: L('ບົດບາດ'), options: options('role', pickable.filter((c) => LEVEL_ROLE[c.level]).map((c) => [LEVEL_ROLE[c.level], LEVEL_ROLE[c.level]])) },
                ]}
              />
            </div>
            <div className="xrlist" role="group" aria-label={L('ຜູ້ທີ່ເລືອກໄດ້')}>
              {[...groups].map(([dept, people]) => (
                <div key={dept}>
                  <div className="xrgh">{dept}</div>
                  {people.map((c) => (
                    <button type="button" key={c.position_id} className="xropt" onClick={() => add(c.position_id)} title={L('ກົດເພື່ອເພີ່ມເປັນຂັ້ນໃໝ່')}>
                      <span className="av" aria-hidden="true">
                        {seats ? c.level : initials(c.holders[0]?.full_name || c.code)}
                      </span>
                      <span className="t">
                        <b>{seats ? c.title : holderName(c)}</b>
                        <span>{seats ? holderName(c) : c.title}</span>
                      </span>
                      {c.vacant && <span className="pill warn">{L('ວ່າງ')}</span>}
                      {LEVEL_ROLE[c.level] && <span className="pill dot info">{LEVEL_ROLE[c.level]}</span>}
                    </button>
                  ))}
                </div>
              ))}
              {!list.length && (
                <div className="xrnone muted">
                  {q || Object.values(filter).some((x) => x.length) ? L('ບໍ່ພົບຜູ້ອະນຸມັດທີ່ກົງກັບການຄົ້ນຫາ') : L('ເລືອກໝົດແລ້ວ')}
                </div>
              )}
              {vacant > 0 && <div className="xrfoot muted">{L('ບໍ່ສະແດງ {0} ຕຳແໜ່ງ: ຍັງບໍ່ມີຜູ້ຮັບຜິດຊອບ', vacant)}</div>}
            </div>
          </div>
          <div className="xr2r" ref={paneEl}>
            <div className="xr2rh">
              <b>{L('ລຳດັບການອະນຸມັດ')}</b>
              <span className="muted">{L('ລາກເພື່ອຈັດລຳດັບ · ວາງໃສ່ຂັ້ນອື່ນ = ລວມກຸ່ມ')}</span>
            </div>
            {route.length === 0 && (
              <div className="xrview">
                {seats ? (
                  <GhostStep title={L('ຍັງບໍ່ມີຂັ້ນ')} hint={L('ກົດຕຳແໜ່ງທາງຊ້າຍ ເພື່ອເພີ່ມເປັນຂັ້ນທີ 1')} />
                ) : (
                  <GhostStep title={L('ຍັງບໍ່ໄດ້ເລືອກຜູ້ອະນຸມັດ')} hint={L('ກົດຊື່ທາງຊ້າຍ ເພື່ອເພີ່ມເປັນຂັ້ນທີ 1')} />
                )}
              </div>
            )}
            <div className={'xrview xredl' + (drag ? ' dragging' : '')} ref={listEl} role="list" aria-label={L('ລຳດັບການອະນຸມັດ')}>
              {route.map((step, i) => {
                const whole = drag?.from === i && drag.pid === null;
                const names = step.map((p) => byId.get(p)?.title).join(', ');
                return (
                  <div
                    key={step.join('-')}
                    className={'xrvstep' + (whole ? ' moving' : '') + (drag?.into === i && drag.from !== i ? ' into' : '') + (drag?.from === i && drag.pid !== null ? ' source' : '')}
                    style={shift(whole)}
                    tabIndex={0}
                    role="listitem"
                    aria-label={L('ຂັ້ນ {0}: {1} · ລາກ ຫຼື ກົດ ↑↓ ເພື່ອຍ້າຍ', i + 1, names)}
                    title={L('ລາກເພື່ອຍ້າຍລຳດັບ')}
                    onPointerDown={(e) => startDrag(e, i, null)}
                    onKeyDown={(e) => onStepKey(e, i)}
                  >
                    {line(i)}
                    {i === route.length - 1 && drag?.slot === route.length && <div className="xrline end" aria-hidden="true" />}
                    <div className="xrchev" aria-hidden="true">
                      <span>{i + 1}</span>
                    </div>
                    <div className="xrvcard">
                      {step.length > 1 && <div className="xrgrph">{L('⇉ ກຸ່ມ · ຄົນໃດຄົນໜຶ່ງອະນຸມັດ ກໍ່ຜ່ານ')}</div>}
                      {step.map((pid) => {
                        const c = byId.get(pid);
                        const one = drag?.pid === pid;
                        return (
                          <div
                            key={pid}
                            className={'xrmem' + (step.length > 1 ? ' multi' : '') + (one ? ' moving' : '')}
                            style={shift(one)}
                            onPointerDown={step.length > 1 ? (e) => startDrag(e, i, pid) : undefined}
                          >
                            <div className="xrci">
                              <b>
                                {c && LEVEL_ROLE[c.level] && <span className="xrlvt">{LEVEL_ROLE[c.level]} · </span>}
                                {c?.title ?? `#${pid}`}
                              </b>
                              {c && <small>{whoText(c)}</small>}
                            </div>
                            <button type="button" className="xrx" title={L('ລຶບອອກ')} aria-label={L('ລຶບ {0}', c ? holderName(c) : pid)} onClick={() => remove(pid)}>
                              ✕
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div className="xredf">
          <button type="button" className="btn sec" onClick={onCancel}>
            {L('ຍົກເລີກ')}
          </button>
          <button type="button" className="btn" onClick={() => onSave(route)}>
            {L('✓ ບັນທຶກ')}
          </button>
        </div>
      </div>
    </div>
  );
}
