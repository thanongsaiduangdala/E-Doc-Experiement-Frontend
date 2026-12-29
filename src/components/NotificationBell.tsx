import { useEffect, useRef, useState } from 'react';
import { L } from '../i18n';
import { noticesOf, unreadOf, type NoticeState } from '../notices';
import { NoticeList } from './NoticeList';

const SHOWN = 5;

/** The bell and the list hanging under it (prototype .ncp). What was read is kept by App: the bell moves between pages. */
export function NotificationBell({ state, onChange, onOpen, onAll }: { state: NoticeState; onChange: (s: NoticeState) => void; onOpen: () => void; /** the page with all of them */ onAll: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const unread = unreadOf(state);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      bell.current?.focus();
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  const leave = (to: () => void) => {
    setOpen(false);
    to();
  };
  return (
    <div className="ncbox" ref={box}>
      <button ref={bell} type="button" className="bell" onClick={() => setOpen(!open)} aria-haspopup="dialog" aria-expanded={open} aria-label={L('ແຈ້ງເຕືອນ: ຍັງບໍ່ອ່ານ {0}', unread)} title={L('ແຈ້ງເຕືອນ')}>
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />
        </svg>
        {unread > 0 && <span className="nbadge">{unread}</span>}
      </button>
      {open && (
        <div className="ncp" role="dialog" aria-label={L('ແຈ້ງເຕືອນ')}>
          <div className="ncph">
            <b>{L('ແຈ້ງເຕືອນ')}</b>
          </div>
          <NoticeList rows={noticesOf(state).slice(0, SHOWN)} state={state} onChange={onChange} onOpen={() => leave(onOpen)} />
          <button type="button" className="ncf" onClick={() => leave(onAll)}>
            {L('ເບິ່ງເພີ່ມເຕີມ¦notice')}
          </button>
        </div>
      )}
    </div>
  );
}
