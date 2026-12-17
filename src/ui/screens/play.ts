// The game screen. One view per phase; the state lives in app.state.game and every step goes through dispatch().
import { dispatch, flockOf, go, saveMeta, state, beginGame, today } from '../../app.ts';
import { newGame, standings, totalRounds, scaleLabels } from '../../engine/game.ts';
import { addQuote, QUOTE_MAX } from '../../engine/meta.ts';
import { freshSeed } from '../../engine/rng.ts';
import type { Egg, GameState, Player } from '../../engine/types.ts';
import { NOTE_MAX, TIMER_MS } from '../../engine/types.ts';
import { LINES } from '../../content/lines.ts';
import { prefs, savePrefs } from '../../services/prefs.ts';
import { sfx } from '../../services/audio.ts';
import { haptic } from '../../services/haptics.ts';
import { btn, clear, h, put, wait } from '../dom.ts';
import { chicken, colorOf } from '../chicken.ts';
import { eggWhole } from '../egg.ts';
import { fill, hearts, line, tag, themeCard, twistChips } from '../common.ts';
import { roost } from '../lineup.ts';
import { closeModal, confirm, isModalOpen, prompt, sheet, toast } from '../modal.ts';
import { shareCard, shareText } from '../sharecard.ts';
import { shareResult } from '../../services/share.ts';

const TEAM_NAMES = ['Team Yolk', 'Team Shell'];

let body: HTMLElement;
let bar: HTMLElement;
let timerHandle = 0;
let revealToken = 0;
/** Deal sub-step for the current pass (not saved: a resumed deal starts at the pass screen again). */
let peeking = false;
/** The pause sheet stops the Ticking Egg. */
let paused = false;
/** Ignore taps that arrive right after a screen changed (a double tap must not skip a player's pass screen). */
let tapGuardUntil = 0;
let lastPhase = '';

const reduced = () => prefs.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;

function g(): GameState {
  return state.game as GameState;
}

function player(id: string): Player {
  return g().players.find((p) => p.id === id)!;
}

function seedOf(): number {
  const gm = g();
  return gm.round.index * 7 + gm.rng % 97;
}

function act(a: Parameters<typeof dispatch>[0], rerender = true) {
  if (dispatch(a) && rerender) render();
}

export function playScreen(): HTMLElement {
  bar = h('header', { class: 'topbar game-bar' });
  body = h('div', { class: 'play' });
  const root = h('main', { class: 'play-root' }, bar, body);
  if (!state.game) {
    queueMicrotask(() => go('home'));
    return root;
  }
  peeking = false;
  render();
  return root;
}

function stopTimers() {
  window.clearInterval(timerHandle);
  timerHandle = 0;
  revealToken++;
}

function renderBar() {
  clear(bar);
  const gm = g();
  const total = totalRounds(gm);
  // During the reveal the bar still shows the score from before the lock, so it cannot spoil the result.
  const hiding = gm.phase === 'reveal';
  const d = gm.round.delta ?? {};
  const shownHearts = hiding ? Math.min(5, gm.hearts - (d.hearts ?? 0)) : gm.hearts;
  const team = gm.teamScores.slice() as [number, number];
  if (hiding && gm.round.team !== null) team[gm.round.team] -= d.team ?? 0;
  let status: HTMLElement;
  if (gm.mode === 'climb') status = h('span', { class: 'status' }, h('b', null, `Rung ${gm.rung}`), hearts(shownHearts));
  else if (gm.mode === 'hotseat') status = h('span', { class: 'status' }, h('b', null, `Round ${Math.min(gm.round.index + 1, total!)} of ${total}`));
  else
    status = h(
      'span',
      { class: 'status' },
      h('b', null, `Round ${Math.min(gm.round.index + 1, total!)} of ${total}`),
      h('span', { class: 'teamscore' }, `Yolk ${team[0]} · ${team[1]} Shell`),
    );
  bar.append(
    btn(h('span', { 'aria-hidden': 'true' }, '‹'), () => go('home'), 'icon-btn', { 'aria-label': 'Home (game is saved)' }),
    h('div', { class: 'topbar-title' }, status),
    btn(h('span', { 'aria-hidden': 'true' }, '⋯'), pauseMenu, 'icon-btn', { 'aria-label': 'Game menu' }),
  );
}

