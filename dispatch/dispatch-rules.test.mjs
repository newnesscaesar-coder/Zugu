import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,getDocs,collection,query,where,limit,updateDoc,runTransaction,serverTimestamp,Timestamp} from 'firebase/firestore';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const env=await initializeTestEnvironment({projectId:'demo-zugu-dispatch',firestore:{rules:readFileSync(process.env.ZUGU_RULES,'utf8')}});
const db=uid=>env.authenticatedContext(uid).firestore();
const row=(d,id)=>doc(d,'dispatchRidersV1',id),order=(d,id)=>doc(d,'dispatchOrdersV1',id);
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
 await assertSucceeds(updateDoc(order(db('rider-a'),'customer'),{status:'accepted',updatedAt:serverTimestamp()}));
 await assertSucceeds(release('rider-a','customer','rider-a','completed'));
 await assertFails(getDoc(order(db('rider-a'),'customer')));
 await assertSucceeds(reserve('customer','rider-b',{},'00000000-0000-4000-8000-000000000002'));
 await assertSucceeds(release('customer','customer','rider-b','cancelled'));
 await assertSucceeds(reserve('customer-2','rider-b'));
 await assertSucceeds(release('rider-b','customer-2','rider-b','declined'));
 await env.withSecurityRulesDisabled(async c=>updateDoc(row(c.firestore(),'rider-a'),{heartbeatAt:Timestamp.fromMillis(Date.now()-600000)}));
 await assertFails(reserve('customer-3','rider-a'));
 console.log('PASSED: approval, presence, assignment transaction, private pickup, fare immutability, concurrent reservation, completion, cancellation, expiry.');
}finally{await env.cleanup()}
