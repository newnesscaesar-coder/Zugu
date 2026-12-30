import test from 'node:test';
import assert from 'node:assert/strict';
import {createBackNavigation,EXIT_WINDOW_MS} from '../www/integrations/back-navigation.mjs';

const home={modalOpen:false,menuOpen:false,signedIn:true,authMode:'signin',tab:'home'};
const setup=()=>{let time=0;return {back:createBackNavigation(()=>time),advance:ms=>{time+=ms}}};

test('first Home Back prompts and second within two seconds exits',()=>{
 const {back,advance}=setup();
 assert.deepEqual(back.press(home),{type:'prompt'});
 advance(EXIT_WINDOW_MS);
 assert.deepEqual(back.press(home),{type:'exit'});
 assert.deepEqual(back.press(home),{type:'prompt'});
});
test('expired window prompts again and never exits on a single Back',()=>{
 const {back,advance}=setup();
 assert.equal(back.press(home).type,'prompt');
 advance(EXIT_WINDOW_MS+1);
 assert.equal(back.press(home).type,'prompt');
 advance(100);
 assert.equal(back.press(home).type,'exit');
});
test('modal and drawer are dismissed first, clearing pending exit',()=>{
 const {back}=setup();
 assert.equal(back.press(home).type,'prompt');
 assert.equal(back.press({...home,modalOpen:true,menuOpen:true}).type,'close-modal');
 assert.equal(back.press({...home,menuOpen:true}).type,'close-menu');
 assert.equal(back.press(home).type,'prompt');
});
test('other pages navigate back without triggering an exit',()=>{
 const {back}=setup();
 back.press(home);
 for(const tab of ['trips','wallet','profile','map','help','privacy','about','rate','bug'])assert.deepEqual(back.press({...home,tab}),{type:'navigate',tab:'home'});
 assert.deepEqual(back.press({...home,tab:'settings'}),{type:'navigate',tab:'profile'});
 assert.deepEqual(back.press({...home,tab:'updates'}),{type:'navigate',tab:'settings'});
 assert.equal(back.press(home).type,'prompt');
});
test('interaction/background reset and signed-out navigation remain safe',()=>{
 const {back}=setup();
 back.press(home);back.reset();assert.equal(back.press(home).type,'prompt');
 assert.equal(back.press({...home,signedIn:false,authMode:'signup'}).type,'sign-in');
 assert.equal(back.press({...home,signedIn:false}).type,'exit');
 assert.equal(back.press(home).type,'prompt');
});
