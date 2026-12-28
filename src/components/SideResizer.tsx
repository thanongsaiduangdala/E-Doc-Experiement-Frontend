import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { L } from '../i18n';

const KEY = 'edoc.sideWidth';
const MIN = 280;
/** the document keeps at least this much, with the gap; the same number is in styles.css (.dtrow) */
const REST = 438;

/** The width of the right column, null = the normal one: 30% (styles.css, .dtrow). Remembered in this browser. */
export function useSideWidth() {
  const [width, setWidth] = useState<number | null>(() => {
    try {
      const w = Number(localStorage.getItem(KEY));
      return w ? Math.max(MIN, w) : null;
    } catch {
      return null;
    }
  });
  const save = (w: number | null) => {
    try {
      if (w === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, String(w));
    } catch {
      /* it then only lasts until the page is closed */
    }
  };
  return { width, setWidth, save, style: (width === null ? {} : { '--side': `${width}px` }) as CSSProperties };
}

/** The line between two columns: drag it, use ← →, or double-click to go back to the normal width */
export function SideResizer({ width, setWidth, save }: Pick<ReturnType<typeof useSideWidth>, 'width' | 'setWidth' | 'save'>) {
  const bar = useRef<HTMLDivElement>(null);
  const room = () => (bar.current?.parentElement?.clientWidth ?? 1200) - REST;
  const fit = (w: number) => Math.round(Math.max(MIN, Math.min(room(), w)));
  /** what the column measures now, also when it has its normal width */
  const current = () => Math.round(bar.current!.parentElement!.getBoundingClientRect().right - bar.current!.getBoundingClientRect().right);
  function set(w: number | null) {
    const to = w === null ? null : fit(w);
    setWidth(to);
    save(to);
  }

  function drag(e: PointerEvent<HTMLDivElement>) {
    if (e.button) return;
    e.preventDefault(); // no text selection while dragging
    const el = e.currentTarget;
    const x = e.clientX;
    const from = current();
    let now = from;
    el.setPointerCapture(e.pointerId);
    el.classList.add('drag');
    const move = (m: globalThis.PointerEvent) => setWidth((now = fit(from + x - m.clientX)));
    const stop = () => {
      el.classList.remove('drag');
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', stop);
      el.removeEventListener('pointercancel', stop);
      save(now);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', stop);
    el.addEventListener('pointercancel', stop);
  }
  function key(e: KeyboardEvent) {
    const by = { ArrowLeft: 24, ArrowRight: -24 }[e.key];
    if (!by) return;
    e.preventDefault();
    set(current() + by);
  }

  const label = L('ລາກເພື່ອປັບຄວາມກວ້າງ · ກົດສອງຄັ້ງເພື່ອຣີເຊັດ');
  return (
    <div className="sizer" ref={bar} role="separator" aria-orientation="vertical" aria-label={label} aria-valuenow={width ?? undefined} aria-valuemin={MIN} title={label} tabIndex={0} onPointerDown={drag} onDoubleClick={() => set(null)} onKeyDown={key}>
      <span>
        <svg viewBox="0 0 16 14" width="16" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path className="halo" d="M1.5 7h13M5 3.5 1.5 7 5 10.5M11 3.5 14.5 7 11 10.5" />
          <path d="M1.5 7h13M5 3.5 1.5 7 5 10.5M11 3.5 14.5 7 11 10.5" />
        </svg>
      </span>
    </div>
  );
}
