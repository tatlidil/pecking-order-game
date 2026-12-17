// The roost: a vertical list of eggs, highest at the top. Drag a row to move it, or tap one row and then another
// to move it there. In reveal mode the rows are static and get cracked one by one by the caller.
import type { Egg, Player, Round } from '../engine/types.ts';
import { h } from './dom.ts';
import { chicken, colorOf, type Mood } from './chicken.ts';
import { eggBadge } from './egg.ts';
import { sfx } from '../services/audio.ts';
import { haptic } from '../services/haptics.ts';

export interface RoostOpts {
  rd: Round;
  players: Player[];
  /** Called with the egg id and its new index counted from the bottom (0 = lowest). */
  onMove?: (egg: string, to: number) => void;
  onRow?: (egg: Egg) => void;
  reveal?: boolean;
  /** Fully revealed (results / resumed reveal). */
  revealed?: boolean;
  locked?: boolean;
}

export interface Roost {
  el: HTMLElement;
  /** Reveal the egg at bottom-index i with its verdict. */
  crack(i: number): void;
}

function eggLabel(rd: Round, egg: Egg): string {
  const mine = rd.eggs.filter((e) => e.playerId === egg.playerId);
  return mine.length > 1 ? `egg ${mine.indexOf(egg) + 1}` : '';
}

export function roost(o: RoostOpts): Roost {
  const { rd, players } = o;
  const n = rd.order.length;
  const list = h('ol', { class: `roost-list ${o.reveal ? 'reveal' : ''} ${n > 7 ? 'dense' : ''}`, 'aria-label': 'Lineup, highest at the top' });
  list.style.setProperty('--rows', String(n));
  const rows: HTMLElement[] = [];
  const byId = new Map(rd.eggs.map((e) => [e.id, e]));
  const owner = (e: Egg) => players.find((p) => p.id === e.playerId)!;

  const verdict = (id: string): '' | 'good' | 'bad' => (rd.outcome ? (rd.outcome.inPlace.includes(id) ? 'good' : 'bad') : '');

  // Visual top → bottom = highest → lowest
  for (let v = 0; v < n; v++) {
    const i = n - 1 - v;
    const egg = byId.get(rd.order[i])!;
    const p = owner(egg);
    const open = rd.openEggId === egg.id;
    const shown = o.revealed || open;
    const mood: Mood = o.revealed ? (verdict(egg.id) === 'good' ? 'happy' : 'shock') : 'idle';
    const lbl = eggLabel(rd, egg);
    const row = h(
      'li',
      {
        class: `roost-row ${o.revealed ? `done ${verdict(egg.id)}` : ''} ${open ? 'open-egg' : ''}`,
        style: { '--c': colorOf(p.color).body },
        data: { egg: egg.id },
        tabindex: o.onMove ? '0' : undefined,
        'aria-label': `${p.name}${lbl ? ` ${lbl}` : ''}${egg.note ? `, said ${egg.note}` : ''}${shown ? `, number ${egg.n}` : ''}, position ${i + 1} from the bottom`,
      },
      h('span', { class: 'row-rank', 'aria-hidden': 'true' }, String(i + 1)),
      h('span', { class: 'row-bird' }, chicken({ color: p.color, hat: p.hat, mood, size: 38 })),
      h(
        'span',
        { class: 'row-text' },
        h('b', null, p.name, lbl ? h('small', null, ` ${lbl}`) : null),
        egg.note ? h('span', { class: 'row-note' }, egg.note) : null,
      ),
      eggBadge(shown ? egg.n : null, o.revealed ? verdict(egg.id) : ''),
      o.onMove ? h('span', { class: 'grip', 'aria-hidden': 'true' }, h('span', null, '≡')) : null,
    );
    rows.push(row);
    list.append(row);
  }

  if (o.onMove && !o.locked) installDrag(list, rows, o.onMove);
  else if (o.onRow) {
    rows.forEach((row) => {
      row.classList.add('tappable');
      row.addEventListener('click', () => o.onRow!(byId.get(row.dataset.egg!)!));
    });
  }

  return {
    el: list,
    crack(i: number) {
      const id = rd.order[i];
      const row = rows[n - 1 - i];
      if (!row) return;
      const egg = byId.get(id)!;
      const good = verdict(id) === 'good';
      row.classList.add('done', good ? 'good' : 'bad');
      row.querySelector('.egg-badge')!.replaceWith(eggBadge(egg.n, good ? 'good' : 'bad'));
      const p = owner(egg);
      row.querySelector('.chicken')!.replaceWith(chicken({ color: p.color, hat: p.hat, mood: good ? 'happy' : 'shock', size: 38 }));
      row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },
  };
}

