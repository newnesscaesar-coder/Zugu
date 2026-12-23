(function () {
  'use strict';
  const base='assets/hire-reference/', carsBase='assets/hire-cars/';
  const paths={
    back:'<path d="M15 18 9 12l6-6M10 12h10"/>',
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    car:'<path d="m3 12 2-6h14l2 6v6h-3v-2H6v2H3Zm0 0h18M6 14h2m8 0h2"/>',
    heart:'<path d="M20.8 8.7c0 4.2-8.8 10.5-8.8 10.5S3.2 12.9 3.2 8.7a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z"/>',
    dots:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
  };
  const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+paths[k]+'</svg>';
  const types=[
    ['SUVs','suv','Spacious & powerful','premium'],
    ['Sedans','sedan','Comfortable & efficient','standard'],
    ['Minivans','minivan','Family & group travel','mpv'],
    ['Pickups','pickup','Rough & versatile','pickup'],
    ['Hatchbacks','hatch','Compact city travel','economy']
  ];
  const brands=['Toyota','Nissan','Honda','Suzuki','Mazda','Mitsubishi','Isuzu'];
  const models=[
    {key:'prado',name:'Toyota Prado',brand:'Toyota',type:'SUVs',seats:7,price:450000,rate:'premium',image:base+'prado.webp'},
    {key:'rav4',name:'Toyota RAV4',brand:'Toyota',type:'SUVs',seats:5,price:250000,rate:'standard',image:base+'rav4.webp'},
    {key:'corolla',name:'Toyota Corolla',brand:'Toyota',type:'Sedans',seats:5,price:150000,rate:'economy',image:base+'corolla.webp'},
    {key:'nissan-x-trail',name:'Nissan X-Trail',brand:'Nissan',type:'SUVs',seats:5,rate:'standard'},
    {key:'honda-fit',name:'Honda Fit',brand:'Honda',type:'Hatchbacks',seats:5,rate:'economy'},
    {key:'suzuki-swift',name:'Suzuki Swift',brand:'Suzuki',type:'Hatchbacks',seats:5,rate:'economy'},
    {key:'mazda-cx5',name:'Mazda CX-5',brand:'Mazda',type:'SUVs',seats:5,rate:'standard'},
    {key:'mitsubishi-pajero',name:'Mitsubishi Pajero',brand:'Mitsubishi',type:'SUVs',seats:7,rate:'premium'},
    {key:'isuzu-dmax',name:'Isuzu D-Max',brand:'Isuzu',type:'Pickups',seats:5,rate:'pickup'},
    {key:'toyota-hiace',name:'Toyota Hiace',brand:'Toyota',type:'Minivans',seats:14,rate:'mpv',price:280000,hireQuote:true},
    {key:'nissan-caravan',name:'Nissan Caravan',brand:'Nissan',type:'Minivans',seats:14,rate:'mpv',price:280000,hireQuote:true},
    {key:'premium-14-seater',name:'Premium 14-seater van',brand:'Toyota',type:'Minivans',seats:14,rate:'mpv',price:400000,hireQuote:true,image:'assets/heavy-machinery/premium-14-seater.webp'},
    {key:'toyota-voxy',name:'Toyota Voxy',brand:'Toyota',type:'Minivans',seats:7,rate:'mpv',price:200000,hireQuote:true},
    {"key":"toyota-land-cruiser-v8","name":"Toyota Land Cruiser V8","brand":"Toyota","type":"SUVs","seats":7,"rate":"standard"},
    {"key":"toyota-hilux","name":"Toyota Hilux","brand":"Toyota","type":"Pickups","seats":5,"rate":"pickup"},
    {"key":"toyota-premio","name":"Toyota Premio","brand":"Toyota","type":"Sedans","seats":5,"rate":"standard"},
    {"key":"toyota-noah","name":"Toyota Noah","brand":"Toyota","type":"Minivans","seats":7,"rate":"mpv","price":200000,"hireQuote":true},
    {"key":"toyota-wish","name":"Toyota Wish","brand":"Toyota","type":"Minivans","seats":7,"rate":"mpv","price":200000,"hireQuote":true},
    {"key":"toyota-harrier","name":"Toyota Harrier","brand":"Toyota","type":"SUVs","seats":5,"rate":"standard"},
    {"key":"toyota-fortuner","name":"Toyota Fortuner","brand":"Toyota","type":"SUVs","seats":7,"rate":"standard"},
    {"key":"toyota-vitz","name":"Toyota Vitz","brand":"Toyota","type":"Hatchbacks","seats":5,"rate":"economy"},
    {"key":"nissan-note","name":"Nissan Note","brand":"Nissan","type":"Hatchbacks","seats":5,"rate":"economy"},
    {"key":"nissan-serena","name":"Nissan Serena","brand":"Nissan","type":"Minivans","seats":8,"rate":"mpv"},
    {"key":"nissan-navara","name":"Nissan Navara","brand":"Nissan","type":"Pickups","seats":5,"rate":"pickup"},
    {"key":"nissan-juke","name":"Nissan Juke","brand":"Nissan","type":"SUVs","seats":5,"rate":"standard"},
    {"key":"honda-cr-v","name":"Honda CR-V","brand":"Honda","type":"SUVs","seats":5,"rate":"standard"},
    {"key":"honda-civic","name":"Honda Civic","brand":"Honda","type":"Sedans","seats":5,"rate":"standard"},
    {"key":"honda-stepwgn","name":"Honda Stepwgn","brand":"Honda","type":"Minivans","seats":8,"rate":"mpv"},
    {"key":"suzuki-vitara","name":"Suzuki Vitara","brand":"Suzuki","type":"SUVs","seats":5,"rate":"standard"},
    {"key":"mazda-demio","name":"Mazda Demio","brand":"Mazda","type":"Hatchbacks","seats":5,"rate":"economy"},
    {"key":"mitsubishi-l200","name":"Mitsubishi L200","brand":"Mitsubishi","type":"Pickups","seats":5,"rate":"pickup"},
    {"key":"isuzu-mu-x","name":"Isuzu MU-X","brand":"Isuzu","type":"SUVs","seats":7,"rate":"standard"},
    {"key":"toyota-alphard","name":"Toyota Alphard","brand":"Toyota","type":"Minivans","seats":7,"rate":"mpv","price":300000,"hireQuote":true}
  ];
  const image=m=>m.image||carsBase+m.key+'.webp';
  models.forEach(m=>{
    const original=window.ZR_RENT_RATES[m.rate];
    window.ZR_RENT_RATES['model_'+m.key]={...original,label:m.name,image:image(m),self:{...original.self,day:m.price||original.self.day}};
  });
  window.zuguOpenPricedPassenger=function(vehicle){const model=models.find(m=>'model_'+m.key===vehicle&&m.hireQuote);if(!model)return false;window.renderZuguPassengerRequest({...model,image:image(model),unit:'day'});return true};
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money=n=>'UGX '+n.toLocaleString('en-UG');
  const favKey=()=>'zrHireModelFavorites:'+(typeof user!=='undefined'&&user?.uid?user.uid:'guest');
  function favorites(){try{return JSON.parse(localStorage.getItem(favKey())||'[]')}catch(_){return []}}
  function logo(b){
    if(b==='Mitsubishi')return '<svg viewBox="0 0 48 36" aria-hidden="true" class="zr-brand-logo"><g fill="#ed242b"><path d="m24 2 8 13-8 13-8-13z"/><path d="m24 28-15 0-8-13h15z"/><path d="m24 28 15 0 8-13H32z"/></g></svg>';
    if(b==='Isuzu')return '<svg viewBox="0 0 70 36" aria-hidden="true" class="zr-brand-logo"><text x="35" y="24" text-anchor="middle" fill="#ef3038" font-size="19" font-weight="900" font-family="Arial,sans-serif" letter-spacing="-1.6">ISUZU</text></svg>';
    return '<img src="'+base+b.toLowerCase()+'.webp" alt="">';
  }
  window.zuguHireTabs=function(active){
    return '<div class="zr-hire-mode-tabs" aria-label="Rent vehicle categories">'+
      [['cars','Cars'],['machinery','Heavy Machinery']].map(([key,label])=>
        '<button type="button" data-hire-mode="'+key+'" aria-pressed="'+(active===key)+'">'+label+'</button>').join('')+'</div>';
  };
  window.renderZuguHireCatalogue=function(mode='cars'){
    if(window.isZuguRideLocked?.())return;
    if(mode==='machinery')return window.renderZuguMachineryCatalogue();
    const app=document.getElementById('app');
    app.classList.remove('zr-home-mode','zr-booking-mode','zr-ride-picker-mode','zr-more-page');
    let type='All Cars',brand='',query='',expanded=false;
    app.innerHTML='<section class="zr-hire-catalogue" aria-label="Car hire catalogue">'+
      '<header class="zr-hire-header"><button type="button" class="zr-hire-back" data-back aria-label="Back">'+icon('back')+'</button>'+
      '<div class="zr-hire-wordmark">Zugu<span>Ride</span></div><button type="button" data-menu aria-label="Open menu">'+icon('menu')+'</button></header>'+
      window.zuguHireTabs('cars')+window.zuguItemisedQuoteButton()+
      '<div class="zr-hire-hero"><div class="zr-hire-kicker"><span>'+icon('car')+'</span> CAR HIRE</div><h1>Hire the car <em>you want</em></h1><p>Choose a specific car, compare options, and book for your preferred period.</p></div>'+
      '<label class="zr-hire-search">'+icon('search')+'<input type="search" aria-label="Search cars" placeholder="Search by car, model or brand..."></label>'+
      '<div class="zr-hire-filters" aria-label="Filter by vehicle type">'+['All Cars',...types.map(t=>t[0])].map(t=>'<button type="button" data-type="'+t+'">'+(t==='All Cars'?'':icon('car'))+t+'</button>').join('')+'</div>'+
      '<div class="zr-hire-section-title"><h2>Popular Cars</h2><button type="button" data-view>View all ›</button></div><div class="zr-hire-cars" aria-live="polite"></div>'+
      '<h2>Browse by Brand</h2><div class="zr-hire-brands"></div>'+
      '<section class="zr-hire-expanded" hidden><div class="zr-hire-section-title"><h2>All Cars</h2><button type="button" data-collapse>Show less ↑</button></div><div class="zr-hire-all-cars"></div></section>'+
      '<h2>Browse by Type</h2><div class="zr-hire-types">'+types.map(t=>'<button type="button" data-browse="'+t[0]+'"><img src="'+(t[1]==='hatch'?carsBase+'honda-fit.webp':base+t[1]+'.webp')+'" alt=""><b>'+t[0]+'</b><small>'+esc(t[2])+'</small></button>').join('')+'</div>'+
      '</section>'+window.zuguMainNavigation('Book');
    const root=app.querySelector('.zr-hire-catalogue');
    const popular=root.querySelector('.zr-hire-cars'), allCars=root.querySelector('.zr-hire-all-cars'), moreSection=root.querySelector('.zr-hire-expanded'), brandRow=root.querySelector('.zr-hire-brands');
    function cards(rows){
      const saved=favorites();
      return rows.map(m=>'<article class="zr-hire-car"><button type="button" class="zr-hire-car-open" data-model="'+m.key+'"><img src="'+image(m)+'" alt="'+m.name+'" loading="lazy">'+
        '<span class="zr-hire-car-copy"><b>'+m.name+'</b>'+(m.hireQuote?'':'<small>'+m.type.replace(/s$/,'')+' · '+m.seats+' Seats</small>')+
        '<span class="zr-hire-price">'+(m.price?'From <strong>'+money(m.price)+'</strong> /day':'<strong>Request quote</strong>')+'</span></span></button>'+
        '<button type="button" class="zr-hire-heart" data-heart="'+m.key+'" aria-label="Save '+m.name+'" aria-pressed="'+saved.includes(m.key)+'">'+icon('heart')+'</button></article>').join('');
    }
    function draw(){
      root.querySelectorAll('[data-type]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.type===type)));
      brandRow.innerHTML=(expanded?brands:brands.slice(0,5)).map(b=>'<button type="button" data-brand="'+b+'" aria-pressed="'+(brand===b)+'">'+logo(b)+'<b>'+b+'</b></button>').join('')+
        '<button type="button" data-more aria-expanded="'+expanded+'">'+icon('dots')+'<b>'+(expanded?'Less':'More')+'</b></button>';
      const matches=models.filter(m=>(type==='All Cars'||m.type===type)&&(!brand||m.brand===brand)&&m.name.toLowerCase().includes(query.toLowerCase()));
      const filtered=type!=='All Cars'||!!brand||!!query;
      root.querySelector('.zr-hire-section-title h2').textContent=filtered?'Matching Cars':'Popular Cars';
      popular.innerHTML=cards(filtered?matches:models.slice(0,3))||'<div class="zr-hire-empty">No matching cars. <button type="button" data-reset>Show all cars</button></div>';
      moreSection.hidden=!expanded||filtered;
      allCars.innerHTML=cards(models);
    }
    function resetFilters(){type='All Cars';brand='';query='';root.querySelector('input').value=''}
    function showMatches(){draw();root.querySelector('.zr-hire-section-title').scrollIntoView({behavior:'smooth',block:'start'})}
    function expand(){resetFilters();expanded=true;draw();moreSection.scrollIntoView({behavior:'smooth',block:'start'})}
    root.querySelector('input').addEventListener('input',e=>{query=e.target.value.trim();type='All Cars';brand='';draw()});
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-itemised-quote'))return window.renderZuguItemisedQuote('cars');
      if(b.dataset.hireMode==='machinery')return window.renderZuguHireCatalogue('machinery');
      if(b.dataset.hireMode==='cars')return;
      if(b.hasAttribute('data-back'))return window.home();
      if(b.hasAttribute('data-menu'))return window.showZuguPage('More');
      if(b.dataset.type){resetFilters();type=b.dataset.type;return showMatches()}
      if(b.dataset.brand){resetFilters();brand=b.dataset.brand;return showMatches()}
      if(b.dataset.browse){resetFilters();type=b.dataset.browse;return showMatches()}
      if(b.hasAttribute('data-reset')){resetFilters();return draw()}
      if(b.hasAttribute('data-view'))return expand();
      if(b.hasAttribute('data-more')){
        if(!expanded)return expand();
        expanded=false;draw();return brandRow.scrollIntoView({behavior:'smooth',block:'center'});
      }
      if(b.hasAttribute('data-collapse')){expanded=false;draw();return brandRow.scrollIntoView({behavior:'smooth',block:'center'})}
      if(b.dataset.model)return window.startRentBooking('model_'+b.dataset.model);
      if(b.dataset.heart){
        const saved=favorites(),key=b.dataset.heart;
        localStorage.setItem(favKey(),JSON.stringify(saved.includes(key)?saved.filter(k=>k!==key):[...saved,key]));draw();
      }
    });
    draw();
  };
})();
