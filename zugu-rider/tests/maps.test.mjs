import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openRiderMap} from '../www/integrations/maps.mjs';

function installMapFixture(route){
  const fits=[],markers=[],polylines=[],requests=[];
  let options,resize,disconnected=false;
  class Bounds{
    constructor(){this.points=[]}
    extend(point){this.points.push(point);return this}
    union(other){this.points.push(...other.points);return this}
  }
  class FakeMap{
    constructor(node,opts){options=opts}
    fitBounds(bounds,padding){fits.push({points:[...bounds.points],padding})}
    panTo(){}
    setZoom(){}
  }
  class Marker{
    constructor(opts){Object.assign(this,opts);markers.push(this)}
    setPosition(position){this.position=position}
    setMap(map){this.map=map}
  }
  class Polyline{
    constructor(opts){Object.assign(this,opts);polylines.push(this)}
    setMap(map){this.map=map}
  }
  const viewport=new Bounds().extend({lat:.340012,lng:32.580012});
  globalThis.window={google:{maps:{Marker,Polyline,LatLngBounds:Bounds,SymbolPath:{CIRCLE:0},async importLibrary(name){
    if(name==='maps')return {Map:FakeMap};
    return {Route:{async computeRoutes(request){requests.push(request);return route?route(viewport):{routes:[{viewport,path:viewport.points,durationMillis:120000,distanceMeters:30}]}}}};
  }}}};
  globalThis.ResizeObserver=class{
    constructor(callback){resize=callback}
    observe(){}
    disconnect(){disconnected=true}
  };
  return {fits,markers,polylines,requests,viewport,get options(){return options},resize:()=>resize(),get disconnected(){return disconnected},restore(){delete globalThis.window;delete globalThis.ResizeObserver}};
}

test('nearby pickup stays at navigable zoom and road viewport includes the actual rider and pickup',async()=>{
  const f=installMapFixture();
  try{
    const node={isConnected:true,clientWidth:390,clientHeight:640};
    const pickup={lat:.34,lng:32.58},position={latitude:.34001,longitude:32.58001};
    const map=await openRiderMap(node,()=>{},{pickup},'');
    assert.equal(f.options.maxZoom,17);
    assert.deepEqual(await map.showLocation(position),{minutes:2,km:.03});
    assert.equal(f.requests.length,1);
    assert.deepEqual(f.markers.map(m=>m.position),[pickup,{lat:position.latitude,lng:position.longitude}]);
    assert.deepEqual(f.fits.at(-1).points,[{lat:position.latitude,lng:position.longitude},pickup,...f.viewport.points]);
    assert.ok(f.fits.at(-1).padding.top>f.fits.at(-1).padding.bottom);
    assert.equal(f.polylines.length,1);
    const before=f.fits.length;node.clientHeight=300;f.resize();
    assert.equal(f.fits.length,before+1);
    assert.ok(f.fits.at(-1).padding.top<124);
    await map.showLocation({latitude:.34008,longitude:32.58008},{recenter:true});
    assert.equal(f.requests.length,1);
    assert.deepEqual(f.fits.at(-1).points[0],{lat:.34008,lng:32.58008});
    map.close();
    assert.equal(f.disconnected,true);
    assert.ok(f.markers.every(m=>m.map===null));
  }finally{f.restore()}
});

test('a failed road route still fits both GPS points without inventing an ETA',async()=>{
  const f=installMapFixture(()=>{throw Error('No route')});
  try{
    const p={lat:.35,lng:32.6},pickup={lat:.34,lng:32.58};
    const statuses=[];
    const map=await openRiderMap({isConnected:true,clientWidth:390,clientHeight:280},s=>statuses.push(s),{pickup},'');
    assert.equal(await map.showLocation({latitude:p.lat,longitude:p.lng}),null);
    assert.deepEqual(f.fits.at(-1).points,[p,pickup]);
    assert.match(statuses.at(-1),/unavailable/);
    await map.showLocation({latitude:p.lat,longitude:p.lng},{recenter:true});
    assert.equal(f.requests.length,2);
    map.close();
  }finally{f.restore()}
});
