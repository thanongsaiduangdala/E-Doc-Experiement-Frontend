/**
 * Document text is written by one person and opened by others, so it is cleaned again right before it is shown:
 * only the tags and attributes the editor makes survive. Nothing in it can run.
 */
const TAGS = new Set(
  ('a b blockquote br code div em font h1 h2 h3 h4 h5 h6 hr i img li ol p pre s span strike strong sub sup ' +
    'table tbody td tfoot th thead tr u ul caption col colgroup').toUpperCase().split(' '),
);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'NOSCRIPT', 'SVG', 'MATH', 'TITLE', 'TEXTAREA', 'SELECT']);
const ATTRS = new Set(['style', 'align', 'valign', 'width', 'height', 'colspan', 'rowspan', 'color', 'face', 'size', 'alt', 'title', 'start', 'type']);

export function sanitize(html: string): string {
  const body = new DOMParser().parseFromString(html, 'text/html').body;
  const walk = (parent: Element) => {
    for (const el of [...parent.children]) {
      const tag = el.tagName.toUpperCase();
      if (DROP.has(tag)) {
        el.remove();
        continue;
      }
      walk(el);
      if (!TAGS.has(tag)) {
        el.replaceWith(...el.childNodes);
        continue;
      }
      for (const { name, value } of [...el.attributes]) {
        const ok =
          (ATTRS.has(name) && !(name === 'style' && /url\s*\(|expression|position\s*:\s*fixed/i.test(value))) ||
          (tag === 'IMG' && name === 'src' && /^data:image\/(png|jpe?g|gif|webp);/i.test(value)) ||
          (tag === 'A' && name === 'href' && /^(https?:|mailto:|tel:)/i.test(value));
        if (!ok) el.removeAttribute(name);
      }
      if (tag === 'A') {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
    }
  };
  walk(body);
  return body.innerHTML;
}