function pauseMenu() {
  paused = true;
  void sheet((close) => [
    h('h2', { class: 'sheet-title' }, 'Paused'),
    h(
      'div',
      { class: 'menu-list' },
      btn('Resume', close, 'btn primary'),
      btn('How to play', () => go('howto', 'play'), 'btn'),
      toggleRow('Sound', 'sound'),
      toggleRow('Haptics', 'haptics'),
      btn(
        'End game',
        async () => {
          close();
          paused = true;
          const end = await confirm('End this game?', 'You will see the results so far.', 'End game', 'Keep playing', true);
          paused = false;
          if (end) {
            stopTimers();
            act({ t: 'quit' });
          }
        },
        'btn danger ghost',
      ),
    ),
  ], { label: 'Paused' }).then(() => {
    // "End game" opens a confirm straight away: stay paused while it is up.
    if (!isModalOpen()) paused = false;
  });
}

export function toggleRow(label: string, key: 'sound' | 'music' | 'haptics' | 'reduceMotion', after?: () => void): HTMLElement {
  const b = btn(
    h('span', null, label, h('span', { class: 'switch', 'aria-hidden': 'true' })),
    () => {
      prefs[key] = !prefs[key];
      savePrefs();
      b.setAttribute('aria-checked', String(prefs[key]));
      after?.();
    },
    'toggle-row',
    { role: 'switch', 'aria-checked': String(prefs[key]) },
  );
  return b;
}

function render() {
  stopTimers();
  renderBar();
  clear(body);
  const gm = g();
  body.dataset.phase = gm.phase;
  const key = `${gm.round.index}:${gm.phase}:${gm.round.dealPos}:${peeking}`;
  if (key !== lastPhase) {
    lastPhase = key;
    tapGuardUntil = performance.now() + 450;
    const sc = document.getElementById('screens');
    if (sc) sc.scrollTop = 0;
  }
  switch (gm.phase) {
    case 'theme':
      return renderTheme();
    case 'deal':
      return peeking ? renderPeek() : renderPass();
    case 'talk':
      return renderTalk();
    case 'lineup':
      return renderLineup();
    case 'reveal':
      return renderReveal(true);
    case 'result':
      return renderReveal(false);
    case 'end':
      return renderEnd();
  }
}

