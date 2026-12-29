// Local preview static server. No accounts, secrets, payments or live dispatch.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../www/',import.meta.url)).replace(/\/$/,'');
const types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp'};
createServer(async(req,res)=>{
 try{
 const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const path=resolve(root,'.'+(p==='/'?'/index.html':p));
 if(!path.startsWith(root+sep))throw Error();
 const data=await readFile(path);
 res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});res.end(data);
 }catch{res.writeHead(404);res.end('Not found');}
}).listen(4174,'127.0.0.1',()=>console.log('Zugu Rider preview on port 4174'));
