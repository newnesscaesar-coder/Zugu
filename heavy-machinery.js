(function () {
  'use strict';
  const asset = key => 'assets/heavy-machinery/' + key + '.webp';
  // Only the client-approved starting rates are displayed. Null means a quote is needed.
  const inventory = [
    ['compact-tractor','Compact tractor','Agricultural machinery',200000,'day'],
    ['utility-tractor','Utility tractor','Agricultural machinery',200000,'day'],
    ['heavy-tractor','Heavy-duty 4WD tractor','Agricultural machinery',200000,'day'],
    ['orchard-tractor','Orchard tractor','Agricultural machinery',200000,'day'],
    ['crawler-tractor','Crawler tractor','Agricultural machinery',null],
    ['tractor-ploughing','Tractor ploughing','Agricultural machinery',100000,'acre'],
    ['disc-harrowing','Disc harrowing','Agricultural machinery',70000,'acre'],
    ['planting','Planting','Agricultural machinery',70000,'acre'],
    ['fertiliser-spreading','Fertiliser spreading','Agricultural machinery',70000,'acre'],
    ['weed-spraying','Weed spraying','Agricultural machinery',70000,'acre'],
    ['combine-harvester','Combine harvester','Agricultural machinery',300000,'day'],
    ['maize-sheller','Maize sheller','Agricultural machinery',100000,'day'],
    ['tractor-trailer','Tractor with trailer','Agricultural machinery',250000,'day'],
    ['irrigation-pump','Irrigation pump','Agricultural machinery',50000,'day'],
    ['backhoe-loader','Backhoe loader','Excavation',500000,'day','tractor with arm JCB'],
    ['tracked-excavator','Excavator – 20–22T','Excavation',1200000,'day','Caterpillar CAT Komatsu Hitachi digger tractor with arm','excavator-20t'],
    ['mini-excavator','Mini excavator','Excavation',null],
    ['bulldozer','Bulldozer','Earthmoving',1300000,'day','Caterpillar CAT crawler dozer'],
    ['motor-grader','Motor grader','Earthmoving',1200000,'day'],
    ['wheel-loader','Wheel loader','Earthmoving',900000,'day'],
    ['road-roller','Road roller','Road construction',350000,'day','vibrating compactor road flattening'],
    ['plate-compactor','Plate compactor','Road construction',null],
    ['asphalt-paver','Asphalt paver','Road construction',null],
    ['forklift','Forklift – 3T','Material handling',250000,'day','warehouse forklift','forklift-3t'],
    ['forklift-5t','Forklift – 5T','Material handling',350000,'day'],
    ['forklift-10t','Forklift – 10T','Material handling',850000,'day'],
    ['telehandler','Telehandler','Material handling',null],
    ['knuckle-crane','Mobile crane – 10T','Cranes',800000,'day','truck mounted crane knuckle boom','crane-10t'],
    ['mobile-crane','Mobile crane – 25T','Cranes',1000000,'day','truck crane','crane-25t'],
    ['all-terrain-crane','Mobile crane – 50–55T','Cranes',2400000,'day','heavy mobile all terrain crane','crane-50t'],
    ['tower-crane','Tower crane','Cranes',null],
    ['tipper','Tipper – 10–15T','Specialised equipment',400000,'day','dump truck haulage'],
    ['water-bowser','Water bowser – 10,000L','Specialised equipment',400000,'day','water tanker'],
    ['fuel-bowser','Fuel bowser – 13,000L','Specialised equipment',700000,'day','fuel tanker'],
    ['concrete-mixer','Concrete mixer','Specialised equipment',null],
    ['wheel-lift','Wheel-lift breakdown','Breakdowns',null],
    ['flatbed','Flatbed breakdown','Breakdowns',null],
    ['heavy-wrecker','Heavy recovery truck','Breakdowns',null],
    ['minibus','Toyota Coaster (20–30 seats)','Buses',450000,'day','coaster minibus','coaster'],
    ['mitsubishi-rosa','Mitsubishi Rosa (20–30 seats)','Buses',450000,'day','coaster minibus'],
    ['midibus','Large passenger bus (40–50 seats)','Buses',850000,'day','mid size bus','large-passenger-bus'],
    ['coach','Large tour bus (56–65 seats)','Buses',1700000,'day','group coach bus','large-tour-bus']
  ].map(([key,name,category,price,unit,keywords,imageKey])=>({key,name,category,price,unit,keywords,image:asset(imageKey||key)}));
  const categories = ['Agricultural machinery','Cranes','Excavation','Earthmoving','Material handling','Road construction','Specialised equipment','Breakdowns','Buses'];
  const priceText = item => item.price ? 'From UGX '+item.price.toLocaleString('en-UG')+' / '+item.unit : 'Request quote';
  const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icons = {
    back:'<path d="M15 18 9 12l6-6M10 12h10"/>',
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    heart:'<path d="M20.8 8.7c0 4.2-8.8 10.5-8.8 10.5S3.2 12.9 3.2 8.7a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z"/>'
  };
  const icon = key=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+icons[key]+'</svg>';
  const header = ()=>'<header class="zr-hire-header"><button class="zr-hire-back" type="button" data-machinery-back aria-label="Back">'+icon('back')+'</button><div class="zr-hire-wordmark">Zugu<span>Ride</span></div><button type="button" aria-label="Open menu" data-machinery-menu>'+icon('menu')+'</button></header>';
  const locked = ()=>!!window.isZuguRideLocked?.();
  let activeFilter = 'All', activeQuery = '', returnTo = 'machinery';
  const rootElement = ()=>document.getElementById('app');
  const favKey=()=>'zrHireMachineryFavorites:'+(typeof user!=='undefined'&&user?.uid?user.uid:'guest');
  function favorites(){try{return JSON.parse(localStorage.getItem(favKey())||'[]')}catch(_){return []}}
  function card(m) {
    const saved=favorites();
    return '<article class="zr-hire-car zr-hire-machine"><button class="zr-hire-car-open" type="button" data-machine="'+m.key+'"><img src="'+m.image+'" alt="'+escape(m.name)+'" loading="lazy"><span class="zr-hire-car-copy"><b>'+escape(m.name)+'</b><span class="zr-hire-price"><strong>'+escape(priceText(m))+'</strong></span></span></button>'+
      '<button type="button" class="zr-hire-heart" data-machine-heart="'+m.key+'" aria-label="Save '+escape(m.name)+'" aria-pressed="'+saved.includes(m.key)+'">'+icon('heart')+'</button></article>';
  }
  function frame(body) {
    const app = rootElement();
    app.classList.remove('zr-home-mode','zr-ride-picker-mode','zr-booking-mode','zr-more-page','zr-onboarding-mode');
    app.innerHTML = '<section class="zr-hire-catalogue zr-machinery" aria-label="Rent catalogue and quotation">'+header()+body+'</section>'+window.zuguMainNavigation('Book');
    const root = app.querySelector('.zr-machinery');
    root.querySelector('[data-machinery-back]').onclick=()=>window.zuguMachineryBack();
    root.querySelector('[data-machinery-menu]').onclick=()=>window.showZuguPage('More');
    window.scrollTo(0,0);
    return root;
  }
  function renderCatalogue(reset=true) {
    if (locked()) return;
    if(reset){activeFilter='All';activeQuery=''}
    const root = frame(window.zuguHireTabs('machinery')+'<div class="zr-hire-hero zr-hire-machinery-hero"><h1>Hire <em>machinery</em></h1></div>'+window.zuguItemisedQuoteButton()+
      '<label class="zr-hire-search">'+icon('search')+'<input type="search" aria-label="Search machinery" placeholder="Search machinery or buses…" value="'+escape(activeQuery)+'"></label>'+
      '<div class="zr-hire-filters" aria-label="Machinery categories">'+['All',...categories].map(c=>'<button type="button" data-category="'+c+'" aria-pressed="'+(activeFilter===c)+'">'+c+'</button>').join('')+'</div>'+
      '<div class="zr-machinery-results" aria-live="polite"></div>');
    const results=root.querySelector('.zr-machinery-results');
    function draw() {
      root.querySelectorAll('[data-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===activeFilter)));
      const list=inventory.filter(m=>(activeFilter==='All'||m.category===activeFilter)&&[m.name,m.category,m.keywords||''].join(' ').toLowerCase().includes(activeQuery.toLowerCase()));
      results.innerHTML=categories.map(c=>{const rows=list.filter(m=>m.category===c); return rows.length?'<section class="zr-machinery-group"><h2>'+c+'</h2><div class="zr-hire-cars zr-machinery-grid">'+rows.map(card).join('')+'</div></section>':''}).join('')||'<p class="zr-hire-empty">No matching machinery.</p>';
    }
    root.querySelector('input').addEventListener('input',e=>{activeQuery=e.target.value.trim();draw()});
    root.addEventListener('click',e=>{
      const button=e.target.closest('button');
      if(!button)return;
      if(button.hasAttribute('data-itemised-quote'))return renderItemisedQuote('machinery');
      if(button.dataset.hireMode==='cars')return window.renderZuguHireCatalogue();
      if(button.dataset.hireMode==='machinery')return;
      if(button.dataset.category){activeFilter=button.dataset.category;draw()}
      if(button.dataset.machineHeart){const saved=favorites(),key=button.dataset.machineHeart;localStorage.setItem(favKey(),JSON.stringify(saved.includes(key)?saved.filter(k=>k!==key):[...saved,key]));draw();return}
      if(button.dataset.machine){const item=inventory.find(m=>m.key===button.dataset.machine);if(item)renderRequest(item,'machinery')}
    });
    draw();
  }
  function field(label,name,placeholder,required=true) {
    return '<label>'+label+'<input name="'+name+'" maxlength="150" placeholder="'+placeholder+'"'+(required?' required':'')+'></label>';
  }
  function workSiteFields(label='Work site') {
    return '<section class="zr-worksite-picker" data-worksite-picker aria-label="'+escape(label)+'">'+
      '<div class="zr-worksite-map" data-worksite-map aria-label="Map of the work site"><div class="zr-worksite-loading" data-map-loading>Loading map…</div></div>'+
      '<div class="zr-worksite-controls"><label class="zr-worksite-label">'+escape(label)+'</label>'+
      '<div data-worksite-search class="zr-worksite-search" aria-label="Search work site"></div>'+
      '<button type="button" class="zr-worksite-current" data-worksite-current disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg> Use my current location</button>'+
      '<p class="zr-worksite-address" data-worksite-address aria-live="polite">Search or tap the map to choose the work site.</p>'+
      '<label data-worksite-manual hidden>Enter location manually<input name="manualLocation" maxlength="150" placeholder="Town, village or landmark"></label>'+
      '<input type="hidden" name="location"><input type="hidden" name="workLat"><input type="hidden" name="workLng">'+
      '<p class="zr-worksite-status" data-worksite-status aria-live="polite"></p></div></section>';
  }
  function coordinate(point) {
    if(!point)return null;
    const lat=typeof point.lat==='function'?point.lat():point.lat,lng=typeof point.lng==='function'?point.lng():point.lng;
    return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng}:null;
  }
  function workSiteMapLink(v) {
    if(v.workLat==null||v.workLng==null||v.workLat===''||v.workLng==='')return '';
    const point=coordinate({lat:Number(v.workLat),lng:Number(v.workLng)});
    return point?'Work site map: https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(point.lat+','+point.lng):'';
  }
  async function mountWorkSiteMap(form) {
    const root=form.querySelector('[data-worksite-picker]');
    if(!root)return;
    const node=root.querySelector('[data-worksite-map]'),searchSlot=root.querySelector('[data-worksite-search]'),current=root.querySelector('[data-worksite-current]'),address=root.querySelector('[data-worksite-address]'),status=root.querySelector('[data-worksite-status]'),manualWrap=root.querySelector('[data-worksite-manual]'),manual=manualWrap.querySelector('input');
    const location=form.elements.namedItem('location'),lat=form.elements.namedItem('workLat'),lng=form.elements.namedItem('workLng');
    const live=()=>root.isConnected&&!locked();
    let map=null,marker=null,revision=0,geocoder=null;
    function useManual(message) {
      if(!live())return;
      node.innerHTML='<div class="zr-worksite-loading" data-map-loading>Map unavailable</div>';
      address.textContent='Enter the work location.';
      searchSlot.hidden=true;current.hidden=true;manualWrap.hidden=false;
      status.textContent=message;
      manual.oninput=()=>{revision++;location.value=manual.value.trim();lat.value='';lng.value='';address.textContent=location.value||'Enter the work location.'};
    }
    try {
      const maps=await window.getZuguGoogleMaps();
      const [{Map:GoogleMap},{Marker}]=await Promise.all([maps.importLibrary('maps'),maps.importLibrary('marker')]);
      if(!live())return;
      node.querySelector('[data-map-loading]')?.remove();
      map=new GoogleMap(node,{center:{lat:0.3476,lng:32.5825},zoom:13,disableDefaultUI:true,zoomControl:false,gestureHandling:'greedy',clickableIcons:false});
      function showPoint(point,label,center=false,lookup=false) {
        const pos=coordinate(point);if(!live()||!pos)return;
        const token=++revision;
        const coords=pos.lat.toFixed(6)+', '+pos.lng.toFixed(6);
        location.value=label||coords;lat.value=pos.lat.toFixed(6);lng.value=pos.lng.toFixed(6);
        address.textContent=location.value;address.classList.add('is-selected');status.textContent='';
        if(marker)marker.setPosition(pos);
        else marker=new Marker({map,position:pos,title:'Selected work site',label:'W'});
        if(center){map.setCenter(pos);map.setZoom(16)}
        if(lookup)void reverseGeocode(pos,token);
      }
      async function reverseGeocode(pos,token) {
        try {
          if(!geocoder){const {Geocoder}=await maps.importLibrary('geocoding');geocoder=new Geocoder()}
          const result=await geocoder.geocode({location:pos});
          if(!live()||revision!==token)return;
          const label=result.results?.[0]?.formatted_address;
          if(label){location.value=label;address.textContent=label}
        }catch(_){/* The exact selected coordinates remain usable. */}
      }
      map.addListener('click',e=>showPoint(e.latLng,'',false,true));
      current.disabled=false;
      current.onclick=()=>{
        if(!live())return;
        const geo=window.zuguGeolocation?.()||navigator.geolocation;
        if(!geo){status.textContent='Location is unavailable. Search or tap the map instead.';return}
        const token=++revision;
        current.disabled=true;status.textContent='Finding your location…';
        geo.getCurrentPosition(pos=>{
          if(!live())return;
          current.disabled=false;if(revision===token)showPoint({lat:pos.coords.latitude,lng:pos.coords.longitude},'My current location',true,true);
        },()=>{
          if(!live())return;
          current.disabled=false;if(revision===token)status.textContent='Could not get your location. Search or tap the map instead.';
        },{enableHighAccuracy:true,timeout:15000,maximumAge:30000});
      };
      try {
        const {PlaceAutocompleteElement}=await maps.importLibrary('places');
        if(!live())return;
        const search=new PlaceAutocompleteElement();
        search.placeholder='Search work site';search.includedRegionCodes=['ug'];search.style.width='100%';
        search.style.setProperty('--gmpx-color-surface','#edf3ec');search.style.setProperty('--gmpx-color-on-surface','#142017');
        search.setAttribute('aria-label','Search work site');
        searchSlot.appendChild(search);
        search.addEventListener('gmp-select',async({placePrediction})=>{
          const token=++revision;
          try {
            const place=placePrediction.toPlace();await place.fetchFields({fields:['displayName','formattedAddress','location']});
            if(!live()||revision!==token)return;
            if(!place.location){status.textContent='Select a place with a map location.';return}
            showPoint(place.location,place.formattedAddress||place.displayName,true);
          }catch(_){if(live()&&revision===token)status.textContent='Could not load this place. Tap the map or try again.'}
        });
      }catch(_){if(live()){searchSlot.hidden=true;status.textContent='Place search unavailable. Tap the map or use your current location.'}}
    }catch(_){useManual('Map unavailable. Enter the work site manually.')}
  }
  function workSiteSummary(item) {
    return '<div class="zr-worksite-vehicle"><img src="'+item.image+'" alt=""><div><h1>'+escape(item.name)+'</h1><span class="zr-worksite-price">'+escape(priceText(item))+'</span></div></div>';
  }
  function scheduleFields() {
    return '<fieldset class="zr-hire-schedule" data-schedule-mode><legend>When do you need it?</legend>'+
      '<div class="zr-hire-schedule-options">'+
      '<label><input type="radio" name="when" value="Now" checked><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m13 2-9 12h7l-1 8 10-12h-7z"/></svg> Now</span></label>'+
      '<label><input type="radio" name="when" value="Later"><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 10h18"/></svg> Schedule for later</span></label></div>'+
      '<div class="zr-hire-schedule-dates" data-schedule hidden><label>Preferred date<input type="date" name="date" disabled></label><label>Preferred time<input type="time" name="time" disabled></label></div></fieldset>';
  }
  function localCalendarDay(now=new Date()) {
    return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  }
  function preferredSchedule(v,now=Date.now()) {
    if(v.when!=='Later')return null;
    if(!v.date||!v.time)return null;
    const t=new Date(v.date+'T'+v.time);
    return Number.isFinite(t.getTime())&&t.getTime()>now?t:null;
  }
  function bindSchedule(form) {
    const when=form.elements.when,date=form.elements.date,time=form.elements.time,schedule=form.querySelector('[data-schedule]'),mode=form.querySelector('[data-schedule-mode]');
    function refresh() {
      const later=when.value==='Later';
      schedule.hidden=!later;date.disabled=time.disabled=!later;date.required=time.required=later;
      date.min=localCalendarDay();
    }
    mode.addEventListener('change',refresh);refresh();
  }
  function bindRequest(form, validate, buildMessage) {
    bindSchedule(form);
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      if(locked()||!form.reportValidity())return;
      const values=Object.fromEntries(new FormData(form));
      const status=form.querySelector('[role="status"]'),submit=form.querySelector('button[type="submit"]');
      status.textContent='';
      if(!validate(values)){if(form.querySelector('[data-worksite-picker]')&&!values.location.trim()){status.textContent='Select the work site on the map.';form.querySelector('[data-worksite-status]').textContent=status.textContent;form.querySelector('[data-worksite-picker]').scrollIntoView({block:'start',behavior:'smooth'});}else status.textContent='Please complete the required fields.';return}
      const scheduled=preferredSchedule(values);
      if(values.when==='Later'&&!scheduled){status.textContent='Choose a future date and time.';form.elements.date.focus();return}
      const items=buildMessage(values);
      submit.disabled=true;
      try {
        const phone=typeof bookingContactPhone==='function'?await bookingContactPhone():window.zuguAccountPhone;
        if(!phone||locked()||!form.isConnected)return;
        const customer=typeof user!=='undefined'&&user?(user.displayName||user.email||'ZuguRide customer'):'ZuguRide customer';
        const message=[items[0],'Customer: '+customer,'Contact: '+phone,...items.slice(1),
          scheduled?'Preferred time: '+scheduled.toLocaleString('en-UG',{dateStyle:'medium',timeStyle:'short'}):'Preferred time: As soon as possible'].filter(Boolean).join('\n');
        const url='https://wa.me/256764861546?text='+encodeURIComponent(message);
        const native=window.ZRAuth?.Capacitor?.isNativePlatform?.(), launcher=window.ZRAuth?.AppLauncher,browser=window.ZRAuth?.Browser;
        if(native&&launcher?.openUrl){const opened=await launcher.openUrl({url});if(opened?.completed===false){if(browser?.open)await browser.open({url});else throw Error('Unable to open WhatsApp')}}
        else if(native&&browser?.open)await browser.open({url});
        else window.location.href=url;
        status.textContent='Review and send your request in WhatsApp.';
      } catch(_) {status.textContent='Could not open WhatsApp. Please try again.'}
      finally {submit.disabled=false}
    });
  }
  function renderRequest(item,origin='machinery') {
    if(locked())return;
    returnTo=origin;
    const bus=item.category==='Buses',passenger=item.category==='Passenger vehicles',breakdown=item.category==='Breakdowns',trip=bus||passenger||breakdown;
    const root=frame('<div class="zr-machinery-detail" data-machinery-detail>'+(trip?'<img class="zr-machinery-detail-image" src="'+item.image+'" alt="'+escape(item.name)+'"><h1>'+escape(item.name)+'</h1><div class="zr-machinery-price-note">'+escape(priceText(item))+'</div>':'')+
      '<form class="zr-machinery-form">'+(trip?field('Pickup location','location','Enter town or landmark'):workSiteFields()+workSiteSummary(item))+
      (trip?field('Destination','destination','Enter destination'):'')+scheduleFields()+
      (bus||passenger?'<label>Number of passengers<input type="number" name="passengers" min="1" max="'+(item.seats||({'minibus':30,'mitsubishi-rosa':30,'midibus':50,'coach':65}[item.key])||200)+'" step="1" required placeholder="Group size"></label>':'')+
      (!breakdown?(item.unit==='acre'?'<label>Number of acres<input type="number" name="acres" min="0.1" step="0.1" required placeholder="Enter acreage"></label>':item.unit==='day'?'<label>Hire period (days)<input type="number" name="days" min="'+(trip?1:0.5)+'" step="'+(trip?1:0.5)+'" value="1" required></label>':field('Hire period','duration','e.g. half day or 2 days')):'')+
      '<label>'+(breakdown?'Vehicle and issue':trip?'Trip details (optional)':'Job details')+'<textarea name="details" rows="3" maxlength="600" placeholder="'+(trip?'Additional requirements':'Describe the job')+'"'+(trip&&!breakdown?'':' required')+'></textarea></label>'+
      (!trip?field('Site access (optional)','access','Access or clearance constraints',false):'')+
      '<button class="zr-machinery-submit" type="submit">'+(item.price?'Send hire request':'Request quote')+'</button><p class="zr-machinery-status" role="status"></p></form></div>');
    const form=root.querySelector('form');
    if(!trip)void mountWorkSiteMap(form);
    bindRequest(form,v=>!!(v.location.trim()&&(!trip||v.destination.trim())&&(trip&&!breakdown||v.details.trim())&&(!v.duration||v.duration.trim())),v=>[
      '*ZuguRide '+(item.price?'hire request':'quote request')+'*','Equipment / vehicle: '+item.name,
      item.price?'Starting price: '+priceText(item):'Price: Quote required',
      (trip?'Pickup: ':'Work site: ')+v.location.trim(),trip?'Destination: '+v.destination.trim():workSiteMapLink(v),
      v.days?'Hire period: '+v.days+' day(s)':v.duration?.trim()?'Hire period: '+v.duration.trim():'',v.acres?'Acres: '+v.acres:'',
      v.passengers?'Passengers: '+v.passengers:'',v.details?.trim()?'Details: '+v.details.trim():'',
      v.access?.trim()?'Site access: '+v.access.trim():'','Please confirm availability and the final quotation.']);
  }
  function itemFields() {
    return '<fieldset class="zr-quote-item"><legend>Requested vehicle / equipment</legend>'+
      '<button type="button" class="zr-quote-remove" data-remove-quote-item aria-label="Remove item">Remove</button>'+
      field('Vehicle or equipment','vehicle','e.g. 35T crane or special van')+
      '<label>Quantity<input type="number" name="quantity" min="1" max="100" step="1" value="1" required></label>'+
      field('Hire period / job size','period','e.g. 2 days, 5 acres or one trip')+
      '<label>Requirements (optional)<textarea name="requirements" rows="2" maxlength="600" placeholder="Capacity, passengers or job details"></textarea></label></fieldset>';
  }
  function renderItemisedQuote(origin='machinery') {
    if(locked())return;
    returnTo=origin;
    const root=frame('<div class="zr-machinery-detail" data-machinery-detail><h1>Itemised quotation</h1>'+
      '<form class="zr-machinery-form zr-itemised-form">'+(origin==='machinery'?workSiteFields('Pickup / work site'):'')+'<div class="zr-quote-items">'+itemFields()+'</div>'+
      '<button class="zr-quote-add" type="button" data-add-quote-item>+ Add another item</button>'+
      (origin==='machinery'?'':field('Pickup or work location','location','Enter town or landmark'))+
      field('Destination (optional)','destination','Enter destination',false)+scheduleFields()+
      '<label>Additional details (optional)<textarea name="notes" rows="3" maxlength="600" placeholder="Site access, job details or other requirements"></textarea></label>'+
      '<button class="zr-machinery-submit" type="submit">Submit quotation request</button><p class="zr-machinery-status" role="status"></p></form></div>');
    const form=root.querySelector('form'),list=form.querySelector('.zr-quote-items'),add=form.querySelector('[data-add-quote-item]');
    if(origin==='machinery')void mountWorkSiteMap(form);
    const refresh=()=>{const rows=[...list.querySelectorAll('fieldset')];rows.forEach(row=>row.querySelector('[data-remove-quote-item]').hidden=rows.length===1);add.disabled=rows.length>=10};
    add.onclick=()=>{if(list.children.length>=10)return;list.insertAdjacentHTML('beforeend',itemFields());refresh();list.lastElementChild.querySelector('input').focus()};
    list.onclick=e=>{const button=e.target.closest('[data-remove-quote-item]');if(button&&list.children.length>1){button.closest('fieldset').remove();refresh()}};
    const getItems=()=>[...list.querySelectorAll('fieldset')].map(row=>Object.fromEntries([...row.querySelectorAll('input,textarea')].map(el=>[el.name,el.value.trim()])));
    bindRequest(form,v=>!!v.location.trim()&&getItems().every(i=>i.vehicle&&i.period),v=>[
      '*ZuguRide itemised quotation request*',...getItems().flatMap((i,n)=>[
        '',(n+1)+'. '+i.vehicle,'Quantity: '+i.quantity,'Hire period / job size: '+i.period,i.requirements?'Requirements: '+i.requirements:'']),
      '','Pickup / work location: '+v.location.trim(),workSiteMapLink(v),v.destination.trim()?'Destination: '+v.destination.trim():'',
      v.notes.trim()?'Additional details: '+v.notes.trim():'','Please provide an itemised quotation.']);
    refresh();
  }
  window.zuguItemisedQuoteButton=()=>'<button type="button" class="zr-quote-button" data-itemised-quote>Itemised quotation <span aria-hidden="true">+</span></button>';
  window.renderZuguItemisedQuote=renderItemisedQuote;
  window.renderZuguPassengerRequest=item=>renderRequest({...item,category:'Passenger vehicles'},'cars');
  window.renderZuguMachineryCatalogue=renderCatalogue;
  window.zuguMachineryBack=function() {
    if(locked())return;
    if(rootElement().querySelector('[data-machinery-detail]')&&returnTo==='machinery')renderCatalogue(false);
    else window.renderZuguHireCatalogue();
  };
})();
