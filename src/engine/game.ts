// The game as a pure reducer: (state, action) → new state. No DOM, no clock, no Math.random; the RNG state lives
// inside the game so a saved game resumes exactly.
import { type Rng, distinct, int, pick, shuffle } from './rng.ts';
import { scoreLineup } from './score.ts';
import { cleanText } from './text.ts';
import { chooseTwists, twistCount } from './twists.ts';
import {
  type Egg,
  type GameState,
  type ModeId,
  type Player,
  type Round,
  type RoundDelta,
  type ThemeCard,
  MAX_HEARTS,
  NOTE_MAX,
  START_HEARTS,
  TIGHT_WIDTH,
  TIMER_MS,
} from './types.ts';

export interface StartOptions {
  mode: ModeId;
  flockId: string;
  players: Player[];
  deck: ThemeCard[];
  /** Theme ids this flock has already played. */
  seen: string[];
  seed: number;
  id: string;
  judgeRounds?: 1 | 2;
  teams?: [string[], string[]];
  roundsPerTeam?: number;
}

export type Action =
  | { t: 'skip' }
  | { t: 'deal' }
  | { t: 'peeked' }
  | { t: 'note'; egg: string; text: string }
  | { t: 'lineup' }
  | { t: 'move'; egg: string; to: number }
  | { t: 'tick'; left: number }
  | { t: 'lock' }
  | { t: 'revealed' }
  | { t: 'next' }
  | { t: 'quit' };

/** Eggs per holder before twists: tiny groups get more so the lineup stays a puzzle. */
export function baseEggs(holders: number): number {
  if (holders <= 2) return 3;
  if (holders === 3) return 2;
  return 1;
}

export function holdersOf(g: Pick<GameState, 'mode' | 'players' | 'teams'>, judgeId: string | null, team: 0 | 1 | null): string[] {
  if (g.mode === 'teams' && team !== null) return g.players.filter((p) => g.teams[team].includes(p.id)).map((p) => p.id);
  return g.players.filter((p) => p.id !== judgeId).map((p) => p.id);
}

/**
 * Eggs per round. Climb and Hot Seat: every holder gets baseEggs(holders). Head to Head: both teams always play with the
 * same number of eggs (the larger of the two teams' natural counts), spread as evenly as possible over the team, so an
 * odd split (4 v 3) is still fair.
 */
export function eggTotal(g: Pick<GameState, 'mode' | 'teams'>, holders: number): number {
  if (g.mode !== 'teams') return holders * baseEggs(holders);
  const [a, b] = g.teams.map((t) => t.length * baseEggs(t.length));
  return Math.max(a, b);
}

function withRng<T>(g: GameState, f: (r: Rng) => T): T {
  const r: Rng = { state: g.rng };
  const out = f(r);
  g.rng = r.state;
  return out;
}

/** Draw a theme that this flock has not seen; when the deck runs dry the flock history starts over. */
function drawTheme(g: GameState, r: Rng): ThemeCard {
  let pool = g.deck.filter((c) => !g.seen.includes(c.id));
  if (!pool.length) {
    g.seen = g.seen.filter((id) => g.drawn.includes(id));
    pool = g.deck.filter((c) => !g.seen.includes(c.id));
  }
  if (!pool.length) {
    // Deck smaller than the number of rounds played: only avoid the card just shown.
    const last = g.drawn[g.drawn.length - 1];
    g.seen = last ? [last] : [];
    pool = g.deck.filter((c) => c.id !== last);
    if (!pool.length) pool = g.deck.slice();
  }
  const card = pick(r, pool);
  g.seen.push(card.id);
  g.drawn.push(card.id);
  return { ...card };
}

