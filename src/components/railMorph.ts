/* The side menu opening and closing: the pill of the collapsed menu stretches into the panel, its top ahead of its bottom.

   To stay smooth, the page is laid out once, at the start, in its final width. After that a frame only moves, stretches,
   fades or clips things that are already drawn; nothing on the page may change its size while this runs. */

/** the collapsed pill, and where the parts of the page stood beside it */
export interface PillBox {
  height: number;
  page?: Places;
}
type Places = Map<HTMLElement, DOMRect>;

const OPEN_MS = 520;
const CLOSE_MS = 380;
const PILL = 60;
/** the collapsed menu stands this much further to the right */
const SHIFT = 4;
/** what the collapsed menu takes of the page's width, margins included (.rail.mini) */
const MINI = 87;
/** the collapsed menu's rows: 46px circles, 6px apart, 10px from the ends */
const ROW = 52;
const FIRST = 33;
/** how far the bottom of the panel trails its top */
const LAG = 0.2;
const STEPS = 48;
const USED = ['transform', 'transform-origin', 'will-change', 'clip-path', 'opacity', 'width', 'margin-right'];

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const t = clamp(x);
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The parts of the page that move when the menu changes its width: those in view, bars and columns piece by piece */
function parts() {
  const list: HTMLElement[] = [];
  const add = (box: Element) => {
    for (const el of box.children)
      if (el instanceof HTMLElement) {
        if (el.matches('.page, .dgbar, .dhead, .dtrow')) add(el);
        else list.push(el);
      }
  };
  document.querySelectorAll('.app > .main').forEach(add);
  return list;
}
/** Where they are now. A part pinned to the window is left out: it does not move */
export function places(): Places {
  const out: Places = new Map();
  for (const el of parts()) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height && r.bottom > 0 && r.top < window.innerHeight && getComputedStyle(el).position !== 'fixed') out.set(el, r);
  }
  return out;
}

/** Moves an open menu between p = 0 (looks collapsed) and p = 1 (open) */
export class RailMorph {
  p = 1;
  private to: 0 | 1 = 1;
  private frame = 0;
  private pill: PillBox | null = null;
  private rail: HTMLElement;
  /** every element given a style by hand, to be cleaned at the end */
  private touched = new Set<HTMLElement>();
  /** parts of the page; all their movement is in `transform` */
  private moves: { el: HTMLElement; x: number; y: number; s: number }[] = [];
  private view: {
    wide: number;
    bar: number;
    full: number;
    panel: HTMLElement;
    paths: SVGPathElement[];
    brand: HTMLElement;
    person: HTMLElement;
    tab: HTMLElement;
    turn: HTMLElement;
    out: HTMLElement;
    words: HTMLElement[];
    /** rows with the distance from their place in the collapsed menu */
    rows: { el: HTMLElement; dy: number; boxed: boolean; width: number }[];
  } | null = null;

  constructor(rail: HTMLElement) {
    this.rail = rail;
  }

  open(pill: PillBox) {
    this.p = 0;
    this.run(1, pill, () => this.clean());
  }
  /** movePage: the page slides along; not when it is a new page, which stands in its final place at once */
  close(pill: PillBox, done: () => void, movePage = true) {
    if (this.view && this.to === 0) return; // already closing
    this.pill = pill;
    this.run(0, pill, done, movePage);
  }
  /** Turns a closing menu around */
  reopen() {
    if (this.view && this.to === 0) this.run(1, { height: this.pill!.height }, () => this.clean());
  }

  private run(to: 0 | 1, pill: PillBox, done: () => void, movePage = true) {
    cancelAnimationFrame(this.frame);
    this.to = to;
    const before = to ? pill.page : movePage ? places() : undefined;
    if (!this.view) this.measure();
    // the page takes its final width now; the closing menu lies over it
    for (const m of this.moves) m.el.style.transform = '';
    this.rail.style.marginRight = to ? '' : `${MINI - 14 - this.view!.wide}px`;
    this.moves = [];
    before?.forEach((r, el) => {
      const n = el.getBoundingClientRect();
      if (n.width) this.moves.push({ el, x: r.left - n.left, y: r.top - n.top, s: r.width / n.width });
    });
    this.moves = this.moves.filter((m) => Math.abs(m.x) > 0.5 || Math.abs(m.y) > 0.5 || Math.abs(m.s - 1) > 0.002);
    for (const { el } of this.moves) {
      this.touched.add(el);
      el.style.transformOrigin = '0 0';
      el.style.willChange = 'transform';
    }

    const start = this.p;
    let last = 0;
    const step = (now: number) => {
      // the first frame carries the new layout; the clock starts after it
      if (last) this.p = clamp(this.p + ((to ? 1 : -1) * Math.min(50, now - last)) / (to ? OPEN_MS : CLOSE_MS));
      last = now;
      this.draw(pill, (this.edge(this.p) - this.edge(start)) / (this.edge(to) - this.edge(start) || 1));
      if (this.p !== to) this.frame = requestAnimationFrame(step);
      else done();
    };
    this.draw(pill, 0);
    this.frame = requestAnimationFrame(step);
  }

