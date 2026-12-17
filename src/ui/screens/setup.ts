// New game: pick the flock, who is here tonight, the mode, the card packs.
import { beginGame, currentFlock, go, refresh, saveMeta, state, today } from '../../app.ts';
import { newGame, splitTeams } from '../../engine/game.ts';
import { addChicken, newFlock, renameChicken, FLOCK_NAME_MAX, type Flock } from '../../engine/meta.ts';
import { cleanText } from '../../engine/text.ts';
import { freshSeed } from '../../engine/rng.ts';
import { type ModeId, type Player, type ThemeCard, MAX_PLAYERS, MIN_PLAYERS, NAME_MAX } from '../../engine/types.ts';
import { PACKS, THEMES } from '../../content/themes.ts';
import { prefs, savePrefs } from '../../services/prefs.ts';
import { btn, clear, h } from '../dom.ts';
import { chicken, colorOf, HAT_NAMES, PALETTE } from '../chicken.ts';
import { topbar } from '../common.ts';
import { confirm, prompt, sheet, toast } from '../modal.ts';

let present: { flock: string; ids: string[] } | null = null;
let mode: ModeId = 'climb';
let teams: { key: string; t: [string[], string[]] } | null = null;

export const MODES: { id: ModeId; name: string; blurb: string; range: string }[] = [
  { id: 'climb', name: 'Climb', blurb: 'Co-op. Climb rungs together; mistakes cost hearts.', range: '2–10' },
  { id: 'hotseat', name: 'Hot Seat', blurb: 'One Judge lines everyone up. Points for reading the room.', range: '3–10' },
  { id: 'teams', name: 'Head to Head', blurb: 'Two teams take turns. Best lineups win.', range: '4–10' },
];

function presentIds(f: Flock): string[] {
  if (!present || present.flock !== f.id) present = { flock: f.id, ids: f.players.slice(0, MAX_PLAYERS).map((p) => p.id) };
  present.ids = present.ids.filter((id) => f.players.some((p) => p.id === id));
  return present.ids;
}

function tonight(f: Flock): Player[] {
  const ids = presentIds(f);
  return f.players.filter((p) => ids.includes(p.id));
}

function teamSplit(players: Player[]): [string[], string[]] {
  const key = players.map((p) => p.id).join(',');
  if (!teams || teams.key !== key) teams = { key, t: splitTeams(players.map((p) => p.id)) };
  return teams.t;
}

async function createFlock() {
  const vals = await prompt('Name your flock', [{ label: 'Flock name', max: FLOCK_NAME_MAX, placeholder: 'e.g. Thursday Crew' }], 'Create', (v) =>
    cleanText(v[0], FLOCK_NAME_MAX) ? null : 'Give your flock a name.',
  );
  if (!vals) return;
  const f = newFlock(state.meta, vals[0], today());
  if (!f) return toast('You have the maximum of 20 flocks.');
  saveMeta();
  refresh();
  void addChickenFlow(f);
}

async function addChickenFlow(f: Flock) {
  let added = 0;
  const vals = await prompt(
    'Add a chicken',
    [{ label: 'Name', max: NAME_MAX, placeholder: 'Player name' }],
    'Add',
    (v) => {
      const r = addChicken(state.meta, f, v[0]);
      if (!r.ok) return r.reason;
      added++;
      if (present?.flock === f.id && present.ids.length < MAX_PLAYERS) present.ids.push(r.player.id);
      return null;
    },
  );
  if (vals && added) {
    saveMeta();
    refresh();
  }
}

