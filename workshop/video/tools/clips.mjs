import { open } from './cap.mjs';
import fs from 'fs';
const ready = async (u, o) => { const s = await open(u, o); await s.p.waitForTimeout(400); await s.skip(2); return s; };
const locked = async (id = 13) => { const s = await ready('/study-session/' + id); await s.p.getByText('Pomodoro Technique').click(); await s.skip(12); return s; };
const type = async (s, d, input, text) => { await s.glide(d, input, .5); for (const ch of text) { await s.p.keyboard.insertText(ch); await s.film(d, 1 / 30); } };
const C = {
  async session(d) { const s = await ready('/study-session/13'); await s.pointer(900, 540); await s.film(d, .5); await s.glide(d, s.p.getByText('Pomodoro Technique'), .8); await s.film(d, 12); return s; },
  async breach(d) { const s = await locked(); await s.film(d, .8); await s.p.evaluate(() => document.exitFullscreen()); await s.film(d, 3); await s.glide(d, s.p.getByText('Snap Back'), .6); await s.film(d, 1.2); return s; },
  async levels(d) { const s = await ready('/gamification-levels'); await s.film(d, .8); await s.scroll(d, null, 220, 1.5); await s.film(d, 1); return s; },
  async study(d) { const s = await locked(); const tab = (i) => s.p.locator('header button:has(svg)').nth(i);
    await s.film(d, .5); await s.scroll(d, 'main > div', 480, 1.6); const b = await s.p.locator('header .bg-white\\/5.p-1 button').all();
    await s.glide(d, b[1], .4); await s.p.waitForTimeout(800); await s.film(d, 1.6); await s.glide(d, b[2], .4); await s.p.waitForTimeout(800); await s.film(d, .8); await s.glide(d, s.p.getByText('Next Card'), .4); await s.film(d, .8); await s.p.mouse.click(1, 1); await s.film(d, .1); await s.glide(d, s.p.getByText('Next Card'), .1); await s.film(d, .9); return s; },
  async quiz(d) { const s = await locked(); await s.p.getByText('End Session').click(); await s.p.waitForTimeout(800); await s.skip(1); await s.film(d, .5);
    for (const a of ['3 A', 'The current', '3 Ω', 'Coulomb', 'Temperature']) { await s.glide(d, s.p.locator('.max-w-3xl button').filter({ hasText: a === '3 A' ? /(^|[^\d.])3 A$/ : a }).first(), .4); await s.film(d, .9); }
    await s.film(d, 1.5); return s; },
  async games(d) { const s = await ready('/study-session/13'); await s.p.getByText('Custom Session').click(); await s.skip(1); await s.p.locator('input[type=range]').first().fill('1'); await s.p.evaluate(() => { window.__rnd = Math.random; Math.random = () => .5; }); await s.p.getByText(/Lock In —/).click(); await s.skip(11);
    for (let i = 0; i < 70; i++) { await s.p.clock.runFor(1000); await s.p.waitForTimeout(15); } await s.skip(1);
    await s.p.getByText('PLAY BREAK MINIGAME').click(); await s.skip(.8);
    // Two pairs of the memory game, then snake
    const cards = s.p.locator('.grid-cols-4 button'), pairs = [[0, 4], [1, 5]];
    for (const i of pairs.flat()) { await s.glide(d, cards.nth(i), .35); await s.film(d, .3); }
    await s.p.evaluate(() => { Math.random = window.__rnd; }); for (let i = 0; i < 3; i++) { await s.p.getByText('Next Game').click(); await s.p.clock.runFor(30); }
    const press = (k) => s.p.keyboard.press(k); await s.film(d, .5); await press('ArrowDown'); await s.film(d, .6); await press('ArrowLeft'); await s.film(d, .5); await press('ArrowUp'); await s.film(d, .5); await press('ArrowRight'); await s.film(d, .5); return s; },
  async feed(d) { const s = await ready('/community'); await s.film(d, .4); await s.scroll(d, await s.p.evaluate(() => { const e = [...document.querySelectorAll('*')].find(e => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 60 && e.clientWidth > 700); if (e) e.id = '__sc'; return e ? '#__sc' : null; }), 420, 2); await s.film(d, .4); return s; },
  async group(d) { const s = await ready('/groups/201', { w: 1500, h: 844, scale: 1.28 }); await s.film(d, .4); await s.glide(d, s.p.getByRole('button', { name: 'chat', exact: true }), .5); await s.p.waitForTimeout(500); await s.film(d, .6); await s.p.getByPlaceholder('Neural sync...').scrollIntoViewIfNeeded(); await s.film(d, .3); await type(s, d, s.p.getByPlaceholder('Neural sync...'), 'Ready? Two rounds, then we solve together 🔥'); await s.p.keyboard.press('Enter'); await s.p.waitForTimeout(300); await s.film(d, .6); await s.p.waitForTimeout(500); await s.film(d, .8); await s.p.getByRole('button', { name: 'tasks', exact: true }).scrollIntoViewIfNeeded(); await s.glide(d, s.p.getByRole('button', { name: 'tasks', exact: true }), .4); await s.film(d, 1.2); return s; },
  async challenges(d) { const s = await ready('/challenges'); await s.film(d, .5); await s.scroll(d, null, 520, 2.2); await s.film(d, .4); return s; },
  async rank(d) { const s = await open('/leaderboard'); await s.film(d, 3.4); return s; },
  async profile(d) { const s = await ready('/profile'); await s.p.getByText('CONTINUE ASCENSION').click().catch(() => {}); await s.skip(1.5); await s.film(d, .6); await s.scroll(d, null, 700, 2.2); await s.film(d, .5); return s; },
  async dash(d) { const s = await ready('/dashboard'); await s.film(d, .3); await s.scroll(d, null, 420, 1.6); await s.film(d, .6); return s; },
  async post(d) { const s = await ready('/add-post'); await s.film(d, .3); const f = s.p.locator('input[type=text],input:not([type]),textarea'); await type(s, d, f.nth(0), 'Day 6 locked in 🔒'); await type(s, d, f.nth(1), 'Finished Ohm\'s law and passed the quiz.'); await s.film(d, .6); return s; },
};
const want = process.argv[2]?.split(',') ?? Object.keys(C);
let i = 0; const T = Date.now();
await Promise.all(Array.from({ length: 4 }, async () => { while (i < want.length) { const n = want[i++], d = `clips/${n}`; fs.rmSync(d, { recursive: true, force: true }); try { const s = await C[n](d); await s.b.close(); } catch (e) { console.log(n, 'FAIL', String(e).slice(0, 300)); } console.log(n, fs.existsSync(d) ? fs.readdirSync(d).length : 0, Math.round((Date.now() - T) / 1000)); } }));
process.exit();