function foot(...kids: (HTMLElement | null)[]): HTMLElement {
  const f = h('footer', { class: 'play-foot' }, kids);
  // A double tap on the previous screen's footer button must not press this one (they sit in the same spot).
  f.addEventListener(
    'click',
    (e) => {
      if (performance.now() < tapGuardUntil) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    true,
  );
  return f;
}

function intro(): HTMLElement | null {
  const gm = g();
  const rd = gm.round;
  if (gm.mode === 'hotseat' && rd.judgeId) {
    const j = player(rd.judgeId);
    return h('div', { class: 'callout judge' }, chicken({ color: j.color, hat: j.hat, mood: 'squawk', size: 44 }), h('p', null, fill(line(LINES.judge, seedOf()), { name: j.name })));
  }
  if (gm.mode === 'teams' && rd.team !== null) {
    const names = gm.teams[rd.team].map((id) => player(id).name).join(', ');
    return h('div', { class: `callout team team-${rd.team}` }, h('p', null, h('b', null, `${TEAM_NAMES[rd.team]} plays`), h('small', null, names)));
  }
  if (gm.mode === 'climb' && gm.rung === 1 && rd.index === 0) {
    return h('div', { class: 'callout' }, h('p', null, h('b', null, 'Rung 1'), h('small', null, 'Clear rounds to climb. Every chicken out of place costs a heart.')));
  }
  return null;
}

function captainNote(): HTMLElement | null {
  const rd = g().round;
  if (!rd.captainId) return null;
  const c = player(rd.captainId);
  return h('div', { class: 'callout captain' }, chicken({ color: c.color, hat: c.hat, mood: 'idle', size: 40 }), h('p', null, h('b', null, `Captain ${c.name}`), h('small', null, 'lines up the roost alone. Everyone else: not a peep.')));
}

// ── Theme ──
function renderTheme() {
  const rd = g().round;
  const card = themeCard(rd.theme, rd);
  if (!reduced()) card.classList.add('flip-in');
  const holders = new Set(rd.dealOrder);
  const flock = h(
    'div',
    { class: 'tonight', 'aria-hidden': 'true' },
    g().players.map((p) => h('span', { class: holders.has(p.id) ? '' : 'out' }, chicken({ color: p.color, hat: p.hat, mood: holders.has(p.id) ? 'idle' : 'squawk', size: 40, cls: reduced() ? '' : 'bob' }))),
  );
  put(body,
    h('div', { class: 'theme-stage' }, intro(), card, twistChips(rd), captainNote(), flock),
    foot(
      btn('New card', () => {
        sfx.tap();
        const before = g().round.theme.id;
        act({ t: 'skip' });
        if (g().round.theme.id === before) toast('No other cards in the packs you picked.');
      }, 'btn ghost'),
      btn('Crack the eggs', () => {
        sfx.cluck();
        act({ t: 'deal' });
      }, 'btn primary'),
    ),
  );
}

// ── Deal ──
function renderPass() {
  const rd = g().round;
  const p = player(rd.dealOrder[rd.dealPos]);
  const k = rd.dealPos + 1;
  put(body, 
    h(
      'div',
      { class: 'pass', style: { '--c': colorOf(p.color).body } },
      h('p', { class: 'pass-count' }, `Player ${k} of ${rd.dealOrder.length}`),
      h('p', { class: 'pass-label' }, 'Pass the phone to'),
      chicken({ color: p.color, hat: p.hat, mood: 'squawk', size: 140, cls: reduced() ? '' : 'bob' }),
      h('h2', { class: 'pass-name' }, p.name),
      h('p', { class: 'hint' }, rd.judgeId ? `Judge ${player(rd.judgeId).name} gets no egg. No peeking!` : 'Everyone else, look away.'),
    ),
    foot(
      btn(`I'm ${p.name}`, () => {
        if (performance.now() < tapGuardUntil) return;
        peeking = true;
        sfx.pop();
        render();
      }, 'btn primary big'),
    ),
  );
}

function renderPeek() {
  const rd = g().round;
  const pid = rd.dealOrder[rd.dealPos];
  const p = player(pid);
  const mine = rd.eggs.filter((e) => e.playerId === pid);
  const labels = scaleLabels(rd);
  let seen = false;
  const eggs = h('div', { class: `peek-eggs n${mine.length}` });
  const live = h('span', { class: 'sr-only', role: 'status' });
  const doneBtn = btn('Hide & pass on', () => {
    if (!seen || performance.now() < tapGuardUntil) return;
    peeking = false;
    sfx.hide();
    act({ t: 'peeked' });
  }, 'btn primary big disabled', { 'aria-disabled': 'true' });

  const size = mine.length > 2 ? 92 : mine.length > 1 ? 118 : 160;
  mine.forEach((e, k) => {
    const side = e.n <= 50 ? labels.low : labels.high;
    eggs.append(
      h(
        'div',
        { class: 'peek-slot' },
        mine.length > 1 ? h('span', { class: 'peek-label' }, `egg ${k + 1}`) : null,
        h('div', { class: 'peek-egg' }, eggWhole(size), h('span', { class: 'peek-num' }, String(e.n))),
        h('div', { class: 'peek-track' }, h('span', { class: 'peek-marker', style: { left: `${e.n - 0.5}%` } })),
        mine.length === 1 ? h('span', { class: 'peek-where' }, `Closer to “${side}”`) : null,
      ),
    );
  });

  const show = (on: boolean) => {
    if (on && !eggs.classList.contains('cracked')) {
      sfx.crack();
      haptic.thud();
    }
    if (!on && eggs.classList.contains('cracked')) sfx.hide();
    eggs.classList.toggle('cracked', on);
    live.textContent = on ? mine.map((e, k) => (mine.length > 1 ? `egg ${k + 1}: ${e.n}` : String(e.n))).join(', ') : '';
    hold.setAttribute('aria-pressed', String(on));
    if (on && !seen) {
      seen = true;
      doneBtn.classList.remove('disabled');
      doneBtn.setAttribute('aria-disabled', 'false');
    }
  };
  const hold = h(
    'button',
    {
      type: 'button',
      class: 'peek-hold',
      'aria-pressed': 'false',
      'aria-label': `Hold to see your number${mine.length > 1 ? 's' : ''}`,
    },
    eggs,
  );
  hold.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    show(true);
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) hold.addEventListener(ev, () => show(false));
  hold.addEventListener('click', (e) => {
    // Keyboard / VoiceOver activation toggles instead of holding.
    if ((e as MouseEvent).detail === 0) show(!eggs.classList.contains('cracked'));
  });
  hold.addEventListener('contextmenu', (e) => e.preventDefault());

  put(body, 
    h(
      'div',
      { class: 'peek' },
      h('h2', null, `${p.name}, hold to crack`),
      h('p', { class: 'hint' }, mine.length > 1 ? `You have ${mine.length} eggs. Say one answer for each.` : 'Let go to hide it again.'),
      hold,
      live,
      h('p', { class: 'peek-theme' }, rd.theme.title, h('small', null, `1 = ${labels.low} · 100 = ${labels.high}`)),
    ),
    foot(doneBtn),
  );
}

