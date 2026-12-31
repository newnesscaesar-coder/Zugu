const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../app-extras.js'),'utf8');
const implementation=source.match(/  function createNotificationPermissionRequest\(push,storage\) \{[\s\S]*?\n  \}/)[0];
const createNotificationPermissionRequest=vm.runInNewContext('('+implementation+')');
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
test('notification UI does not contain permission buttons or promotional toggles',()=>{
 assert.doesNotMatch(source,/enableZuguPhoneNotices|setZuguPromoNotices|Enable phone alerts/);
 assert.equal((source.match(/requestPermissions\(/g)||[]).length,1);
 assert.match(source,/launchFinished = true;\n      void requestCustomerNotificationPermission/);
 assert.match(source,/if \(launchFinished\) void syncCustomerPhoneNotices/);
 assert.match(source,/if\(!existing.exists&&user\?\.uid===uid\)tx.set\(ref,\{enabled:true\}\)/);
});
