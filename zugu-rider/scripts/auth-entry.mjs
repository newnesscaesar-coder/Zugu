import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signInWithPopup, GoogleAuthProvider, signInWithCredential, signOut, updateProfile } from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Geolocation } from '@capacitor/geolocation';
const config=window.RIDER_CONFIG||{};
let auth=null;
try{if(config.firebase?.apiKey)auth=getAuth(initializeApp(config.firebase,'zugu-rider'))}catch(e){console.warn('Rider account setup unavailable.')}
function requireAuth(){if(!auth)throw Error('Account service is not configured. Use the demo preview for now.');return auth}
export const authService={
  ready:!!auth,
  subscribe(fn){if(auth)return onAuthStateChanged(auth,fn);fn(null);return ()=>{}},
  async signIn(email,password){return (await signInWithEmailAndPassword(requireAuth(),email,password)).user},
  async signup(name,email,password){const r=await createUserWithEmailAndPassword(requireAuth(),email,password);if(name)await updateProfile(r.user,{displayName:name});return r.user},
  async reset(email){await sendPasswordResetEmail(requireAuth(),email)},
  async google(){
    const a=requireAuth();
    if(Capacitor.isNativePlatform()){
      const plugin=window.Capacitor?.Plugins?.FirebaseAuthentication;
      if(!plugin?.signInWithGoogle)throw Error('Google sign-in on Android requires the Rider app registration and signing certificate. Email sign-in is available.');
      const result=await plugin.signInWithGoogle();
      if(!result.credential?.idToken)throw Error('Google did not return a sign-in token.');
      return (await signInWithCredential(a,GoogleAuthProvider.credential(result.credential.idToken,result.credential.accessToken||null))).user;
    }
    return (await signInWithPopup(a,new GoogleAuthProvider())).user;
  },
  async signOut(){if(auth)await signOut(auth);if(window.Capacitor?.Plugins?.FirebaseAuthentication?.signOut)await window.Capacitor.Plugins.FirebaseAuthentication.signOut();}
};
export const native={Capacitor,App,Browser,Geolocation};
