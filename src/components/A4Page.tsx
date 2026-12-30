import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import logo from '../assets/apb-logo.png';
import { sanitize } from '../sanitize';
import { LAY_FONT, type PageLayout } from './EditorRibbon';
import { L } from '../i18n';

export interface Signer {
  title: string;
  name: string;
  /** set once this person approved, e.g. 21/12/2026 */
  signed?: string;
}

export interface PageValues {
  title: string;
  bodyHtml: string;
  docNo: string;
  date: string;
  position: string;
  userName: string;
  /** shows a big watermark, e.g. ຮ່າງ (draft) */
  watermark?: string;
  layout?: PageLayout;
  /** approvers in order: each gets a signature block under the author's */
  signers?: Signer[];
  /** the author's own signature block is left off */
  authorOff?: boolean;
  /** printed between the title and the text: – ອີງຕາມ … */
  refs?: string[];
}

/** Green and gold lines of the APB letterhead (prototype: data-k="hdr") */
function LetterheadLines() {
  const id = useId();
  return (
    <svg className="hdl" viewBox="0 0 794 165" aria-hidden="true">
      <defs>
        <linearGradient id={id + 'g'} x1="0" x2="1">
          <stop offset="0" stopColor="#a87a28" />
          <stop offset=".55" stopColor="#d9a520" />
          <stop offset="1" stopColor="#f3c93f" />
        </linearGradient>
      </defs>
      <path d="M0 160 H172 L236 96 H794" fill="none" stroke="#1fa58f" strokeWidth="7" />
      <path d="M186 160 L262 85.5 H794" fill="none" stroke={`url(#${id}g)`} strokeWidth="7.5" />
    </svg>
  );
}

/** Gold bar and green corner of the page footer (prototype: data-k="ftrd") */
function FooterShapes() {
  const id = useId();
  return (
    <svg className="hdl" viewBox="0 0 794 58" aria-hidden="true">
      <defs>
        <linearGradient id={id + 'g'} x1="0" x2="1">
          <stop offset="0" stopColor="#d3b88a" />
          <stop offset=".22" stopColor="#fff7cf" />
          <stop offset=".5" stopColor="#e6cd9a" />
          <stop offset=".78" stopColor="#f3e4b4" />
          <stop offset="1" stopColor="#f0dfae" />
        </linearGradient>
        <linearGradient id={id + 't'} x1="0" x2="1">
          <stop offset="0" stopColor="#6f9e9a" />
          <stop offset="1" stopColor="#9ee0d3" />
        </linearGradient>
      </defs>
      <rect x="0" y="40" width="600" height="18" fill={`url(#${id}g)`} />
      <polygon points="622,0 794,0 794,58 561,58" fill={`url(#${id}t)`} />
    </svg>
  );
}

function SignBlock({ title, name, signed, row, col }: Signer & { row: number; col: number }) {
  return (
    <div className="sig" style={{ gridRow: row, gridColumn: col }}>
      <div>{title}</div>
      <div className="sigsp">
        {signed && (
          <span>
            ✓ ອະນຸມັດແລ້ວ
            <br />
            {signed}
          </span>
        )}
      </div>
      <div>{name}</div>
    </div>
  );
}

/**
 * Where each signature goes in the 3 columns (prototype v115): the last row is the stamp and the last two signers,
 * the earlier signers fill the rows above it, three in a row and pushed to the right.
 */
function signCells(n: number) {
  const last = Math.min(2, n);
  const top = n - last;
  const rows = Math.ceil(top / 3);
  const inTopLast = top - 3 * Math.max(0, rows - 1);
  return {
    stamp: { gridRow: rows + 1, gridColumn: 3 - last },
    of(i: number) {
      if (i >= top) return { row: rows + 1, col: 4 - last + (i - top) };
      const r = Math.floor(i / 3);
      return { row: r + 1, col: r === rows - 1 ? 4 - inTopLast + (i % 3) : (i % 3) + 1 };
    },
  };
}

/**
 * The prototype's "ຟອມທາງການ APB" layout (LAY_PRESETS.official): logo + bank name on the left,
 * country name and motto centred, number and date on the right, title, body, stamp and signatures, gold and green footer.
 */
