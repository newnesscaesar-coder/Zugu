import {welcomeSlides,welcomeSeen,markWelcomeSeen,slideIndex,riderEntry} from './integrations/onboarding.mjs';
import {mountRegistration} from './integrations/registration.mjs';
import {riderGreeting} from './integrations/greeting.mjs';
import {availability,desiredOnline} from './integrations/availability.mjs';
import {authService,native,dispatchService,registrationService} from './integrations/auth.mjs';
import {securePhotoURL,earningsEstimate,isAssigned} from './integrations/dispatch-model.mjs';
import {openRiderMap} from './integrations/maps.mjs';
import {BOOKING_CHANNEL,notificationRequest,matchingOffer,firstNotification,localOfferNotification,notificationId,createNotificationPermissionRequest} from './integrations/notifications.mjs';
import {fetchRiderRelease,shouldPromptUpdate} from './integrations/updates.mjs';
import {createBackNavigation,EXIT_WINDOW_MS} from './integrations/back-navigation.mjs';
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
 hamburger:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m9 11 6-4m-6 6 6 4"/>',
 bug:'<path d="M8 8 6 6m10 2 2-2M7 12H4m16 0h-3M7 16l-2 2m12-2 2 2M9 7h6a3 3 0 0 1 3 3v6a6 6 0 0 1-12 0v-6a3 3 0 0 1 3-3ZM12 10v7"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
 star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
 support:'<path d="M4 14v-3a8 8 0 0 1 16 0v3M4 12h2v6H4a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2Zm16 0h-2v6h2a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2Zm0 6c0 2-2 3-6 3"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 down:'<path d="m6 9 6 6 6-6"/>',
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
const backNavigation=createBackNavigation();
const EXIT_PROMPT='Press back again to exit';
let authMode='signin',account=null,authReady=false;
let welcomeComplete=welcomeSeen(localStorage),welcomeIndex=0,entry='checking';
let mapInstance=null,mapEpoch=0,selectedOrder=null;
let presence=null,activeOrder=null,dispatchError="",stopDispatch=null,heartbeat=null,lastAlert="",watchUid="";
let trackingEpoch=0,trackingId=null,trackingJob='',lastFixAt=0,lastFix=null,trackingStatus='',publishingFix=false;
let updateInfo={build:null,version:'0.6.0',status:'Check for a newer version.',latest:null,checking:false},lastUpdateCheck=0;
let rideHistory=[],historyError='',stopHistory=null,historyLoading=true;
let notificationStatus='',pushUid='',pushSetup=null,pendingOffer=null,notificationForeground=true,registeredToken='',pushEpoch=0;
let runtime=null,stopRuntime=null,wantedOnline=null,presenceSync=null,presenceError='',lastRegistrationAt=0,registrationPending=false,signingOut=false,permissionSync=false,promotionUid='';
const preferenceKey=uid=>'zugu-rider-online-preference:'+uid;
function onlineMode(){return availability(presence,runtime)}
function saveChoice(uid,value){try{localStorage.setItem(preferenceKey(uid),value?'online':'offline')}catch{}}
function readChoice(uid){try{return localStorage.getItem(preferenceKey(uid))}catch{return null}}
function paintAvailability(){if(tab==='home'&&signedIn())render()}
async function reconcilePresence({remember=false,force=false}={}){
 const uid=watchUid;if(!uid||uid!==account?.uid||!presence?.approved||signingOut||wantedOnline===null||presenceSync)return;
 if(!force&&document.hidden)return;
 const value=wantedOnline;
 if(!force&&value===false&&presence.online!==true)return;
 if(!force&&value===true&&onlineMode()!=='offline'&&presence.heartbeatAt?.toMillis?.()>Date.now()-55000)return;
 presenceError='';const pending=dispatchService.setOnline(uid,value,{remember});
 presenceSync=pending;paintAvailability();
 try{await pending;if(uid===watchUid){presenceError='';if(value!==wantedOnline){presenceSync=null;void reconcilePresence({remember:true,force:true})}}}
 catch{if(uid===watchUid)presenceError='Availability could not be confirmed. Check your connection.'}
 finally{if(presenceSync===pending){presenceSync=null;paintAvailability()}}
}
function refreshNotificationStatus(){
 const mode=onlineMode();
 if(registeredToken&&mode==='push')updateNotificationStatus('Phone bookings enabled — including when Zugu Rider is in the background.');
 else if(registeredToken)updateNotificationStatus('Phone registered. Background notification server is not yet confirmed; keep the app open.');
}

