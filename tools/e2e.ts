// End-to-end run with real pointer input through every screen and mode. No test hooks: numbers are read off the
// peek screen exactly like a player would. Works against the dev server or a production preview (CSP on).
//   node tools/e2e.ts [width] [height] [baseUrl]
import puppeteer, { type ElementHandle, type Page } from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const W = Number(process.argv[2] ?? 390);
const H = Number(process.argv[3] ?? 844);
const BASE = process.argv[4] ?? 'http://127.0.0.1:5440/';
const OUT = `tools/out/e2e-${W}x${H}`;
mkdirSync(OUT, { recursive: true });
const errors: string[] = [];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let shot = 0;

const browser = await puppeteer.launch({ executablePath: (process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'), headless: true });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warn') errors.push(`${m.type()}: ${m.text()}`);
});
page.on('pageerror', (e) => errors.push(`pageerror: ${String(e)}`));
page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));
page.on('request', (r) => {
  const u = r.url();
  if (!u.startsWith(BASE.replace(/\/$/, '')) && !u.startsWith('data:') && !u.startsWith('blob:')) errors.push(`external request: ${u}`);
});

async function snap(name: string) {
  await sleep(250);
  await page.screenshot({ path: `${OUT}/${String(++shot).padStart(2, '0')}-${name}.png` });
}

function fail(msg: string): never {
  throw new Error(msg);
}

/** Tap the visible element (button by default) whose text contains `text`, with a real pointer. */
async function tap(text: string, sel = 'button', p: Page = page) {
  // Sheets ignore taps for their first 380 ms and game footers for 450 ms after a screen change (double-tap guards).
  await sleep(sel.includes('#modals') ? 420 : 470);
  const handle = (await p.evaluateHandle(
    (text, sel) => {
      const els = [...document.querySelectorAll<HTMLElement>(sel)].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      // Modals sit on top: prefer elements inside them.
      els.sort((a, b) => Number(!!b.closest('#modals')) - Number(!!a.closest('#modals')));
      return els.find((e) => ((e.innerText || '') + ' ' + (e.getAttribute('aria-label') || '')).replace(/\s+/g, ' ').toLowerCase().includes(text.toLowerCase())) ?? null;
    },
    text,
    sel,
  )) as ElementHandle<HTMLElement> | null;
  const el = handle?.asElement() as ElementHandle<HTMLElement> | null;
  if (!el) fail(`no "${text}" (${sel}) on screen`);
  await el.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await sleep(60);
  const box = await el.boundingBox();
  if (!box) fail(`"${text}" has no box`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await sleep(320);
}

/** Make sure exactly these chickens are playing tonight. */
async function lineupTonight(names: string[]) {
  const all = await page.$$eval('.chick-toggle', (els) => els.map((e) => e.getAttribute('aria-label')!));
  for (const label of all) {
    const name = label.replace(/, (playing|sitting out)$/, '');
    const playing = label.endsWith(', playing');
    if (playing !== names.includes(name)) await tap(label, 'button[aria-label]');
  }
}

async function type(text: string) {
  await page.keyboard.type(text);
}

async function has(sel: string) {
  return page.evaluate((sel) => !!document.querySelector(sel), sel);
}

async function phase(): Promise<string> {
  return page.evaluate(() => document.querySelector<HTMLElement>('.play')?.dataset.phase ?? 'none');
}

async function waitPhase(want: string, timeout = 15000) {
  const t0 = Date.now();
  while ((await phase()) !== want) {
    if (Date.now() - t0 > timeout) fail(`timeout waiting for phase ${want} (now ${await phase()})`);
    await sleep(100);
  }
}

async function addChicken(name: string) {
  await tap('Add chicken');
  await type(name);
  await page.keyboard.press('Enter');
  await sleep(350);
}

/** Deal: every player holds the egg, we read their numbers off the screen. Returns name → numbers. */
async function deal(shotFirst = false): Promise<Map<string, number[]>> {
  const nums = new Map<string, number[]>();
  while ((await phase()) === 'deal') {
    const name = await page.$eval('.pass-name', (e) => (e as HTMLElement).innerText.trim());
    if (shotFirst && nums.size === 0) await snap('pass');
    // A tap within 450 ms of a new pass screen is ignored (double-tap guard): check that, then wait it out.
    await sleep(500);
    await tap(`I'm ${name}`);
    const hold = (await page.$('.peek-hold'))!;
    const box = (await hold.boundingBox())!;
    // Hide & pass is disabled before the first peek.
    const disabled = await page.$eval('.play-foot .btn', (b) => b.classList.contains('disabled'));
    if (!disabled) fail('Hide & pass enabled before peeking');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await sleep(300);
    const seen = await page.$$eval('.peek-eggs.cracked .peek-num', (els) => els.map((e) => Number((e as HTMLElement).innerText)));
    if (shotFirst && nums.size === 0) await snap('peek-held');
    await page.mouse.up();
    await sleep(200);
    const hiddenAfter = await has('.peek-eggs.cracked');
    if (hiddenAfter) fail('egg did not hide on release');
    if (!seen.length || seen.some((n) => !(n >= 1 && n <= 100))) fail(`bad numbers ${seen}`);
    nums.set(name, seen);
    if (nums.size === 1) {
      // A real double tap (80 ms) on "Hide & pass on" must not open the next player's egg.
      await sleep(470);
      const bb = (await (await page.$('.play-foot .btn'))!.boundingBox())!;
      await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await sleep(80);
      await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await sleep(300);
      if (await has('.peek-hold')) fail('double tap skipped a pass screen');
    } else await tap('Hide & pass');
  }
  return nums;
}

/** Arrange the roost so it is sorted (or with the two lowest swapped when `mistake`), using tap-tap moves. */
async function arrange(nums: Map<string, number[]>, mistake = false) {
  const rows = async () =>
    page.$$eval('.roost-row', (els) =>
      els.map((e) => ({ egg: (e as HTMLElement).dataset.egg!, label: (e.querySelector('.row-text b') as HTMLElement).innerText.trim() })),
    );
  // Map each row to its number: name + "egg k" (k-th number of that player).
  const numberOf = (label: string) => {
    const m = label.match(/^(.*?)(?:\s+egg (\d+))?$/)!;
    return nums.get(m[1].trim())![m[2] ? Number(m[2]) - 1 : 0];
  };
  for (let guard = 0; guard < 60; guard++) {
    const r = await rows(); // top → bottom
    const want = r.map((x) => numberOf(x.label)).sort((a, b) => b - a);
    if (mistake && want.length >= 2) [want[want.length - 1], want[want.length - 2]] = [want[want.length - 2], want[want.length - 1]];
    const k = r.findIndex((x, i) => numberOf(x.label) !== want[i]);
    if (k < 0) return;
    const from = r.findIndex((x) => numberOf(x.label) === want[k]);
    const rowEls = await page.$$('.roost-row');
    await rowEls[from].evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await sleep(150);
    let a = (await rowEls[from].boundingBox())!;
    let b = (await rowEls[k].boundingBox())!;
    // Real drags only where the screen will not auto-scroll under the finger; otherwise tap-tap.
    const calm = (y: number) => y > 100 && y < H - 170;
    if (!calm(b.y + b.height / 2)) {
      await rowEls[k].evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await sleep(150);
      a = (await rowEls[from].boundingBox())!;
      b = (await rowEls[k].boundingBox())!;
    }
    if (guard % 3 === 0 && calm(a.y + a.height / 2) && calm(b.y + b.height / 2)) {
      // real drag
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      for (let s = 1; s <= 8; s++) await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + ((b.y - a.y) * s) / 8);
      await page.mouse.up();
    } else {
      await page.mouse.click(a.x + a.width / 2, a.y + a.height / 2);
      await sleep(80);
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    }
    await sleep(250);
  }
  fail('could not arrange the roost');
}

