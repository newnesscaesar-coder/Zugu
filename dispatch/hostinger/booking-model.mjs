import {createHash} from 'node:crypto';
export const CHANNEL='zugu-bookings';
export const OFFER_TTL_MS=120000;
export const DEVICE_AGE_MS=30*86400000;
export const LEASE_MS=30000;
export const RETRY_MS=5000;
export const TERMINAL=new Set(['completed','cancelled','declined','expired']);
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function validRequestId(id){return typeof id==='string'&&uuid.test(id)}
export function safeUid(id){return typeof id==='string'&&id.length>0&&id.length<=128&&!id.includes('/')&&!['.','..'].includes(id)}
export function millis(t){try{return t?.toMillis?.()??(t instanceof Date?t.getTime():NaN)}catch{return NaN}}
export function freshOffer(order,now=Date.now()){
 const age=now-millis(order?.createdAt);
 return order?.status==='offered'&&validRequestId(order.requestId)&&safeUid(order.assignedRiderUid)
  &&safeUid(order.customerUid)&&Number.isFinite(age)&&age>=-10000&&age<OFFER_TTL_MS;
}
export function canSendOffer(current,expected,rider,now=Date.now()){
 return freshOffer(current,now)&&current.requestId===expected.requestId&&current.assignedRiderUid===expected.assignedRiderUid
  &&current.customerUid===expected.customerUid&&rider?.approved===true&&rider.online===true&&rider.availabilityPreference!=='offline'&&rider.offerId===current.customerUid;
}
export const fingerprintToken=token=>createHash('sha256').update(token).digest('hex');
export function eligibleDevices(devices,delivered){
 const set=new Set(delivered);const byToken=new Map();
 for(const device of devices){
  const token=device.token;
  if(typeof token!=='string'||token.length<20||token.length>4096||set.has(fingerprintToken(token)))continue;
  if(!byToken.has(token))byToken.set(token,[]);
  byToken.get(token).push(device.ref);
 }
 return [...byToken.entries()].map(([token,refs])=>({token,refs,hash:fingerprintToken(token)}));
}
export function messageForOffer(order,devices,now=Date.now()){
 const ttl=Math.max(0,OFFER_TTL_MS-Math.max(0,now-millis(order.createdAt)));
 return {tokens:devices.map(d=>d.token),notification:{title:'New Zugu Rider booking',body:'Open Zugu Rider to view your assigned request.'},data:{type:'booking-offer',requestId:order.requestId},android:{priority:'high',ttl,notification:{channelId:CHANNEL,tag:order.requestId,visibility:'private',icon:'ic_booking_notification',sound:'default'}}};
}
export function historyRecord(order){
 if(!order||!TERMINAL.has(order.status)||!validRequestId(order.requestId)||!safeUid(order.assignedRiderUid)||!safeUid(order.customerUid))return null;
 if(!['ride','deliver'].includes(order.service)||typeof order.vehicle!=='string'||order.vehicle.length>40
  ||!Number.isSafeInteger(order.fareUGX)||order.fareUGX<1||!Number.isSafeInteger(order.serviceChargeUGX)||order.serviceChargeUGX<1
  ||order.serviceChargeUGX>order.fareUGX||!Number.isFinite(order.tripKm)||order.tripKm<0||!Number.isFinite(millis(order.updatedAt)))return null;
 return {service:order.service,vehicle:order.vehicle,status:order.status,fareUGX:order.fareUGX,serviceChargeUGX:order.serviceChargeUGX,tripKm:order.tripKm,finishedAt:order.updatedAt};
}
export function classifyDelivery(devices,responses){
 const delivered=[],invalid=[],retry=[];
 devices.forEach((d,i)=>{
  const result=responses[i];
  if(result?.success){delivered.push(d.hash);return}
  const code=result?.error?.code;
  if(['messaging/registration-token-not-registered','messaging/invalid-registration-token'].includes(code))invalid.push(d);
  else retry.push(d.hash);
 });
 return {delivered,invalid,retry};
}
