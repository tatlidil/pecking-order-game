// Live settings object. Loaded once at boot (validated), saved on every change.
import { type Settings, defaultSettings } from '../engine/validate.ts';
import { Store } from './storage.ts';

export const SETTINGS_KEY = 'po.settings';

export const prefs: Settings = defaultSettings();

export function loadPrefs(s: Settings) {
  Object.assign(prefs, s);
}

export function savePrefs() {
  Store.set(SETTINGS_KEY, prefs);
}
