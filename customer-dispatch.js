/* Live dispatch for immediate bookings, no customer location is published to a
   broadcast queue. Only one approved online rider is reserved per customer order. */
(function(){
 const ACTIVE=['offered','accepted'];
 const SERVICE=['ride:boda','ride:standard','ride:xl','ride:premium','deliver:boda','deliver:tukutuku','deliver:pickup','deliver:van','deliver:light-truck','deliver:medium-truck','deliver:large-truck'];
 const stamp=()=>firebase.firestore.FieldValue.serverTimestamp();
 function eligible(r,key){
  const t=r?.heartbeatAt?.toMillis?.();
  return r?.approved===true&&r.online===true&&r.offerId===''&&Array.isArray(r.services)&&r.services.includes(key)&&Number.isFinite(t)&&t>=Date.now()-180000;
 }
 function validPoint(p){return p&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lng)&&Math.abs(p.lng)<=180&&typeof p.label==='string'&&p.label.length>0&&p.label.length<=240}
 function safeOrder(input){
  const {service,vehicle,pickup,destination,fareUGX,serviceChargeUGX,tripKm,tripMinutes}=input;
  if(!SERVICE.includes(service+':'+vehicle)||!validPoint(pickup)||!validPoint(destination)||!Number.isSafeInteger(fareUGX)||fareUGX<=0||fareUGX>100000000||!Number.isSafeInteger(serviceChargeUGX)||serviceChargeUGX<=0||serviceChargeUGX>fareUGX||(service==='ride'&&fareUGX!==serviceChargeUGX)||!Number.isFinite(tripKm)||tripKm<0||tripKm>3000||!Number.isSafeInteger(tripMinutes)||tripMinutes<1||tripMinutes>10080)throw Error('Booking quote or location is invalid.');
  return {service,vehicle,pickup,destination,fareUGX,serviceChargeUGX,tripKm,tripMinutes};
 }
 async function submit(db,user,input){
  if(!db||!user?.uid)throw Error('Please sign in to request a rider.');
  const own=db.collection('dispatchOrdersV1').doc(user.uid),order=safeOrder(input);
  const prior=await own.get({source:'server'});
  if(prior.exists&&ACTIVE.includes(prior.data().status))return {kind:'existing',id:user.uid};
  const query=await db.collection('dispatchRidersV1').where('approved','==',true).where('online','==',true).limit(30).get({source:'server'});
  const candidates=query.docs.filter(x=>x.id!==user.uid&&eligible(x.data(),order.service+':'+order.vehicle));
  const nonce=crypto.randomUUID();
  for(const candidate of candidates){
    const result=await db.runTransaction(async tx=>{
      const [old,rider]=await Promise.all([tx.get(own),tx.get(candidate.ref)]);
      if(old.exists&&ACTIVE.includes(old.data().status))return 'existing';
      if(!rider.exists||!eligible(rider.data(),order.service+':'+order.vehicle))return 'occupied';
      tx.set(own,{...order,requestId:nonce,customerUid:user.uid,assignedRiderUid:rider.id,status:'offered',createdAt:stamp(),updatedAt:stamp()});
      tx.update(candidate.ref,{offerId:user.uid});
      return 'submitted';
    });
    if(result!=='occupied')return {kind:result,id:user.uid};
  }
  return {kind:'no-rider'};
 }
 async function cancel(db,user,requestId){
  const own=db.collection('dispatchOrdersV1').doc(user.uid);
  await db.runTransaction(async tx=>{
   const o=await tx.get(own),job=o.data();
   if(!o.exists||job.requestId!==requestId||!ACTIVE.includes(job.status))throw Error('Booking is no longer active.');
   const rider=db.collection('dispatchRidersV1').doc(job.assignedRiderUid);
   tx.update(own,{status:'cancelled',updatedAt:stamp()});
   tx.update(rider,{offerId:''});
  });
 }
 window.ZuguDispatch={submit,cancel,safeOrder,eligible};
})();
