import {createServer} from 'node:http';
import {createCipheriv,createDecipheriv,createHash,randomBytes,randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile,link,unlink,statfs,lstat} from 'node:fs/promises';
import path from 'node:path';

export const NAMES=['id-front','id-back','licence','profile','vehicle-front','vehicle-back','insurance'];
export const MAX=5*1024*1024;
const VEHICLES=['boda','electric-boda','standard','xl','premium','tukutuku','pickup','van','light-truck','medium-truck','large-truck'];
const TYPES=['image/jpeg','image/png','image/webp'];
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const UID=/^[A-Za-z0-9_-]{1,128}$/;
export class ApiError extends Error {constructor(status,message){super(message);this.status=status}}
const reject=(status,message)=>{throw new ApiError(status,message)};
const validId=id=>typeof id==='string'&&UID.test(id);
const validGeneration=id=>typeof id==='string'&&UUID.test(id);
const sha=s=>createHash('sha256').update(s).digest('hex');
const AAD=(uid,gen,name,mime)=>Buffer.from(JSON.stringify([uid,gen,name,mime]));
function imageType(body){
 if(body.length>=4&&body[0]===255&&body[1]===216&&body[2]===255&&body.at(-2)===255&&body.at(-1)===217)return TYPES[0];
 if(body.length>=20&&body.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&body.subarray(-8,-4).toString()==='IEND')return TYPES[1];
 if(body.length>=16&&body.subarray(0,4).toString()==='RIFF'&&body.subarray(8,12).toString()==='WEBP'&&body.readUInt32LE(4)+8===body.length)return TYPES[2];
 return null;
}
export async function createVault({root,key,minFreeBytes=10*1024**3}){
 if(!path.isAbsolute(root)||!Buffer.isBuffer(key)||key.length!==32)throw Error('Private storage configuration is invalid');
 await mkdir(root,{recursive:true,mode:0o700});
 const st=await lstat(root);if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077))throw Error('Storage must be a private directory with mode 0700');
 const location=(uid,gen,name)=>{
  if(!validId(uid)||!validGeneration(gen)||!NAMES.includes(name))reject(400,'Invalid document reference.');
  return path.join(root,sha(uid),gen,name+'.enc');
 };
 async function get(uid,gen,name){
  let bytes;try{bytes=await readFile(location(uid,gen,name))}catch(e){if(e.code==='ENOENT')reject(404,'Document unavailable.');throw e;}
  if(bytes.length<31||bytes.length>MAX+29||!TYPES[bytes[0]])reject(500,'Document could not be verified.');
  const mime=TYPES[bytes[0]],decipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(1,13));
  decipher.setAAD(AAD(uid,gen,name,mime));decipher.setAuthTag(bytes.subarray(13,29));
  let body;try{body=Buffer.concat([decipher.update(bytes.subarray(29)),decipher.final()])}catch{reject(500,'Document could not be verified.')}
  return {body,mime};
 }
 async function put(uid,gen,name,mime,body){
  const f=location(uid,gen,name);
  if(!Buffer.isBuffer(body)||body.length>MAX||imageType(body)!==mime||!TYPES.includes(mime))reject(415,'Choose a valid JPEG, PNG or WebP image.');
  const disk=await statfs(root);if(disk.bavail*disk.bsize<minFreeBytes+MAX)reject(507,'Document storage temporarily unavailable.');
  await mkdir(path.dirname(f),{recursive:true,mode:0o700});
  const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,nonce);
  cipher.setAAD(AAD(uid,gen,name,mime));
  const ciphertext=Buffer.concat([cipher.update(body),cipher.final()]);
  const payload=Buffer.concat([Buffer.from([TYPES.indexOf(mime)]),nonce,cipher.getAuthTag(),ciphertext]);
  const tmp=f+'.'+randomUUID()+'.tmp';
  await writeFile(tmp,payload,{flag:'wx',mode:0o600});
  try{await link(tmp,f)}catch(e){
   if(e.code!=='EEXIST')throw e;
   const prev=await get(uid,gen,name);if(prev.mime!==mime||!prev.body.equals(body))reject(409,'This document is already uploaded. Start a new draft to replace it.');
  }finally{await unlink(tmp).catch(()=>{})}
 }
 async function assertComplete(uid,gen){for(const n of NAMES)await get(uid,gen,n);}
 return {put,get,assertComplete};
}
function validApplication(fields,user){
 if(fields?.consent!==true||fields?.consentVersion!=='rider-documents-v1')reject(400,'Document consent is required.');
 if(!user.email||user.email_verified!==true)reject(403,'Verify your account email before registering.');
 const fullName=typeof fields.fullName==='string'?fields.fullName.trim():'';
 const phone=typeof fields.phone==='string'?fields.phone.trim():'';
 const registrationNumber=typeof fields.registrationNumber==='string'?fields.registrationNumber.trim().toUpperCase():'';
 if(fullName.length<2||fullName.length>120||!/^\+[1-9][0-9]{7,14}$/.test(phone)||!registrationNumber||registrationNumber.length>30||!VEHICLES.includes(fields.vehicleType))reject(400,'Check your name, phone number and vehicle details.');
 return {uid:user.uid,fullName,phone,email:user.email,vehicleType:fields.vehicleType,registrationNumber,consentVersion:fields.consentVersion,status:'draft',submissionId:randomUUID()};
}
function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
async function readBody(req,limit){
 const len=Number(req.headers['content-length']);if(Number.isFinite(len)&&len>limit)reject(413,'Request too large.');
 const chunks=[];let bytes=0;
 for await(const chunk of req){bytes+=chunk.length;if(bytes>limit)reject(413,'Request too large.');chunks.push(chunk)}
 return Buffer.concat(chunks);
}
async function input(req){if(req.headers['content-type']?.split(';')[0]!=='application/json')reject(415,'JSON required.');try{return JSON.parse((await readBody(req,16*1024)).toString('utf8'))}catch(e){if(e instanceof ApiError)throw e;reject(400,'Invalid request.')}}
const noStore={'Cache-Control':'no-store, private, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-site','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"};
const allowedTransitions={pending:['approved','rejected'],approved:['suspended'],suspended:['approved']};
export function validateReview(current,request,adminUid,targetUid,rider){
 if(adminUid===targetUid)reject(403,'You cannot review your own application.');
 if(!current||current.submissionId!==request.submissionId||current.status!==request.currentStatus||!allowedTransitions[current.status]?.includes(request.next))reject(409,'Application changed. Refresh.');
 const reason=typeof request.reason==='string'?request.reason.trim():'';
 if(reason.length>500||(request.next!=='approved'&&!reason))reject(400,'Review reason required (maximum 500 characters).');
 if(request.next==='approved'&&request.verified!==true)reject(400,'Verify every document before approval.');
 if(request.next!=='rejected'&&rider?.offerId)reject(409,'Finish or cancel the current booking before changing account status.');
 return reason;
}
export const servicesFor=v=>['boda','electric-boda'].includes(v)?['ride:boda','deliver:boda']:['standard','xl','premium'].includes(v)?['ride:'+v]:['deliver:'+v];
export function createOnboardingServer({verify,db,vault,adminUid,adminEmail,origins,enabled=false}){
 if(!validId(adminUid)||!adminEmail)throw Error('Verified administrator account must be configured.');
 const busy=new Set(),rates=new Map();let active=0;
 const isAdmin=u=>u.uid===adminUid&&u.email?.toLowerCase()===adminEmail.toLowerCase()&&u.email_verified===true&&u.firebase?.sign_in_provider==='google.com';
 const rate=(key,max,windowMs)=>{const now=Date.now();if(rates.size>10000)for(const [k,x] of rates)if(x.until<=now)rates.delete(k);const row=rates.get(key);if(!row||row.until<=now){if(rates.size>=20000)reject(429,'Try again later.');rates.set(key,{count:1,until:now+windowMs});return}if(++row.count>max)reject(429,'Try again later.')};
 const locked=async(uid,fn)=>{if(busy.has(uid))reject(409,'Another application operation is running.');busy.add(uid);try{return await fn()}finally{busy.delete(uid)}};
 const server=createServer(async(req,res)=>{
  for(const [k,v] of Object.entries(noStore))res.setHeader(k,v);
  const origin=req.headers.origin;if(origin){if(!origins.includes(origin))return json(res,403,{error:'Origin not permitted.'});res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');res.setHeader('Access-Control-Allow-Methods','GET, POST, PUT, OPTIONS');res.setHeader('Cross-Origin-Resource-Policy','cross-origin');}
  if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
  let url;try{url=new URL(req.url,'http://localhost')}catch{return json(res,400,{error:'Invalid request.'})}
  const prefix='/api/rider-onboarding/v1';if(!url.pathname.startsWith(prefix+'/'))return json(res,404,{error:'Not found.'});
  const route=url.pathname.slice(prefix.length);
  if(route==='/health'&&req.method==='GET')return json(res,200,{service:'rider-onboarding',acceptingApplications:enabled});
  if(active>=12)return json(res,503,{error:'Service busy.'});active++;
  try{
   const token=/^Bearer ([A-Za-z0-9_.-]{1,8192})$/.exec(req.headers.authorization||'')?.[1];if(!token)reject(401,'Sign in to continue.');
   rate('ip:'+req.socket.remoteAddress,300,60000);
   let user;try{user=await verify(token)}catch{reject(401,'Sign in again to continue.')}
   if(!validId(user?.uid))reject(401,'Invalid account.');rate('uid:'+user.uid,120,60000);
   if(route.startsWith('/admin/')){
    if(!isAdmin(user))reject(403,'Administrator access required.');
    if(route==='/admin/session'&&req.method==='GET')return json(res,200,{authorized:true});
    if(route==='/admin/overview'&&req.method==='GET')return json(res,200,await db.overview());
    let m=/^\/admin\/applications\/([A-Za-z0-9_-]{1,128})\/([a-f0-9-]{36})\/documents\/([a-z-]+)$/.exec(route);
    if(m&&req.method==='GET'){
     const [,uid,gen,name]=m,a=await db.load(uid);if(!a||a.submissionId!==gen||!['pending','approved','rejected','suspended'].includes(a.status))reject(404,'Document unavailable.');
     const doc=await vault.get(uid,gen,name);await db.audit(user.uid,uid,'document-view',name);res.writeHead(200,{'Content-Type':doc.mime,'Content-Length':doc.body.length,'Content-Disposition':'inline'});return res.end(doc.body);
    }
    m=/^\/admin\/applications\/([A-Za-z0-9_-]{1,128})\/review$/.exec(route);
    if(m&&req.method==='POST'){
     if(!enabled)reject(503,'Review is disabled during setup.');
     const uid=m[1],fields=await input(req);return await locked(uid,async()=>{const a=await db.load(uid);validateReview(a,fields,user.uid,uid,null);if(fields.next==='approved')await vault.assertComplete(uid,a.submissionId);await db.review(user.uid,uid,fields);return json(res,200,{ok:true})});
    }
    m=/^\/admin\/riders\/([A-Za-z0-9_-]{1,128})\/history$/.exec(route);
    if(m&&req.method==='GET')return json(res,200,{records:await db.history(m[1])});
    reject(404,'Not found.');
   }
   if(route==='/me'&&req.method==='GET')return json(res,200,{application:await db.load(user.uid)});
   if(!enabled)reject(503,'Registration is not accepting documents yet.');
   if(route==='/me/draft'&&req.method==='POST'){
    const data=validApplication(await input(req),user);return await locked(user.uid,async()=>{const a=await db.start(data);return json(res,201,{submissionId:a.submissionId})});
   }
   const m=/^\/me\/documents\/([a-f0-9-]{36})\/([a-z-]+)$/.exec(route);
   if(m&&req.method==='PUT'){
    const [,gen,name]=m;if(!NAMES.includes(name)||!validGeneration(gen))reject(400,'Invalid document.');
    return await locked(user.uid,async()=>{const a=await db.load(user.uid);if(a?.status!=='draft'||a.submissionId!==gen)reject(409,'Draft expired or already submitted.');const mime=req.headers['content-type']?.split(';')[0];await vault.put(user.uid,gen,name,mime,await readBody(req,MAX));return json(res,200,{ok:true})});
   }
   if(route==='/me/submit'&&req.method==='POST'){
    const {submissionId}=await input(req);return await locked(user.uid,async()=>{const a=await db.load(user.uid);if(a?.status!=='draft'||a.submissionId!==submissionId)reject(409,'Draft expired or already submitted.');await vault.assertComplete(user.uid,submissionId);await db.submit(user.uid,submissionId);return json(res,200,{ok:true})});
   }
   reject(404,'Not found.');
  }catch(e){if(!res.headersSent)json(res,e instanceof ApiError?e.status:500,{error:e instanceof ApiError?e.message:'Service temporarily unavailable.'});else res.destroy()}
  finally{active--}
 });
 server.requestTimeout=120000;server.headersTimeout=15000;
 return server;
}
