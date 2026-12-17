// The flock: front-facing cartoon chickens built from SVG shapes. One color + one hat per player, five moods.
import { s } from './dom.ts';

export const INK = '#1C0F24';

export const PALETTE: { body: string; dark: string; name: string }[] = [
  { body: '#FFC93C', dark: '#D99A12', name: 'Yolk' },
  { body: '#FF5A5F', dark: '#C9363C', name: 'Ketchup' },
  { body: '#FF8A3D', dark: '#D0611B', name: 'Pumpkin' },
  { body: '#FF7AC6', dark: '#D24E9C', name: 'Bubblegum' },
  { body: '#A77BFF', dark: '#7A50D6', name: 'Grape' },
  { body: '#4DA8FF', dark: '#2479CF', name: 'Sky' },
  { body: '#2ED3B7', dark: '#16A58C', name: 'Mint' },
  { body: '#7BD455', dark: '#4FA52E', name: 'Lime' },
  { body: '#F4EDE4', dark: '#C9BBAA', name: 'Marshmallow' },
  { body: '#B07A4F', dark: '#835532', name: 'Toast' },
];

export const HAT_NAMES = ['Crown', 'Shades', 'Mohawk', 'Beanie', 'Bandana', 'Top hat', 'Chef hat', 'Party hat', 'Cowboy hat', 'Headphones', 'Bow', 'Halo'];

export type Mood = 'idle' | 'happy' | 'shock' | 'sad' | 'squawk';

const stroke = { stroke: INK, 'stroke-width': '3', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };

function comb() {
  return s('path', { d: 'M38 26 q-2 -10 6 -10 q2 -8 9 -4 q7 -5 9 4 q8 1 4 10 z', fill: '#FF3B4E', ...stroke });
}

function eyes(mood: Mood, shades: boolean) {
  if (shades) return [];
  const g = s('g');
  for (const x of [41, 59]) {
    if (mood === 'happy') {
      g.append(s('path', { d: `M${x - 5} 47 q5 -7 10 0`, fill: 'none', ...stroke }));
      continue;
    }
    const r = mood === 'shock' ? 7.5 : 6.5;
    g.append(s('circle', { cx: x, cy: 46, r, fill: '#fff', ...stroke, 'stroke-width': '2.5' }));
    const py = mood === 'sad' ? 48.5 : 46;
    g.append(s('circle', { cx: x + (x < 50 ? 1 : -1), cy: py, r: mood === 'shock' ? 2.4 : 3.2, fill: INK }));
    if (mood === 'sad') g.append(s('path', { d: x < 50 ? `M${x - 6} 37 l10 3` : `M${x + 6} 37 l-10 3`, fill: 'none', ...stroke }));
  }
  return [g];
}

function beak(mood: Mood) {
  const open = mood === 'shock' || mood === 'squawk' || mood === 'happy';
  const parts = [s('path', { d: 'M44 54 l6 -4 l6 4 l-6 3 z', fill: '#FF9F1C', ...stroke, 'stroke-width': '2.5' })];
  if (open) parts.push(s('path', { d: 'M45 57 l5 6 l5 -6 z', fill: '#E07A00', ...stroke, 'stroke-width': '2.5' }));
  parts.push(s('path', { d: open ? 'M50 64 q-4 7 0 10 q4 -3 0 -10 z' : 'M50 58 q-4 7 0 10 q4 -3 0 -10 z', fill: '#FF3B4E', ...stroke, 'stroke-width': '2.5' }));
  return parts;
}

