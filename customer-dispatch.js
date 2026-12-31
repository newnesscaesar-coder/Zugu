/* Live dispatch for immediate bookings, no customer location is published to a
   broadcast queue. Only one approved online rider is reserved per customer order. */
(function(){
 const ACTIVE=['offered','accepted'];
 const SERVICE=['ride:boda','ride:standard','ride:xl','ride:premium','deliver:boda','deliver:tukutuku','deliver:pickup','deliver:van','deliver:light-truck','deliver:medium-truck','deliver:large-truck'];
 const stamp=()=>firebase.firestore.FieldValue.serverTimestamp();
 const runtimeRef=db=>db.collection('dispatchRuntimeV1').doc('notifications');
 const fresh=(stamp,maxAge,now=Date.now())=>{const t=stamp?.toMillis?.();return Number.isFinite(t)&&t>=now-maxAge&&t<=now+10000};
 function eligible(r,key,runtime,now=Date.now()){
  const foreground=fresh(r?.heartbeatAt,180000,now);
  const push=runtime?.ready===true&&fresh(runtime.updatedAt,180000,now)&&typeof r?.pushInstallationId==='string'&&r.pushInstallationId!==''&&fresh(r?.pushRegisteredAt,30*86400000,now);
  return r?.approved===true&&r.online===true&&r.availabilityPreference!=='offline'&&r.offerId===''&&Array.isArray(r.services)&&r.services.includes(key)&&(foreground||push);
 }
 async function readRuntime(db){try{const snap=await runtimeRef(db).get({source:'server'});return snap.data()||null}catch(e){if(e?.code==='permission-denied')return null;throw e}}
 async function search(db,user,input,{attempts=4,delay=4000,active=()=>true}={}){
  for(let n=0;n<attempts;n++){
   if(!active())return {kind:'stopped'};
   const result=await submit(db,user,input);
   if(result.kind!=='no-rider'||n===attempts-1)return result;
   await new Promise(resolve=>setTimeout(resolve,delay));
  }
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
  const runtime=await readRuntime(db);
  const query=await db.collection('dispatchRidersV1').where('approved','==',true).where('online','==',true).limit(30).get({source:'server'});
  const candidates=query.docs.filter(x=>x.id!==user.uid&&eligible(x.data(),order.service+':'+order.vehicle,runtime));
  const nonce=crypto.randomUUID();
  for(const candidate of candidates){
    const result=await db.runTransaction(async tx=>{
      const [old,rider]=await Promise.all([tx.get(own),tx.get(candidate.ref)]);
      if(old.exists&&ACTIVE.includes(old.data().status))return 'existing';
      if(!rider.exists||!eligible(rider.data(),order.service+':'+order.vehicle,runtime))return 'occupied';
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
  void own.collection('tracking').doc(requestId).delete().catch(()=>{});
 }
 // Only server-confirmed fixes for the current accepted booking are displayed.
 function track(db,user,job,root){
   if(!user?.uid||job.customerUid!==user.uid||job.status!=='accepted'||!validPoint(job.pickup))return ()=>{};
   let closed=false,fix=null,googleMap=null,rider=null,pickup=null,line=null,lastRouteAt=0,routeEpoch=0,everReceived=false,roadEta=null,roadKm=null,routeFailed=false,routeViewport=null,pendingRoute=false;
   const status=root.querySelector('[data-tracking-status]'),eta=root.querySelector('[data-tracking-eta]'),distance=root.querySelector('[data-tracking-distance]'),mapNode=root.querySelector('[data-tracking-map]');
   const busy=()=>closed||!root.isConnected||window.isZuguRideLocked?.();
   const fresh=()=>fix&&Date.now()-fix.time<=45000&&Date.now()-fix.time>=-10000;
   function clearRoute(){routeEpoch++;line?.setMap(null);line=null;routeViewport=null;pendingRoute=false;roadEta=null;roadKm=null;routeFailed=false;lastRouteAt=0}
   function fitTracking(){
     if(busy()||!googleMap||!fresh())return;
     const bounds=new window.google.maps.LatLngBounds();
     bounds.extend({lat:fix.lat,lng:fix.lng});bounds.extend({lat:job.pickup.lat,lng:job.pickup.lng});
     if(routeViewport)bounds.union(routeViewport);
     const w=mapNode.clientWidth||320,h=mapNode.clientHeight||320;
     googleMap.fitBounds(bounds,{top:Math.min(72,Math.floor(h*.22)),bottom:Math.min(56,Math.floor(h*.18)),left:Math.min(48,Math.floor(w*.15)),right:Math.min(48,Math.floor(w*.15))});
   }
   const resize=typeof ResizeObserver==='function'?new ResizeObserver(()=>fitTracking()):null;
   resize?.observe(mapNode);
   root.querySelector('[data-tracking-recenter]')?.addEventListener('click',fitTracking);
   function refresh(){
     if(busy()){close();return}
     if(!fresh()){
       rider?.setMap(null);rider=null;clearRoute();
       eta.textContent='—';distance.textContent='—';
       status.textContent=everReceived?'Location temporarily unavailable. Waiting for a fresh GPS update.':'Waiting for rider’s live GPS…';
       return;
     }
     status.textContent='Live · updated '+Math.max(0,Math.floor((Date.now()-fix.time)/1000))+' sec ago';
     eta.textContent=roadEta===null?(routeFailed?'Unavailable':'Calculating…'):roadEta+' min';
     distance.textContent=roadKm===null?'—':roadKm.toFixed(1)+' km';
   }
   async function draw(){
     if(busy()||!fresh()||!googleMap)return;
     const maps=window.google.maps,p={lat:fix.lat,lng:fix.lng};
     if(!rider){
       rider=new maps.Marker({map:googleMap,position:p,title:'Your rider',label:{text:'R',color:'#10200e',fontWeight:'bold'},icon:{path:maps.SymbolPath.CIRCLE,scale:13,fillColor:'#b7f522',fillOpacity:1,strokeColor:'#20431c',strokeWeight:2},zIndex:5});
       fitTracking();
     }else rider.setPosition(p);
     if(pendingRoute||Date.now()-lastRouteAt<45000)return;
     pendingRoute=true;lastRouteAt=Date.now();const generation=++routeEpoch;
     try{
       const {Route}=await maps.importLibrary('routes');
       const response=await Route.computeRoutes({origin:p,destination:{lat:job.pickup.lat,lng:job.pickup.lng},travelMode:'DRIVING',fields:['distanceMeters','durationMillis','path','viewport']});
       if(busy()||!fresh()||routeEpoch!==generation)return;
       const r=response.routes?.[0];
       if(!r||!Number.isFinite(r.durationMillis)||!Number.isFinite(r.distanceMeters))throw Error('Road route unavailable');
       line?.setMap(null);line=r.path?.length?new maps.Polyline({map:googleMap,path:r.path,strokeColor:'#b7f522',strokeOpacity:.95,strokeWeight:6}):null;
       routeViewport=r.viewport||null;fitTracking();
       routeFailed=false;roadEta=Math.max(1,Math.ceil(r.durationMillis/60000));roadKm=r.distanceMeters/1000;
       refresh();
     }catch{
       if(busy()||routeEpoch!==generation)return;
       line?.setMap(null);line=null;routeViewport=null;fitTracking();roadEta=null;roadKm=null;routeFailed=true;eta.textContent='Unavailable';distance.textContent='—';status.textContent='Live GPS · road estimate unavailable';
     }finally{if(routeEpoch===generation)pendingRoute=false}
   }
   const ref=db.collection('dispatchOrdersV1').doc(user.uid).collection('tracking').doc(job.requestId);
   const unsub=ref.onSnapshot({includeMetadataChanges:true},snap=>{
     if(busy()){close();return}
     if(snap.metadata.fromCache||snap.metadata.hasPendingWrites||!snap.exists){fix=null;refresh();return}
     const d=snap.data(),time=d?.fixAt?.toMillis?.();
     if(!Number.isFinite(d?.lat)||Math.abs(d.lat)>90||!Number.isFinite(d.lng)||Math.abs(d.lng)>180||!Number.isFinite(time)){fix=null;refresh();return}
     fix={lat:d.lat,lng:d.lng,time};everReceived=true;refresh();void draw();
   },()=>{fix=null;refresh();status.textContent='Live location is unavailable. Check your connection and app update.'});
   const clock=setInterval(refresh,3000);
   const observer=new MutationObserver(()=>{if(busy())close()});observer.observe(document.body,{childList:true,subtree:true});
   function close(){if(closed)return;closed=true;unsub();clearInterval(clock);observer.disconnect();resize?.disconnect();rider?.setMap(null);pickup?.setMap(null);line?.setMap(null);mapNode.replaceChildren();root.hidden=true}
   window.getZuguGoogleMaps().then(async maps=>{
     const {Map}=await maps.importLibrary('maps');if(busy())return;
     googleMap=new Map(mapNode,{center:{lat:job.pickup.lat,lng:job.pickup.lng},zoom:15,maxZoom:17,mapTypeId:'roadmap',disableDefaultUI:true,zoomControl:false,gestureHandling:'greedy'});
     pickup=new maps.Marker({map:googleMap,position:{lat:job.pickup.lat,lng:job.pickup.lng},label:'P',title:'Your pickup'});
     void draw();
   }).catch(()=>{if(!busy())mapNode.textContent='Google Maps is temporarily unavailable.'});
   return close;
 }
 window.ZuguDispatch={submit,search,cancel,safeOrder,eligible,track};
})();
