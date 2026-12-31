import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activityEvents,activityMessage} from './activity-model.mjs';
const now=Date.now(),order={requestId:'00000000-0000-4000-8000-000000000001',customerUid:'customer',assignedRiderUid:'rider',status:'completed',updatedAt:new Date(now),pickup:{label:'private pickup'}};
test('completed trip has separate thank you messages with stable keys and no booking details',()=>{
 const a=activityEvents(order,now);assert.equal(a.length,2);assert.notEqual(a[0].title,a[1].title);assert.notEqual(a[0].id,a[1].id);assert.equal(a[0].uid,'customer');assert.equal(a[1].uid,'rider');assert.deepEqual(a,activityEvents(order,now));
 assert.ok(!JSON.stringify(activityMessage(a[0],[{token:'test'}])).includes('private pickup'));
});
test('offer alerts remain existing path; cancellation, acceptance and expiration use lifecycle',()=>{
 assert.equal(activityEvents({...order,status:'offered'},now).length,0);
 assert.equal(activityEvents({...order,status:'accepted'},now).length,1);
 assert.equal(activityEvents({...order,status:'cancelled'},now).length,2);
 assert.equal(activityEvents({...order,status:'expired'},now).length,2);
 assert.equal(activityEvents({...order,updatedAt:new Date(now-86400001)},now).length,0);
 assert.equal(activityEvents({...order,assignedRiderUid:'customer'},now).length,0);
});
