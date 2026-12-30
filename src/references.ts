import { dmy } from './dates';
import type { DocRow, Draft, OutsideRef } from './types';

/** One printed line (prototype refLines). Always Lao: it is part of the document. */
const line = (name: string, number?: string | null, date?: string | null) =>
  `– ອີງຕາມ ${name.replace(/^(ອີງຕາມ|[–-])\s*/, '')}${number ? ` ເລກທີ ${number}` : ''}${date ? ` ລົງວັນທີ ${date}` : ''}.`;

/**
 * The text of each referenced document. It is saved with the document, because readers may not be allowed to open what it refers to.
 * A document that is not in the list (any more) keeps the text it had.
 */
export function refTexts(d: Pick<Draft, 'references' | 'ref_texts'>, docs: DocRow[] | null): Draft['ref_texts'] {
  return d.references.flatMap((id) => {
    const x = docs?.find((r) => r.id === id);
    if (x) return [{ id, text: line(x.title, x.doc_number, x.submitted_at && new Date(x.submitted_at).toLocaleDateString('en-GB')) }];
    return d.ref_texts.filter((r) => r.id === id);
  });
}

export const printedRefs = (texts: Draft['ref_texts'], outside: OutsideRef[]) => [...texts.map((r) => r.text), ...outside.map((x) => line(x.name, x.number, x.date && dmy(x.date)))];
