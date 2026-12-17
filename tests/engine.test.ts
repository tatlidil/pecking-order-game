import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Action, newGame, reduce, standings, baseEggs, splitTeams, totalRounds, scaleLabels } from '../src/engine/game.ts';
import { scoreLineup } from '../src/engine/score.ts';
import { chooseTwists, clashes, TWIST_IDS, eligible } from '../src/engine/twists.ts';
import { makeRng, distinct, next } from '../src/engine/rng.ts';
import { cleanText } from '../src/engine/text.ts';
import type { GameState, ModeId, Player, ThemeCard, Egg } from '../src/engine/types.ts';

const players = (n: number): Player[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: i % 10, hat: i % 12 }));
const deck = (n: number): ThemeCard[] => Array.from({ length: n }, (_, i) => ({ id: `t${i}`, title: `Theme ${i}`, low: 'Low', high: 'High' }));
const eggs = (nums: number[]): Egg[] => nums.map((n, i) => ({ id: `e${i}`, playerId: 'p0', n, note: '' }));

function start(mode: ModeId, n: number, seed = 1, extra: Partial<Parameters<typeof newGame>[0]> = {}) {
  return newGame({ mode, flockId: 'f1', players: players(n), deck: deck(40), seen: [], seed, id: 'g1', ...extra });
}

/** Play the current round to the result screen, lining up perfectly or with `swaps` adjacent swaps. */
function playRound(g: GameState, mistakes = 0): GameState {
  g = reduce(g, { t: 'deal' });
  while (g.phase === 'deal') g = reduce(g, { t: 'peeked' });
  g = reduce(g, { t: 'lineup' });
  const sorted = g.round.eggs.slice().sort((a, b) => a.n - b.n).map((e) => e.id);
  for (let i = 0; i < mistakes && i + 1 < sorted.length; i++) {
    // move the highest egg to the bottom → exactly one out of place per move from a sorted line
    sorted.unshift(sorted.splice(sorted.length - 1 - i, 1)[0]);
  }
  sorted.forEach((id, i) => (g = reduce(g, { t: 'move', egg: id, to: i })));
  assert.deepEqual(g.round.order, sorted);
  g = reduce(g, { t: 'lock' });
  assert.equal(g.phase, 'reveal');
  g = reduce(g, { t: 'revealed' });
  assert.equal(g.phase, 'result');
  return g;
}

test('scoreLineup: perfect, one out, reversed', () => {
  assert.deepEqual(scoreLineup(['e0', 'e1', 'e2'], eggs([5, 10, 90])), { inPlace: ['e0', 'e1', 'e2'], outOfPlace: [], perfect: true });
  const one = scoreLineup(['e0', 'e1', 'e2', 'e3', 'e4'], eggs([10, 50, 20, 30, 40]));
  assert.deepEqual(one.outOfPlace, ['e1']);
  const rev = scoreLineup(['e0', 'e1', 'e2', 'e3'], eggs([40, 30, 20, 10]));
  assert.equal(rev.inPlace.length, 1);
  assert.equal(rev.outOfPlace.length, 3);
});

test('scoreLineup: tie break keeps the chickens closest to their true spot', () => {
  // [20, 10]: either could be "the" wrong one; both are displaced equally, any single choice is fine.
  assert.equal(scoreLineup(['e0', 'e1'], eggs([20, 10])).outOfPlace.length, 1);
  // [10, 60, 20, 30]: removing 60 (1 wrong) beats removing 20 and 30.
  assert.deepEqual(scoreLineup(['e0', 'e1', 'e2', 'e3'], eggs([10, 60, 20, 30])).outOfPlace, ['e1']);
});

