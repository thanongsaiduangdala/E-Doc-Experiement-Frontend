import { useEffect, useRef, type ReactNode } from 'react';
import { L } from '../i18n';

/** The document alone on the whole screen (prototype .vwo). Only Esc and ✕ close it, a click beside the page does not. */
export function FullDoc({ title, tools, wide, onClose, children }: { title: string; /** buttons left of ✕ */ tools?: ReactNode; /** two pages side by side */ wide?: boolean; onClose: () => void; children: ReactNode }) {
  const view = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onClose);
  done.current = onClose;
  const close = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    done.current();
  };
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    // The viewer itself goes full screen, not the whole page: otherwise the wheel scrolls the page behind it.
    // Where the browser refuses, it still covers the page.
    view.current?.requestFullscreen?.().catch(() => undefined);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const left = () => !document.fullscreenElement && done.current();
    window.addEventListener('keydown', key);
    window.addEventListener('hashchange', close);
    document.addEventListener('fullscreenchange', left);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('hashchange', close);
      document.removeEventListener('fullscreenchange', left);
      before?.focus();
    };
  }, []);
  return (
    <div className={'fulld' + (wide ? ' wide' : '')} ref={view} role="dialog" aria-modal="true" aria-label={title}>
      <div className="fulldt">
        {tools}
        <button type="button" className="btn sm sec" onClick={close} title={L('ປິດ')} aria-label={L('ປິດ')}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="fulldb" ref={box} tabIndex={-1}>
        <div className="fulldp">{children}</div>
      </div>
    </div>
  );
}
