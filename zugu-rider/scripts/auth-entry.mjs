import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, sendEmailVerification, signInWithPopup, GoogleAuthProvider, signInWithCredential, signOut, updateProfile } from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { PushNotifications } from '@capacitor/push-notifications';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import { Geolocation } from '@capacitor/geolocation';
import {createRegistrationService} from './registration-entry.mjs';
import { createDispatchService } from './dispatch-entry.mjs';
const config=window.RIDER_CONFIG||{};
let auth=null, firebaseApp=null;
try{if(config.firebase?.apiKey){firebaseApp=initializeApp(config.firebase,'zugu-rider');auth=getAuth(firebaseApp)}}catch(e){console.warn('Rider account setup unavailable.')}
function requireAuth(){if(!auth)throw Error('Account service is unavailable. Please contact Zugu support.');return auth}
export const authService={
  ready:!!auth,
  subscribe(fn){if(auth)return onAuthStateChanged(auth,fn);fn(null);return ()=>{}},
  async signIn(email,password){return (await signInWithEmailAndPassword(requireAuth(),email,password)).user},
  async signup(name,email,password){const r=await createUserWithEmailAndPassword(requireAuth(),email,password);if(name)await updateProfile(r.user,{displayName:name});await sendEmailVerification(r.user).catch(()=>{});return r.user},
  async reset(email){await sendPasswordResetEmail(requireAuth(),email)},
  async google(){
    const a=requireAuth();
    if(Capacitor.isNativePlatform()){
      const result=await FirebaseAuthentication.signInWithGoogle({skipNativeAuth:true});
      if(!result.credential?.idToken)throw Error('Google did not return a sign-in token.');
      return (await signInWithCredential(a,GoogleAuthProvider.credential(result.credential.idToken,result.credential.accessToken||null))).user;
    }
    return (await signInWithPopup(a,new GoogleAuthProvider())).user;
  },
  async signOut(){if(auth)await signOut(auth);if(Capacitor.isNativePlatform())await FirebaseAuthentication.signOut().catch(()=>{});}
};
export const dispatchService=createDispatchService(firebaseApp,auth);
export const registrationService=createRegistrationService(firebaseApp,auth);
export const native={Capacitor,App,Browser,Geolocation,PushNotifications,LocalNotifications,Share};
