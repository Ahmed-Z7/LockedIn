import base from '../../vite.config.ts';
import react from '@vitejs/plugin-react';
import tw from '@tailwindcss/vite';
const shim=`<script>try{localStorage.setItem('lockedin-onboarding-seen','1')}catch(e){const m={'lockedin-onboarding-seen':'1'};Object.defineProperty(window,'localStorage',{value:{getItem:k=>k in m?m[k]:null,setItem:(k,v)=>{m[k]=String(v)},removeItem:k=>{delete m[k]}}})}</script>`;
export default {...base, base:'./', plugins:[{name:'one-address',enforce:'pre',
 transform(code,id){ if(id.endsWith('client/src/App.tsx')) return code.replace('import { Route, Switch } from "wouter";','import { Route, Switch, Router as Place } from "wouter";\nimport { memoryLocation } from "wouter/memory-location";\nconst place = memoryLocation({ path: "/" });').replace('<FirstVisit>','<>').replace('</FirstVisit>','</>').replace('<Router />','<Place hook={place.hook}><Router /></Place>');
  if(/client\/src\/.*tsx$/.test(id)) return code.replaceAll('"/?onboarding"','"#"').replaceAll('"/images/','"./images/').replaceAll('"/video/','"./video/'); },
 transformIndexHtml:{order:'pre',handler:h=>h.replace(/<link rel="(icon|apple-touch-icon)"[^>]*>/g,'').replace('%VITE_APP_TITLE%','LockedIn main page').replace(/<script\s+defer[\s\S]*?<\/script>/,'').replace('<head>','<head>'+shim)}},react(),tw()],
 build:{outDir:'/home/claude/lockedin-landing',emptyOutDir:true,chunkSizeWarningLimit:9999,rollupOptions:{output:{inlineDynamicImports:true}}}};