test('scoreLineup: out-of-place count equals n − LIS on random permutations', () => {
  const r = makeRng(7);
  for (let k = 0; k < 500; k++) {
    const n = 2 + Math.floor(next(r) * 15);
    const nums = distinct(r, n, 1, 100);
    const out = scoreLineup(nums.map((_, i) => `e${i}`), eggs(nums));
    // brute LIS via DP
    const lis = new Array(n).fill(1);
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (nums[j] < nums[i]) lis[i] = Math.max(lis[i], lis[j] + 1);
    assert.equal(out.inPlace.length, Math.max(...lis));
    const kept = out.inPlace.map((id) => nums[Number(id.slice(1))]);
    assert.deepEqual(kept, kept.slice().sort((a, b) => a - b));
  }
});

test('rng: deterministic, distinct numbers unique and in range', () => {
  const a = makeRng(42);
  const b = makeRng(42);
  for (let i = 0; i < 100; i++) assert.equal(next(a), next(b));
  const r = makeRng(3);
  for (let i = 0; i < 200; i++) {
    const d = distinct(r, 12, 20, 54);
    assert.equal(new Set(d).size, 12);
    assert.ok(d.every((x) => x >= 20 && x <= 54));
  }
  assert.throws(() => distinct(r, 5, 1, 3));
});

test('egg counts scale with group size', () => {
  assert.equal(baseEggs(2), 3);
  assert.equal(baseEggs(3), 2);
  assert.equal(baseEggs(4), 1);
  for (const n of [2, 3, 4, 7, 10]) {
    const g = start('climb', n);
    assert.equal(g.round.eggs.length, n * baseEggs(n));
    assert.equal(g.round.twists.length, 0, 'rung 1 has no twist');
    assert.equal(new Set(g.round.eggs.map((e) => e.n)).size, g.round.eggs.length);
  }
});

test('climb: hearts, bonus heart, rungs and game over', () => {
  let g = start('climb', 4, 11);
  assert.equal(g.hearts, 3);
  g = playRound(g, 0);
  assert.equal(g.round.outcome!.perfect, true);
  assert.equal(g.hearts, 4, 'perfect roost with ≥3 eggs gives a heart');
  assert.equal(g.cleared, 1);
  g = reduce(g, { t: 'next' });
  assert.equal(g.rung, 2);
  assert.equal(g.phase, 'theme');
  assert.ok(g.round.twists.length >= 1, 'rung 2 has a twist');
  g = playRound(g, 2);
  assert.equal(g.round.outcome!.outOfPlace.length, 2);
  assert.equal(g.hearts, 2);
  g = reduce(g, { t: 'next' });
  g = playRound(g, 3);
  assert.equal(g.hearts, 0);
  assert.equal(g.cleared, 2);
  g = reduce(g, { t: 'next' });
  assert.equal(g.phase, 'end');
  assert.equal(g.quit, false);
});

test('climb: hearts never exceed the maximum', () => {
  let g = start('climb', 5, 2);
  for (let i = 0; i < 6; i++) {
    g = playRound(g, 0);
    assert.ok(g.hearts <= 5);
    g = reduce(g, { t: 'next' });
  }
  assert.equal(g.hearts, 5);
});

test('climb: from rung 6 two compatible twists', () => {
  let g = start('climb', 6, 5);
  for (let i = 0; i < 12; i++) {
    g = playRound(g, 0);
    g = reduce(g, { t: 'next' });
    if (g.rung >= 6) {
      const [a, b] = g.round.twists;
      assert.ok(b === undefined || !clashes(a, b), `clash ${a}+${b}`);
    }
  }
});

test('hot seat: judge has no egg, rotates, scores, ends', () => {
  let g = start('hotseat', 4, 9);
  assert.equal(totalRounds(g), 4);
  const seenJudges: string[] = [];
  for (let i = 0; i < 4; i++) {
    const judge = g.round.judgeId!;
    seenJudges.push(judge);
    assert.ok(!g.round.eggs.some((e) => e.playerId === judge));
    assert.ok(!g.round.dealOrder.includes(judge));
    assert.notEqual(g.round.captainId, judge);
    const before = g.scores[judge];
    g = playRound(g, 0);
    const n = g.round.eggs.length;
    assert.equal(g.scores[judge] - before, n + 2, 'judge gets in-place + perfect bonus');
    g = reduce(g, { t: 'next' });
  }
  assert.deepEqual(seenJudges.sort(), ['p0', 'p1', 'p2', 'p3']);
  assert.equal(g.phase, 'end');
  const st = standings(g);
  assert.equal(st.length, 4);
  assert.ok(st.every((r) => r.place >= 1));
});

