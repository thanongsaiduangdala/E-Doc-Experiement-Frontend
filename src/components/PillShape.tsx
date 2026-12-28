import { useEffect, useLayoutEffect, useRef } from 'react';

const W = 60;
/** room beside the pill for the bulge */
const SIDE = 9;
const BULGE = 7.5;
const SPREAD = 40;

/** Outline of a standing pill whose sides swell around y */
function outline(h: number, y: number, amount: number) {
  const r = W / 2;
  const right: string[] = [];
  const left: string[] = [];
  const step = 0.5; // fine enough for round ends
  for (let i = 0; i <= Math.ceil((h - 2) / step); i++) {
    const at = Math.min(h - 1, 1 + i * step);
    const cap = Math.max(0, r - (at - 1), r - (h - 1 - at));
    const half = Math.sqrt(Math.max(0, r * r - cap * cap));
    const x = half + BULGE * amount * Math.exp(-(((at - y) / SPREAD) ** 2)) * (half / r);
    right.push(`${(SIDE + r + x).toFixed(2)} ${at}`);
    left.unshift(`${(SIDE + r - x).toFixed(2)} ${at}`);
  }
  return `M${right.join('L')}L${left.join('L')}Z`;
}

/** The background of the collapsed menu. `at`: the middle of the item under the pointer, on the screen; null = none */
export function PillShape({ at }: { at: number | null }) {
  const svg = useRef<SVGSVGElement>(null);
  const now = useRef({ y: 0, amount: 0 });
  const frame = useRef(0);

  const draw = () => {
    const el = svg.current;
    const h = el?.parentElement?.clientHeight ?? 0;
    if (!el || h < W) return;
    el.setAttribute('viewBox', `0 0 ${W + 2 * SIDE} ${h}`);
    el.querySelectorAll('path').forEach((p) => p.setAttribute('d', outline(h, now.current.y, now.current.amount)));
  };
  useLayoutEffect(() => {
    const box = svg.current!.parentElement!.getBoundingClientRect();
    // an item outside the pill (sign out) does not bend it
    const on = at !== null && at > box.top && at < box.bottom;
    const goal = { y: on ? at - box.top : now.current.y, amount: on ? 1 : 0 };
    if (now.current.amount < 0.02) now.current.y = goal.y;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      now.current = goal;
      return draw();
    }
    const move = () => {
      const n = now.current;
      n.y += (goal.y - n.y) * 0.24;
      n.amount += (goal.amount - n.amount) * 0.2;
      const done = Math.abs(goal.y - n.y) < 0.3 && Math.abs(goal.amount - n.amount) < 0.01;
      if (done) now.current = goal;
      draw();
      if (!done) frame.current = requestAnimationFrame(move);
    };
    frame.current = requestAnimationFrame(move);
    return () => cancelAnimationFrame(frame.current);
  }, [at]);
  useEffect(() => {
    const ro = new ResizeObserver(draw);
    ro.observe(svg.current!.parentElement!);
    return () => ro.disconnect();
  }, []);

  return (
    <svg className="pillbg" ref={svg} aria-hidden="true">
      <path />
      <path className="rim" />
    </svg>
  );
}
