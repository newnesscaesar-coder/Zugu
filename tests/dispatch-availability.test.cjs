const {test}=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const src=fs.readFileSync('customer-dispatch.js','utf8'),html=fs.readFileSync('index.html','utf8');
function load(extras={}){const window={};vm.runInNewContext(src,{window,...extras});return window.ZuguDispatch}
const now=1700000000000,stamp=t=>({toMillis:()=>t}),base={approved:true,online:true,offerId:'',services:['ride:boda'],heartbeatAt:stamp(now-240000)};
test('customer accepts only fresh foreground or active background-ready riders',()=>{
 const d=load(),runtime={ready:true,updatedAt:stamp(now-1000)},push={...base,pushInstallationId:'device',pushRegisteredAt:stamp(now-240000)};
 assert.equal(d.eligible(base,'ride:boda',runtime,now),false);
 assert.equal(d.eligible({...base,heartbeatAt:stamp(now-1000)},'ride:boda',null,now),true);
 assert.equal(d.eligible(push,'ride:boda',runtime,now),true);
 assert.equal(d.eligible(push,'ride:boda',{...runtime,updatedAt:stamp(now-300000)},now),false);
 assert.equal(d.eligible({...push,availabilityPreference:'offline'},'ride:boda',runtime,now),false);
 assert.equal(d.eligible({...push,offerId:'another-customer'},'ride:boda',runtime,now),false);
 assert.equal(d.eligible(push,'ride:premium',runtime,now),false);
});
test('search retries confirmed empty results without writing or opening WhatsApp',async()=>{
 let queries=0;
 const d=load({crypto:{randomUUID:()=> '00000000-0000-4000-8000-000000000001'},setTimeout:f=>f()});
 const db={collection:name=>name==='dispatchRidersV1'?{where(){return this},limit(){return this},async get(){queries++;return {docs:[]}}}:{doc:()=>({get:async()=>({exists:false,data:()=>null})})}};
 const input={service:'ride',vehicle:'boda',pickup:{lat:0,lng:0,label:'A'},destination:{lat:1,lng:1,label:'B'},fareUGX:5000,serviceChargeUGX:5000,tripKm:2,tripMinutes:5};
 assert.equal((await d.search(db,{uid:'customer'},input,{attempts:4,delay:0})).kind,'no-rider');assert.equal(queries,4);
 assert.equal((await d.search(db,{uid:'customer'},input,{active:()=>false})).kind,'stopped');assert.equal(queries,4);
 assert.match(html,/zr-search-radar/);assert.match(html,/Unfortunately, there is no rider online at the moment\./);
 for(const name of ['requestRide','requestDelivery','requestTransport','sendLiveDispatch']){
  const start=html.indexOf('async function '+name+'(');const end=html.indexOf('\n}',start);
  assert.ok(start>=0);assert.doesNotMatch(html.slice(start,end),/wa\.me|WhatsApp|window\.confirm/);
 }
});
