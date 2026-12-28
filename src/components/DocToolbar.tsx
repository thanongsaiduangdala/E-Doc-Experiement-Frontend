import { useEffect, useRef, useState, type ReactNode } from 'react';
import { L, lang } from '../i18n';

/* The bar above the document gallery (prototype .dgbar / dgCtl): back, reload, search, filter, view, sort */

export type Option = { value: string; label: string; icon?: ReactNode };
export type Section = { title: string; value: string; options: Option[]; onPick: (v: string) => void };
/** a filter where several choices can be ticked; none ticked = all */
export type CheckSection = { title: string; values: string[]; options: Option[]; onChange: (v: string[]) => void };
const toggled = (s: CheckSection, v: string) => s.onChange(s.values.includes(v) ? s.values.filter((x) => x !== v) : [...s.values, v]);

const stroke = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const IC = {
  back: (
    <svg {...stroke} width="20" height="20" strokeWidth="2.2">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  ),
  reload: (
    <svg {...stroke} width="20" height="20" strokeWidth="2.2">
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4v7h-7" />
    </svg>
  ),
  search: (
    <svg {...stroke} width="18" height="18" strokeWidth="2.4">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 20.5 20.5" />
    </svg>
  ),
  grid: (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
      <path d="M3 3h8v8H3V3zm10 0h8v8h-8V3zM3 13h8v8H3v-8zm10 0h8v8h-8v-8z" />
    </svg>
  ),
  newFolder: (
    <svg {...stroke} width="21" height="21" strokeWidth="2">
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM12 10.500v5M9.500 13h5" />
    </svg>
  ),
  list: (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
      <path fillRule="evenodd" d="M3 4h18v16H3V4zm2 2v3h14V6H5zm0 5v2h14v-2H5zm0 4v3h14v-3H5z" />
    </svg>
  ),
  sort: (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
      <text x="1" y="10" fontSize={lang === 'en' ? 9.5 : 13} fontWeight="700">
        {lang === 'en' ? 'A' : 'ກ'}
      </text>
      <text x="1" y="21" fontSize={lang === 'en' ? 9.5 : 13} fontWeight="700">
        {lang === 'en' ? 'Z' : 'ຮ'}
      </text>
      <path d="M16 4v13h-3l4.5 4.5L22 17h-3V4z" />
    </svg>
  ),
};

const small = { ...stroke, width: 18, height: 18, strokeWidth: 2, 'aria-hidden': true } as const;
/** one icon for each way to sort */
export const SORT_ICONS: Record<string, ReactNode> = {
  recent: (
    <svg {...small}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </svg>
  ),
  oldest: (
    <svg {...small}>
      <path d="M3.5 9A9 9 0 1 1 3 12M3 4v5h5M12 7.500V12l3 2" />
    </svg>
  ),
  title: (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <text x="12" y="17" textAnchor="middle" fontSize={lang === 'en' ? 14 : 17} fontWeight="700">
        {lang === 'en' ? 'AZ' : 'ກຮ'}
      </text>
    </svg>
  ),
  status: (
    <svg {...small}>
      <path d="M5 21V4M5 4.500h13l-3 4 3 4H5" />
    </svg>
  ),
};

/** the sort button shows the chosen order beside the arrow; by title it is the stacked ກ/ຮ (A/Z) */
const sortButton = (value: string) =>
  value === 'title' || !SORT_ICONS[value] ? (
    IC.sort
  ) : (
    <span className="dgsort">
      {SORT_ICONS[value]}
      <svg viewBox="13 0 11 24" width="10" height="22" fill="currentColor" aria-hidden="true">
        <path d="M16 4v13h-3l4.5 4.5L22 17h-3V4z" />
      </svg>
    </span>
  );

