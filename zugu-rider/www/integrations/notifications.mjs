// Notifications reveal no customer data on the lock screen. Never navigate using
// a notification alone: the app must first verify the live authenticated booking.
export const BOOKING_CHANNEL='zugu-bookings';
export function validRequestId(id){return typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)}
export function notificationRequest(data){return data?.type==='booking-offer'&&validRequestId(data.requestId)?data.requestId:null}
export function notificationId(id){let hash=0;for(const c of id)hash=(Math.imul(hash,31)+c.charCodeAt(0))|0;return (hash&0x7fffffff)||1}
export function matchingOffer(id,job,uid){return validRequestId(id)&&job?.requestId===id&&job?.assignedRiderUid===uid&&['offered','accepted'].includes(job.status)}
export function firstNotification(storage,uid,id){
 if(!validRequestId(id)||!uid)return false;
 const key='zugu-rider-alerts:'+uid;
 let previous={};try{previous=JSON.parse(storage.getItem(key)||'{}')||{}}catch{}
 const now=Date.now();
 for(const k of Object.keys(previous))if(!Number.isFinite(previous[k])||now-previous[k]>86400000)delete previous[k];
 if(previous[id])return false;
 previous[id]=now;try{storage.setItem(key,JSON.stringify(previous))}catch{}
 return true;
}
export function localOfferNotification(id){
 return {id:notificationId(id),title:'New Zugu Rider booking',body:'Open Zugu Rider to view your assigned request.',channelId:BOOKING_CHANNEL,extra:{type:'booking-offer',requestId:id}};
}

export function createNotificationPermissionRequest(push,storage) {
  // Installation-wide, never tied to an account or an online/offline toggle.
  // Persist before asking so denial or dismissal will not trigger another prompt.
  let pending;
  return function requestOnce() {
    if (!pending) pending=(async()=>{
      const permission=await push.checkPermissions();
      const key='zugu-notification-permission-requested-v1';
      if(storage.getItem(key)==='1')return permission;
      storage.setItem(key,'1');
      if(permission.receive==='prompt')return push.requestPermissions();
      return permission;
    })();
    return pending;
  };
}
