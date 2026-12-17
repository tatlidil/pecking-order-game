// Cleaning user-typed text (names, notes, custom cards). The UI only ever renders it with textContent; this keeps it
// short and free of control / bidi-override characters that could garble the layout.

// C0/C1 controls, zero-width space/non-joiner, bidi controls, line/paragraph separators. ZWJ stays (emoji).
const STRIP = /[\u0000-\u001f\u007f-\u009f\u200b\u200c\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff\ufff9-\ufffb]/g;

export function cleanText(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return '';
  const s = raw.replace(STRIP, '').replace(/\s+/g, ' ').trim();
  // Cut by grapheme clusters so emoji like 👨‍👩‍👧 stay whole (code points as a fallback).
  const parts =
    typeof Intl !== 'undefined' && 'Segmenter' in Intl
      ? Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s), (x) => x.segment)
      : Array.from(s);
  return (parts.length > max ? parts.slice(0, max).join('') : s).trim();
}

export function sameName(a: string, b: string): boolean {
  return a.toLocaleLowerCase('en') === b.toLocaleLowerCase('en');
}
