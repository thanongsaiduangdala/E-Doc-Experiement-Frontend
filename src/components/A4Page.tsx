import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import logo from '../assets/apb-logo.png';
import { LAY_FONT, type PageLayout } from './EditorRibbon';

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
}

/**
 * The prototype's "ຟອມທາງການ APB" layout (LAY_PRESETS.official): logo + bank name on the left,
 * country name and motto centred, number and date on the right, title, body, stamp and signature, green footer.
 */
export function A4Page({
  v,
  live,
  onTitle,
  onBody,
}: {
  v: PageValues;
  live?: boolean;
  onTitle?: (t: string) => void;
  onBody?: (html: string) => void;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);

  // In live mode the DOM owns the text (so the caret does not jump); only fill it once.
  useEffect(() => {
    if (live && bodyRef.current && bodyRef.current.innerHTML !== v.bodyHtml && document.activeElement !== bodyRef.current) {
      bodyRef.current.innerHTML = v.bodyHtml;
    }
    if (live && titleRef.current && titleRef.current.textContent !== v.title && document.activeElement !== titleRef.current) {
      titleRef.current.textContent = v.title;
    }
  }, [live, v.bodyHtml, v.title]);

  return (
    <div
      className={'a4' + (live ? ' flow' : '')}
      translate="no"
      style={v.layout ? { fontFamily: LAY_FONT[v.layout.font] ?? undefined, lineHeight: v.layout.lh } : undefined}
    >
      <div className="hdrbar" />
      <div className="hd">
        <img className="logo" src={logo} alt="APB" />
        <div className="bname">
          ທະນາຄານສົ່ງເສີມກະສິກຳ
          <i>AGRICULTURAL PROMOTION BANK</i>
        </div>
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
            data-ph="ຫົວເລື່ອງເອກະສານ"
            spellCheck={false}
            onInput={(e) => onTitle?.((e.target as HTMLDivElement).textContent ?? '')}
          />
        ) : (
          <div className="aft">{v.title}</div>
        )}
        {live ? (
          <div
            ref={bodyRef}
            className="afb"
            contentEditable
            suppressContentEditableWarning
            data-ph="ພິມເນື້ອໃນຢູ່ບ່ອນນີ້…"
            spellCheck={false}
            onInput={(e) => onBody?.((e.target as HTMLDivElement).innerHTML)}
          />
        ) : (
          <div className="afb" dangerouslySetInnerHTML={{ __html: v.bodyHtml }} />
        )}
        <div className="afsg">
          <div className="stamp">ຕາປະທັບ / QR</div>
          <div className="sig">{`${v.position}\n\n\n\n${v.userName}`}</div>
        </div>
      </div>
      <div className="ftr">
        <div className="addr">
          ສຳນັກງານໃຫຍ່ ຕັ້ງຢູ່ອາຄານເລກທີ 961, ຖະໜົນ ໄກສອນ ພົມວິຫານ, ບ້ານ ພະຂາວ, ເມືອງ ໄຊທານີ, ນະຄອນຫຼວງວຽງຈັນ, ສປປ ລາວ
          <br />
          ສາຍດ່ວນ: 1989, ໂທລະສັບ: (+85621) 713060, E-mail: info@apb.com.la, Website: www.apb.com.la
        </div>
        <b>ອຸ່ນໃຈ ກ້າວໄກ ໄປຄຽງຄູ່ທ່ານ</b>
      </div>
      {v.watermark && <div className="wm">{v.watermark}</div>}
    </div>
  );
}

/** A read-only A4 scaled to the width of its box (prototype: .dthumb / #pv-slot) */
export function ScaledA4({ v, maxHeight }: { v: PageValues; maxHeight?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(300);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const k = w / 794;
  const h = maxHeight ? Math.min(1123 * k, maxHeight) : 1123 * k;
  return (
    <div ref={box} className="a4wrap" style={{ width: '100%', height: h, overflow: 'hidden' }}>
      <div style={{ transform: `scale(${k})`, transformOrigin: 'top left', position: 'absolute', inset: 0 }}>
        <A4Page v={v} />
      </div>
    </div>
  );
}