// ── Talk ──
function renderTalk() {
  const gm = g();
  const rd = gm.round;
  const starter = player(rd.starterId);
  const open = rd.openEggId ? rd.eggs.find((e) => e.id === rd.openEggId)! : null;
  const list = h('ul', { class: 'talk-list' });
  const owners = rd.dealOrder;
  for (const pid of owners) {
    const p = player(pid);
    const mine = rd.eggs.filter((e) => e.playerId === pid);
    mine.forEach((e, k) => {
      list.append(
        h(
          'li',
          null,
          btn(
            h(
              'span',
              { class: 'talk-row' },
              tag(p, 'idle', 30, mine.length > 1 ? h('small', null, ` egg ${k + 1}`) : null),
              e.note ? h('span', { class: 'row-note' }, e.note) : h('span', { class: 'row-add' }, '+ jot answer'),
              e.id === rd.openEggId ? h('span', { class: 'egg-badge open' }, String(e.n)) : null,
            ),
            () => void jot(e, p),
            'talk-btn',
            { 'aria-label': `${p.name}${mine.length > 1 ? ` egg ${k + 1}` : ''}: ${e.note ? `answer ${e.note}, tap to edit` : 'tap to jot the answer'}` },
          ),
        ),
      );
    });
  }
  put(body, 
    themeCard(rd.theme, rd, true),
    twistChips(rd, true),
    h(
      'div',
      { class: 'callout squawk' },
      chicken({ color: starter.color, hat: starter.hat, mood: 'squawk', size: 44 }),
      h('p', null, h('b', null, 'Squawk!'), h('small', null, fill(line(LINES.talk, seedOf()), { name: starter.name }))),
    ),
    open
      ? h('div', { class: 'callout open' }, h('p', null, h('b', null, `Open Egg: ${player(open.playerId).name} has ${open.n}`), h('small', null, 'Everyone can see this one.')))
      : null,
    captainNote(),
    h('p', { class: 'hint' }, 'Optional: tap a chicken to jot its answer. It shows up in the lineup and the reveal.'),
    list,
    foot(
      btn('Line up the roost', () => {
        sfx.cluck();
        act({ t: 'lineup' });
      }, 'btn primary big'),
    ),
  );
}

async function jot(e: Egg, p: Player) {
  const vals = await prompt(`What did ${p.name} say?`, [{ label: 'Answer', value: e.note, max: NOTE_MAX, placeholder: 'e.g. invisibility' }], 'Save');
  if (vals) act({ t: 'note', egg: e.id, text: vals[0] });
}

