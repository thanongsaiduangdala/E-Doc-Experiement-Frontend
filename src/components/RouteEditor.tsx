import { useMemo, useState } from 'react';
import type { Candidate } from '../types';

const initials = (s: string) =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0])
    .join('')
    .toUpperCase();

function holderName(c: Candidate) {
  return c.holders.length ? c.holders.map((h) => h.display_name || h.full_name).join(', ') : 'ບໍ່ມີຜູ້ຮັບຜິດຊອບ (vacant)';
}

/** Read-only chain under step 1 (prototype #nd-chainview) */
export function RouteView({ route, cands }: { route: number[][]; cands: Map<number, Candidate> }) {
  if (!route.length) return <div className="xrempty">ຍັງບໍ່ໄດ້ເລືອກຜູ້ອະນຸມັດ · ກົດ “✎ ແກ້ໄຂຜູ້ອະນຸມັດ”</div>;
  return (
    <div className="xrcl">
      {route.map((step, i) => (
        <div className="xrstep" key={i}>
          <div className="xrno">{i + 1}</div>
          <div className={'xrgrp' + (step.length > 1 ? ' par' : '')}>
            {step.length > 1 && <div className="xrgrph">⇉ ເຊັນພ້ອມກັນ (parallel)</div>}
            {step.map((pid) => {
              const c = cands.get(pid);
              if (!c) return null;
              const name = c.holders[0]?.display_name || c.holders[0]?.full_name || c.code;
              return (
                <div className="xrcard" key={pid}>
                  <div className="av">{initials(name)}</div>
                  <div className="t">
                    <b>{holderName(c)}</b>
                    <span>
                      {c.title} · {c.org_unit.name_lo}
                    </span>
                  </div>
                  {c.vacant && <span className="pill warn">ວ່າງ</span>}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Dialog "ແກ້ໄຂຜູ້ອະນຸມັດ" (prototype #xr-edo): search on the left, ordered chain on the right.
 * A seat can be added as a new step or merged into the step above (sign at the same time).
 */
export function RouteEditor({
  initial,
  candidates,
  excludeIds,
  onCancel,
  onSave,
}: {
  initial: number[][];
  candidates: Candidate[];
  excludeIds: number[];
  onCancel: () => void;
  onSave: (route: number[][]) => void;
}) {
  const [route, setRoute] = useState<number[][]>(initial.map((s) => [...s]));
  const [q, setQ] = useState('');
  const byId = useMemo(() => new Map(candidates.map((c) => [c.position_id, c])), [candidates]);
  const used = new Set(route.flat());

  const list = candidates.filter((c) => {
    if (!q.trim()) return true;
    const hay = [c.code, c.title, c.org_unit.name_lo, c.org_unit.name_en, ...c.holders.map((h) => h.full_name)].join(' ').toLowerCase();
    return hay.includes(q.trim().toLowerCase());
  });

  const add = (pid: number) => setRoute((r) => [...r, [pid]]);
  const remove = (pid: number) => setRoute((r) => r.map((s) => s.filter((x) => x !== pid)).filter((s) => s.length));
  const move = (i: number, d: -1 | 1) =>
    setRoute((r) => {
      const j = i + d;
      if (j < 0 || j >= r.length) return r;
      const n = [...r];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  /** merge step i into step i-1 (parallel) */
  const merge = (i: number) => setRoute((r) => (i < 1 ? r : [...r.slice(0, i - 1), [...r[i - 1], ...r[i]], ...r.slice(i + 1)]));
  /** split a seat out of a parallel step into its own step right after */
  const split = (i: number, pid: number) =>
    setRoute((r) => [...r.slice(0, i), r[i].filter((x) => x !== pid), [pid], ...r.slice(i + 1)].filter((s) => s.length));

  return (
    <div className="xredo" role="dialog" aria-modal="true" aria-labelledby="xr-edh">
      <div className="xredd">
        <div className="xredh">
          <h3 id="xr-edh">ແກ້ໄຂຜູ້ອະນຸມັດ</h3>
          <button type="button" className="ibtn" onClick={onCancel} aria-label="ປິດ ໂດຍບໍ່ບັນທຶກ" title="ປິດ ໂດຍບໍ່ບັນທຶກ">
            ✕
          </button>
        </div>
        <div className="xredb">
          <div className="xr2l">
            <div className="srch">
              <input
                className="inp"
                type="search"
                autoFocus
                placeholder="🔍 ຄົ້ນຫາ ຊື່ / ຕຳແໜ່ງ / ພະແນກ…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="ຄົ້ນຫາຜູ້ອະນຸມັດ"
              />
            </div>
            <div className="xrlist" role="listbox" aria-label="ຜູ້ທີ່ເລືອກໄດ້">
              {list.map((c) => {
                const mine = excludeIds.includes(c.position_id);
                const dis = used.has(c.position_id) || mine || c.vacant;
                return (
                  <button
                    type="button"
                    key={c.position_id}
                    className="xropt"
                    disabled={dis}
                    onClick={() => add(c.position_id)}
                    title={mine ? 'ຕຳແໜ່ງຂອງທ່ານເອງ' : c.vacant ? 'ບໍ່ມີຜູ້ຮັບຜິດຊອບ' : 'ເພີ່ມເປັນຂັ້ນໃໝ່'}
                  >
                    <div className="av">{initials(c.holders[0]?.full_name || c.code)}</div>
                    <div className="t">
                      <b>{holderName(c)}</b>
                      <span>
                        {c.title} · {c.org_unit.name_lo} · {c.code}
                      </span>
                    </div>
                    {used.has(c.position_id) ? <span className="pill">✓ ເລືອກແລ້ວ</span> : !dis && <span className="pill gray">+ ເພີ່ມ</span>}
                  </button>
                );
              })}
              {!list.length && <div className="xrempty">ບໍ່ພົບ</div>}
            </div>
          </div>
          <div className="xr2r">
            <div className="xr2rh">
              <b>ລຳດັບການອະນຸມັດ</b>
              <span className="pill gray">{route.length} ຂັ້ນ</span>
              <span className="muted" style={{ fontSize: 12, marginLeft: 'auto' }}>
                ⇈ = ລວມກັບຂັ້ນເທິງ (ເຊັນພ້ອມກັນ)
              </span>
            </div>
            {route.length === 0 && <div className="xrempty" style={{ marginTop: 10 }}>ເລືອກຜູ້ອະນຸມັດຈາກລາຍຊື່ເບື້ອງຊ້າຍ</div>}
            <div className="xrcl">
              {route.map((step, i) => (
                <div className="xrstep" key={i}>
                  <div className="xrno">{i + 1}</div>
                  <div className={'xrgrp' + (step.length > 1 ? ' par' : '')}>
                    {step.length > 1 && <div className="xrgrph">⇉ ເຊັນພ້ອມກັນ (parallel)</div>}
                    {step.map((pid) => {
                      const c = byId.get(pid);
                      if (!c) return null;
                      return (
                        <div className="xrcard" key={pid}>
                          <div className="t">
                            <b>{holderName(c)}</b>
                            <span>
                              {c.title} · {c.org_unit.name_lo}
                            </span>
                          </div>
                          {step.length > 1 && (
                            <button type="button" className="ibtn" title="ແຍກອອກເປັນຂັ້ນຕໍ່ໄປ" onClick={() => split(i, pid)}>
                              ⇊
                            </button>
                          )}
                          <button type="button" className="ibtn" title="ເອົາອອກ" onClick={() => remove(pid)}>
                            ✕
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 4 }}>
                    <button type="button" className="ibtn" disabled={i === 0} title="ຍ້າຍຂຶ້ນ" onClick={() => move(i, -1)}>
                      ↑
                    </button>
                    <button type="button" className="ibtn" disabled={i === route.length - 1} title="ຍ້າຍລົງ" onClick={() => move(i, 1)}>
                      ↓
                    </button>
                    <button type="button" className="ibtn" disabled={i === 0} title="ລວມກັບຂັ້ນເທິງ (ເຊັນພ້ອມກັນ)" onClick={() => merge(i)}>
                      ⇈
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="xredf">
          <span className="muted sp">
            {route.length} ຂັ້ນ · {route.flat().length} ຄົນ
          </span>
          <button type="button" className="btn sec" onClick={onCancel}>
            ຍົກເລີກ
          </button>
          <button type="button" className="btn" onClick={() => onSave(route)}>
            ✓ ບັນທຶກ
          </button>
        </div>
      </div>
    </div>
  );
}
