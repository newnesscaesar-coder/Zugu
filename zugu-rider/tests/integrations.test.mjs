import {test} from 'node:test';
import assert from 'node:assert/strict';
import {selectRiderRelease,fetchRiderRelease,shouldPromptUpdate} from '../www/integrations/updates.mjs';
import {demoPoints} from '../www/integrations/maps.mjs';
const release=(tag,asset='Zugu-Rider.apk',options={})=>({tag_name:tag,assets:[{name:asset,browser_download_url:'https://github.com/newnesscaesar-coder/Zugu/releases/download/'+tag+'/'+asset}],...options});
test('only signed-channel Rider asset with higher build offered, ignores customer release',()=>{const r=selectRiderRelease([release('android-40001','ZuguRide.apk'),release('rider-android-10005'),release('rider-android-10012'),release('rider-android-10011','ZuguRide.apk')],10004);assert.equal(r.available.version,10012);assert.equal(r.published.tag,'rider-android-10012')});
test('no update for current or newer build',()=>{assert.equal(selectRiderRelease([release('rider-android-10012')],10012).available,null)});
test('no published rider release when only customer releases exist',()=>{assert.deepEqual(selectRiderRelease([release('android-30000','ZuguRide.apk')],1),{published:null,available:null})});
test('exclude malformed links, draft, and prerelease',()=>{const r=selectRiderRelease([release('rider-android-10005','Zugu-Rider.apk',{draft:true}),release('rider-android-10006','Zugu-Rider.apk',{prerelease:true}),{tag_name:'rider-android-10007',assets:[{name:'Zugu-Rider.apk',browser_download_url:'https://example.com/apk'}]}],1);assert.equal(r.available,null)});
test('network failure does not falsely report app is up to date',async()=>{await assert.rejects(()=>fetchRiderRelease(1,async()=>({ok:false})))});
test('demo map points are available only for sample booking identifiers',()=>{assert.equal(demoPoints({id:'live-1'}),null);assert.equal(demoPoints({id:'DEMO-1'}).length,2);assert.deepEqual(demoPoints({id:'DEMO-7'}),demoPoints({id:'DEMO-1'}))});

test('updates can prompt before login and only once per session unless manually checked',()=>{const r={tag:'rider-android-10004'};assert.equal(shouldPromptUpdate(r,{}),true);assert.equal(shouldPromptUpdate(r,{shownTag:r.tag}),false);assert.equal(shouldPromptUpdate(r,{manual:true,shownTag:r.tag}),true);assert.equal(shouldPromptUpdate(r,{modalOpen:true}),false);assert.equal(shouldPromptUpdate(null,{}),false)})