const platformAndroid=()=>native.Capacitor.isNativePlatform()&&native.Capacitor.getPlatform()==='android';
const requestNotificationPermission=platformAndroid()?createNotificationPermissionRequest(native.PushNotifications,localStorage):()=>Promise.resolve();
const notificationChannel={id:BOOKING_CHANNEL,name:'Booking requests',description:'Assigned customer bookings',importance:5,visibility:0,vibration:true,lights:true};
function installationId(){let id=localStorage.getItem('zugu-rider-installation');if(!id){id=crypto.randomUUID();localStorage.setItem('zugu-rider-installation',id)}return id}
function updateNotificationStatus(message){
 notificationStatus=message;document.querySelectorAll('[data-phone-notification-status]').forEach(node=>node.textContent=message);
}
let riderNoticeStop=null,riderNotices=[],riderNightVariant=Math.floor(Math.random()*5);
function riderNoticeInbox(){
 if(account?.uid&&riderNotices.length){localStorage.setItem('zugu-rider-seen:'+account.uid,riderNotices[0].id);refreshBell();}
 const items=riderNotices.map(n=>'<section class="card block"><h3>'+esc(n.title)+'</h3><p class="small muted block">'+esc(n.body)+'</p></section>').join('');
 showModal('Notifications',(activeOrder?'<button class="btn full block" data-action="open-order">View current booking</button>':'')+'<p class="small muted block">Manage phone alerts in Android Settings.</p>'+(items||'<p class="small muted block">No activity notifications yet.</p>'));
}
function handleNotificationTap(data){
 if(data?.type==='activity'&&data.role==='rider'&&account?.uid){riderNoticeInbox();return;}
 const id=notificationRequest(data);if(!id)return;
 pendingOffer=id;
 if(account?.uid&&matchingOffer(id,activeOrder,account.uid)){pendingOffer=null;selectedOrder=id;if($('#modal').open)$('#modal').close();closeMenu();go('map')}
 // A cold start waits for authentication and the server-confirmed order listener.
}
function resolveNotificationTap(){
 if(!pendingOffer||!account?.uid||!presence)return false;
 if(matchingOffer(pendingOffer,activeOrder,account.uid)){const id=pendingOffer;pendingOffer=null;selectedOrder=id;closeMenu();if($('#modal').open)$('#modal').close();go('map');return true}
 if(presence.approved===false||(!presence.offerId&&presence.approved)){pendingOffer=null;notify('This booking is no longer available.');return false}
 return false;
}
function initializePush(){
 if(pushSetup)return pushSetup;
 if(!platformAndroid())return Promise.resolve();
 const push=native.PushNotifications,local=native.LocalNotifications;
 pushSetup=Promise.all([
 push.createChannel(notificationChannel),local.createChannel(notificationChannel),
 push.createChannel({id:'zugu-activity',name:'Booking updates',importance:4,visibility:0}),
 push.createChannel({id:'zugu-promotions',name:'Promotions',importance:2,visibility:0}),
 local.createChannel({id:'zugu-activity',name:'Booking updates',importance:4,visibility:0}),
 local.createChannel({id:'zugu-promotions',name:'Promotions',importance:2,visibility:0}),
 push.addListener('registration',async ({value})=>{
  const uid=pushUid,epoch=pushEpoch;if(!uid||uid!==account?.uid||!presence?.approved)return;
  try{await dispatchService.registerDevice(uid,installationId(),value);if(epoch===pushEpoch&&uid===account?.uid){registeredToken=value;lastRegistrationAt=Date.now();refreshNotificationStatus()}}
  catch{if(epoch===pushEpoch){registeredToken='';updateNotificationStatus('Phone notification registration is awaiting backend activation. Keep the app open for now.')}}
  finally{if(epoch===pushEpoch)registrationPending=false}
 }),
 push.addListener('registrationError',()=>{registrationPending=false;registeredToken='';updateNotificationStatus('Push registration failed. The app will retry automatically.')}),
 push.addListener('pushNotificationReceived',n=>{
  if(n.data?.type==='activity'&&n.data.role==='rider'&&account?.uid&&notificationForeground&&typeof n.data.eventId==='string'){
   const channel=n.data.eventId.startsWith('promo-')?'zugu-promotions':'zugu-activity';
   const uid=account.uid;void local.checkPermissions().then(p=>{if(p.display==='granted'&&notificationForeground&&account?.uid===uid)return local.schedule({notifications:[{id:notificationId(n.data.eventId),title:n.title||'Zugu Rider update',body:n.body||'',channelId:channel,extra:{type:'activity',role:'rider'}}]})}).catch(()=>{});
  }
  const id=notificationRequest(n.data);if(id&&matchingOffer(id,activeOrder,account?.uid))void showPhoneOffer(activeOrder);
 }),
 push.addListener('pushNotificationActionPerformed',action=>handleNotificationTap(action.notification?.data)),
 local.addListener('localNotificationActionPerformed',action=>handleNotificationTap(action.notification?.extra))
 ]).catch(e=>{pushSetup=null;throw e});
 return pushSetup;
}
async function syncPhoneNotifications(){
 if(!platformAndroid()){updateNotificationStatus('Phone notifications are available on Android.');return}
 if(!account?.uid||!presence?.approved||signingOut||registrationPending||permissionSync)return;
 const uid=account.uid;permissionSync=true;
 try{
   await requestNotificationPermission().catch(()=>{});
   await initializePush();if(uid!==account?.uid||!presence?.approved||signingOut)return;
   const permission=await native.PushNotifications.checkPermissions();
   if(uid!==account?.uid||!presence?.approved||signingOut)return;
   if(permission.receive!=='granted'){
     pushUid='';pushEpoch++;registeredToken='';lastRegistrationAt=0;
     if(presence?.pushInstallationId===installationId())await dispatchService.removeDevice(uid,installationId()).catch(()=>{});
     updateNotificationStatus('Phone alerts are disabled in Android Settings.');return}
   if(promotionUid!==uid&&dispatchService.ensurePromotionPreference){
     void dispatchService.ensurePromotionPreference(uid).then(()=>{if(account?.uid===uid)promotionUid=uid}).catch(()=>{});
   }
   if(pushUid===uid&&registeredToken&&Date.now()-lastRegistrationAt<86400000){refreshNotificationStatus();return}
   pushUid=uid;pushEpoch++;registrationPending=true;await native.PushNotifications.register();
   // Native registration callbacks normally settle this within seconds; allow a retry if the OS does not answer.
   const epoch=pushEpoch;setTimeout(()=>{if(epoch===pushEpoch)registrationPending=false},15000);
 }catch{registrationPending=false;updateNotificationStatus('Phone alert registration will retry automatically.')}
 finally{permissionSync=false;if(account?.uid&&account.uid!==uid)void syncPhoneNotifications()}
}
async function showPhoneOffer(j){
 if(!platformAndroid()||!notificationForeground||document.hidden||!account?.uid)return;
 if(!matchingOffer(j.requestId,j,account.uid)||j.status!=='offered')return;
 try{
   await initializePush();const p=await native.LocalNotifications.checkPermissions();
   if(p.display!=='granted'||!notificationForeground||document.hidden||activeOrder?.requestId!==j.requestId||!firstNotification(localStorage,account?.uid,j.requestId))return;
   await native.LocalNotifications.schedule({notifications:[localOfferNotification(j.requestId)]});
 }catch{updateNotificationStatus('Phone notification unavailable. Keep the app open for requests.')}
}
async function disconnectNotifications(uid){
 pushEpoch++;pushUid='';registeredToken='';pendingOffer=null;lastRegistrationAt=0;registrationPending=false;
 if(!platformAndroid())return;
 try{await dispatchService.removeDevice(uid,installationId())}catch{}
 await native.PushNotifications.removeAllDeliveredNotifications().catch(()=>{});
 await native.LocalNotifications.removeAllDeliveredNotifications().catch(()=>{});
 await native.PushNotifications.unregister().catch(()=>{});
}
const signedIn=()=>!!account?.uid;
const nameOf=()=>account?.displayName||account?.email?.split('@')[0]||'Rider';
const googleIcon='<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.77 7.18l7.73 6C44.4 37.96 46.98 30.85 46.98 24.55z"/><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a24 24 0 0 0 0 21.56l7.98-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.14 1.44-4.78 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.11 48 24 48z"/></svg>';
function onWelcome(){return authReady&&!signedIn()&&!welcomeComplete}
function finishWelcome(){welcomeComplete=true;markWelcomeSeen(localStorage);render();window.scrollTo(0,0);$('#screen').focus({preventScroll:true});void requestNotificationPermission().catch(()=>{}).then(()=>promptUpdate());}
function welcomeScreen(){
 const slide=welcomeSlides[welcomeIndex];return '<section class="rider-welcome" aria-label="Welcome to Zugu Rider"><img class="welcome-image" src="'+slide.image+'" alt="" style="object-position:'+slide.position+'"><div class="welcome-shade"></div><div class="welcome-top"><div class="welcome-brand"><img src="assets/icon.png" alt=""><strong>Zugu <span>Rider</span></strong></div><button class="welcome-skip" data-action="welcome-skip">Skip</button></div><div class="welcome-copy"><div class="welcome-dots" aria-label="Introduction pages">'+welcomeSlides.map((_,i)=>'<button class="welcome-dot '+(i===welcomeIndex?'selected':'')+'" data-action="welcome-slide" data-index="'+i+'" aria-label="Page '+(i+1)+'" '+(i===welcomeIndex?'aria-current="step"':'')+'></button>').join('')+'</div><h1>'+slide.title+'</h1><p>'+slide.description+'</p><button class="btn full welcome-next" data-action="welcome-next">'+(welcomeIndex===welcomeSlides.length-1?'Get started':'Next')+icon('arrow')+'</button><button class="welcome-login" data-action="welcome-skip">Already a rider? Sign in</button></div></section>';
}
function registrationGate(){
 const application=entry==='application';
 return '<section class="rider-entry"><div class="entry-brand"><img src="assets/icon.png" alt="Zugu Rider"><button class="link" data-action="signout">Sign out</button></div><div class="entry-photo"><img src="assets/onboarding-driver.webp" alt="Zugu driver"></div><div class="entry-content"><div class="entry-account">'+profilePhoto()+'<div><span class="small muted">Signed in as</span><strong>'+esc(nameOf())+'</strong></div></div><h1>'+(application?'Become a Zugu Rider':entry==='connection-error'?'Could not check approval':'Checking your account…')+'</h1><p class="muted">'+(application?'Your account is signed in. Complete rider registration and wait for approval before receiving bookings.':entry==='connection-error'?'Connect to the internet to check your rider approval. Your booking access has not been changed.':'We are checking your rider approval securely.')+'</p>'+(application?'<ol class="entry-steps"><li class="done"><span>'+icon('check')+'</span><div><b>Sign in</b><small>Account connected</small></div></li><li class="current"><span>2</span><div><b>Rider registration</b><small>Vehicle and document verification</small></div></li><li><span>3</span><div><b>Administrator approval</b><small>Start receiving bookings once approved</small></div></li></ol><div id="entry-registration-root"></div><button class="link full block" data-action="copy-rider-id">Copy rider account ID</button>':entry==='connection-error'?'<button class="btn full block" data-action="retry-approval">Try again</button>':'<p class="entry-progress" role="status">Connecting securely…</p>')+'<div class="entry-help"><a href="mailto:support@zuguride.com">Help &amp; support</a><button class="link" data-action="check-update">Check for updates</button></div></div></section>';
}
function authScreen(){
 const signup=authMode==='signup';
 return '<section class="auth-screen"><div class="auth-hero"><img class="auth-rider-photo" src="assets/onboarding-driver.webp" alt="Zugu driver"><div class="auth-brand"><img src="assets/icon.png" alt="Zugu logo"><strong>Zugu <span>Rider</span></strong></div><div class="auth-copy"><h1>Earn on your terms.</h1><p>Sign in to your account, then register as a rider if you’re new.</p></div></div><div class="auth-panel"><button class="btn google full" data-action="google">'+googleIcon+' Continue with Google</button><div class="auth-divider"><span>or use email</span></div><form id="auth-form">'+(signup?'<label for="rider-name">Full name</label><input id="rider-name" name="name" autocomplete="name" required placeholder="Your name">':'')+'<label for="rider-email">Email address</label><input id="rider-email" name="email" type="email" autocomplete="email" required placeholder="you@example.com"><label for="rider-password">Password</label><input id="rider-password" name="password" type="password" autocomplete="'+(signup?'new-password':'current-password')+'" minlength="6" required placeholder="At least 6 characters"><button class="btn full block" type="submit">'+(signup?'Create account':'Sign in')+'</button></form><div class="row auth-links"><span class="small muted">'+(signup?'Already have an account?':'New to Zugu Rider?')+'</span><button class="link" data-action="auth-toggle">'+(signup?'Sign in':'Create account')+'</button></div>'+(!signup?'<button class="link" data-action="reset-password">Forgot password?</button>':'')+'<p id="auth-message" class="small muted" role="status" aria-live="polite"></p><button class="link full block" data-action="check-update">Check for updates</button></div></section>';
}
function authMessage(message){const el=$('#auth-message');if(el)el.textContent=message}
function closeMap(){mapEpoch++;mapInstance?.close();mapInstance=null}
function profilePhoto(){const url=securePhotoURL(account);return '<div class="profile-photo">'+icon('profile')+(url?'<img class="account-photo" src="'+esc(url)+'" alt="Account profile picture" referrerpolicy="no-referrer">':'')+'</div>'}
function jobTitle(j){return (j.service==='ride'?'Ride':'Delivery')+' · '+({'boda':'Boda','standard':'Standard car','xl':'XL car','premium':'Premium car','tukutuku':'Tukutuku','pickup':'Pickup','van':'Van','light-truck':'Light truck','medium-truck':'Medium truck','large-truck':'Large truck'}[j.vehicle]||j.vehicle)}
function getMapJob(){return selectedOrder&&activeOrder?.requestId===selectedOrder&&isAssigned(activeOrder,account?.uid)?activeOrder:null}
function fareCard(j){
 const q=earningsEstimate(config,j);
 return '<div class="pickup-metrics"><div><span class="small muted">Customer fare</span><strong>'+ugx(j.fareUGX)+'</strong></div><div><span class="small muted">Estimated earnings</span><strong class="green">'+(q?ugx(q.net):'Unavailable')+'</strong></div></div>'+(q?'<p class="small muted block">After '+q.rate+'% commission'+(q.passThrough?' · excluding '+ugx(q.passThrough)+' pass-through costs':'')+'. Booking estimate, not a settled payment.</p>':'');
}
function orderCard(j){return '<button class="card incoming-order full" data-action="open-order"><div class="row"><span class="order-bell">'+icon('bell')+'</span><div class="order-summary"><span class="tag">'+(j.status==='offered'?'New booking':'Accepted booking')+'</span><h2>'+esc(jobTitle(j))+'</h2><p class="small muted">'+esc(j.pickup.label)+'</p></div>'+icon('arrow')+'</div><div class="row block"><span class="small muted">Estimated earnings</span><strong class="green">'+(earningsEstimate(config,j)?ugx(earningsEstimate(config,j).net):'Unavailable')+'</strong></div><span class="order-open">'+icon('map')+' Open pickup map</span></button>'}
function orderActions(j){return j.status==='offered'?'<p class="small muted block">Accepting shares your live GPS location with this customer until the booking ends. Keep Zugu Rider open.</p><div class="offer-actions"><button class="btn secondary" data-action="decline-order">Decline</button><button class="btn" data-action="accept-order">Accept booking</button></div>':'<button class="btn full block" data-action="complete-order">Mark completed</button>'}
function mapScreen(){
 const j=getMapJob();
 return '<section class="rider-map-screen"><div class="map-stage"><div id="rider-map" aria-label="Google Maps"></div><div class="map-topbar"><button class="round map-control" data-action="map-back" aria-label="Back">'+icon('back')+'</button><h2>'+(j?'Customer pickup':'Map')+'</h2><button class="round map-control" data-action="map-menu" aria-label="Map options">'+icon('menu')+'</button></div><div class="map-gps"><button class="round map-control" data-action="locate" aria-label="Show my location">'+icon('crosshair')+'</button></div></div><section class="map-sheet"><button class="sheet-toggle" data-action="toggle-sheet" aria-label="Collapse booking details" aria-expanded="true"><span class="sheet-handle"></span>'+icon('down')+'</button><div class="sheet-content">'+(j?'<div class="row"><h2>'+esc(jobTitle(j))+'</h2><span class="tag">'+(j.status==='offered'?'New booking':'Accepted')+'</span></div><div class="pickup-address block">'+icon('location')+'<div><p class="small muted">Customer pickup</p><strong>'+esc(j.pickup.label)+'</strong></div></div><div class="pickup-metrics"><div>'+icon('clock')+'<span class="small muted">Time to pickup</span><strong id="pickup-eta">Calculating…</strong></div><div>'+icon('map')+'<span class="small muted">Distance to pickup</span><strong id="pickup-distance">Calculating…</strong></div></div>'+fareCard(j)+'<p class="small muted block">Destination: '+esc(j.destination.label)+'</p>'+orderActions(j):'<h2>Explore your area</h2><button class="btn full block" data-action="map-back">Back to dashboard</button>')+'<p id="tracking-status" class="small muted block" role="status">'+esc(trackingStatus)+'</p><p id="map-status" class="muted small block" role="status">Loading Google Maps…</p></div></section></section>';
}
function showEta(eta){const t=$('#pickup-eta'),d=$('#pickup-distance');if(t)t.textContent=eta?eta.minutes+' min':'Unavailable';if(d)d.textContent=eta?eta.km.toFixed(1)+' km':'Unavailable'}
async function locateRider(epoch=mapEpoch){
 try{const p=await native.Geolocation.getCurrentPosition({enableHighAccuracy:true,timeout:15000,maximumAge:10000});
  if(epoch!==mapEpoch||!mapInstance)return;
  const eta=await mapInstance.showLocation(p.coords,{recenter:true});
  if(epoch===mapEpoch&&getMapJob())showEta(eta);
 }catch{if(epoch===mapEpoch){if(getMapJob())showEta(null);const el=$('#map-status');if(el)el.textContent='Allow location access to calculate time and distance to pickup.'}}
}
async function mountMap(){
 const epoch=++mapEpoch,node=$('#rider-map'),status=$('#map-status'),job=getMapJob();
 try{const instance=await openRiderMap(node,msg=>{if(epoch===mapEpoch&&status.isConnected)status.textContent=msg},job,window.RIDER_CONFIG?.googleMapsApiKey);if(epoch!==mapEpoch){instance?.close();return}mapInstance=instance;if(instance){if(job?.status==='accepted'&&lastFix){const eta=await instance.showLocation(lastFix);if(epoch===mapEpoch)showEta(eta)}else void locateRider(epoch);}}
 catch(e){if(epoch===mapEpoch&&status.isConnected){status.textContent=e.message||'Google Maps unavailable';if(job)showEta(null)}}
}
function setTrackingStatus(message){
 trackingStatus=message;const node=$('#tracking-status');if(node)node.textContent=message;
}
function stopLiveTracking(){
 trackingEpoch++;const id=trackingId;trackingId=null;trackingJob='';lastFix=null;lastFixAt=0;publishingFix=false;setTrackingStatus('');
 if(id!==null)void native.Geolocation.clearWatch({id}).catch(()=>{});
}
function syncLiveTracking(){
 const j=activeOrder,uid=account?.uid;
 if(!uid||!presence?.approved||!j||j.status!=='accepted'||!isAssigned(j,uid)||document.hidden){if(trackingJob)stopLiveTracking();return}
 if(trackingJob===j.requestId)return;
 stopLiveTracking();trackingJob=j.requestId;const epoch=trackingEpoch;
 setTrackingStatus('Waiting for GPS permission / location…');
 const receive=async(p,err)=>{
   if(epoch!==trackingEpoch||document.hidden||!account||activeOrder?.requestId!==j.requestId||activeOrder?.status!=='accepted')return;
   if(err||!p?.coords){setTrackingStatus('Location sharing paused. Allow GPS access and reopen the booking.');return}
   const age=Date.now()-p.timestamp,c=p.coords;
   if(!Number.isFinite(age)||age>15000||age< -10000||!Number.isFinite(c.latitude)||Math.abs(c.latitude)>90||!Number.isFinite(c.longitude)||Math.abs(c.longitude)>180)return;
   lastFix=c;
   if(mapInstance&&getMapJob()?.requestId===j.requestId){const m=mapInstance;void m.showLocation(c).then(eta=>{if(mapInstance===m&&epoch===trackingEpoch)showEta(eta)}).catch(()=>{})}
   if(publishingFix||Date.now()-lastFixAt<12000)return;
   publishingFix=true;lastFixAt=Date.now();
   const timer=setTimeout(()=>{if(epoch===trackingEpoch)setTrackingStatus('Waiting for network. Customer may see location as unavailable.')},10000);
   try{await dispatchService.publishLocation(uid,j,{lat:c.latitude,lng:c.longitude,time:p.timestamp});if(epoch===trackingEpoch)setTrackingStatus('Live location shared with your customer.')}
   catch{if(epoch===trackingEpoch)setTrackingStatus('Location sharing unavailable. Check connection and app update.')}
   finally{clearTimeout(timer);if(epoch===trackingEpoch)publishingFix=false}
 };
 Promise.resolve(native.Geolocation.watchPosition({enableHighAccuracy:true,timeout:15000,maximumAge:0,minimumUpdateInterval:5000},receive)).then(id=>{
   if(epoch!==trackingEpoch)void native.Geolocation.clearWatch({id}).catch(()=>{});else trackingId=id;
 }).catch(()=>{if(epoch===trackingEpoch)setTrackingStatus('Location sharing unavailable. Allow GPS access, then reopen the app.')});
}
document.addEventListener('visibilitychange',()=>{syncLiveTracking();if(!document.hidden&&presence?.approved){void reconcilePresence({force:true});void syncPhoneNotifications()}});
function stopRiderWatch(){riderNoticeStop?.();riderNoticeStop=null;riderNotices=[];promotionUid='';stopRuntime?.();stopRuntime=null;runtime=null;wantedOnline=null;presenceSync=null;presenceError='';stopLiveTracking();stopDispatch?.();stopDispatch=null;stopHistory?.();stopHistory=null;rideHistory=[];historyLoading=true;historyError='';clearInterval(heartbeat);heartbeat=null;presence=null;activeOrder=null;selectedOrder=null;dispatchError='';lastAlert='';watchUid='';notificationStatus=''}
function updateDispatch(next){
 const before=activeOrder?.requestId+':'+activeOrder?.status;
 presence=next.profile;dispatchError=next.error||'';
 const previousEntry=entry;entry=riderEntry(entry,next);
 if(previousEntry!==entry&&entry==='dashboard')tab='home';
 activeOrder=isAssigned(next.order,account?.uid)?next.order:null;
 syncLiveTracking();
 if(activeOrder?.status==='offered'&&lastAlert!==activeOrder.requestId){lastAlert=activeOrder.requestId;notify('New '+(activeOrder.service==='ride'?'ride':'delivery')+' request');if(pendingOffer!==activeOrder.requestId)void showPhoneOffer(activeOrder);}
 if(presence?.approved&&!signingOut){
   if(wantedOnline===null){
     wantedOnline=desiredOnline(presence,readChoice(account.uid));
     // Restore the rider's chosen/default availability immediately, even when an old heartbeat expired.
     void reconcilePresence({remember:true,force:true});
   }else if(!presenceSync&&!presenceError&&['online','offline'].includes(presence.availabilityPreference)&&wantedOnline!==(presence.availabilityPreference==='online')){
     wantedOnline=presence.availabilityPreference==='online';saveChoice(account.uid,wantedOnline);
   }else if(wantedOnline&&onlineMode()==='offline'&&!presenceSync&&!presenceError)void reconcilePresence({force:true});
   void syncPhoneNotifications();
   refreshNotificationStatus();
 }
 if(entry!=='dashboard'){if(previousEntry==='dashboard'){closeMenu();if($('#modal').open)$('#modal').close();}render();return}
 if(resolveNotificationTap())return;
 if(previousEntry!==entry){render();return}
 const after=activeOrder?.requestId+':'+activeOrder?.status;
 if(tab==='map'&&selectedOrder&&(!activeOrder||activeOrder.requestId!==selectedOrder)){selectedOrder=null;go('home');return}
 if(tab==='map'&&before===after)return;
 if(['home','trips','profile','map'].includes(tab))render();else refreshBell();
}
function startRiderWatch(uid){
 if(watchUid===uid)return;
 stopRiderWatch();if(!uid)return;watchUid=uid;
 if(dispatchService.watchNotices)riderNoticeStop=dispatchService.watchNotices(uid,rows=>{if(watchUid===uid){riderNotices=rows;refreshBell()}});
 try{stopDispatch=dispatchService.watch(uid,updateDispatch)}catch{dispatchError='Dispatch connection unavailable.';entry=riderEntry(entry,{error:dispatchError});render()}
 if(dispatchService.watchHistory)try{stopHistory=dispatchService.watchHistory(uid,next=>{if(watchUid!==uid)return;rideHistory=next.items;historyError=next.error;historyLoading=false;if(tab==='trips')render()})}catch{historyLoading=false;historyError='Ride history unavailable.'}
 else historyLoading=false;
 if(dispatchService.watchRuntime)stopRuntime=dispatchService.watchRuntime(next=>{if(watchUid===uid){runtime=next;refreshNotificationStatus();paintAvailability()}});
 heartbeat=setInterval(()=>{if(watchUid===uid&&presence?.approved&&!document.hidden){void reconcilePresence();void syncPhoneNotifications();paintAvailability()}},60000);
}
function refreshBell(){const bell=$('#notice');if(bell)bell.innerHTML=icon('bell')+((activeOrder?.status==='offered'||(account?.uid&&riderNotices.length&&localStorage.getItem('zugu-rider-seen:'+account.uid)!==riderNotices[0].id))?'<span class="order-indicator"></span>':'')}
const menuGroups=[
 {title:'Quick Actions',entries:[['trips','Ride history','trips'],['notifications','Notifications','bell'],['share','Share app','share'],['help','Help & Support','support']]},
 {title:'More in Zugu Rider',entries:[['privacy','Privacy policy','shield'],['about','About','info'],['updates','App updates','refresh'],['bug','Report bug','bug'],['rate','Rate Zugu Rider','star']]}
];
function menuTile([id,label,glyph]){
 return '<button type="button" class="drawer-tile" data-action="menu-'+id+'"><span class="drawer-icon">'+icon(glyph)+'</span><span class="drawer-label"><b>'+label+'</b></span></button>';
}
function closeMenu(){const d=$('#rider-menu');if(d?.open)d.close()}
function openMenu(){
 if(!signedIn())return;
 const d=$('#rider-menu');
 d.innerHTML='<div class="drawer-inner"><div class="drawer-head"><div><div class="drawer-brand">Zugu<span>Rider</span></div><h2 id="menu-title">'+menuGroups[0].title+'</h2></div><button type="button" class="drawer-close" data-action="close-menu" aria-label="Close menu">'+icon('close')+'</button></div><div class="drawer-grid">'+menuGroups[0].entries.map(menuTile).join('')+'</div><section class="drawer-more" aria-labelledby="drawer-more-title"><h2 id="drawer-more-title">'+menuGroups[1].title+'</h2><div class="drawer-grid">'+menuGroups[1].entries.map(menuTile).join('')+'</div></section></div>';
 d.scrollTop=0;
 $('#menu-toggle').setAttribute('aria-expanded','true');d.showModal();
}
function pageHeader(title){return '<div class="page-heading row"><button class="round map-control" data-nav="home" aria-label="Back">'+icon('back')+'</button><h1>'+title+'</h1><span class="round-spacer"></span></div>'}
function supportPage(kind){
 if(kind==='bug')return pageHeader('Report bug')+'<section class="card"><form id="bug-form"><label for="bug-details">What went wrong?</label><textarea id="bug-details" name="details" required maxlength="2000" rows="6" placeholder="Describe the issue and how it happened"></textarea><button class="btn full block" type="submit">Send bug report</button></form><p class="small muted block">Opens your email app. Do not include customer locations, passwords or payment details.</p></section>';
 if(kind==='privacy')return pageHeader('Privacy policy')+'<section class="card policy"><h2>Account and booking data</h2><p>We use your signed-in account and approved rider record to assign bookings. Your account photo and name are displayed in your app.</p><h2>Location sharing</h2><p>While you have an accepted booking and Zugu Rider is open, your GPS location is shared only with the assigned customer. Sharing stops when the booking ends or the app goes into the background.</p><h2>Notifications and history</h2><p>Notification registration tokens are stored privately to send booking alerts. Phone alerts do not contain customer addresses. Your booking history is visible only to your signed-in account.</p><h2>Contact</h2><p>For privacy requests, contact <a href="mailto:support@zuguride.com">support@zuguride.com</a>.</p></section>';
 if(kind==='about')return pageHeader('About')+'<section class="card about-rider"><img src="assets/icon.png" alt="Zugu Rider"><h2>Zugu Rider</h2><p class="muted">Version '+esc(updateInfo.version)+'</p><p>Receive assigned customer bookings, navigate to pickups and manage your work with ZuguRide.</p><button class="btn secondary full block" data-nav="updates">App updates</button></section>';
 if(kind==='rate')return pageHeader('Rate Zugu Rider')+'<section class="card"><h2>How is your experience?</h2><form id="rate-form"><fieldset class="rating-field"><legend class="small muted">Select a rating</legend>'+[1,2,3,4,5].map(n=>'<label><input type="radio" name="rating" value="'+n+'" required><span>'+icon('star')+' '+n+'</span></label>').join('')+'</fieldset><label for="rate-note">Comments (optional)</label><textarea id="rate-note" name="note" rows="3" maxlength="1000" placeholder="Tell us how we can improve"></textarea><button class="btn full block" type="submit">Send feedback</button></form><p class="small muted block">Your feedback is sent to Zugu support through your email app.</p></section>';
 return pageHeader('Help & support')+'<section class="card policy"><h2>Need assistance?</h2><p>Contact Zugu support for account approval, pickup, booking or app issues.</p><a class="btn full block" href="mailto:support@zuguride.com">Email support</a><button class="btn secondary full block" data-nav="bug">Report a bug</button><p class="small muted block">Manage phone alerts in Android Settings.</p></section>';
}
function sendSupportEmail(subject,body){window.location.href='mailto:support@zuguride.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)}
async function shareApp(){
 let url='https://github.com/newnesscaesar-coder/Zugu/releases/tag/rider-android-10008';
 try{const result=await fetchRiderRelease(0);if(result.published?.url)url=result.published.url}catch{}
 const text='Get Zugu Rider';
 if(native.Capacitor.isNativePlatform()&&native.Share){await native.Share.share({title:'Zugu Rider',text,url});return}
 if(navigator.share){await navigator.share({title:'Zugu Rider',text,url});return}
 await navigator.clipboard.writeText(url);notify('Zugu Rider link copied');
}
function historyCards(){
 if(historyLoading)return '<p class="muted small block">Loading ride history…</p>';
 if(historyError)return '<p class="muted small block">'+esc(historyError)+'</p>';
 if(!rideHistory.length)return '<div class="card empty block"><div><h3>No past bookings</h3><p class="small muted">Completed, declined and cancelled bookings will appear here.</p></div>'+icon('trips')+'</div>';
 return rideHistory.map(j=>{const time=j.finishedAt?.toDate?.();return '<div class="card history-card block"><div class="row"><h3>'+esc(jobTitle(j))+'</h3><span class="tag">'+esc(j.status)+'</span></div><p class="small muted">'+(time?esc(time.toLocaleString('en-UG')):'')+'</p><div class="row block"><span class="small muted">Booking fare</span><strong>'+ugx(j.fareUGX)+'</strong></div></div>'}).join('');
}
function settingsScreen(){return '<div class="page-heading row"><button class="round map-control" data-nav="profile" aria-label="Back">'+icon('back')+'</button><h1>Settings</h1><span class="round-spacer"></span></div><div class="card block"><button class="settings-item" data-nav="updates">'+icon('refresh')+'<span><b>App updates</b><small>Check for updates</small></span>'+icon('arrow')+'</button><button class="settings-item" data-action="signout">'+icon('logout')+'<span><b>Sign out</b><small>Return to sign-in</small></span>'+icon('arrow')+'</button></div>'}
function updatesScreen(){return '<div class="page-heading row"><button class="round map-control" data-nav="settings" aria-label="Back">'+icon('back')+'</button><h1>App updates</h1><span class="round-spacer"></span></div><section class="card update-card block"><img src="assets/update-rider.webp" alt="Zugu rider"><h2>Keep Zugu Rider up to date</h2><p id="update-status" class="muted block">'+esc(updateInfo.status)+'</p><p class="small muted block">Installed version '+esc(updateInfo.version)+(updateInfo.build?' · Build '+updateInfo.build:'')+'</p><button class="btn full block" data-action="check-update" '+(updateInfo.checking?'disabled':'')+'>'+icon('refresh')+(updateInfo.checking?'Checking…':'Check for updates')+'</button>'+(updateInfo.latest?'<button class="btn full block" data-action="download-update">Update now '+icon('arrow')+'</button>':'')+'</section>'}
function promptUpdate(manual=false){
 if(!manual&&!welcomeComplete)return false;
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
function notify(msg,duration=2600){const t=$('#toast');t.textContent=msg;t.classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('visible'),duration)}
function resetBackExit(){backNavigation.reset();const t=$('#toast');if(t?.textContent===EXIT_PROMPT){clearTimeout(timer);t.classList.remove('visible');t.textContent=''}}
async function handleAndroidBack(){
 const action=backNavigation.press({modalOpen:$('#modal').open,menuOpen:$('#rider-menu').open,signedIn:signedIn(),authMode,tab,welcome:onWelcome(),welcomeIndex,entry});
 if(action.type==='prompt'){notify(EXIT_PROMPT,EXIT_WINDOW_MS);return}
 resetBackExit();
 if(action.type==='close-modal'){$('#modal').close();return}
 if(action.type==='close-menu'){closeMenu();return}
 if(action.type==='welcome-back'){welcomeIndex=slideIndex(welcomeIndex-1);render();return}
 if(action.type==='sign-in'){authMode='signin';render();return}
 if(action.type==='navigate'){if(tab==='map')selectedOrder=null;go(action.tab);return}
 if(action.type==='exit'){try{await native.App.exitApp()}catch{notify('Could not close the app. Please try again.')}}
}
function showModal(title,body,actions=''){resetBackExit();const d=$('#modal');d.innerHTML='<h2>'+esc(title)+'</h2>'+body+actions+'<button class="btn secondary full" data-action="close">Close</button>';if(!d.open)d.showModal()}
function go(next){resetBackExit();if(tab==="map"&&next!=="map")closeMap();tab=next;render();window.scrollTo({top:0,behavior:'instant'});$('#screen').focus({preventScroll:true})}
function registrationScreen(){return pageHeader('Rider registration')+'<div id="registration-root"></div>'}
function home(){
 const mode=onlineMode(),online=mode!=='offline'&&wantedOnline!==false&&!presenceSync;
 const busy=!!presenceSync||wantedOnline===null&&!!presence?.approved;
 const statusLabel=presenceError?'Not confirmed':busy?'Connecting…':online?'You are online':wantedOnline&&presence?.approved?'Reconnecting…':'You are offline';
 const availabilityCopy=presenceError||dispatchError||(!presence?.approved?'Rider approval is required before going online.':busy?'Confirming your availability with ZuguRide.':mode==='push'&&online?'Ready for requests, even when the app is in the background.':online?'Waiting for customer requests. Keep the app open until background phone alerts are confirmed.':wantedOnline?'Waiting for the server to confirm availability.':'Go online to receive booking requests.');
 const greeting=riderGreeting(nameOf(),new Date().getHours(),riderNightVariant);
 return '<div class="row rider-greeting"><div><h1>'+esc(greeting.title)+'</h1><p class="muted small block">'+esc(greeting.subtitle)+'</p></div><button class="photo-button" data-nav="profile" aria-label="My profile">'+profilePhoto()+'</button></div><section class="hero"><div class="hero-content"><div class="status'+(online?' online':'')+'"><span class="dot"></span>'+statusLabel+'</div><h2 style="margin-top:10px">'+(online?'Ready for a booking':'Ready to hit the road?')+'</h2><p>'+esc(availabilityCopy)+'</p><button class="btn" data-action="toggle-online" '+(!presence?.approved||busy?'disabled':'')+'>'+icon('power')+(wantedOnline?'Go offline':'Go online')+'</button></div></section>'+(!presence?.approved?'<section class="card block"><h2>Become a rider</h2><p class="small muted">'+(registrationService.enabled?'Submit your details and documents, or check your application.':'New rider registration is opening soon. Documents are not being collected yet.')+'</p><button class="btn full" data-nav="registration">Register / check status</button></section>':'')+'<div class="section-heading"><h2>Booking requests</h2>'+(activeOrder?'<span class="tag">1 active</span>':'')+'</div>'+(activeOrder?orderCard(activeOrder):'<div class="card empty"><div><h3>No booking requests</h3><p class="small muted">'+(online?'New assigned bookings will appear here.':'Go online after approval to receive bookings.')+'</p></div>'+icon('location')+'</div>')+'<div class="section-heading"><h2>Earnings</h2><button class="link" data-nav="trips">View bookings</button></div><div class="stats"><div class="card"><p class="small muted">Net earnings</p><div class="value block">—</div></div><div class="card"><p class="small muted">Completed jobs</p><div class="value block">—</div></div></div><button class="card wallet full" data-nav="wallet"><div class="row">'+icon('wallet')+'<div><p class="small muted">Wallet</p><b>Not connected</b></div></div>'+icon('arrow')+'</button>';
}
function trips(){return pageHeader('Ride history')+(activeOrder?'<div class="section-heading"><h2>Current booking</h2></div>'+orderCard(activeOrder):'<div class="card empty block"><div><h3>No active bookings</h3><p class="small muted">Assigned bookings appear here.</p></div>'+icon('trips')+'</div>')+'<div class="section-heading"><h2>Past bookings</h2></div>'+historyCards()}
function wallet(){return '<h1>Wallet</h1><div class="balance"><p class="small muted">Net wallet balance</p><div class="value">—</div><p class="small muted block">Wallet service is not connected.</p></div><div class="section-heading"><h2>Transaction history</h2></div><div class="card"><p class="small muted">No live transaction data is available.</p></div><button class="btn secondary full block" data-action="rules">View commission rules</button>'}
function profileScreen(){return '<div class="row"><h1>My profile</h1></div><div class="card block"><div class="row" style="justify-content:start">'+profilePhoto()+'<div><h2>'+esc(account?.displayName||account?.email||'Rider')+'</h2><p class="small muted block">'+esc(account?.email||'Signed-in account')+'</p></div></div><div class="section-heading"><h3>Verification</h3><span class="tag">'+(presence?.approved?'Approved':'Not verified')+'</span></div><p class="small muted">'+(presence?.approved?'Your approved services are linked to your account.':registrationService.enabled?'Submit your rider application to activate your account.':'New rider registration is opening soon.')+'</p>'+(!presence?.approved?'<button class="btn full block" data-nav="registration">Register / check status</button>':'')+'<button class="link" data-action="copy-rider-id">Copy rider account ID</button></div><div class="section-heading"><h2>Service categories</h2></div><div class="card"><div class="chip-list"><span class="chip">Ride</span><span class="chip">Deliver</span><span class="chip">Transport</span><span class="chip">Rent</span></div><p class="small muted block">Service approval is required for each vehicle.</p></div><div class="section-heading"><h2>Onboarding checklist</h2></div><div class="card">'+['Driver licence','Vehicle registration','Ownership or authorisation','Insurance and inspection','Passenger capacity / payload','Applicable permits'].map(x=>'<div class="line-item"><span>'+esc(x)+'</span><span class="small muted">Required</span></div>').join('')+'</div><div class="section-heading"><h2>Settings</h2></div><div class="card"><button class="settings-item" data-nav="settings">'+icon('settings')+'<span><b>Settings</b><small>App updates and account</small></span>'+icon('arrow')+'</button></div><div class="section-heading"><h2>Support</h2></div><div class="card"><div class="line-item"><a href="mailto:support@zuguride.com">Contact Zugu support</a>'+icon('arrow')+'</div><div class="line-item"><button class="link" data-action="rules">View commission rules</button>'+icon('arrow')+'</div></div>'}
function render(){
 const app=$('#app');refreshBell();
 app.classList.toggle('auth-mode',!signedIn()||entry!=='dashboard');
 app.classList.toggle('map-mode',signedIn()&&entry==='dashboard'&&tab==='map');
 if(!signedIn()){
   if(mapInstance)closeMap();
   $('#screen').innerHTML=authReady?(onWelcome()?welcomeScreen():authScreen()):'<div class="auth-loading"><img src="assets/icon.png" alt="Zugu logo"><h1>Zugu Rider</h1><p class="muted">Loading…</p></div>';
   $('#navigation').innerHTML='';
   if(onWelcome()){
     const panel=$('.rider-welcome');let start=null;
     panel.addEventListener('touchstart',e=>{start=e.changedTouches[0]},{passive:true});
     panel.addEventListener('touchend',e=>{if(!start)return;const end=e.changedTouches[0],dx=end.screenX-start.screenX,dy=end.screenY-start.screenY;start=null;if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)){welcomeIndex=slideIndex(welcomeIndex+(dx<0?1:-1));render()}},{passive:true});
   }
   return;
 }
 if(entry!=='dashboard'){
   if(mapInstance)closeMap();$('#navigation').innerHTML='';
   const screen=$('#screen');
   if(screen.dataset.entry===entry&&screen.dataset.entryUid===account.uid&&screen.querySelector('.rider-entry'))return;
   screen.dataset.entry=entry;screen.dataset.entryUid=account.uid;screen.innerHTML=registrationGate();
   if(entry==='application')void mountRegistration($('#entry-registration-root'),account,registrationService);
   return;
 }
 delete $('#screen').dataset.entry;delete $('#screen').dataset.entryUid;
 if(tab==='map')closeMap();
 $('#screen').innerHTML=({home,trips,wallet,registration:registrationScreen,profile:profileScreen,map:mapScreen,settings:settingsScreen,updates:updatesScreen,bug:()=>supportPage('bug'),privacy:()=>supportPage('privacy'),about:()=>supportPage('about'),rate:()=>supportPage('rate'),help:()=>supportPage('help')}[tab]||home)();
 $('#navigation').innerHTML=[['home','Home'],['trips','Bookings'],['map','Map'],['wallet','Wallet'],['profile','Profile']].map(([id,label])=>'<button class="nav-btn '+(id===tab?'active':'')+' '+(id==='map'?'nav-map':'')+'" aria-label="'+label+'" title="'+label+'" data-nav="'+id+'" '+(id===tab?'aria-current="page"':'')+'>'+icon(id)+'<span>'+label+'</span></button>').join('');
 if(tab==='map')void mountMap();
 if(tab==='registration')void mountRegistration($('#registration-root'),account,registrationService);
}
$('#menu-toggle').innerHTML=icon('hamburger');
$('#rider-menu').addEventListener('close',()=>{if(!$('#rider-menu').open){$('#menu-toggle').setAttribute('aria-expanded','false');$('#rider-menu').innerHTML=''}});
$('#rider-menu').addEventListener('click',e=>{if(e.target===$('#rider-menu')){const r=e.target.getBoundingClientRect();if(e.clientX>r.right||e.clientX<r.left||e.clientY>r.bottom||e.clientY<r.top)closeMenu()}});
$('#notice').innerHTML=icon('bell');
$('#notice').addEventListener('click',()=>{if(signedIn())riderNoticeInbox()});
document.addEventListener('error',e=>{if(e.target?.classList?.contains('account-photo'))e.target.remove()},true);
document.addEventListener('submit',async e=>{
 if(e.target.id==='bug-form'||e.target.id==='rate-form'){e.preventDefault();const f=new FormData(e.target);if(e.target.id==='bug-form')sendSupportEmail('Zugu Rider bug report','App version: '+updateInfo.version+'\n\n'+f.get('details'));else sendSupportEmail('Zugu Rider feedback','Rating: '+f.get('rating')+'/5\n\n'+f.get('note'));return}
 if(e.target.id!=='auth-form')return;e.preventDefault();
 const form=e.target,button=form.querySelector('button[type=submit]');button.disabled=true;authMessage('Signing in…');
 const values=new FormData(form);
 try{if(authMode==='signup')await authService.signup(values.get('name'),values.get('email'),values.get('password'));else await authService.signIn(values.get('email'),values.get('password'));}
 catch(err){authMessage(err.code==='auth/invalid-credential'?'Email or password is incorrect.':err.message||'Sign-in failed. Try again.');}
 finally{button.disabled=false;}
});
document.addEventListener('click',async e=>{
 resetBackExit();
 const nav=e.target.closest('[data-nav]');if(nav&&signedIn()&&entry==='dashboard'){if(nav.dataset.nav==='map')selectedOrder=null;go(nav.dataset.nav);return}
 const b=e.target.closest('[data-action]');if(!b||b.disabled)return;
 const action=b.dataset.action;
 try{
 if(action==='welcome-skip'&&onWelcome()){finishWelcome();return}
 if(action==='welcome-slide'&&onWelcome()){welcomeIndex=slideIndex(Number(b.dataset.index));render();$('#screen').focus({preventScroll:true});return}
 if(action==='welcome-next'&&onWelcome()){if(welcomeIndex===welcomeSlides.length-1)finishWelcome();else{welcomeIndex++;render();window.scrollTo(0,0);$('#screen').focus({preventScroll:true})}return}
 if(action==='retry-approval'&&signedIn()&&entry==='connection-error'){entry='checking';const uid=account.uid;stopRiderWatch();render();startRiderWatch(uid);return}
 if(action==='auth-toggle'){authMode=authMode==='signin'?'signup':'signin';render();return}
 if(action==='google'){b.disabled=true;authMessage('Opening Google sign-in…');try{await authService.google()}catch(err){authMessage(err.message||'Google sign-in failed.')}finally{b.disabled=false}return}
 if(action==='reset-password'){const email=$('#rider-email');if(!email?.value||!email.checkValidity()){authMessage('Enter your email address first.');return}try{await authService.reset(email.value);authMessage('If this email is registered, check your inbox for a reset link.')}catch(err){authMessage(err.message||'Could not send a reset link.')}return}
 if(action==='signout'){
   if(!signedIn()||signingOut)return;signingOut=true;try{if(presenceSync)await presenceSync.catch(()=>{});if(presence?.approved)await dispatchService.setOnline(account.uid,false);await disconnectNotifications(account.uid);stopRiderWatch();await authService.signOut();account=null;go('home')}finally{signingOut=false}return;
 }
 if(action==='map-back'){selectedOrder=null;go('home');return}
 if(action==='map-menu'){showModal('Map options','<p class="muted">Show your current location.</p>','<button class="btn full" data-action="locate">Show my location</button>');return}
 if(action==='locate'){if(activeOrder?.status==='accepted'&&trackingId===null){stopLiveTracking();syncLiveTracking();}if($('#modal').open)$('#modal').close();if(!mapInstance){notify('Wait for Google Maps to load.');return}b.disabled=true;try{await locateRider()}finally{b.disabled=false}return}
 if(action==='check-update'){await checkUpdates(true);return}
 if(action==='download-update'){if(!updateInfo.latest){notify('No published update available.');return}if($('#modal').open)$('#modal').close();await native.Browser.open({url:updateInfo.latest.url});return}
 if(action==='copy-rider-id'&&signedIn()){await navigator.clipboard.writeText(account.uid);notify('Rider account ID copied');return}
 if((!signedIn()||entry!=='dashboard')&&action!=='close')return;
 if(action==='open-menu'){openMenu();return}
 if(action==='close-menu'){closeMenu();return}
 if(action.startsWith('menu-')){const id=action.slice(5);closeMenu();if(id==='share')await shareApp();else if(id==='notifications')riderNoticeInbox();else go(id);return}
 if(action==='toggle-sheet'){const sheet=$('.map-sheet');if(sheet){const compact=sheet.classList.toggle('collapsed');b.setAttribute('aria-expanded',String(!compact));b.setAttribute('aria-label',compact?'Expand booking details':'Collapse booking details');}return}
 if(action==='close'){$('#modal').close();promptUpdate();return}
 if(action==='toggle-online'){
   if(!presence?.approved||presenceSync)return;wantedOnline=!wantedOnline;saveChoice(account.uid,wantedOnline);
   await reconcilePresence({remember:true,force:true});
   void syncPhoneNotifications();
   if(!wantedOnline&&activeOrder?.status==='offered'){try{await dispatchService.transition(account.uid,activeOrder,'declined')}catch{}}
   return;
 }
 if(action==='open-order'){if(!isAssigned(activeOrder,account?.uid))return;if($('#modal').open)$('#modal').close();selectedOrder=activeOrder.requestId;go('map');return}
 if(['accept-order','decline-order','complete-order'].includes(action)){const j=getMapJob();if(!j)return;const status={'accept-order':'accepted','decline-order':'declined','complete-order':'completed'}[action];if(status==='completed'&&!window.confirm('Mark this booking completed? This does not settle payment.'))return;b.disabled=true;try{await dispatchService.transition(account.uid,j,status);notify(status==='accepted'?'Booking accepted':status==='declined'?'Booking declined':'Booking completed');if(status!=='accepted'){selectedOrder=null;go('home')}}finally{b.disabled=false}return}

 if(action==='rules'){showModal('Commission rules','<div class="legend block">'+[['Boda ride / delivery',8],['Approved car ride',12],['Tukutuku delivery',8],['Pickup, van and truck delivery',10],['Transport / negotiated jobs',10],['Rent',10]].map(([l,r])=>'<div class="row"><span class="small muted">'+l+'</span><b>'+r+'%</b></div>').join('')+'</div><p class="small muted">Commission excludes tips, refundable deposits, tolls, parking, fuel reimbursements and pass-through expenses. Warning: '+ugx(config.wallet.warning)+'. Booking block: '+ugx(config.wallet.block)+'.</p>');return}
 }catch(err){notify(err.message)}
});
authService.subscribe(user=>{
 resetBackExit();
 const changed=account?.uid!==user?.uid;account=user;authReady=true;
 if(!signedIn()){closeMenu();stopRiderWatch();entry='checking';tab='home';authMode='signin'}else{welcomeComplete=true;markWelcomeSeen(localStorage);if(changed){entry='checking';tab='home';}startRiderWatch(user.uid);}
 render();
 if(welcomeComplete)promptUpdate();
});
if(platformAndroid()){
 void initializePush().catch(()=>{});
 if(welcomeComplete)void requestNotificationPermission().then(()=>syncPhoneNotifications()).catch(()=>{});
 native.App.addListener('backButton',handleAndroidBack);
 native.App.addListener('appStateChange',({isActive})=>{resetBackExit();notificationForeground=isActive;if(isActive&&account?.uid&&presence?.approved){void reconcilePresence({force:true});void syncPhoneNotifications()}});
}
if(native.Capacitor.isNativePlatform())native.App.addListener('resume',()=>{void checkUpdates();syncLiveTracking();if(signedIn()&&presence?.approved){void reconcilePresence({force:true});void syncPhoneNotifications()}});
function refreshRiderGreeting(){if(!signedIn())return;const node=$('.rider-greeting');if(!node)return;const g=riderGreeting(nameOf(),new Date().getHours(),riderNightVariant);node.querySelector('h1').textContent=g.title;node.querySelector('p').textContent=g.subtitle;}
setInterval(refreshRiderGreeting,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshRiderGreeting()});
render();
// Automatic update checks must not require an account or network authentication.
void checkUpdates();

