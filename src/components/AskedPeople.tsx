import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Opinion } from '../types';
import { L } from '../i18n';
import { fmt } from './DocTable';
import { initials } from './RouteEditor';

/** Who was asked for an opinion. Hover or focus a name: who asked, on which version, when. ✕ takes the person out. */
export function AskedPeople({ opinions, busy, onRemove }: { opinions: Opinion[]; busy: boolean; onRemove: (userId: number) => void }) {
  // someone asked twice is one name, with both requests in the card
  const people = new Map<number, Opinion[]>();
  opinions.forEach((o) => people.set(o.user_id, [...(people.get(o.user_id) ?? []), o]));
  const [tip, setTip] = useState<{ user: number; left: number; top: number } | null>(null);
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    // the list around it scrolls: the card would stay behind
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [tip]);
  const show = (user: number, el: Element) => {
    const r = el.getBoundingClientRect();
    setTip({ user, left: Math.max(8, Math.min(r.left, document.documentElement.clientWidth - 268)), top: r.bottom + 6 });
  };
  const shown = tip && people.get(tip.user);
  return (
    <>
      <ul className="askp">
        {[...people].map(([user, asks]) => {
          const name = asks[0].full_name ?? '';
          return (
            <li key={user} onMouseEnter={(e) => show(user, e.currentTarget)} onMouseLeave={() => setTip(null)}>
              <button type="button" className="askn" aria-describedby={tip?.user === user ? 'asktip' : undefined} onFocus={(e) => show(user, e.currentTarget.parentElement!)} onBlur={() => setTip(null)}>
                <span aria-hidden="true">{initials(name)}</span>
                {name}
              </button>
              {asks.some((o) => o.can_remove) && (
                <button type="button" className="askx" disabled={busy} aria-label={L('ເອົາ {0} ອອກ', name)} onClick={() => onRemove(user)}>
                  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {tip &&
        shown &&
        createPortal(
          <div className="asktip" id="asktip" role="tooltip" style={{ left: tip.left, top: tip.top }}>
            {shown.map((o) => (
              <dl key={o.id}>
                <dt>{L('ຂໍໂດຍ')}</dt>
                <dd>{o.asked_by_name}</dd>
                <dt>{L('ເວີຊັນ')}</dt>
                <dd>{o.version_label ?? '—'}</dd>
                <dt>{L('ເວລາ')}</dt>
                <dd>{fmt(o.created_at)}</dd>
                {o.question && (
                  <>
                    <dt>{L('ຄຳຖາມ')}</dt>
                    <dd>{o.question}</dd>
                  </>
                )}
              </dl>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
