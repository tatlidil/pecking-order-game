import './style.css';
import { GAME_KEY, META_KEY, go, loadGame, register, state } from './app.ts';
import { validateMeta, validateSettings } from './engine/validate.ts';
import { PACKS } from './content/themes.ts';
import { Store } from './services/storage.ts';
import { SETTINGS_KEY, loadPrefs, prefs } from './services/prefs.ts';
import { unlockAudio, sfx } from './services/audio.ts';
import { setPressHook } from './ui/dom.ts';
import { applyTextSize } from './textsize.ts';
import { homeScreen } from './ui/screens/home.ts';
import { setupScreen } from './ui/screens/setup.ts';
import { playScreen } from './ui/screens/play.ts';
import { flockScreen, flocksScreen } from './ui/screens/flocks.ts';
import { howtoScreen } from './ui/screens/howto.ts';
import { settingsScreen } from './ui/screens/settings.ts';

async function boot() {
  await Store.init([META_KEY, GAME_KEY, SETTINGS_KEY]);
  loadPrefs(validateSettings(Store.get<unknown>(SETTINGS_KEY, null), PACKS.map((p) => p.id)));
  state.meta = validateMeta(Store.get<unknown>(META_KEY, null));
  loadGame(Store.get<unknown>(GAME_KEY, null));

  applyTextSize();
  document.documentElement.classList.toggle('reduce-motion', prefs.reduceMotion);
  window.addEventListener('focus', applyTextSize);

  register('home', homeScreen);
  register('setup', setupScreen);
  register('play', playScreen);
  register('flocks', flocksScreen);
  register('flock', flockScreen);
  register('howto', howtoScreen);
  register('settings', settingsScreen);

  setPressHook(() => sfx.tap());
  const unlock = () => {
    unlockAudio();
    window.removeEventListener('pointerdown', unlock, true);
  };
  window.addEventListener('pointerdown', unlock, true);
  // No pinch zoom / double-tap zoom on the game surface.
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  go('home');
  document.documentElement.classList.add('ready');

  if (import.meta.env.DEV) (window as unknown as { __po: unknown }).__po = { state };
}

void boot();
