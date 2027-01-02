import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readdir,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {createVault,createOnboardingServer,NAMES,validateReview,servicesFor} from './onboarding-api.mjs';
const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lHEAAAAASUVORK5CYII=','base64');
const admin={uid:'admin-uid',email:'admin@example.test',email_verified:true,firebase:{sign_in_provider:'google.com'}};
const user={uid:'rider-uid',email:'rider@example.test',email_verified:true};
const other={uid:'unrelated',email:'other@example.test',email_verified:true};
const fields={fullName:'Synthetic Rider',phone:'+256700000001',vehicleType:'boda',registrationNumber:'TEST 001',consent:true,consentVersion:'rider-documents-v1'};
const tokenMap={admin,user,other,spoof:{...other,email:admin.email,email_verified:true,firebase:admin.firebase},unverified:{...user,email_verified:false},nonGoogle:{...admin,firebase:{sign_in_provider:'password'}}};
function fakeDb(){
 const apps=new Map(),riders=new Map(),logs=[];
 return {apps,riders,logs,
  load:async uid=>apps.get(uid)||null,
  start:async d=>{apps.set(d.uid,d);return d},
  submit:async(uid,gen)=>{assert.equal(apps.get(uid).submissionId,gen);apps.get(uid).status='pending'},
  overview:async()=>({applications:[...apps.values()],riders:[...riders.values()]}),
  audit:async(...x)=>logs.push(x),
  review:async(actor,uid,request)=>{const a=apps.get(uid);validateReview(a,request,actor,uid,riders.get(uid));a.status=request.next;if(request.next!=='rejected')riders.set(uid,{approved:request.next==='approved',offerId:'',services:servicesFor(a.vehicleType)})},
  history:async()=>[]
 }
}
async function fixture(t,enabled=true){
 const root=await mkdtemp(path.join(tmpdir(),'zugu-onboarding-')),key=randomBytes(32),vault=await createVault({root,key,minFreeBytes:0}),db=fakeDb();
 const server=createOnboardingServer({verify:async token=>{if(!tokenMap[token])throw Error('unauthenticated');return tokenMap[token]},db,vault,adminUid:admin.uid,adminEmail:admin.email,origins:['https://zuguride.com'],enabled});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await rm(root,{recursive:true,force:true})});
 const base='http://127.0.0.1:'+server.address().port+'/api/rider-onboarding/v1';
 const req=(token,route,method='GET',body,extra={})=>fetch(base+route,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':Buffer.isBuffer(body)?'image/png':'application/json'}:{}),...extra},body:Buffer.isBuffer(body)?body:body?JSON.stringify(body):undefined});
 return {req,root,db};
}
test('private document API enforces authorization, complete submissions, review and encryption',async t=>{
 const {req,root,db}=await fixture(t);
 assert.equal((await req(null,'/me')).status,401);
 assert.equal((await req('user','/admin/overview')).status,403);
 assert.equal((await req('spoof','/admin/session')).status,403);
 assert.equal((await req('nonGoogle','/admin/session')).status,403);
 assert.equal((await req('admin','/admin/session')).status,200);
 assert.equal((await req('user','/me/draft','POST',{...fields,consent:false})).status,400);
 assert.equal((await req('unverified','/me/draft','POST',fields)).status,403);
 const start=await req('user','/me/draft','POST',fields);assert.equal(start.status,201);const {submissionId}=await start.json();
 assert.equal((await req('other','/me/documents/'+submissionId+'/id-front','PUT',pixel)).status,409);
 assert.equal((await req('user','/me/documents/'+submissionId+'/id-front','PUT',Buffer.from('not an image'))).status,415);
 assert.equal((await req('user','/me/submit','POST',{submissionId})).status,404);
 for(const n of NAMES)assert.equal((await req('user','/me/documents/'+submissionId+'/'+n,'PUT',pixel)).status,200);
 const hashDir=(await readdir(root))[0],cipher=await readFile(path.join(root,hashDir,submissionId,'id-front.enc'));assert.ok(!cipher.includes(pixel));assert.ok(!cipher.equals(pixel));
 const docRoute='/admin/applications/'+user.uid+'/'+submissionId+'/documents/id-front';
 assert.equal((await req('admin',docRoute)).status,404);
 assert.equal((await req('user','/me/submit','POST',{submissionId})).status,200);
 assert.equal((await req('user','/me/documents/'+submissionId+'/id-back','PUT',pixel)).status,409);
 assert.equal((await req('other',docRoute)).status,403);
 const viewed=await req('admin',docRoute);assert.equal(viewed.status,200);assert.equal(viewed.headers.get('cache-control'),'no-store, private, max-age=0');assert.deepEqual(Buffer.from(await viewed.arrayBuffer()),pixel);assert.equal(db.logs.length,1);
 const review='/admin/applications/'+user.uid+'/review',approval={submissionId,currentStatus:'pending',next:'approved',reason:'',verified:true};
 assert.equal((await req('user',review,'POST',approval)).status,403);
 assert.equal((await req('admin',review,'POST',{...approval,verified:false})).status,400);
 assert.equal((await req('admin',review,'POST',approval)).status,200);assert.equal(db.riders.get(user.uid).approved,true);
 db.riders.get(user.uid).offerId='active-booking';
 assert.equal((await req('admin',review,'POST',{...approval,currentStatus:'approved',next:'suspended',reason:'synthetic test'})).status,409);
 assert.equal((await req('user','/me','GET',undefined,{Origin:'https://malicious.example'})).status,403);
});
test('disabled deployment verifies admin but refuses any actual document intake',async t=>{
 const {req}=await fixture(t,false);
 assert.equal((await req(null,'/health')).status,200);
 assert.equal((await req('admin','/admin/session')).status,200);
 assert.equal((await req('user','/me/draft','POST',fields)).status,503);
});
test('self approval is explicitly denied',()=>assert.throws(()=>validateReview({submissionId:'test',status:'pending'},{submissionId:'test',currentStatus:'pending',next:'approved',verified:true},'same','same',null),/own application/));
