import {validRequestId,safeUid,millis} from './booking-model.mjs';
const copy={
 customer:{
 accepted:[['Your rider accepted','Your Zugu rider has accepted your booking. Open ZuguRide for updates.']],
 completed:[['Thanks for riding with ZuguRide!','We appreciate your trust. See you on your next trip.'],['Journey complete!','Thank you for choosing ZuguRide. We hope to see you again soon.'],['You made it!','Thanks for moving with ZuguRide today.']],
 cancelled:[['Booking cancelled','Your booking was cancelled. Open ZuguRide to make another request.']],
 declined:[['Rider unavailable','Your request was not accepted. You can try another booking.']],
 expired:[['Booking request expired','No rider responded in time. Open ZuguRide to try again.']]},
 rider:{
 completed:[['Great work, Zugu Rider!','Thank you for completing the booking safely. Check your ride history.'],['Another journey completed','Thanks for keeping Uganda moving with ZuguRide.'],['Well done on your booking','Thank you for your service. Take a moment before your next journey.']],
 cancelled:[['Booking cancelled','The booking has been cancelled. Check your dashboard for new requests.']],
 expired:[['Booking request expired','The offer is no longer active. New requests will appear when available.']]}
};
export function activityEvents(order,now=Date.now()){
 if(!validRequestId(order?.requestId)||!safeUid(order.customerUid)||!safeUid(order.assignedRiderUid)||order.customerUid===order.assignedRiderUid)return [];
 const age=now-millis(order.updatedAt);if(!Number.isFinite(age)||age< -10000||age>86400000)return [];
 const variant=parseInt(order.requestId.slice(-4),16);
 return ['customer','rider'].flatMap(role=>{
  const choices=copy[role][order.status];if(!choices)return [];
  const [title,body]=choices[variant%choices.length];
  return [{uid:role==='customer'?order.customerUid:order.assignedRiderUid,role,id:order.requestId+'-'+order.status+'-'+role,type:'booking-'+order.status,title,body,createdAt:order.updatedAt}];
 });
}
export function activityMessage(event,devices){
 return {tokens:devices.map(d=>d.token),notification:{title:event.title,body:event.body},data:{type:'activity',eventId:event.id,role:event.role},android:{priority:'normal',ttl:86400000,notification:{channelId:event.type==='promotion'?'zugu-promotions':'zugu-activity',tag:event.id,visibility:'private'}}};
}
