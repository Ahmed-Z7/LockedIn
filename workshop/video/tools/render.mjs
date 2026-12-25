import { createRequire } from 'module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
import fs from 'fs';
const K = 4;
fs.rmSync('f', { recursive: true, force: true }); fs.mkdirSync('f', { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// Every second can be drawn on its own, so the pages take two-second pieces from one queue
const TOTAL = Math.round(127.6 * 30); let next = 0;
await Promise.all(Array.from({ length: K }, async () => {
  const p = await b.newPage(); p.on('pageerror', e => console.log(String(e)));
  await p.goto('http://127.0.0.1:5199/video/index.html'); await p.waitForFunction('window.film'); await p.evaluate('film.ready');
  while (next < TOTAL) { const from = next; next += 60;
    for (let i = from; i < Math.min(TOTAL, from + 60); i++) { const u = await p.evaluate(t => film.shot(t, .95), i / 30); fs.writeFileSync(`f/${String(i).padStart(5, '0')}.jpg`, Buffer.from(u.split(',')[1], 'base64')); } }
}));
await b.close();
