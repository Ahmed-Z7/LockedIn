import { launch, watch } from './lib.mjs';
const b=await launch();
await Promise.all([[1366,768,'#solution'],[390,844,'#solution'],[1024,768,'#solution'],[1366,768,'']].map(async([w,h,u],i)=>{const c=await b.newContext({viewport:{width:w,height:h}});const p=await c.newPage();watch(p,u);await p.goto('http://localhost:4173/'+u);await p.waitForTimeout(14000);await p.screenshot({path:`/tmp/li/h-${i}.jpg`,type:'jpeg',quality:80,timeout:60000});}));
await b.close();
