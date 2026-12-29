import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('Rider app uses registered native OAuth configuration and dedicated ID',()=>{
 const cfg=JSON.parse(read('../capacitor.config.json')), native=JSON.parse(read('../google-services.json'));
 assert.equal(cfg.appId,'com.zuguride.rider');
 assert.equal(native.client[0].client_info.android_client_info.package_name,cfg.appId);
 assert.equal(native.client[0].client_info.mobilesdk_app_id,'1:536473477871:android:dc2f20e287c97e9737711a');
 assert.equal(native.project_info.project_id,'zuguride-28851');
 assert.ok(native.client[0].oauth_client.some(c=>c.client_type===3&&c.client_id.endsWith('.apps.googleusercontent.com')));
 assert.deepEqual(cfg.plugins.FirebaseAuthentication,{skipNativeAuth:true,providers:['google.com']});
 const pkg=JSON.parse(read('../package.json')), lock=JSON.parse(read('../package-lock.json'));
 assert.equal(pkg.dependencies['@capacitor-firebase/authentication'], lock.packages['node_modules/@capacitor-firebase/authentication'].version);
});
test('native Google provider exchanges a real token, not a demo session',()=>{
 const a=read('../scripts/auth-entry.mjs'), ui=read('../www/app.mjs');
 assert.match(a,/FirebaseAuthentication.signInWithGoogle\(\{skipNativeAuth:true\}\)/);
 assert.match(a,/signInWithCredential\(a,GoogleAuthProvider.credential/);
 assert.match(ui,/const signedIn=\(\)=>!!account\?\.uid/);
 assert.doesNotMatch(ui,/data-action="demo-signin"|demoSession|Demo approved|Simulate repayment/);
 assert.match(ui,/App.addListener\('resume',\(\)=>\{void checkUpdates\(\)\}\)/);
 assert.match(ui,/render\(\);\s*\/\/ Automatic update checks[^\n]+\s*void checkUpdates\(\);/);
});