// ── Lineup ──
function renderLineup() {
  const gm = g();
  const rd = gm.round;
  const labels = scaleLabels(rd);
  let timerEl: HTMLElement | null = null;
  if (rd.timerLeft !== null) {
    timerEl = h('div', { class: 'timer', role: 'timer' }, h('span', { class: 'timer-fill' }), h('b', { class: 'timer-text' }, ''));
  }
  const holder = h('div', { class: 'roost-holder' });
  const paintList = (focusEgg?: string) => {
    clear(holder);
    const list = roost({
      rd: g().round,
      players: gm.players,
      onMove: (egg, to) => {
        const keepFocus = document.activeElement instanceof HTMLElement && document.activeElement.classList.contains('roost-row');
        dispatch({ t: 'move', egg, to });
        paintList(keepFocus ? egg : undefined);
      },
    });
    holder.append(list.el);
    if (focusEgg) holder.querySelector<HTMLElement>(`[data-egg="${focusEgg}"]`)?.focus();
  };
  paintList();
  const silent = rd.twists.includes('silent');
  put(body, 
    themeCard(rd.theme, rd, true),
    twistChips(rd, true),
    captainNote(),
    silent ? h('div', { class: 'callout silent' }, h('p', null, h('b', null, 'Silent Roost'), h('small', null, 'No talking from here on.'))) : null,
    timerEl,
    h(
      'div',
      { class: 'roost-wrap' },
      h('div', { class: 'roost-end top' }, h('b', null, '100'), ` ${labels.high}`),
      holder,
      h('div', { class: 'roost-end bottom' }, h('b', null, '1'), ` ${labels.low}`),
    ),
    h('p', { class: 'hint center' }, 'Drag a chicken, or tap one and then tap where it goes.'),
    foot(btn('Lock it in', () => void lock(), 'btn primary big')),
  );
  if (timerEl) runTimer(timerEl);
}

function runTimer(el: HTMLElement) {
  let left = g().round.timerLeft ?? TIMER_MS;
  let last = performance.now();
  let lastSaved = Math.ceil(left / 1000);
  const fillEl = el.querySelector<HTMLElement>('.timer-fill')!;
  const text = el.querySelector<HTMLElement>('.timer-text')!;
  const paint = () => {
    fillEl.style.width = `${(left / TIMER_MS) * 100}%`;
    text.textContent = `${Math.ceil(left / 1000)} s`;
    el.classList.toggle('low', left < 10_000);
  };
  paint();
  timerHandle = window.setInterval(() => {
    const now = performance.now();
    if (!el.isConnected || g()?.phase !== 'lineup') {
      window.clearInterval(timerHandle);
      timerHandle = 0;
      return;
    }
    if (document.hidden || paused) {
      last = now; // paused in the background and while the pause sheet is open
      return;
    }
    left = Math.max(0, left - (now - last));
    last = now;
    paint();
    const sec = Math.ceil(left / 1000);
    if (sec !== lastSaved) {
      lastSaved = sec;
      dispatch({ t: 'tick', left });
      if (sec <= 5 && sec > 0) sfx.tick();
    }
    if (left <= 0) {
      window.clearInterval(timerHandle);
      timerHandle = 0;
      closeModal();
      toast("Time's up! Locking the roost.");
      haptic.warning();
      act({ t: 'lock' });
    }
  }, 200);
}

async function lock() {
  if (!(await confirm('Lock the roost?', 'Then the eggs crack, bottom to top.', 'Lock it in', 'Not yet'))) return;
  if (g().phase !== 'lineup') return;
  sfx.cluck();
  act({ t: 'lock' });
}

