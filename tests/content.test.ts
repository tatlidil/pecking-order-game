import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PACKS, THEMES } from '../src/content/themes.ts';
import { LINES } from '../src/content/lines.ts';
import { cleanText } from '../src/engine/text.ts';
import { CARD_LABEL_MAX, CARD_TITLE_MAX } from '../src/engine/meta.ts';

// Words that must never appear in shipped content (13+ rating, no alcohol/drugs/sex/hate/brands). Whole words.
const BANNED = [
  'sex', 'sexy', 'naked', 'nude', 'kiss', 'hookup', 'boob', 'butt', 'booty', 'drunk', 'beer', 'wine', 'vodka', 'cocktail',
  'shot', 'shots', 'weed', 'drug', 'drugs', 'smoke', 'smoking', 'vape', 'cigarette', 'casino', 'gamble', 'gambling', 'bet',
  'kill', 'killer', 'murder', 'suicide', 'blood', 'gun', 'guns', 'stab', 'hell', 'damn', 'crap', 'sucks', 'god-awful',
  'religion', 'church', 'politics', 'president', 'racist', 'fat', 'ugly', 'stupid', 'retard', 'gay', 'disney', 'marvel',
  'pokemon', 'tiktok', 'instagram', 'iphone', 'netflix', 'youtube', 'google', 'starbucks', 'mcdonald', 'lego', 'nintendo',
];

const words = (s: string) => s.toLowerCase().split(/[^a-z'-]+/).filter(Boolean);

test('400 cards in 8 packs with stable ids', () => {
  assert.equal(PACKS.length, 8);
  assert.equal(THEMES.length, 400);
  const ids = new Set(THEMES.map((t) => t.id));
  assert.equal(ids.size, THEMES.length);
  for (const p of PACKS) {
    const cards = THEMES.filter((t) => t.pack === p.id);
    assert.ok(cards.length >= 40, `${p.id} has ${cards.length}`);
    cards.forEach((c, i) => assert.equal(c.id, `${p.id}-${String(i + 1).padStart(3, '0')}`));
  }
});

test('cards fit the layout and are already clean text', () => {
  for (const t of THEMES) {
    assert.ok(t.title.length <= CARD_TITLE_MAX, t.id);
    assert.ok(t.low.length <= CARD_LABEL_MAX && t.high.length <= CARD_LABEL_MAX, t.id);
    for (const s of [t.title, t.low, t.high]) assert.equal(cleanText(s, 99), s, `${t.id} not clean`);
    assert.notEqual(t.low.toLowerCase(), t.high.toLowerCase(), t.id);
    assert.ok(/^[\x20-\x7e]+$/.test(t.title + t.low + t.high), `${t.id} non-ASCII`);
  }
});

test('no duplicate or near-duplicate titles', () => {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, '').replace(/\b(the|a|an|to|of|you|your|things|that|in|for|on)\b/g, '').replace(/\s+/g, ' ').trim();
  const seen = new Map<string, string>();
  for (const t of THEMES) {
    const k = norm(t.title);
    assert.ok(!seen.has(k), `${t.id} duplicates ${seen.get(k)}`);
    seen.set(k, t.id);
  }
});

test('no banned words in cards, packs or host lines', () => {
  const all: [string, string][] = [
    ...THEMES.map((t) => [t.id, `${t.title} ${t.low} ${t.high}`] as [string, string]),
    ...PACKS.map((p) => [p.id, `${p.name} ${p.blurb}`] as [string, string]),
    ...Object.entries(LINES).flatMap(([k, arr]) => arr.map((s, i) => [`${k}#${i}`, s] as [string, string])),
  ];
  for (const [id, s] of all) {
    for (const w of words(s)) assert.ok(!BANNED.includes(w), `${id}: "${w}"`);
  }
});

test('host lines exist for every moment and are short', () => {
  for (const [k, arr] of Object.entries(LINES)) {
    assert.ok(arr.length >= 4, `${k} has ${arr.length}`);
    for (const s of arr) assert.ok(s.length <= 90, `${k}: ${s}`);
  }
});
