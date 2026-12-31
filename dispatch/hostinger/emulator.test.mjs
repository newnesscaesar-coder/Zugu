import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getFirestore,Timestamp} from 'firebase-admin/firestore';
import {processOffer,saveHistory,startWorker,runTick,expireOffer} from './dispatch-worker.mjs';
const enabled=Boolean(process.env.FIRESTORE_EMULATOR_HOST);
test('isolated Firestore integration: one offer, private role-specific activity, terminal history, stale offer blocked', {skip:!enabled,timeout:30000}, async()=>{
 const projectId='demo-zugu-hostinger';
 const app=initializeApp({projectId},'hostinger-emulator-'+Date.now());const db=getFirestore(app);
 const prefix='fixture-'+Date.now(),customerUid=prefix+'-customer',assignedRiderUid=prefix+'-rider';
 const requestId='00000000-0000-4000-8000-'+String(Date.now()).slice(-12).padStart(12,'0');
 const rider=db.doc('dispatchRidersV1/'+assignedRiderUid),orderRef=db.doc('dispatchOrdersV1/'+customerUid);
 const device=db.doc('dispatchRiderDevicesV1/'+assignedRiderUid+'/installations/device');
 const customerDevice=db.doc('dispatchCustomerDevicesV1/'+customerUid+'/installations/device');
 const claim=db.doc('dispatchServerNotificationsV1/'+requestId);
 const activity=(role,uid)=>db.doc('dispatchActivityV1/'+uid+'/events/'+requestId+'-completed-'+role);
 const activityClaim=(role,uid)=>db.doc('dispatchActivityClaimsV1/'+uid+'/events/'+requestId+'-completed-'+role);
 const customerEvent=activity('customer',customerUid),riderEvent=activity('rider',assignedRiderUid);
 const customerClaim=activityClaim('customer',customerUid),riderClaim=activityClaim('rider',assignedRiderUid);
 const history=db.doc('dispatchRiderHistoryV1/'+assignedRiderUid+'/bookings/'+requestId);
 const job={requestId,customerUid,assignedRiderUid,status:'offered',createdAt:Timestamp.now(),updatedAt:Timestamp.now(),service:'ride',vehicle:'boda',fareUGX:5000,serviceChargeUGX:5000,tripKm:2,pickup:{label:'fixture private address',lat:1,lng:1},destination:{label:'fixture destination'}};
 let calls=0,healthProbes=0;const activityCalls=[];
 const messaging={async send(payload,dryRun){assert.equal(dryRun,true);assert.equal(payload.topic,'zugu-dispatch-healthcheck');healthProbes++;return 'validated'},async sendEachForMulticast(payload){if(payload.data?.type==='booking-offer')calls++;
 else if(payload.data?.type==='activity')activityCalls.push(payload);
 else assert.fail('Unexpected notification type');
 assert.ok(!JSON.stringify(payload).includes('fixture private address'));await new Promise(r=>setTimeout(r,60));return {responses:payload.tokens.map(()=>({success:true}))}}};
 let worker;
 try{
  await Promise.all([rider.set({approved:true,online:true,offerId:customerUid}),orderRef.set(job),device.set({token:'fcm-test-rider-'.repeat(5),updatedAt:Timestamp.now()}),customerDevice.set({token:'fcm-test-customer-'.repeat(5),updatedAt:Timestamp.now()})]);
  await Promise.all([processOffer({db,messaging,order:job,orderRef}),processOffer({db,messaging,order:job,orderRef})]);
  assert.equal(calls,1);assert.equal((await claim.get()).get('state'),'done');
  await processOffer({db,messaging,order:job,orderRef});assert.equal(calls,1);
  await orderRef.update({status:'completed',updatedAt:Timestamp.now()});
  await processOffer({db,messaging,order:job,orderRef});assert.equal(calls,1);
  const terminal=(await orderRef.get()).data();
  await Promise.all([saveHistory(db,terminal),saveHistory(db,terminal)]);
  const recorded=(await history.get()).data();assert.equal(recorded.status,'completed');assert.ok(!('customerUid' in recorded));assert.ok(!('pickup' in recorded));
  await history.delete();
  // A restarted persistent listener also recovers terminal records from the bounded scan.
  worker=startWorker({db,messaging,recentLimit:20});
  for(let i=0;i<60&&!(await history.get()).exists;i++)await new Promise(r=>setTimeout(r,100));
  assert.ok((await history.get()).exists);
  for(let i=0;i<60&&!worker.isReady();i++)await new Promise(r=>setTimeout(r,100));
  assert.equal(worker.isReady(),true);assert.ok(healthProbes>0);assert.equal((await db.doc('dispatchRuntimeV1/notifications').get()).get('ready'),true);
  // A completed trip produces a distinct private notification for each role,
  // without counting those as duplicate booking offers.
  for(let i=0;i<60;i++){
   const [c,r]=await Promise.all([customerClaim.get(),riderClaim.get()]);
   if(c.get('sent')===true&&r.get('sent')===true)break;
   await new Promise(r=>setTimeout(r,100));
  }
  assert.equal((await customerClaim.get()).get('sent'),true);
  assert.equal((await riderClaim.get()).get('sent'),true);
  assert.equal(calls,1);assert.equal(activityCalls.length,2);
  const c=activityCalls.find(p=>p.data.role==='customer'),r=activityCalls.find(p=>p.data.role==='rider');
  assert.deepEqual(c.tokens,['fcm-test-customer-'.repeat(5)]);
  assert.deepEqual(r.tokens,['fcm-test-rider-'.repeat(5)]);
  assert.notEqual(c.notification.title,r.notification.title);
  assert.notEqual(c.data.eventId,r.data.eventId);
  assert.equal((await customerEvent.get()).get('title'),c.notification.title);
  assert.equal((await riderEvent.get()).get('title'),r.notification.title);
  assert.equal((await customerEvent.get()).get('role'),'customer');
  assert.equal((await riderEvent.get()).get('role'),'rider');
  worker.stop();worker=undefined;
  await history.delete();
  const tick=await runTick({db,messaging});
  assert.equal(tick.failed,0);
  assert.ok((await history.get()).exists);
  assert.equal(calls,1);assert.equal(activityCalls.length,2);
  await orderRef.set({...job,createdAt:Timestamp.fromMillis(Date.now()-180000)});
  await rider.update({offerId:customerUid});
  assert.equal(await expireOffer(db,orderRef),true);
  assert.equal((await orderRef.get()).get('status'),'expired');
  assert.equal((await rider.get()).get('offerId'),'');
  await processOffer({db,messaging,order:job,orderRef});assert.equal(calls,1);
 }finally{worker?.stop();await Promise.allSettled([rider.delete(),orderRef.delete(),device.delete(),customerDevice.delete(),claim.delete(),history.delete(),customerEvent.delete(),riderEvent.delete(),customerClaim.delete(),riderClaim.delete()]);await deleteApp(app)}
});
