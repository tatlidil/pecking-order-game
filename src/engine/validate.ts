// Validation of everything read back from storage. Saved data is never trusted: wrong types, out-of-range numbers,
// unknown ids or oversized text make the whole saved game invalid (it is dropped) and are repaired or dropped
// item by item in the meta data. Text is re-cleaned on load, so even hand-edited storage stays plain and short.
import { TWIST_IDS } from './twists.ts';
import { cleanText } from './text.ts';
import {
  type Egg,
  type GameState,
  type ModeId,
  type Phase,
  type Player,
  type Round,
  type ThemeCard,
  type TwistId,
  MAX_HEARTS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  NAME_MAX,
  NOTE_MAX,
  TIMER_MS,
} from './types.ts';
import {
  type Flock,
  type Meta,
  type Quote,
  CARD_LABEL_MAX,
  CARD_TITLE_MAX,
  COLORS,
  FLOCK_NAME_MAX,
  HATS,
  MAX_CHICKENS,
  MAX_CUSTOM,
  MAX_FLOCKS,
  MAX_QUOTES,
  QUOTE_MAX,
  emptyMeta,
} from './meta.ts';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const ID = /^[a-z0-9-]{1,24}$/i;
// Ids must never name a built-in object member (constructor, toString…), or lookups like stats[id] hit the prototype.
const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v) && !(v in Object.prototype);
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const MODES: ModeId[] = ['climb', 'hotseat', 'teams'];
const PHASES: Phase[] = ['theme', 'deal', 'talk', 'lineup', 'reveal', 'result', 'end'];

class Bad extends Error {}
function need(cond: unknown, what: string): asserts cond {
  if (!cond) throw new Bad(what);
}

/** Text must already be clean: anything that cleaning would change is rejected. */
function text(v: unknown, max: number, what: string, allowEmpty = false): string {
  need(typeof v === 'string', what);
  const c = cleanText(v, max);
  need(c === v && (allowEmpty || c.length > 0), what);
  return c;
}

function player(v: unknown): Player {
  need(isObj(v), 'player');
  need(isId(v.id), 'player.id');
  return { id: v.id, name: text(v.name, NAME_MAX, 'player.name'), color: int(v.color, 0, COLORS - 1), hat: int(v.hat, 0, HATS - 1) };
}

function int(v: unknown, lo: number, hi: number): number {
  need(isInt(v, lo, hi), 'int');
  return v;
}

function card(v: unknown): ThemeCard {
  need(isObj(v), 'card');
  need(isId(v.id), 'card.id');
  return {
    id: v.id,
    title: text(v.title, CARD_TITLE_MAX, 'card.title'),
    low: text(v.low, CARD_LABEL_MAX, 'card.low'),
    high: text(v.high, CARD_LABEL_MAX, 'card.high'),
  };
}

function ids(v: unknown, max: number): string[] {
  need(Array.isArray(v) && v.length <= max && v.every(isId), 'ids');
  return v.slice();
}

function twists(v: unknown): TwistId[] {
  need(Array.isArray(v) && v.length <= TWIST_IDS.length && v.every((t) => TWIST_IDS.includes(t as TwistId)), 'twists');
  return v.slice() as TwistId[];
}