function buildRound(g: GameState, index: number): Round {
  return withRng(g, (r) => {
    const judgeId = g.mode === 'hotseat' ? g.judges[index] ?? null : null;
    const team: 0 | 1 | null = g.mode === 'teams' ? ((index % 2) as 0 | 1) : null;
    const holders = holdersOf(g, judgeId, team);
    const natural = eggTotal(g, holders.length);
    // Double Yolk only fits when everyone holds exactly one egg.
    const ctx = { mode: g.mode, holders: holders.length, baseEggs: natural === holders.length ? 1 : 2 };
    const twists = chooseTwists(r, twistCount(r, g.mode, index, g.rung), ctx, g.usedTwists);
    const total = natural * (twists.includes('double') ? 2 : 1);

    let band: [number, number] | null = null;
    let nums: number[];
    if (twists.includes('tight')) {
      const lo = int(r, 1, 100 - TIGHT_WIDTH + 1);
      band = [lo, lo + TIGHT_WIDTH - 1];
      nums = distinct(r, total, band[0], band[1]);
    } else {
      nums = distinct(r, total, 1, 100);
    }

    // Seating order, starting one seat further each round so the same chicken is not always first (and, in Head to
    // Head, so a team's extra eggs rotate through the team: teams play every other round).
    const turn = g.mode === 'teams' ? Math.floor(index / 2) : index;
    const off = holders.length ? turn % holders.length : 0;
    const dealOrder = holders.slice(off).concat(holders.slice(0, off));
    const eggs: Egg[] = [];
    let k = 0;
    dealOrder.forEach((pid, i) => {
      const mine = Math.floor(total / dealOrder.length) + (i < total % dealOrder.length ? 1 : 0);
      for (let j = 0; j < mine; j++) eggs.push({ id: `e${index}-${k}`, playerId: pid, n: nums[k++], note: '' });
    });
    const theme = drawTheme(g, r);
    return {
      index,
      theme,
      twists,
      band,
      openEggId: twists.includes('open') ? pick(r, eggs).id : null,
      captainId: twists.includes('captain') ? pick(r, holders) : null,
      judgeId,
      team,
      eggs,
      dealOrder,
      dealPos: 0,
      starterId: pick(r, holders),
      order: shuffle(r, eggs.map((e) => e.id)),
      timerLeft: twists.includes('timer') ? TIMER_MS : null,
      outcome: null,
      delta: null,
    };
  });
}

export function newGame(o: StartOptions): GameState {
  if (!o.deck.length) throw new Error('newGame: empty deck');
  const g: GameState = {
    v: 1,
    id: o.id,
    mode: o.mode,
    flockId: o.flockId,
    rng: o.seed >>> 0,
    players: o.players.map((p) => ({ ...p })),
    seen: o.seen.filter((id) => o.deck.some((c) => c.id === id)),
    deck: o.deck.map((c) => ({ ...c })),
    drawn: [],
    usedTwists: [],
    phase: 'theme',
    round: null as unknown as Round,
    history: [],
    rung: 1,
    hearts: START_HEARTS,
    cleared: 0,
    scores: Object.fromEntries(o.players.map((p) => [p.id, 0])),
    judges: [],
    teams: [[], []],
    teamScores: [0, 0],
    roundsPerTeam: o.roundsPerTeam ?? 3,
    quit: false,
  };
  if (o.mode === 'hotseat') {
    const ids = o.players.map((p) => p.id);
    g.judges = o.judgeRounds === 2 ? ids.concat(ids) : ids;
  }
  if (o.mode === 'teams') {
    g.teams = o.teams ? [o.teams[0].slice(), o.teams[1].slice()] : splitTeams(o.players.map((p) => p.id));
  }
  g.round = buildRound(g, 0);
  return g;
}

export function splitTeams(ids: string[]): [string[], string[]] {
  const a: string[] = [];
  const b: string[] = [];
  ids.forEach((id, i) => (i % 2 === 0 ? a : b).push(id));
  return [a, b];
}

/** Total rounds a game will last, or null for Climb (until the hearts run out). */
export function totalRounds(g: GameState): number | null {
  if (g.mode === 'hotseat') return g.judges.length;
  if (g.mode === 'teams') return g.roundsPerTeam * 2;
  return null;
}