// ── Reveal / result ──
function renderReveal(animate: boolean) {
  const gm = g();
  const rd = gm.round;
  const labels = scaleLabels(rd);
  const live = animate;
  const list = roost({ rd, players: gm.players, reveal: true, revealed: !live, onRow: live ? undefined : (e) => void saveQuote(e) });
  const result = h('div', { class: 'result-slot' });
  const skip = btn('Skip', () => finish(), 'btn ghost small skip');
  put(body, 
    themeCard(rd.theme, rd, true),
    h(
      'div',
      { class: 'roost-wrap' },
      h('div', { class: 'roost-end top' }, h('b', null, '100'), ` ${labels.high}`),
      list.el,
      h('div', { class: 'roost-end bottom' }, h('b', null, '1'), ` ${labels.low}`),
    ),
    result,
  );
  if (!live) {
    result.append(resultPanel());
    return;
  }
  put(body, foot(skip));
  const token = revealToken;
  const n = rd.order.length;
  const step = reduced() ? 260 : 700;
  let finished = false;
  const finish = () => {
    if (finished || token !== revealToken) return;
    finished = true;
    act({ t: 'revealed' }, false);
    body.dataset.phase = g().phase;
    lastPhase = `${g().round.index}:${g().phase}:${g().round.dealPos}:${peeking}`;
    renderBar();
    // Swap in the finished, tappable list (tap a chicken to save its answer).
    const done = roost({ rd: g().round, players: gm.players, reveal: true, revealed: true, onRow: (e) => void saveQuote(e) });
    list.el.replaceWith(done.el);
    skip.closest('footer')?.remove();
    result.append(resultPanel(true));
    const out = rd.outcome!;
    if (out.perfect) {
      sfx.fanfare();
      haptic.success();
    } else if (gm.mode === 'climb' && g().hearts <= 0) {
      sfx.sad();
      haptic.warning();
    }
    result.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
  };
  void (async () => {
    sfx.drumroll(Math.min(1.2, step / 1000 + 0.5));
    await wait(reduced() ? 200 : 900);
    let good = 0;
    for (let i = 0; i < n; i++) {
      if (token !== revealToken || finished || !body.isConnected) return;
      list.crack(i);
      if (rd.outcome!.inPlace.includes(rd.order[i])) {
        sfx.good(good++);
        haptic.tick();
      } else {
        sfx.bad();
        haptic.heavy();
      }
      await wait(step);
    }
    finish();
  })();
}

function verdictKey(): keyof typeof LINES {
  const out = g().round.outcome!;
  const wrong = out.outOfPlace.length;
  const total = out.inPlace.length + wrong;
  if (wrong === 0) return 'perfect';
  if (wrong === 1) return 'close';
  if (wrong >= 3 && wrong * 2 >= total) return 'disaster';
  return 'messy';
}

function resultPanel(fresh = false): HTMLElement {
  const gm = g();
  const rd = gm.round;
  const out = rd.outcome!;
  const d = rd.delta ?? {};
  const total = rd.eggs.length;
  const key = verdictKey();
  const panel = h('section', { class: `result ${key} ${fresh && !reduced() ? 'pop-in' : ''}`, 'aria-live': 'polite' });
  panel.append(
    h('h2', { class: 'result-head' }, out.perfect ? 'Perfect Roost!' : `${out.inPlace.length} of ${total} in place`),
    h('p', { class: 'result-line' }, line(LINES[key], seedOf())),
  );
  const over = gm.mode === 'climb' ? gm.hearts <= 0 : rd.index + 1 >= (totalRounds(gm) ?? Infinity);
  if (gm.mode === 'climb') {
    const lost = Math.max(0, -(d.hearts ?? 0) + (d.heartBonus ? 1 : 0));
    panel.append(
      h(
        'div',
        { class: 'result-hearts' },
        hearts(gm.hearts, d.heartBonus ? 0 : lost),
        h('span', null, d.heartBonus ? '+1 heart for a Perfect Roost' : lost ? `−${lost} heart${lost > 1 ? 's' : ''}` : 'No hearts lost'),
      ),
    );
    if (over) panel.append(h('p', { class: 'result-over' }, fill(line(LINES.gameOverClimb, seedOf()), { rungs: `${gm.cleared} rung${gm.cleared === 1 ? '' : 's'}` })));
  } else if (gm.mode === 'hotseat') {
    const pts = d.points ?? {};
    const rows = Object.entries(pts)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);
    panel.append(
      h(
        'ul',
        { class: 'points' },
        rows.length
          ? rows.map(([id, v]) => h('li', null, tag(player(id), 'happy', 26), h('b', null, `+${v}`), id === rd.judgeId ? h('small', null, ' Judge') : null))
          : h('li', null, 'No points this round.'),
      ),
    );
  } else {
    panel.append(
      h('p', { class: 'team-gain' }, `+${d.team ?? 0} for ${TEAM_NAMES[rd.team ?? 0]}`, out.perfect ? ' (with the Perfect Roost bonus)' : ''),
      h('p', { class: 'teamline' }, `${TEAM_NAMES[0]} ${gm.teamScores[0]} · ${gm.teamScores[1]} ${TEAM_NAMES[1]}`),
    );
  }
  panel.append(
    h('p', { class: 'hint center' }, 'Tap a chicken to save its answer to the Book.'),
    h(
      'div',
      { class: 'result-actions' },
      btn('Save a quote', () => void saveQuote(null), 'btn ghost'),
      btn(over ? 'See results' : 'Next round', () => {
        sfx.cluck();
        act({ t: 'next' });
      }, 'btn primary'),
    ),
  );
  return panel;
}