function editChicken(f: Flock, p: Player) {
  let removing = false;
  void sheet((close) => {
    const preview = h('div', { class: 'edit-preview' });
    const paint = () => {
      clear(preview);
      preview.append(chicken({ color: p.color, hat: p.hat, mood: 'happy', size: 96 }));
    };
    paint();
    const name = h('input', { type: 'text', class: 'field', maxlength: String(NAME_MAX * 4), value: p.name, 'aria-label': 'Name', autocomplete: 'off' });
    const err = h('p', { class: 'sheet-error', role: 'alert' });
    const colors = h(
      'div',
      { class: 'swatches', role: 'group', 'aria-label': 'Color' },
      PALETTE.map((c, i) =>
        btn(
          '',
          () => {
            const other = f.players.find((x) => x.color === i && x.id !== p.id);
            if (other) other.color = p.color;
            p.color = i;
            saveMeta();
            paint();
            colors.querySelectorAll('.swatch').forEach((el, k) => el.setAttribute('aria-pressed', String(k === i)));
          },
          'swatch',
          { style: { '--c': c.body }, 'aria-label': c.name, 'aria-pressed': String(p.color === i) },
        ),
      ),
    );
    const hats = h(
      'div',
      { class: 'hats', role: 'group', 'aria-label': 'Hat' },
      HAT_NAMES.map((n, i) =>
        btn(
          chicken({ color: p.color, hat: i, size: 40 }),
          () => {
            p.hat = i;
            saveMeta();
            paint();
            hats.querySelectorAll('.hat-opt').forEach((el, k) => el.setAttribute('aria-pressed', String(k === i)));
          },
          'hat-opt',
          { 'aria-label': n, 'aria-pressed': String(p.hat === i) },
        ),
      ),
    );
    const done = () => {
      const problem = renameChicken(f, p.id, name.value);
      if (problem) {
        clear(err);
        err.append(problem);
        return;
      }
      saveMeta();
      close();
      refresh();
    };
    name.addEventListener('keydown', (e) => e.key === 'Enter' && done());
    return [
      h('h2', { class: 'sheet-title' }, 'Edit chicken'),
      preview,
      h('label', { class: 'field-label' }, h('span', null, 'Name'), name),
      err,
      h('p', { class: 'field-label' }, 'Color'),
      colors,
      h('p', { class: 'field-label' }, 'Hat'),
      hats,
      h(
        'div',
        { class: 'sheet-actions' },
        btn(
          'Remove',
          async () => {
            removing = true;
            close();
            if (await confirm(`Remove ${p.name}?`, 'Their records in this flock are kept with the flock until it is deleted.', 'Remove', 'Keep', true)) {
              f.players = f.players.filter((x) => x.id !== p.id);
              delete f.stats[p.id];
              saveMeta();
            }
            refresh();
          },
          'btn danger ghost',
        ),
        btn('Done', done, 'btn primary'),
      ),
    ];
  }, { label: 'Edit chicken' }).then(() => {
    // Remove opens its own confirm; refreshing here would close it.
    if (!removing) refresh();
  });
}

function pickFlock() {
  void sheet((close) => [
    h('h2', { class: 'sheet-title' }, 'Choose a flock'),
    h(
      'div',
      { class: 'flock-list' },
      state.meta.flocks.map((f) =>
        btn(
          h('span', null, h('b', null, f.name), h('small', null, `${f.players.length} chickens · ${f.games} games`)),
          () => {
            state.meta.lastFlock = f.id;
            saveMeta();
            close();
            refresh();
          },
          `btn list-item ${f.id === state.meta.lastFlock ? 'current' : ''}`,
        ),
      ),
    ),
    h(
      'div',
      { class: 'sheet-actions' },
      btn('Cancel', close, 'btn ghost'),
      btn(
        'New flock',
        () => {
          close();
          void createFlock();
        },
        'btn primary',
      ),
    ),
  ], { label: 'Choose a flock' });
}

function buildDeck(f: Flock): ThemeCard[] {
  const deck: ThemeCard[] = THEMES.filter((t) => prefs.packs.includes(t.pack)).map(({ id, title, low, high }) => ({ id, title, low, high }));
  if (prefs.packs.includes('custom')) deck.push(...f.custom);
  return deck;
}

