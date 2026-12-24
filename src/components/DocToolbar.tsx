import { useEffect, useRef, useState, type ReactNode } from 'react';

/* The bar above the document gallery (prototype .dgbar / dgCtl): back, reload, search, filter, view, sort */

export type Option = { value: string; label: string };
export type Section = { title: string; value: string; options: Option[]; onPick: (v: string) => void };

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
  list: (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
      <path fillRule="evenodd" d="M3 4h18v16H3V4zm2 2v3h14V6H5zm0 5v2h14v-2H5zm0 4v3h14v-3H5z" />
    </svg>
  ),
  sort: (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
      <text x="1" y="10" fontSize="9.5" fontWeight="700">
        A
      </text>
      <text x="1" y="21" fontSize="9.5" fontWeight="700">
        Z
      </text>
      <path d="M16 4v13h-3l4.5 4.5L22 17h-3V4z" />
    </svg>
  ),
};

/** a button with a list that closes on a pick, a click elsewhere or Escape */
function Menu({ label, className, button, sections, footer }: { label: string; className: string; button: ReactNode; sections: Section[]; footer?: { label: string; onClick: () => void } }) {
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
      <button type="button" className={className} title={label} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        {button}
      </button>
      {open && (
        <div className="dgmenu" role="menu">
          {sections.map((s) => (
            <div key={s.title}>
              <div className="dgsec">{s.title}</div>
              {s.options.map((o) => (
                <button type="button" role="menuitemradio" aria-checked={s.value === o.value} className={'dgit' + (s.value === o.value ? ' on' : '')} key={o.value} onClick={() => pick(() => s.onPick(o.value))}>
                  <span className="dgck">{s.value === o.value ? '✓' : ''}</span>
                  {o.label}
                </button>
              ))}
            </div>
          ))}
          {footer && (
            <button type="button" role="menuitem" className="dgit" onClick={() => pick(footer.onClick)}>
              {footer.label}
            </button>
          )}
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
  filterLabel,
  filters,
  view,
  onView,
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
  filterLabel: string;
  filters: Section[];
  view: 'grid' | 'list';
  onView: (v: 'grid' | 'list') => void;
  sort: Section;
}) {
  const other = view === 'grid' ? 'list' : 'grid';
  const viewLabel = view === 'grid' ? 'ມຸມມອງລາຍການ' : 'ມຸມມອງຮູບຕົວຢ່າງ';
  return (
    <div className="dgbar">
      <span className="dgnav">
        <button type="button" className="dgib" onClick={onClear} disabled={!filtering} title="ກັບຄືນ" aria-label="ກັບຄືນ">
          {IC.back}
        </button>
        <button type="button" className="dgib" onClick={onReload} title="ໂຫຼດໃໝ່" aria-label="ໂຫຼດໃໝ່">
          {IC.reload}
        </button>
      </span>
      <label className="dgsearch">
        {IC.search}
        <input type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder="ຄົ້ນຫາເອກະສານ (ຫົວເລື່ອງ ຫຼື ເລກທີ)" aria-label="ຄົ້ນຫາ" autoComplete="off" />
      </label>
      <div className="dgctl">
        <Menu
          label="ກັ່ນຕອງ"
          className={'dgtx' + (filtering ? ' on' : '')}
          button={
            <>
              {filterLabel} <span className="dgcar">▾</span>
            </>
          }
          sections={filters}
          footer={filtering ? { label: 'ລ້າງຕົວກັ່ນຕອງ', onClick: onClear } : undefined}
        />
        <button type="button" className="dgib" onClick={() => onView(other)} title={viewLabel} aria-label={viewLabel}>
          {IC[other]}
        </button>
        <Menu label="ຈັດລຽງ" className={'dgib' + (sort.value !== sort.options[0].value ? ' on' : '')} button={IC.sort} sections={[sort]} />
      </div>
      {end}
    </div>
  );
}
