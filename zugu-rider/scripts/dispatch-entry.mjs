// No local/demo bookings or wallet amounts. All orders come from the signed-in
// account's admin-approved rider record and the server-confirmed assigned order.
import {getFirestore,doc,getDoc,onSnapshot,updateDoc,runTransaction,writeBatch,serverTimestamp,setDoc,deleteDoc,Timestamp,collection,query,orderBy,limit} from 'firebase/firestore';
const ACTIVE=['offered','accepted'];
export function createDispatchService(app,auth){
  if(!app||!auth)return {watch:(_uid,fn)=>{fn({error:'Dispatch service unavailable.'});return ()=>{}},setOnline:async()=>{throw Error('Dispatch unavailable')},transition:async()=>{throw Error('Dispatch unavailable')}};
  const db=getFirestore(app);
  const rider=uid=>doc(db,'dispatchRidersV1',uid);
  const order=uid=>doc(db,'dispatchOrdersV1',uid);
  const tracking=job=>doc(db,'dispatchOrdersV1',job.customerUid,'tracking',job.requestId);
  const verify=uid=>{if(auth.currentUser?.uid!==uid)throw Error('Please sign in again.')};
  return {
    watchNotices(uid,change){
      verify(uid);
      const q=query(collection(db,'dispatchActivityV1',uid,'events'),orderBy('createdAt','desc'),limit(50));
      return onSnapshot(q,{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache)change(s.docs.filter(d=>d.data().role==='rider').map(d=>({id:d.id,...d.data()})))},()=>change([]));
    },
    async ensurePromotionPreference(uid){
      verify(uid);const ref=doc(db,'dispatchPromotionPreferencesV1',uid,'roles','rider');
      await runTransaction(db,async tx=>{
        const existing=await tx.get(ref);
        if(!existing.exists()&&auth.currentUser?.uid===uid)tx.set(ref,{enabled:true});
      });
    },
    watchHistory(uid,change){
      verify(uid);
      const q=query(collection(db,'dispatchRiderHistoryV1',uid,'bookings'),orderBy('finishedAt','desc'),limit(50));
      return onSnapshot(q,s=>change({items:s.docs.map(d=>({requestId:d.id,...d.data()})),error:''}),e=>change({items:[],error:e?.code==='permission-denied'?'Ride history is awaiting server activation.':'Ride history is unavailable. Check your connection.'}));
    },
    watchRuntime(change){
      return onSnapshot(doc(db,'dispatchRuntimeV1','notifications'),{includeMetadataChanges:true},s=>change(!s.metadata.fromCache&&!s.metadata.hasPendingWrites?s.data()||null:null),()=>change(null));
    },
    async registerDevice(uid,installationId,token){
      verify(uid);
      const batch=writeBatch(db);
      batch.set(doc(db,'dispatchRiderDevicesV1',uid,'installations',installationId),{token,updatedAt:serverTimestamp()});
      batch.update(rider(uid),{pushInstallationId:installationId,pushRegisteredAt:serverTimestamp()});
      await batch.commit();
    },
    async removeDevice(uid,installationId){
      verify(uid);await runTransaction(db,async tx=>{
        const p=await tx.get(rider(uid));
        tx.delete(doc(db,'dispatchRiderDevicesV1',uid,'installations',installationId));
        if(p.data()?.pushInstallationId===installationId)tx.update(rider(uid),{pushInstallationId:'',pushRegisteredAt:null});
      });
    },
    watch(uid,change){
      verify(uid);let closed=false,profile=null,current=null,stopOrder=null,offerId='',epoch=0;
      const emit=(error='')=>{if(!closed)change({profile,order:current,error})};
      const unsubscribe=onSnapshot(rider(uid),{includeMetadataChanges:true},snap=>{
        if(closed)return;
        if(snap.metadata.hasPendingWrites)return;
        if(snap.metadata.fromCache){profile=null;current=null;offerId='';epoch++;stopOrder?.();stopOrder=null;emit('Connecting to dispatch…');return}
        profile=snap.exists()?snap.data():null;
        const next=profile?.approved===true?profile.offerId||'':'';
        if(next!==offerId){offerId=next;current=null;epoch++;stopOrder?.();stopOrder=null;
          if(next){const generation=epoch;stopOrder=onSnapshot(order(next),{includeMetadataChanges:true},s=>{
            if(closed||epoch!==generation)return;
            if(s.metadata.hasPendingWrites)return;
            const v=s.data();
            current=!s.metadata.fromCache&&!s.metadata.hasPendingWrites&&v?.assignedRiderUid===uid&&v.customerUid===next&&ACTIVE.includes(v.status)?v:null;
            emit(s.metadata.fromCache?'Reconnect to view the booking.':'');
          },()=>{if(epoch===generation){current=null;emit('Booking is no longer available.')}})}
        }
        emit();
      },()=>{profile=null;current=null;offerId='';epoch++;stopOrder?.();emit('Dispatch is unavailable or has not been activated.')});
      return ()=>{closed=true;epoch++;unsubscribe();stopOrder?.()};
    },
    async setOnline(uid,online,{remember=false}={}){
      verify(uid);const value={online:!!online,heartbeatAt:serverTimestamp()};
      if(remember)value.availabilityPreference=online?'online':'offline';
      try{await updateDoc(rider(uid),value)}
      catch(e){if(!remember||e?.code!=='permission-denied')throw e;await updateDoc(rider(uid),{online:!!online,heartbeatAt:serverTimestamp()})}
    },
    async publishLocation(uid,job,point){
      verify(uid);
      if(job?.assignedRiderUid!==uid||job.status!=='accepted'||!job.customerUid||!job.requestId||!Number.isFinite(point.lat)||Math.abs(point.lat)>90||!Number.isFinite(point.lng)||Math.abs(point.lng)>180)throw Error('Invalid location fix.');
      await setDoc(tracking(job),{lat:point.lat,lng:point.lng,fixAt:Timestamp.fromMillis(point.time),updatedAt:serverTimestamp()});
    },
    async transition(uid,job,status){
      verify(uid);if(!job?.customerUid||!job.requestId)throw Error('Booking unavailable.');
      await runTransaction(db,async tx=>{
        const [r,o]=await Promise.all([tx.get(rider(uid)),tx.get(order(job.customerUid))]);
        const p=r.data(),j=o.data();
        if(!p?.approved||p.offerId!==job.customerUid||j?.requestId!==job.requestId||j.assignedRiderUid!==uid)throw Error('This booking is no longer assigned to you.');
        if(!((j.status==='offered'&&['accepted','declined'].includes(status))||(j.status==='accepted'&&status==='completed')))throw Error('Booking status has changed.');
        tx.update(order(job.customerUid),{status,updatedAt:serverTimestamp()});
        if(status!=='accepted')tx.update(rider(uid),{offerId:''});
      });
      if(status==='completed')void deleteDoc(tracking(job)).catch(()=>{});
    }
  };
}
