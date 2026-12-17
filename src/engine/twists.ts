// Round twists: what they say on the card, where they are allowed, and which pairs may be combined.
import { type Rng, next, shuffle } from './rng.ts';
import type { ModeId, TwistId } from './types.ts';

export interface TwistDef {
  id: TwistId;
  name: string;
  rule: string;
  /** Short reminder shown while talking / lining up. */
  short: string;
}

export const TWISTS: Record<TwistId, TwistDef> = {
  double: { id: 'double', name: 'Double Yolk', rule: 'Everyone gets two eggs and gives two answers.', short: 'Two eggs each' },
  charades: { id: 'charades', name: 'Charades', rule: 'Act your answer out. No words, no sounds.', short: 'Act it out' },
  oneword: { id: 'oneword', name: 'One Word', rule: 'Every answer must be a single word.', short: 'One word only' },
  tight: { id: 'tight', name: 'Tight Squeeze', rule: 'All the numbers are squeezed into a narrow band.', short: 'Narrow band' },
  silent: { id: 'silent', name: 'Silent Roost', rule: 'Once you start lining up, nobody talks.', short: 'No talking in the lineup' },
  timer: { id: 'timer', name: 'Ticking Egg', rule: 'You get 60 seconds to line up the roost.', short: '60 s lineup' },
  open: { id: 'open', name: 'Open Egg', rule: 'One egg is cracked open for everyone to see.', short: 'One egg is public' },
  flip: { id: 'flip', name: 'Topsy-Turvy', rule: 'The scale is flipped: 1 means what 100 usually means.', short: 'Scale flipped' },
  noises: { id: 'noises', name: 'Sound Effects Only', rule: 'Answer only with sounds. No words.', short: 'Sounds only' },
  famous: { id: 'famous', name: 'Celebrity Chicken', rule: 'Your answer must be a famous person or character.', short: 'Famous answers' },
  captain: { id: 'captain', name: 'Captain Peck', rule: 'One chicken lines up the roost alone. Everyone else stays silent.', short: 'Captain lines up alone' },
};

export const TWIST_IDS = Object.keys(TWISTS) as TwistId[];

const CLASH: [TwistId, TwistId][] = [
  ['charades', 'noises'],
  ['charades', 'oneword'],
  ['charades', 'famous'],
  ['noises', 'oneword'],
  ['noises', 'famous'],
  ['silent', 'captain'],
  ['tight', 'open'],
];

export function clashes(a: TwistId, b: TwistId): boolean {
  if (a === b) return true;
  // Double Yolk already doubles the work: it only pairs with the light lineup twists.
  if (a === 'double' || b === 'double') {
    const other = a === 'double' ? b : a;
    return !(other === 'silent' || other === 'timer' || other === 'flip');
  }
  return CLASH.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

export interface TwistContext {
  mode: ModeId;
  /** Number of players holding eggs this round. */
  holders: number;
  /** Eggs each holder gets before any twist. */
  baseEggs: number;
}

export function eligible(id: TwistId, ctx: TwistContext): boolean {
  if (id === 'double') return ctx.baseEggs === 1 && ctx.holders <= 5;
  if (id === 'captain') return ctx.mode !== 'hotseat' && ctx.holders >= 2;
  if (id === 'open') return ctx.holders * ctx.baseEggs >= 3;
  return true;
}

/**
 * Choose `count` compatible twists, preferring ones not used yet in this game. Mutates `used` (the game's
 * memory of drawn twists); when every eligible twist has been used, the memory starts over.
 */
export function chooseTwists(r: Rng, count: number, ctx: TwistContext, used: TwistId[]): TwistId[] {
  const pool = TWIST_IDS.filter((t) => eligible(t, ctx));
  const out: TwistId[] = [];
  for (let k = 0; k < count; k++) {
    let fresh = pool.filter((t) => !used.includes(t) && out.every((o) => !clashes(o, t)));
    if (!fresh.length) {
      // Start the memory over, but never repeat within the same round.
      for (const t of pool) {
        const i = used.indexOf(t);
        if (i >= 0 && !out.includes(t)) used.splice(i, 1);
      }
      fresh = pool.filter((t) => !used.includes(t) && out.every((o) => !clashes(o, t)));
    }
    if (!fresh.length) break;
    const t = shuffle(r, fresh)[0];
    out.push(t);
    used.push(t);
  }
  return out;
}

/** How many twists a round gets. */
export function twistCount(r: Rng, mode: ModeId, roundIndex: number, rung: number): number {
  if (mode === 'climb') {
    if (rung <= 1) return 0;
    return rung >= 6 ? 2 : 1;
  }
  if (roundIndex === 0) return 0;
  return next(r) < 0.6 ? 1 : 0;
}
