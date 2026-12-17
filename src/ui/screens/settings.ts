import { go, state } from '../../app.ts';
import { emptyMeta } from '../../engine/meta.ts';
import { defaultSettings } from '../../engine/validate.ts';
import { prefs, savePrefs } from '../../services/prefs.ts';
import { Store } from '../../services/storage.ts';
import { syncMusic } from '../../services/audio.ts';
import { btn, h } from '../dom.ts';
import { topbar } from '../common.ts';
import { confirm, toast } from '../modal.ts';
import { toggleRow } from './play.ts';
import { seg } from './setup.ts';
import { applyTextSize } from '../../textsize.ts';

export const VERSION = '1.0.0';

export function settingsScreen(): HTMLElement {
  const size = seg(['A', 'A', 'A'], prefs.textSize, (i) => {
    prefs.textSize = i as 0 | 1 | 2;
    savePrefs();
    applyTextSize();
    go('settings');
  });
  size.classList.add('text-size');
  size.querySelectorAll('.seg-btn').forEach((b, i) => b.setAttribute('aria-label', ['Smaller text', 'Default text', 'Larger text'][i]));
  return h(
    'main',
    null,
    topbar('Settings', () => go('home')),
    h(
      'div',
      { class: 'setup' },
      h(
        'section',
        { class: 'panel menu-list' },
        toggleRow('Sound effects', 'sound', syncMusic),
        toggleRow('Menu music', 'music', syncMusic),
        toggleRow('Haptics', 'haptics'),
        toggleRow('Reduce motion', 'reduceMotion', () => document.documentElement.classList.toggle('reduce-motion', prefs.reduceMotion)),
        h('div', { class: 'toggle-row static' }, h('span', null, 'Text size'), size),
      ),
      h(
        'section',
        { class: 'panel' },
        h('h2', null, 'Privacy'),
        h('p', null, 'Pecking Order has no accounts, no ads and no tracking, and it never connects to the internet. Your flocks, quotes and cards are stored only on this phone.'),
      ),
      h(
        'section',
        { class: 'panel menu-list' },
        btn(
          'Erase all data',
          async () => {
            if (!(await confirm('Erase everything?', 'All flocks, records, quotes, custom cards and the current game are deleted from this phone.', 'Erase', 'Cancel', true))) return;
            Store.remove('po.meta');
            Store.remove('po.game');
            Store.remove('po.settings');
            state.meta = emptyMeta();
            state.game = null;
            Object.assign(prefs, defaultSettings());
            applyTextSize();
            document.documentElement.classList.remove('reduce-motion');
            toast('Everything erased.');
            go('home');
          },
          'btn danger ghost',
        ),
      ),
      h('p', { class: 'about' }, `Pecking Order ${VERSION} · Made by CerenOnur · Lilita One font by Juan Montoreano (SIL Open Font License)`),
    ),
  );
}
