import { launch, watch } from './lib.mjs';
const [,, w='1366', h='768', pre='d']=process.argv;
const paths='/home /auth /dashboard /start-learning /schedule /study-session/13 /focus-mode /flash-cards /ai-coach /analytics /challenges /leaderboard /gamification-levels /profile /community /groups /groups/201 /messages /add-post /notifications /core-benefits /ai-features'.split(' ');
const b=await launch(); const c=await b.newContext({viewport:{width:+w,height:+h}});
const q=paths.map((p,i)=>[p,i]);
await Promise.all([0,1,2,3].map(async()=>{ const p=await c.newPage(); let tag=''; p.on('pageerror',e=>console.log(tag,'ERR',e.message.slice(0,200)));p.on('console',m=>m.type()==='error'&&console.log(tag,'CON',m.text().slice(0,160)));
 while(q.length){const [u,i]=q.shift(); tag=u; await p.goto('http://localhost:4173'+u); await p.waitForTimeout(1800); await p.screenshot({path:`/tmp/li/${pre}app-${String(i).padStart(2,'0')}.jpg`,type:'jpeg',quality:75});
 const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth); if(o>1) console.log(u,'overflow',o); if(!p.url().endsWith(u)) console.log(u,'->',p.url());}}));
await b.close();
