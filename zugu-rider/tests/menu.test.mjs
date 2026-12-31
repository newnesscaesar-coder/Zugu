import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const app=readFileSync(new URL('../www/app.mjs',import.meta.url),'utf8');
const css=readFileSync(new URL('../www/style.css',import.meta.url),'utf8');
const menu=app.slice(app.indexOf('const menuGroups='),app.indexOf('function pageHeader'));
const setup=(signedIn=true)=>{
 const dialog={innerHTML:'',open:false,showModal(){this.open=true},close(){this.open=false}};
 const toggle={setAttribute(key,val){this[key]=val}};
 const ctx=vm.createContext({signedIn:()=>signedIn,$:id=>id==='#rider-menu'?dialog:toggle,icon:n=>'<i>'+n+'</i>',esc:s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;'),notificationStatus:'Alerts <ready>'});
 vm.runInContext(menu,ctx);
 return {ctx,dialog,toggle};
};

test('rider drawer has two groups, nine unique actions, and a close button',()=>{
 const {ctx,dialog,toggle}=setup();
 vm.runInContext('openMenu()',ctx);
 assert.equal(dialog.open,true);
 assert.equal(toggle['aria-expanded'],'true');
 const html=dialog.innerHTML;
 assert.match(html,/id="menu-title">Quick Actions/);
 assert.match(html,/id="drawer-more-title">More in Zugu Rider/);
 const actions=[...html.matchAll(/class="drawer-tile" data-action="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(actions,['menu-trips','menu-notifications','menu-share','menu-help','menu-privacy','menu-about','menu-updates','menu-bug','menu-rate']);
 assert.match(html,/data-action="menu-notifications"[\s\S]*?<b>Notifications<\/b>/);
 assert.doesNotMatch(html,/enable-notifications|data-phone-notification-status/);
 assert.match(app,/else if\(id==='notifications'\)riderNoticeInbox\(\)/);
 assert.match(html,/data-action="close-menu"/);
 assert.match(css,/\.drawer-grid\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/#rider-menu \.drawer-tile\{display:grid;grid-template-columns:32px minmax\(0,1fr\)/);
 assert.match(css,/#rider-menu\{[^}]*width:min\(88vw,360px\)[^}]*overflow:auto/);
 vm.runInContext('closeMenu()',ctx);
 assert.equal(dialog.open,false);
});
test('drawer remains unavailable before sign-in',()=>{
 const {ctx,dialog}=setup(false);
 vm.runInContext('openMenu()',ctx);
 assert.equal(dialog.open,false);
 assert.equal(dialog.innerHTML,'');
});
