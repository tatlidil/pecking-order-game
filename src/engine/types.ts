// Contracts shared by the engine and the UI. Everything here is plain JSON so the game can be saved as-is.

export type ModeId = 'climb' | 'hotseat' | 'teams';

export type TwistId =
  | 'double'
  | 'charades'
  | 'oneword'
  | 'tight'
  | 'silent'
  | 'timer'
  | 'open'
  | 'flip'
  | 'noises'
  | 'famous'
  | 'captain';

export type Phase = 'theme' | 'deal' | 'talk' | 'lineup' | 'reveal' | 'result' | 'end';

export interface Player {
  id: string;
  name: string;
  /** Index into the chicken color palette. */
  color: number;
  /** Index into the hat list. */
  hat: number;
}

export interface ThemeCard {
  id: string;
  title: string;
  low: string;
  high: string;
}

export interface Egg {
  id: string;
  playerId: string;
  n: number;
  /** Optional answer the table jotted down. */
  note: string;
}

export interface Outcome {
  /** Egg ids that sit in the longest in-order run. */
  inPlace: string[];
  outOfPlace: string[];
  perfect: boolean;
}

export interface Round {
  index: number;
  theme: ThemeCard;
  twists: TwistId[];
  /** Tight Squeeze: every number lies in [lo, hi]. */
  band: [number, number] | null;
  openEggId: string | null;
  /** Captain Peck: the only player who may line up. */
  captainId: string | null;
  /** Hot Seat: the judge, who gets no egg. */
  judgeId: string | null;
  /** Head to Head: which team plays this round. */
  team: 0 | 1 | null;
  eggs: Egg[];
  /** Players to pass the phone to, in order. */
  dealOrder: string[];
  dealPos: number;
  starterId: string;
  /** Lineup, egg ids from lowest (index 0) to highest. */
  order: string[];
  /** Ticking Egg: milliseconds left, null when the twist is off or the clock has not started. */
  timerLeft: number | null;
  outcome: Outcome | null;
  /** Score changes this round, for the result screen. */
  delta: RoundDelta | null;
}

export interface RoundDelta {
  hearts?: number;
  heartBonus?: boolean;
  points?: Record<string, number>;
  team?: number;
}

export interface RoundLog {
  theme: string;
  inPlace: number;
  eggs: number;
  perfect: boolean;
  twists: TwistId[];
}

export interface GameState {
  v: 1;
  id: string;
  mode: ModeId;
  flockId: string;
  rng: number;
  players: Player[];
  /** Theme ids this game may not draw (flock history + already drawn). */
  seen: string[];
  /** Cards this game may draw from. Custom cards are copied in at start. */
  deck: ThemeCard[];
  /** Theme ids drawn in this game, oldest first. */
  drawn: string[];
  usedTwists: TwistId[];
  phase: Phase;
  round: Round;
  history: RoundLog[];
  // Climb
  rung: number;
  hearts: number;
  /** Rungs survived. */
  cleared: number;
  // Hot Seat
  scores: Record<string, number>;
  judges: string[];
  // Head to Head
  teams: [string[], string[]];
  teamScores: [number, number];
  roundsPerTeam: number;
  /** Set when the game ended because the players quit early. */
  quit: boolean;
}

export const MAX_HEARTS = 5;
export const START_HEARTS = 3;
export const TIMER_MS = 60_000;
export const TIGHT_WIDTH = 35;
export const MIN_PLAYERS: Record<ModeId, number> = { climb: 2, hotseat: 3, teams: 4 };
export const MAX_PLAYERS = 10;
export const NAME_MAX = 14;
export const NOTE_MAX = 40;
