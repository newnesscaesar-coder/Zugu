import express from 'express';
import {initFirebase} from './firebase-runtime.mjs';
import {getFirestore} from 'firebase-admin/firestore';
import {getMessaging} from 'firebase-admin/messaging';
import {startWorker} from './dispatch-worker.mjs';

const firebase=initFirebase();
const worker=startWorker({db:getFirestore(firebase),messaging:getMessaging(firebase),onState:s=>console.log(s.ready?'Dispatch listener ready.':'Dispatch listener unavailable; reconnecting.')});
const app=express();
app.disable('x-powered-by');
app.get('/',(_req,res)=>res.type('text/plain').send('Zugu dispatch backend'));
app.get('/health',(_req,res)=>{res.set('Cache-Control','no-store').status(worker.isReady()?200:503).json({service:'zugu-dispatch',status:worker.isReady()?'ready':'starting'})});
app.use((_req,res)=>res.sendStatus(404));
const port=Number(process.env.PORT||3000);
const server=app.listen(port,'0.0.0.0',()=>console.log('HTTP health endpoint started.'));
function shutdown(){worker.stop();server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),5000).unref()}
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
