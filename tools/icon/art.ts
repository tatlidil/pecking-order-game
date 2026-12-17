// Dev-only page (icon.html) that draws the app icon (?v=icon) or the launch splash (?v=splash) for tools/icon/shoot.ts.
import '../../src/style.css';
import { chicken } from '../../src/ui/chicken.ts';
import { h, s } from '../../src/ui/dom.ts';

const v = new URLSearchParams(location.search).get('v') ?? 'icon';
const root = document.getElementById('art')!;
document.body.style.margin = '0';
document.body.style.background = '#2A1433';

if (v === 'icon') {
  const S = 1024;
  root.style.width = root.style.height = `${S}px`;
  root.style.position = 'relative';
  root.style.overflow = 'hidden';
  root.style.background = 'radial-gradient(90% 80% at 50% 25%, #5a2a6c 0%, #2A1433 70%)';
  const svg = s('svg', { viewBox: '0 0 1024 1024', width: S, height: S });
  // three steps: blue (1), red (100) and the winner on top
  const step = (x: number, w: number, top: number, fill: string, label: string) =>
    s('g', null,
      s('rect', { x, y: top, width: w, height: S - top + 40, rx: 34, fill, stroke: '#1C0F24', 'stroke-width': '18' }),
      s('text', { x: x + w / 2, y: top + 120, 'text-anchor': 'middle', 'font-family': 'Lilita One', 'font-size': '110', fill: '#1C0F24' }, label));
  svg.append(
    step(70, 280, 760, '#4DA8FF', '1'),
    step(674, 280, 700, '#FF5A5F', '50'),
    step(330, 364, 600, '#FFC93C', '100'),
  );
  root.append(svg);
  const bird = chicken({ color: 0, hat: 0, mood: 'happy', size: 560 });
  bird.style.position = 'absolute';
  bird.style.left = `${(S - 560) / 2}px`;
  bird.style.top = '40px';
  root.append(bird);
} else {
  const S = 2732;
  root.style.width = root.style.height = `${S}px`;
  root.style.display = 'grid';
  root.style.placeItems = 'center';
  const box = h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '40px' } },
    chicken({ color: 0, hat: 0, mood: 'happy', size: 520 }),
    h('div', { style: { fontFamily: 'Lilita One', fontSize: '220px', lineHeight: '0.9', color: '#FFC93C', textAlign: 'center', textShadow: '0 16px 0 #1C0F24' } }, 'Pecking', h('br'), h('span', { style: { color: '#FFF6E8' } }, 'Order')),
  );
  root.append(box);
}
document.documentElement.dataset.ready = '1';
