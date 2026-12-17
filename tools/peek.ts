// Quick look: load a URL at a phone size, run optional steps, screenshot. node tools/peek.ts [w] [h] [name]
import puppeteer from 'puppeteer-core';
const W = Number(process.argv[2] ?? 390), H = Number(process.argv[3] ?? 844), name = process.argv[4] ?? 'peek';
const browser = await puppeteer.launch({ executablePath: (process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'), headless: true });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
page.on('console', (m) => m.type() === 'error' && console.log('console error:', m.text()));
page.on('pageerror', (e) => console.log('pageerror:', String(e)));
await page.goto(process.env.URL ?? 'http://127.0.0.1:5440/', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 600));
await page.screenshot({ path: `tools/out/${name}-${W}x${H}.png` });
await browser.close();