test('hot seat: twice around doubles the rounds', () => {
  const g = start('hotseat', 3, 1, { judgeRounds: 2 });
  assert.equal(totalRounds(g), 6);
  assert.ok(!g.round.twists.includes('captain'));
});

test('teams: alternate, only the playing team holds eggs, ends after rounds', () => {
  let g = start('teams', 5, 4, { roundsPerTeam: 3 });
  assert.deepEqual(g.teams, splitTeams(['p0', 'p1', 'p2', 'p3', 'p4']));
  for (let i = 0; i < 6; i++) {
    const team = g.round.team!;
    assert.equal(team, i % 2);
    assert.ok(g.round.eggs.every((e) => g.teams[team].includes(e.playerId)));
    const before = g.teamScores[team];
    g = playRound(g, 1);
    assert.equal(g.teamScores[team] - before, g.round.outcome!.inPlace.length);
    g = reduce(g, { t: 'next' });
  }
  assert.equal(g.phase, 'end');
});

test('reducer ignores actions in the wrong phase and bad input', () => {
  const g = start('climb', 4);
  assert.equal(reduce(g, { t: 'lock' }), g);
  assert.equal(reduce(g, { t: 'move', egg: g.round.eggs[0].id, to: 0 }), g);
  assert.equal(reduce(g, { t: 'next' }), g);
  let h = reduce(g, { t: 'deal' });
  while (h.phase === 'deal') h = reduce(h, { t: 'peeked' });
  h = reduce(h, { t: 'lineup' });
  assert.equal(reduce(h, { t: 'move', egg: 'nope', to: 0 }), h);
  const id = h.round.order[0];
  const moved = reduce(h, { t: 'move', egg: id, to: 999 });
  assert.equal(moved.round.order[moved.round.order.length - 1], id);
  assert.equal(reduce(h, { t: 'move', egg: id, to: 1.5 }), h);
});

test('reducer never mutates the previous state', () => {
  const g = start('climb', 4);
  const snap = JSON.stringify(g);
  const actions: Action[] = [{ t: 'skip' }, { t: 'deal' }, { t: 'peeked' }, { t: 'quit' }];
  let s = g;
  for (const a of actions) s = reduce(s, a);
  assert.equal(JSON.stringify(g), snap);
});

test('notes are cleaned and only allowed while talking / lining up', () => {
  let g = start('climb', 4);
  const id = g.round.eggs[0].id;
  assert.equal(reduce(g, { t: 'note', egg: id, text: 'x' }), g);
  g = reduce(g, { t: 'deal' });
  while (g.phase === 'deal') g = reduce(g, { t: 'peeked' });
  g = reduce(g, { t: 'note', egg: id, text: '  <b>teleport‮</b>  ' + 'x'.repeat(80) });
  const note = g.round.eggs[0].note;
  assert.ok(note.length <= 40);
  assert.ok(!note.includes('‮'));
  assert.ok(note.startsWith('<b>teleport</b>'), 'markup stays literal text, rendered with textContent');
});

