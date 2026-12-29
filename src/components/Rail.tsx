import { useEffect, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from 'react';
import logo from '../assets/apb-logo.png';
import { L } from '../i18n';
import { PillShape } from './PillShape';
import { RailWide } from './RailWide';
import { places, type PillBox } from './railMorph';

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
  bell: (
    <>
      <path d="M12 2.5a6.5 6.5 0 0 0-6.5 6.5v4.5L3.5 17v1h17v-1l-2-3.5V9A6.5 6.5 0 0 0 12 2.5z" />
      <path d="M9.5 21h5" {...line} />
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
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" {...line} />
      <path d="M15.5 15.5 21 21" {...line} />
    </>
  ),
  /* an open padlock */
  out: (
    <>
      <path d="M6.9 10V7.45a5.05 5.05 0 0 1 10.1-.45" fill="none" stroke="currentColor" strokeWidth="2.8" />
      <path fillRule="evenodd" stroke="none" fill="currentColor" d="M4.4 9.6h15.2A1.4 1.4 0 0 1 21 11v10.4A1.6 1.6 0 0 1 19.4 23H4.6A1.6 1.6 0 0 1 3 21.4V11a1.4 1.4 0 0 1 1.4-1.4zM12 13.3a1.5 1.5 0 0 0-.75 2.8V18h1.500v-1.9a1.5 1.5 0 0 0-.75-2.8z" />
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
/** follows the window across the 900px line */
function useBeside() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const m = window.matchMedia(WIDE);
    const f = () => setWide(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return wide;
}
type Sub = { label: string; view: string; perm?: string; /** shown only without this permission */ without?: string };
type Mod = { id: string; label: string; icon: keyof typeof ICONS; view?: string; subs?: Sub[]; /** the sub-item the group opens on, when not its first */ first?: string };

const MODS: Mod[] = [
  { id: 'dash', label: L('Dashboard ແລະ ຕິດຕາມ'), icon: 'dash', view: 'dash' },
  { id: 'notices', label: L('ແຈ້ງເຕືອນ'), icon: 'bell', view: 'notices' },
  { id: 'docs', label: L('ເອກະສານ ແລະ ເລກທີ'), icon: 'doc', first: 'docs', subs: [
    { label: L('ແຟ້ມເອກະສານ'), view: 'files' },
    { label: L('ສ້າງເອກະສານ'), view: 'docs' },
    { label: L('ຈົດໝາຍເຂົ້າ / ອອກ'), view: 'reg' },
  ] },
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
      { label: L('ການຢືນຢັນຕົວຕົນ'), view: 'auth' },
      { label: L('ບົດບາດ ແລະ ສິດ'), view: 'roles', perm: 'roles:read' },
      { label: L('ຜູ້ໃຊ້ ແລະ ບົດບາດ'), view: 'users', perm: 'users:read' },
      { label: L('ມອບສິດ / ຮັກສາການແທນ'), view: 'deleg' },
      { label: L('ລາຍນ້ຳ (Watermark)'), view: 'wm', perm: 'system:read' },
      { label: L('ບັນຊີ ແລະ ການເຂົ້າລະບົບ'), view: 'login', perm: 'audit:read' },
      { label: L('ການເຂົ້າລະບົບຂອງຂ້ອຍ'), view: 'login', without: 'audit:read' },
    ],
  },
  { id: 'search', label: L('ຄົ້ນຫາ ແລະ ຈັດເກັບ'), icon: 'search', view: 'search' },
];

type Props = {
  page: string;
  todo: number;
  /** notifications not read yet */
  unread: number;
  can: (p: string) => boolean;
  go: (view: string) => void;
  mini: boolean;
  setMini: (v: boolean) => void;
  onLogout: () => void;
  person: { name: string; seat: string };
};

export function Rail({ page, todo, unread, can, go, mini, setMini, onLogout, person }: Props) {
  const beside = useBeside();
  // a menu folded by the page (opening a document) stays until its closing movement is done
  const [wide, setWide] = useState(!mini);
  if (wide !== !mini && (!mini || !beside)) setWide(!mini);
  const shown = beside && (wide || !mini);
  /** the collapsed pill, for the opening movement; none when the page starts with the menu open */
  const pill = useRef<PillBox | null>(null);
  const widen = () => {
    const list = document.querySelector<HTMLElement>('.rail.mini .list');
    pill.current = list && beside ? { height: list.offsetHeight, page: places() } : null;
    setMini(false);
  };
  // the group the person opened or closed by hand; the current page's group is open otherwise
  const [rail, setRail] = useState<Record<string, boolean>>({});
  // a new page (bell, Back, a link) folds the menu back to its own group
  useEffect(() => setRail({}), [page]);
  // label beside an icon of the collapsed rail; fixed, so the scrolling list cannot clip it
  const [tip, setTip] = useState<{ text: string; top: number; left: number } | null>(null);
  const hint = (text: string) => {
    const show = (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
      if (!mini || shown || !window.matchMedia(WIDE).matches) return;
      const r = e.currentTarget.getBoundingClientRect();
      setTip({ text, top: r.top + r.height / 2, left: r.right + 22 });
    };
    return { 'aria-label': mini && !shown ? text : undefined, onMouseEnter: show, onFocus: show, onMouseLeave: () => setTip(null), onBlur: () => setTip(null) };
  };

  const active = MODS.find((m) => m.view === page || m.subs?.some((s) => s.view === page))?.id;
  const isOpen = (id: string) => rail[id] === true || (active === id && rail[id] !== false);
  const allowed = (s: Sub) => (!s.perm || can(s.perm)) && !(s.without && can(s.without));

  function pick(m: Mod) {
    setTip(null);
    if (!m.subs) return go(m.view!);
    const first = m.first ?? m.subs.find(allowed)?.view;
    // collapsed: the sub-items are hidden, so widen the rail and show this group's
    const grow = mini && !shown && window.matchMedia(WIDE).matches;
    if (grow) widen();
    const open = grow || !isOpen(m.id);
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
        {m.id === 'notices' && unread > 0 && (!mini || shown) && <span className="nbadge">{unread}</span>}
        {((m.id === 'flow' && todo > 0) || (m.id === 'notices' && unread > 0)) && <span className="dot" />}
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

  /* a group with nothing this person may open is left out */
  const items = MODS.filter((m) => !m.subs || m.subs.some(allowed)).map(item);
  if (shown)
    return (
      <nav className="rail wide" aria-label={L('ເມນູ')}>
        <RailWide person={person} from={pill} folding={mini} onClose={() => (setWide(false), setMini(true))} onFolded={() => setWide(false)} onLogout={onLogout}>
          {items}
        </RailWide>
      </nav>
    );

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
        <button type="button" className="railtab" aria-expanded={!mini} aria-label={toggle} title={toggle} onClick={() => (setTip(null), mini ? widen() : setMini(true))}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={mini ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} />
          </svg>
        </button>
      </div>
      <div className="railpill">
        {mini && <PillShape at={tip?.top ?? null} />}
        <div className="list" onScroll={() => setTip(null)}>
          {items}
        </div>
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
