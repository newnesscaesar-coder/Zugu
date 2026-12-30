import {deleteApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {getMessaging} from 'firebase-admin/messaging';
import {initFirebase} from './firebase-runtime.mjs';
import {runTick} from './dispatch-worker.mjs';

const firebase=initFirebase();
try{
 const result=await runTick({db:getFirestore(firebase),messaging:getMessaging(firebase)});
 console.log('Dispatch tick complete:',result);
 if(result.failed)process.exitCode=1;
}catch{console.error('Dispatch tick failed. Check hosting credentials and connectivity.');process.exitCode=1}
finally{await deleteApp(firebase)}
