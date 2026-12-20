import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Step 2 toolbar, copied from the prototype (rtActs + the V24 ribbon):
 * action bar (← ອອກ, undo/redo, title, ເປີດຟອມ ຂັ້ນ 1, ແບ່ງປັນ, ບັນທຶກ, ⋯, ຢືນຢັນ ແລະ ສົ່ງ →)
 * and the tabs ຂໍ້ມູນເອກະສານ / ໜ້າຫຼັກ / ແຊກ / ຮູບແບບໜ້າ.
 */

export interface PageLayout {
  font: 'phet' | 'sans' | 'serif' | 'tnr' | 'phtn';
  lh: number;
}
export const DEFAULT_LAYOUT: PageLayout = { font: 'phet', lh: 1.7 };
export const LAY_FONT: Record<PageLayout['font'], string> = {
  phet: "'Phetsarath OT','Phetsarath','Noto Sans Lao',sans-serif",
  sans: "'Noto Sans Lao',sans-serif",
  serif: "'Noto Serif Lao','Phetsarath OT',serif",
  tnr: "'Times New Roman',Times,serif",
  phtn: "'Times New Roman',Times,'Phetsarath OT','Noto Sans Lao',serif",
};
const FONT_OPTS: [string, string][] = [
  ["'Phetsarath OT','Noto Sans Lao'", 'Phetsarath OT'],
  ["'Noto Sans Lao'", 'Noto Sans Lao'],
  ["'Noto Serif Lao'", 'Noto Serif Lao'],
  ["'Times New Roman'", 'Times New Roman'],
  ['Arial', 'Arial'],
];
const RB_SIZES = [10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32];

// ---------- selection: remember where the caret was, so selects and colour pickers can act on it ----------
let saved: Range | null = null;
function editableOf(n: Node | null): HTMLElement | null {
  const el = n && (n.nodeType === 1 ? (n as HTMLElement) : n.parentElement);
  return (el?.closest('.nws [contenteditable="true"]') as HTMLElement | null) ?? null;
}
function restore(): HTMLElement | null {
  const sel = window.getSelection();
  let ed = editableOf(sel?.anchorNode ?? null);
  if (!ed && saved) {
    ed = editableOf(saved.startContainer);
    if (ed) {
      ed.focus();
      sel?.removeAllRanges();
      sel?.addRange(saved);
    }
  }
  if (!ed) {
    // nothing selected yet: put the caret at the end of the body
    ed = document.querySelector('.nws .afb[contenteditable="true"]');
    if (ed) {
      ed.focus();
      const r = document.createRange();
      r.selectNodeContents(ed);
      r.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(r);
    }
  }
  return ed;
}

