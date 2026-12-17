// Flocks: saved groups with their records, quote book, custom cards and theme history. Pure functions.
import { cleanText, sameName } from './text.ts';
import { type GameState, type Player, type ThemeCard, NAME_MAX } from './types.ts';
import { standings } from './game.ts';

export const COLORS = 10;
export const HATS = 12;
export const MAX_FLOCKS = 20;
export const MAX_CHICKENS = 12;
export const MAX_CUSTOM = 100;
export const MAX_QUOTES = 200;
export const FLOCK_NAME_MAX = 20;
export const CARD_TITLE_MAX = 48;
export const CARD_LABEL_MAX = 18;
export const QUOTE_MAX = 60;

export interface ChickenStats {
  inPlace: number;
  outOfPlace: number;
  wins: number;
}

export interface Quote {
  id: string;
  name: string;
  color: number;
  hat: number;
  theme: string;
  n: number;
  text: string;
  date: string;
}

export interface Flock {
  id: string;
  name: string;
  players: Player[];
  /** Theme ids already played, oldest first. */
  played: string[];
  custom: ThemeCard[];
  book: Quote[];
  bestClimb: number;
  perfect: number;
  rounds: number;
  games: number;
  stats: Record<string, ChickenStats>;
  created: string;
}

export interface Meta {
  v: 1;
  flocks: Flock[];
  lastFlock: string | null;
  seq: number;
}

export function emptyMeta(): Meta {
  return { v: 1, flocks: [], lastFlock: null, seq: 0 };
}

export function nextId(m: Meta, prefix: string): string {
  m.seq += 1;
  return `${prefix}${m.seq.toString(36)}`;
}

export function newFlock(m: Meta, name: string, today: string): Flock | null {
  if (m.flocks.length >= MAX_FLOCKS) return null;
  const clean = cleanText(name, FLOCK_NAME_MAX) || `Flock ${m.flocks.length + 1}`;
  const f: Flock = {
    id: nextId(m, 'f'),
    name: clean,
    players: [],
    played: [],
    custom: [],
    book: [],
    bestClimb: 0,
    perfect: 0,
    rounds: 0,
    games: 0,
    stats: {},
    created: today,
  };
  m.flocks.push(f);
  m.lastFlock = f.id;
  return f;
}

export type AddResult = { ok: true; player: Player } | { ok: false; reason: string };

export function addChicken(m: Meta, f: Flock, rawName: string): AddResult {
  const name = cleanText(rawName, NAME_MAX);
  if (!name) return { ok: false, reason: 'Type a name first.' };
  if (f.players.length >= MAX_CHICKENS) return { ok: false, reason: `A flock holds ${MAX_CHICKENS} chickens.` };
  if (f.players.some((p) => sameName(p.name, name))) return { ok: false, reason: `${name} is already in the flock.` };
  const usedColors = new Set(f.players.map((p) => p.color));
  let color = 0;
  while (usedColors.has(color) && color < COLORS - 1) color++;
  if (usedColors.has(color)) color = f.players.length % COLORS;
  const usedHats = new Set(f.players.map((p) => p.hat));
  let hat = (f.players.length * 5) % HATS;
  for (let k = 0; k < HATS && usedHats.has(hat); k++) hat = (hat + 1) % HATS;
  const player: Player = { id: nextId(m, 'p'), name, color, hat };
  f.players.push(player);
  return { ok: true, player };
}

export function renameChicken(f: Flock, id: string, rawName: string): string | null {
  const name = cleanText(rawName, NAME_MAX);
  if (!name) return 'Type a name first.';
  if (f.players.some((p) => p.id !== id && sameName(p.name, name))) return `${name} is already in the flock.`;
  const p = f.players.find((x) => x.id === id);
  if (p) p.name = name;
  return null;
}

export function addCustomCard(m: Meta, f: Flock, title: string, low: string, high: string): string | null {
  const t = cleanText(title, CARD_TITLE_MAX);
  const l = cleanText(low, CARD_LABEL_MAX);
  const h = cleanText(high, CARD_LABEL_MAX);
  if (!t || !l || !h) return 'Fill in the theme and both ends of the scale.';
  if (f.custom.length >= MAX_CUSTOM) return `A flock holds ${MAX_CUSTOM} custom cards.`;
  if (f.custom.some((c) => sameName(c.title, t))) return 'You already have that card.';
  f.custom.push({ id: nextId(m, 'c'), title: t, low: l, high: h });
  return null;
}

function statsOf(f: Flock, id: string): ChickenStats {
  if (!Object.hasOwn(f.stats, id)) f.stats[id] = { inPlace: 0, outOfPlace: 0, wins: 0 };
  return f.stats[id];
}

/** Bookkeeping after a lineup is locked (called once per round, even if the game is quit later). */
export function recordRound(f: Flock, g: GameState) {
  const rd = g.round;
  const out = rd.outcome;
  if (!out) return;
  f.rounds += 1;
  if (out.perfect) f.perfect += 1;
  for (const e of rd.eggs) {
    const s = statsOf(f, e.playerId);
    if (out.inPlace.includes(e.id)) s.inPlace += 1;
    else s.outOfPlace += 1;
  }
  if (g.mode === 'climb') f.bestClimb = Math.max(f.bestClimb, g.cleared);
}

/** Bookkeeping when a game reaches its end screen. */
export function recordEnd(f: Flock, g: GameState) {
  f.games += 1;
  if (g.mode === 'climb') f.bestClimb = Math.max(f.bestClimb, g.cleared);
  if (g.mode === 'hotseat' && !g.quit) {
    for (const row of standings(g)) {
      if (row.place === 1 && row.score > 0) statsOf(f, row.id).wins += 1;
    }
  }
}

/** Remember a drawn theme so this flock does not see it again soon. */
export function markPlayed(f: Flock, themeId: string) {
  if (!f.played.includes(themeId)) f.played.push(themeId);
  if (f.played.length > 2000) f.played.splice(0, f.played.length - 2000);
}

export function addQuote(m: Meta, f: Flock, q: Omit<Quote, 'id'>): Quote | null {
  const text = cleanText(q.text, QUOTE_MAX);
  if (!text) return null;
  const quote: Quote = { ...q, text, name: cleanText(q.name, NAME_MAX), theme: cleanText(q.theme, CARD_TITLE_MAX), id: nextId(m, 'q') };
  f.book.unshift(quote);
  if (f.book.length > MAX_QUOTES) f.book.length = MAX_QUOTES;
  return quote;
}

/** Most readable / wildest chickens (needs a few rounds of data). */
export function superlatives(f: Flock): { readable: Player | null; wild: Player | null } {
  const rows = f.players
    .map((p) => ({ p, s: Object.hasOwn(f.stats, p.id) ? f.stats[p.id] : undefined }))
    .filter((r) => r.s && r.s.inPlace + r.s.outOfPlace >= 5)
    .map((r) => ({ p: r.p, rate: r.s!.inPlace / (r.s!.inPlace + r.s!.outOfPlace) }));
  if (rows.length < 2) return { readable: null, wild: null };
  rows.sort((a, b) => b.rate - a.rate);
  const top = rows[0];
  const bottom = rows[rows.length - 1];
  return { readable: top.p, wild: bottom.rate <= top.rate - 0.15 ? bottom.p : null };
}
