const registrationReleaseEnabled=false; // Enable only in a reviewed release after onboarding security validation.
const base='https://zuguride.com/api/rider-onboarding/v1';
export const documentNames=['id-front','id-back','licence','profile','vehicle-front','vehicle-back','insurance'];
export function createRegistrationService(app,auth){
 const requireUser=()=>{if(!app||!auth?.currentUser)throw Error('Sign in again to continue.');return auth.currentUser};
 async function request(u,route,method='GET',body,contentType='application/json'){
  if(auth.currentUser?.uid!==u.uid)throw Error('Account changed. Sign in again.');
  let response;const headers={Authorization:'Bearer '+await u.getIdToken()};
  if(body!==undefined)headers['Content-Type']=contentType;
  try{response=await fetch(base+route,{method,headers,body,cache:'no-store',credentials:'omit',redirect:'error'})}catch{throw Error('Rider registration is currently unavailable. Check your connection.')}
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(data.error||'Registration is currently unavailable.');
  if(auth.currentUser?.uid!==u.uid)throw Error('Account changed. Sign in again.');
  return data;
 }
 return {
 enabled:registrationReleaseEnabled,
 async load(){if(!registrationReleaseEnabled)throw Error('Rider registration is not open yet.');const u=requireUser();return (await request(u,'/me')).application},
 async submit(fields,files,progress=()=>{}){
 if(!registrationReleaseEnabled)throw Error('Rider registration is not open yet.');
 const u=requireUser();await u.reload();await u.getIdToken(true);if(!u.emailVerified)throw Error('Verify your email first, then return to registration.');if(!u.email)throw Error('Your account needs an email address.');
 for(const name of documentNames){const file=files[name];if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<1||file.size>5*1024*1024)throw Error('Select all seven JPEG, PNG or WebP photos (max 5 MB each).')}
 if(fields.consent!=='on')throw Error('Consent is required before uploading documents.');
 const draft={fullName:fields.fullName,phone:fields.phone,vehicleType:fields.vehicleType,registrationNumber:fields.registrationNumber,consent:true,consentVersion:'rider-documents-v1'};
 const {submissionId}=await request(u,'/me/draft','POST',JSON.stringify(draft));
 for(let i=0;i<documentNames.length;i++){
  const name=documentNames[i],file=files[name];progress(i+1,documentNames.length);
  await request(u,'/me/documents/'+submissionId+'/'+name,'PUT',file,file.type);
 }
 await request(u,'/me/submit','POST',JSON.stringify({submissionId}));
 }
 };
}
