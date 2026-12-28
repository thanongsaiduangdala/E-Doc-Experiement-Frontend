import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface BumpTab<T extends string> {
  id: T;
  label: string;
  /** the shapes inside a 24 × 24 icon */
  icon: ReactNode;
  count?: number;
}

const BAR = 56;

/** The line along the bottom of the bar that rises over x and comes down again. */
function line(w: number, x: number) {
  const low = BAR - 2;
  const top = 4;
  return `M0 ${low}H${x - 56}C${x - 32} ${low} ${x - 38} ${top} ${x - 9} ${top}H${x + 9}C${x + 38} ${top} ${x + 32} ${low} ${x + 56} ${low}H${w}`;
}

/** Tabs in a white box; a gold line runs along its bottom and curves up around the chosen one, sliding there */
export function BumpTabs<T extends string>({ tabs, value, onChange }: { tabs: BumpTab<T>[]; value: T; onChange: (id: T) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const at = useRef<number | null>(null);
  const index = tabs.findIndex((t) => t.id === value);

  const draw = (x: number) => {
    const el = root.current;
    if (!el) return;
    at.current = x;
    const w = el.clientWidth;
    el.querySelector('svg')!.setAttribute('viewBox', `0 0 ${w} ${BAR}`);
    el.querySelector('svg path')!.setAttribute('d', line(w, x));
  };
  const goal = () => {
    const b = root.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    return b ? b.offsetLeft + b.offsetWidth / 2 : 0;
  };

  useLayoutEffect(() => {
    const to = goal();
    const from = at.current;
    if (from === null || from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return draw(to);
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - start) / 340);
      draw(from + (to - from) * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [index]);
  useEffect(() => {
    const ro = new ResizeObserver(() => draw(goal()));
    ro.observe(root.current!);
    return () => ro.disconnect();
  }, []);

  function key(e: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (index + step + tabs.length) % tabs.length;
    onChange(tabs[next].id);
    root.current?.querySelectorAll<HTMLElement>('[role=tab]')[next].focus();
  }

  return (
    <div className="bump" role="tablist" ref={root} onKeyDown={key}>
      <svg aria-hidden="true" preserveAspectRatio="none">
        <path />
      </svg>
      {tabs.map((t) => (
        <button type="button" role="tab" key={t.id} aria-selected={t.id === value} tabIndex={t.id === value ? 0 : -1} onClick={() => onChange(t.id)}>
          <span className="ic">
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {t.icon}
            </svg>
            {!!t.count && <i>{t.count > 99 ? '99+' : t.count}</i>}
          </span>
          {t.label}
        </button>
      ))}
    </div>
  );
}
