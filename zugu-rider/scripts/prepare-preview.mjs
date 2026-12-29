// Demo-only pricing data plus public Firebase and Maps client config from this same project.
// Never copy signing secrets or server credentials into client files.
import {copyFile,mkdir,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../',import.meta.url);
await mkdir(new URL('www/demo/',root),{recursive:true});
await copyFile(new URL('server/pricing.json',root),new URL('www/demo/pricing.json',root));
await copyFile(new URL('server/engine.mjs',root),new URL('www/demo/engine.mjs',root));
let config={};
try {
 const source=await readFile(new URL('../../app-config.js',import.meta.url),'utf8');
 const ctx={window:{}};
 vm.runInNewContext(source,ctx,{timeout:1000});
 const input=ctx.window.ZR_CONFIG||{};
 const firebase={};
 for(const key of ['apiKey','authDomain','projectId','storageBucket','messagingSenderId','appId','measurementId'])if(typeof input.firebase?.[key]==='string')firebase[key]=input.firebase[key];
 config={firebase,googleMapsApiKey:typeof input.googleMapsApiKey==='string'?input.googleMapsApiKey:''};
} catch(e){console.log('Customer client configuration not present; live integrations disabled.')}
await mkdir(new URL('www/integrations/',root),{recursive:true});
await writeFile(new URL('www/integrations/config.js',root),'window.RIDER_CONFIG='+JSON.stringify(config)+';\n');