function round(v: unknown, players: Player[]): Round {
  need(isObj(v), 'round');
  const pids = new Set(players.map((p) => p.id));
  need(Array.isArray(v.eggs) && v.eggs.length >= 2 && v.eggs.length <= 24, 'eggs');
  const nums = new Set<number>();
  const eggs: Egg[] = v.eggs.map((e: unknown) => {
    need(isObj(e) && isId(e.id) && isId(e.playerId) && pids.has(e.playerId), 'egg');
    const n = int(e.n, 1, 100);
    need(!nums.has(n), 'egg.n unique');
    nums.add(n);
    return { id: e.id, playerId: e.playerId, n, note: text(e.note, NOTE_MAX, 'egg.note', true) };
  });
  const eggIds = eggs.map((e) => e.id);
  need(new Set(eggIds).size === eggIds.length, 'egg ids unique');
  const order = ids(v.order, 24);
  need(order.length === eggIds.length && order.every((id) => eggIds.includes(id)) && new Set(order).size === order.length, 'order');
  const dealOrder = ids(v.dealOrder, MAX_PLAYERS);
  need(dealOrder.every((id) => pids.has(id)) && new Set(dealOrder).size === dealOrder.length, 'dealOrder');
  need(eggs.every((e) => dealOrder.includes(e.playerId)), 'egg owners dealt');
  let band: [number, number] | null = null;
  if (v.band !== null) {
    need(Array.isArray(v.band) && v.band.length === 2, 'band');
    band = [int(v.band[0], 1, 100), int(v.band[1], 1, 100)];
    need(band[0] < band[1] && eggs.every((e) => e.n >= band![0] && e.n <= band![1]), 'band range');
  }
  const nullableId = (x: unknown, ok: (s: string) => boolean, what: string) => {
    if (x === null) return null;
    need(isId(x) && ok(x), what);
    return x;
  };
  const outcome = v.outcome === null ? null : outcomeOf(v.outcome, eggIds);
  return {
    index: int(v.index, 0, 999),
    theme: card(v.theme),
    twists: twists(v.twists),
    band,
    openEggId: nullableId(v.openEggId, (s) => eggIds.includes(s), 'openEggId'),
    captainId: nullableId(v.captainId, (s) => pids.has(s), 'captainId'),
    judgeId: nullableId(v.judgeId, (s) => pids.has(s), 'judgeId'),
    team: v.team === null ? null : (int(v.team, 0, 1) as 0 | 1),
    eggs,
    dealOrder,
    dealPos: int(v.dealPos, 0, dealOrder.length),
    starterId: nullableId(v.starterId, (s) => pids.has(s), 'starterId') ?? dealOrder[0],
    order,
    timerLeft: v.timerLeft === null ? null : int(v.timerLeft, 0, TIMER_MS),
    outcome,
    delta: deltaOf(v.delta, pids),
  };
}

function outcomeOf(v: unknown, eggIds: string[]) {
  need(isObj(v), 'outcome');
  const inPlace = ids(v.inPlace, 24);
  const outOfPlace = ids(v.outOfPlace, 24);
  need(inPlace.length + outOfPlace.length === eggIds.length, 'outcome size');
  need([...inPlace, ...outOfPlace].every((id) => eggIds.includes(id)), 'outcome ids');
  need(typeof v.perfect === 'boolean' && v.perfect === (outOfPlace.length === 0), 'outcome.perfect');
  return { inPlace, outOfPlace, perfect: v.perfect };
}

function deltaOf(v: unknown, pids: Set<string>) {
  if (v === null) return null;
  need(isObj(v), 'delta');
  const d: Round['delta'] = {};
  if (v.hearts !== undefined) d.hearts = int(v.hearts, -24, 1);
  if (v.heartBonus !== undefined) {
    need(typeof v.heartBonus === 'boolean', 'heartBonus');
    d.heartBonus = v.heartBonus;
  }
  if (v.team !== undefined) d.team = int(v.team, 0, 30);
  if (v.points !== undefined) {
    need(isObj(v.points), 'points');
    d.points = {};
    for (const [k, n] of Object.entries(v.points)) {
      need(pids.has(k), 'points id');
      d.points[k] = int(n, 0, 40);
    }
  }
  return d;
}

