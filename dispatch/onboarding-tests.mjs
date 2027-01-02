import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,updateDoc,writeBatch,serverTimestamp} from 'firebase/firestore';
import {ref,uploadBytes,getBytes} from 'firebase/storage';
const root=new URL('./',import.meta.url), projectId='demo-zugu-onboarding';
test('rider document privacy and atomic admin approval',async()=>{
 const env=await initializeTestEnvironment({projectId,firestore:{rules:readFileSync(new URL('onboarding.firestore.rules',root),'utf8')},storage:{rules:readFileSync(new URL('onboarding.storage.rules',root),'utf8')}});
 try{
 const applicant=env.authenticatedContext('applicant',{email:'applicant@example.test'}),other=env.authenticatedContext('other',{email:'other@example.test'}),admin=env.authenticatedContext('reviewer',{email:'reviewer@example.test',riderAdmin:true});
 const app=(c)=>doc(c.firestore(),'riderApplicationsV1','applicant');
 const dispatch=(c)=>doc(c.firestore(),'dispatchRidersV1','applicant');
 const generation='11111111-1111-4111-8111-111111111111';
 const draft={uid:'applicant',submissionId:generation,fullName:'Synthetic Rider',phone:'+256700000000',email:'applicant@example.test',vehicleType:'boda',registrationNumber:'TEST',status:'draft',updatedAt:serverTimestamp()};
 const record={approved:true,services:['ride:boda','deliver:boda'],online:false,offerId:'',availabilityPreference:'offline',heartbeatAt:serverTimestamp(),pushInstallationId:'',pushRegisteredAt:null};
 await assertFails(setDoc(app(applicant),{...draft,status:'approved'}));
 await assertSucceeds(setDoc(app(applicant),draft));
 await assertFails(getDoc(app(other)));
 await assertFails(setDoc(dispatch(applicant),record));
 const path='riderApplicationsV1/applicant/'+generation+'/id-front';
 const bytes=new Uint8Array([255,216,255,217]);
 await assertFails(uploadBytes(ref(other.storage(),path),bytes,{contentType:'image/jpeg'}));
 await assertSucceeds(uploadBytes(ref(applicant.storage(),path),bytes,{contentType:'image/jpeg'}));
 await assertFails(getBytes(ref(other.storage(),path)));
 await assertSucceeds(getBytes(ref(admin.storage(),path)));
 await assertSucceeds(updateDoc(app(applicant),{status:'pending',submittedAt:serverTimestamp(),updatedAt:serverTimestamp()}));
 await assertFails(uploadBytes(ref(applicant.storage(),'riderApplicationsV1/applicant/'+generation+'/id-back'),bytes,{contentType:'image/jpeg'}));
 await assertFails(updateDoc(app(applicant),{status:'approved',updatedAt:serverTimestamp()}));
 await assertFails(setDoc(dispatch(admin),record));
 const approval=writeBatch(admin.firestore());approval.update(app(admin),{status:'approved',updatedAt:serverTimestamp(),reviewedAt:serverTimestamp(),reviewedBy:'reviewer',reviewReason:''});approval.set(dispatch(admin),record);await assertSucceeds(approval.commit());
 assert.equal((await getDoc(dispatch(applicant))).data().approved,true);
 await assertFails(updateDoc(dispatch(applicant),{approved:false}));
 // A trusted synthetic reservation simulates an active booking.
 await env.withSecurityRulesDisabled(async c=>updateDoc(dispatch(c),{offerId:'active-customer'}));
 const suspension=writeBatch(admin.firestore());suspension.update(app(admin),{status:'suspended',updatedAt:serverTimestamp(),reviewedAt:serverTimestamp(),reviewedBy:'reviewer',reviewReason:'test only'});suspension.set(dispatch(admin),{...record,approved:false});await assertFails(suspension.commit());
 }finally{await env.cleanup()}
});
