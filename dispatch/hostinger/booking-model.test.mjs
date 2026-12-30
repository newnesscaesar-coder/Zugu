import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshOffer,canSendOffer,eligibleDevices,messageForOffer,historyRecord,classifyDelivery,DEVICE_AGE_MS,OFFER_TTL_MS,fingerprintToken} from './booking-model.mjs';
const now=Date.now(),t=x=>({toMillis:()=>x});
const order={requestId:'00000000-0000-4000-8000-000000000001',customerUid:'test-customer',assignedRiderUid:'test-rider',service:'ride',vehicle:'boda',status:'offered',createdAt:t(now-1000),updatedAt:t(now),fareUGX:5000,serviceChargeUGX:5000,tripKm:3,pickup:{label:'Private address',lat:1,lng:2},destination:{label:'Private destination'}};
const rider={approved:true,online:true,offerId:order.customerUid};
test('offers, approval, assignment, online status and two-minute freshness',()=>{
 assert.ok(freshOffer(order,now));assert.ok(canSendOffer(order,order,rider,now));
 for(const j of [{...order,status:'cancelled'},{...order,requestId:'bad'},{...order,createdAt:t(now-OFFER_TTL_MS)},{...order,createdAt:t(now+50000)},{...order,assignedRiderUid:'other'}])assert.ok(!canSendOffer(j,order,rider,now));
 assert.ok(!canSendOffer(order,order,{...rider,approved:false},now));
 assert.ok(!canSendOffer(order,order,{...rider,online:false},now));
 assert.ok(!canSendOffer(order,order,{...rider,offerId:'other'},now));
});
test('duplicate tokens, previously delivered device hashes and invalid registrations',()=>{
 const a='a'.repeat(30),b='b'.repeat(30),c='c'.repeat(30);
 const devices=eligibleDevices([{token:a,ref:1},{token:a,ref:2},{token:b,ref:3},{token:c,ref:4},{token:'bad',ref:5}],[fingerprintToken(b)]);
 assert.equal(devices.length,2);assert.deepEqual(devices[0].refs,[1,2]);
 const result=classifyDelivery(devices,[{success:true},{success:false,error:{code:'messaging/registration-token-not-registered'}}]);
 assert.deepEqual(result.delivered,[fingerprintToken(a)]);assert.equal(result.invalid[0].token,c);assert.equal(result.retry.length,0);
});
test('push avoids addresses and rider/customer identifiers, with remaining TTL',()=>{
 const devices=eligibleDevices([{token:'x'.repeat(30),ref:1}],[]);
 const message=messageForOffer(order,devices,now);
 assert.equal(message.android.ttl,OFFER_TTL_MS-1000);assert.equal(message.android.notification.visibility,'private');
 assert.deepEqual(message.data,{type:'booking-offer',requestId:order.requestId});
 assert.ok(!JSON.stringify(message).includes('Private'));assert.ok(!JSON.stringify(message).includes(order.customerUid));assert.ok(!JSON.stringify(message).includes(order.assignedRiderUid));
});
test('history is minimal and rejects forged or malformed records',()=>{
 assert.equal(historyRecord(order),null);
 const history=historyRecord({...order,status:'completed'});
 assert.deepEqual(Object.keys(history).sort(),['fareUGX','finishedAt','service','serviceChargeUGX','status','tripKm','vehicle']);
 assert.equal(history.status,'completed');assert.ok(!JSON.stringify(history).includes('Private'));
 assert.equal(historyRecord({...order,status:'completed',fareUGX:-1}),null);
});
