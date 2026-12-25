import { launch, watch } from './lib.mjs'; import fs from 'fs';
const ts=process.argv.slice(2).map(Number); const b=await launch(); const k=3;
await Promise.all(Array.from({length:k},async(_,w)=>{const p=await b.newPage(); watch(p,'st'); await p.goto('http://localhost:5180/video/index.html'); await p.waitForFunction(()=>window.film); await p.evaluate(()=>film.ready);
for(let i=w;i<ts.length;i+=k){const s=Date.now(); const u=await p.evaluate(t=>film.shot(t,.8),ts[i]); fs.writeFileSync(`/tmp/li/v-${String(ts[i]).padStart(5,'0')}.jpg`,Buffer.from(u.split(',')[1],'base64')); process.stdout.write(`${ts[i]}:${Date.now()-s}ms `);}}));
await b.close();