async function saveQuote(pre: Egg | null) {
  const gm = g();
  const rd = gm.round;
  const flock = flockOf(gm);
  if (!flock) return;
  let egg = pre;
  if (!egg) {
    egg = await new Promise<Egg | null>((resolve) => {
      let chosen: Egg | null = null;
      void sheet((close) => [
        h('h2', { class: 'sheet-title' }, 'Whose answer?'),
        h(
          'div',
          { class: 'flock-list' },
          rd.order
            .slice()
            .reverse()
            .map((id) => {
              const e = rd.eggs.find((x) => x.id === id)!;
              const p = player(e.playerId);
              return btn(
                h('span', { class: 'talk-row' }, tag(p, 'idle', 28), h('span', { class: 'row-note' }, e.note || '…'), h('span', { class: 'egg-badge open' }, String(e.n))),
                () => {
                  chosen = e;
                  close();
                },
                'btn list-item',
              );
            }),
        ),
        h('div', { class: 'sheet-actions' }, btn('Cancel', close, 'btn ghost')),
      ], { label: 'Whose answer?' }).then(() => resolve(chosen));
    });
  }
  if (!egg) return;
  const p = player(egg.playerId);
  const vals = await prompt(
    `Save ${p.name}'s ${egg.n}`,
    [{ label: `What did ${p.name} say for ${egg.n}?`, value: egg.note, max: QUOTE_MAX, placeholder: 'their answer' }],
    'Save to Book',
    (v) => (v[0].trim() ? null : 'Type the answer to save it.'),
  );
  if (!vals) return;
  const q = addQuote(state.meta, flock, { name: p.name, color: p.color, hat: p.hat, theme: rd.theme.title, n: egg.n, text: vals[0], date: today() });
  if (q) {
    saveMeta();
    sfx.pop();
    toast(`Saved to ${flock.name}'s Book.`);
  }
}