export function validateGame(raw: unknown): GameState | null {
  try {
    need(isObj(raw) && raw.v === 1, 'game');
    need(MODES.includes(raw.mode as ModeId), 'mode');
    const mode = raw.mode as ModeId;
    need(PHASES.includes(raw.phase as Phase), 'phase');
    need(Array.isArray(raw.players), 'players');
    const players = raw.players.map(player);
    need(players.length >= MIN_PLAYERS[mode] && players.length <= MAX_PLAYERS, 'player count');
    need(new Set(players.map((p) => p.id)).size === players.length, 'player ids unique');
    const pids = new Set(players.map((p) => p.id));
    need(Array.isArray(raw.deck) && raw.deck.length >= 1 && raw.deck.length <= 2000, 'deck');
    const deck = raw.deck.map(card);
    const g: GameState = {
      v: 1,
      id: (need(isId(raw.id), 'id'), raw.id as string),
      mode,
      flockId: (need(isId(raw.flockId), 'flockId'), raw.flockId as string),
      rng: int(raw.rng, 0, 0xffffffff),
      players,
      seen: ids(raw.seen, 4000),
      deck,
      drawn: ids(raw.drawn, 4000),
      usedTwists: twists(raw.usedTwists),
      phase: raw.phase as Phase,
      round: round(raw.round, players),
      history: [],
      rung: int(raw.rung, 1, 9999),
      hearts: int(raw.hearts, 0, MAX_HEARTS),
      cleared: int(raw.cleared, 0, 9999),
      scores: {},
      judges: ids(raw.judges, MAX_PLAYERS * 2),
      teams: [[], []],
      teamScores: [0, 0],
      roundsPerTeam: int(raw.roundsPerTeam, 1, 10),
      quit: (need(typeof raw.quit === 'boolean', 'quit'), raw.quit as boolean),
    };
    need(g.judges.every((id) => pids.has(id)), 'judges');
    need(Array.isArray(raw.history) && raw.history.length <= 9999, 'history');
    g.history = raw.history.map((h: unknown) => {
      need(isObj(h), 'history item');
      return {
        theme: text(h.theme, CARD_TITLE_MAX, 'history.theme'),
        inPlace: int(h.inPlace, 0, 24),
        eggs: int(h.eggs, 0, 24),
        perfect: (need(typeof h.perfect === 'boolean', 'perfect'), h.perfect as boolean),
        twists: twists(h.twists),
      };
    });
    need(isObj(raw.scores), 'scores');
    for (const p of players) g.scores[p.id] = raw.scores[p.id] === undefined ? 0 : int(raw.scores[p.id], 0, 99999);
    need(Array.isArray(raw.teams) && raw.teams.length === 2, 'teams');
    g.teams = [ids(raw.teams[0], MAX_PLAYERS), ids(raw.teams[1], MAX_PLAYERS)];
    need(g.teams.flat().every((id) => pids.has(id)), 'team ids');
    need(Array.isArray(raw.teamScores) && raw.teamScores.length === 2, 'teamScores');
    g.teamScores = [int(raw.teamScores[0], 0, 99999), int(raw.teamScores[1], 0, 99999)];
    // Cross-checks between phase and round.
    const rd = g.round;
    need(rd.dealPos <= rd.dealOrder.length, 'dealPos');
    if (g.phase === 'theme') need(rd.dealPos === 0, 'theme dealPos');
    else if (g.phase === 'deal') need(rd.dealPos < rd.dealOrder.length, 'deal dealPos');
    else if (g.phase !== 'end') need(rd.dealPos === rd.dealOrder.length, 'dealt dealPos');
    const scored = g.phase === 'reveal' || g.phase === 'result';
    need(!scored || rd.outcome !== null, 'outcome present');
    if (mode === 'hotseat') need(g.judges.length >= 1 && rd.judgeId !== null, 'hotseat judge');
    if (mode === 'teams') need(rd.team !== null && g.teams[0].length >= 2 && g.teams[1].length >= 2, 'teams setup');
    return g;
  } catch {
    return null;
  }
}

/** Meta is repaired item by item: a broken flock, chicken, card or quote is dropped, the rest is kept. */
export function validateMeta(raw: unknown): Meta {
  const m = emptyMeta();
  if (!isObj(raw)) return m;
  if (isInt(raw.seq, 0, 1e9)) m.seq = raw.seq;
  if (!Array.isArray(raw.flocks)) return m;
  for (const fv of raw.flocks.slice(0, MAX_FLOCKS)) {
    const f = flock(fv);
    if (f && !m.flocks.some((x) => x.id === f.id)) m.flocks.push(f);
  }
  // New ids come from seq: never hand out one that already exists.
  const ids = m.flocks.flatMap((f) => [f.id, ...f.players.map((p) => p.id), ...f.custom.map((c) => c.id), ...f.book.map((q) => q.id)]);
  for (const id of ids) {
    const n = /^[a-z]([0-9a-z]+)$/.exec(id);
    if (n) m.seq = Math.max(m.seq, parseInt(n[1], 36) || 0);
  }
  if (isId(raw.lastFlock) && m.flocks.some((f) => f.id === raw.lastFlock)) m.lastFlock = raw.lastFlock;
  return m;
}

