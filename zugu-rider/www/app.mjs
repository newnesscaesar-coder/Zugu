import {authService,native} from './integrations/auth.mjs';
import {openRiderMap} from './integrations/maps.mjs';
import {fetchRiderRelease,shouldPromptUpdate} from './integrations/updates.mjs';
const config=await fetch('./demo/pricing.json').then(r=>{if(!r.ok)throw Error('Preview policy unavailable');return r.json()});
const icons={
 home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
 trips:'<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M9 10h6M9 14h6M9 18h4"/>',
 wallet:'<path d="M3 7V5a2 2 0 0 1 2-2h14v5M3 7a2 2 0 0 1 2-2h15a1 1 0 0 1 1 1v14H5a2 2 0 0 1-2-2z"/><path d="M21 10h-5a3 3 0 0 0 0 6h5M16 13h.01"/>',
 profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
 arrow:'<path d="m9 6 6 6-6 6"/>',
 power:'<path d="M12 3v9M6.3 6.3a8 8 0 1 0 11.4 0"/>',
 cash:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
 location:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 card:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M7 15h4"/>',
 shield:'<path d="m12 3 8 3v6c0 6-8 9-8 9s-8-3-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 back:'<path d="m15 6-6 6 6 6"/>',
 menu:'<circle cx="5" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="19" cy="12" r="1.8" fill="currentColor"/>',
 map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
 refresh:'<path d="M20 7v5h-5M4 17v-5h5M20 12a8 8 0 0 0-14-5M4 12a8 8 0 0 0 14 5"/>',
 crosshair:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
 settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
 logout:'<path d="M10 4H4v16h6M12 12h9m-4-4 4 4-4 4"/>'
};
const icon=(name,cl='')=>'<svg class="icon '+cl+'" viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>';
const fmt=n=>new Intl.NumberFormat('en-UG').format(n);
const ugx=n=>'UGX '+fmt(n);
const $=sel=>document.querySelector(sel);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Previous sample data cannot authorise or represent a real account.
localStorage.removeItem('zugu-rider-demo-session');
let tab='home';
let timer;
let authMode='signin',account=null,authReady=false;
let mapInstance=null,mapEpoch=0;
let updateInfo={build:null,version:'0.3.0',status:'Check for a newer version.',latest:null,checking:false},lastUpdateCheck=0;
const signedIn=()=>!!account?.uid;
const nameOf=()=>account?.displayName||account?.email?.split('@')[0]||'Rider';
const googleIcon='<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.77 7.18l7.73 6C44.4 37.96 46.98 30.85 46.98 24.55z"/><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a24 24 0 0 0 0 21.56l7.98-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.14 1.44-4.78 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.11 48 24 48z"/></svg>';
function authScreen(){
 const signup=authMode==='signup';
 return '<section class="auth-screen"><div class="auth-hero"><img class="auth-rider-photo" src="assets/onboarding-driver.webp" alt="Zugu driver"><div class="auth-brand"><img src="assets/icon.png" alt="Zugu logo"><strong>Zugu <span>Rider</span></strong></div><div class="auth-copy"><h1>Earn on your terms.</h1><p>Sign in to your Zugu Rider account.</p></div></div><div class="auth-panel"><button class="btn google full" data-action="google">'+googleIcon+' Continue with Google</button><div class="auth-divider"><span>or use email</span></div><form id="auth-form">'+(signup?'<label for="rider-name">Full name</label><input id="rider-name" name="name" autocomplete="name" required placeholder="Your name">':'')+'<label for="rider-email">Email address</label><input id="rider-email" name="email" type="email" autocomplete="email" required placeholder="you@example.com"><label for="rider-password">Password</label><input id="rider-password" name="password" type="password" autocomplete="'+(signup?'new-password':'current-password')+'" minlength="6" required placeholder="At least 6 characters"><button class="btn full block" type="submit">'+(signup?'Create account':'Sign in')+'</button></form><div class="row auth-links"><span class="small muted">'+(signup?'Already have an account?':'New to Zugu Rider?')+'</span><button class="link" data-action="auth-toggle">'+(signup?'Sign in':'Create account')+'</button></div>'+(!signup?'<button class="link" data-action="reset-password">Forgot password?</button>':'')+'<p id="auth-message" class="small muted" role="status" aria-live="polite"></p><button class="link full block" data-action="check-update">Check for updates</button></div></section>';
}
function authMessage(message){const el=$('#auth-message');if(el)el.textContent=message}
function closeMap(){mapEpoch++;mapInstance?.close();mapInstance=null}
function getMapJob(){return null}
function mapScreen(){
 return '<section class="rider-map-screen"><div id="rider-map" aria-label="Google Maps"></div><div class="map-topbar"><button class="round map-control" data-action="map-back" aria-label="Back">'+icon('back')+'</button><h2>Map</h2><button class="round map-control" data-action="map-menu" aria-label="Map options">'+icon('menu')+'</button></div><div class="map-gps"><button class="round map-control" data-action="locate" aria-label="Show my location">'+icon('crosshair')+'</button></div><section class="map-sheet"><div class="sheet-handle"></div><h2>Explore your area</h2><p id="map-status" class="muted small block" role="status">Loading Google Maps…</p><button class="btn full block" data-action="map-back">Back to dashboard</button></section></section>';
}
async function mountMap(){
 const epoch=++mapEpoch,node=$('#rider-map'),status=$('#map-status');
 try{const instance=await openRiderMap(node,msg=>{if(epoch===mapEpoch&&status.isConnected)status.textContent=msg},getMapJob(),window.RIDER_CONFIG?.googleMapsApiKey);if(epoch!==mapEpoch){instance?.close();return}mapInstance=instance;}catch(e){if(epoch===mapEpoch&&status.isConnected)status.textContent=e.message||'Google Maps unavailable';}
}
function settingsScreen(){return '<div class="page-heading row"><button class="round map-control" data-nav="profile" aria-label="Back">'+icon('back')+'</button><h1>Settings</h1><span class="round-spacer"></span></div><div class="card block"><button class="settings-item" data-nav="updates">'+icon('refresh')+'<span><b>App updates</b><small>Check for updates</small></span>'+icon('arrow')+'</button><button class="settings-item" data-action="signout">'+icon('logout')+'<span><b>Sign out</b><small>Return to sign-in</small></span>'+icon('arrow')+'</button></div>'}
function updatesScreen(){return '<div class="page-heading row"><button class="round map-control" data-nav="settings" aria-label="Back">'+icon('back')+'</button><h1>App updates</h1><span class="round-spacer"></span></div><section class="card update-card block"><img src="assets/update-rider.webp" alt="Zugu rider"><h2>Keep Zugu Rider up to date</h2><p id="update-status" class="muted block">'+esc(updateInfo.status)+'</p><p class="small muted block">Installed version '+esc(updateInfo.version)+(updateInfo.build?' · Build '+updateInfo.build:'')+'</p><button class="btn full block" data-action="check-update" '+(updateInfo.checking?'disabled':'')+'>'+icon('refresh')+(updateInfo.checking?'Checking…':'Check for updates')+'</button>'+(updateInfo.latest?'<button class="btn full block" data-action="download-update">Update now '+icon('arrow')+'</button>':'')+'</section>'}
function promptUpdate(manual=false){
 const d=$('#modal');
 if(!shouldPromptUpdate(updateInfo.latest,{manual,modalOpen:d.open,shownTag:sessionStorage.getItem('rider-update-prompt')}))return false;
 showModal('Hey, let’s update!','<div class="update-prompt"><img src="assets/update-rider.webp" alt="Smiling Zugu rider"><p>A new version of Zugu Rider is ready.</p></div>','<button class="btn full" data-action="download-update">Update now</button>');
 sessionStorage.setItem('rider-update-prompt',updateInfo.latest.tag);
 return true;
}
async function checkUpdates(manual=false){
 if(updateInfo.checking)return;
 // Dedupe simultaneous startup/resume, but check whenever returning after that short window.
 if(!manual&&Date.now()-lastUpdateCheck<5000){promptUpdate();return}
 lastUpdateCheck=Date.now();updateInfo.checking=true;updateInfo.status='Checking for the latest version…';if(tab==='updates'&&signedIn())render();
 try{
 if(!native.Capacitor.isNativePlatform()||native.Capacitor.getPlatform()!=='android')throw Error('Automatic APK updates are available on Android.');
 const info=await native.App.getInfo();updateInfo.build=Number(info.build);updateInfo.version=info.version;
 if(!Number.isSafeInteger(updateInfo.build)||updateInfo.build<1)throw Error('Installed build is unavailable.');
 const result=await fetchRiderRelease(updateInfo.build);
 updateInfo.latest=result.available;
 updateInfo.status=result.available?'A new version is ready to install.':result.published?'You are using the latest Zugu Rider release.':'No Zugu Rider release has been published yet.';
 if(result.available)promptUpdate(manual);
 else if(manual)notify(updateInfo.status);
 }catch(e){updateInfo.latest=null;updateInfo.status=e.message||'Could not check for updates. Try again.';if(manual)notify(updateInfo.status)}
 finally{updateInfo.checking=false;if(tab==='updates'&&signedIn())render()}
}
function notify(msg){const t=$('#toast');t.textContent=msg;t.classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('visible'),2600)}
function showModal(title,body,actions=''){const d=$('#modal');d.innerHTML='<h2>'+esc(title)+'</h2>'+body+actions+'<button class="btn secondary full" data-action="close">Close</button>';if(!d.open)d.showModal()}
function go(next){if(tab==="map"&&next!=="map")closeMap();tab=next;render();window.scrollTo({top:0,behavior:'instant'});$('#screen').focus({preventScroll:true})}
function home(){
 return '<div class="row"><div><h1>Welcome, '+esc(nameOf())+'</h1><p class="muted small block">Your Zugu Rider account</p></div></div><section class="hero"><div class="hero-content"><div class="status"><span class="dot"></span>You are offline</div><h2 style="margin-top:10px">Ready to hit the road?</h2><p>Live dispatch and rider approval are not connected yet.</p><button class="btn" disabled>'+icon('power')+' Go online</button></div></section><div class="section-heading"><h2>Earnings</h2><button class="link" data-nav="trips">View bookings</button></div><div class="stats"><div class="card"><p class="small muted">Net earnings</p><div class="value block">—</div></div><div class="card"><p class="small muted">Completed jobs</p><div class="value block">—</div></div></div><button class="card wallet full" data-nav="wallet"><div class="row">'+icon('wallet')+'<div><p class="small muted">Wallet</p><b>Not connected</b></div></div>'+icon('arrow')+'</button><div class="section-heading"><h2>Booking requests</h2></div><div class="card empty"><div><h3>Dispatch unavailable</h3><p class="small muted">Live bookings will appear when dispatch is connected.</p></div>'+icon('location')+'</div>';
}
function trips(){return '<h1>My bookings</h1><div class="card empty block"><div><h3>Booking history unavailable</h3><p class="small muted">Your actual bookings will appear once dispatch is connected.</p></div>'+icon('trips')+'</div>'}
function wallet(){return '<h1>Wallet</h1><div class="balance"><p class="small muted">Net wallet balance</p><div class="value">—</div><p class="small muted block">Wallet service is not connected.</p></div><div class="section-heading"><h2>Transaction history</h2></div><div class="card"><p class="small muted">No live transaction data is available.</p></div><button class="btn secondary full block" data-action="rules">View commission rules</button>'}
function profileScreen(){return '<div class="row"><h1>My profile</h1></div><div class="card block"><div class="row" style="justify-content:start"><div class="profile-photo">'+icon('profile')+'</div><div><h2>'+esc(account?.displayName||account?.email||'Rider')+'</h2><p class="small muted block">'+esc(account?.email||'Signed-in account')+'</p></div></div><div class="section-heading"><h3>Verification</h3><span class="tag">Not verified</span></div><p class="small muted">Rider approval is not connected yet.</p></div><div class="section-heading"><h2>Service categories</h2></div><div class="card"><div class="chip-list"><span class="chip">Ride</span><span class="chip">Deliver</span><span class="chip">Transport</span><span class="chip">Rent</span></div><p class="small muted block">Service approval is required for each vehicle.</p></div><div class="section-heading"><h2>Onboarding checklist</h2></div><div class="card">'+['Driver licence','Vehicle registration','Ownership or authorisation','Insurance and inspection','Passenger capacity / payload','Applicable permits'].map(x=>'<div class="line-item"><span>'+esc(x)+'</span><span class="small muted">Required</span></div>').join('')+'</div><div class="section-heading"><h2>Settings</h2></div><div class="card"><button class="settings-item" data-nav="settings">'+icon('settings')+'<span><b>Settings</b><small>App updates and account</small></span>'+icon('arrow')+'</button></div><div class="section-heading"><h2>Support</h2></div><div class="card"><div class="line-item"><a href="mailto:support@zuguride.com">Contact Zugu support</a>'+icon('arrow')+'</div><div class="line-item"><button class="link" data-action="rules">View commission rules</button>'+icon('arrow')+'</div></div>'}
function render(){
 const app=$('#app');
 app.classList.toggle('auth-mode',!signedIn());
 app.classList.toggle('map-mode',signedIn()&&tab==='map');
 if(!signedIn()){
   if(mapInstance)closeMap();
   $('#screen').innerHTML=authReady?authScreen():'<div class="auth-loading"><img src="assets/icon.png" alt="Zugu logo"><h1>Zugu Rider</h1><p class="muted">Loading…</p></div>';
   $('#navigation').innerHTML='';return;
 }
 if(tab==='map')closeMap();
 $('#screen').innerHTML=({home,trips,wallet,profile:profileScreen,map:mapScreen,settings:settingsScreen,updates:updatesScreen}[tab]||home)();
 $('#navigation').innerHTML=[['home','Home'],['trips','Bookings'],['map','Map'],['wallet','Wallet'],['profile','Profile']].map(([id,label])=>'<button class="nav-btn '+(id===tab?'active':'')+' '+(id==='map'?'nav-map':'')+'" aria-label="'+label+'" title="'+label+'" data-nav="'+id+'" '+(id===tab?'aria-current="page"':'')+'>'+icon(id)+'<span>'+label+'</span></button>').join('');
 if(tab==='map')void mountMap();
}
$('#notice').innerHTML=icon('bell');
$('#notice').addEventListener('click',()=>showModal('Notifications','<p class="muted">Live dispatch and push notifications are not connected yet.</p>'));
document.addEventListener('submit',async e=>{
 if(e.target.id!=='auth-form')return;e.preventDefault();
 const form=e.target,button=form.querySelector('button[type=submit]');button.disabled=true;authMessage('Signing in…');
 const values=new FormData(form);
 try{const user=authMode==='signup'?await authService.signup(values.get('name'),values.get('email'),values.get('password')):await authService.signIn(values.get('email'),values.get('password'));account=user;go('home');}
 catch(err){authMessage(err.code==='auth/invalid-credential'?'Email or password is incorrect.':err.message||'Sign-in failed. Try again.');}
 finally{button.disabled=false;}
});
document.addEventListener('click',async e=>{

 const nav=e.target.closest('[data-nav]');if(nav){go(nav.dataset.nav);return}
 const b=e.target.closest('[data-action]');if(!b||b.disabled)return;
 const action=b.dataset.action;
 try{
 if(action==='auth-toggle'){authMode=authMode==='signin'?'signup':'signin';render();return}
 if(action==='google'){b.disabled=true;authMessage('Opening Google sign-in…');try{account=await authService.google();go('home')}catch(err){authMessage(err.message||'Google sign-in failed.')}finally{b.disabled=false}return}
 if(action==='reset-password'){const email=$('#rider-email');if(!email?.value||!email.checkValidity()){authMessage('Enter your email address first.');return}try{await authService.reset(email.value);authMessage('If this email is registered, check your inbox for a reset link.')}catch(err){authMessage(err.message||'Could not send a reset link.')}return}
 if(action==='signout'){await authService.signOut();account=null;go('home');return}
 if(action==='map-back'){go('home');return}
 if(action==='map-menu'){showModal('Map options','<p class="muted">Show your current location.</p>','<button class="btn full" data-action="locate">Show my location</button>');return}
 if(action==='locate'){if($('#modal').open)$('#modal').close();if(!mapInstance){notify('Wait for Google Maps to load.');return}b.disabled=true;try{const p=await native.Geolocation.getCurrentPosition({enableHighAccuracy:true,timeout:12000});mapInstance?.showLocation(p.coords);notify('Current location displayed')}catch(err){notify('Location is unavailable. Check your phone location permission.')}finally{b.disabled=false}return}
 if(action==='check-update'){await checkUpdates(true);return}
 if(action==='download-update'){if(!updateInfo.latest){notify('No published update available.');return}if($('#modal').open)$('#modal').close();await native.Browser.open({url:updateInfo.latest.url});return}
 if(!signedIn()&&action!=='close')return;
 if(action==='close'){$('#modal').close();promptUpdate();return}
 if(action==='rules'){showModal('Commission rules','<div class="legend block">'+[['Boda ride / delivery',8],['Approved car ride',12],['Tukutuku delivery',8],['Pickup, van and truck delivery',10],['Transport / negotiated jobs',10],['Rent',10]].map(([l,r])=>'<div class="row"><span class="small muted">'+l+'</span><b>'+r+'%</b></div>').join('')+'</div><p class="small muted">Commission excludes tips, refundable deposits, tolls, parking, fuel reimbursements and pass-through expenses. Warning: '+ugx(config.wallet.warning)+'. Booking block: '+ugx(config.wallet.block)+'.</p>');return}
 }catch(err){notify(err.message)}
});
authService.subscribe(user=>{
 account=user;authReady=true;
 if(!signedIn())tab='home';
 render();
});
if(native.Capacitor.isNativePlatform())native.App.addListener('resume',()=>{void checkUpdates()});
render();
// Automatic update checks must not require an account or network authentication.
void checkUpdates();
