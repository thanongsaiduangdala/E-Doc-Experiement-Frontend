import { useEffect, useRef, useState } from 'react';
import type { Notice, NoticeState } from '../notices';
import { L } from '../i18n';
import { initials } from './RouteEditor';

/** The rows of the bell's list and of the notification page: who did what, when, and a ⋮ menu */
export function NoticeList({ rows, state, onChange, onOpen }: { rows: Notice[]; state: NoticeState; onChange: (s: NoticeState) => void; onOpen: () => void }) {
  const [menu, setMenu] = useState<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (menu === null) return;
    const away = (e: Event) => !(e.target as Element).closest?.('.ncmenu, .ncdots') && setMenu(null);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation(); // the list around it stays open
      setMenu(null);
      list.current?.querySelector<HTMLElement>('.ncdots[aria-expanded="true"]')?.focus();
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc, true);
    };
  }, [menu]);
  if (!rows.length) return <p className="ncnone muted">{L('ບໍ່ມີແຈ້ງເຕືອນ')}</p>;
  return (
    <ul className="ncl" ref={list}>
      {rows.map((n) => {
        const seen = state.read.includes(n.id);
        const read = { ...state, read: [...state.read, n.id] };
        return (
          <li key={n.id} className={'nci' + (seen ? '' : ' un')}>
            <span className="ncav" style={{ background: n.color }} aria-hidden="true">
              {initials(n.from)}
            </span>
            {/* this button covers the whole row */}
            <button
              type="button"
              className="nco"
              onClick={() => {
                if (!seen) onChange(read);
                onOpen();
              }}
            >
              <b>{n.from}</b> {n.text} <b>{n.doc}</b>
              <small>
                {n.kind} • {n.time}
              </small>
            </button>
            <button type="button" className="ncdots" aria-haspopup="menu" aria-expanded={menu === n.id} aria-label={L('ຕົວເລືອກ')} onClick={() => setMenu(menu === n.id ? null : n.id)}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                <circle cx="12" cy="5" r="1.8" />
                <circle cx="12" cy="12" r="1.8" />
                <circle cx="12" cy="19" r="1.8" />
              </svg>
            </button>
            {menu === n.id && (
              <div className="ncmenu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  autoFocus
                  onClick={() => {
                    onChange(seen ? { ...state, read: state.read.filter((x) => x !== n.id) } : read);
                    setMenu(null);
                  }}
                >
                  {seen ? L('ໝາຍວ່າຍັງບໍ່ອ່ານ') : L('ໝາຍວ່າອ່ານແລ້ວ')}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onChange({ ...state, removed: [...state.removed, n.id] });
                    setMenu(null);
                  }}
                >
                  {L('ເອົາອອກ')}
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
