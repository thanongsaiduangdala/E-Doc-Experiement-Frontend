import { useEffect, useRef, useState } from 'react';
import type { PermissionRow } from '../types';
import { L } from '../i18n';

/** Shared pieces of the ຄວາມປອດໄພ ແລະ ສິດ screens, same markup and classes as the prototype (rolesCard / rpModal). */

export const CLEARANCE = [L('ສາທາລະນະ'), L('ພາຍໃນ'), L('ຄວາມລັບ'), L('ລັບສຸດຍອດ')];

export const Shield = () => (
  <svg className="rpico" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

/** Yellow chips "docs: [create, read]" */
export function PermChips({ permissions, clearance }: { permissions: string[]; clearance?: number }) {
  const byModule = new Map<string, string[]>();
  permissions.forEach((k) => {
    const [m, a] = k.split(':');
    byModule.set(m, [...(byModule.get(m) ?? []), a]);
  });
  return (
    <span className="rpchips">
      {[...byModule].map(([m, a]) => (
        <span className="rpchip" key={m}>
          <b>{m}</b>: [{a.join(', ')}]
        </span>
      ))}
      {!permissions.length && <span className="muted">{L('ບໍ່ມີສິດ')}</span>}
      {clearance !== undefined && (
        <span className="rpchip rpclr">
          <b>clearance</b>: [{CLEARANCE[clearance]}]
        </span>
      )}
    </span>
  );
}

export function Modal({
  title,
  icon,
  shield = true,
  wide,
  cls,
  onClose,
  footer,
  children,
}: {
  title: string;
  /** gives the plain look of the prototype's pickers: this icon, no divider lines and no ✕ */
  icon?: string;
  shield?: boolean;
  wide?: boolean;
  /** a look of its own (styles.css) */
  cls?: string;
  onClose: () => void;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const close = useRef(onClose);
  close.current = onClose;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // of two dialogs on top of each other, Esc closes the upper one
    const k = (e: KeyboardEvent) => e.key === 'Escape' && [...document.querySelectorAll('.rpmo')].at(-1) === box.current && close.current();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <div ref={box} className="rpmo" role="dialog" aria-modal="true" aria-label={title}>
      <div className={'rpmp' + (wide ? ' wide' : '') + (icon ? ' plain' : '') + (cls ? ' ' + cls : '')}>
        <div className="rpmh">
          <h3>
            {icon ? <span aria-hidden="true">{icon}</span> : shield && <Shield />} {title}
          </h3>
          {!icon && (
            <button type="button" className="rpx" onClick={onClose} aria-label={L('ປິດ')}>
              ✕
            </button>
          )}
        </div>
        <div className="rpmb">{children}</div>
        <div className="rpmf">{footer}</div>
      </div>
    </div>
  );
}

export function Fab({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="btn ndfab" onClick={onClick}>
      <span>{label}</span>
      <i className="ndfabi" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </i>
    </button>
  );
}

export interface FilterSection {
  key: string;
  label: string;
  options: { value: string; label: string; count?: number }[];
}
export type FilterValue = Record<string, string[]>;

/** Funnel button with a checkbox popup (prototype .xrfbtn / .xrpop) */
export function FilterButton({
  sections,
  value,
  onChange,
  resultLabel,
}: {
  sections: FilterSection[];
  value: FilterValue;
  onChange: (v: FilterValue) => void;
  resultLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation(); // a dialog around this popup stays open
      setOpen(false);
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  const n = Object.values(value).reduce((s, x) => s + x.length, 0);
  const pick = (k: string) => value[k] ?? [];
  return (
    <div ref={box} style={{ position: 'relative' }}>
      <button
        type="button"
        className={'xrfbtn' + (n || open ? ' on' : '')}
        onClick={() => setOpen(!open)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={L('ຕົວກັ່ນຕອງ')}
        title={L('ຕົວກັ່ນຕອງ')}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 4h18l-7 8.5V19l-4 2v-8.5z" />
        </svg>
        {n > 0 && <span className="xrfbadge">{n}</span>}
      </button>
      {open && (
        <div className="xrpop" role="dialog" aria-label={L('ຕົວກັ່ນຕອງ')} style={{ width: `min(${sections.length * 250}px, 88vw)` }}>
          <div className="xrph">
            <b>{L('ຕົວກັ່ນຕອງ')}</b>
            <button type="button" className="rpx" onClick={() => setOpen(false)} aria-label={L('ປິດ')}>
              ✕
            </button>
          </div>
          <div className="xrpb" style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }}>
            {sections.map((s) => (
              <section className="xrps" key={s.key}>
                <div className="xrpsh">
                  <b>{s.label}</b>
                  <button type="button" className="xrlink" onClick={() => onChange({ ...value, [s.key]: [] })}>
                    {L('ລ້າງ')}
                  </button>
                </div>
                {s.options.map((o) => (
                  <label className={'xrck' + (o.count === 0 ? ' zero' : '')} key={o.value}>
                    <input type="checkbox" checked={pick(s.key).includes(o.value)} onChange={() => onChange(toggled(value, s.key, o.value))} />
                    <span className="xrckl">{o.label}</span>
                    <span className="muted">{o.count}</span>
                  </label>
                ))}
              </section>
            ))}
          </div>
          <div className="xrpf">
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              {resultLabel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const toggled = (value: FilterValue, k: string, v: string): FilterValue => {
  const on = value[k] ?? [];
  return { ...value, [k]: on.includes(v) ? on.filter((x) => x !== v) : [...on, v] };
};

/** Search box + filter button, with the chosen filters as pills below (prototype .rgtool) */
export function SearchBar({
  q,
  onQ,
  placeholder,
  ...filter
}: {
  q: string;
  onQ: (q: string) => void;
  placeholder: string;
} & Parameters<typeof FilterButton>[0]) {
  const { sections, value, onChange } = filter;
  const n = Object.values(value).reduce((s, x) => s + x.length, 0);
  return (
    <div className="flbar">
      <div className="rgtool">
        <div className="rgsearch">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
          <input type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoComplete="off" />
        </div>
        <FilterButton {...filter} />
      </div>
      {n > 0 && (
        <div className="flchips">
          {sections.flatMap((s) =>
            (value[s.key] ?? []).map((v) => (
              <button type="button" className="xrpill" key={s.key + v} onClick={() => onChange(toggled(value, s.key, v))} title={L('ກົດເພື່ອລຶບຕົວກັ່ນຕອງນີ້')}>
                {s.label}: <b>{s.options.find((o) => o.value === v)?.label ?? v}</b> ✕
              </button>
            )),
          )}
          <button type="button" className="xrlink" onClick={() => onChange({})}>
            {L('ລ້າງທັງໝົດ')}
          </button>
        </div>
      )}
    </div>
  );
}

export const hasWords = (text: string, q: string) => {
  const t = text.normalize('NFC').toLowerCase();
  return q
    .normalize('NFC')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => t.includes(w));
};

export interface Matrix {
  modules: { key: string; lo: string; en: string }[];
  actions: { key: string; lo: string; en: string }[];
  has: Set<string>;
}
export function toMatrix(rows: PermissionRow[]): Matrix {
  const modules = new Map<string, Matrix['modules'][0]>();
  const actions = new Map<string, Matrix['actions'][0]>();
  rows.forEach((p) => {
    if (!modules.has(p.module)) modules.set(p.module, { key: p.module, lo: p.module_name_lo, en: p.module_name_en });
    if (!actions.has(p.action)) actions.set(p.action, { key: p.action, lo: p.action_name_lo, en: p.action_name_en });
  });
  return { modules: [...modules.values()], actions: [...actions.values()], has: new Set(rows.map((p) => p.key)) };
}
