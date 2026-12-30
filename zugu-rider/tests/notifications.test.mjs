import {test} from 'node:test';
import assert from 'node:assert/strict';
import {notificationRequest,matchingOffer,firstNotification,localOfferNotification,notificationId} from '../www/integrations/notifications.mjs';
const id='00000000-0000-4000-8000-000000000001';
test('tap notification requires real matching assigned active booking',()=>{
 assert.equal(notificationRequest({type:'booking-offer',requestId:id}),id);
 assert.equal(notificationRequest({type:'other',requestId:id}),null);
 assert.equal(notificationRequest({type:'booking-offer',requestId:'arbitrary'}),null);
 const job={requestId:id,assignedRiderUid:'rider',status:'offered'};
 assert.ok(matchingOffer(id,job,'rider'));
 assert.ok(!matchingOffer(id,job,'stranger'));
 assert.ok(!matchingOffer(id,{...job,status:'cancelled'},'rider'));
});
test('foreground notification is generic, stable and deduplicated per rider',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 assert.ok(firstNotification(storage,'rider',id));assert.ok(!firstNotification(storage,'rider',id));assert.ok(firstNotification(storage,'other',id));
 const n=localOfferNotification(id);assert.equal(n.id,notificationId(id));assert.equal(n.extra.requestId,id);assert.equal(n.channelId,'zugu-bookings');assert.ok(n.id>0);
 assert.deepEqual(Object.keys(n.extra).sort(),['requestId','type']);
});