async function playRound(opts: { mistake?: boolean; shots?: string; note?: boolean } = {}) {
  await waitPhase('theme');
  if (opts.shots) await snap(`${opts.shots}-theme`);
  await tap('Crack the eggs');
  const nums = await deal(!!opts.shots);
  await waitPhase('talk');
  if (opts.note) {
    await tap('jot answer', '.talk-btn');
    await type('Teleporting <b>home</b>');
    await page.keyboard.press('Enter');
    await sleep(300);
    const note = await page.$eval('.row-note', (e) => (e as HTMLElement).innerText);
    if (note !== 'Teleporting <b>home</b>') fail(`note rendered as "${note}"`);
  }
  if (opts.shots) await snap(`${opts.shots}-talk`);
  await tap('Line up the roost');
  await waitPhase('lineup');
  await arrange(nums, opts.mistake);
  if (opts.shots) await snap(`${opts.shots}-lineup`);
  await tap('Lock it in');
  await tap('Lock it in', '#modals button');
  await waitPhase('reveal');
  if (opts.shots) {
    await sleep(1500);
    await snap(`${opts.shots}-revealing`);
  }
  await waitPhase('result', 20000);
  await sleep(400);
  const head = await page.$eval('.result-head', (e) => (e as HTMLElement).innerText);
  if (opts.mistake ? head === 'Perfect Roost!' : head !== 'Perfect Roost!') fail(`unexpected result "${head}"`);
  if (opts.shots) await snap(`${opts.shots}-result`);
  return head;
}

