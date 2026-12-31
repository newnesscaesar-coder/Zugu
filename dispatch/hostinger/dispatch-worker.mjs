import {randomUUID} from 'node:crypto';
import {Timestamp,FieldValue} from 'firebase-admin/firestore';
import {freshOffer,canSendOffer,eligibleDevices,messageForOffer,historyRecord,classifyDelivery,DEVICE_AGE_MS,LEASE_MS,RETRY_MS,OFFER_TTL_MS,millis} from './booking-model.mjs';
import {activityEvents} from './activity-model.mjs';
import {notifyActivity} from './activity-worker.mjs';
const stateCollection='dispatchServerNotificationsV1';
// Backend-only durable claims prevent two worker instances sending simultaneously.
// FCM cannot guarantee exactly once across a crash between send and recording;
// the stable Android notification tag coalesces retries for a booking.
export async function processOffer({db,messaging,order,orderRef,now=()=>Date.now()}){
 if(!freshOffer(order,now()))return {state:'ignored'};
 const riderRef=db.doc('dispatchRidersV1/'+order.assignedRiderUid),claimRef=db.doc(stateCollection+'/'+order.requestId);
 const leaseId=randomUUID();
 const claim=await db.runTransaction(async tx=>{
  const [current,rider,existing]=await Promise.all([tx.get(orderRef),tx.get(riderRef),tx.get(claimRef)]);
  if(!canSendOffer(current.data(),order,rider.data(),now()))return {state:'ignored'};
  const prev=existing.data()||{};
  if(prev.state==='done')return {state:'done'};
  if(prev.state==='sending'&&millis(prev.leaseUntil)>now())return {state:'retry',delay:Math.min(LEASE_MS,millis(prev.leaseUntil)-now()+250)};
  const delivered=Array.isArray(prev.delivered)?prev.delivered.filter(v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)).slice(0,100):[];
  tx.set(claimRef,{state:'sending',leaseId,leaseUntil:Timestamp.fromMillis(now()+LEASE_MS),delivered,updatedAt:FieldValue.serverTimestamp()}, {merge:true});
  return {state:'claimed',delivered};
 });
 if(claim.state!=='claimed')return claim;
 const updateClaim=async(state,hashes=[])=>{
  await db.runTransaction(async tx=>{
   const current=await tx.get(claimRef),prev=current.data();
   if(prev?.leaseId!==leaseId)return;
   const delivered=[...new Set([...(prev.delivered||[]),...hashes])].slice(0,100);
   tx.update(claimRef,{state,delivered,leaseUntil:Timestamp.fromMillis(now()),updatedAt:FieldValue.serverTimestamp()});
  });
 };
 try{
  const list=await db.collection('dispatchRiderDevicesV1/'+order.assignedRiderUid+'/installations')
   .where('updatedAt','>=',Timestamp.fromMillis(now()-DEVICE_AGE_MS)).orderBy('updatedAt','desc').limit(10).get();
  const devices=eligibleDevices(list.docs.map(d=>({token:d.get('token'),ref:d.ref})),claim.delivered);
  const [current,rider]=await Promise.all([orderRef.get(),riderRef.get()]);
  if(!canSendOffer(current.data(),order,rider.data(),now())){await updateClaim('done');return {state:'ignored'};}
  if(!devices.length){const done=claim.delivered.length>0;await updateClaim(done?'done':'retry');return {state:done?'done':'retry',delay:RETRY_MS}}
  const sent=await messaging.sendEachForMulticast(messageForOffer(current.data(),devices,now()));
  const result=classifyDelivery(devices,sent.responses);
  // Remove only a token still matching the failed value, never a new registration.
  await Promise.all(result.invalid.flatMap(d=>d.refs.map(ref=>db.runTransaction(async tx=>{
   const [latest,riderSnapshot]=await Promise.all([tx.get(ref),tx.get(riderRef)]);
   if(latest.get('token')===d.token){
    tx.delete(ref);
    if(riderSnapshot.get('pushInstallationId')===ref.id)tx.update(riderRef,{pushInstallationId:'',pushRegisteredAt:null});
   }
  }).catch(()=>{}))));
  const retry=result.retry.length>0||(!result.delivered.length&&!claim.delivered.length);
  await updateClaim(retry?'retry':'done',result.delivered);
  return {state:retry?'retry':'done',delay:RETRY_MS};
 }catch{
  await updateClaim('retry').catch(()=>{});
  return {state:'retry',delay:RETRY_MS};
 }
}
export async function saveHistory(db,order){
 const history=historyRecord(order);if(!history)return {state:'ignored'};
 const ref=db.doc('dispatchRiderHistoryV1/'+order.assignedRiderUid+'/bookings/'+order.requestId);
 try{await ref.create(history);return {state:'created'}}
 catch(e){if(e?.code===6||e?.code==='already-exists'||e?.code==='ALREADY_EXISTS')return {state:'exists'};throw e}
}
// Expired, unaccepted bookings must never hold an online rider indefinitely.
export async function expireOffer(db,orderRef,now=()=>Date.now()){
 return db.runTransaction(async tx=>{
  const current=await tx.get(orderRef),order=current.data();
  if(order?.status!=='offered'||!Number.isFinite(millis(order.createdAt))||now()-millis(order.createdAt)<OFFER_TTL_MS||!order.assignedRiderUid)return false;
  const rr=db.doc('dispatchRidersV1/'+order.assignedRiderUid),r=await tx.get(rr);
  tx.update(orderRef,{status:'expired',updatedAt:FieldValue.serverTimestamp()});
  if(r.exists&&r.get('offerId')===order.customerUid)tx.update(rr,{offerId:''});
  return true;
 })
}
export async function expirePending(db,now=()=>Date.now()){
 const snapshot=await db.collection('dispatchOrdersV1').where('status','==','offered').limit(250).get();
 await Promise.all(snapshot.docs.filter(d=>now()-millis(d.data().createdAt)>=OFFER_TTL_MS).map(d=>expireOffer(db,d.ref,now)));
}
// Only an active listener advertises availability for background delivery.
async function reportRuntime(db,ready){
 await db.doc('dispatchRuntimeV1/notifications').set({ready,updatedAt:FieldValue.serverTimestamp()});
}
// Latest changed orders have a single indexed timestamp. The bounded startup scan
// avoids rereading all past orders on Spark and catches recent terminal bookings.
export function startWorker({db,messaging,onState=()=>{},now=()=>Date.now(),recentLimit=250,concurrency=4}){
 let active=true,unsubscribe=null,reconnect=null,reconnectDelay=1000,ready=false,running=0,maintenanceBusy=false,runtimeReady=false;
 const tasks=new Map(),timers=new Map(),queue=[];
 function status(ok){
  const changed=ready!==ok;ready=ok;
  if(!ok){runtimeReady=false;onState({ready:false,queued:queue.length,running});if(changed)void reportRuntime(db,false).catch(()=>{})}
  else if(changed)void maintain();
 }
 async function maintain(){
  if(!active||!ready||maintenanceBusy)return;maintenanceBusy=true;
  try{
   await expirePending(db,now);
   // FCM validate_only: verifies that the server can use the messaging API
   // without sending to a real device or subscribing anyone to a topic.
   await messaging.send({topic:'zugu-dispatch-healthcheck',data:{type:'health-check'}},true);
   if(!active||!ready)return;
   await reportRuntime(db,true);runtimeReady=true;onState({ready:true,queued:queue.length,running});
  }catch{
   runtimeReady=false;if(active&&ready){await reportRuntime(db,false).catch(()=>{});onState({ready:false,queued:queue.length,running})}
  }finally{maintenanceBusy=false}
 }
 function schedule(orderRef,order,delay=RETRY_MS){
  if(!active||!freshOffer(order,now())||now()+delay>=millis(order.createdAt)+OFFER_TTL_MS||timers.size>=1000)return;
  if(timers.has(order.requestId))return;
  const t=setTimeout(async()=>{
   timers.delete(order.requestId);if(!active)return;
   try{const s=await orderRef.get();const latest=s.data();if(freshOffer(latest,now())&&latest.requestId===order.requestId)enqueue(orderRef,latest)}
   catch{schedule(orderRef,order,Math.min(delay*2,LEASE_MS))}
  },delay);timers.set(order.requestId,t);
 }
 function enqueue(ref,order){
  if(!active||(!freshOffer(order,now())&&!historyRecord(order)&&!activityEvents(order,now()).length))return;
  const key=order.requestId+':'+order.status;
  if(tasks.has(key))return;
  tasks.set(key,true);queue.push({key,ref,order});pump();
 }
 function pump(){
  while(active&&running<concurrency&&queue.length){
   const {key,ref,order}=queue.shift();running++;
   (async()=>{
    if(historyRecord(order))await saveHistory(db,order);
    if(activityEvents(order,now()).length)await notifyActivity({db,messaging,order,now});
    if(freshOffer(order,now())){const result=await processOffer({db,messaging,order,orderRef:ref,now});if(result.state==='retry')schedule(ref,order,result.delay||RETRY_MS)}
   })().catch(()=>{
    if(freshOffer(order,now()))schedule(ref,order);
    else if(active){ // rescan from Firestore after a temporary history write failure
     if(reconnect===null){unsubscribe?.();unsubscribe=null;status(false);reconnect=setTimeout(()=>{reconnect=null;connect()},5000)}
    }
   }).finally(()=>{running--;tasks.delete(key);pump()});
  }
 }
 function connect(){
  if(!active)return;
  unsubscribe=db.collection('dispatchOrdersV1').orderBy('updatedAt','desc').limit(recentLimit).onSnapshot(snapshot=>{
   reconnectDelay=1000;status(true);
   for(const change of snapshot.docChanges())if(change.type!=='removed')enqueue(change.doc.ref,change.doc.data());
  },()=>{
   status(false);unsubscribe?.();unsubscribe=null;
   if(!active||reconnect!==null)return;
   const delay=reconnectDelay;reconnectDelay=Math.min(reconnectDelay*2,60000);
   reconnect=setTimeout(()=>{reconnect=null;connect()},delay);
  });
 }
 connect();const maintenance=setInterval(()=>void maintain(),60000);maintenance.unref?.();
 return {isReady:()=>ready&&runtimeReady,stop(){active=false;clearInterval(maintenance);unsubscribe?.();clearTimeout(reconnect);for(const timer of timers.values())clearTimeout(timer);timers.clear();queue.length=0;tasks.clear();status(false)}};
}

// Optional minute-scheduled run where continuous Node processes are unavailable.
// Read only recently changed records; the same transaction prevents duplicate sends.
export async function runTick({db,messaging,now=()=>Date.now(),recentLimit=250}){
 await expirePending(db,now);
 const recent=await db.collection('dispatchOrdersV1')
  .where('updatedAt','>=',Timestamp.fromMillis(now()-5*60*1000))
  .orderBy('updatedAt','desc').limit(recentLimit).get();
 let failed=0;
 for(let i=0;i<recent.docs.length;i+=4){
  const results=await Promise.allSettled(recent.docs.slice(i,i+4).map(async doc=>{
   const order=doc.data();
   if(historyRecord(order))await saveHistory(db,order);
   if(activityEvents(order,now()).length)await notifyActivity({db,messaging,order,now});
   if(freshOffer(order,now()))return processOffer({db,messaging,order,orderRef:doc.ref,now});
  }));
  failed+=results.filter(r=>r.status==='rejected').length;
 }
 return {scanned:recent.size,failed};
}
