import { useEffect, useState, type FocusEvent, type MouseEvent, type ReactNode } from 'react';
import logo from '../assets/apb-logo.png';
import { L } from '../i18n';

/* The sidebar: the items of Prototype/E-Doc_Platform.html (MODS, SUBS) that have a page here, laid out as a collapsible card */

/* solid icons; `cut` draws the details in the colour behind the icon */
const cut = { fill: 'none', stroke: 'var(--ic-cut)', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const ICONS = {
  dash: (
    <>
        <rect x="3" y="3" width="8" height="8" rx="2" />
        <rect x="13" y="3" width="8" height="5" rx="1.5" />
        <rect x="13" y="10" width="8" height="11" rx="2" />
        <rect x="3" y="13" width="8" height="8" rx="2" />
    </>
  ),
  doc: (
    <>
      <path d="M7 2.5h7.5L20 8v11.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z" />
      <path d="M9 12.5h7M9 16.5h5" {...cut} />
    </>
  ),
  flow: (
    <>
      <path d="M6 5v14M6 12h11" {...line} />
      <circle cx="6" cy="5" r="3.2" />
      <circle cx="6" cy="19" r="3.2" />
      <circle cx="18" cy="12" r="3.2" />
    </>
  ),
  gear: <path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" />,
  out: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M8 12h8M13 8.500l3.500 3.500-3.500 3.500" {...cut} />
    </>
  ),
};
const Icon = ({ name, className = 'ic' }: { name: keyof typeof ICONS; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    {ICONS[name]}
  </svg>
);

/* the collapsed rail exists only beside the page; under 900px the menu is a top row */
const WIDE = '(min-width: 901px)';
type Sub = { label: string; view: string; perm?: string };
type Mod = { id: string; label: string; icon: keyof typeof ICONS; view?: string; subs?: Sub[] };

const MODS: Mod[] = [
  { id: 'dash', label: L('Dashboard ແລະ ຕິດຕາມ'), icon: 'dash', view: 'dash' },
  { id: 'docs', label: L('ເອກະສານ ແລະ ເລກທີ'), icon: 'doc', subs: [{ label: L('ສ້າງເອກະສານ'), view: 'docs' }] },
  {
    id: 'flow',
    label: L('ສາຍການອະນຸມັດ'),
    icon: 'flow',
    subs: [
      { label: L('ກ່ອງເຂົ້າ'), view: 'inbox' },
      { label: L('ເອກະສານທັງໝົດ'), view: 'all' },
      { label: L('ແບບຟອມ & ສາຍອະນຸມັດ'), view: 'forms', perm: 'forms:read' },
    ],
  },
  {
    id: 'admin',
    label: L('ຕັ້ງຄ່າ'),
    icon: 'gear',
    subs: [
      { label: L('ບົດບາດ ແລະ ສິດ'), view: 'roles', perm: 'roles:read' },
      { label: L('ຜູ້ໃຊ້ ແລະ ບົດບາດ'), view: 'users', perm: 'users:read' },
    ],
  },
];

type Props = {
  page: string;
  todo: number;
  can: (p: string) => boolean;
  go: (view: string) => void;
  mini: boolean;
  setMini: (v: boolean) => void;
  onLogout: () => void;
};

export function Rail({ page, todo, can, go, mini, setMini, onLogout }: Props) {
  // the group the person opened or closed by hand; the current page's group is open otherwise
  const [rail, setRail] = useState<Record<string, boolean>>({});
  // a new page (bell, Back, a link) folds the menu back to its own group
  useEffect(() => setRail({}), [page]);
  // label beside an icon of the collapsed rail; fixed, so the scrolling list cannot clip it
  const [tip, setTip] = useState<{ text: string; top: number; left: number } | null>(null);
  const hint = (text: string) => {
    const show = (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
      if (!mini || !window.matchMedia(WIDE).matches) return;
      const r = e.currentTarget.getBoundingClientRect();
      setTip({ text, top: r.top + r.height / 2, left: r.right + 14 });
    };
    return { 'aria-label': mini ? text : undefined, onMouseEnter: show, onFocus: show, onMouseLeave: () => setTip(null), onBlur: () => setTip(null) };
  };

  const active = MODS.find((m) => m.view === page || m.subs?.some((s) => s.view === page))?.id;
  const isOpen = (id: string) => rail[id] === true || (active === id && rail[id] !== false);
  const allowed = (s: Sub) => !s.perm || can(s.perm);

  function pick(m: Mod) {
    setTip(null);
    if (!m.subs) return go(m.view!);
    const first = m.subs.find(allowed)?.view;
    // collapsed: the sub-items are hidden, so widen the rail and show this group's
    const widen = mini && window.matchMedia(WIDE).matches;
    if (widen) setMini(false);
    const open = widen || !isOpen(m.id);
    if (active === m.id || !first) setRail({ ...(active && { [active]: active === m.id && open }), [m.id]: open }); // one group open at a time
    else go(first);
  }

  const item = (m: Mod) => {
    const open = !!m.subs && isOpen(m.id);
    const nodes: ReactNode[] = [
      <button
        key={m.id}
        type="button"
        className={'navi' + (active === m.id ? ' on' : open ? ' open' : '')}
        aria-expanded={m.subs ? open : undefined}
        onClick={() => pick(m)}
        {...hint(m.label)}
      >
        <Icon name={m.icon} />
        <span className="nt">{m.label}</span>
        {m.subs && (
          <svg className="pm" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M5 12h14" />
            {/* turns flat to make the minus */}
            <path className="v" d="M12 5v14" />
          </svg>
        )}
        {m.id === 'flow' && todo > 0 && <span className="dot" />}
      </button>,
    ];
    // always rendered, so that closing can slide too; a closed one is hidden from mouse and keyboard
    if (m.subs)
      nodes.push(
        <div key={m.id + '-subs'} className={'fold' + (open ? ' open' : '')}>
          <div className="clip">
            <div className="subw" role="group" aria-label={m.label}>
              {m.subs.filter(allowed).map((s) => (
                <button
                  key={s.view}
                  type="button"
                  className={'subn' + (page === s.view ? ' on' : '')}
                  aria-current={page === s.view ? 'page' : undefined}
                  onClick={() => go(s.view)}
                >
                  {s.label}
                  {s.view === 'inbox' && todo > 0 && <span className="nbadge">{todo}</span>}
                </button>
              ))}
            </div>
          </div>
        </div>,
      );
    return nodes;
  };

  const toggle = mini ? L('ຂະຫຍາຍແຖບເມນູຂ້າງ') : L('ຍຸບແຖບເມນູຂ້າງ');
  return (
    <>
    <nav className={'rail' + (mini ? ' mini' : '')} aria-label={L('ເມນູ')}>
      <div className="brand">
        <img src={logo} alt="APB" />
        <div className="bt">
          <b>{L('ທະນາຄານສົ່ງເສີມກະສິກຳ')}</b>
          <span>E Document</span>
        </div>
        <button type="button" className="railtab" aria-expanded={!mini} aria-label={toggle} title={toggle} onClick={() => (setTip(null), setMini(!mini))}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={mini ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} />
          </svg>
        </button>
      </div>
      <div className="list" onScroll={() => setTip(null)}>
        {/* a group with nothing this person may open is left out */}
        {MODS.filter((m) => !m.subs || m.subs.some(allowed)).map(item)}
      </div>
      <div className="foot">
        <div className="sep" aria-hidden="true" />
        <button type="button" className="navi out" onClick={onLogout} {...hint(L('ອອກຈາກລະບົບ'))}>
          <Icon name="out" />
          <span className="nt">{L('ອອກຈາກລະບົບ')}</span>
        </button>
      </div>
      {mini && tip && (
        <div className="rtip" role="tooltip" style={{ top: tip.top, left: tip.left }}>
          {tip.text}
        </div>
      )}
    </nav>
    </>
  );
}
