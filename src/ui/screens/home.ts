import { go, state, flockOf } from '../../app.ts';
import { btn, h } from '../dom.ts';
import { chicken } from '../chicken.ts';
import { eggBadge } from '../egg.ts';

export function homeScreen(): HTMLElement {
  const g = state.game;
  const flock = g ? flockOf(g) : null;
  const roost = h('div', { class: 'roost', 'aria-hidden': 'true' });
  const birds = [
    { color: 5, hat: 9, n: 12, mood: 'shock' as const },
    { color: 0, hat: 0, n: 47, mood: 'idle' as const },
    { color: 1, hat: 1, n: 73, mood: 'squawk' as const },
    { color: 6, hat: 7, n: 98, mood: 'happy' as const },
  ];
  birds.forEach((b, i) => {
    roost.append(h('div', { class: 'roost-bird', style: { '--i': String(i) } }, chicken({ ...b, size: 64 }), eggBadge(b.n)));
  });
  return h(
    'main',
    { class: 'home' },
    btn(h('span', { 'aria-hidden': 'true' }, '⚙'), () => go('settings'), 'icon-btn home-gear', { 'aria-label': 'Settings' }),
    h('div', { class: 'logo' }, h('h1', null, h('span', null, 'Pecking'), h('span', null, 'Order')), h('p', { class: 'tagline' }, 'Get a secret number. Say something that fits it. Line up the flock.')),
    roost,
    h(
      'nav',
      { class: 'home-menu' },
      g
        ? btn(
            h('span', null, 'Continue', h('small', null, `${flock?.name ?? 'Your flock'} · ${g.mode === 'climb' ? `Rung ${g.rung}` : `Round ${g.round.index + 1}`}`)),
            () => go('play'),
            'btn primary big',
          )
        : null,
      btn(g ? 'New game' : 'Play', () => go('setup'), g ? 'btn big' : 'btn primary big'),
      h('div', { class: 'home-row' }, btn('Flocks & Book', () => go('flocks'), 'btn'), btn('How to play', () => go('howto'), 'btn')),
    ),
    h('p', { class: 'home-foot' }, 'One phone · 2–10 players · no internet needed'),
  );
}
