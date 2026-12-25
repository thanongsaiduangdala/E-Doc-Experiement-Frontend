import { EN } from './en';

/** Lao is written in the code; English comes from en.ts. The printed page (A4Page) always stays Lao. */
export type Lang = 'lo' | 'en';
const KEY = 'edoc.lang';
const read = (): Lang => {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'lo';
  } catch {
    return 'lo';
  }
};
export const lang: Lang = read();
const en = lang === 'en';
const LAO = /[\u0E80-\u0EFF]/;

document.documentElement.lang = lang;
if (en) document.title = 'APB E-Doc (Demo)';

/** Reloads the page, so every text is read again in the new language */
export function switchLang() {
  try {
    localStorage.setItem(KEY, en ? 'lo' : 'en');
  } catch {
    return; // storage blocked: the choice could not be kept
  }
  location.reload();
}

type Arg = string | number | boolean | null | undefined;

/**
 * Text in the chosen language. {0}, {1}… are the arguments; {0|day|days} in English also picks the plural.
 * "¦ev" at the end of a key tells apart one Lao text that needs two English ones; it is never shown.
 */
export function L(key: string, ...args: Arg[]): string {
  const at = key.indexOf('¦');
  const lo = at < 0 ? key : key.slice(0, at);
  const text = en ? (EN[key] ?? EN[lo] ?? lo) : lo;
  if (!args.length) return text;
  return text.replace(/\{(\d)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i: string, one?: string, many?: string) => {
    const a = args[Number(i)];
    const s = a === null || a === undefined || typeof a === 'boolean' ? '' : String(a);
    return one === undefined || s === '—' ? s : `${s} ${Number(a) === 1 ? one : many}`;
  });
}

interface Named {
  name_lo: string;
  name_en?: string | null;
}
/** Name of a unit, form or folder in the chosen language */
export function nm(u: Named): string;
export function nm(u: Named | null | undefined): string | undefined;
export function nm(u: Named | null | undefined) {
  return en ? u?.name_en || u?.name_lo : u?.name_lo;
}
export const pick = (lo: string, english: string) => (en ? english || lo : lo);

/** API messages carry both languages: "Lao · English" or "English (Lao)". In English keep only that part. */
export function apiText(m: string): string {
  if (!en || !LAO.test(m)) return m;
  const kept = m
    .replace(/\s*\([^()]*[\u0E80-\u0EFF][^()]*\)/g, '')
    .split(' · ')
    .filter((x) => x.trim() && !LAO.test(x))
    .join(' · ');
  return kept || L(m);
}

/** History of sharing: "ເພີ່ມ: names", written by the API */
export const eventText = (s: string) => (en ? s.replace(/(ເພີ່ມ|ປ່ຽນສິດ|ເອົາອອກ):/g, (x) => L(x)) : s);

/** A step the form's default chain could not fill, written by the API */
export const skippedText = (s: string) =>
  en
    ? s
        .replace(/^ຫົວໜ້າລະດັບ (\d+) ຂອງ .*(?= \()/, (_, n: string) => L('ຫົວໜ້າລະດັບ {0} (ພະແນກຂອງຜູ້ສ້າງ)', n))
        .replace('(ວ່າງ ຫຼື ເປັນທ່ານເອງ)', `(${L('ວ່າງ ຫຼື ເປັນທ່ານເອງ')})`)
    : s;

const LABELS = new Set(['status_label', 'secrecy_label', 'level_label', 'label']);
/** Fixed labels in API answers, and `org_unit` beside `org_unit_en`, in the chosen language. What people typed is left alone. */
export function localize<T>(data: T): T {
  if (!en) return data;
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== 'object') return v;
    const o = v as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(o)) {
      const x = o[k];
      const other = o[`${k}_en`];
      if (k === 'form_data') out[k] = x;
      else if (typeof x !== 'string') out[k] = walk(x);
      else if (LABELS.has(k)) out[k] = L(k === 'status_label' ? `${x}¦status` : x);
      else out[k] = typeof other === 'string' && other ? other : x;
    }
    return out;
  };
  return walk(data) as T;
}
