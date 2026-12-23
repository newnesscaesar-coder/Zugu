const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const base=path.resolve(__dirname,'..');
const source=file=>fs.readFileSync(path.join(base,file),'utf8');
const assetsEqual=file=>assert.deepEqual(fs.readFileSync(path.join(base,file)),fs.readFileSync(path.join(base,'www',file)),file);

test('the machinery catalogue uses approved UGX prices and charging units',()=>{
  const script=source('heavy-machinery.js');
  const array=script.match(/const inventory = (\[[\s\S]+?\])\.map/)[1];
  const rows=vm.runInNewContext(array);
  const expected={
    'compact-tractor':[200000,'day'],'utility-tractor':[200000,'day'],'heavy-tractor':[200000,'day'],'orchard-tractor':[200000,'day'],
    'tractor-ploughing':[100000,'acre'],'disc-harrowing':[70000,'acre'],'planting':[70000,'acre'],'fertiliser-spreading':[70000,'acre'],'weed-spraying':[70000,'acre'],
    'combine-harvester':[300000,'day'],'maize-sheller':[100000,'day'],'tractor-trailer':[250000,'day'],'irrigation-pump':[50000,'day'],
    'backhoe-loader':[500000,'day'],'tracked-excavator':[1200000,'day'],'mini-excavator':[null,undefined],
    'bulldozer':[1300000,'day'],'motor-grader':[1200000,'day'],'wheel-loader':[900000,'day'],'road-roller':[350000,'day'],
    'forklift':[250000,'day'],'forklift-5t':[350000,'day'],'forklift-10t':[850000,'day'],
    'knuckle-crane':[800000,'day'],'mobile-crane':[1000000,'day'],'all-terrain-crane':[2400000,'day'],'tower-crane':[null,undefined],
    'tipper':[400000,'day'],'water-bowser':[400000,'day'],'fuel-bowser':[700000,'day'],
    'minibus':[450000,'day'],'mitsubishi-rosa':[450000,'day'],'midibus':[850000,'day'],'coach':[1700000,'day']
  };
  for(const [key,rate] of Object.entries(expected)){
    const row=rows.find(r=>r[0]===key);assert.ok(row,key);assert.equal(row[3],rate[0],key);assert.equal(row[4],rate[1],key);
  }
  assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);
  for(const [key,, ,price,unit,,image] of rows){
    assert.ok(price===null||Number.isInteger(price),key);
    if(price!==null) assert.ok(['day','acre'].includes(unit),key);
    assetsEqual('assets/heavy-machinery/'+(image||key)+'.webp');
  }
});

test('passenger minivans and vans use their specific supplied starting prices, with images',()=>{
  const script=source('hire-catalogue.js');
  const array=script.match(/const models=(\[[\s\S]+?\]);/)[1];
  const models=vm.runInNewContext(array,{base:'assets/hire-reference/'});
  const expected={'toyota-noah':200000,'toyota-voxy':200000,'toyota-wish':200000,'toyota-alphard':300000,'toyota-hiace':280000,'nissan-caravan':280000,'premium-14-seater':400000};
  for(const [key,price] of Object.entries(expected)){
    const row=models.find(r=>r.key===key);assert.ok(row,key);assert.equal(row.price,price,key);assert.equal(row.hireQuote,true,key);
  }
  for(const model of models)assetsEqual(model.image||'assets/hire-cars/'+model.key+'.webp');
});
test('native web assets match the source',()=>{for(const file of ['index.html','hire-catalogue.js','heavy-machinery.js','heavy-machinery.css'])assetsEqual(file)});
