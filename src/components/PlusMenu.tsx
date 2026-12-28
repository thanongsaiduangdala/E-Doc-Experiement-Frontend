import { useEffect, useRef, useState } from 'react';
import { L } from '../i18n';

export interface PlusItem {
  label: string;
  icon: string;
  onPick: () => void;
}

/** The round ＋ at the bottom right: opens one button for each thing that can be made (prototype .fxfab, fxChoose) */
export function PlusMenu({ items }: { items: PlusItem[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const plus = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      plus.current?.focus();
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  return (
    <div className="fxbox" ref={box}>
      {open && (
        <div className="fxmenu" role="menu" aria-label={L('ສ້າງໃໝ່')}>
          {items.map((x) => (
            <button
              type="button"
              role="menuitem"
              className="btn"
              key={x.label}
              onClick={() => {
                setOpen(false);
                x.onPick();
              }}
            >
              <span>{x.label}</span>
              <i className="ndfabi" aria-hidden="true">
                {x.icon}
              </i>
            </button>
          ))}
        </div>
      )}
      <button ref={plus} type="button" className={'btn fxfab' + (open ? ' open' : '')} title={L('ສ້າງໃໝ່')} aria-label={L('ສ້າງໃໝ່')} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </div>
  );
}
