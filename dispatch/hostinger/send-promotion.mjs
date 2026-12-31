// Run only by an authorized operator, after approving the campaign and recipients.
// Input: JSON file with {id,role,title,body,uids:[...]} (no invented discounts).
import {readFile} from 'node:fs/promises';
import {getFirestore,Timestamp} from 'firebase-admin/firestore';
import {getMessaging} from 'firebase-admin/messaging';
import {initFirebase} from './firebase-runtime.mjs';
import {safeUid} from './booking-model.mjs';
import {sendActivity} from './activity-worker.mjs';
const config=JSON.parse(await readFile(process.argv[2],'utf8'));
const {id,role,title,body,uids}=config;
if(!/^[a-z0-9-]{3,50}$/.test(id)||!['customer','rider'].includes(role)||typeof title!=='string'||!title.trim()||title.length>70||typeof body!=='string'||!body.trim()||body.length>180||!Array.isArray(uids)||uids.length>500||!uids.every(safeUid))throw Error('Invalid campaign');
const app=initFirebase(),db=getFirestore(app),messaging=getMessaging(app);
let sent=0,skipped=0;
for(const uid of new Set(uids)){
 const pref=await db.doc('dispatchPromotionPreferencesV1/'+uid+'/roles/'+role).get();
 if(pref.get('enabled')!==true){skipped++;continue;}
 await sendActivity({db,messaging,event:{uid,role,id:'promo-'+role+'-'+id,type:'promotion',title,body,createdAt:Timestamp.now()}});
 sent++;
}
console.log(JSON.stringify({processed:sent,skipped}));
