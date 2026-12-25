import {chromium} from 'playwright-core';import {buildSync} from 'esbuild';import fs from 'fs';
buildSync({entryPoints:['oct.ts'],bundle:true,outfile:'oct.js',nodePaths:['/home/claude/lockedin-site/node_modules']});
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:1280,height:720}});p.on('console',m=>console.log(m.text()));p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('file:///tmp/li/tools/oct.html');
const shots=[['ready',1.2,{}],['lock',2,{}],['form',1,{gather:.75,dust:1}],['overload',1,{}],['solution',2,{}],['solution',2,{x:-1.7},true]];
let i=0;for(const [a,t,o,l] of shots){const [u,ms]=await p.evaluate(([a,t,o,l])=>go(a,t,o,l),[a,t,o,l]);console.log(a,ms|0);fs.writeFileSync(`o${i++}.png`,Buffer.from(u.split(',')[1],'base64'))}
await b.close();
