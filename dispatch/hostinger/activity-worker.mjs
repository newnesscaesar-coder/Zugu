import {randomUUID} from 'node:crypto';
import {Timestamp} from 'firebase-admin/firestore';
import {eligibleDevices,classifyDelivery,millis,DEVICE_AGE_MS} from './booking-model.mjs';
import {activityEvents,activityMessage} from './activity-model.mjs';
export async function sendActivity({db,messaging,event,now=()=>Date.now()}){
 const inbox=db.doc('dispatchActivityV1/'+event.uid+'/events/'+event.id);
 const ref=db.doc('dispatchActivityClaimsV1/'+event.uid+'/events/'+event.id);
 const lease=randomUUID();
 const previous=await db.runTransaction(async tx=>{
  const snap=await tx.get(ref),v=snap.data()||{};
  if(v.sent===true||millis(v.leaseUntil)>now())return null;
  tx.set(inbox,{role:event.role,type:event.type,title:event.title,body:event.body,createdAt:event.createdAt});
  tx.set(ref,{lease,leaseUntil:Timestamp.fromMillis(now()+30000),sent:false,delivered:v.delivered||[]},{merge:true});
  return v.delivered||[];
 });
 if(previous===null)return;
 try{
  const collection=event.role==='rider'?'dispatchRiderDevicesV1':'dispatchCustomerDevicesV1';
  const snap=await db.collection(collection+'/'+event.uid+'/installations').where('updatedAt','>=',Timestamp.fromMillis(now()-DEVICE_AGE_MS)).orderBy('updatedAt','desc').limit(10).get();
  const devices=eligibleDevices(snap.docs.map(d=>({token:d.get('token'),ref:d.ref})),previous);
  const result=devices.length?classifyDelivery(devices,(await messaging.sendEachForMulticast(activityMessage(event,devices))).responses):{delivered:[],retry:[],invalid:[]};
  await Promise.all(result.invalid.flatMap(d=>d.refs.map(r=>db.runTransaction(async tx=>{const latest=await tx.get(r);const riderRef=event.role==='rider'?db.doc('dispatchRidersV1/'+event.uid):null;const presence=riderRef?await tx.get(riderRef):null;if(latest.get('token')===d.token){tx.delete(r);if(presence?.get('pushInstallationId')===r.id)tx.update(riderRef,{pushInstallationId:'',pushRegisteredAt:null})}}))));
  await db.runTransaction(async tx=>{const s=await tx.get(ref);if(s.get('lease')===lease)tx.update(ref,{sent:result.retry.length===0,delivered:[...new Set([...previous,...result.delivered])].slice(0,100),leaseUntil:Timestamp.fromMillis(now())})});
  if(result.retry.length)throw Error('Activity delivery requires retry');
 }catch(e){await db.runTransaction(async tx=>{const s=await tx.get(ref);if(s.get('lease')===lease)tx.update(ref,{leaseUntil:Timestamp.fromMillis(now())})}).catch(()=>{});throw e}
}
export async function notifyActivity({db,messaging,order,now=()=>Date.now()}){
 await Promise.all(activityEvents(order,now()).map(event=>sendActivity({db,messaging,event,now})));
}
