// Flocks & Book: every saved group, its records, quotes and custom cards.
import { go, refresh, saveGame, saveMeta, state, today } from '../../app.ts';
import {
  addCustomCard,
  newFlock,
  superlatives,
  CARD_LABEL_MAX,
  CARD_TITLE_MAX,
  FLOCK_NAME_MAX,
  MAX_FLOCKS,
  type Flock,
} from '../../engine/meta.ts';
import { cleanText } from '../../engine/text.ts';
import { THEMES } from '../../content/themes.ts';
import { btn, h } from '../dom.ts';
import { chicken } from '../chicken.ts';
import { tag, topbar } from '../common.ts';
import { confirm, prompt, toast } from '../modal.ts';

export function flocksScreen(): HTMLElement {
  const list = h('div', { class: 'flock-cards' });
  for (const f of state.meta.flocks) {
    list.append(
      btn(
        h(
          'span',
          { class: 'flock-card' },
          h('span', { class: 'flock-birds' }, f.players.slice(0, 5).map((p) => chicken({ color: p.color, hat: p.hat, size: 34 }))),
          h('b', null, f.name),
          h('small', null, `${f.players.length} chickens · ${f.games} games · best climb ${f.bestClimb} · ${f.book.length} quotes`),
        ),
        () => go('flock', f.id),
        'btn list-item',
      ),
    );
  }
  if (!state.meta.flocks.length) list.append(h('p', { class: 'hint' }, 'No flocks yet. Start one from Play.'));
  return h(
    'main',
    null,
    topbar('Flocks & Book', () => go('home')),
    h(
      'div',
      { class: 'setup' },
      list,
      state.meta.flocks.length < MAX_FLOCKS
        ? btn(
            '+ New flock',
            async () => {
              const v = await prompt('Name your flock', [{ label: 'Flock name', max: FLOCK_NAME_MAX }], 'Create', (x) => (cleanText(x[0], FLOCK_NAME_MAX) ? null : 'Give your flock a name.'));
              if (!v) return;
              const f = newFlock(state.meta, v[0], today());
              if (f) {
                saveMeta();
                go('flock', f.id);
              }
            },
            'btn',
          )
        : null,
    ),
  );
}