function applyScore(g: GameState) {
  const rd = g.round;
  const out = scoreLineup(rd.order, rd.eggs);
  rd.outcome = out;
  const delta: RoundDelta = {};
  if (g.mode === 'climb') {
    // A round can cost at most the hearts the flock still has.
    const lost = Math.min(g.hearts, out.outOfPlace.length);
    g.hearts -= lost;
    delta.hearts = -lost;
    if (out.perfect && rd.eggs.length >= 3 && g.hearts < MAX_HEARTS) {
      g.hearts += 1;
      delta.hearts += 1;
      delta.heartBonus = true;
    }
    if (g.hearts > 0) g.cleared += 1;
  } else if (g.mode === 'hotseat') {
    const pts: Record<string, number> = {};
    const add = (id: string, n: number) => {
      pts[id] = (pts[id] ?? 0) + n;
      g.scores[id] = (g.scores[id] ?? 0) + n;
    };
    for (const id of out.inPlace) add(rd.eggs.find((e) => e.id === id)!.playerId, 1);
    if (rd.judgeId) add(rd.judgeId, out.inPlace.length + (out.perfect ? 2 : 0));
    delta.points = pts;
  } else {
    const gain = out.inPlace.length + (out.perfect ? 2 : 0);
    g.teamScores[rd.team ?? 0] += gain;
    delta.team = gain;
  }
  rd.delta = delta;
  g.history.push({
    theme: rd.theme.title,
    inPlace: out.inPlace.length,
    eggs: rd.eggs.length,
    perfect: out.perfect,
    twists: rd.twists.slice(),
  });
}

function isOver(g: GameState): boolean {
  if (g.mode === 'climb') return g.hearts <= 0;
  return g.round.index + 1 >= (totalRounds(g) ?? Infinity);
}

/** Pure: returns a new state, or the same object when the action does not apply in this phase. */
export function reduce(prev: GameState, a: Action): GameState {
  const g = structuredClone(prev);
  const rd = g.round;
  switch (a.t) {
    case 'skip':
      if (g.phase !== 'theme') return prev;
      withRng(g, (r) => {
        rd.theme = drawTheme(g, r);
      });
      return g;
    case 'deal':
      if (g.phase !== 'theme') return prev;
      g.phase = 'deal';
      return g;
    case 'peeked':
      if (g.phase !== 'deal') return prev;
      rd.dealPos += 1;
      if (rd.dealPos >= rd.dealOrder.length) g.phase = 'talk';
      return g;
    case 'note': {
      if (g.phase !== 'talk' && g.phase !== 'lineup') return prev;
      const egg = rd.eggs.find((e) => e.id === a.egg);
      if (!egg) return prev;
      egg.note = cleanText(a.text, NOTE_MAX);
      return g;
    }
    case 'lineup':
      if (g.phase !== 'talk') return prev;
      g.phase = 'lineup';
      return g;
    case 'move': {
      if (g.phase !== 'lineup') return prev;
      const from = rd.order.indexOf(a.egg);
      if (from < 0 || !Number.isInteger(a.to)) return prev;
      const to = Math.max(0, Math.min(rd.order.length - 1, a.to));
      if (to === from) return prev;
      rd.order.splice(from, 1);
      rd.order.splice(to, 0, a.egg);
      return g;
    }
    case 'tick':
      if (g.phase !== 'lineup' || rd.timerLeft === null || !Number.isFinite(a.left)) return prev;
      rd.timerLeft = Math.max(0, Math.min(TIMER_MS, Math.round(a.left)));
      return g;
    case 'lock':
      if (g.phase !== 'lineup') return prev;
      applyScore(g);
      g.phase = 'reveal';
      return g;
    case 'revealed':
      if (g.phase !== 'reveal') return prev;
      g.phase = 'result';
      return g;
    case 'next':
      if (g.phase !== 'result') return prev;
      if (isOver(g)) {
        g.phase = 'end';
        return g;
      }
      if (g.mode === 'climb') g.rung += 1;
      g.round = buildRound(g, rd.index + 1);
      g.phase = 'theme';
      return g;
    case 'quit':
      if (g.phase === 'end') return prev;
      g.quit = true;
      g.phase = 'end';
      return g;
  }
}

/** Hot Seat standings, best first. Ties share a place. */
export function standings(g: GameState): { id: string; score: number; place: number }[] {
  const rows = g.players.map((p) => ({ id: p.id, score: g.scores[p.id] ?? 0, place: 0 }));
  rows.sort((x, y) => y.score - x.score);
  rows.forEach((row, i) => (row.place = i > 0 && rows[i - 1].score === row.score ? rows[i - 1].place : i + 1));
  return rows;
}

/** The egg's displayed scale position after Topsy-Turvy: labels swap, numbers never do. */
export function scaleLabels(rd: Round): { low: string; high: string } {
  return rd.twists.includes('flip') ? { low: rd.theme.high, high: rd.theme.low } : { low: rd.theme.low, high: rd.theme.high };
}
