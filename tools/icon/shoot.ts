// Renders icon.html and writes: tools/icon/icon-1024.png (opaque, App Store), public/favicon.png,
// and the 2732² launch splash into the iOS asset catalog. Needs the dev server on :5440.
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';

const browser = await puppeteer.launch({ executablePath: (process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'), headless: true });
const page = await browser.newPage();
async function shot(v: string, size: number, path: string) {
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:5440/icon.html?v=${v}`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path, clip: { x: 0, y: 0, width: size, height: size } });
}
await shot('icon', 1024, 'tools/icon/icon-raw.png');
await shot('splash', 2732, 'tools/icon/splash-raw.png');
await browser.close();
// Strip alpha (App Store rejects icons with an alpha channel) and write the sizes.
execFileSync('python3', ['-c', `
from PIL import Image
i = Image.open('tools/icon/icon-raw.png').convert('RGB'); i.save('tools/icon/icon-1024.png')
i.resize((64, 64), Image.LANCZOS).save('public/favicon.png')
sp = Image.open('tools/icon/splash-raw.png').convert('RGB')
import os
d = 'ios/App/App/Assets.xcassets/Splash.imageset'
for n in ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']: sp.save(os.path.join(d, n))
i.save('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
`]);
console.log('icon + splash written');
