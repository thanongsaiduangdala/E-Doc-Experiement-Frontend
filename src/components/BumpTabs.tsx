import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface BumpTab<T extends string> {
  id: T;
  label: string;
  /** the shapes inside a 24 × 24 icon */
  icon: ReactNode;
  count?: number;
}

const BAR = 56;

/** where the line rises, and how much wider than usual, for a long label */
type Spot = { x: number; more: number };

/** The line along the bottom of the bar that rises over x and comes down again. */
function line(w: number, { x, more }: Spot) {
  const l = x - more;
  const r = x + more;
  const low = BAR - 2;
  const top = 4;
  return `M0 ${low}H${l - 56}C${l - 32} ${low} ${l - 38} ${top} ${l - 9} ${top}H${r + 9}C${r + 38} ${top} ${r + 32} ${low} ${r + 56} ${low}H${w}`;
}

/** Tabs in a white box; a gold line runs along its bottom and curves up around the chosen one, sliding there */
export function BumpTabs<T extends string>({ tabs, value, onChange }: { tabs: BumpTab<T>[]; value: T; onChange: (id: T) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const at = useRef<Spot | null>(null);
  const index = tabs.findIndex((t) => t.id === value);

  const draw = (x: Spot) => {
    const el = root.current;
    if (!el) return;
    at.current = x;
    const w = el.clientWidth;
    el.querySelector('svg')!.setAttribute('viewBox', `0 0 ${w} ${BAR}`);
    el.querySelector('svg path')!.setAttribute('d', line(w, x));
  };
  const goal = (): Spot => {
    const b = root.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    // the label stands where the line is about 38px from the middle
    return b ? { x: b.offsetLeft + b.offsetWidth / 2, more: Math.max(0, b.querySelector<HTMLElement>('.lb')!.offsetWidth / 2 - 32) } : { x: 0, more: 0 };
  };

  useLayoutEffect(() => {
    const to = goal();
    const from = at.current;
    if (from === null || (from.x === to.x && from.more === to.more) || matchMedia('(prefers-reduced-motion: reduce)').matches) return draw(to);
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - start) / 340);
      const k = 1 - (1 - t) ** 3;
      draw({ x: from.x + (to.x - from.x) * k, more: from.more + (to.more - from.more) * k });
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
          <span className="lb">{t.label}</span>
        </button>
      ))}
    </div>
  );
}
