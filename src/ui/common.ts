// Shared pieces: top bars, chicken name tags, hearts, the theme card and its scale.
import type { Player, Round, ThemeCard } from '../engine/types.ts';
import { MAX_HEARTS } from '../engine/types.ts';
import { scaleLabels } from '../engine/game.ts';
import { TWISTS } from '../engine/twists.ts';
import { PACKS } from '../content/themes.ts';
import { btn, h, type Child } from './dom.ts';
import { chicken, colorOf, type Mood } from './chicken.ts';

export function topbar(title: Child, back: (() => void) | null, right?: Child): HTMLElement {
  return h(
    'header',
    { class: 'topbar' },
    back ? btn(h('span', { 'aria-hidden': 'true' }, '‹'), back, 'icon-btn', { 'aria-label': 'Back' }) : h('span', { class: 'icon-spacer' }),
    h('div', { class: 'topbar-title' }, title),
    right ?? h('span', { class: 'icon-spacer' }),
  );
}

export function tag(p: Player, mood: Mood = 'idle', size = 34, extra?: Child): HTMLElement {
  return h(
    'span',
    { class: 'tag', style: { '--c': colorOf(p.color).body } },
    chicken({ color: p.color, hat: p.hat, mood, size }),
    h('span', { class: 'tag-name' }, p.name),
    extra ?? null,
  );
}

export function hearts(n: number, lostFlash = 0): HTMLElement {
  const row = h('span', { class: 'hearts', 'aria-label': `${n} heart${n === 1 ? '' : 's'} left` });
  for (let i = 0; i < MAX_HEARTS; i++) {
    const cls = i < n ? 'heart full' : i < n + lostFlash ? 'heart lost' : 'heart empty';
    if (i < n || i < n + lostFlash || i < 3) row.append(h('span', { class: cls, 'aria-hidden': 'true' }, '♥'));
  }
  return row;
}

export function packName(themeId: string): string {
  const pack = themeId.split('-')[0];
  return PACKS.find((p) => p.id === pack)?.name ?? 'Our cards';
}

export function scaleBar(low: string, high: string, flipped = false, band: [number, number] | null = null): HTMLElement {
  const bar = h('div', { class: 'scale-track' });
  if (band) {
    bar.append(h('span', { class: 'scale-band', style: { left: `${band[0] - 1}%`, width: `${band[1] - band[0] + 1}%` } }));
  }
  return h(
    'div',
    { class: `scale ${flipped ? 'flipped' : ''}` },
    h('div', { class: 'scale-end low' }, h('b', null, '1'), h('span', null, low)),
    bar,
    h('div', { class: 'scale-end high' }, h('b', null, '100'), h('span', null, high)),
  );
}

export function themeCard(theme: ThemeCard, rd: Round | null, compact = false): HTMLElement {
  const lbl = rd ? scaleLabels(rd) : { low: theme.low, high: theme.high };
  const flipped = !!rd?.twists.includes('flip');
  return h(
    'section',
    { class: `theme-card ${compact ? 'compact' : ''}`, 'aria-label': `Theme: ${theme.title}` },
    compact ? null : h('div', { class: 'theme-pack' }, packName(theme.id)),
    h('h2', { class: 'theme-title' }, theme.title),
    scaleBar(lbl.low, lbl.high, flipped, rd?.band ?? null),
    flipped && !compact ? h('p', { class: 'theme-note' }, 'Topsy-Turvy: the ends are swapped this round.') : null,
    rd?.band && !compact ? h('p', { class: 'theme-note' }, `Every number is between ${rd.band[0]} and ${rd.band[1]}.`) : null,
  );
}

export function twistChips(rd: Round, short = false): HTMLElement | null {
  if (!rd.twists.length) return null;
  return h(
    'div',
    { class: 'twists' },
    rd.twists.map((t) =>
      h('div', { class: `twist twist-${t}` }, h('b', null, TWISTS[t].name), h('span', null, short ? TWISTS[t].short : TWISTS[t].rule)),
    ),
  );
}

export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

export function line<T extends string>(arr: readonly T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}
