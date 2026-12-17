import { go } from '../../app.ts';
import { TWISTS, TWIST_IDS } from '../../engine/twists.ts';
import { h } from '../dom.ts';
import { chicken } from '../chicken.ts';
import { eggBadge } from '../egg.ts';
import { scaleBar, topbar } from '../common.ts';

export function howtoScreen(from?: string): HTMLElement {
  const step = (n: number, title: string, text: string, art?: HTMLElement | SVGElement) =>
    h('li', { class: 'step' }, h('span', { class: 'step-n' }, String(n)), h('div', null, h('h3', null, title), h('p', null, text), art ?? null));

  const example = h(
    'div',
    { class: 'example' },
    h('p', { class: 'example-title' }, 'Superpowers'),
    scaleBar('Useless', 'Godlike'),
    h(
      'ul',
      { class: 'example-list' },
      [
        { c: 6, hat: 4, name: 'Maya', n: 94, say: 'Stopping time' },
        { c: 1, hat: 2, name: 'Sam', n: 51, say: 'Talking to dogs' },
        { c: 0, hat: 0, name: 'Jo', n: 8, say: 'Always finding the TV remote' },
      ].map((x) => h('li', null, chicken({ color: x.c, hat: x.hat, mood: 'squawk', size: 34 }), h('span', null, h('b', null, x.name), ` “${x.say}”`), eggBadge(x.n))),
    ),
  );

  return h(
    'main',
    null,
    topbar('How to play', () => go(from === 'play' ? 'play' : 'home')),
    h(
      'div',
      { class: 'setup howto' },
      h(
        'ol',
        { class: 'steps' },
        step(1, 'Draw a card', 'Every round has a theme and a scale from 1 to 100.'),
        step(2, 'Crack your egg', 'Pass the phone. Each chicken holds the egg to see a secret number, then lets go to hide it.'),
        step(3, 'Squawk', 'Out loud, everyone names one thing from the theme that matches their number. No saying numbers!', example),
        step(4, 'Line up the roost', 'Argue it out, then drag the chickens into order: lowest at the bottom, highest at the top.'),
        step(5, 'Crack them all', 'The eggs open from the bottom up. Chickens out of order lose their feathers.'),
      ),
      h(
        'section',
        { class: 'panel' },
        h('h2', null, 'Modes'),
        h('p', null, h('b', null, 'Climb (2–10, co-op). '), 'Start with 3 hearts. Each chicken out of place costs one. A Perfect Roost gives one back (max 5). From rung 2 every round has a twist, from rung 6 two. How high can your flock climb?'),
        h('p', null, h('b', null, 'Hot Seat (3–10). '), 'One Judge per round gets no egg and lines everyone up alone. Every chicken in place scores a point for itself and one for the Judge; a Perfect Roost gives the Judge +2.'),
        h('p', null, h('b', null, 'Head to Head (4–10). '), 'Two teams take turns. A team scores a point per chicken in place, +2 for a Perfect Roost.'),
        h('p', { class: 'hint' }, 'Small groups get more eggs: when only 2 chickens hold eggs, each holds 3; with 3, each holds 2. In Head to Head both teams always get the same number of eggs. Say one answer per egg.'),
      ),
      h(
        'section',
        { class: 'panel' },
        h('h2', null, 'What counts as out of place?'),
        h('p', null, 'The game keeps the longest run of chickens that are already in order. Everyone else is out of place. So one chicken in the wrong spot costs one heart, not five.'),
      ),
      h(
        'section',
        { class: 'panel' },
        h('h2', null, 'Twists'),
        h('dl', { class: 'twist-list' }, TWIST_IDS.map((t) => [h('dt', null, TWISTS[t].name), h('dd', null, TWISTS[t].rule)])),
      ),
      h(
        'section',
        { class: 'panel' },
        h('h2', null, 'House rules'),
        h('p', null, 'Never say your number or hint at it with numbers ("like a 7"). Do not show your screen. Any answer the table accepts is fine, and arguing about it is the whole point.'),
      ),
    ),
  );
}
