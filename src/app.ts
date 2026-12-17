// App state: meta (flocks), the running game, navigation. Every change is saved immediately so a killed or
// backgrounded app comes back exactly where it was.
import { type Action, reduce } from './engine/game.ts';
import { type Flock, type Meta, markPlayed, recordEnd, recordRound } from './engine/meta.ts';
import type { GameState } from './engine/types.ts';
import { validateGame } from './engine/validate.ts';
import { Store } from './services/storage.ts';
import { setMusic } from './services/audio.ts';
import { $, clear } from './ui/dom.ts';
import { closeModal } from './ui/modal.ts';

export const META_KEY = 'po.meta';
export const GAME_KEY = 'po.game';

export const state: { meta: Meta; game: GameState | null } = {
  meta: { v: 1, flocks: [], lastFlock: null, seq: 0 },
  game: null,
};

export function saveMeta() {
  Store.set(META_KEY, state.meta);
}

export function saveGame() {
  if (state.game && state.game.phase !== 'end') Store.set(GAME_KEY, state.game);
  else Store.remove(GAME_KEY);
}

export function currentFlock(): Flock | null {
  const m = state.meta;
  return m.flocks.find((f) => f.id === m.lastFlock) ?? m.flocks[0] ?? null;
}

export function flockOf(g: GameState): Flock | null {
  return state.meta.flocks.find((f) => f.id === g.flockId) ?? null;
}

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Start a game: remember the first card as played and save. */
export function beginGame(g: GameState) {
  state.game = g;
  const f = flockOf(g);
  if (f) markPlayed(f, g.round.theme.id);
  saveMeta();
  saveGame();
}

/**
 * Apply an action to the running game, with the bookkeeping that belongs to it (flock stats at lock, theme history
 * on every new card, records at the end). Returns false when the action did not apply.
 */
export function dispatch(a: Action): boolean {
  const g = state.game;
  if (!g) return false;
  const next = reduce(g, a);
  if (next === g) return false;
  state.game = next;
  const f = flockOf(next);
  if (f) {
    if (a.t === 'lock') recordRound(f, next);
    if (next.round.theme.id !== g.round.theme.id || next.round.index !== g.round.index) markPlayed(f, next.round.theme.id);
    if (next.phase === 'end') recordEnd(f, next);
    saveMeta();
  }
  saveGame();
  return true;
}

/** Restore a saved game; invalid or finished data is dropped. */
export function loadGame(raw: unknown) {
  const g = validateGame(raw);
  state.game = g && g.phase !== 'end' && flockOf(g) ? g : null;
  if (!state.game) Store.remove(GAME_KEY);
}

// ── Navigation ──
export type Screen = 'home' | 'setup' | 'play' | 'flocks' | 'flock' | 'howto' | 'settings';
type Renderer = (arg?: string) => HTMLElement;
const screens = new Map<Screen, Renderer>();
let current: Screen = 'home';
let currentArg: string | undefined;

export function register(name: Screen, r: Renderer) {
  screens.set(name, r);
}

export function go(name: Screen, arg?: string) {
  closeModal();
  // A finished game lives only as long as its end screen.
  if (state.game?.phase === 'end' && name !== 'play' && !(name === 'howto' && arg === 'play')) state.game = null;
  current = name;
  currentArg = arg;
  const root = $('#screens');
  clear(root);
  const el = screens.get(name)!(arg);
  el.classList.add('screen', `screen-${name}`);
  root.append(el);
  root.scrollTop = 0;
  setMusic(name !== 'play');
  const focusable = el.querySelector<HTMLElement>('h1, h2');
  if (focusable) {
    focusable.setAttribute('tabindex', '-1');
    focusable.focus({ preventScroll: true });
  }
}

export function refresh() {
  go(current, currentArg);
}

export function currentScreen(): Screen {
  return current;
}
