import {applicationDefault,cert,initializeApp} from 'firebase-admin/app';
export function initFirebase(){
const projectId=process.env.FIREBASE_PROJECT_ID;
if(projectId!=='zuguride-28851'){console.error('Invalid or missing Zugu Firebase project ID.');process.exit(1)}
let credential;
try{
 if(process.env.FIREBASE_SERVICE_ACCOUNT_JSON){
  const value=JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  if(value.project_id!==projectId||!value.client_email||!value.private_key)throw new Error('credential mismatch');
  credential=cert(value);
 }else if(process.env.GOOGLE_APPLICATION_CREDENTIALS){credential=applicationDefault()}
 else throw new Error('missing credentials');
}catch{console.error('Missing or invalid server credential. Configure it securely through hosting settings.');process.exit(1)}
return initializeApp({credential,projectId});
}