function keep<T>(arr: unknown, max: number, f: (v: unknown) => T): T[] {
  if (!Array.isArray(arr)) return [];
  const out: T[] = [];
  for (const v of arr.slice(0, max)) {
    try {
      out.push(f(v));
    } catch {
      /* drop the bad item */
    }
  }
  return out;
}

function flock(v: unknown): Flock | null {
  try {
    need(isObj(v) && isId(v.id), 'flock');
    const players = keep(v.players, MAX_CHICKENS, player).filter((p, i, a) => a.findIndex((x) => x.id === p.id) === i);
    const stats: Flock['stats'] = {};
    if (isObj(v.stats)) {
      for (const [k, s] of Object.entries(v.stats)) {
        // Only chickens still in the flock keep stats (bounds the size, drops leftovers).
        if (!isId(k) || !isObj(s) || !players.some((p) => p.id === k)) continue;
        if (isInt(s.inPlace, 0, 1e6) && isInt(s.outOfPlace, 0, 1e6) && isInt(s.wins, 0, 1e6)) {
          stats[k] = { inPlace: s.inPlace, outOfPlace: s.outOfPlace, wins: s.wins };
        }
      }
    }
    const count = (x: unknown) => (isInt(x, 0, 1e6) ? x : 0);
    return {
      id: v.id,
      name: cleanText(v.name, FLOCK_NAME_MAX) || 'Flock',
      players,
      played: keep(v.played, 2000, (x) => (need(isId(x), 'played'), x as string)),
      custom: keep(v.custom, MAX_CUSTOM, card),
      book: keep(v.book, MAX_QUOTES, quote),
      bestClimb: count(v.bestClimb),
      perfect: count(v.perfect),
      rounds: count(v.rounds),
      games: count(v.games),
      stats,
      created: isDate(v.created) ? v.created : '2026-01-01',
    };
  } catch {
    return null;
  }
}

function quote(v: unknown): Quote {
  need(isObj(v) && isId(v.id), 'quote');
  return {
    id: v.id,
    name: text(v.name, NAME_MAX, 'quote.name'),
    color: int(v.color, 0, COLORS - 1),
    hat: int(v.hat, 0, HATS - 1),
    theme: text(v.theme, CARD_TITLE_MAX, 'quote.theme'),
    n: int(v.n, 1, 100),
    text: text(v.text, QUOTE_MAX, 'quote.text'),
    date: (need(isDate(v.date), 'quote.date'), v.date as string),
  };
}

export interface Settings {
  sound: boolean;
  music: boolean;
  haptics: boolean;
  reduceMotion: boolean;
  textSize: 0 | 1 | 2;
  judgeRounds: 1 | 2;
  roundsPerTeam: 3 | 5;
  packs: string[];
}

export function defaultSettings(): Settings {
  return {
    sound: true,
    music: true,
    haptics: true,
    reduceMotion: false,
    textSize: 1,
    judgeRounds: 1,
    roundsPerTeam: 3,
    packs: ['classic', 'food', 'screen', 'hot', 'spicy', 'deep', 'absurd', 'nerd'],
  };
}

export function validateSettings(raw: unknown, knownPacks: string[]): Settings {
  const s = defaultSettings();
  if (!isObj(raw)) return s;
  for (const k of ['sound', 'music', 'haptics', 'reduceMotion'] as const) if (typeof raw[k] === 'boolean') s[k] = raw[k] as boolean;
  if (raw.textSize === 0 || raw.textSize === 1 || raw.textSize === 2) s.textSize = raw.textSize;
  if (raw.judgeRounds === 1 || raw.judgeRounds === 2) s.judgeRounds = raw.judgeRounds;
  if (raw.roundsPerTeam === 3 || raw.roundsPerTeam === 5) s.roundsPerTeam = raw.roundsPerTeam;
  if (Array.isArray(raw.packs)) {
    const packs = [...new Set(raw.packs.filter((p): p is string => typeof p === 'string' && (knownPacks.includes(p) || p === 'custom')))];
    s.packs = packs;
  }
  return s;
}