test('themes never repeat inside a game and respect flock history', () => {
  let g = newGame({ mode: 'climb', flockId: 'f', players: players(4), deck: deck(10), seen: ['t0', 't1', 't2'], seed: 3, id: 'g' });
  const seen = new Set<string>();
  for (let i = 0; i < 7; i++) {
    const id = g.drawn[g.drawn.length - 1];
    assert.ok(!['t0', 't1', 't2'].includes(id), 'history respected');
    assert.ok(!seen.has(id), 'no repeat');
    seen.add(id);
    g = playRound(g, 0);
    g = reduce(g, { t: 'next' });
  }
  // Deck exhausted (3 seen + 7 drawn = 10): the game keeps going with the flock history reset.
  for (let i = 0; i < 5; i++) {
    g = playRound(g, 0);
    g = reduce(g, { t: 'next' });
    assert.equal(g.phase, 'theme');
    assert.ok(g.round.theme.title);
  }
});

test('a one-card deck still works', () => {
  let g = newGame({ mode: 'climb', flockId: 'f', players: players(3), deck: deck(1), seen: [], seed: 3, id: 'g' });
  g = reduce(g, { t: 'skip' });
  assert.equal(g.round.theme.id, 't0');
  g = playRound(g, 0);
  g = reduce(g, { t: 'next' });
  assert.equal(g.round.theme.id, 't0');
});

test('twists: eligibility and no clashes, every twist eventually appears', () => {
  const r = makeRng(1);
  const used: never[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const ctx = { mode: 'climb' as const, holders: 4, baseEggs: 1 };
    const t = chooseTwists(r, 2, ctx, used);
    assert.ok(t.length === 2);
    assert.ok(!clashes(t[0], t[1]));
    t.forEach((x) => seen.add(x));
  }
  assert.equal(seen.size, TWIST_IDS.length);
  assert.equal(eligible('double', { mode: 'climb', holders: 6, baseEggs: 1 }), false);
  assert.equal(eligible('double', { mode: 'climb', holders: 3, baseEggs: 2 }), false);
  assert.equal(eligible('captain', { mode: 'hotseat', holders: 4, baseEggs: 1 }), false);
});

test('tight squeeze keeps numbers in the band; open egg and captain are valid', () => {
  for (let seed = 1; seed < 400; seed++) {
    let g = start('climb', 5, seed);
    g = playRound(g, 0);
    g = reduce(g, { t: 'next' });
    const rd = g.round;
    if (rd.band) assert.ok(rd.eggs.every((e) => e.n >= rd.band![0] && e.n <= rd.band![1] && rd.band![1] - rd.band![0] === 34));
    if (rd.openEggId) assert.ok(rd.eggs.some((e) => e.id === rd.openEggId));
    if (rd.captainId) assert.ok(g.players.some((p) => p.id === rd.captainId));
    if (rd.twists.includes('double')) assert.equal(rd.eggs.length, 10);
    const lbl = scaleLabels(rd);
    if (rd.twists.includes('flip')) assert.equal(lbl.low, rd.theme.high);
  }
});

test('timer ticks are clamped and only in the lineup', () => {
  for (let seed = 1; seed < 300; seed++) {
    let g = start('climb', 4, seed);
    g = playRound(g, 0);
    g = reduce(g, { t: 'next' });
    if (!g.round.twists.includes('timer')) continue;
    assert.equal(g.round.timerLeft, 60000);
    assert.equal(reduce(g, { t: 'tick', left: 5 }), g);
    g = reduce(g, { t: 'deal' });
    while (g.phase === 'deal') g = reduce(g, { t: 'peeked' });
    g = reduce(g, { t: 'lineup' });
    assert.equal(reduce(g, { t: 'tick', left: -50 }).round.timerLeft, 0);
    assert.equal(reduce(g, { t: 'tick', left: 1e9 }).round.timerLeft, 60000);
    assert.equal(reduce(g, { t: 'tick', left: NaN }), g);
    return;
  }
  assert.fail('no timer round found');
});

