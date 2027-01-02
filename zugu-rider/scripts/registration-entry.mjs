import {getFirestore,doc,getDoc,setDoc,updateDoc,serverTimestamp} from 'firebase/firestore';
import {getStorage,ref,uploadBytes} from 'firebase/storage';
export const documentNames=['id-front','id-back','licence','profile','vehicle-front','vehicle-back','insurance'];
export function createRegistrationService(app,auth){
 const db=app?getFirestore(app):null, storage=app?getStorage(app):null;
 const requireUser=()=>{if(!db||!auth?.currentUser)throw Error('Sign in again to continue.');return auth.currentUser};
 const record=uid=>doc(db,'riderApplicationsV1',uid);
 return {
 async load(){const u=requireUser();const s=await getDoc(record(u.uid));return s.exists()?s.data():null},
 async submit(fields,files,progress=()=>{}){
 const u=requireUser(),r=record(u.uid),snapshot=await getDoc(r);
 if(snapshot.exists()&&!['draft','rejected'].includes(snapshot.data().status))throw Error('An application is already under review.');
 if(!u.email)throw Error('Your account needs an email address.');
 for(const name of documentNames){const file=files[name];if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<1||file.size>5*1024*1024)throw Error('Select all seven JPEG, PNG or WebP photos (max 5 MB each).')}
 const submissionId=crypto.randomUUID();const draft={uid:u.uid,submissionId,fullName:fields.fullName.trim(),phone:fields.phone.trim(),email:u.email,vehicleType:fields.vehicleType,registrationNumber:fields.registrationNumber.trim().toUpperCase(),status:'draft',updatedAt:serverTimestamp()};
 await setDoc(r,draft);
 for(let i=0;i<documentNames.length;i++){if(auth.currentUser?.uid!==u.uid)throw Error('Account changed. Sign in again.');const name=documentNames[i],file=files[name];progress(i+1,documentNames.length);await uploadBytes(ref(storage,'riderApplicationsV1/'+u.uid+'/'+submissionId+'/'+name),file,{contentType:file.type});}
 if(auth.currentUser?.uid!==u.uid)throw Error('Account changed. Sign in again.');
 await updateDoc(r,{status:'pending',submittedAt:serverTimestamp(),updatedAt:serverTimestamp()});
 }
 };
}
