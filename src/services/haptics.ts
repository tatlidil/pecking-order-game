import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { prefs } from './prefs.ts';

const native = Capacitor.isNativePlatform();

function vib(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}

let last = 0;

export const haptic = {
  tick() {
    if (!prefs.haptics) return;
    const now = performance.now();
    if (now - last < 40) return;
    last = now;
    native ? void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}) : vib(5);
  },
  thud() {
    if (!prefs.haptics) return;
    native ? void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {}) : vib(14);
  },
  heavy() {
    if (!prefs.haptics) return;
    native ? void Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {}) : vib(30);
  },
  success() {
    if (!prefs.haptics) return;
    native ? void Haptics.notification({ type: NotificationType.Success }).catch(() => {}) : vib([20, 40, 30]);
  },
  warning() {
    if (!prefs.haptics) return;
    native ? void Haptics.notification({ type: NotificationType.Warning }).catch(() => {}) : vib([30, 60, 30]);
  },
};
