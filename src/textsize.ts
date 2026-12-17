// Text size: follows iOS Dynamic Type (the -apple-system-body font) clamped to a range the layouts survive,
// times the in-app size setting.
import { prefs } from './services/prefs.ts';

const SCALE = [0.9, 1, 1.15];

export function applyTextSize() {
  const probe = document.createElement('span');
  probe.className = 'type-probe';
  probe.textContent = 'x';
  document.body.append(probe);
  const sys = parseFloat(getComputedStyle(probe).fontSize) || 17;
  probe.remove();
  const base = Math.max(15, Math.min(22, sys)) * SCALE[prefs.textSize];
  document.documentElement.style.fontSize = `${base.toFixed(2)}px`;
}
