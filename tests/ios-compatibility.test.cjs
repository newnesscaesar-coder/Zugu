const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const script=fs.readFileSync(require('node:path').join(__dirname,'../ios-compatibility.js'),'utf8');
function load({platform='ios',ready=true,storeId='',permission='granted',credential={idToken:'token',nonce:'nonce'},latest='3.4.0'}={}){
  const nodes=new Map(), events=new Map(), calls=[];
  const doc={documentElement:{classList:{add:x=>calls.push(['class',x])}},getElementById:id=>{
    if(!nodes.has(id))nodes.set(id,{textContent:'',disabled:false,classList:{toggle:(...v)=>calls.push(['toggle',...v])}});return nodes.get(id);
  },addEventListener:(name,cb)=>events.set(name,cb)};
  const ctx={document:doc,Capacitor:{isNativePlatform:()=>platform!=='web',getPlatform:()=>platform,PluginHeaders:[{name:'FirebaseAuthentication'}]},ZR_IOS_BUILD:{nativeAuthReady:ready,appStoreId:storeId},
    ZRAuth:{
      Geolocation:{checkPermissions:async()=>({location:permission}),requestPermissions:async()=>{calls.push(['permission']);return {location:'granted'}},getCurrentPosition:async opts=>{calls.push(['location',opts]);return {coords:{latitude:1,longitude:2}}}},
      FirebaseAuthentication:{signInWithApple:async opts=>{calls.push(['apple',opts]);return {credential,user:{displayName:'Test'}}}},
      App:{getInfo:async()=>({id:'com.zuguride.app',version:'3.3.0',build:'3'})},
      CapacitorHttp:{get:async opts=>{calls.push(['lookup',opts]);return {status:200,data:{results:[{trackId:Number(storeId),bundleId:'com.zuguride.app',version:latest}]}}}},
      AppLauncher:{openUrl:async opts=>{calls.push(['launch',opts]);return {completed:true}}},
      LocalNotifications:{addListener:(type,cb)=>events.set(type,cb)}
    }, firebase:{auth:{OAuthProvider:class{constructor(provider){calls.push(['provider',provider])}credential(options){return options}}}},
    auth:{signInWithCredential:async cred=>{calls.push(['credential',cred]);return {user:{displayName:'Test'}}}},
    openZuguNotificationByKey:key=>calls.push(['notification',key])
  };
  ctx.window=ctx; vm.createContext(ctx);vm.runInContext(script,ctx);
  return {ctx,calls,nodes,doc,events};
}
test('Android stays on existing native paths',()=>{const {ctx,calls}=load({platform:'android'});assert.equal(ctx.isZuguIOS(),false);assert.equal(ctx.zuguGeolocation,undefined);assert.equal(ctx.checkZuguForUpdate,undefined);assert.equal(calls.length,0)});
test('Apple sign-in passes ID token and nonce to the existing Firebase web session',async()=>{
  const h=load();await h.ctx.zuguAppleSignIn();
  assert.equal(h.calls.find(c=>c[0]==='apple')[1].skipNativeAuth,true);
  assert.equal(h.calls.find(c=>c[0]==='credential')[1].rawNonce,'nonce');
  const missing=load({credential:{idToken:'token'}});await missing.ctx.zuguAppleSignIn();assert.ok(!missing.calls.some(c=>c[0]==='credential'));
  const unavailable=load({ready:false});await unavailable.ctx.zuguAppleSignIn();assert.match(unavailable.nodes.get('authMessage').textContent,/not configured/);
});
test('iOS geolocation requests permission only as needed and never fabricates a position',async()=>{
  const h=load({permission:'prompt'});const position=await new Promise((res,rej)=>h.ctx.zuguGeolocation().getCurrentPosition(res,rej,{enableHighAccuracy:true}));
  assert.equal(position.coords.latitude,1);assert.ok(h.calls.some(c=>c[0]==='permission'));
  const deny=load({permission:'denied'});const failure=await new Promise((res,rej)=>deny.ctx.zuguGeolocation().getCurrentPosition(rej,res));assert.equal(failure.code,1);assert.ok(!deny.calls.some(c=>c[0]==='location'));
});
test('unpublished build cannot download an APK or claim to be current',async()=>{
  const h=load();await h.ctx.checkZuguForUpdate();await h.ctx.downloadZuguUpdate();assert.match(h.nodes.get('zrUpdateStatus').textContent,/development build/);assert.ok(!h.calls.some(c=>c[0]==='lookup'||c[0]==='launch'));
});
test('published iOS update uses matching App Store bundle and version',async()=>{
  const h=load({storeId:'123456789'});await h.ctx.checkZuguForUpdate();assert.match(h.nodes.get('zrUpdateStatus').textContent,/new version/);
  await h.ctx.downloadZuguUpdate();assert.equal(h.calls.find(c=>c[0]==='launch')[1].url,'https://apps.apple.com/app/id123456789');
  const current=load({storeId:'123456789',latest:'3.2.9'});await current.ctx.checkZuguForUpdate();assert.match(current.nodes.get('zrUpdateStatus').textContent,/newer/);
});
test('iOS notification taps are delegated to the existing notification lock-aware handler',()=>{
  const h=load();h.events.get('DOMContentLoaded')();h.events.get('localNotificationActionPerformed')({notification:{extra:{key:'booking'}}});assert.equal(h.calls.find(c=>c[0]==='notification')[1],'booking');
});
