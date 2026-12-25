import { chromium } from 'playwright-core';
const [,, w='1366', h='768', out='/tmp/li/s'] = process.argv;
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p = await b.newPage({viewport:{width:+w,height:+h}});
p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>m.type()==='error'&&console.log('CON',m.text().slice(0,200)));
const shot=n=>p.screenshot({path:`${out}-${n}.jpg`,type:'jpeg',quality:80,timeout:60000});
await p.goto('http://localhost:4173/'); await p.waitForSelector('.li-gate .li-button:not([disabled])',{timeout:60000}); await p.waitForTimeout(1500); await shot('01gate');
await p.click('.li-gate .li-button'); await p.waitForTimeout(2500); await shot('02feed');
await p.waitForSelector('.moment-overload',{timeout:30000}); await p.waitForTimeout(1800); await shot('03over');
await p.waitForSelector('.moment-dark',{timeout:30000}); await p.waitForTimeout(2800); await shot('04dark');
await p.waitForSelector('.moment-ready',{timeout:90000}); await p.waitForTimeout(2500); await shot('05ready');
await p.click('.li-nav .li-button'); await p.waitForTimeout(3500); await shot('06lock');
await p.click('.li-nav .li-button'); await p.waitForSelector('.li-stat.is-attention',{timeout:30000}); await p.waitForTimeout(5500); await shot('07attention');
for (const [n,s] of [['08brain','is-brain'],['09egypt','is-egypt'],['10class','is-class']]) { await p.click('.li-nav .li-button'); await p.waitForSelector('.'+s); await p.waitForTimeout(6000); await shot(n); }
await p.click('.li-nav .li-button'); await p.waitForSelector('.li-solution'); await p.waitForTimeout(4500); await shot('11solution');
await p.click('.li-features button:nth-child(5)'); await p.waitForTimeout(3500); await shot('12solution5');
await p.goto('http://localhost:4173/#end'); await p.reload(); await p.waitForTimeout(6000); await shot('13end');
await p.goto('http://localhost:4173/demo/screens'); await p.waitForTimeout(1200); await shot('14screens');
await b.close();
