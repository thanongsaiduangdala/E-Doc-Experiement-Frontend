import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import logo from '../assets/apb-logo.png';
import { L } from '../i18n';
import { RailMorph, type PillBox } from './railMorph';

/** "Nok Vongsa" → NV; Lao names keep their first letter */
const initials = (name: string) => {
  const w = name.trim().split(/\s+/);
  return (/^[a-z]/i.test(w[0]) ? w.slice(0, 2).map((x) => x.charAt(0)).join('') : w[0].charAt(0)).toUpperCase();
};

/** The open side menu: brand and close circle, a panel with the menu's list, the person and sign out (the movement is in railMorph.ts) */
export function RailWide({ children, person, from, folding, onClose, onFolded, onLogout }: {
  /** the list, the same one the collapsed menu shows */
  children: ReactNode;
  person: { name: string; seat: string };
  /** the collapsed pill it opens from and closes to; without one it is simply there */
  from: RefObject<PillBox | null>;
  /** the page folds the menu: it closes by itself, then calls onFolded */
  folding: boolean;
  onClose: () => void;
  onFolded: () => void;
  onLogout: () => void;
}) {
  const top = useRef<HTMLDivElement>(null);
  const morph = useRef<RailMorph | null>(null);
  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useLayoutEffect(() => {
    const m = new RailMorph(top.current!.parentElement!);
    morph.current = m;
    if (from.current && !still()) m.open(from.current);
    return () => m.clean();
  }, [from]);
  const close = () => {
    if (still()) onClose();
    else morph.current!.close((from.current ??= { height: 326 }), onClose);
  };

  const was = useRef(folding);
  useLayoutEffect(() => {
    if (was.current === folding) return;
    was.current = folding;
    if (!folding) return morph.current!.reopen(); // left the document again before the menu was closed
    if (still()) return onFolded();
    // another page has come: what was measured on the earlier one no longer counts
    from.current = { height: from.current?.height ?? 326 };
    morph.current!.close(from.current, onFolded, false);
  }, [folding]);

  return (
    <>
      <div className="rwline" ref={top}>
        <div className="rwcard rwbrand">
          <img src={logo} alt="APB" />
          <span>
            <b>{L('ທະນາຄານສົ່ງເສີມກະສິກຳ')}</b>
            <small>E Document</small>
          </span>
        </div>
        <button type="button" className="rwcard rwround rwtab" onClick={close} aria-expanded={true} title={L('ຍຸບແຖບເມນູຂ້າງ')} aria-label={L('ຍຸບແຖບເມນູຂ້າງ')}>
          <svg className="ic turn" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
      </div>
      <div className="rwbox">
      {/* a soft edge from three wide lines: a real shadow would be drawn anew for every frame */}
      <svg className="rwshape" aria-hidden="true">
        <path />
        <path />
        <path />
      </svg>
      <div className="rwcard rwpanel">
        <div className="list">{children}</div>
      </div>
      <svg className="rwshape rim" aria-hidden="true">
        <path />
      </svg>
      </div>
      <div className="rwline">
        <div className="rwcard rwperson">
          <span className="av" aria-hidden="true">
            {initials(person.name)}
          </span>
          <span>
            <b title={person.name}>{person.name}</b>
            <small title={person.seat}>{person.seat}</small>
          </span>
        </div>
        <button type="button" className="rwcard rwround rwout" onClick={onLogout} title={L('ອອກຈາກລະບົບ')} aria-label={L('ອອກຈາກລະບົບ')}>
          <svg className="ic" viewBox="0 0 24 24" width="30" height="30" fill="none" aria-hidden="true">
            <path d="M6.9 10V7.45a5.05 5.05 0 0 1 10.1-.45" fill="none" stroke="currentColor" strokeWidth="2.8" />
            <path fillRule="evenodd" stroke="none" fill="currentColor" d="M4.4 9.6h15.2A1.4 1.4 0 0 1 21 11v10.4A1.6 1.6 0 0 1 19.4 23H4.6A1.6 1.6 0 0 1 3 21.4V11a1.4 1.4 0 0 1 1.4-1.4zM12 13.3a1.5 1.5 0 0 0-.75 2.8V18h1.500v-1.9a1.5 1.5 0 0 0-.75-2.8z" />
          </svg>
        </button>
      </div>
    </>
  );
}
