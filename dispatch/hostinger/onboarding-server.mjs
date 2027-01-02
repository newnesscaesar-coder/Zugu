import {initializeApp,applicationDefault} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore,FieldValue} from 'firebase-admin/firestore';
import {createOnboardingServer,createVault,ApiError,servicesFor,validateReview} from './onboarding-api.mjs';

const projectId=process.env.FIREBASE_PROJECT_ID;
if(projectId!=='zuguride-28851')throw Error('Incorrect Firebase project.');
const app=initializeApp({credential:applicationDefault(),projectId});
const auth=getAuth(app),firestore=getFirestore(app);
const adminEmail=process.env.RIDER_ADMIN_EMAIL,adminUid=process.env.RIDER_ADMIN_UID;
if(!adminEmail||!adminUid)throw Error('Set the verified administrator UID and email.');
const admin=await auth.getUser(adminUid);
if(admin.disabled||!admin.emailVerified||admin.email?.toLowerCase()!==adminEmail.toLowerCase()||!admin.providerData.some(p=>p.providerId==='google.com'))throw Error('Administrator account verification failed.');
const vault=await createVault({root:process.env.RIDER_DOCUMENT_ROOT,key:Buffer.from(process.env.RIDER_DOCUMENT_KEY_B64||'','base64')});
const now=()=>FieldValue.serverTimestamp();
const applications=firestore.collection('riderApplicationsHostingerV1');
const riders=firestore.collection('dispatchRidersV1');
const audits=firestore.collection('riderOnboardingAuditV1');
const limited=(a)=>a?Object.fromEntries(['submissionId','fullName','phone','email','vehicleType','registrationNumber','status','reviewReason','consentVersion'].filter(k=>Object.hasOwn(a,k)).map(k=>[k,a[k]])):null;
const data={
 async load(uid){const s=await applications.doc(uid).get();return s.exists?limited(s.data()):null},
 async start(d){
  const ref=applications.doc(d.uid);
  await firestore.runTransaction(async tx=>{
   const [a,r]=await Promise.all([tx.get(ref),tx.get(riders.doc(d.uid))]);
   if(r.exists&&r.data().approved===true)throw new ApiError(409,'This account is already approved.');
   if(a.exists){
    const prev=a.data();if(!['draft','rejected'].includes(prev.status))throw new ApiError(409,'An application is already under review.');
    if(prev.status==='draft'&&prev.updatedAt?.toMillis()>Date.now()-30000)throw new ApiError(429,'Please wait 30 seconds before starting a replacement draft.');
   }
   tx.set(ref,{...d,consentedAt:now(),updatedAt:now()});
  });
  return d;
 },
 async submit(uid,gen){
  await firestore.runTransaction(async tx=>{
   const ref=applications.doc(uid),s=await tx.get(ref);if(!s.exists||s.data().status!=='draft'||s.data().submissionId!==gen)throw new ApiError(409,'Draft expired or already submitted.');
   tx.update(ref,{status:'pending',submittedAt:now(),updatedAt:now()});
  });
 },
 async overview(){
  const [a,r]=await Promise.all([applications.limit(100).get(),riders.limit(100).get()]);
  return {applications:a.docs.filter(x=>x.data().status!=='draft').map(x=>({id:x.id,...limited(x.data())})),riders:r.docs.map(x=>{const d=x.data();return {id:x.id,approved:d.approved===true,online:d.online===true,offerId:!!d.offerId,availabilityPreference:d.availabilityPreference||'offline',services:Array.isArray(d.services)?d.services:[]}})};
 },
 async audit(actor,target,action,document){await audits.add({actor,target,action,document,at:now()})},
 async review(actor,uid,fields){
  await firestore.runTransaction(async tx=>{
   const a=applications.doc(uid),r=riders.doc(uid),[app,rider]=await Promise.all([tx.get(a),tx.get(r)]);
   const current=app.exists?app.data():null,riderData=rider.exists?rider.data():null;
   const reason=validateReview(current,fields,actor,uid,riderData);
   tx.update(a,{status:fields.next,reviewReason:reason,reviewedBy:actor,reviewedAt:now(),updatedAt:now()});
   if(fields.next!=='rejected')tx.set(r,{approved:fields.next==='approved',services:servicesFor(current.vehicleType),online:false,availabilityPreference:'offline',offerId:'',heartbeatAt:now(),pushInstallationId:'',pushRegisteredAt:null});
   tx.set(audits.doc(),{actor,target:uid,action:'review:'+fields.next,at:now()});
  });
 },
 async history(uid){
  const result=await firestore.collection('dispatchRiderHistoryV1').doc(uid).collection('bookings').orderBy('finishedAt','desc').limit(50).get();
  return result.docs.map(x=>{const d=x.data();return Object.fromEntries(['status','service','vehicle','fareUGX','serviceChargeUGX'].filter(k=>Object.hasOwn(d,k)).map(k=>[k,d[k]]))});
 }
};
const server=createOnboardingServer({verify:async token=>auth.verifyIdToken(token,true),db:data,vault,adminUid,adminEmail,origins:['https://zuguride.com','https://www.zuguride.com','https://localhost','http://localhost'],enabled:process.env.RIDER_REGISTRATION_ENABLED==='true'});
server.listen(Number(process.env.RIDER_ONBOARDING_PORT||3011),'127.0.0.1',()=>console.log('Private rider service ready.'));
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>server.close(()=>process.exit(0)));
