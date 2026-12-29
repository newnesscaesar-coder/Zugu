import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {securePhotoURL,earningsEstimate,etaFromRoute,isAssigned,validPoint} from '../www/integrations/dispatch-model.mjs';
const policy=JSON.parse(readFileSync(new URL('../server/pricing.json',import.meta.url),'utf8'));
test('real photo URL and safe fallback',()=>{
 assert.equal(securePhotoURL({photoURL:'https://lh3.googleusercontent.com/a/profile'}),'https://lh3.googleusercontent.com/a/profile');
 assert.equal(securePhotoURL({providerData:[{providerId:'google.com',photoURL:'https://lh3.googleusercontent.com/a/second'}]}),'https://lh3.googleusercontent.com/a/second');
 assert.equal(securePhotoURL({photoURL:'javascript:alert(1)'}),'');
 assert.equal(securePhotoURL({}),'');
});
test('earnings from customer fare, exact commission percentages, pass through excluded',()=>{
 assert.deepEqual(earningsEstimate(policy,{service:'ride',vehicle:'boda',fareUGX:5000,serviceChargeUGX:5000}),{gross:5000,serviceCharge:5000,rate:8,commission:400,net:4600,passThrough:0});
 assert.equal(earningsEstimate(policy,{service:'ride',vehicle:'standard',fareUGX:10000,serviceChargeUGX:10000}).net,8800);
 assert.equal(earningsEstimate(policy,{service:'deliver',vehicle:'pickup',fareUGX:30000,serviceChargeUGX:25000}).net,22500);
 assert.equal(earningsEstimate(policy,{service:'ride',vehicle:'unapproved',fareUGX:10000,serviceChargeUGX:10000}),null);
});
test('pickup ETA uses real route and never invents an unavailable estimate',()=>{
 assert.deepEqual(etaFromRoute({durationMillis:361000,distanceMeters:2750}),{minutes:7,km:2.75});
 assert.equal(etaFromRoute({durationMillis:undefined,distanceMeters:100}),null);
 assert.equal(etaFromRoute(null),null);
 assert.equal(etaFromRoute({durationMillis:-100,distanceMeters:100}),null);
});
test('assigned active booking only, valid pickup and destination coordinates',()=>{
 const j={assignedRiderUid:'r1',status:'offered',pickup:{lat:.3476,lng:32.58},destination:{lat:.36,lng:32.61}};
 assert.equal(isAssigned(j,'r1'),true);assert.equal(isAssigned(j,'r2'),false);
 assert.equal(isAssigned({...j,status:'cancelled'},'r1'),false);
 assert.equal(!!isAssigned({...j,pickup:{lat:NaN,lng:0}},'r1'),false);
 assert.equal(!!validPoint(null),false);
});