// ── 1. First launch ──
await page.goto(BASE, { waitUntil: 'networkidle0' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle0' });
await snap('home');
await tap('How to play');
await snap('howto');
await tap('Back', 'button[aria-label]');
await tap('Settings', 'button[aria-label]');
await snap('settings');
await tap('Back', 'button[aria-label]');

// ── 2. Flock setup ──
await tap('Play');
await snap('setup-empty');
await tap('Name your flock');
await type('Thursday Crew');
await page.keyboard.press('Enter');
await sleep(400);
// The add-chicken prompt opens by itself after creating a flock.
await type('Maya');
await page.keyboard.press('Enter');
await sleep(350);
for (const n of ['Sam', 'Jo', 'Ali']) await addChicken(n);
// Duplicate names are refused.
await tap('Add chicken');
await type('maya');
await page.keyboard.press('Enter');
await sleep(250);
const dupErr = await page.$eval('.sheet-error', (e) => (e as HTMLElement).innerText);
if (!/already/.test(dupErr)) fail('duplicate name accepted');
await tap('Cancel', '#modals button');
// Hostile name is kept as text.
await addChicken('<img src=x>');
const shownName = await page.$$eval('.chick-name', (els) => els.map((e) => (e as HTMLElement).innerText));
if (!shownName.includes('<img src=x>')) fail(`hostile name not rendered as text: ${shownName}`);
if (await has('#screens img')) fail('markup injected');
await snap('setup');
// Sit the hostile chicken out.
await tap('<img src=x>, playing', 'button[aria-label]');

// ── 3. Climb: 3 rounds, one with a mistake, persistence check ──
await tap('Start Climb', '.sticky-foot button');
await playRound({ shots: 'climb1', note: true });
await tap('Next round');
await waitPhase('theme');
// Kill and reload mid-round: the game comes back.
await page.reload({ waitUntil: 'networkidle0' });
await sleep(400);
await snap('home-continue');
await tap('Continue');
await waitPhase('theme');
await playRound({ mistake: true, shots: 'climb2' });
await tap('Next round');
await playRound({});
// Quit through the menu → end screen.
await tap('Next round');
await waitPhase('theme');
await tap('Game menu', 'button[aria-label]');
await snap('pause');
await tap('End game', '#modals button');
await tap('End game', '#modals button');
await waitPhase('end');
await snap('climb-end');
const rungText = await page.$eval('.end-big', (e) => (e as HTMLElement).innerText);
if (!/^[0-9]+ rungs?$/.test(rungText)) fail(`end shows "${rungText}"`);
await tap('Home');

// ── 4. Hot Seat with 3 players (2 eggs each) ──
if (await has('.home small')) fail('finished game offered as Continue');
await tap('Play');
await lineupTonight(['Maya', 'Sam', 'Jo']);
await tap('Hot Seat', '.mode-card');
await tap('Start Hot Seat', '.sticky-foot button');
for (let i = 0; i < 3; i++) {
  await playRound({ shots: i === 0 ? 'hotseat' : undefined });
  const judgeNote = await page.$$eval('.points li small', (els) => els.length);
  if (!judgeNote) fail('judge got no points on a perfect roost');
  await tap(i === 2 ? 'See results' : 'Next round');
}
await waitPhase('end');
await snap('hotseat-end');

// ── 5. Head to Head with 4 players ──
await tap('Home');
await tap('Play');
await lineupTonight(['Maya', 'Sam', 'Jo', 'Ali']);
await tap('Head to Head', '.mode-card');
await snap('teams-setup');
await tap('Start Head to Head', '.sticky-foot button');
for (let i = 0; i < 6; i++) {
  await playRound({ mistake: i === 1, shots: i === 0 ? 'teams' : undefined });
  await tap(i === 5 ? 'See results' : 'Next round');
}
await waitPhase('end');
await snap('teams-end');

// ── 6. Flocks & Book ──
await tap('Home');
await tap('Flocks & Book');
await tap('Thursday Crew');
await snap('flock');
await tap('Write a card');
await type('Things Sam says at karaoke');
await page.keyboard.press('Enter');
await type('Fine');
await page.keyboard.press('Enter');
await type('Legendary');
await page.keyboard.press('Enter');
await sleep(300);
const custom = await page.$$eval('.custom-cards li b', (els) => els.map((e) => (e as HTMLElement).innerText));
if (!custom.includes('Things Sam says at karaoke')) fail('custom card missing');
await snap('flock-card');

// ── 7. Corrupt storage never crashes the app ──
await page.evaluate(() => {
  localStorage.setItem('po.game', '{"v":1,"mode":"climb","phase":"lineup","players":"x"}');
  localStorage.setItem('po.meta', '{"flocks":[{"id":"f1","name":"<script>x</script>","players":[{"id":"p1","name":"A","color":99,"hat":0}]}]}');
  localStorage.setItem('po.settings', 'not json');
});
await page.reload({ waitUntil: 'networkidle0' });
await sleep(300);
if (await has('.home .btn.primary.big small')) fail('corrupt game offered as Continue');
await tap('Flocks & Book');
await snap('corrupt-recovered');

if (errors.length) {
  console.log(errors.join('\n'));
  fail(`${errors.length} console errors`);
}
console.log(`e2e ${W}x${H} OK (${shot} screenshots in ${OUT})`);
await browser.close();
