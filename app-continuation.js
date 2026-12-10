(function(){
'use strict';
var app=document.getElementById('app');
var oldShowPage=window.showZuguPage;
var oldOpenService=window.openZuguService;
var oldStartBooking=window.startBooking;
var oldCalculateRoute=window.calculateRoute;
var service='Ride', deliveryKey='boda', rentKey='economy', rentMode='self', rentTerm='day';
var deliveryStops=0, extraKm=0, waiting=0, helpers=0, helperHours=1;
var deliveryCells={boda:[0,0],tukutuku:[1,0],pickup:[2,0],van:[3,0],light:[0,1],medium:[1,1],large:[2,1]};
var deliveryDescriptions={boda:"Documents and small parcels",tukutuku:"Bulky local goods and shop orders",pickup:"Produce, furniture and supplies",van:"Enclosed cartons, stock and fragile goods",light:"Wholesale and shop replenishment · 1–3 t",medium:"Bulk and inter-district cargo · 3–7 t",large:"High-volume wholesale cargo · 7 t+"};
var rentCells={economy:[3,1],standard:[0,2],premium:[2,2],mpv:[3,2],pickup:[0,3],van:[1,3]};
var rates={},rentRates={},pricingBusy=null,pricingError="",quoteRevision=0,walletWarningThreshold=10000,walletBlockThreshold=15000;
async function loadPricingCatalog(){
 if(pricingBusy)return pricingBusy;
 if(!window.firebase||!auth||!auth.currentUser){pricingError="Sign in to load approved prices.";return null}
 pricingBusy=(async function(){
  try{
   var fn=firebase.app().functions("us-central1").httpsCallable("getPricingCatalog");
   var result=await fn({}),c=result.data||{};
   walletWarningThreshold=Number(c.warningOutstandingUGX)||10000;walletBlockThreshold=Number(c.bookingBlockOutstandingUGX)||15000;
   rates={};Object.keys(c.deliver||{}).forEach(function(k){var v=c.deliver[k];rates[k]={label:v.label,use:deliveryDescriptions[k]||v.use||"",base:v.base,km:v.perKm,min:v.minimum,free:v.freeLoadingMin,wait:v.waitingPerMin,stop:v.extraStop,commission:(c.commission.deliver||{})[k],cell:deliveryCells[k]||[0,0]};});
   rentRates={};Object.keys(c.rent||{}).forEach(function(k){var v=c.rent[k];rentRates[k]={label:v.label,self:v.self,driver:v.driver,cell:rentCells[k]||[0,0]};});
   pricingError="";
   return c;
  }catch(e){pricingError=(e&&e.message)||"Pricing service is not available.";throw e}
  finally{pricingBusy=null}
 })();
 return pricingBusy;
}
window.refreshZuguPricing=loadPricingCatalog;
function money(n){return 'UGX '+Math.round(Number(n)||0).toLocaleString('en-UG')}
function esc2(s){return String(s||'').replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function personName(){return user&&(user.displayName||(user.email&&user.email.split('@')[0]))||'there'}
function localHour(){try{return Number(new Intl.DateTimeFormat('en-UG',{timeZone:'Africa/Kampala',hour:'numeric',hourCycle:'h23'}).format(new Date()))}catch(e){return new Date().getHours()}}
function greeting(){var h=localHour();return h<12?'Good morning':h<17?'Good afternoon':'Good evening'}
function injectStyles(){
 if(document.getElementById('zr-continuation-css'))return;
 var s=document.createElement('style');s.id='zr-continuation-css';s.textContent=
 '.zr-bottom-nav{left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);width:calc(100% - 34px);max-width:470px;height:88px;padding:8px 12px;align-items:center;justify-content:space-between;border:1px solid #74d820;border-radius:48px;background:linear-gradient(135deg,#07190bfa,#0a220df5 52%,#06150af5);box-shadow:0 0 8px #6bef35,0 0 24px #3de51a55,inset 0 0 18px #9df73b24;backdrop-filter:blur(18px)}'+
 '.zr-dashboard .zr-bottom-nav{background:linear-gradient(135deg,#07190bfa,#0a220df5 52%,#06150af5);border:1px solid #74d820;border-radius:48px;box-shadow:0 0 8px #6bef35,0 0 24px #3de51a55,inset 0 0 18px #9df73b24}'+
 '.zr-dashboard .zr-bottom-nav button:not(.zr-tab-book){height:68px;min-width:60px;flex:1;padding:6px 4px;border-radius:27px;color:#e6eee5;font-size:14px;font-weight:700}'+
 '.zr-dashboard .zr-bottom-nav button:not(.zr-tab-book) span{font-size:27px;line-height:1.1}'+
 '.zr-dashboard .zr-bottom-nav button.active:not(.zr-tab-book){color:#c8ff20;background:linear-gradient(140deg,#1b5511,#0d2b0c);border:1px solid #91ef2c;box-shadow:0 0 12px #85ee22aa,inset 0 0 13px #a3fa3040}'+
 '.zr-light-theme .zr-dashboard .zr-bottom-nav{background:linear-gradient(135deg,#fafff5f7,#e9f6e5f7)}'+
 '.zr-bottom-nav:before{content:"";position:absolute;inset:-3px;border-radius:50px;border:1px solid #8af34355;pointer-events:none}'+
 '.zr-bottom-nav button:not(.zr-tab-book){height:68px;min-width:72px;flex:1;padding:6px 4px;border-radius:27px;color:#e6eee5;font-size:14px;font-weight:700;transition:all .22s ease}'+
 '.zr-bottom-nav button:not(.zr-tab-book) span{font-size:27px;line-height:1.1}'+
 '.zr-bottom-nav button.active:not(.zr-tab-book){color:#c8ff20;background:linear-gradient(140deg,#1b5511,#0d2b0c);border:1px solid #91ef2c;box-shadow:0 0 12px #85ee22aa,inset 0 0 13px #a3fa3040}'+
 '.zr-dashboard .zr-bottom-nav .zr-tab-book{position:relative;z-index:2;width:78px;height:78px;min-width:78px;flex:0 0 78px;margin-top:-24px;border:2px solid #e9ffb2;border-radius:50%;background:radial-gradient(circle at 34% 26%,#e4ff82,#a8ee00 54%,#70ce05);color:#12210a;font-size:34px;box-shadow:0 0 0 6px #8ce53122,0 0 22px #86f23dee,inset 0 2px 8px #fff8}'+
 '.zr-bottom-nav .zr-tab-book span{font-size:43px;line-height:1}'+
 '.zr-dashboard .zr-bottom-nav .zr-tab-book.active{transform:scale(1.02)}'+
 '.zr-home-greeting button{display:none!important}.zr-dashboard-grid [data-service="Transport"]{display:none!important}'+
 '.btn,.zr-policy-button,.zr-more-grid button,.ride,.zr-service-card,.zr-class-option,.zr-payment-option{border-radius:18px;transition:transform .2s ease,box-shadow .2s ease,border-color .2s ease}'+
 '.btn.primary{background:linear-gradient(110deg,#d4ff70,#a4ec11);box-shadow:0 5px 18px #a2ed2340}'+
 '.btn.google{background:linear-gradient(110deg,#cfff50,#a4e812);color:#13200c;border:1px solid #dbff96;display:flex;align-items:center;justify-content:center;gap:10px}'+
 '.zr-google-mark{width:21px;height:21px;flex:none}'+
 '.zr-extra-screen{padding-bottom:120px;animation:zrPageIn .32s ease both}'+
 '.zr-vehicle-select-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0}'+
 '.zr-vehicle-tile{position:relative;min-height:154px;padding:11px 12px 13px;display:flex;flex-direction:column;justify-content:flex-end;gap:4px;text-align:left;color:#f5faef;border:1px solid #45623e;background:linear-gradient(145deg,#162719,#0d1810);overflow:hidden}'+
 '.zr-vehicle-tile.active{border-color:#b7f522;box-shadow:0 0 0 1px #b7f52280,0 0 20px #86e92933}'+
 '.zr-vehicle-tile b,.zr-vehicle-tile small{position:relative;z-index:2;text-shadow:0 1px 6px #000}'+
 '.zr-vehicle-tile small{font-size:11px;line-height:1.3;color:#e2eadf}'+
 '.zr-atlas{position:absolute;inset:0 0 auto;height:105px;background-image:url("assets/vehicle-atlas.png");background-size:400% 400%;background-repeat:no-repeat;opacity:.96;mask-image:linear-gradient(#000 65%,transparent 100%)}'+
 '.zr-vehicle-tile .zr-tile-shade{position:absolute;inset:28px 0 0;background:linear-gradient(transparent,#07100df2);z-index:1}'+
 '.zr-map-booking{padding:0 14px calc(120px + env(safe-area-inset-bottom))}'+
 '.zr-map-booking #map{height:43dvh;min-height:300px;margin:0 -14px 12px;border-radius:0 0 24px 24px}'+
 '.zr-map-booking .zr-map-heading{display:flex;align-items:center;gap:12px;padding:12px 0}'+
 '.zr-map-booking .zr-map-heading .back{background:#112016;border:1px solid #4a6342;border-radius:14px;width:44px;height:44px}'+
 '.zr-form-card{padding:15px;margin:10px 0;border:1px solid #344b34;border-radius:20px;background:linear-gradient(145deg,#14251a,#0c1710)}'+
 '.zr-form-card input,.zr-form-card select{margin:5px 0 11px;background:#edf3ec;color:#142017;border-radius:12px}'+
 '.zr-quote-line{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid #304232}'+
 '.zr-choice-chip{display:inline-flex;align-items:center;border:1px solid #486343;border-radius:30px;padding:7px 11px;color:#dfff9b;background:#152418;font-size:12px}'+
 '.zr-screen-in{animation:zrPageIn .35s ease both}@keyframes zrPageIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}'+
 'html.zr-light-theme{--bg:#f4f8f1;--surface:#fff;--surface2:#e9f1e4;--ink:#172115;--muted:#53634f;--line:#c4d2bc}html.zr-light-theme body{background:#f4f8f1;color:#172115}html.zr-light-theme main{background:radial-gradient(ellipse at top right,#e3f3d5,#f7faf5 60%)}html.zr-light-theme .zr-bottom-nav{background:linear-gradient(135deg,#fafff5f7,#e9f6e5f7);color:#152413}html.zr-light-theme .zr-bottom-nav button:not(.zr-tab-book){color:#283926}html.zr-light-theme .zr-form-card{background:#fff}'+
 '@media(max-width:370px){.zr-bottom-nav{height:78px;padding:6px 7px}.zr-bottom-nav button:not(.zr-tab-book){min-width:58px;font-size:12px}.zr-dashboard .zr-bottom-nav .zr-tab-book{width:68px;height:68px;min-width:68px;flex-basis:68px}.zr-vehicle-tile{min-height:144px}}'+
 '@media(prefers-reduced-motion:reduce){.zr-screen-in,.zr-extra-screen{animation:none!important}.zr-bottom-nav button{transition:none!important}}';
 document.head.appendChild(s);
}
function rememberAccount(){
 try{if(!user||!user.email)return;var a=JSON.parse(localStorage.getItem('zrSavedAccounts')||'[]');if(!a.some(function(x){return x.email===user.email}))a.unshift({email:user.email,name:user.displayName||user.email.split('@')[0]});localStorage.setItem('zrSavedAccounts',JSON.stringify(a.slice(0,6)))}catch(e){}
}
function pageChanged(){
 if(!app)return;injectStyles();
 var first=app.firstElementChild;if(first&&!first.classList.contains('zr-screen-in'))first.classList.add('zr-screen-in');
 var h=app.querySelector('.zr-home-greeting h2');
 if(h&&user){h.textContent=greeting()+', '+personName()+' 👋'}
 var google=app.querySelector('.btn.google');
 if(google&&!google.querySelector('.zr-google-mark'))google.innerHTML='<svg class="zr-google-mark" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.5v-5.3H5.8a20 20 0 0 0 0 18.1z"/><path fill="#EA4335" d="M24 11.8c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.8 29.5 4 24 4A20 20 0 0 0 5.8 14.9l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4z"/></svg><span>Continue with Google</span>';
 rememberAccount();
}
function tile(label,use,key,cell,selected,onclick,price){
 var x=cell[0]*100/3,y=cell[1]*100/3;
 return '<button class="zr-vehicle-tile '+(selected?'active':'')+'" onclick="'+onclick+'"><span class="zr-atlas" style="background-position:'+x+'% '+y+'%"></span><span class="zr-tile-shade"></span><b>'+label+'</b><small>'+use+(price?'<br>'+price:'')+'</small></button>';
}
function renderService(kind){
 service=kind;app.classList.remove('zr-booking-mode');app.innerHTML='';
 var heading=kind==='Deliver'?'Choose a delivery vehicle':'Choose a rental vehicle';
 var subtitle=kind==='Deliver'?'Compare the delivery options and select the vehicle that fits your parcel.':'Choose a vehicle, rental duration and whether you need a driver.';
 var html='<div class="zr-extra-screen"><div class="zr-page-header"><button class="back" onclick="showZuguPage(\'Home\')">‹</button><strong>'+heading+'</strong><button class="zr-menu-button" aria-label="Open menu" onclick="showZuguPage(\'More\')">☰</button></div><div class="eyebrow">ZuguRide '+kind+'</div><h1 class="title">'+heading+'</h1><p class="sub">'+subtitle+'</p>';
 if(kind==='Deliver'){
   if(!Object.keys(rates).length){html+='<section class="zr-form-card"><p class="sub">'+esc2(pricingError||'Loading approved prices…')+'</p><button class="btn primary" onclick="retryZuguPricing(\''+kind+'\')">Retry pricing</button></section></div>';app.innerHTML=html;loadPricingCatalog().then(function(){renderService(kind)}).catch(function(){});return}
   html+='<div class="zr-vehicle-select-grid">';
   Object.keys(rates).forEach(function(k){var v=rates[k];html+=tile(v.label,v.use,k,v.cell,k===deliveryKey,'selectDeliveryVehicle(\''+k+'\')',money(v.min)+' minimum');});
   html+='</div><section class="zr-form-card"><div class="zr-quote-line"><b>Dispatch</b><span>'+money(rates[deliveryKey].base)+'</span></div><div class="zr-quote-line"><b>Distance rate</b><span>'+money(rates[deliveryKey].km)+'/km</span></div><div class="zr-quote-line"><b>Service minimum</b><span>'+money(rates[deliveryKey].min)+'</span></div><p class="small">Final vehicle assignment must match verified payload and cargo dimensions.</p></section>';
 }else{
   if(!Object.keys(rentRates).length){html+='<section class="zr-form-card"><p class="sub">'+esc2(pricingError||'Loading approved prices…')+'</p><button class="btn primary" onclick="retryZuguPricing(\''+kind+'\')">Retry pricing</button></section></div>';app.innerHTML=html;loadPricingCatalog().then(function(){renderService(kind)}).catch(function(){});return}
   html+='<div class="zr-vehicle-select-grid">';
   Object.keys(rentRates).forEach(function(k){var v=rentRates[k];html+=tile(v.label,'Self-drive from '+money(v.self[1])+' / 24 hours',k,v.cell,k===rentKey,'selectRentVehicle(\''+k+'\')','With driver from '+money(v.driver[1])+'/day');});
   html+='</div><section class="zr-form-card"><label for="zrRentMode">Rental type</label><select id="zrRentMode" onchange="selectRentMode(this.value)"><option value="self" '+(rentMode==='self'?'selected':'')+'>Self-drive</option><option value="driver" '+(rentMode==='driver'?'selected':'')+'>With driver</option></select><label for="zrRentTerm">Hire period</label><select id="zrRentTerm" onchange="selectRentTerm(this.value)"><option value="hour" '+(rentTerm==='hour'?'selected':'')+'>Hourly · 2-hour minimum</option><option value="day" '+(rentTerm==='day'?'selected':'')+'>24 hours</option><option value="week" '+(rentTerm==='week'?'selected':'')+'>7 days</option></select><div class="zr-choice-chip">Selected rate: '+money(rentRates[rentKey][rentMode][rentTerm==='hour'?0:rentTerm==='day'?1:2])+(rentTerm==='hour'?'/hour':rentTerm==='day'?'/24 hours':'/7 days')+'</div><p class="small">The map step records the collection and drop-off locations. Fuel, refundable deposit, mileage and insurance terms must be confirmed before payment.</p></section>';
 }
 html+='<button class="btn primary" onclick="startBooking()">Set pickup and destination →</button><div class="powered">Review the full quote before confirming</div></div>';
 app.innerHTML=html;
}
function mapPage(){
 app.classList.add('zr-booking-mode');
 deliveryStops=0;extraKm=0;waiting=0;helpers=0;helperHours=1;
 pickup=null;destination=null;route=null;
 var isRent=service==='Rent';
 var title=isRent?rentRates[rentKey].label+' rental':'Deliver with '+rates[deliveryKey].label;
 var contactLabel=isRent?'Your contact phone':'Recipient phone number';
 app.innerHTML='<div class="zr-map-booking"><div class="zr-map-heading"><button class="back" onclick="openZuguService(\''+service+'\')">‹</button><div><div class="eyebrow">'+service+' booking</div><strong>'+title+'</strong></div></div><div id="map" class="map"><div class="map-placeholder"><span class="location-dot">●</span><span>Loading Google Map…</span><small>Set your pickup and destination</small></div></div><button type="button" class="btn secondary" id="locateBtn" onclick="locateMe()">◎ Use my current location</button><section class="zr-form-card"><label for="pickupText">Pickup / collection point</label><input id="pickupText" placeholder="Use my current location" readonly><label>Destination / drop-off point</label><div id="destinationSearch"></div><div class="current" id="destinationLabel"></div><div class="current" id="mapStatus">Finding your location…</div></section>'+
 (isRent?'<section class="zr-form-card"><label for="zrRentPhone">'+contactLabel+'</label><input id="zrRentPhone" type="tel" autocomplete="tel" placeholder="+256 7xx xxx xxx" required><label for="zrRentStart">Rental start</label><input id="zrRentStart" type="datetime-local"><label for="zrRentHours">Hours (hourly bookings)</label><input id="zrRentHours" type="number" min="2" max="168" value="2" oninput="updateExtraQuote()"><div class="small">With-driver day includes up to 8 driver service hours; overtime and overnight stays are quoted separately.</div></section>':
 '<section class="zr-form-card"><label for="zrRecipientPhone">Recipient phone — rider will call this number</label><input id="zrRecipientPhone" type="tel" autocomplete="tel" placeholder="+256 7xx xxx xxx" required><label for="zrParcel">Parcel / cargo description</label><input id="zrParcel" type="text" placeholder="Describe the items being delivered" required><label for="zrStops">Additional stops</label><select id="zrStops" onchange="deliveryStops=Number(this.value);updateExtraQuote()"><option value="0">No extra stops</option><option value="1">1 extra stop</option><option value="2">2 extra stops</option><option value="3">3 extra stops</option></select><label for="zrExtraKm">Extra route distance for those stops (km)</label><input id="zrExtraKm" type="number" min="0" step="0.5" value="0" oninput="extraKm=Number(this.value)||0;updateExtraQuote()"><label for="zrWait">Waiting time beyond free loading (minutes)</label><input id="zrWait" type="number" min="0" value="0" oninput="waiting=Number(this.value)||0;updateExtraQuote()"><label for="zrHelpers">Extra helpers (UGX 15,000 per helper/hour)</label><select id="zrHelpers" onchange="helpers=Number(this.value);updateExtraQuote()"><option value="0">No extra helper</option><option value="1">1 helper</option><option value="2">2 helpers</option></select><label for="zrHelperHours">Helper hours</label><input id="zrHelperHours" type="number" min="1" value="1" oninput="helperHours=Math.max(1,Number(this.value)||1);updateExtraQuote()"><label class="zr-consent-check"><input type="checkbox" id="zrConfirmHelpers"><span>I agree to the extra helper charge shown in the quote.</span></label><label for="zrTolls">Tolls / parking (actual cost, UGX)</label><input id="zrTolls" type="number" min="0" value="0" oninput="updateExtraQuote()"><p class="small">Free loading: '+rates[deliveryKey].free+' minutes. Tolls and parking are itemised at actual cost.</p></section>')+
 '<section class="zr-form-card"><div class="eyebrow">Payment method</div><div class="zr-payment-options"><div class="zr-payment-option active"><span>💵</span><b>Cash</b><small>Available now</small></div><div class="zr-payment-option" aria-disabled="true"><span>📱</span><b>Mobile Money / Card</b><small>Payment provider setup pending</small></div></div></section><section class="zr-form-card hidden" id="zrExtraQuote"><h2 class="title">Price estimate</h2><div id="zrQuoteLines"></div><strong id="zrQuoteTotal"></strong></section><button class="btn primary" id="requestBtn" disabled onclick="requestExtraBooking()">Calculate route to continue</button><div class="powered">Prices shown in Ugandan shillings</div></div>';
 if(!rates[deliveryKey]&&!rentRates[rentKey]){setBookingStatus('Approved pricing is not loaded. Return to vehicle selection and retry.');return}
 if(typeof loadMaps==='function')loadMaps();
 if(typeof locateMe==='function')window.setTimeout(locateMe,300);
}
function routePoint(x){return typeof x.lat==='function'?{lat:x.lat(),lng:x.lng()}:x}
function setBookingStatus(msg){var n=document.getElementById('mapStatus');if(n)n.textContent=msg}
async function calculateServiceQuote(){
 await loadPricingCatalog();
 var fn=firebase.app().functions("us-central1").httpsCallable("calculateServiceQuote"),data={service:service.toLowerCase(),vehicleClass:service==="Deliver"?deliveryKey:rentKey};
 if(service==="Deliver"){data.km=route.quote.km;data.extraKm=deliveryStops?extraKm:0;data.extraStops=deliveryStops;data.waitingMinutes=waiting;data.helpers=helpers;data.helperHours=helperHours;data.tollsParkingUGX=Number(document.getElementById("zrTolls")&&document.getElementById("zrTolls").value)||0}
 else {data.mode=rentMode;data.term=rentTerm;data.count=rentTerm==="hour"?Math.max(2,Number(document.getElementById("zrRentHours")&&document.getElementById("zrRentHours").value)||2):1}
 var result=await fn(data);return result.data;
}
async function updateExtraQuote(){
 var box=document.getElementById("zrExtraQuote");if(!box)return;
 var rev=++quoteRevision;box.classList.remove("hidden");
 document.getElementById("zrQuoteLines").innerHTML='<p class="small">Calculating approved price…</p>';
 try{
  if(service==="Deliver"&&(!route||!route.quote))return;
  var q=await calculateServiceQuote();if(rev!==quoteRevision)return;
  var lines=service==="Deliver"?[
   ["Dispatch and route distance",q.breakdown.dispatchAndDistance],
   ["Extra stops and route distance",q.breakdown.extraStopsAndDistance],
   ["Waiting after "+q.breakdown.freeLoadingMinutes+" free minutes",q.breakdown.waiting],
   ["Helpers",q.breakdown.helpers],["Tolls and parking (actual cost)",q.breakdown.passThrough]
  ]:[["Rental service charge",q.fareUGX]];
  document.getElementById("zrQuoteLines").innerHTML=lines.map(function(x){return '<div class="zr-quote-line"><span>'+x[0]+'</span><b>'+money(x[1])+'</b></div>'}).join("");
  document.getElementById("zrQuoteTotal").textContent=(service==="Rent"?"Rental estimate: ":"Estimated total: ")+money(q.fareUGX);
  var btn=document.getElementById("requestBtn");if(btn){btn.disabled=service==="Deliver"?false:!(pickup&&destination);btn.textContent=btn.disabled?"Set pickup and destination":"Request "+(service==="Rent"?"rental":"delivery")+" · "+money(q.fareUGX)}
 }catch(e){
  if(rev!==quoteRevision)return;
  document.getElementById("zrQuoteLines").innerHTML='<p class="small">Secure pricing is not connected yet. Please try again later.</p>';
  var btn2=document.getElementById("requestBtn");if(btn2){btn2.disabled=true;btn2.textContent="Pricing service unavailable"}
 }
}
async function calculateExtraRoute(){
 if(!pickup||!destination||!RouteClass){setBookingStatus('Set your pickup and destination first.');return}
 setBookingStatus('Calculating road route…');
 try{
  var response=await RouteClass.computeRoutes({origin:routePoint(pickup.location),destination:routePoint(destination.location),travelMode:'DRIVING',fields:['distanceMeters','durationMillis','path','viewport']});
  var found=response.routes&&response.routes[0];if(!found)throw new Error('No route');route=found;routePolylines.forEach(function(line){line.setMap(null)});routePolylines=[new google.maps.Polyline({map:map,path:found.path,strokeColor:'#b7f522',strokeOpacity:.9,strokeWeight:6})];if(found.viewport)map.fitBounds(found.viewport);
  var km=found.distanceMeters/1000;route.quote={km:km,minutes:Math.ceil(found.durationMillis/60000)};
  var b=document.getElementById('requestBtn');if(service==='Deliver'){if(b){b.disabled=true;b.textContent='Getting approved price…'}updateExtraQuote()}else{updateExtraQuote()}
  setBookingStatus('Route found. Review the service price and confirm your request.');
 }catch(e){setBookingStatus('Could not calculate this road route. Check Google Maps setup and choose another destination.')}
}
function initializeExtraMap(){
 if(!window.google||!google.maps)return;
 var node=document.getElementById('map');if(!node)return;
 google.maps.importLibrary('maps').then(function(lib){
  map=new lib.Map(node,{center:{lat:0.3476,lng:32.5825},zoom:13,disableDefaultUI:true,zoomControl:true,gestureHandling:'greedy'});
  return google.maps.importLibrary('places');
 }).then(function(lib){
  var search=new lib.PlaceAutocompleteElement();search.placeholder='Enter destination';search.includedRegionCodes=['ug'];search.style.width='100%';search.style.setProperty('--gmpx-color-surface','#edf3ec');search.style.setProperty('--gmpx-color-on-surface','#142017');var slot=document.getElementById('destinationSearch');if(!slot)return;slot.appendChild(search);
  search.addEventListener('gmp-select',async function(e){try{var place=e.placePrediction.toPlace();await place.fetchFields({fields:['displayName','formattedAddress','location']});if(!place.location){setBookingStatus('Select a search result with a map location.');return}destination={location:place.location,label:place.formattedAddress||place.displayName};document.getElementById('destinationLabel').textContent=destination.label;clearRoute();if(pickup)await calculateExtraRoute();else setBookingStatus('Destination set. Set your current pickup point.')}catch(e2){setBookingStatus('Could not load that place. Please select it again.')}});
  return google.maps.importLibrary('routes');
 }).then(function(lib){RouteClass=lib.Route;setBookingStatus('Google Maps ready. Set pickup and choose a destination.');if(pickup&&destination)calculateExtraRoute()}).catch(function(){setBookingStatus('Google Maps could not load. Check the Maps setup and connection.')});
}
async function requestExtraBooking(){
 if(!pickup||!destination||!route||!route.quote){setBookingStatus('Set pickup and destination first.');return}
 var isRent=service==='Rent', phone=(document.getElementById(isRent?'zrRentPhone':'zrRecipientPhone')||{}).value||'';
 if(!/^(?:\+256|0)?7\d{8}$/.test(phone.replace(/[\s-]/g,''))){setBookingStatus('Enter a valid Ugandan mobile number beginning 07 or +256 7.');return}
 var detail=[],total=0,q;
 try{q=await calculateServiceQuote()}catch(e){setBookingStatus('Secure pricing is not connected yet. Please try again later.');return}
 if(isRent){
  var v=rentRates[rentKey],hrs=Math.max(2,Number(document.getElementById('zrRentHours').value)||2);total=q.fareUGX;
  detail=['*ZuguRide vehicle rental request*','Customer: '+personName(),'Vehicle: '+v.label,'Hire type: '+(rentMode==='driver'?'With driver':'Self-drive'),'Duration: '+(rentTerm==='hour'?hrs+' hours':rentTerm==='day'?'24 hours':'7 days'),'Pickup / collection: '+(pickup.label||'Current location'),'Drop-off: '+destination.label,'Contact phone: '+phone,'Estimated rental service charge: '+money(total),'Payment method: Cash (online setup pending)'];
 }else{
  var parcel=(document.getElementById('zrParcel').value||'').trim();if(!parcel){setBookingStatus('Describe the parcel or cargo before requesting delivery.');return}total=q.fareUGX;
  detail=['*ZuguRide delivery request*','Customer: '+personName(),'Vehicle: '+rates[deliveryKey].label,'Parcel / cargo: '+parcel,'Pickup: '+(pickup.label||'Current location'),'Delivery destination: '+destination.label,'Recipient phone — rider call contact: '+phone,'Distance: '+route.quote.km.toFixed(1)+' km','Estimated fare: '+money(q.breakdown.dispatchAndDistance),'Additional stops and route distance: '+money(q.breakdown.extraStopsAndDistance),'Waiting beyond free loading: '+money(q.breakdown.waiting),'Extra helpers: '+money(q.breakdown.helpers),'Tolls and parking (actual cost): '+money(q.breakdown.passThrough),'Estimated total: '+money(total),'Payment method: Cash (online setup pending)','Provider commission: '+q.commissionPercent+'% of completed service charge'];
  if(helpers>0&&!document.getElementById('zrConfirmHelpers').checked){setBookingStatus('Confirm the extra helper charge before requesting this delivery.');return}
 }
 detail.push('Request is a demo booking sent for dispatch confirmation.');
 var url='https://wa.me/256764861546?text='+encodeURIComponent(detail.join('\n'));var native=!!(window.ZRAuth&&window.ZRAuth.Capacitor&&window.ZRAuth.Capacitor.isNativePlatform()),launcher=window.ZRAuth&&window.ZRAuth.AppLauncher,browser=window.ZRAuth&&window.ZRAuth.Browser;
 try{if(native&&launcher&&launcher.openUrl){var result=launcher.openUrl({url:url});if(result&&result.completed===false&&browser)browser.open({url:url})}else if(native&&browser)browser.open({url:url});else window.location.href=url;pushNotice(service+' request prepared',isRent?'Review the rental details in WhatsApp and tap Send.':'The rider will call the recipient number you entered. Review the details in WhatsApp and tap Send.');setBookingStatus('Request details opened in WhatsApp. Tap Send there to submit.')}catch(e){setBookingStatus('Could not open WhatsApp. Check that WhatsApp or a browser is available.')}
}
function pushNotice(title,body){
 var list=[];try{list=JSON.parse(localStorage.getItem('zrNotifications')||'[]')}catch(e){}
 list.unshift({title:title,body:body,at:new Date().toISOString()});localStorage.setItem('zrNotifications',JSON.stringify(list.slice(0,30)));
 if(localStorage.getItem('zrNotifyEnabled')==='yes'&&'Notification'in window&&Notification.permission==='granted')new Notification(title,{body:body});
}
function renderNotifications(){
 var a=[];try{a=JSON.parse(localStorage.getItem('zrNotifications')||'[]')}catch(e){}
 var enabled=localStorage.getItem('zrNotifyEnabled')==='yes';
 app.innerHTML='<div class="zr-extra-screen"><div class="zr-page-header"><button class="back" onclick="showZuguPage(\'Home\')">‹</button><strong>Notifications</strong></div><section class="card"><div class="eyebrow">Stay updated</div><h1 class="title">Booking notifications</h1><p class="sub">Recommended alerts: booking accepted or cancelled, rider assigned or arriving, delivery completion, payment receipts, and wallet warnings near '+money(walletWarningThreshold)+' outstanding.</p><button class="btn primary" onclick="enableZuguNotifications()">'+(enabled?'Notifications enabled':'Enable notifications')+'</button><p class="small">Push alerts for driver status and wallet changes require the rider service and payment backend to be connected.</p></section><h2 class="title">Recent activity</h2>'+(a.length?a.map(function(n){return '<section class="zr-form-card"><b>'+esc2(n.title)+'</b><p class="small">'+esc2(n.body)+'</p><small>'+new Date(n.at).toLocaleString('en-UG')+'</small></section>'}).join(''):'<p class="sub">No notifications yet.</p>')+'</div>'+navBar('Home');
}
function navBar(active){return '<nav class="zr-bottom-nav"><button class="'+(active==='Home'?'active ':'')+'" onclick="showZuguPage(\'Home\')"><span>⌂</span>Home</button><button onclick="showZuguPage(\'Bookings\')"><span>▤</span>Bookings</button><button class="zr-tab-book" onclick="openZuguService(\'Ride\')" aria-label="Book"><span>+</span></button><button onclick="showZuguPage(\'Wallet\')"><span>▣</span>Wallet</button><button onclick="showZuguPage(\'Profile\')"><span>♙</span>Profile</button></nav>'}
function savedAccounts(){try{return JSON.parse(localStorage.getItem('zrSavedAccounts')||'[]')}catch(e){return []}}
function accountPage(){
 rememberAccount();var rows=savedAccounts().map(function(a){return '<button class="zr-policy-button" onclick="switchZuguAccount(\''+encodeURIComponent(a.email)+'\')">'+esc2(a.name)+'<small style="display:block;opacity:.75">'+esc2(a.email)+'</small></button>'}).join('');
 app.innerHTML='<div class="zr-extra-screen"><div class="zr-page-header"><button class="back" onclick="showZuguPage(\'Profile\')">‹</button><strong>Switch account</strong></div><section class="card"><p class="sub">Choose a previously used account. Passwords are never saved here.</p>'+(rows||'<p class="small">No saved accounts on this device yet.</p>')+'<button class="btn secondary" onclick="addZuguAccount()">Add another account</button></section></div>'+navBar('Profile');
}
window.switchZuguAccount=function(encoded){var email=decodeURIComponent(encoded);if(auth&&user){localStorage.setItem('zrLastAccount',email);auth.signOut().then(function(){window.authPage();window.setTimeout(function(){var field=document.getElementById('email');if(field)field.value=email},200)})}else{window.authPage();window.setTimeout(function(){var field=document.getElementById('email');if(field)field.value=email},200)}};
window.addZuguAccount=function(){if(auth&&user)auth.signOut().then(function(){window.authPage()});else window.authPage()};
function renderProfile(){
 rememberAccount();var current=user&&(user.displayName||user.email)||'Guest';
 app.innerHTML='<div class="zr-extra-screen"><div class="zr-page-header"><button class="back" onclick="showZuguPage(\'Home\')">‹</button><strong>Profile</strong></div><section class="card"><div class="eyebrow">Your account</div><h1 class="title">'+esc2(current)+'</h1><button class="zr-policy-button" onclick="showZuguPage(\'Switch Account\')">⇄ &nbsp; Switch account</button><button class="zr-policy-button" onclick="showZuguPage(\'Support\')">☎ &nbsp; Support</button><button class="zr-policy-button" onclick="signOut()">Sign out</button></section></div>'+navBar('Profile');
}
async function renderAdminPricing(){
 app.innerHTML='<div class="zr-extra-screen"><div class="zr-page-header"><button class="back" onclick="showZuguPage(\\'More\\')">‹</button><strong>Admin pricing</strong></div><section class="card"><div class="eyebrow">Restricted controls</div><h1 class="title">Pricing console</h1><p class="sub">Edit approved prices, commissions and wallet thresholds. Changes are checked and audited on the server.</p><textarea id="zrPricingJson" rows="22" spellcheck="false" style="width:100%;background:#101b12;color:#e9f7e5;border:1px solid #536a4a;border-radius:14px;padding:12px;font:12px/1.45 monospace">Loading current settings…</textarea><button class="btn primary" onclick="saveAdminPricing()">Save pricing</button><div id="zrAdminPricingMessage" class="small"></div></section></div>'+navBar('Home');
 try{await loadPricingCatalog();var fn=firebase.app().functions("us-central1").httpsCallable("getPricingCatalog"),res=await fn({}),area=document.getElementById("zrPricingJson");if(area)area.value=JSON.stringify(res.data,null,2)}catch(e){var m=document.getElementById("zrAdminPricingMessage");if(m)m.textContent="Admin pricing is unavailable. Your account needs the admin claim and the server functions must be deployed."}
}
window.saveAdminPricing=async function(){
 var area=document.getElementById("zrPricingJson"),m=document.getElementById("zrAdminPricingMessage");if(!area||!m)return;
 try{var pricing=JSON.parse(area.value),fn=firebase.app().functions("us-central1").httpsCallable("savePricingRules"),res=await fn({pricing:pricing,reason:"Admin pricing console update"});m.textContent=res.data.saved?"Pricing saved and recorded in the audit log.":"Pricing was not saved.";await loadPricingCatalog()}catch(e){m.textContent=(e&&e.message)||"Could not save pricing. Check your admin access and the JSON.";}}
function renderMore(){
 app.innerHTML='<div class="zr-extra-screen"><div class="zr-page-header"><button class="back" onclick="showZuguPage(&quot;Home&quot;)">‹</button><strong>Settings</strong></div><div class="zr-more-grid"><button onclick="showZuguPage(&quot;Support&quot;)"><span>☎</span><b>Support</b><small>Call or email ZuguRide</small></button><button onclick="showZuguPage(&quot;Security&quot;)"><span>🔒</span><b>Safety &amp; security</b><small>App lock and help</small></button><button onclick="showZuguPage(&quot;Notifications&quot;)"><span>♧</span><b>Notifications</b><small>Booking and payment updates</small></button><button onclick="showZuguPage(&quot;App Updates&quot;)"><span>↻</span><b>App updates</b><small>Check or download the latest version</small></button><button data-page="Admin Pricing" onclick="showZuguPage(this.dataset.page)"><span>⚙</span><b>Admin pricing</b><small>Manage approved rates and thresholds</small></button></div><section class="card"><h2>Appearance</h2><p class="sub">Choose the app theme for this device.</p><button class="btn secondary" onclick="toggleZuguTheme()">'+(document.documentElement.classList.contains('zr-light-theme')?'Switch to dark theme':'Switch to light theme')+'</button><button class="zr-policy-button" onclick="showZuguPolicy(&quot;customer&quot;)">Customer Terms &amp; Conditions</button><button class="zr-policy-button" onclick="shareZuguRide()">Share ZuguRide</button><button class="zr-policy-button" onclick="signOut()">Sign out</button></section></div>'+navBar('Home');
}
function renderAppUpdates(){
 app.innerHTML='<div class="zr-extra-screen"><div class="zr-page-header"><button class="back" onclick="showZuguPage(&quot;More&quot;)">‹</button><strong>App updates</strong></div><section class="card"><div class="eyebrow">Keep ZuguRide current</div><h1 class="title">App updates</h1><p class="sub">Check for the latest version and download it whenever you are ready. If you dismissed the update prompt earlier, you can return here later.</p><div id="zrUpdateStatus" class="current">Checking installed version…</div><button class="btn primary" style="margin-top:16px" onclick="checkZuguAppUpdate()">Check and download update</button><p class="small" style="margin-top:12px">The download opens in your browser. Follow Android’s prompts to install the update.</p></section></div>'+navBar('Home');
 if(window.refreshZuguAppUpdateStatus)window.refreshZuguAppUpdateStatus();
}
window.toggleZuguTheme=function(){var light=document.documentElement.classList.toggle('zr-light-theme');localStorage.setItem('zrTheme',light?'light':'dark');renderMore()};
window.enableZuguNotifications=async function(){if(!('Notification'in window)){localStorage.setItem('zrNotifyEnabled','yes');alert('Notifications are saved for this device. Push delivery depends on app notification setup.');return}try{var p=await Notification.requestPermission();if(p==='granted'){localStorage.setItem('zrNotifyEnabled','yes');renderNotifications()}else{setBookingStatus('Notifications were not enabled. You can change this later in device settings.')}}catch(e){alert('Could not enable notifications on this device.')}};
function renderWallet(){
 var wallet={available:0,pending:0,outstanding:0};var html='<div class="zr-extra-screen"><div class="zr-page-header"><button class="back" onclick="showZuguPage(\'Home\')">‹</button><strong>Wallet</strong></div><section class="card"><div class="eyebrow">Provider wallet</div><h1 class="title">Wallet &amp; commission</h1><p class="sub">Separate available, pending and outstanding balances. Cash bookings create commission owed; online bookings deduct commission before provider earnings are credited.</p><div id="zrWalletBalances"><p class="small">Loading wallet…</p></div><p class="small">Warning at '+money(walletWarningThreshold)+' outstanding. New bookings are blocked at '+money(walletBlockThreshold)+' negative; current bookings continue. Balance settlement and online repayment activate when the secure payment backend is connected.</p></section><section class="zr-form-card"><b>Commission guide</b><p class="small">Ride: boda 8%, approved car classes 12%. Delivery: boda/tukutuku 8%; pickup/van/trucks 10%. Rentals 10%. Commission applies to the service charge only, excluding deposits and pass-through costs.</p></section></div>'+navBar('Wallet');
 app.innerHTML=html;
 if(db&&user)db.collection('providerWallets').doc(user.uid).get().then(function(doc){var d=doc.exists?doc.data():{},available=Number(d.available||0),pending=Number(d.pending||0),outstanding=Math.abs(Number(d.outstanding||0)),box=document.getElementById('zrWalletBalances');if(box)box.innerHTML='<div class="zr-quote-line"><span>Available</span><b>'+money(available)+'</b></div><div class="zr-quote-line"><span>Pending</span><b>'+money(pending)+'</b></div><div class="zr-quote-line"><span>Outstanding commission</span><b>'+money(outstanding)+'</b></div>'+(outstanding>=15000?'<div class="notice">Booking access blocked until outstanding commission is settled.</div>':outstanding>=10000?'<div class="notice">Wallet debt is approaching the booking limit.</div>':'')}).catch(function(){var box=document.getElementById('zrWalletBalances');if(box)box.innerHTML='<p class="small">Wallet service is not connected yet. No balance or payment was changed.</p>'});
}
function setActiveTab(name){document.querySelectorAll('.zr-bottom-nav button').forEach(function(b){b.classList.toggle('active',b.textContent.trim()===name)})}
window.retryZuguPricing=function(kind){loadPricingCatalog().then(function(){renderService(kind)}).catch(function(){renderService(kind)})};
window.selectDeliveryVehicle=function(k){if(rates[k])deliveryKey=k;renderService('Deliver')};
window.selectRentVehicle=function(k){if(rentRates[k])rentKey=k;renderService('Rent')};
window.selectRentMode=function(v){rentMode=v==='driver'?'driver':'self';renderService('Rent')};
window.selectRentTerm=function(v){rentTerm=['hour','day','week'].includes(v)?v:'day';renderService('Rent')};
window.openZuguService=function(kind){if(kind==='Deliver'||kind==='Rent'){renderService(kind);return}service='Ride';oldOpenService(kind)};
window.startBooking=function(){if(service==='Deliver'||service==='Rent'){mapPage();return}service='Ride';oldStartBooking()};
window.calculateRoute=function(){if(service==='Deliver'||service==='Rent')return calculateExtraRoute();return oldCalculateRoute()};
window.showZuguPage=function(name){
 if(name==='Profile')return renderProfile();
 if(name==='Switch Account')return accountPage();
 if(name==='More')return renderMore();
 if(name==='Notifications')return renderNotifications();\n if(name==='App Updates')return renderAppUpdates();
 if(name==='Admin Pricing')return renderAdminPricing();
 if(name==='Wallet')return renderWallet();
 if(name==='Home'){service='Ride';app.classList.remove('zr-booking-mode');return oldShowPage(name)}
 return oldShowPage(name)
};
window.initializeMap=initializeExtraMap;
window.requestExtraBooking=requestExtraBooking;
window.updateExtraQuote=updateExtraQuote;
var previousStart=window.home;
window.home=function(){service='Ride';return previousStart()};
loadPricingCatalog().catch(function(){});
var theme=localStorage.getItem('zrTheme');if(theme==='light')document.documentElement.classList.add('zr-light-theme');
var mo=new MutationObserver(pageChanged);if(app)mo.observe(app,{childList:true,subtree:true});
pageChanged();
}());