function hat(i: number) {
  switch (i) {
    case 0: // crown
      return s('path', { d: 'M34 26 l2 -14 l8 8 l6 -12 l6 12 l8 -8 l2 14 z', fill: '#FFD23F', ...stroke });
    case 1: // shades
      return s(
        'g',
        null,
        s('path', { d: 'M30 41 h40 v4 q-2 9 -10 9 q-8 0 -9 -8 h-2 q-1 8 -9 8 q-8 0 -10 -9 z', fill: INK, ...stroke }),
        s('path', { d: 'M35 44 l5 -2 M55 44 l5 -2', stroke: '#fff', 'stroke-width': '2', 'stroke-linecap': 'round' }),
      );
    case 2: // mohawk
      return s('path', { d: 'M40 28 l-2 -14 l6 6 l2 -12 l5 10 l4 -11 l3 12 l6 -7 l-2 16 z', fill: '#7B2CFF', ...stroke });
    case 3: // beanie
      return s(
        'g',
        null,
        s('path', { d: 'M28 32 q2 -22 22 -22 q20 0 22 22 z', fill: '#2ED3B7', ...stroke }),
        s('rect', { x: 26, y: 28, width: 48, height: 9, rx: 4, fill: '#16A58C', ...stroke }),
        s('circle', { cx: 50, cy: 9, r: 5, fill: '#fff', ...stroke }),
      );
    case 4: // bandana
      return s(
        'g',
        null,
        s('path', { d: 'M27 34 q23 -18 46 0 q-23 -6 -46 0 z', fill: '#E8434F', ...stroke }),
        s('path', { d: 'M72 33 l8 4 l-4 -9 z', fill: '#E8434F', ...stroke }),
      );
    case 5: // top hat
      return s(
        'g',
        null,
        s('rect', { x: 37, y: 0, width: 26, height: 24, rx: 2, fill: INK, ...stroke }),
        s('rect', { x: 37, y: 16, width: 26, height: 5, fill: '#E8434F' }),
        s('rect', { x: 29, y: 23, width: 42, height: 6, rx: 3, fill: INK, ...stroke }),
      );
    case 6: // chef hat
      return s(
        'g',
        null,
        s('path', { d: 'M36 28 v-8 q-10 -4 -4 -12 q4 -6 10 -2 q4 -8 12 -2 q8 -4 10 4 q6 6 -2 12 v8 z', fill: '#fff', ...stroke }),
        s('path', { d: 'M36 23 h28', stroke: INK, 'stroke-width': '2' }),
      );
    case 7: // party hat
      return s(
        'g',
        null,
        s('path', { d: 'M38 28 l12 -26 l12 26 z', fill: '#FF7AC6', ...stroke }),
        s('path', { d: 'M42 20 l14 0 M45 12 l8 0', stroke: '#FFD23F', 'stroke-width': '3' }),
        s('circle', { cx: 50, cy: 2, r: 4, fill: '#FFD23F', ...stroke }),
      );
    case 8: // cowboy hat
      return s(
        'g',
        null,
        s('path', { d: 'M38 26 q0 -18 12 -16 q12 -2 12 16 z', fill: '#B07A4F', ...stroke }),
        s('path', { d: 'M20 24 q6 8 30 7 q24 1 30 -7 q-8 6 -30 2 q-22 4 -30 -2 z', fill: '#B07A4F', ...stroke }),
      );
    case 9: // headphones
      return s(
        'g',
        null,
        s('path', { d: 'M26 44 q0 -32 24 -32 q24 0 24 32', fill: 'none', ...stroke, 'stroke-width': '5' }),
        s('rect', { x: 19, y: 38, width: 11, height: 18, rx: 5, fill: '#4DA8FF', ...stroke }),
        s('rect', { x: 70, y: 38, width: 11, height: 18, rx: 5, fill: '#4DA8FF', ...stroke }),
      );
    case 10: // bow
      return s(
        'g',
        null,
        s('path', { d: 'M50 22 l-14 -9 q-4 9 0 16 z M50 22 l14 -9 q4 9 0 16 z', fill: '#FF5A5F', ...stroke }),
        s('circle', { cx: 50, cy: 22, r: 4, fill: '#FF5A5F', ...stroke }),
      );
    default: // halo
      return s('ellipse', { cx: 50, cy: 8, rx: 16, ry: 4.5, fill: 'none', stroke: '#FFE680', 'stroke-width': '4' });
  }
}

export interface ChickenOpts {
  color: number;
  hat: number;
  mood?: Mood;
  size?: number;
  cls?: string;
}

export function chicken(o: ChickenOpts): SVGSVGElement {
  const pal = PALETTE[o.color % PALETTE.length];
  const mood = o.mood ?? 'idle';
  const hatIdx = o.hat % HAT_NAMES.length;
  const svg = s('svg', {
    viewBox: '0 -4 100 108',
    class: `chicken mood-${mood} ${o.cls ?? ''}`,
    width: o.size ?? 56,
    height: ((o.size ?? 56) * 108) / 100,
    'aria-hidden': 'true',
    focusable: 'false',
  });
  const hidesComb = [0, 3, 5, 6, 8].includes(hatIdx);
  svg.append(
    s('ellipse', { cx: 50, cy: 100, rx: 26, ry: 4, fill: 'rgba(0,0,0,.25)' }),
    s('path', { d: 'M42 86 v10 m-6 1 h11 M58 86 v10 m-5 1 h11', fill: 'none', stroke: '#FF9F1C', 'stroke-width': '4', 'stroke-linecap': 'round' }),
  );
  if (!hidesComb) svg.append(comb());
  svg.append(
    s('path', { d: 'M18 52 q-8 -4 -10 6 q6 2 10 4 z M82 52 q8 -4 10 6 q-6 2 -10 4 z', fill: pal.dark, ...stroke }),
    s('path', { d: 'M50 22 C 74 22 84 42 84 60 C 84 80 70 92 50 92 C 30 92 16 80 16 60 C 16 42 26 22 50 22 Z', fill: pal.body, ...stroke }),
    s('path', { d: 'M34 72 q16 18 32 0 q-4 14 -16 14 q-12 0 -16 -14 z', fill: '#fff', opacity: '.35' }),
    s('path', { d: 'M20 64 q8 14 18 8 M80 64 q-8 14 -18 8', fill: 'none', stroke: pal.dark, 'stroke-width': '3', 'stroke-linecap': 'round' }),
  );
  svg.append(...eyes(mood, hatIdx === 1), ...beak(mood), hat(hatIdx));
  return svg;
}

export function colorOf(i: number) {
  return PALETTE[i % PALETTE.length];
}
