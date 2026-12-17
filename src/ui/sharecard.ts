// End-of-game share card (1080×1350 PNG) and share text. Drawn on a canvas; chickens are the same SVGs, rasterized.
import { standings } from '../engine/game.ts';
import type { GameState } from '../engine/types.ts';
import { chicken } from './chicken.ts';

const TEAM = ['Team Yolk', 'Team Shell'];

export function shareText(g: GameState, flockName: string): string {
  const perfect = g.history.filter((r) => r.perfect).length;
  const roosts = `${perfect} Perfect Roost${perfect === 1 ? '' : 's'}`;
  if (g.mode === 'climb') return `🐔 Pecking Order: ${flockName} climbed ${g.cleared} rung${g.cleared === 1 ? '' : 's'} (${roosts}). Can your flock climb higher?`;
  if (g.mode === 'hotseat') {
    const top = standings(g).filter((r) => r.place === 1);
    const names = top.map((r) => g.players.find((p) => p.id === r.id)!.name).join(' & ');
    return `🐔 Pecking Order Hot Seat: ${names} read the room best with ${top[0]?.score ?? 0} points.`;
  }
  const [a, b] = g.teamScores;
  return a === b
    ? `🐔 Pecking Order Head to Head: a ${a}–${b} tie!`
    : `🐔 Pecking Order Head to Head: ${a > b ? TEAM[0] : TEAM[1]} wins ${Math.max(a, b)}–${Math.min(a, b)}.`;
}

function svgImage(svg: SVGSVGElement): Promise<HTMLImageElement | null> {
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const xml = new XMLSerializer().serializeToString(svg);
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number, size: number, font: string): number {
  let s = size;
  ctx.font = `${s}px ${font}`;
  while (ctx.measureText(text).width > max && s > 20) {
    s -= 2;
    ctx.font = `${s}px ${font}`;
  }
  return s;
}

export async function shareCard(g: GameState, flockName: string): Promise<HTMLCanvasElement | null> {
  try {
    await document.fonts.load('80px "Lilita One"');
    const W = 1080;
    const H = 1350;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#3A1B47');
    grad.addColorStop(1, '#1E0E27');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,201,60,.08)';
    for (let i = 0; i < 18; i++) ctx.fillRect(0, 120 + i * 70, W, 4);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFC93C';
    ctx.font = '96px "Lilita One", sans-serif';
    ctx.fillText('PECKING ORDER', W / 2, 170);
    ctx.fillStyle = '#FFF6E8';
    fit(ctx, flockName, W - 160, 64, '"Lilita One", sans-serif');
    ctx.fillText(flockName, W / 2, 280);

    let big = '';
    let sub = '';
    if (g.mode === 'climb') {
      big = `${g.cleared} RUNG${g.cleared === 1 ? '' : 'S'}`;
      const p = g.history.filter((r) => r.perfect).length;
      sub = `${p} Perfect Roost${p === 1 ? '' : 's'} · ${g.history.length} rounds`;
    } else if (g.mode === 'hotseat') {
      const top = standings(g)[0];
      big = g.players.find((p) => p.id === top.id)!.name.toUpperCase();
      sub = `Hot Seat champion · ${top.score} pts`;
    } else {
      const [a, b] = g.teamScores;
      big = a === b ? 'TIE!' : `${a > b ? TEAM[0] : TEAM[1]}`.toUpperCase();
      sub = `Head to Head · ${a}–${b}`;
    }
    ctx.fillStyle = '#FFC93C';
    fit(ctx, big, W - 120, 180, '"Lilita One", sans-serif');
    ctx.fillText(big, W / 2, 500);
    ctx.fillStyle = '#FFF6E8';
    ctx.font = '48px -apple-system, "Helvetica Neue", sans-serif';
    ctx.fillText(sub, W / 2, 590);

    const birds = g.players.slice(0, 10);
    const per = Math.min(5, birds.length);
    const size = 170;
    for (let i = 0; i < birds.length; i++) {
      const row = Math.floor(i / per);
      const inRow = Math.min(per, birds.length - row * per);
      const x = W / 2 + (i % per - (inRow - 1) / 2) * (size + 20) - size / 2;
      const y = 700 + row * (size + 70);
      const img = await svgImage(chicken({ color: birds[i].color, hat: birds[i].hat, mood: 'happy', size }));
      if (img) ctx.drawImage(img, x, y, size, size * 1.08);
    }
    ctx.fillStyle = 'rgba(255,246,232,.7)';
    ctx.font = '40px -apple-system, "Helvetica Neue", sans-serif';
    ctx.fillText('A party game for one phone and a loud table', W / 2, H - 80);
    return c;
  } catch {
    return null;
  }
}
