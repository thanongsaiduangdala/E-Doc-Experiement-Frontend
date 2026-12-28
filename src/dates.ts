/** 2026-12-28 → 28/12/2026 */
export const dmy = (s: string | null | undefined) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '—');

/** Today on this computer's calendar, plus `add` days, as 2026-12-28 */
export function isoToday(add = 0) {
  const d = new Date();
  d.setDate(d.getDate() + add);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
