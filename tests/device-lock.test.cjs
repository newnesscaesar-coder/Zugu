// Regression tests for the actual app-extras.js with a simulated Android bridge,
// a minimal DOM and a controlled clock. Run: node --test tests/device-lock.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../app-extras.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../app-extras.css'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');

function harness({ native = true, header = true, configured = true, savedStorage, fresh = false, lockFeature = true } = {}) {
  const nodes = new Map(), domEvents = new Map(), nativeEvents = new Map();
  const storage = savedStorage || new Map(fresh ? [] : [['zrOnboardingComplete','yes'], ['zrCustomerTermsVersion','1.0|08/12/2026']]);
  const dialogs = [], pending = [], timers = new Map();
  let time = 100000, nextTimer = 1, authCalls = 0, exits = 0, authPages = 0, bookings = 0, observed = null;
  function element(tag = 'div') {
    const classes = new Set();
    const node = {
      tagName: tag.toUpperCase(), children: [], dataset: {}, className: '', inert: false, disabled: false,
      classList: {add: (...names)=>names.forEach(n=>classes.add(n)), remove:(...names)=>names.forEach(n=>classes.delete(n)), contains:n=>classes.has(n)},
      setAttribute(){}, getAttribute(){},
      appendChild(child){ child.parentNode=this; this.children.push(child); if(child.id) nodes.set(child.id,child); },
      remove(){ if(this.id)nodes.delete(this.id); if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this); if(this.id==='zrDeviceLockScreen'){nodes.delete('zrUnlockButton');nodes.delete('zrLockMessage');} },
      querySelector(sel){ return sel==='button' && this.id==='zrDeviceLockScreen'?nodes.get('zrUnlockButton'):null; },
      querySelectorAll(){return [];}, addEventListener(){}, focus(){},
      contains(child){return child===this || (this.id==='zrDeviceLockScreen' && ['zrUnlockButton','zrLockMessage'].includes(child?.id)); },
      dispatchEvent(){}, close(){this.open=false;},
    };
    Object.defineProperty(node,'innerHTML',{get(){return this.markup||'';},set(value){
      this.markup=value;
      if(this.id==='app' && value.includes('id="zrAcceptTerms"')){
        const checkbox=element('input'); checkbox.id='zrAcceptTerms'; nodes.set(checkbox.id,checkbox);
      }
      if(this.id==='zrDeviceLockScreen'){
        const button=element('button'), msg=element('p');
        button.id='zrUnlockButton'; msg.id='zrLockMessage';
        nodes.set(button.id,button);nodes.set(msg.id,msg);
      }
    }});
    return node;
  }
  const body=element('body'), root=element('html'), app=element('main'), splash=element();
  app.id='app';splash.id='zrLaunchScreen';body.appendChild(app);body.appendChild(splash);
  const doc={
    body, documentElement:root, hidden:false,
    getElementById:id=>nodes.get(id)||null,
    createElement:element,
    querySelector:s=>s.startsWith('#')?nodes.get(s.slice(1))||null:null,
    querySelectorAll:s=>s==='dialog[open]'?dialogs.filter(d=>d.open):[],
    addEventListener(name,fn){if(!domEvents.has(name))domEvents.set(name,[]);domEvents.get(name).push(fn);},
  };
  const bridge={isNativePlatform:()=>native,PluginHeaders:header?[{name:'BiometricAuthNative',methods:[{name:'internalAuthenticate'}]}]:[]};
  const ctx={
    document:doc, Capacitor:bridge, user:null, esc:s=>String(s||''), __zrAuthReady:true, __ZR_OFFLINE_SCREEN_BOUND__:true,
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    Date:class extends Date{static now(){return time;}},
    authPage(){authPages++;app.innerHTML='SIGN IN';}, home(){app.innerHTML='HOME';}, startBooking(){bookings++;},
    navigator:{onLine:true}, setTimeout(fn,delay){const id=nextTimer++;timers.set(id,{fn,at:time+Number(delay)});return id;},
    clearTimeout:id=>timers.delete(id),setInterval(){return 0;},clearInterval(){},
    addEventListener(){},console,Event:class{constructor(type,opts){this.type=type;this.cancelable=opts?.cancelable;}},
    MutationObserver:class{constructor(fn){observed=fn;}observe(){} disconnect(){observed=null;}},
    ZRAuth:{Capacitor:bridge,App:{addListener(name,fn){nativeEvents.set(name,fn);},exitApp(){exits++;}},SplashScreen:{hide:async()=>{}},
      BiometricAuth:{checkBiometry:async()=>({isAvailable:configured,deviceIsSecure:configured}),authenticate:opts=>{authCalls++;assert.equal(opts.allowDeviceCredential,true);return new Promise((resolve,reject)=>pending.push({resolve,reject}));}}},
  };
  ctx.window=ctx;
  vm.createContext(ctx);
  // Keep the old opt-in test path exercising restoration, while disabled-mode
  // assertions below execute the actual shipped source with no modification.
  const testedSource=lockFeature?source.replace('var customerAppLockAvailable = false;','var customerAppLockAvailable = true;'):source;
  vm.runInContext(testedSource,ctx);
  async function flush(){for(let i=0;i<8;i++)await Promise.resolve();}
  async function advance(ms){
    const end=time+ms;
    while(true){
      const next=[...timers.entries()].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];
      if(!next)break;
      const [id,t]=next;timers.delete(id);time=t.at;t.fn();await flush();
    }
    time=end;await flush();
  }
  function event(type,target=app){
    const e={target,isTrusted:true,cancelable:true,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;}};
    (domEvents.get(type)||[]).forEach(fn=>fn(e));return e;
  }
  function locked(){
    assert.equal(ctx.isZuguRideLocked(),true);
    assert.equal(app.inert,true);
    assert.equal(root.classList.contains('zr-device-locked'),true);
    assert.ok(nodes.get('zrDeviceLockScreen'));
  }
  function unlocked(){
    assert.equal(ctx.isZuguRideLocked(),false);
    assert.equal(app.inert,false);
    assert.equal(root.classList.contains('zr-device-locked'),false);
    assert.equal(nodes.has('zrDeviceLockScreen'),false);
  }
  return {ctx,app,root,nodes,locked,unlocked,advance,flush,event,bridge,dialogs,storage,
    notify:()=>observed?.(),newDialog(){const d=element('dialog');d.open=true;dialogs.push(d);return d;},
    nativeEvent:(type,value)=>nativeEvents.get(type)?.(value),
    cancel:async()=>{pending.shift().reject(new Error('cancelled'));await flush();},
    accept:async()=>{pending.shift().resolve();await flush();},
    calls:()=>authCalls,exits:()=>exits,authPages:()=>authPages,bookings:()=>bookings};
}

