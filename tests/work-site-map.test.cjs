const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const base=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(base,'heavy-machinery.js'),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));

function harness({offline=false}={}){
  const handlers={},pending=[],markers=[],centers=[],searchHandlers={};
  let geoSuccess,geoError,search;
  const el=()=>({textContent:'',value:'',hidden:false,disabled:false,isConnected:true,style:{setProperty(){}},classList:{add(){}},addEventListener(){},setAttribute(){}});
  const node=el(),slot=el(),current=el(),address=el(),status=el(),manualWrap=el(),manual=el(),loading=el();
  loading.remove=()=>{};node.querySelector=()=>loading;manualWrap.querySelector=()=>manual;
  slot.appendChild=e=>search=e;
  const selectors={'[data-worksite-map]':node,'[data-worksite-search]':slot,'[data-worksite-current]':current,'[data-worksite-address]':address,'[data-worksite-status]':status,'[data-worksite-manual]':manualWrap};
  const root={isConnected:true,querySelector:s=>selectors[s]};
  const fields={location:el(),workLat:el(),workLng:el()};
  const form={querySelector:()=>root,elements:{namedItem:n=>fields[n]}};
  class Map {constructor(n,opts){this.opts=opts}addListener(n,fn){handlers[n]=fn}setCenter(p){centers.push(p)}setZoom(){}}
  class Marker {constructor(opts){this.position=opts.position;markers.push(this)}setPosition(p){this.position=p}}
  class Geocoder {geocode({location}){return new Promise(resolve=>pending.push({location,resolve}))}}
  class PlaceAutocompleteElement {constructor(){this.style={setProperty(){}}}setAttribute(){}addEventListener(n,fn){searchHandlers[n]=fn}}
  const maps={importLibrary:async name=>({maps:{Map},marker:{Marker},geocoding:{Geocoder},places:{PlaceAutocompleteElement}}[name])};
  const window={isZuguRideLocked:()=>false,getZuguGoogleMaps:async()=>{if(offline)throw Error('Offline');return maps}};
  const navigator={geolocation:{getCurrentPosition(ok,fail){geoSuccess=ok;geoError=fail}}};
  const ctx={window,navigator,console};
  vm.runInNewContext(source.replace('  window.zuguItemisedQuoteButton=', '  window.__test={coordinate,workSiteMapLink,mountWorkSiteMap};\n  window.zuguItemisedQuoteButton='),ctx);
  return {api:window.__test,window,form,root,fields,handlers,pending,markers,centers,searchHandlers,current,address,status,manual,manualWrap,
    values:()=>Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])),
    geo:(lat,lng)=>geoSuccess({coords:{latitude:lat,longitude:lng}}),denied:()=>geoError(),search:()=>search};
}

test('work site starts unset, clicking the real map interface selects a reusable precise pin and map link',async()=>{
  const h=harness();await h.api.mountWorkSiteMap(h.form);assert.equal(h.fields.location.value,'');
  h.handlers.click({latLng:{lat:()=>0.4123456,lng:()=>32.6543211}});
  assert.deepEqual(h.values(),{location:'0.412346, 32.654321',workLat:'0.412346',workLng:'32.654321'});
  assert.equal(h.markers.length,1);assert.match(h.api.workSiteMapLink(h.values()),/query=0\.412346%2C32\.654321$/);
  await flush();h.pending[0].resolve({results:[{formatted_address:'Example work site'}]});await flush();
  assert.equal(h.fields.location.value,'Example work site');assert.match(h.api.workSiteMapLink(h.values()),/query=0\.412346%2C32\.654321$/);
});

test('search and GPS select the proper work site; old geocoding cannot overwrite a newer pin',async()=>{
  const h=harness();await h.api.mountWorkSiteMap(h.form);
  h.handlers.click({latLng:{lat:0.2,lng:32.6}});await flush();
  await h.searchHandlers['gmp-select']({placePrediction:{toPlace:()=>({location:{lat:0.5,lng:32.7},formattedAddress:'Customer work site',fetchFields:async()=>{}})}});
  h.pending[0].resolve({results:[{formatted_address:'Old point'}]});await flush();
  assert.equal(h.fields.location.value,'Customer work site');
  assert.equal(h.fields.workLat.value,'0.500000');assert.equal(h.markers.length,1);
  h.current.onclick();h.geo(0.35,32.58);await flush();
  assert.equal(h.fields.location.value,'My current location');assert.equal(h.fields.workLng.value,'32.580000');
  assert.equal(h.current.disabled,false);
});

test('GPS denial and offline map allow a safe fallback, never fabricate coordinates',async()=>{
  const h=harness();await h.api.mountWorkSiteMap(h.form);
  h.current.onclick();h.denied();assert.match(h.status.textContent,/Could not get/);assert.equal(h.fields.location.value,'');
  const fallback=harness({offline:true});await fallback.api.mountWorkSiteMap(fallback.form);
  assert.equal(fallback.manualWrap.hidden,false);fallback.manual.value='  Luwero jobsite ';fallback.manual.oninput();
  assert.equal(fallback.fields.location.value,'Luwero jobsite');assert.equal(fallback.api.workSiteMapLink(fallback.values()),'');
  assert.equal(h.api.workSiteMapLink({workLat:'999',workLng:'32'}),'');
  assert.equal(h.api.workSiteMapLink({workLat:'',workLng:''}),'');
});

test('work-site map is scoped to equipment and machinery itemised quotation; trip forms are unchanged',()=>{
  assert.match(source,/if\(!trip\)void mountWorkSiteMap\(form\)/);
  assert.match(source,/trip\?'Destination: '\+v\.destination\.trim\(\):workSiteMapLink\(v\)/);
  assert.match(source,/if\(origin==='machinery'\)void mountWorkSiteMap\(form\)/);
  assert.match(source,/Pickup \/ work location: '\+v\.location\.trim\(\),workSiteMapLink\(v\)/);
});

test('shared Google Maps loader reuses one SDK request for ride and machinery',async()=>{
  const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
  const code=html.slice(html.indexOf('let zuguMapsPromise='),html.indexOf('\nasync function initializeMap'));
  const scripts=[],window={},document={createElement:()=>({remove(){}}),head:{appendChild:n=>scripts.push(n)},getElementById:()=>null};
  const context={window,document,cfg:{googleMapsApiKey:'test-key'},configured:()=>true,encodeURIComponent,setTimeout,clearTimeout};
  vm.runInNewContext(code,context);
  const p1=window.getZuguGoogleMaps(),p2=window.getZuguGoogleMaps();
  assert.equal(p1,p2);assert.equal(scripts.length,1);
  window.google={maps:{importLibrary(){}}};window.__zuguMapsReady();
  assert.equal(await p1,window.google.maps);assert.equal(await window.getZuguGoogleMaps(),window.google.maps);
});
