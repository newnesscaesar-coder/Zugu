import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,getDocs,collection,query,where,limit,updateDoc,runTransaction,serverTimestamp,Timestamp,deleteDoc,writeBatch} from 'firebase/firestore';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const env=await initializeTestEnvironment({projectId:'demo-zugu-dispatch',firestore:{rules:readFileSync(process.env.ZUGU_RULES,'utf8')}});
const db=uid=>env.authenticatedContext(uid).firestore();
const row=(d,id)=>doc(d,'dispatchRidersV1',id),order=(d,id)=>doc(d,'dispatchOrdersV1',id);
const rid1='00000000-0000-4000-8000-000000000001',rid2='00000000-0000-4000-8000-000000000002';
const track=(d,uid,id=rid1)=>doc(d,'dispatchOrdersV1',uid,'tracking',id);
const fix=()=>({lat:0.32,lng:32.56,fixAt:Timestamp.now(),updatedAt:serverTimestamp()});
const seed=async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{
 const d=c.firestore();for(const id of ['rider-a','rider-b'])await setDoc(row(d,id),{approved:true,services:['ride:boda','deliver:boda'],online:true,heartbeatAt:Timestamp.now(),offerId:''});
 await setDoc(row(d,'unapproved'),{approved:false,services:['ride:boda'],online:false,heartbeatAt:Timestamp.now(),offerId:''});
})};
const payload=(uid,rid,nonce='00000000-0000-4000-8000-000000000001')=>({requestId:nonce,customerUid:uid,assignedRiderUid:rid,service:'ride',vehicle:'boda',pickup:{lat:0.34,lng:32.58,label:'Pickup'},destination:{lat:0.36,lng:32.59,label:'Destination'},fareUGX:5000,serviceChargeUGX:5000,tripMinutes:10,tripKm:3,status:'offered',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
async function reserve(uid,rid,patch={},nonce){
 const d=db(uid);return runTransaction(d,async tx=>{await tx.get(order(d,uid));await tx.get(row(d,rid));tx.set(order(d,uid),{...payload(uid,rid,nonce),...patch});tx.update(row(d,rid),{offerId:uid})});
}
async function release(actor,uid,rid,status){
 const d=db(actor);return runTransaction(d,async tx=>{tx.update(order(d,uid),{status,updatedAt:serverTimestamp()});tx.update(row(d,rid),{offerId:''})});
}
try{
 await seed();
 const dev=(d,uid)=>doc(d,'dispatchRiderDevicesV1',uid,'installations',rid1);
 const registration={token:'test-registration-token-private-123456',updatedAt:serverTimestamp()};
 await assertSucceeds(setDoc(dev(db('rider-a'),'rider-a'),registration));
 await assertFails(setDoc(dev(db('rider-b'),'rider-a'),registration));
 await assertFails(setDoc(dev(db('unapproved'),'unapproved'),registration));
 await assertFails(getDoc(dev(db('customer'),'rider-a')));
 await assertFails(getDoc(dev(db('rider-a'),'rider-a')));
 await assertFails(setDoc(dev(db('rider-a'),'rider-a'),{...registration,customerPhone:'private'}));
 await assertSucceeds(deleteDoc(dev(db('rider-a'),'rider-a')));
 // Customer tokens and lifecycle inboxes are private to the owning account.
 const customerDev=(d,uid)=>doc(d,'dispatchCustomerDevicesV1',uid,'installations',rid1);
 const notice=(d,uid)=>doc(d,'dispatchActivityV1',uid,'events',rid1);
 const activityClaim=(d,uid)=>doc(d,'dispatchActivityClaimsV1',uid,'events',rid1);
 const promo=(d,uid,role)=>doc(d,'dispatchPromotionPreferencesV1',uid,'roles',role);
 await assertSucceeds(setDoc(customerDev(db('customer'),'customer'),registration));
 await assertFails(setDoc(customerDev(db('rider-a'),'customer'),registration));
 await assertFails(getDoc(customerDev(db('customer'),'customer')));
 await assertFails(setDoc(customerDev(db('customer'),'customer'),{...registration,extra:'private'}));
 await assertSucceeds(deleteDoc(customerDev(db('customer'),'customer')));
 await env.withSecurityRulesDisabled(async c=>{
   const d=c.firestore();
   await setDoc(notice(d,'customer'),{role:'customer',title:'Trip complete',body:'Thank you',createdAt:Timestamp.now()});
   await setDoc(activityClaim(d,'customer'),{sent:true});
 });
 await assertSucceeds(getDoc(notice(db('customer'),'customer')));
 await assertFails(getDoc(notice(db('rider-a'),'customer')));
 await assertFails(setDoc(notice(db('customer'),'customer'),{title:'Forged'}));
 await assertSucceeds(getDocs(query(collection(db('customer'),'dispatchActivityV1','customer','events'),limit(50))));
 await assertFails(getDocs(collection(db('customer'),'dispatchActivityV1','customer','events')));
 await assertFails(getDoc(activityClaim(db('customer'),'customer')));
 await assertFails(setDoc(activityClaim(db('customer'),'customer'),{sent:false}));
 await assertSucceeds(setDoc(promo(db('customer'),'customer','customer'),{enabled:true}));
 await assertSucceeds(getDoc(promo(db('customer'),'customer','customer')));
 await assertFails(setDoc(promo(db('rider-a'),'customer','customer'),{enabled:true}));
 await assertFails(setDoc(promo(db('customer'),'customer','customer'),{enabled:'yes'}));
 await assertFails(setDoc(promo(db('customer'),'customer','invalid'),{enabled:true}));
 await assertSucceeds(setDoc(promo(db('customer'),'customer','customer'),{enabled:false}));
 const ledger=d=>doc(d,'dispatchServerNotificationsV1',rid1);
 await env.withSecurityRulesDisabled(async c=>setDoc(ledger(c.firestore()),{state:'done'}));
 for(const uid of ['rider-a','rider-b','customer']){
  await assertFails(getDoc(ledger(db(uid))));
  await assertFails(setDoc(ledger(db(uid)),{state:'retry'}));
 }
 const hist=(d,uid)=>doc(d,'dispatchRiderHistoryV1',uid,'bookings',rid1);
 await env.withSecurityRulesDisabled(async c=>setDoc(hist(c.firestore(),'rider-a'),{status:'completed',finishedAt:Timestamp.now()}));
 await assertSucceeds(getDoc(hist(db('rider-a'),'rider-a')));
 await assertFails(getDoc(hist(db('rider-b'),'rider-a')));
 await assertFails(getDoc(hist(db('customer'),'rider-a')));
 await assertFails(setDoc(hist(db('rider-a'),'rider-a'),{status:'completed'}));
 await assertSucceeds(getDocs(query(collection(db('rider-a'),'dispatchRiderHistoryV1','rider-a','bookings'),limit(50))));
 await assertFails(getDocs(collection(db('rider-a'),'dispatchRiderHistoryV1','rider-a','bookings')));
 await assertFails(setDoc(row(db('stranger'),'stranger'),{approved:true,online:true,services:['ride:boda'],offerId:'',heartbeatAt:serverTimestamp()}));
 await assertFails(updateDoc(row(db('unapproved'),'unapproved'),{approved:true}));
 await assertFails(updateDoc(row(db('unapproved'),'unapproved'),{online:true,heartbeatAt:serverTimestamp()}));
 await assertSucceeds(updateDoc(row(db('rider-a'),'rider-a'),{online:true,heartbeatAt:serverTimestamp()}));
 await assertFails(updateDoc(row(db('rider-a'),'rider-a'),{services:['ride:premium']}));
 await assertFails(getDocs(collection(db('customer'),'dispatchRidersV1')));
 const candidates=await assertSucceeds(getDocs(query(collection(db('customer'),'dispatchRidersV1'),where('approved','==',true),where('online','==',true),limit(30))));
 assert.equal(candidates.size,2);
 await assertFails(setDoc(order(db('customer'),'customer'),payload('customer','rider-a')));
 await assertFails(reserve('customer','rider-a',{vehicle:'premium'}));
 await assertFails(reserve('customer','rider-a',{pickup:{lat:130,lng:32,label:'Invalid'}}));
 await assertFails(reserve('customer','rider-a',{serviceChargeUGX:6000}));
 await assertFails(reserve('customer','unapproved'));
 await assertSucceeds(reserve('customer','rider-a'));
 await assertSucceeds(getDoc(order(db('customer'),'customer')));
 await assertSucceeds(getDoc(order(db('rider-a'),'customer')));
 await assertFails(getDoc(order(db('rider-b'),'customer')));
 await assertFails(getDoc(order(db('stranger'),'customer')));
 await assertFails(getDocs(collection(db('rider-b'),'dispatchOrdersV1')));
 await assertFails(reserve('customer-2','rider-a'));
 await assertFails(reserve('customer','rider-b'));
 await assertFails(updateDoc(order(db('customer'),'customer'),{fareUGX:9000,updatedAt:serverTimestamp()}));
 await assertFails(updateDoc(order(db('rider-b'),'customer'),{status:'accepted',updatedAt:serverTimestamp()}));
 await assertFails(updateDoc(order(db('customer'),'customer'),{status:'cancelled',updatedAt:serverTimestamp()}));
 await assertFails(setDoc(track(db('rider-a'),'customer'),fix()));
 await assertFails(getDoc(track(db('customer'),'customer')));
 await assertSucceeds(updateDoc(order(db('rider-a'),'customer'),{status:'accepted',updatedAt:serverTimestamp()}));
 await assertSucceeds(getDoc(track(db('customer'),'customer')));
 await assertFails(setDoc(track(db('customer'),'customer'),fix()));
 await assertFails(setDoc(track(db('rider-b'),'customer'),fix()));
 await assertFails(setDoc(track(db('rider-a'),'customer',rid2),fix()));
 await assertFails(setDoc(track(db('rider-a'),'customer'),{...fix(),lat:91}));
 await assertFails(setDoc(track(db('rider-a'),'customer'),{...fix(),lng:181}));
 await assertFails(setDoc(track(db('rider-a'),'customer'),{...fix(),email:'example@example.test'}));
 await assertFails(setDoc(track(db('rider-a'),'customer'),{...fix(),updatedAt:Timestamp.fromMillis(1)}));
 await assertFails(setDoc(track(db('rider-a'),'customer'),{...fix(),fixAt:Timestamp.fromMillis(Date.now()-60000)}));
 await assertSucceeds(setDoc(track(db('rider-a'),'customer'),fix()));
 await assertSucceeds(setDoc(track(db('rider-a'),'customer'),{...fix(),lat:0.33}));
 assert.equal((await assertSucceeds(getDoc(track(db('customer'),'customer')))).data().lat,0.33);
 await assertFails(getDoc(track(db('rider-b'),'customer')));
 await assertFails(getDoc(track(env.unauthenticatedContext().firestore(),'customer')));
 await assertFails(getDocs(collection(db('customer'),'dispatchOrdersV1','customer','tracking')));
 await assertFails(deleteDoc(track(db('customer'),'customer')));
 await assertSucceeds(release('rider-a','customer','rider-a','completed'));
 await assertFails(getDoc(track(db('customer'),'customer')));
 await assertFails(setDoc(track(db('rider-a'),'customer'),fix()));
 await assertSucceeds(deleteDoc(track(db('rider-a'),'customer')));
 await assertFails(getDoc(order(db('rider-a'),'customer')));
 await assertSucceeds(reserve('customer','rider-b',{},'00000000-0000-4000-8000-000000000002'));
 await assertSucceeds(updateDoc(order(db('rider-b'),'customer'),{status:'accepted',updatedAt:serverTimestamp()}));
 await assertFails(getDoc(track(db('customer'),'customer')));
 await assertFails(setDoc(track(db('rider-a'),'customer',rid2),fix()));
 await assertSucceeds(setDoc(track(db('rider-b'),'customer',rid2),fix()));
 await assertSucceeds(release('customer','customer','rider-b','cancelled'));
 await assertFails(getDoc(track(db('customer'),'customer',rid2)));
 await assertFails(setDoc(track(db('rider-b'),'customer',rid2),fix()));
 await assertSucceeds(deleteDoc(track(db('customer'),'customer',rid2)));
 await assertSucceeds(reserve('customer-2','rider-b'));
 await assertSucceeds(release('rider-b','customer-2','rider-b','declined'));
 await env.withSecurityRulesDisabled(async c=>updateDoc(row(c.firestore(),'rider-a'),{heartbeatAt:Timestamp.fromMillis(Date.now()-600000)}));
 await assertFails(reserve('customer-3','rider-a'));

 // A server registration and healthy worker allow an approved rider to keep receiving offers in the background.
 await seed();
 await env.withSecurityRulesDisabled(async c=>{
   const d=c.firestore();await updateDoc(row(d,'rider-a'),{heartbeatAt:Timestamp.fromMillis(Date.now()-600000)});
   await setDoc(doc(d,'dispatchRuntimeV1','notifications'),{ready:true,updatedAt:Timestamp.now()});
 });
 const riderDb=db('rider-a'),publicReady={pushInstallationId:rid1,pushRegisteredAt:serverTimestamp()};
 await assertFails(updateDoc(row(riderDb,'rider-a'),publicReady));
 const reg=writeBatch(riderDb);reg.set(dev(riderDb,'rider-a'),registration);reg.update(row(riderDb,'rider-a'),publicReady);await assertSucceeds(reg.commit());
 await assertFails(setDoc(doc(db('customer'),'dispatchRuntimeV1','notifications'),{ready:true,updatedAt:serverTimestamp()}));
 await assertSucceeds(reserve('customer-4','rider-a'));
 await assertSucceeds(release('customer-4','customer-4','rider-a','cancelled'));
 await assertSucceeds(updateDoc(row(riderDb,'rider-a'),{online:false,availabilityPreference:'offline',heartbeatAt:serverTimestamp()}));
 await assertFails(reserve('customer-5','rider-a'));
 await assertSucceeds(updateDoc(row(riderDb,'rider-a'),{online:true,availabilityPreference:'online',heartbeatAt:serverTimestamp()}));
 await env.withSecurityRulesDisabled(async c=>{
   const d=c.firestore();await updateDoc(row(d,'rider-a'),{heartbeatAt:Timestamp.fromMillis(Date.now()-600000)});
   await updateDoc(doc(d,'dispatchRuntimeV1','notifications'),{ready:true,updatedAt:Timestamp.fromMillis(Date.now()-600000)});
 });
 await assertFails(reserve('customer-5','rider-a'));
 await env.withSecurityRulesDisabled(async c=>updateDoc(doc(c.firestore(),'dispatchRuntimeV1','notifications'),{ready:true,updatedAt:Timestamp.now()}));
 await assertSucceeds(deleteDoc(dev(riderDb,'rider-a')));
 await assertFails(reserve('customer-5','rider-a'));
 
 console.log('PASSED: approval, presence, assignment transaction, private pickup, fare immutability, concurrent reservation, completion, cancellation, expiry, private accepted-order tracking and stale fix rejection.');
}finally{await env.cleanup()}