export function EditorRibbon({
  title,
  chip,
  busy,
  docInfo,
  layout,
  mergeValues,
  onLayout,
  onChange,
  onExit,
  onStep1,
  onShare,
  onSave,
  onNext,
  moreItems,
}: {
  title: string;
  chip: string;
  busy: boolean;
  docInfo: ReactNode;
  layout: PageLayout;
  mergeValues: [string, string][];
  onLayout: (l: PageLayout) => void;
  /** called after any formatting change so the draft picks up the new HTML */
  onChange: () => void;
  onExit: () => void;
  onStep1: () => void;
  onShare: () => void;
  onSave: () => void;
  onNext: () => void;
  moreItems: [string, () => void][];
}) {
  const [tab, setTab] = useState<'doc' | 'home' | 'ins' | 'lay'>('home');
  const [hide, setHide] = useState(false);
  const [more, setMore] = useState(false);
  const [fc, setFc] = useState('#1a2419');
  const [hc, setHc] = useState('#fff2a8');
  const imgRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const on = () => {
      const s = window.getSelection();
      if (s && s.rangeCount && editableOf(s.anchorNode)) saved = s.getRangeAt(0).cloneRange();
    };
    document.addEventListener('selectionchange', on);
    try {
      document.execCommand('styleWithCSS', false, 'true');
    } catch {
      /* old browsers */
    }
    return () => document.removeEventListener('selectionchange', on);
  }, []);

  const run = (cmd: string, val?: string) => {
    if (!restore()) return;
    document.execCommand(cmd, false, val);
    onChange();
  };
  /** font-size in px: execCommand only knows 1–7, so mark with 7 and swap it for a real size */
  const setSize = (px: number) => {
    const ed = restore();
    if (!ed) return;
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand('fontSize', false, '7');
    document.execCommand('styleWithCSS', false, 'true');
    ed.querySelectorAll('font[size="7"]').forEach((f) => {
      const s = document.createElement('span');
      s.style.fontSize = px + 'px';
      s.innerHTML = (f as HTMLElement).innerHTML;
      f.replaceWith(s);
    });
    ed.querySelectorAll<HTMLElement>('span[style*="xxx-large"]').forEach((s) => (s.style.fontSize = px + 'px'));
    onChange();
  };
  const stepSize = (dir: 1 | -1) => {
    const ed = restore();
    if (!ed) return;
    const n = window.getSelection()?.anchorNode;
    const el = n && (n.nodeType === 1 ? (n as HTMLElement) : n.parentElement);
    const cur = el ? parseFloat(getComputedStyle(el).fontSize) : 14;
    const next = dir > 0 ? (RB_SIZES.find((s) => s > cur) ?? 40) : ([...RB_SIZES].reverse().find((s) => s < cur) ?? 9);
    setSize(next);
  };
  const insertHtml = (html: string) => run('insertHTML', html);
  const table = (r: number, c: number) =>
    insertHtml(
      '<table style="border-collapse:collapse;width:100%;margin:6px 0">' +
        Array.from({ length: r }, () => '<tr>' + Array.from({ length: c }, () => '<td style="border:1px solid #9aa8a4;padding:4px 8px">&nbsp;</td>').join('') + '</tr>').join('') +
        '</table><p><br></p>',
    );
  const onImage = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 300_000) {
      alert('ຮູບໃຫຍ່ເກີນ 300 KB · use a smaller image');
      return;
    }
    const rd = new FileReader();
    rd.onload = () => insertHtml(`<img src="${rd.result}" style="max-width:100%" alt="">`);
    rd.readAsDataURL(f);
  };

  const fb = (cmd: string, label: ReactNode, tip: string, val?: string) => (
    <button type="button" className="fb" title={tip} aria-label={tip} onMouseDown={(e) => e.preventDefault()} onClick={() => run(cmd, val)}>
      {label}
    </button>
  );
  const grp = (body: ReactNode, label: string) => (
    <div className="rg">
      <div className="rgb">{body}</div>
      <div className="rgl">{label}</div>
    </div>
  );
  const ic = (d: string) => (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
  const svg = (d: ReactNode) => (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {d}
    </svg>
  );

  const home = (
    <>
      {grp(
        <>
          <select
            className="rsel"
            style={{ width: 150 }}
            defaultValue=""
            title="ຟອນ"
            onChange={(e) => {
              if (e.target.value) run('fontName', e.target.value);
              e.target.value = '';
            }}
          >
            <option value="">ຟອນ…</option>
            {FONT_OPTS.map(([v, l]) => (
              <option key={l} value={v}>
                {l}
              </option>
            ))}
          </select>
          <select
            className="rsel"
            style={{ width: 74 }}
            defaultValue=""
            title="ຂະໜາດ"
            onChange={(e) => {
              if (e.target.value) setSize(Number(e.target.value));
              e.target.value = '';
            }}
          >
            <option value="">ຂະໜາດ</option>
            {RB_SIZES.map((n) => (
              <option key={n} value={n}>
                {n} px
              </option>
            ))}
          </select>
          <button type="button" className="fb" title="ເພີ່ມຂະໜາດ" onMouseDown={(e) => e.preventDefault()} onClick={() => stepSize(1)}>
            A+
          </button>
          <button type="button" className="fb" title="ຫຼຸດຂະໜາດ" onMouseDown={(e) => e.preventDefault()} onClick={() => stepSize(-1)}>
            A−
          </button>
        </>,
        'ຟອນ',
      )}
      {grp(
        <>
          {fb('bold', <b>B</b>, 'ໂຕໜາ (Ctrl+B)')}
          {fb('italic', <i style={{ fontFamily: 'serif' }}>I</i>, 'ໂຕອຽງ (Ctrl+I)')}
          {fb('underline', <u>U</u>, 'ຂີດກ້ອງ (Ctrl+U)')}
          {fb('strikeThrough', <s>ab</s>, 'ຂີດທັບ')}
          {fb('superscript', 'x²', 'ຕົວຍົກ (x²)')}
          {fb('subscript', 'x₂', 'ຕົວຫ້ອຍ (x₂)')}
          <label className="fb rcol" style={{ ['--c' as string]: fc }} title="ສີຕົວອັກສອນ" onMouseDown={() => restore()}>
            <b>A</b>
            <input
              type="color"
              value={fc}
              onChange={(e) => {
                setFc(e.target.value);
                run('foreColor', e.target.value);
              }}
            />
          </label>
          <label className="fb rcol" style={{ ['--c' as string]: hc }} title="ໄຮໄລ້" onMouseDown={() => restore()}>
            <b>▇</b>
            <input
              type="color"
              value={hc}
              onChange={(e) => {
                setHc(e.target.value);
                run('hiliteColor', e.target.value);
              }}
            />
          </label>
          {fb('removeFormat', '⌫', 'ລ້າງຮູບແບບ')}
        </>,
        'ຕົວອັກສອນ',
      )}
      {grp(
        <>
          {fb('insertUnorderedList', '•≡', 'ລາຍການຈຸດ')}
          {fb('insertOrderedList', '1.', 'ລາຍການເລກ')}
          {fb('outdent', '⇤', 'ຫຼຸດຍໍ້ໜ້າ')}
          {fb('indent', '⇥', 'ເພີ່ມຍໍ້ໜ້າ')}
          {fb('justifyLeft', ic('M2 3h12M2 6.5h8M2 10h12M2 13.5h8'), 'ຊິດຊ້າຍ')}
          {fb('justifyCenter', ic('M2 3h12M4 6.5h8M2 10h12M4 13.5h8'), 'ຈັດກາງ')}
          {fb('justifyRight', ic('M2 3h12M6 6.5h8M2 10h12M6 13.5h8'), 'ຊິດຂວາ')}
          {fb('justifyFull', ic('M2 3h12M2 6.5h12M2 10h12M2 13.5h12'), 'ຈັດເຕັມແນວ')}
        </>,
        'ຫຍໍ້ໜ້າ ແລະ ການຈັດ',
      )}
    </>
  );

  const insert = (
    <>
      {grp(
        <select
          className="rsel"
          style={{ width: 170 }}
          defaultValue=""
          onChange={(e) => {
            if (e.target.value) run('insertText', e.target.value);
            e.target.value = '';
          }}
        >
          <option value="">ແຊກຕົວແປ…</option>
          {mergeValues.map(([l, v]) => (
            <option key={l} value={v} disabled={!v}>
              {l}
              {v ? ` · ${v}` : ''}
            </option>
          ))}
        </select>,
        'ຕົວແປ',
      )}
      {grp(
        <>
          <button type="button" className="btn sm sec" onMouseDown={(e) => e.preventDefault()} onClick={() => table(3, 3)}>
            ▦ ຕາຕະລາງ 3×3
          </button>
          <button type="button" className="btn sm sec" onMouseDown={(e) => e.preventDefault()} onClick={() => table(2, 2)}>
            ▦ 2×2
          </button>
          <button type="button" className="btn sm sec" onMouseDown={(e) => (e.preventDefault(), restore())} onClick={() => imgRef.current?.click()}>
            🖼 ຮູບພາບ
          </button>
          <input ref={imgRef} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => (onImage(e.target.files?.[0]), (e.target.value = ''))} />
        </>,
        'ຕາຕະລາງ ແລະ ຮູບພາບ',
      )}
      {grp(
        <>
          <button type="button" className="btn sm sec" onMouseDown={(e) => e.preventDefault()} onClick={() => insertHtml('<hr>')}>
            ― ເສັ້ນຂັ້ນ
          </button>
          <button type="button" className="btn sm sec" onMouseDown={(e) => e.preventDefault()} onClick={() => run('insertText', new Date().toLocaleDateString('en-GB'))}>
            📅 ວັນທີມື້ນີ້
          </button>
        </>,
        'ອື່ນໆ',
      )}
    </>
  );

  const lay = (
    <>
      {grp(
        <select className="rsel" style={{ width: 200 }} value={layout.font} onChange={(e) => onLayout({ ...layout, font: e.target.value as PageLayout['font'] })}>
          <option value="phet">Phetsarath OT (ຄ່າເລີ່ມຕົ້ນ)</option>
          <option value="sans">Noto Sans Lao</option>
          <option value="serif">Noto Serif Lao</option>
          <option value="tnr">Times New Roman</option>
          <option value="phtn">Phetsarath + Times New Roman</option>
        </select>,
        'ຟອນທັງໜ້າ',
      )}
      {grp(
        <select className="rsel" style={{ width: 110 }} value={layout.lh} onChange={(e) => onLayout({ ...layout, lh: Number(e.target.value) })}>
          {[1, 1.15, 1.5, 1.7, 2].map((n) => (
            <option key={n} value={n}>
              {n.toFixed(n === 1.15 ? 2 : 1)}
            </option>
          ))}
        </select>,
        'ໄລຍະຫ່າງແຖວ',
      )}
      {grp(
        <button type="button" className="btn sm sec" onClick={() => onLayout(DEFAULT_LAYOUT)}>
          ↺ ຄ່າເລີ່ມຕົ້ນ
        </button>,
        'ຣີເຊັດ',
      )}
    </>
  );

  return (
    <div className="nribbon">
      <div className="rib">
        <div className="ractbar">
          <span className="edl">
            <button type="button" className="btn sm sec edexit" onClick={onExit} title="ອອກຈາກໂຕແກ້ໄຂ">
              ← ອອກ
            </button>
            <button type="button" className="hbtn" title="ກັບຄືນ (Ctrl+Z)" aria-label="ກັບຄືນ" onMouseDown={(e) => e.preventDefault()} onClick={() => run('undo')}>
              {svg(<path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />)}
            </button>
            <button type="button" className="hbtn" title="ເຮັດຊ້ຳ (Ctrl+Y)" aria-label="ເຮັດຊ້ຳ" onMouseDown={(e) => e.preventDefault()} onClick={() => run('redo')}>
              {svg(<path d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />)}
            </button>
            <span className="redname" title={title}>
              ✎ {title || 'ເອກະສານໃໝ່'} <span className="rednochip mono">{chip}</span>
            </span>
          </span>
          <span className="edr">
            <button type="button" className="btn sm sec" onClick={onStep1} title="ເປີດຟອມ ຂັ້ນ 1 (ຂໍ້ມູນເອກະສານ)">
              ✎ ເປີດຟອມ ຂັ້ນ 1
            </button>
            <button type="button" className="btn sm sec ibtn2" onClick={onShare} title="ແບ່ງປັນ (Share)">
              {svg(
                <>
                  <circle cx="18" cy="5" r="3" />
                  <circle cx="6" cy="12" r="3" />
                  <circle cx="18" cy="19" r="3" />
                  <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
                </>,
              )}
              <span>ແບ່ງປັນ</span>
            </button>
            <button type="button" className="btn sm sec ibtn2" disabled={busy} onClick={onSave} title="ບັນທຶກ (Ctrl+S)">
              {svg(
                <>
                  <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                  <path d="M17 21v-8H7v8M7 3v5h8" />
                </>,
              )}
              <span>ບັນທຶກ</span>
            </button>
            <span className="edmw">
              <button type="button" className="btn sm sec" title="ເພີ່ມເຕີມ" aria-haspopup="menu" aria-expanded={more} onClick={() => setMore((m) => !m)}>
                ⋯
              </button>
              {more && (
                <div className="edm" role="menu" onMouseLeave={() => setMore(false)}>
                  {moreItems.map(([l, fn]) => (
                    <button key={l} type="button" role="menuitem" className="edm-i" onClick={() => (setMore(false), fn())}>
                      {l}
                    </button>
                  ))}
                </div>
              )}
            </span>
            <button type="button" className="btn sm edprim" onClick={onNext}>
              ຢືນຢັນ ແລະ ສົ່ງ →
            </button>
          </span>
        </div>
        <div className="rtabs" role="tablist">
          {(
            [
              ['doc', 'ຂໍ້ມູນເອກະສານ'],
              ['home', 'ໜ້າຫຼັກ'],
              ['ins', 'ແຊກ'],
              ['lay', 'ຮູບແບບໜ້າ'],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              className={'rtab' + (tab === k ? ' on' : '')}
              onClick={() => (setTab(k), setHide(false))}
            >
              {l}
            </button>
          ))}
          <span style={{ flex: 1 }} />
          <button type="button" className="rtab" onClick={() => setHide((h) => !h)} title="ຍຸບ/ຂະຫຍາຍຣິບບອນ">
            {hide ? '▾ ຂະຫຍາຍ' : '▴ ຍຸບ'}
          </button>
        </div>
        {!hide && <div className="rpan">{tab === 'doc' ? docInfo : tab === 'home' ? home : tab === 'ins' ? insert : lay}</div>}
      </div>
    </div>
  );
}