/** a button with a list that closes on a pick, a click elsewhere or Escape; a check list stays open while you tick */
function Menu({ label, className, button, sections = [], checks = [] }: { label: string; className: string; button: ReactNode; sections?: Section[]; checks?: CheckSection[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  const pick = (f: () => void) => {
    f();
    setOpen(false);
  };
  return (
    <span className="dgw" ref={box}>
      <button type="button" className={className} title={label} aria-label={label} aria-haspopup={checks.length ? 'dialog' : 'menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
        {button}
      </button>
      {open && (
        <div className={'dgmenu' + (checks.length ? ' dgchk' : '')} role={checks.length ? 'dialog' : 'menu'} aria-label={label}>
          {sections.map((s) => (
            <div key={s.title}>
              <div className="dgsec">{s.title}</div>
              {s.options.map((o) => (
                <button type="button" role="menuitemradio" aria-checked={s.value === o.value} className={'dgit' + (s.value === o.value ? ' on' : '')} key={o.value} onClick={() => pick(() => s.onPick(o.value))}>
                  <span className="dgck">{s.value === o.value ? '✓' : ''}</span>
                  {o.icon && <span className="dgoi">{o.icon}</span>}
                  {o.label}
                </button>
              ))}
            </div>
          ))}
          {checks.map((s) => (
            <div key={s.title} role="group" aria-label={s.title}>
              <div className="dgsec">{s.title}</div>
              {s.options.map((o) => (
                <label className={'dgit' + (s.values.includes(o.value) ? ' on' : '')} key={o.value}>
                  <input type="checkbox" checked={s.values.includes(o.value)} onChange={() => toggled(s, o.value)} />
                  {o.label}
                </label>
              ))}
            </div>
          ))}
        </div>
      )}
    </span>
  );
}

export function DocToolbar({
  end,
  q,
  onQ,
  onClear,
  onReload,
  filtering,
  filters,
  view,
  onView,
  onNewFolder,
  sort,
}: {
  /** at the far right of the line */
  end?: ReactNode;
  q: string;
  onQ: (v: string) => void;
  /** back to the unfiltered list */
  onClear: () => void;
  onReload: () => void;
  filtering: boolean;
  filters: CheckSection[];
  view: 'grid' | 'list';
  onView: (v: 'grid' | 'list') => void;
  onNewFolder: () => void;
  sort: Section;
}) {
  const other = view === 'grid' ? 'list' : 'grid';
  const ticked = filters.reduce((n, s) => n + s.values.length, 0);
  const viewLabel = view === 'grid' ? L('ມຸມມອງລາຍການ') : L('ມຸມມອງຮູບຕົວຢ່າງ');
  return (
    <>
    <div className="dgbar">
      <span className="dgnav">
        <button type="button" className="dgib" onClick={onClear} disabled={!filtering} title={L('ກັບຄືນ')} aria-label={L('ກັບຄືນ')}>
          {IC.back}
        </button>
        <button type="button" className="dgib" onClick={onReload} title={L('ໂຫຼດໃໝ່')} aria-label={L('ໂຫຼດໃໝ່')}>
          {IC.reload}
        </button>
      </span>
      <label className="dgsearch">
        {IC.search}
        <input type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder={L('ຄົ້ນຫາເອກະສານ (ຫົວເລື່ອງ ຫຼື ເລກທີ)')} aria-label={L('ຄົ້ນຫາ')} autoComplete="off" />
      </label>
      <div className="dgctl">
        <Menu
          label={L('ກັ່ນຕອງ')}
          className={'dgib' + (ticked ? ' on' : '')}
          button={
            <>
              <svg {...stroke} width="20" height="20" strokeWidth="2" aria-hidden="true">
                <path d="M3 4h18l-7 8.5V19l-4 2v-8.5z" />
              </svg>
              {ticked > 0 && <span className="xrfbadge">{ticked}</span>}
            </>
          }
          checks={filters}
        />
        <Menu label={L('ຈັດລຽງ')} className={'dgib' + (sort.value !== sort.options[0].value ? ' on' : '')} button={sortButton(sort.value)} sections={[sort]} />
      </div>
      <div className="dgctl dgview">
        <button type="button" className="dgib" onClick={() => onView(other)} title={viewLabel} aria-label={viewLabel}>
          {IC[other]}
        </button>
        <button type="button" className="dgib" onClick={onNewFolder} title={L('ສ້າງແຟ້ມໃໝ່')} aria-label={L('ສ້າງແຟ້ມໃໝ່')}>
          {IC.newFolder}
        </button>
      </div>
      {end}
    </div>
    {ticked > 0 && (
      <div className="flchips dgchips">
        {filters.flatMap((s) =>
          s.values.map((v) => (
            <button type="button" className="xrpill" key={s.title + v} onClick={() => toggled(s, v)} title={L('ກົດເພື່ອລຶບຕົວກັ່ນຕອງນີ້')}>
              <b>{s.options.find((o) => o.value === v)?.label ?? v}</b> ✕
            </button>
          )),
        )}
        <button type="button" className="dgclear" onClick={() => filters.forEach((s) => s.onChange([]))}>
          {L('ລ້າງທັງໝົດ')}
        </button>
      </div>
    )}
    </>
  );
}
