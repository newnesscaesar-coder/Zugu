import {onDocumentWritten} from 'firebase-functions/v2/firestore';
import {initializeApp} from 'firebase-admin/app';
import {getFirestore,Timestamp} from 'firebase-admin/firestore';
import {getMessaging} from 'firebase-admin/messaging';
import {newOffer,canSendOffer,messageForOffer,terminalHistory} from './booking-events.mjs';
initializeApp();
const db=getFirestore();
export const notifyAssignedRider=onDocumentWritten({document:'dispatchOrdersV1/{customerUid}',retry:true},async event=>{
 const before=event.data?.before.data(),after=event.data?.after.data();
 if(!newOffer(before,after))return;
 // Ignore old/retried offers; never send an already accepted or released booking.
 if(Date.now()-(after.createdAt?.toMillis?.()||0)>120000)return;
 const uid=after.assignedRiderUid;
 const [current,rider,devices]=await Promise.all([
   event.data.after.ref.get(),db.doc('dispatchRidersV1/'+uid).get(),
   db.collection('dispatchRiderDevicesV1/'+uid+'/installations').where('updatedAt','>=',Timestamp.fromMillis(Date.now()-30*86400000)).orderBy('updatedAt','desc').limit(10).get()
 ]);
 if(!canSendOffer(current.data(),after,rider.data()))return;
 const byToken=new Map();for(const doc of devices.docs){const token=doc.get('token');if(typeof token==='string'&&token.length)byToken.set(token,doc)}
 if(!byToken.size)return;
 const tokens=[...byToken.keys()];
 const result=await getMessaging().sendEachForMulticast(messageForOffer(after,tokens));
 await Promise.all(result.responses.map(async (r,i)=>{
   if(!['messaging/registration-token-not-registered','messaging/invalid-registration-token'].includes(r.error?.code))return;
   const device=byToken.get(tokens[i]);
   // A newer registration may have replaced this invalid token.
   await db.runTransaction(async tx=>{const current=await tx.get(device.ref);if(current.get('token')===tokens[i])tx.delete(device.ref)});
 }));
});
export const saveRiderBookingHistory=onDocumentWritten({document:'dispatchOrdersV1/{customerUid}',retry:true},async event=>{
 const before=event.data?.before.data(),after=event.data?.after.data();
 const history=terminalHistory(before,after);if(!history)return;
 // A stable booking ID makes retried archive events idempotent.
 await db.doc('dispatchRiderHistoryV1/'+after.assignedRiderUid+'/bookings/'+after.requestId).set(history);
});
