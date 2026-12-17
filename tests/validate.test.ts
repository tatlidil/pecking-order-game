import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, reduce } from '../src/engine/game.ts';
import { validateGame, validateMeta, validateSettings, defaultSettings } from '../src/engine/validate.ts';
import { emptyMeta, newFlock, addChicken, addCustomCard, addQuote, recordRound, recordEnd, markPlayed, superlatives } from '../src/engine/meta.ts';
import type { GameState } from '../src/engine/types.ts';

function game(): GameState {
  const players = Array.from({ length: 4 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: i, hat: i }));
  const deck = Array.from({ length: 20 }, (_, i) => ({ id: `t${i}`, title: `Theme ${i}`, low: 'Low', high: 'High' }));
  return newGame({ mode: 'climb', flockId: 'f1', players, deck, seen: [], seed: 5, id: 'g1' });
}

const roundTrip = (g: unknown) => JSON.parse(JSON.stringify(g));

test('a saved game survives a JSON round trip in every phase', () => {
  let g = game();
  const seq = ['deal', 'peeked', 'peeked', 'peeked', 'peeked', 'lineup', 'lock', 'revealed', 'next'] as const;
  assert.deepEqual(validateGame(roundTrip(g)), g);
  for (const t of seq) {
    g = reduce(g, { t } as never);
    assert.deepEqual(validateGame(roundTrip(g)), g, `phase ${g.phase}`);
  }
});

