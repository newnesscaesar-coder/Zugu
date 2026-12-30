import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newOffer,canSendOffer,messageForOffer,terminalHistory} from './booking-events.mjs';
const job={requestId:'id',customerUid:'c',assignedRiderUid:'r',status:'offered',service:'ride',vehicle:'boda',fareUGX:5000,serviceChargeUGX:5000,tripKm:3,updatedAt:1,pickup:{label:'Private'}};
test('new offer only; verify actual assignment and approved online presence',()=>{
 assert.ok(newOffer(null,job));assert.ok(!newOffer(job,job));assert.ok(!newOffer(null,{...job,status:'accepted'}));
 const rider={approved:true,online:true,offerId:'c'};
 assert.ok(canSendOffer(job,job,rider));assert.ok(!canSendOffer({...job,status:'cancelled'},job,rider));assert.ok(!canSendOffer(job,job,{...rider,approved:false}));assert.ok(!canSendOffer({...job,assignedRiderUid:'other'},job,rider));
});
test('push payload and history never contain customer identity, GPS or addresses',()=>{
 const m=messageForOffer(job,['test-token']);assert.deepEqual(m.data,{type:'booking-offer',requestId:'id'});assert.equal(m.android.ttl,120000);assert.ok(!JSON.stringify(m).includes('Private'));
 assert.equal(terminalHistory(job,job),null);const history=terminalHistory({...job,status:'accepted'},{...job,status:'completed'});
 assert.equal(history.status,'completed');for(const key of ['pickup','destination','customerUid','assignedRiderUid'])assert.ok(!(key in history));
});