async function start(f: Flock) {
  const players = tonight(f);
  if (players.length < MIN_PLAYERS[mode]) return toast(`${MODES.find((m) => m.id === mode)!.name} needs at least ${MIN_PLAYERS[mode]} chickens.`);
  if (players.length > MAX_PLAYERS) return toast(`At most ${MAX_PLAYERS} chickens play at once.`);
  const deck = buildDeck(f);
  if (!deck.length) return toast('Switch on at least one card pack.');
  let split: [string[], string[]] | undefined;
  if (mode === 'teams') {
    split = teamSplit(players);
    if (split[0].length < 2 || split[1].length < 2) return toast('Each team needs at least 2 chickens.');
  }
  if (state.game && !(await confirm('Start a new game?', 'The game in progress will end.', 'Start new', 'Cancel'))) return;
  const g = newGame({
    mode,
    flockId: f.id,
    players,
    deck,
    seen: f.played,
    seed: freshSeed(),
    id: `g${Date.now().toString(36)}`,
    judgeRounds: prefs.judgeRounds,
    teams: split,
    roundsPerTeam: prefs.roundsPerTeam,
  });
  beginGame(g);
  go('play');
}

export function setupScreen(): HTMLElement {
  const f = currentFlock();
  const body = h('div', { class: 'setup' });
  const root = h('main', null, topbar('New game', () => go('home')), body);

  if (!f) {
    body.append(
      h(
        'section',
        { class: 'panel empty-flock' },
        chicken({ color: 0, hat: 7, mood: 'happy', size: 96 }),
        h('h2', null, 'Start a flock'),
        h('p', null, 'A flock is your group. It remembers its players, records, saved quotes and which cards you have already played.'),
        btn('Name your flock', () => void createFlock(), 'btn primary'),
      ),
    );
    return root;
  }

  const players = tonight(f);
  const ids = presentIds(f);

  // Flock + chickens
  const grid = h('div', { class: 'chicken-grid' });
  for (const p of f.players) {
    const here = ids.includes(p.id);
    const card = h(
      'div',
      { class: `chick-card ${here ? 'here' : 'away'}`, style: { '--c': colorOf(p.color).body } },
      btn(
        h('span', { class: 'chick-inner' }, chicken({ color: p.color, hat: p.hat, mood: here ? 'happy' : 'idle', size: 52 }), h('span', { class: 'chick-name' }, p.name)),
        () => {
          if (here) present!.ids = ids.filter((x) => x !== p.id);
          else if (ids.length >= MAX_PLAYERS) return toast(`At most ${MAX_PLAYERS} chickens play at once.`);
          else present!.ids = [...ids, p.id];
          refresh();
        },
        'chick-toggle',
        { 'aria-pressed': String(here), 'aria-label': `${p.name}, ${here ? 'playing' : 'sitting out'}` },
      ),
      btn(h('span', { 'aria-hidden': 'true' }, '✎'), () => editChicken(f, p), 'chick-edit', { 'aria-label': `Edit ${p.name}` }),
    );
    grid.append(card);
  }
  if (f.players.length < 12) grid.append(btn(h('span', null, h('b', { 'aria-hidden': 'true' }, '+'), 'Add chicken'), () => void addChickenFlow(f), 'chick-add'));

  body.append(
    h(
      'section',
      { class: 'panel' },
      h(
        'div',
        { class: 'panel-head' },
        h('h2', null, f.name),
        btn('Switch flock', pickFlock, 'btn small ghost'),
      ),
      h('p', { class: 'hint' }, f.players.length ? `Tap a chicken to sit it out. ${players.length} playing tonight.` : 'Add everyone who is playing.'),
      grid,
    ),
  );

  // Modes
  const modeList = h('div', { class: 'modes', role: 'radiogroup', 'aria-label': 'Mode' });
  for (const m of MODES) {
    const enough = players.length >= MIN_PLAYERS[m.id];
    modeList.append(
      btn(
        h('span', null, h('b', null, m.name), h('small', null, m.blurb), h('em', null, enough ? `${m.range} players` : `Needs ${MIN_PLAYERS[m.id]}+ players`)),
        () => {
          mode = m.id;
          refresh();
        },
        `mode-card mode-${m.id} ${mode === m.id ? 'on' : ''} ${enough ? '' : 'short'}`,
        { role: 'radio', 'aria-checked': String(mode === m.id) },
      ),
    );
  }
  const options = h('div', { class: 'mode-options' });
  if (mode === 'hotseat') {
    options.append(
      h('p', { class: 'hint' }, 'Everyone is the Judge'),
      seg(['once', 'twice'], prefs.judgeRounds - 1, (i) => {
        prefs.judgeRounds = (i + 1) as 1 | 2;
        savePrefs();
        refresh();
      }),
    );
  }
  if (mode === 'teams') {
    options.append(
      h('p', { class: 'hint' }, 'Rounds per team'),
      seg(['3', '5'], prefs.roundsPerTeam === 3 ? 0 : 1, (i) => {
        prefs.roundsPerTeam = i ? 5 : 3;
        savePrefs();
        refresh();
      }),
    );
    if (players.length >= 4) {
      const split = teamSplit(players);
      const col = (k: 0 | 1) =>
        h(
          'div',
          { class: `team-col team-${k}` },
          h('h3', null, k ? 'Team Shell' : 'Team Yolk'),
          split[k].map((id) => {
            const p = f.players.find((x) => x.id === id)!;
            return btn(
              h('span', { class: 'tag' }, chicken({ color: p.color, hat: p.hat, size: 28 }), h('span', { class: 'tag-name' }, p.name)),
              () => {
                split[k] = split[k].filter((x) => x !== id);
                split[1 - k].push(id);
                refresh();
              },
              'team-chip',
              { 'aria-label': `Move ${p.name} to ${k ? 'Team Yolk' : 'Team Shell'}` },
            );
          }),
        );
      options.append(h('p', { class: 'hint' }, 'Tap a chicken to switch teams.'), h('div', { class: 'team-cols' }, col(0), col(1)));
    }
  }
  body.append(h('section', { class: 'panel' }, h('h2', null, 'Mode'), modeList, options));

  // Packs
  const packs = h('div', { class: 'packs' });
  const togglePack = (id: string) => {
    prefs.packs = prefs.packs.includes(id) ? prefs.packs.filter((x) => x !== id) : [...prefs.packs, id];
    savePrefs();
    refresh();
  };
  for (const p of PACKS) {
    const on = prefs.packs.includes(p.id);
    const unplayed = THEMES.filter((t) => t.pack === p.id && !f.played.includes(t.id)).length;
    packs.append(
      btn(
        h('span', null, h('b', null, p.name), h('small', null, p.blurb), h('em', null, `${unplayed} new for ${f.name}`)),
        () => togglePack(p.id),
        `pack pack-${p.id} ${on ? 'on' : ''}`,
        { 'aria-pressed': String(on) },
      ),
    );
  }
  packs.append(
    btn(
      h('span', null, h('b', null, 'Our cards'), h('small', null, f.custom.length ? 'Cards your flock wrote' : 'Write your own in Flocks & Book'), h('em', null, `${f.custom.length} cards`)),
      () => (f.custom.length ? togglePack('custom') : go('flock', f.id)),
      `pack pack-custom ${prefs.packs.includes('custom') && f.custom.length ? 'on' : ''}`,
      { 'aria-pressed': String(prefs.packs.includes('custom') && f.custom.length > 0) },
    ),
  );
  body.append(h('section', { class: 'panel' }, h('h2', null, 'Card packs'), packs));

  const ready = players.length >= MIN_PLAYERS[mode];
  root.append(
    h(
      'footer',
      { class: 'sticky-foot' },
      btn(ready ? `Start ${MODES.find((m) => m.id === mode)!.name}` : `Need ${MIN_PLAYERS[mode]}+ chickens`, () => void start(f), `btn primary big ${ready ? '' : 'disabled'}`, {
        'aria-disabled': String(!ready),
      }),
    ),
  );
  return root;
}

export function seg(labels: string[], on: number, pick: (i: number) => void): HTMLElement {
  return h(
    'div',
    { class: 'seg', role: 'radiogroup' },
    labels.map((l, i) => btn(l, () => pick(i), `seg-btn ${i === on ? 'on' : ''}`, { role: 'radio', 'aria-checked': String(i === on) })),
  );
}

