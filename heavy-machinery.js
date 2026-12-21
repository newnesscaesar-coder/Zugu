(function () {
  'use strict';
  const asset = key => 'assets/heavy-machinery/' + key + '.webp';
  const inventory = [
    ['compact-tractor','Compact tractor','Tractors','Small farms and gardens'],
    ['utility-tractor','Utility tractor','Tractors','General farm work'],
    ['heavy-tractor','Heavy-duty 4WD tractor','Tractors','Large farms and fields'],
    ['orchard-tractor','Orchard tractor','Tractors','Narrow rows and orchards'],
    ['crawler-tractor','Crawler tractor','Tractors','Rough and difficult terrain'],
    ['backhoe-loader','Backhoe loader','Construction','Digging and loading'],
    ['tracked-excavator','Tracked excavator','Construction','Excavation and earthmoving'],
    ['bulldozer','Bulldozer','Construction','Clearing and grading land'],
    ['road-roller','Road roller','Construction','Road and soil compaction'],
    ['forklift','Forklift','Forklifts','Warehouses and cargo handling'],
    ['knuckle-crane','Knuckle-boom crane','Cranes','Local lifting and loading'],
    ['mobile-crane','Mobile truck crane','Cranes','Site lifting work'],
    ['all-terrain-crane','All-terrain crane','Cranes','Heavy lifting on large sites'],
    ['wheel-lift','Wheel-lift breakdown','Breakdowns','Light vehicle recovery'],
    ['flatbed','Flatbed breakdown','Breakdowns','Vehicle transport and recovery'],
    ['heavy-wrecker','Heavy recovery truck','Breakdowns','Truck and bus recovery'],
    ['minibus','Minibus','Buses','Small groups'],
    ['midibus','Mid-size bus','Buses','Medium-sized groups'],
    ['coach','Large coach bus','Buses','Large groups and long trips']
  ].map(([key,name,category,description])=>({key,name,category,description,image:asset(key)}));
  const categories = ['Tractors','Construction','Forklifts','Cranes','Breakdowns','Buses'];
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
  let activeFilter = 'All', activeQuery = '';
  const rootElement = ()=>document.getElementById('app');
  const favKey=()=>'zrHireMachineryFavorites:'+(typeof user!=='undefined'&&user?.uid?user.uid:'guest');
  function favorites(){try{return JSON.parse(localStorage.getItem(favKey())||'[]')}catch(_){return []}}
  function card(m) {
    const saved=favorites();
    return '<article class="zr-hire-car zr-hire-machine"><button class="zr-hire-car-open" type="button" data-machine="'+m.key+'"><img src="'+m.image+'" alt="'+escape(m.name)+'" loading="lazy"><span class="zr-hire-car-copy"><b>'+escape(m.name)+'</b><small>'+escape(m.description)+'</small><span class="zr-hire-price"><strong>Request quote</strong></span></span></button>'+
      '<button type="button" class="zr-hire-heart" data-machine-heart="'+m.key+'" aria-label="Save '+escape(m.name)+'" aria-pressed="'+saved.includes(m.key)+'">'+icon('heart')+'</button></article>';
  }
  function frame(body) {
    const app = rootElement();
    app.classList.remove('zr-home-mode','zr-ride-picker-mode','zr-booking-mode','zr-more-page','zr-onboarding-mode');
    app.innerHTML = '<section class="zr-hire-catalogue zr-machinery" aria-label="Rent heavy machinery">'+header()+body+'</section>'+window.zuguMainNavigation('Book');
    const root = app.querySelector('.zr-machinery');
    root.querySelector('[data-machinery-back]').onclick=()=>window.zuguMachineryBack();
    root.querySelector('[data-machinery-menu]').onclick=()=>window.showZuguPage('More');
    window.scrollTo(0,0);
    return root;
  }
  function renderCatalogue(reset=true) {
    if (locked()) return;
    if(reset){activeFilter='All';activeQuery=''}
    const root = frame(window.zuguHireTabs('machinery')+'<div class="zr-hire-hero zr-hire-machinery-hero"><div class="zr-hire-kicker">MACHINERY HIRE</div><h1>Hire <em>machinery</em></h1><p>Choose equipment or a bus and request a quote.</p></div>'+
      '<label class="zr-hire-search">'+icon('search')+'<input type="search" aria-label="Search machinery" placeholder="Search machinery or buses…" value="'+escape(activeQuery)+'"></label>'+
      '<div class="zr-hire-filters" aria-label="Machinery categories">'+['All',...categories].map(c=>'<button type="button" data-category="'+c+'" aria-pressed="'+(activeFilter===c)+'">'+c+'</button>').join('')+'</div>'+
      '<div class="zr-machinery-results" aria-live="polite"></div>');
    const results=root.querySelector('.zr-machinery-results');
    function draw() {
      root.querySelectorAll('[data-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===activeFilter)));
      const list=inventory.filter(m=>(activeFilter==='All'||m.category===activeFilter)&&[m.name,m.category,m.description,m.key==='tracked-excavator'?'Caterpillar digger tractor with arm':m.key==='road-roller'?'compactor road flattening':m.key==='backhoe-loader'?'tractor with arm':''].join(' ').toLowerCase().includes(activeQuery.toLowerCase()));
      results.innerHTML=categories.map(c=>{const rows=list.filter(m=>m.category===c); return rows.length?'<section class="zr-machinery-group"><h2>'+c+' <small>'+rows.length+' vehicle type'+(rows.length===1?'':'s')+'</small></h2><div class="zr-hire-cars zr-machinery-grid">'+rows.map(card).join('')+'</div></section>':''}).join('')||'<p class="zr-hire-empty">No matching machinery. Try another search or category.</p>';
    }
    root.querySelector('input').addEventListener('input',e=>{activeQuery=e.target.value.trim();draw()});
    root.addEventListener('click',e=>{
      const button=e.target.closest('button');
      if(!button)return;
      if(button.dataset.hireMode==='cars')return window.renderZuguHireCatalogue();
      if(button.dataset.hireMode==='machinery')return;
      if(button.dataset.category){activeFilter=button.dataset.category;draw()}
      if(button.dataset.machineHeart){const saved=favorites(),key=button.dataset.machineHeart;localStorage.setItem(favKey(),JSON.stringify(saved.includes(key)?saved.filter(k=>k!==key):[...saved,key]));draw();return}
      if(button.dataset.machine){const item=inventory.find(m=>m.key===button.dataset.machine);if(item)renderRequest(item)}
    });
    draw();
  }
  function field(label,name,placeholder,required=true) {
    return '<label>'+label+'<input name="'+name+'" maxlength="150" placeholder="'+placeholder+'"'+(required?' required':'')+'></label>';
  }
  function renderRequest(item) {
    if(locked())return;
    const trip=item.category==='Buses'||item.category==='Breakdowns';
    const root=frame('<div class="zr-machinery-detail" data-machinery-detail><img class="zr-machinery-detail-image" src="'+item.image+'" alt="'+escape(item.name)+'"><h1>'+escape(item.name)+'</h1><p>'+escape(item.description)+'</p>'+
      '<div class="zr-machinery-price-note">Quote on request • Subject to provider availability</div>'+
      '<form class="zr-machinery-form">'+field(trip?'Pickup location':'Work site / location','location','Enter village, town or landmark')+
      (trip?field('Destination','destination','Enter destination'):'')+
      '<label>When do you need it?<select name="when"><option value="Now">As soon as possible</option><option value="Later">Schedule for later</option></select></label>'+
      '<label data-schedule hidden>Preferred date and time<input type="datetime-local" name="date"></label>'+
      (item.category==='Buses'?'<label>Number of passengers<input type="number" name="passengers" min="1" max="200" step="1" required placeholder="Enter group size"></label>':trip?'':field('Estimated hire period','duration','e.g. 4 hours or 2 days',false))+
      '<label>'+(item.category==='Breakdowns'?'Vehicle and issue':item.category==='Buses'?'Trip requirements (optional)':'Job details')+'<textarea name="details" rows="3" maxlength="600" placeholder="'+(item.category==='Breakdowns'?'Vehicle type and recovery needs':item.category==='Buses'?'Trip details or luggage':'Describe the work, site or load')+'"'+(item.category==='Buses'?'':' required')+'></textarea></label>'+
      '<button class="zr-machinery-submit" type="submit">Request quote via WhatsApp</button><p class="zr-machinery-status" role="status">Review and send your request in WhatsApp. No price or booking is confirmed until the provider agrees.</p></form></div>');
    const form=root.querySelector('form');
    const date=form.elements.namedItem('date'),when=form.elements.namedItem('when'),schedule=form.querySelector('[data-schedule]');
    when.onchange=()=>{schedule.hidden=when.value!=='Later';date.required=!schedule.hidden;if(schedule.hidden)date.value=''};
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      if(locked()||!form.reportValidity())return;
      const values=Object.fromEntries(new FormData(form));
      const status=form.querySelector('[role="status"]'),submit=form.querySelector('button[type="submit"]');
      if(!values.location.trim()||(trip&&!values.destination.trim())||(item.category!=='Buses'&&!values.details.trim())){status.textContent='Please complete the required fields.';return}
      if(values.when==='Later'&&(!(new Date(values.date).getTime()>Date.now()))){status.textContent='Choose a future date and time.';date.focus();return}
      submit.disabled=true;
      try {
        const phone=typeof bookingContactPhone==='function'?await bookingContactPhone():window.zuguAccountPhone;
        if(!phone||locked()||!form.isConnected)return;
        const customer=typeof user!=='undefined'&&user?(user.displayName||user.email||'ZuguRide customer'):'ZuguRide customer';
        const message=['*ZuguRide '+(trip?'vehicle':'machinery')+' quote request*','Equipment: '+item.name,'Customer: '+customer,'Contact: '+phone,(trip?'Pickup: ':'Work site: ')+values.location.trim(),trip?'Destination: '+values.destination.trim():'',values.when==='Later'?'Preferred time: '+new Date(values.date).toLocaleString('en-UG'):'Preferred time: As soon as possible',values.duration?.trim()?'Estimated hire period: '+values.duration.trim():'',values.passengers?'Passengers: '+values.passengers:'',values.details?.trim()?'Details: '+values.details.trim():'','Please confirm suitable equipment, availability, total quote and operator or driver arrangements before booking.'].filter(Boolean).join('\n');
        const url='https://wa.me/256764861546?text='+encodeURIComponent(message);
        const native=window.ZRAuth?.Capacitor?.isNativePlatform?.(), launcher=window.ZRAuth?.AppLauncher,browser=window.ZRAuth?.Browser;
        if(native&&launcher?.openUrl){const opened=await launcher.openUrl({url});if(opened?.completed===false){if(browser?.open)await browser.open({url});else throw Error('Unable to open WhatsApp')}}
        else if(native&&browser?.open)await browser.open({url});
        else window.location.href=url;
        status.textContent='Your quote request is ready in WhatsApp. Review it and tap Send.';
      } catch(_) {status.textContent='Could not open WhatsApp. Please try again or contact support.'}
      finally {submit.disabled=false}
    });
  }
  window.renderZuguMachineryCatalogue=renderCatalogue;
  window.zuguMachineryBack=function() {
    if(locked())return;
    if(rootElement().querySelector('[data-machinery-detail]'))renderCatalogue(false);
    else window.renderZuguHireCatalogue();
  };
})();
