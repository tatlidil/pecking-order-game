// Eggs: whole (secret) or cracked open with the number inside.
import { h, s } from './dom.ts';
import { INK } from './chicken.ts';

const ZIG = 'L22 50 L31 60 L40 50 L50 60 L60 50 L69 60 L78 50 L87 58';
const TOP = 'M13 58 C 14 34 30 4 50 4 C 70 4 86 34 87 58 L78 50 L69 60 L60 50 L50 60 L40 50 L31 60 L22 50 Z';
const BOTTOM = `M13 58 ${ZIG} C 88 62 88 64 88 66 C 88 88 72 104 50 104 C 28 104 12 88 12 66 C 12 63 12.5 60 13 58 Z`;

/** An egg in two shells; adding `.cracked` to an ancestor flies the top shell off (see style.css). */
export function eggWhole(size = 120): SVGSVGElement {
  const shell = { fill: '#FFF6E8', stroke: INK, 'stroke-width': '3.5', 'stroke-linejoin': 'round' };
  return s(
    'svg',
    { viewBox: '0 0 100 108', width: size, height: (size * 108) / 100, class: 'egg-svg', 'aria-hidden': 'true' },
    s(
      'g',
      { class: 'shell-bottom' },
      s('path', { d: BOTTOM, ...shell }),
      s('circle', { cx: 70, cy: 70, r: 2.2, fill: '#E8CFA8' }),
      s('circle', { cx: 40, cy: 84, r: 2.6, fill: '#E8CFA8' }),
      s('circle', { cx: 58, cy: 92, r: 1.8, fill: '#E8CFA8' }),
    ),
    s(
      'g',
      { class: 'shell-top' },
      s('path', { d: TOP, ...shell }),
      s('path', { d: 'M30 28 q-6 10 -6 22', fill: 'none', stroke: '#fff', 'stroke-width': '5', 'stroke-linecap': 'round', opacity: '.9' }),
      s('circle', { cx: 62, cy: 32, r: 3, fill: '#E8CFA8' }),
    ),
  );
}

/** A small number badge in an egg-cup shape, used in lists. */
export function eggBadge(n: number | null, state: '' | 'good' | 'bad' = ''): HTMLElement {
  return h('span', { class: `egg-badge ${n === null ? 'hidden' : 'open'} ${state}` }, n === null ? '?' : String(n));
}