export function A4Page({
  v,
  live,
  onTitle,
  onBody,
  onRefs,
  onSigns,
}: {
  v: PageValues;
  live?: boolean;
  onTitle?: (t: string) => void;
  onBody?: (html: string) => void;
  /** a click on the references / the signatures of a live page */
  onRefs?: () => void;
  onSigns?: () => void;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  // the author signs first, then the approvers
  const signers: Signer[] = [...(v.authorOff ? [] : [{ title: v.position, name: v.userName }]), ...(v.signers ?? [])];
  const at = signCells(signers.length);
  const clean = useMemo(() => sanitize(v.bodyHtml), [v.bodyHtml]);
  // the same object each time: with a new one React writes the text again and a selection in it is lost
  const html = useMemo(() => ({ __html: clean }), [clean]);

  // In live mode the DOM owns the text (so the caret does not jump); only fill it once.
  useEffect(() => {
    if (live && bodyRef.current && bodyRef.current.innerHTML !== clean && document.activeElement !== bodyRef.current) {
      bodyRef.current.innerHTML = clean;
    }
    if (live && titleRef.current && titleRef.current.textContent !== v.title && document.activeElement !== titleRef.current) {
      titleRef.current.textContent = v.title;
    }
  }, [live, clean, v.title]);

  return (
    <div
      className={'a4' + (live ? ' a4live' : '')}
      translate="no"
      style={v.layout ? { fontFamily: LAY_FONT[v.layout.font] ?? undefined, lineHeight: v.layout.lh } : undefined}
    >
      <div className="hd">
        <LetterheadLines />
        <img className="logo" src={logo} alt="APB" />
        <svg className="bname" viewBox="0 0 137 30" aria-hidden="true">
          <text x="0" y="14" fontSize="11" fontWeight="700" fill="#0f7a66" textLength="137" lengthAdjust="spacingAndGlyphs">
            ທະນາຄານ ສົ່ງເສີມກະສິກຳ ຈຳກັດ
          </text>
          <line x1="0" y1="18" x2="137" y2="18" stroke="#e0b43c" strokeWidth="1" />
          <text x="0" y="27" fontSize="6" fontWeight="700" fill="#d9a520" textLength="137" lengthAdjust="spacingAndGlyphs">
            AGRICULTURAL PROMOTION BANK CO., LTD
          </text>
        </svg>
        <div className="rep" style={{ top: 14 }}>ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ</div>
        <div className="rep" style={{ top: 42 }}>ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ວັດທະນະຖາວອນ</div>
        <div className="no" style={{ top: 130 }}>
          ເລກທີ {v.docNo || '..........'} / ທສກ
        </div>
        <div className="date" style={{ top: 156 }}>
          ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ {v.date}
        </div>
      </div>
      <div className="afc">
        {live ? (
          <div
            ref={titleRef}
            className="aft"
            contentEditable
            suppressContentEditableWarning
            data-ph={L('ຫົວເລື່ອງເອກະສານ')}
            spellCheck={false}
            onInput={(e) => onTitle?.((e.target as HTMLDivElement).textContent ?? '')}
          />
        ) : (
          <div className="aft">{v.title}</div>
        )}
        {!!v.refs?.length && (
          <div className={'afref' + (onRefs ? ' afact' : '')} onClick={onRefs} title={onRefs && L('ກົດເພື່ອແກ້ໄຂ')}>
            {v.refs.map((t, i) => (
              <div key={i}>{t}</div>
            ))}
          </div>
        )}
        {live ? (
          <div
            ref={bodyRef}
            className="afb"
            contentEditable
            suppressContentEditableWarning
            data-ph={L('ພິມເນື້ອໃນຢູ່ບ່ອນນີ້…')}
            spellCheck={false}
            onInput={(e) => onBody?.((e.target as HTMLDivElement).innerHTML)}
          />
        ) : (
          <div className="afb" dangerouslySetInnerHTML={html} />
        )}
        <div className={'afsg' + (onSigns ? ' afact' : '')} onClick={onSigns} title={onSigns && L('ກົດເພື່ອແກ້ໄຂ')}>
          {/* outside the editor its place stays empty, like the prototype */}
          <div className="stamp" style={at.stamp}>
            {live && <span title={L('ຕາປະທັບຈະໃສ່ຫຼັງຈາກອະນຸມັດແລ້ວ')}>ຕາປະທັບ</span>}
          </div>
          {signers.map((x, i) => (
            <SignBlock key={i} {...x} {...at.of(i)} />
          ))}
        </div>
      </div>
      <div className="ftr">
        <FooterShapes />
        <div className="addr">
          ສຳນັກງານໃຫຍ່ ຕັ້ງຢູ່ອາຄານເລກທີ 961, ຖະໜົນ ໄກສອນ ພົມວິຫານ, ບ້ານ ພະຂາວ, ເມືອງ ໄຊທານີ, ນະຄອນຫຼວງວຽງຈັນ, ສປປ ລາວ
          <br />
          ສາຍດ່ວນ: 1989, ໂທລະສັບ: (+85621) 713060, E-mail: info@apb.com.la, Website: www.apb.com.la
        </div>
        <b>ອຸ່ນໃຈ ກ້າວໄກ ໄປຄຽງຄູ່ທ່ານ</b>
        <div className="pgno">ໜ້າ 1 / 1</div>
      </div>
      {v.watermark && <div className="wm">{v.watermark}</div>}
    </div>
  );
}

/** A read-only A4 scaled to the width of its box (prototype: .dthumb / #pv-slot). `whole` shows all of a long document, not only one page of it. */
export function ScaledA4({ v, maxHeight, whole }: { v: PageValues; maxHeight?: number; whole?: boolean }) {
  const inner = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(1123);
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(300);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    const sheet = whole ? (inner.current?.firstElementChild as HTMLElement | null) : null;
    const grow = new ResizeObserver(() => sheet && setTall(sheet.offsetHeight));
    if (sheet) grow.observe(sheet);
    return () => {
      ro.disconnect();
      grow.disconnect();
    };
  }, [whole]);
  // a layout that changed together with the page: take the new width before it is painted
  useLayoutEffect(() => {
    if (box.current) setW(box.current.clientWidth);
  }, [v]);
  const k = w / 794;
  const full = (whole ? Math.max(1123, tall) : 1123) * k;
  const h = maxHeight ? Math.min(full, maxHeight) : full;
  return (
    <div ref={box} className="a4wrap" style={{ width: '100%', height: h, overflow: 'hidden' }}>
      <div ref={inner} style={{ transform: `scale(${k})`, transformOrigin: 'top left', position: 'absolute', inset: 0 }}>
        <A4Page v={v} />
      </div>
    </div>
  );
}