// ── End ──
function renderEnd() {
  const gm = g();
  const flock = flockOf(gm);
  const perfects = gm.history.filter((r) => r.perfect).length;
  const box = h('div', { class: 'end' });
  if (gm.mode === 'climb') {
    put(box, 
      h('p', { class: 'end-kicker' }, gm.quit ? 'Climb ended' : 'Out of hearts'),
      h('h2', { class: 'end-big' }, `${gm.cleared} rung${gm.cleared === 1 ? '' : 's'}`),
      h('p', null, `climbed · ${perfects} Perfect Roost${perfects === 1 ? '' : 's'}`),
      flock ? h('p', { class: 'hint' }, `${flock.name}'s best climb: ${flock.bestClimb} rung${flock.bestClimb === 1 ? '' : 's'}`) : null,
      h(
        'div',
        { class: 'end-flock' },
        gm.players.map((p) => chicken({ color: p.color, hat: p.hat, mood: gm.cleared >= 5 ? 'happy' : 'sad', size: 54 })),
      ),
    );
  } else if (gm.mode === 'hotseat') {
    const st = standings(gm);
    put(box, 
      h('p', { class: 'end-kicker' }, gm.quit ? 'Game ended early' : 'Final standings'),
      h(
        'ol',
        { class: 'podium' },
        st.map((r) => {
          const p = player(r.id);
          return h(
            'li',
            { class: `place-${Math.min(r.place, 4)}` },
            h('span', { class: 'place' }, String(r.place)),
            chicken({ color: p.color, hat: r.place === 1 ? 0 : p.hat, mood: r.place === 1 ? 'happy' : 'idle', size: r.place === 1 ? 64 : 44 }),
            h('b', null, p.name),
            h('span', { class: 'pts' }, `${r.score} pt${r.score === 1 ? '' : 's'}`),
          );
        }),
      ),
    );
  } else {
    const [a, b] = gm.teamScores;
    const win: -1 | 0 | 1 = a === b ? -1 : a > b ? 0 : 1;
    put(box, 
      h('p', { class: 'end-kicker' }, gm.quit ? 'Game ended early' : 'Final score'),
      h('h2', { class: 'end-big' }, win === -1 ? "It's a tie!" : `${TEAM_NAMES[win]} wins!`),
      h('p', { class: 'teamline big' }, `${TEAM_NAMES[0]} ${a} · ${b} ${TEAM_NAMES[1]}`),
      h(
        'div',
        { class: 'end-flock' },
        (win === -1 ? gm.players.map((p) => p.id) : gm.teams[win]).map((id) => {
          const p = player(id);
          return chicken({ color: p.color, hat: p.hat, mood: 'happy', size: 54 });
        }),
      ),
    );
  }
  if (gm.history.length) {
    put(box, 
      h('h3', null, 'Cards played'),
      h(
        'ul',
        { class: 'history' },
        gm.history.map((r) => h('li', null, h('span', null, r.theme), h('b', null, r.perfect ? 'Perfect' : `${r.inPlace}/${r.eggs}`))),
      ),
    );
  }
  put(body, 
    box,
    foot(
      btn('Share', () => void share(), 'btn ghost'),
      btn('Play again', () => void again(), 'btn primary'),
    ),
    h('div', { class: 'end-home' }, btn('Home', () => go('home'), 'btn ghost small')),
  );
  if (!gm.quit && !reduced()) {
    if (gm.mode !== 'climb' || gm.cleared >= 3) sfx.fanfare();
  }
}

async function share() {
  const gm = g();
  const flock = flockOf(gm);
  const canvas = await shareCard(gm, flock?.name ?? 'Our flock');
  const r = await shareResult(shareText(gm, flock?.name ?? 'Our flock'), canvas ?? undefined);
  if (r === 'copied') toast('Copied to the clipboard.');
  else if (r === 'failed') toast('Sharing is not available here.');
}

async function again() {
  const gm = g();
  const flock = flockOf(gm);
  if (!flock) return go('setup');
  const players = gm.players.filter((p) => flock.players.some((x) => x.id === p.id)).map((p) => flock.players.find((x) => x.id === p.id)!);
  if (players.length < gm.players.length) return go('setup');
  // Built-in ids look like "pack-001"; custom cards may have been deleted since.
  const deck = gm.deck.filter((c) => c.id.includes('-') || flock.custom.some((x) => x.id === c.id));
  if (!deck.length) return go('setup');
  const next = newGame({
    mode: gm.mode,
    flockId: flock.id,
    players,
    deck,
    seen: flock.played,
    seed: freshSeed(),
    id: `g${Date.now().toString(36)}`,
    judgeRounds: gm.mode === 'hotseat' ? (gm.judges.length > gm.players.length ? 2 : 1) : undefined,
    teams: gm.mode === 'teams' ? gm.teams : undefined,
    roundsPerTeam: gm.roundsPerTeam,
  });
  beginGame(next);
  peeking = false;
  sfx.cluck();
  go('play');
}

export function leavePlay() {
  stopTimers();
}
