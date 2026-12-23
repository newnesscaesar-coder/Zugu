const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','heavy-machinery.js'),'utf8');
const setup=(values={})=>{
  const window={isZuguRideLocked:()=>false,zuguAccountPhone:'0000000000'};
  let url='';
  window.ZRAuth={Capacitor:{isNativePlatform:()=>true},AppLauncher:{openUrl:async info=>{url=info.url;return {completed:true}}}};
  const when={value:'Now'},date={value:'',focus(){this.focused=true}},time={value:''},section={hidden:true},status={},submit={};
  let change,send;
  const form={isConnected:true,elements:{when,date,time},querySelector(selector){
    return {'[data-schedule]':section,'[data-schedule-mode]':{addEventListener(name,fn){change=fn}},'[role="status"]':status,'button[type="submit"]':submit}[selector];
  },reportValidity:()=>true,addEventListener(name,fn){if(name==='submit')send=fn}};
  const ctx={window,Date,console,FormData:function(){return Object.entries(values)}};
  vm.runInNewContext(source.replace('  window.zuguItemisedQuoteButton=', '  window.__test={scheduleFields,bindSchedule,preferredSchedule,bindRequest};\n  window.zuguItemisedQuoteButton='),ctx);
  return {api:window.__test,form,when,date,time,section,status,change:()=>change(),send:()=>send({preventDefault(){}}),url:()=>url};
};
test('Now and Schedule for later are visible choices and both date and time become required only for later',()=>{
  const h=setup();h.api.bindSchedule(h.form);
  assert.match(h.api.scheduleFields(),/type="radio" name="when" value="Now" checked/);
  assert.match(h.api.scheduleFields(),/type="radio" name="when" value="Later"/);
  assert.equal(h.section.hidden,true);assert.equal(h.date.disabled,true);assert.equal(h.time.required,false);
  h.when.value='Later';h.change();
  assert.equal(h.section.hidden,false);assert.equal(h.date.disabled,false);assert.equal(h.date.required,true);assert.equal(h.time.required,true);
  assert.match(h.date.min,/^\d{4}-\d{2}-\d{2}$/);
  h.when.value='Now';h.change();assert.equal(h.section.hidden,true);assert.equal(h.date.disabled,true);assert.equal(h.time.disabled,true);
});
test('later bookings require a future date and time; immediate requests ignore dates',()=>{
  const h=setup();const now=new Date('2030-01-01T12:00').getTime();
  assert.equal(h.api.preferredSchedule({when:'Now',date:'2030-01-02',time:'10:00'},now),null);
  assert.equal(h.api.preferredSchedule({when:'Later',date:'2030-01-01',time:'11:59'},now),null);
  assert.equal(h.api.preferredSchedule({when:'Later',date:'2030-01-01',time:'12:00'},now),null);
  assert.equal(h.api.preferredSchedule({when:'Later',date:'2030-01-02'},now),null);
  assert.equal(h.api.preferredSchedule({when:'Later',date:'2030-01-02',time:'10:30'},now).getTime(),new Date('2030-01-02T10:30').getTime());
});
test('scheduled hire sends selected date/time in WhatsApp request and rejects expired selections',async()=>{
  const values={when:'Later',date:'2000-01-01',time:'09:00',location:'Site'};
  const h=setup(values);h.api.bindRequest(h.form,()=>true,()=>['Hire request','Work site: Site']);
  await h.send();assert.equal(h.url(),'');assert.match(h.status.textContent,/future date and time/);
  values.date='2090-01-02';values.time='10:30';await h.send();
  const message=new URL(h.url()).searchParams.get('text');
  assert.match(message,/Preferred time:.*2090/);assert.match(message,/10:30/);
  assert.match(message,/Work site: Site/);
});