function installDrag(list: HTMLElement, rows: HTMLElement[], onMove: (egg: string, to: number) => void) {
  const n = rows.length;
  let selected: HTMLElement | null = null;
  const scroller = document.getElementById('screens');

  const commit = (row: HTMLElement, toVisual: number) => onMove(row.dataset.egg!, n - 1 - toVisual);

  const select = (row: HTMLElement | null) => {
    selected?.classList.remove('selected');
    selected = row;
    row?.classList.add('selected');
    list.classList.toggle('has-selection', !!row);
  };

  // Tapping anywhere outside the list drops the selection.
  const outside = (e: PointerEvent) => {
    if (!list.isConnected) return document.removeEventListener('pointerdown', outside, true);
    if (selected && !list.contains(e.target as Node)) select(null);
  };
  document.addEventListener('pointerdown', outside, true);

  rows.forEach((row, vIndex) => {
    let startY = 0;
    let startScroll = 0;
    let lastY = 0;
    let dragging = false;
    let pointer = -1;
    let rowH = 0;
    let target = vIndex;
    let fromGrip = false;
    let raf = 0;

    const place = () => {
      const dy = lastY - startY + ((scroller?.scrollTop ?? 0) - startScroll);
      const cdy = Math.max(-vIndex * rowH, Math.min((n - 1 - vIndex) * rowH, dy));
      row.style.transform = `translateY(${cdy}px) scale(1.03)`;
      const t = Math.max(0, Math.min(n - 1, vIndex + Math.round(cdy / rowH)));
      if (t !== target) {
        target = t;
        sfx.slot();
        haptic.tick();
      }
      rows.forEach((r, k) => {
        if (r === row) return;
        let shift = 0;
        if (vIndex < target && k > vIndex && k <= target) shift = -rowH;
        if (vIndex > target && k < vIndex && k >= target) shift = rowH;
        r.style.transform = shift ? `translateY(${shift}px)` : '';
      });
    };

    // Auto-scroll the screen while a dragged row is held near the top or bottom edge.
    const edgeScroll = () => {
      if (!dragging || !scroller) return;
      const edge = 90;
      const h = window.innerHeight;
      const v = lastY < edge ? -(edge - lastY) / 6 : lastY > h - edge - 60 ? (lastY - (h - edge - 60)) / 6 : 0;
      if (v) {
        scroller.scrollTop += v;
        place();
      }
      raf = requestAnimationFrame(edgeScroll);
    };

    const down = (e: PointerEvent) => {
      if (pointer !== -1 || (e.pointerType === 'mouse' && e.button !== 0)) return;
      pointer = e.pointerId;
      startY = lastY = e.clientY;
      startScroll = scroller?.scrollTop ?? 0;
      // Fingers drag by the grip (the rest of the row scrolls the screen); a mouse can drag anywhere.
      fromGrip = e.pointerType === 'mouse' || !!(e.target as Element).closest('.grip');
      rowH = row.getBoundingClientRect().height + parseFloat(getComputedStyle(list).rowGap || '0');
      target = vIndex;
      if (fromGrip) {
        try {
          row.setPointerCapture(e.pointerId);
        } catch {
          /* synthetic events */
        }
      }
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      lastY = e.clientY;
      if (!dragging && fromGrip && Math.abs(lastY - startY) > 6) {
        dragging = true;
        select(null);
        row.classList.add('dragging');
        list.classList.add('is-dragging');
        sfx.pick();
        haptic.tick();
        raf = requestAnimationFrame(edgeScroll);
      }
      if (!dragging) return;
      e.preventDefault();
      place();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      pointer = -1;
      cancelAnimationFrame(raf);
      const moved = Math.abs(e.clientY - startY) > 10;
      if (dragging) {
        dragging = false;
        sfx.drop();
        haptic.thud();
        if (target !== vIndex) commit(row, target);
        else {
          rows.forEach((r) => (r.style.transform = ''));
          row.classList.remove('dragging');
          list.classList.remove('is-dragging');
        }
        return;
      }
      if (e.type === 'pointercancel' || moved) return; // a scroll, not a tap
      // Tap: select, or move the selected row here.
      if (!selected) {
        select(row);
        sfx.pick();
        haptic.tick();
      } else if (selected === row) {
        select(null);
      } else {
        const from = selected;
        select(null);
        sfx.drop();
        haptic.thud();
        commit(from, vIndex);
      }
    };
    row.addEventListener('pointerdown', down);
    row.addEventListener('pointermove', move);
    row.addEventListener('pointerup', up);
    row.addEventListener('pointercancel', up);
    // Keyboard: arrows move the focused row.
    row.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' && vIndex > 0) commit(row, vIndex - 1);
      else if (e.key === 'ArrowDown' && vIndex < n - 1) commit(row, vIndex + 1);
      else return;
      e.preventDefault();
    });
  });
}