/** cm ruler over the A4 page, margin markers at 56px (prototype AF_MLD) */
export function Ruler() {
  const cm = 794 / 21;
  return (
    <div className="ruler" aria-hidden="true">
      <div className="rlm" style={{ left: 0, width: 56 }} />
      <div className="rlm" style={{ right: 0, width: 56 }} />
      {Array.from({ length: 22 }, (_, i) => (
        <span key={i} className="rln" style={{ left: i * cm }}>
          {i}
        </span>
      ))}
      <i className="rltri" style={{ left: 56 }} />
      <i className="rltri" style={{ left: 794 - 56 }} />
    </div>
  );
}

export function ZoomBar({ zoom, setZoom }: { zoom: number; setZoom: (z: number) => void }) {
  const steps = [50, 67, 75, 90, 100, 110, 125, 150, 175, 200];
  const i = steps.indexOf(zoom);
  return (
    <div className="zoomb" role="group" aria-label="ຂະໜາດການສະແດງ">
      <button type="button" disabled={i <= 0} onClick={() => setZoom(steps[Math.max(0, i - 1)])} aria-label="ຫຍໍ້">
        −
      </button>
      <button type="button" className="zv" onClick={() => setZoom(100)} title="ກັບໄປ 100%">
        {zoom}%
      </button>
      <button type="button" disabled={i >= steps.length - 1} onClick={() => setZoom(steps[Math.min(steps.length - 1, i + 1)])} aria-label="ຂະຫຍາຍ">
        +
      </button>
    </div>
  );
}