  /** Back to the plain menu and page */
  clean() {
    cancelAnimationFrame(this.frame);
    this.rail.classList.remove('morph');
    for (const el of this.touched) for (const k of USED) el.style.removeProperty(k); // only our own: the page has styles too
    this.touched.clear();
    // whoever measured itself on the way measures again, now that everything stands still
    if (this.moves.length) requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    this.moves = [];
    this.view = null;
  }

  private measure() {
    const { rail } = this;
    const el = (q: string) => rail.querySelector<HTMLElement>(q)!;
    const panel = el('.rwpanel');
    const brand = el('.rwbrand');
    const person = el('.rwperson');
    const top = panel.getBoundingClientRect().top;
    const [wide, bar] = [panel.offsetWidth, brand.offsetWidth];
    // from here on nothing slides by itself, so a group that opens just now is measured at its full height
    rail.classList.add('morph');
    let last = 0;
    let row = 0;
    const rows = [...rail.querySelectorAll<HTMLElement>('.list > *')].map((e) => {
      const r = e.getBoundingClientRect();
      if (e.classList.contains('navi')) last = FIRST + ROW * row++ - (r.top + r.height / 2 - top); // sub-items go with their row
      return { el: e, dy: last, boxed: e.matches('.navi.on, .navi.open'), width: r.width };
    });
    this.view = {
      wide,
      bar,
      full: panel.offsetHeight,
      panel,
      brand,
      person,
      paths: [...rail.querySelectorAll<SVGPathElement>('.rwshape path')],
      tab: el('.rwtab'),
      turn: rail.querySelector('.turn') as unknown as HTMLElement,
      out: el('.rwout'),
      words: [...rail.querySelectorAll<HTMLElement>('.navi .nt, .navi .pm, .navi .dot, .subw, .rwbrand > span, .rwperson > span:last-child')],
      rows,
    };
    const v = this.view;
    for (const e of [rail, panel, brand, person, v.tab, v.turn, v.out, ...v.words, ...rows.map((r) => r.el)]) this.touched.add(e);
  }

  /** how far the menu's right edge has come, 0 to 1; the page keeps beside it */
  private edge(p: number) {
    const { wide, bar } = this.view!;
    const x = (q: number) => mix(PILL, bar, smooth(q * 1.1)) + mix(13, wide - bar, smooth(q * 2.2));
    return (x(p) - x(0)) / (x(1) - x(0));
  }

  /** q: how much of the page's own movement is done */
  private draw(pill: PillBox, q: number) {
    const { p, rail } = this;
    const v = this.view!;
    const head = smooth(p * 1.1);
    const late = smooth(p * 1.8 - 0.8).toFixed(3);
    /** width of the panel at a part of its height */
    const at = (f: number) => mix(PILL, v.wide, smooth(p * (1 + LAG) - LAG * f));
    const h = mix(Math.min(pill.height, v.full), v.full, head);

    // the panel's outline: round ends, a right side that trails downwards
    const r = Math.min(mix(PILL / 2, 28, p), h / 2);
    const left: string[] = [];
    const right: string[] = [];
    for (let i = 0; i <= STEPS; i++) {
      // close together at the round ends
      const u = i / STEPS;
      const y = u < 0.25 ? r * (1 - Math.cos(u * 2 * Math.PI)) : u > 0.75 ? h - r * (1 - Math.cos((1 - u) * 2 * Math.PI)) : mix(r, h - r, (u - 0.25) / 0.5);
      const cap = Math.max(0, r - y, r - (h - y));
      const inset = r - Math.sqrt(Math.max(0, r * r - cap * cap));
      left.push(`${inset.toFixed(1)} ${y.toFixed(1)}`);
      right.push(`${(at(y / h) - inset).toFixed(1)} ${y.toFixed(1)}`);
    }
    const d = `M${right.join('L')}L${left.reverse().join('L')}Z`;
    v.panel.style.clipPath = `path('${d}')`;
    for (const path of v.paths) path.setAttribute('d', d);

    rail.style.transform = `translateX(${mix(SHIFT, 0, head)}px)`;
    v.brand.style.width = `${mix(PILL, v.bar, head)}px`;
    v.person.style.width = `${mix(PILL, v.bar, smooth(p * 1.35 - 0.35))}px`;
    v.person.style.opacity = String(smooth(p * 3));
    // the round button starts as the small › on the edge of the logo
    const grow = smooth(p * 2.2);
    v.tab.style.transform = `translateX(${mix(-34, 0, grow)}px) scale(${mix(0.43, 1, grow)})`;
    v.turn.style.transform = `rotate(${mix(180, 0, head)}deg)`;
    v.out.style.transform = `translateX(${mix(-(PILL + 10), 0, smooth(p * 1.35 - 0.1))}px)`;
    for (const w of v.words) w.style.opacity = late;
    for (const { el, dy, boxed, width } of v.rows) {
      el.style.transform = `translateY(${(dy * (1 - head)).toFixed(2)}px)`;
      if (boxed) el.style.clipPath = `inset(0 ${Math.max(0, width - (at(0.5) - (v.wide - width))).toFixed(1)}px 0 0 round 9px)`;
    }

    const rest = 1 - q;
    for (const m of this.moves) m.el.style.transform = `translate(${(m.x * rest).toFixed(2)}px, ${(m.y * rest).toFixed(2)}px) scaleX(${(1 + (m.s - 1) * rest).toFixed(4)})`;
  }
}
