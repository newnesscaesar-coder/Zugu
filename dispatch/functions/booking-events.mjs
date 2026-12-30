export const OFFER_CHANNEL='zugu-bookings';
export function newOffer(before,after){
 return !!after&&after.status==='offered'&&after.requestId!==before?.requestId
  &&typeof after.assignedRiderUid==='string'&&typeof after.requestId==='string';
}
export function canSendOffer(current,expected,rider){
 return !!current&&current.requestId===expected.requestId&&current.status==='offered'
  &&current.assignedRiderUid===expected.assignedRiderUid&&rider?.approved===true
  &&rider.online===true&&rider.offerId===current.customerUid;
}
export function messageForOffer(order,tokens){
 return {tokens,notification:{title:'New Zugu Rider booking',body:'Open Zugu Rider to view your assigned request.'},
  data:{type:'booking-offer',requestId:order.requestId},
  android:{priority:'high',ttl:120000,notification:{channelId:OFFER_CHANNEL,tag:order.requestId,visibility:'private',icon:'ic_booking_notification',sound:'default'}}};
}
// Store no addresses, coordinates, customer identity, or phone numbers.
export function terminalHistory(before,after){
 if(!before||!after||before.requestId!==after.requestId||!['offered','accepted'].includes(before.status)
   ||!['completed','cancelled','declined'].includes(after.status))return null;
 return {service:after.service,vehicle:after.vehicle,status:after.status,fareUGX:after.fareUGX,
  serviceChargeUGX:after.serviceChargeUGX,tripKm:after.tripKm,finishedAt:after.updatedAt};
}