test('corrupt or hostile games are rejected, never thrown', () => {
  const g = roundTrip(game());
  const bad: unknown[] = [
    null, 'x', 42, [], {}, { ...g, v: 2 }, { ...g, mode: 'chaos' }, { ...g, phase: 'boom' },
    { ...g, players: [] }, { ...g, players: g.players.slice(0, 1) },
    { ...g, players: [{ ...g.players[0], name: '<img src=x onerror=alert(1)>'.repeat(3) }, ...g.players.slice(1)] },
    { ...g, players: [{ ...g.players[0], name: 'A‮B' }, ...g.players.slice(1)] },
    { ...g, players: [{ ...g.players[0], color: 99 }, ...g.players.slice(1)] },
    { ...g, players: [{ ...g.players[0], id: '../../etc' }, ...g.players.slice(1)] },
    { ...g, hearts: 9 }, { ...g, hearts: -1 }, { ...g, rung: 1.5 }, { ...g, rng: -4 }, { ...g, deck: [] },
    { ...g, round: { ...g.round, order: g.round.order.slice(1) } },
    { ...g, round: { ...g.round, order: [g.round.order[0], ...g.round.order.slice(0, -1)] } },
    { ...g, round: { ...g.round, eggs: g.round.eggs.map((e: { n: number }) => ({ ...e, n: 0 })) } },
    { ...g, round: { ...g.round, eggs: g.round.eggs.map((e: object) => ({ ...e, n: 7 })) } },
    { ...g, round: { ...g.round, eggs: g.round.eggs.map((e: object) => ({ ...e, playerId: 'ghost' })) } },
    { ...g, round: { ...g.round, theme: { ...g.round.theme, title: 'x'.repeat(500) } } },
    { ...g, round: { ...g.round, twists: ['double', '__proto__'] } },
    { ...g, round: { ...g.round, dealPos: 99 } },
    { ...g, phase: 'result' },
    { ...g, scores: { p0: 'lots' } },
    { ...g, history: [{ theme: 'x', inPlace: 1, eggs: 1, perfect: 'yes', twists: [] }] },
    JSON.parse('{"__proto__": {"polluted": true}, "v": 1}'),
  ];
  for (const b of bad) assert.equal(validateGame(b), null, JSON.stringify(b)?.slice(0, 80));
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

test('meta round trip and repair item by item', () => {
  const m = emptyMeta();
  const f = newFlock(m, 'Thursday Nerds', '2026-11-05')!;
  for (const n of ['Maya', 'Sam', 'Jo', 'Ali']) assert.ok(addChicken(m, f, n).ok);
  assert.equal(addChicken(m, f, 'maya').ok, false);
  assert.equal(addChicken(m, f, '   ').ok, false);
  assert.equal(addCustomCard(m, f, 'Our worst trips', 'Fine', 'Never again'), null);
  assert.ok(addCustomCard(m, f, '', 'a', 'b'));
  addQuote(m, f, { name: 'Maya', color: 0, hat: 0, theme: 'Superpowers', n: 97, text: 'rewinding ten seconds', date: '2026-11-05' });
  markPlayed(f, 'classic-001');
  assert.deepEqual(validateMeta(roundTrip(m)), m);

  const raw = roundTrip(m);
  raw.flocks[0].players.push({ id: 'pz', name: 'x'.repeat(99), color: 1, hat: 1 });
  raw.flocks[0].players.push({ id: 'py', name: 'Ok', color: 1, hat: 1 });
  raw.flocks[0].book.push({ id: 'qz', text: 5 });
  raw.flocks[0].custom.push({ id: 'cz', title: 'A', low: 'B', high: '<script>' + 'x'.repeat(40) });
  raw.flocks.push({ id: 'bad id!' });
  raw.flocks.push('nope');
  const fixed = validateMeta(raw);
  assert.equal(fixed.flocks.length, 1);
  assert.deepEqual(fixed.flocks[0].players.map((p) => p.name), ['Maya', 'Sam', 'Jo', 'Ali', 'Ok']);
  assert.equal(fixed.flocks[0].book.length, 1);
  assert.equal(fixed.flocks[0].custom.length, 1);
  for (const junk of [null, 1, 'x', [], { flocks: 'x' }]) assert.deepEqual(validateMeta(junk), emptyMeta());
});

test('flock stats from a played round', () => {
  const m = emptyMeta();
  const f = newFlock(m, 'F', '2026-11-05')!;
  let g = game();
  g = reduce(g, { t: 'deal' });
  while (g.phase === 'deal') g = reduce(g, { t: 'peeked' });
  g = reduce(g, { t: 'lineup' });
  g = reduce(g, { t: 'lock' });
  recordRound(f, g);
  assert.equal(f.rounds, 1);
  const total = Object.values(f.stats).reduce((s, x) => s + x.inPlace + x.outOfPlace, 0);
  assert.equal(total, g.round.eggs.length);
  g = reduce(reduce(g, { t: 'revealed' }), { t: 'quit' });
  recordEnd(f, g);
  assert.equal(f.games, 1);
  assert.equal(f.bestClimb, g.cleared);
  assert.deepEqual(superlatives(f), { readable: null, wild: null });
});

test('settings validation keeps only known values', () => {
  assert.deepEqual(validateSettings(null, ['classic']), defaultSettings());
  const s = validateSettings({ sound: false, textSize: 7, packs: ['classic', 'evil', 'custom', 'classic'], judgeRounds: 2 }, ['classic']);
  assert.equal(s.sound, false);
  assert.equal(s.textSize, 1);
  assert.deepEqual(s.packs, ['classic', 'custom']);
  assert.equal(s.judgeRounds, 2);
});

test('security review fixes: built-in member ids, seq reconcile, dealPos per phase, bounded stats', () => {
  // L1: ids that name Object.prototype members are rejected.
  const g = roundTrip(game());
  g.players[0].id = 'constructor';
  g.round.eggs.forEach((e: { playerId: string }) => e.playerId === 'p0' && (e.playerId = 'constructor'));
  g.round.dealOrder = g.round.dealOrder.map((id: string) => (id === 'p0' ? 'constructor' : id));
  assert.equal(validateGame(g), null);
  const m0 = { flocks: [{ id: 'f1', name: 'F', players: [{ id: 'toString', name: 'A', color: 0, hat: 0 }] }] };
  assert.equal(validateMeta(m0).flocks[0].players.length, 0);

  // L2: seq is raised above every stored id, so new ids never collide.
  const m = validateMeta({ flocks: [{ id: 'f1', name: 'F', players: [{ id: 'p2', name: 'A', color: 0, hat: 0 }] }] });
  const f2 = newFlock(m, 'G', '2026-11-05')!;
  assert.notEqual(f2.id, 'f1');
  const r = addChicken(m, f2, 'B');
  assert.ok(r.ok && r.player.id !== 'p2');

  // L3: theme with a finished deal, or talk with an unfinished deal, is rejected.
  const t = roundTrip(game());
  t.round.dealPos = t.round.dealOrder.length;
  assert.equal(validateGame(t), null);
  let h = reduce(game(), { t: 'deal' });
  h = reduce(h, { t: 'peeked' });
  const talk = roundTrip({ ...h, phase: 'talk' });
  assert.equal(validateGame(talk), null);

  // L4: stats only for chickens in the flock.
  const stats: Record<string, unknown> = {};
  for (let i = 0; i < 5000; i++) stats[`x${i}`] = { inPlace: 1, outOfPlace: 1, wins: 0 };
  stats.p1 = { inPlace: 2, outOfPlace: 1, wins: 0 };
  const big = validateMeta({ flocks: [{ id: 'f1', name: 'F', players: [{ id: 'p1', name: 'A', color: 0, hat: 0 }], stats }] });
  assert.deepEqual(Object.keys(big.flocks[0].stats), ['p1']);
});
