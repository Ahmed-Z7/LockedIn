import { chromium } from 'playwright-core';
export const launch=()=>chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
export const watch=(p,tag)=>{p.on('pageerror',e=>console.log(tag,'ERR',e.message.slice(0,200)));p.on('console',m=>m.type()==='error'&&console.log(tag,'CON',m.text().slice(0,160)));p.on('requestfailed',r=>console.log(tag,'REQ',r.url().slice(0,100)));};
