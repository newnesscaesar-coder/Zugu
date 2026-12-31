const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync('customer-dispatch.js','utf8');
test('customer tracking displays road ETA and moving rider, ignores cached/old fixes and cleans up',async()=>{
  const nodes=new Map(),markers=[],lines=[],fits=[];let mapOptions,resize;
  const root={isConnected:true,hidden:false,querySelector(s){if(!nodes.has(s))nodes.set(s,{textContent:'',clientWidth:390,clientHeight:300,replaceChildren(){},addEventListener(){}});return nodes.get(s)}};
  let snapshot,clock,unsubscribed=false,now=1700000000000,routeCalls=0;
  class Marker{constructor(o){Object.assign(this,o);markers.push(this)}setPosition(p){this.position=p}setMap(m){this.map=m}}
  class MapMock{constructor(n,o){this.node=n;this.options=o;mapOptions=o}fitBounds(b,p){fits.push({points:b.points,padding:p})}}
  class Polyline{constructor(o){Object.assign(this,o);lines.push(this)}setMap(m){this.map=m}}
  class Bounds{constructor(){this.points=[]}extend(p){this.points.push(p)}union(b){this.points.push(...b.points)}}
  const maps={Marker,Polyline,LatLngBounds:Bounds,SymbolPath:{CIRCLE:1},importLibrary:async name=>name==='maps'?{Map:MapMock}:{Route:{computeRoutes:async()=>{routeCalls++;return{routes:[{durationMillis:420000,distanceMeters:2750,viewport:{points:[{lat:.33,lng:32.56}]},path:[{lat:0,lng:0}]}]}}}}};
  const win={google:{maps},getZuguGoogleMaps:async()=>maps};
  const ref={collection(){return this},doc(){return this},onSnapshot(_opts,fn){snapshot=fn;return()=>{unsubscribed=true}}};
  const context={window:win,document:{body:{}},ResizeObserver:class{constructor(fn){resize=fn}observe(){}disconnect(){}},MutationObserver:class{observe(){}disconnect(){}},setInterval(fn){clock=fn;return 1},clearInterval(){},Date:class extends Date{static now(){return now}}};
  vm.runInNewContext(src,context);
  const job={customerUid:'customer',requestId:'test',status:'accepted',pickup:{lat:.34,lng:32.58,label:'Pickup'}};
  const close=win.ZuguDispatch.track(ref,{uid:'customer'},job,root);
  const flush=()=>new Promise(r=>setImmediate(r));
  const read=(lat,time=now,cache=false)=>snapshot({exists:true,metadata:{fromCache:cache,hasPendingWrites:false},data:()=>({lat,lng:32.55,fixAt:{toMillis:()=>time}})});
  await flush();
  read(.3);await flush();assert.equal(root.querySelector('[data-tracking-eta]').textContent,'7 min');assert.equal(root.querySelector('[data-tracking-distance]').textContent,'2.8 km');
  assert.equal(markers[1].position.lat,.3);assert.equal(routeCalls,1);assert.equal(mapOptions.maxZoom,17);assert.equal(fits.at(-1).points.length,3);const count=fits.length;resize();assert.equal(fits.length,count+1);
  now+=12000;read(.31);await flush();assert.equal(markers[1].position.lat,.31);assert.equal(routeCalls,1);
  now+=46000;clock();assert.equal(markers[1].map,null);assert.equal(lines[0].map,null);assert.equal(root.querySelector('[data-tracking-eta]').textContent,'—');
  read(.32,now,true);await flush();assert.equal(markers.length,2);
  read(.32);await flush();assert.equal(markers.length,3);assert.equal(routeCalls,2);
  close();assert.equal(unsubscribed,true);assert.equal(root.hidden,true);assert.equal(markers[2].map,null);
});