test('fresh installation is unlocked through onboarding, terms, sign-in and background inactivity',async()=>{
  const h=harness({fresh:true});
  h.unlocked();
  await h.advance(1600);
  h.unlocked();assert.equal(h.calls(),0);
  assert.match(h.app.innerHTML,/zr-onboarding/);
  h.ctx.finishZuguOnboarding(false);
  assert.match(h.app.innerHTML,/zrAcceptTerms/);
  h.nodes.get('zrAcceptTerms').checked=true;
  h.ctx.acceptZuguTerms();
  assert.equal(h.authPages(),1);
  await h.advance(240000);h.unlocked();assert.equal(h.calls(),0);
  h.nativeEvent('appStateChange',{isActive:false});await h.advance(240000);
  h.nativeEvent('appStateChange',{isActive:true});h.unlocked();assert.equal(h.calls(),0);
  assert.equal(h.storage.get('zrDeviceLockSetupState'),'pending');
  const reopened=harness({savedStorage:h.storage});
  await reopened.advance(1600);reopened.unlocked();assert.equal(reopened.calls(),0);
  assert.equal(reopened.authPages(),1);
});
test('first completed account arms the timer without prompting, and subsequent launches are protected',async()=>{
  const h=harness({fresh:true});await h.advance(1600);
  h.ctx.finishZuguOnboarding(false);
  h.nodes.get('zrAcceptTerms').checked=true;h.ctx.acceptZuguTerms();
  h.ctx.user={uid:'new-user',displayName:'New rider'};
  h.ctx.zuguAccountPhoneUid='new-user';h.ctx.zuguAccountPhone='+256772123456';
  h.ctx.home();
  assert.match(h.app.innerHTML,/zr-dashboard/);
  h.unlocked();assert.equal(h.calls(),0);
  assert.equal(h.storage.get('zrDeviceLockSetupState'),'complete');
  await h.advance(119999);h.unlocked();
  await h.advance(1);h.locked();assert.equal(h.calls(),1);
  await h.cancel();h.locked();
  const reopened=harness({savedStorage:h.storage});
  await reopened.advance(1600);reopened.locked();assert.equal(reopened.calls(),1);
});
test('launch, Firebase redraw, Back, outside tap, notification and modal cannot bypass cancelled authentication',async()=>{
  const h=harness();
  assert.equal(h.ctx.isZuguRideLocked(),true);
  assert.equal(h.app.inert,true);
  h.ctx.home();h.ctx.authPage();
  assert.equal(h.authPages(),0);
  await h.advance(1600);h.locked();assert.equal(h.calls(),1);
  h.nativeEvent('backButton',{});h.nativeEvent('backButton',{});assert.equal(h.exits(),0);
  await h.cancel();h.locked();
  assert.match(h.nodes.get('zrLockMessage').textContent,/not completed/);
  const click=h.event('click');assert.ok(click.prevented&&click.stopped);
  h.ctx.home();h.ctx.authPage();h.ctx.showZuguPage('Wallet');h.ctx.openZuguService('Ride');h.ctx.startBooking('ride');h.ctx.openZuguNotificationByKey('update');
  assert.equal(h.bookings(),0);assert.equal(h.authPages(),0);
  h.app.innerHTML='late Firebase or map redraw';h.locked();
  const dlg=h.newDialog();h.notify();assert.equal(dlg.open,false);
  h.ctx.unlockZuguRide();h.ctx.unlockZuguRide();await h.flush();assert.equal(h.calls(),2);
  h.nativeEvent('appStateChange',{isActive:false});h.nativeEvent('appStateChange',{isActive:true});
  await h.cancel();h.locked();assert.equal(h.calls(),2);
  h.ctx.unlockZuguRide();await h.flush();await h.accept();h.unlocked();assert.equal(h.authPages(),1);
});
test('two-minute foreground inactivity timer resets with trusted interaction',async()=>{
  const h=harness();await h.advance(1600);await h.accept();h.unlocked();
  await h.advance(110000);h.event('pointerdown');await h.advance(119999);h.unlocked();
  await h.advance(1);h.locked();assert.equal(h.calls(),2);
  await h.cancel();h.locked();
});
test('background inactivity locks before returning, including when prompt is cancelled',async()=>{
  const h=harness();await h.advance(1600);await h.accept();h.unlocked();
  h.nativeEvent('appStateChange',{isActive:false});await h.advance(119000);h.nativeEvent('appStateChange',{isActive:true});h.unlocked();
  h.event('pointerdown');h.nativeEvent('appStateChange',{isActive:false});await h.advance(120000);h.nativeEvent('appStateChange',{isActive:true});await h.flush();h.locked();
  await h.cancel();h.locked();h.nativeEvent('backButton',{});h.locked();
});
test('missing real native method or device security fails closed',async()=>{
  const missing=harness({header:false});await missing.advance(1600);missing.locked();assert.equal(missing.calls(),0);assert.match(missing.nodes.get('zrLockMessage').textContent,/unavailable/);
  const unsecured=harness({configured:false});await unsecured.advance(1600);unsecured.locked();assert.equal(unsecured.calls(),0);assert.match(unsecured.nodes.get('zrLockMessage').textContent,/Set up a PIN/);
});
test('a normal web preview still launches without native device authentication',async()=>{
  const h=harness({native:false});await h.advance(1600);h.unlocked();assert.equal(h.calls(),0);assert.equal(h.authPages(),1);
});
test('locked content is independent of app DOM and other overlays; all four order handlers check the gate',()=>{
  assert.match(css,/html\.zr-device-locked body > :not\(#zrDeviceLockScreen\):not\(#zrLaunchScreen\):not\(\.zr-privacy-cover\)\s*\{\s*display: none !important/);
  for(const service of ['Ride','Rent','Delivery','Transport']){
    assert.match(html,new RegExp('async function request'+service+'\\(\\)\\{\\s*if\\(window\\.isZuguRideLocked\\?\\.\\(\\)\\)return;'));
  }
  // Immediate ride/delivery submission no longer uses a WhatsApp/contact handoff.
  // The direct dispatch flow checks the authenticated account, lock, and same screen
  // before requesting and again while waiting for a server-confirmed result.
  assert.equal((html.match(/await bookingContactPhone\(\);if\(!phone\|\|window\.isZuguRideLocked\?\.\(\)\)return;/g)||[]).length,1);
  assert.match(html,/const active=\(\)=>d\.open&&button\.isConnected&&user\?\.uid===bookingUid&&!window\.isZuguRideLocked\?\.\(\)/);
  assert.match(html,/await window\.ZuguDispatch\.search\(db,bookingUser,input,\{active\}\)/);
  assert.equal(fs.readFileSync(path.join(__dirname,'../www/app-extras.js'),'utf8'),source);
  assert.equal(fs.readFileSync(path.join(__dirname,'../www/index.html'),'utf8'),html);
});


test('shipped customer release ignores old lock marker and never prompts on launch or after foreground/background inactivity',async()=>{
  assert.match(source,/var customerAppLockAvailable = false;/);
  const saved=new Map([['zrOnboardingComplete','yes'],['zrCustomerTermsVersion','1.0|08/12/2026'],['zrDeviceLockSetupState','complete']]);
  const h=harness({savedStorage:saved,lockFeature:false});
  await h.advance(1600);h.unlocked();assert.equal(h.calls(),0);assert.equal(h.authPages(),1);
  await h.advance(600000);h.unlocked();assert.equal(h.calls(),0);
  assert.ok(!h.event('click').prevented);
  h.nativeEvent('appStateChange',{isActive:false});await h.advance(600000);
  h.nativeEvent('appStateChange',{isActive:true});h.unlocked();assert.equal(h.calls(),0);
  assert.ok(!h.root.classList.contains('zr-device-covered'));
  h.ctx.lockZuguRide();h.ctx.unlockZuguRide();h.unlocked();assert.equal(h.calls(),0);
  h.ctx.showZuguPage('Security');
  assert.match(h.app.innerHTML,/Account safety/);
  assert.doesNotMatch(h.app.innerHTML,/Lock ZuguRide now|2 minutes of inactivity/);
  assert.equal(saved.get('zrDeviceLockSetupState'),'complete');
});
test('shipped customer release preserves onboarding, consent, sign-in and contact verification without arming app lock',async()=>{
  const h=harness({fresh:true,lockFeature:false});await h.advance(1600);
  h.unlocked();assert.match(h.app.innerHTML,/zr-onboarding/);
  h.ctx.finishZuguOnboarding(false);assert.match(h.app.innerHTML,/zrAcceptTerms/);
  h.ctx.acceptZuguTerms();assert.equal(h.authPages(),0);
  h.nodes.get('zrAcceptTerms').checked=true;h.ctx.acceptZuguTerms();assert.equal(h.authPages(),1);
  h.ctx.user={uid:'new-user',displayName:'Customer'};h.ctx.zuguAccountPhoneUid='new-user';h.ctx.zuguAccountPhone='+256772123456';
  h.ctx.home();assert.match(h.app.innerHTML,/zr-dashboard/);
  h.ctx.startBooking('ride');assert.equal(h.bookings(),1);
  await h.advance(600000);h.unlocked();assert.equal(h.calls(),0);
  assert.equal(h.storage.has('zrDeviceLockSetupState'),false);
});