test('thousands of random games never break invariants', () => {
  const r = makeRng(99);
  const modes: ModeId[] = ['climb', 'hotseat', 'teams'];
  for (let k = 0; k < 300; k++) {
    const mode = modes[k % 3];
    const n = (mode === 'teams' ? 4 : mode === 'hotseat' ? 3 : 2) + Math.floor(next(r) * 7);
    let g = start(mode, n, k + 1, { judgeRounds: (k % 2 ? 2 : 1) as 1 | 2, roundsPerTeam: k % 2 ? 5 : 3 });
    let steps = 0;
    while (g.phase !== 'end' && steps++ < 20000) {
      const acts: Action[] = [{ t: 'skip' }, { t: 'deal' }, { t: 'peeked' }, { t: 'lineup' }, { t: 'lock' }, { t: 'revealed' }, { t: 'next' }];
      const ids = g.round.order;
      acts.push({ t: 'move', egg: ids[Math.floor(next(r) * ids.length)], to: Math.floor(next(r) * ids.length) });
      if (next(r) < 0.002) acts.push({ t: 'quit' });
      g = reduce(g, acts[Math.floor(next(r) * acts.length)]);
      const rd = g.round;
      assert.equal(new Set(rd.order).size, rd.eggs.length);
      assert.equal(new Set(rd.eggs.map((e) => e.n)).size, rd.eggs.length);
      assert.ok(rd.eggs.length <= 24 && rd.eggs.length >= 2);
      assert.ok(g.hearts >= 0 && g.hearts <= 5);
      if (rd.judgeId) assert.ok(!rd.eggs.some((e) => e.playerId === rd.judgeId));
    }
    assert.equal(g.phase, 'end', `${mode} ${n} did not end`);
  }
});

test('cleanText strips controls and caps length', () => {
  assert.equal(cleanText('  Ma\u0000ya\n ', 14), 'Maya');
  assert.equal(cleanText('a'.repeat(30), 14).length, 14);
  assert.equal(cleanText(42, 14), '');
  assert.equal(cleanText('👨‍👩‍👧 fam', 14), '👨‍👩‍👧 fam');
  assert.equal(cleanText('‮evil', 14), 'evil');
});

test('head to head: both teams always get the same number of eggs', () => {
  for (const n of [4, 5, 6, 7, 8, 9, 10]) {
    let g = start('teams', n, n, { roundsPerTeam: 5 });
    const counts = [new Set<number>(), new Set<number>()];
    for (let i = 0; i < 10; i++) {
      const rd = g.round;
      const base = rd.twists.includes('double') ? rd.eggs.length / 2 : rd.eggs.length;
      counts[rd.team!].add(base);
      // spread evenly: no player holds two more eggs than a teammate
      const per = g.teams[rd.team!].map((id) => rd.eggs.filter((e) => e.playerId === id).length);
      assert.ok(Math.max(...per) - Math.min(...per) <= 1, `uneven ${per}`);
      g = playRound(g, 0);
      if (g.phase === 'result') g = reduce(g, { t: 'next' });
      if (g.phase === 'end') break;
    }
    assert.deepEqual([...counts[0]], [...counts[1]], `players ${n}`);
  }
});

test('climb: a round never takes more hearts than the flock has', () => {
  let g = start('climb', 6, 21);
  g = playRound(g, 2); // 3 → 1 (+0)
  assert.equal(g.hearts, 1);
  g = reduce(g, { t: 'next' });
  g = playRound(g, 4);
  assert.equal(g.hearts, 0);
  assert.equal(g.round.delta!.hearts, -1);
});

test('head to head: the odd extra egg rotates through the smaller team', () => {
  let g = start('teams', 9, 2, { roundsPerTeam: 5 });
  const doubled = new Set<string>();
  for (;;) {
    const rd = g.round;
    if (rd.team === 1 && !rd.twists.includes('double')) {
      for (const id of g.teams[1]) if (rd.eggs.filter((e) => e.playerId === id).length === 2) doubled.add(id);
    }
    g = playRound(g, 0);
    if (rd.index + 1 >= 10) break;
    g = reduce(g, { t: 'next' });
  }
  assert.ok(doubled.size >= 3, `only ${[...doubled]} got the extra egg`);
});
