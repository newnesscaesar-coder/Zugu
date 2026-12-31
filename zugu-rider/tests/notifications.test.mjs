import {test} from 'node:test';
import assert from 'node:assert/strict';
import {notificationRequest,matchingOffer,firstNotification,localOfferNotification,notificationId,createNotificationPermissionRequest} from '../www/integrations/notifications.mjs';
const id='00000000-0000-4000-8000-000000000001';
test('tap notification requires real matching assigned active booking',()=>{
 assert.equal(notificationRequest({type:'booking-offer',requestId:id}),id);
 assert.equal(notificationRequest({type:'other',requestId:id}),null);
 assert.equal(notificationRequest({type:'booking-offer',requestId:'arbitrary'}),null);
 const job={requestId:id,assignedRiderUid:'rider',status:'offered'};
 assert.ok(matchingOffer(id,job,'rider'));
 assert.ok(!matchingOffer(id,job,'stranger'));
 assert.ok(!matchingOffer(id,{...job,status:'cancelled'},'rider'));
});
test('foreground notification is generic, stable and deduplicated per rider',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 assert.ok(firstNotification(storage,'rider',id));assert.ok(!firstNotification(storage,'rider',id));assert.ok(firstNotification(storage,'other',id));
 const n=localOfferNotification(id);assert.equal(n.id,notificationId(id));assert.equal(n.extra.requestId,id);assert.equal(n.channelId,'zugu-bookings');assert.ok(n.id>0);
 assert.deepEqual(Object.keys(n.extra).sort(),['requestId','type']);
});

function fixture(state='prompt',answer='granted',saved=new Map()){
 let calls=0;
 const storage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
 const push={checkPermissions:async()=>({receive:state}),requestPermissions:async()=>{calls++;state=answer;return {receive:state}}};
 return {push,storage,saved,calls:()=>calls,setState:v=>state=v};
}
test('first launch requests once, including concurrent calls and subsequent launches',async()=>{
 const f=fixture();
 const request=createNotificationPermissionRequest(f.push,f.storage);
 await Promise.all([request(),request(),request()]);
 assert.equal(f.calls(),1);
 f.setState('prompt');
 await createNotificationPermissionRequest(f.push,f.storage)();
 assert.equal(f.calls(),1);
});
test('denial or dismissal will never re-prompt; Android settings can grant later',async()=>{
 for(const answer of ['denied','prompt']){
  const f=fixture('prompt',answer);
  await createNotificationPermissionRequest(f.push,f.storage)();
  await createNotificationPermissionRequest(f.push,f.storage)();
  assert.equal(f.calls(),1);
  f.setState('granted');
  assert.equal((await f.push.checkPermissions()).receive,'granted');
  await createNotificationPermissionRequest(f.push,f.storage)();
  assert.equal(f.calls(),1);
 }
});
test('existing permission decisions are left unchanged',async()=>{
 for(const state of ['denied','prompt-with-rationale','granted']){
  const f=fixture(state);
  assert.equal((await createNotificationPermissionRequest(f.push,f.storage)()).receive,state);
  assert.equal(f.calls(),0);
  f.setState('prompt');
  await createNotificationPermissionRequest(f.push,f.storage)();
  assert.equal(f.calls(),0);
 }
});
test('permission marker is saved before asking and a storage failure does not re-prompt',async()=>{
 const f=fixture();let sawMarker=false;
 f.push.requestPermissions=async()=>{sawMarker=f.saved.get('zugu-notification-permission-requested-v1')==='1';return {receive:'granted'}};
 await createNotificationPermissionRequest(f.push,f.storage)();
 assert.ok(sawMarker);
 const broken=fixture();
 await assert.rejects(createNotificationPermissionRequest(broken.push,{getItem:()=>null,setItem:()=>{throw Error('storage unavailable')}})());
 assert.equal(broken.calls(),0);
});
