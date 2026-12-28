import { useEffect, useId, useState } from 'react';
import { api } from '../api';
import { fmt } from './DocTable';
import type { Watermark, WatermarkInfo } from '../types';

let cached: WatermarkInfo | null = null;
export const forgetWatermark = () => (cached = null);

/** The two lines over a document: who looks, from where, when, and the warning (prototype wmTile) */
export function wmLines(w: Watermark, viewer: string, ip: string, at: Date) {
  const [date, time] = fmt(at.toISOString()).split(', ');
  return [
    [w.name && viewer, w.ip && ip, w.time && date].filter(Boolean).join(' · '),
    [w.time && time, w.text && w.text_value].filter(Boolean).join(' · '),
  ].filter(Boolean);
}

/** Lies over its parent (position: relative) and lets clicks through */
export function WatermarkLayer({ w, viewer, ip }: { w: Watermark; viewer: string; ip: string }) {
  const id = useId();
  const [at] = useState(() => new Date());
  const lines = wmLines(w, viewer, ip, at);
  if (!w.on || !lines.length) return null;
  const width = Math.max(...lines.map((x) => x.length)) * 9 + 60;
  const text = (x: number, y: number, size: number) =>
    lines.map((t, i) => (
      <text key={i} x={x} y={y + i * size * 1.45} fontSize={size} textAnchor="middle">
        {t}
      </text>
    ));
  return (
    <svg className="wmlay" aria-hidden="true" style={{ opacity: w.opacity / 100 }}>
      {w.layout === 'tile' ? (
        <>
          <defs>
            <pattern id={id} width={width} height={130} patternUnits="userSpaceOnUse" patternTransform={`rotate(${w.angle})`}>
              {text(width / 2, 45, 14)}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </>
      ) : (
        <svg x="50%" y="50%" overflow="visible">
          <g transform={`rotate(${w.angle})`}>{text(0, 0, 26)}</g>
        </svg>
      )}
    </svg>
  );
}

/** With the settings of the system. Shows nothing until they are loaded. */
export function ViewerWatermark({ viewer }: { viewer: string }) {
  const [info, setInfo] = useState(cached);
  useEffect(() => {
    if (cached) return;
    api
      .watermark()
      .then(({ data }) => setInfo((cached = data)))
      .catch(() => undefined);
  }, []);
  return info && <WatermarkLayer w={info.settings} viewer={viewer} ip={info.viewer_ip} />;
}