export function flockScreen(id?: string): HTMLElement {
  const f = state.meta.flocks.find((x) => x.id === id);
  if (!f) {
    queueMicrotask(() => go('flocks'));
    return h('main');
  }
  const sup = superlatives(f);
  const builtInPlayed = f.played.filter((t) => t.includes('-')).length;
  const stat = (label: string, value: string | number) => h('div', { class: 'stat' }, h('b', null, String(value)), h('span', null, label));

  const chickens = h(
    'ul',
    { class: 'chicken-stats' },
    f.players.map((p) => {
      const s = f.stats[p.id];
      const n = s ? s.inPlace + s.outOfPlace : 0;
      return h(
        'li',
        null,
        tag(p, 'idle', 30),
        h('span', null, n ? `${Math.round((100 * s!.inPlace) / n)}% in place` : 'no rounds yet'),
        s?.wins ? h('span', { class: 'wins' }, `${s.wins} Hot Seat win${s.wins === 1 ? '' : 's'}`) : null,
      );
    }),
  );

  const book = h(
    'ul',
    { class: 'book' },
    f.book.length
      ? f.book.map((q) =>
          h(
            'li',
            null,
            h('span', { class: 'quote-bird' }, chicken({ color: q.color, hat: q.hat, mood: 'squawk', size: 40 })),
            h(
              'span',
              { class: 'quote' },
              h('q', null, q.text),
              h('small', null, `${q.name} · ${q.n} on “${q.theme}” · ${q.date}`),
            ),
            btn(
              h('span', { 'aria-hidden': 'true' }, '✕'),
              async () => {
                if (await confirm('Remove this quote?', `“${q.text}”`, 'Remove', 'Keep', true)) {
                  f.book = f.book.filter((x) => x.id !== q.id);
                  saveMeta();
                  refresh();
                }
              },
              'icon-btn small',
              { 'aria-label': 'Remove quote' },
            ),
          ),
        )
      : h('li', { class: 'hint' }, 'After a round, tap a chicken to save its best answer here.'),
  );

  const cards = h(
    'ul',
    { class: 'custom-cards' },
    f.custom.map((c) =>
      h(
        'li',
        null,
        h('span', null, h('b', null, c.title), h('small', null, `1 = ${c.low} · 100 = ${c.high}`)),
        btn(
          h('span', { 'aria-hidden': 'true' }, '✕'),
          async () => {
            if (await confirm('Delete this card?', c.title, 'Delete', 'Keep', true)) {
              f.custom = f.custom.filter((x) => x.id !== c.id);
              saveMeta();
              refresh();
            }
          },
          'icon-btn small',
          { 'aria-label': `Delete card ${c.title}` },
        ),
      ),
    ),
  );

  return h(
    'main',
    null,
    topbar(f.name, () => go('flocks')),
    h(
      'div',
      { class: 'setup' },
      h(
        'section',
        { class: 'panel' },
        h('div', { class: 'stats' }, stat('games', f.games), stat('rounds', f.rounds), stat('best climb', f.bestClimb), stat('Perfect Roosts', f.perfect)),
        sup.readable ? h('p', { class: 'super' }, '📖 Most readable: ', h('b', null, sup.readable.name)) : null,
        sup.wild ? h('p', { class: 'super' }, '🌪️ Wildcard: ', h('b', null, sup.wild.name)) : null,
        h('p', { class: 'hint' }, `${builtInPlayed} of ${THEMES.length} cards played. New cards come first.`),
      ),
      h('section', { class: 'panel' }, h('h2', null, 'The Book'), book),
      h('section', { class: 'panel' }, h('h2', null, 'Chickens'), f.players.length ? chickens : h('p', { class: 'hint' }, 'No chickens yet.')),
      h(
        'section',
        { class: 'panel' },
        h('h2', null, 'Our cards'),
        h('p', { class: 'hint' }, 'Write cards about your own inside jokes. Switch on “Our cards” when you start a game.'),
        cards,
        btn('+ Write a card', () => void writeCard(f), 'btn'),
      ),
      h(
        'section',
        { class: 'panel' },
        h('h2', null, 'Flock'),
        h(
          'div',
          { class: 'menu-list' },
          btn('Rename flock', () => void rename(f), 'btn'),
          btn(
            'Reset card history',
            async () => {
              if (await confirm('Reset card history?', 'Cards you have already played can come up again straight away.', 'Reset', 'Cancel')) {
                f.played = [];
                saveMeta();
                refresh();
                toast('Card history cleared.');
              }
            },
            'btn',
          ),
          btn('Delete flock', () => void del(f), 'btn danger ghost'),
        ),
      ),
    ),
  );
}

async function writeCard(f: Flock) {
  const v = await prompt(
    'Write a card',
    [
      { label: 'Theme (things you can name)', max: CARD_TITLE_MAX, placeholder: 'e.g. Things Sam says at karaoke' },
      { label: '1 means…', max: CARD_LABEL_MAX, placeholder: 'e.g. Fine' },
      { label: '100 means…', max: CARD_LABEL_MAX, placeholder: 'e.g. Legendary' },
    ],
    'Add card',
    (x) => {
      if (!cleanText(x[0], CARD_TITLE_MAX) || !cleanText(x[1], CARD_LABEL_MAX) || !cleanText(x[2], CARD_LABEL_MAX)) return 'Fill in the theme and both ends of the scale.';
      return addCustomCard(state.meta, f, x[0], x[1], x[2]);
    },
  );
  if (v) {
    saveMeta();
    refresh();
  }
}

async function rename(f: Flock) {
  const v = await prompt('Rename flock', [{ label: 'Flock name', max: FLOCK_NAME_MAX, value: f.name }], 'Save', (x) => (cleanText(x[0], FLOCK_NAME_MAX) ? null : 'Give your flock a name.'));
  if (!v) return;
  f.name = cleanText(v[0], FLOCK_NAME_MAX);
  saveMeta();
  refresh();
}

async function del(f: Flock) {
  if (!(await confirm(`Delete ${f.name}?`, 'Its chickens, records, Book and custom cards are deleted from this phone. This cannot be undone.', 'Delete', 'Keep', true))) return;
  state.meta.flocks = state.meta.flocks.filter((x) => x.id !== f.id);
  if (state.meta.lastFlock === f.id) state.meta.lastFlock = state.meta.flocks[0]?.id ?? null;
  if (state.game?.flockId === f.id) {
    state.game = null;
  }
  saveMeta();
  saveGame();
  go('flocks');
}
