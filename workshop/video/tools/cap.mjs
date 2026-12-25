// Films app screens frame by frame: page time only moves when we step it, so nothing drops on a slow machine.
import { createRequire } from 'module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
import fs from 'fs';
export const FPS = 30;
export async function open(path, { theme = 'dark', w = 1280, h = 720, scale = 1.5 } = {}) {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log(path, String(e).slice(0, 200)));
  await p.clock.install({ time: new Date('2026-12-25T20:00:00') });
  await p.addInitScript(() => { window.name = 'lockedin-app';
    // Headless Chrome can't go full screen at our size, so full screen is reported without resizing. As in a real browser, it needs a click.
    let full = null; const say = () => document.dispatchEvent(new Event('fullscreenchange'));
    Object.defineProperty(document, 'fullscreenElement', { get: () => full });
    window.__click = false; addEventListener('pointerdown', () => { window.__click = true; }, true);
    Element.prototype.requestFullscreen = function () { if (!window.__click) return Promise.reject(new Error('needs a click')); window.__click = false; full = this; say(); return Promise.resolve(); };
    Document.prototype.exitFullscreen = function () { full = null; say(); return Promise.resolve(); };
    if (navigator.keyboard) navigator.keyboard.lock = () => Promise.resolve();
  });
  await p.goto('http://127.0.0.1:5199' + path);
  await p.waitForTimeout(2500); await p.clock.pauseAt(new Date('2026-12-25T20:00:20'));
  const cdp = await ctx.newCDPSession(p);
  const step = async (ms = 1000 / FPS) => {
    await p.clock.runFor(Math.round(ms));
    await p.evaluate((ms) => {
      const seen = (window.__seen ??= new WeakMap());
      window.__now = (window.__now ?? 0) + ms;
      for (const a of document.getAnimations({ subtree: true })) {
        if (!seen.has(a)) { seen.set(a, window.__now); try { a.pause(); } catch {} }
        const t = window.__now - seen.get(a), end = a.effect?.getComputedTiming().endTime ?? Infinity;
        try { if (t >= end) a.finish(); else a.currentTime = t; } catch {}
      }
    }, ms);
  };
  let n = 0;
  const film = async (dir, seconds, mark = []) => {
    fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < seconds * FPS; i++) {
      await step();
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
      fs.writeFileSync(`${dir}/${String(n++).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64'));
    }
  };
  const skip = async (seconds) => { for (let i = 0; i < seconds * 10; i++) { await step(100); await p.waitForTimeout(4); } };
  // A drawn pointer, since screenshots have none
  let at = [w * .7, h * .75];
  const pointer = async (x, y) => p.evaluate(([x, y]) => { let e = document.getElementById('__ptr'); if (!e) { e = document.createElement('div'); e.id = '__ptr'; e.innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24"><path d="M4 2l15 11-7 1.200-3.600 6.600z" fill="#fff" stroke="#1d1957" stroke-width="1.500"/></svg>'; e.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;pointer-events:none'; document.documentElement.append(e); } e.style.transform = `translate(${x}px,${y}px)`; }, [x, y]);
  const glide = async (dir, target, seconds = .6, click = true) => {
    const box = typeof target.boundingBox === 'function' ? await target.boundingBox() : target;
    const to = [box.x + box.width / 2, box.y + box.height / 2], from = at, n = Math.round(seconds * FPS);
    for (let i = 1; i <= n; i++) { const k = i / n, e = k * k * (3 - 2 * k); at = [from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e]; await pointer(...at); await p.mouse.move(...at); await film(dir, 1 / FPS); }
    if (click) await p.mouse.click(...at);
  };
  const scroll = async (dir, sel, px, seconds) => { const n = Math.round(seconds * FPS); for (let i = 1; i <= n; i++) { const k = i / n, e = k * k * (3 - 2 * k); await p.evaluate(([sel, y]) => { (sel ? document.querySelector(sel) : document.scrollingElement).scrollTop = y; }, [sel, px * e]); await film(dir, 1 / FPS); } };
  const still = async (f) => { const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); fs.writeFileSync(f, Buffer.from(data, 'base64')); };
  return { b, p, glide, scroll, pointer, film, skip, still, step };
}
