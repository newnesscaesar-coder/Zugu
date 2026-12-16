(function () {
  'use strict';
  const cars = [
    ['prado','Toyota','Prado','SUVs',7,'premium',450000],
    ['rav4','Toyota','RAV4','SUVs',5,'standard',250000],
    ['corolla','Toyota','Corolla','Sedans',5,'economy',150000],
    ['pajero','Mitsubishi','Pajero Sport','SUVs',7,'premium',300000],
    ['forester','Subaru','Forester','SUVs',5,'standard',180000],
    ['tucson','Hyundai','Tucson','SUVs',5,'standard',180000],
    ['sportage','Kia','Sportage','SUVs',5,'standard',180000],
    ['glc','Mercedes','GLC','SUVs',5,'premium',300000],
    ['xtrail','Nissan','X-Trail','SUVs',5,'standard',180000],
    ['crv','Honda','CR-V','SUVs',5,'standard',180000],
    ['vitara','Suzuki','Vitara','SUVs',5,'economy',150000],
    ['cx5','Mazda','CX-5','SUVs',5,'standard',180000],
    ['harrier','Toyota','Harrier','SUVs',5,'standard',250000],
    ['premio','Toyota','Premio','Sedans',5,'economy',150000],
    ['noah','Toyota','Noah','Minivans',7,'mpv',220000],
    ['hiace','Toyota','Hiace','Minivans',14,'van',250000],
    ['hilux','Toyota','Hilux','Pickups',5,'pickup',220000],
    ['wish','Toyota','Wish','Minivans',7,'mpv',220000],
    ['murano','Nissan','Murano','SUVs',5,'standard',250000],
    ['vezel','Honda','Vezel','SUVs',5,'standard',250000],
    ['pajero-io','Mitsubishi','Pajero iO','SUVs',5,'standard',250000],
    ['dmax','Isuzu','D-Max','Pickups',5,'pickup',220000],
    ['mpv','Toyota','7-seat MPV','Minivans',7,'mpv',220000],
    ['pickup','Toyota','Pickup','Pickups',5,'pickup',220000],
    ['van','Toyota','Cargo van','Minivans',2,'van',250000]
  ].map(([id,brand,model,type,seats,rate,price])=>({id,brand,model,type,seats,rate,price}));
  const brands=['Toyota','Nissan','Honda','Suzuki','Mazda','Mitsubishi','Subaru','Hyundai','Kia','Mercedes','Isuzu'];
  const newCars=new Set(['harrier','premio','noah','hiace','hilux','wish','murano','vezel','pajero-io','dmax']);
  const types=['SUVs','Sedans','Minivans','Pickups'];
  const typeImages=['type-suv','type-sedan','type-minivan','type-pickup'];
  const descriptions=['Spacious & powerful','Comfortable & efficient','Family & group travel','Rough & versatile'];
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon=(name)=> {
    const paths={
      car:'<path d="m3 13 2-5h11l4 5v5h-2m-12 0H3v-5h17M8 18h8"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
      search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
      heart:'<path d="M12 21 3.7 12.5C-2 6.7 6.4.7 12 7c5.6-6.3 14 0 8.3 5.5Z"/>',
      back:'<path d="m15 18-6-6 6-6"/>',
      menu:'<path d="M3 6h18M3 12h18M3 18h18"/>'
    };
    return '<svg viewBox="0 0 24 24" aria-hidden="true">'+paths[name]+'</svg>';
  };
  const asset=(id)=>id==='mpv'||id==='pickup'||id==='van'?'assets/rent-'+id+'.webp':'assets/hire/'+id+'.webp';
  const logo=b=>'<img class="hc-logo" src="assets/hire/'+(b==='Mercedes'?'mercedes':b.toLowerCase())+'.svg" alt="">';
  let state={type:'All Cars',brand:'',query:'',all:false,more:false};
  let favorites=[];
  try {favorites=JSON.parse(localStorage.getItem('zrHireFavorites')||'[]');if(!Array.isArray(favorites))favorites=[]}catch(_){}
  function render(reset=true){
    const root=document.getElementById('hireCatalogResults');if(!root)return;
    const q=state.query.trim().toLowerCase();
    let list=cars.filter(c=>(state.type==='All Cars'||c.type===state.type)&&(!state.brand||c.brand===state.brand)&&(!q||(c.brand+' '+c.model+' '+c.type).toLowerCase().includes(q)));
    const shown=state.all||q||state.brand||state.type!=='All Cars'?list:list.slice(0,3);
    root.innerHTML='<div class="hc-section-head"><h2>'+(state.brand?esc(state.brand)+' cars':state.type==='All Cars'?'Popular Cars':esc(state.type))+'</h2><button class="hc-link" data-action="all">'+(state.all?'Show less':'View all ›')+'</button></div>'+
      (shown.length?'<div class="hc-cars">'+shown.map(c=>'<article class="hc-card"><button class="hc-photo" data-car="'+c.id+'" aria-label="Select '+esc(c.brand+' '+c.model)+'"><img src="'+asset(c.id)+'" alt="'+esc(c.brand+' '+c.model)+'"></button>'+(newCars.has(c.id)?'<span class="hc-card-logo" aria-hidden="true">'+logo(c.brand)+'</span>':'')+'<button class="hc-heart '+(favorites.includes(c.id)?'saved':'')+'" data-favorite="'+c.id+'" aria-label="Save '+esc(c.model)+'" aria-pressed="'+favorites.includes(c.id)+'">'+icon('heart')+'</button><button class="hc-copy" data-car="'+c.id+'"><strong>'+esc(c.brand+' '+c.model)+'</strong><small>'+esc(c.type==='SUVs'?'SUV':c.type==='Sedans'?'Sedan':c.type==='Pickups'?'Pickup':'Minivan')+' · '+c.seats+' Seats</small><span>From <b>UGX '+c.price.toLocaleString('en-UG')+'</b> /day</span></button></article>').join('')+'</div>':'<p class="hc-empty">No cars found for this selection.</p>');
    document.querySelectorAll('.hc-type-pill').forEach(b=>b.classList.toggle('active',b.dataset.type===state.type));
    document.querySelectorAll('.hc-brand').forEach(b=>b.classList.toggle('active',b.dataset.brand===state.brand));
    const extra=document.getElementById('hcExtraBrands');if(extra)extra.hidden=!state.more;
    const more=document.getElementById('hcMore');if(more)more.setAttribute('aria-expanded',String(state.more));
  }
  function mount(){
    state={type:'All Cars',brand:'',query:'',all:false,more:false};
    const root=document.getElementById('app')||document.getElementById('previewApp');
    if(!root)return;
    root.classList.remove('zr-home-mode','zr-booking-mode');
    root.innerHTML='<div class="hc-page"><header class="hc-header"><button class="hc-icon" data-action="back" aria-label="Back">'+icon('back')+'</button><strong>Zugu<span>Ride</span></strong><button class="hc-icon" data-action="menu" aria-label="Menu">'+icon('menu')+'</button></header>'+
      '<section class="hc-hero"><div class="hc-kicker">'+icon('car')+' CAR HIRE</div><h1>Hire the car <em>you want</em></h1><p>Choose a specific car, compare options, and book for your preferred period.</p></section>'+
      '<label class="hc-search">'+icon('search')+'<input type="search" id="hcSearch" placeholder="Search by car, model or brand (e.g. Prado, RAV4...)" aria-label="Search by car, model or brand"></label>'+
      '<div class="hc-pills">'+['All Cars',...types].map(t=>'<button class="hc-type-pill" data-type="'+t+'">'+(t==='All Cars'?'':icon('car'))+t+'</button>').join('')+'</div>'+
      '<section id="hireCatalogResults"></section><section><h2>Browse by Brand</h2><div class="hc-brands">'+brands.slice(0,5).map(brandButton).join('')+'<button class="hc-brand" id="hcMore" data-action="more" aria-expanded="false"><span class="hc-dots">•••</span><b>More</b></button></div>'+
      '<div class="hc-brands hc-extra" id="hcExtraBrands" hidden>'+brands.slice(5).map(brandButton).join('')+'</div></section>'+
      '<section><h2>Browse by Type</h2><div class="hc-types">'+types.map((t,i)=>'<button data-type="'+t+'"><img src="'+asset(typeImages[i])+'" alt=""><b>'+t+'</b><small>'+descriptions[i]+'</small></button>').join('')+'</div></section>'+
      '<button class="hc-link hc-saved" data-action="saved">Saved cars ('+favorites.length+')</button><p class="hc-note">Prices are estimates. Availability and final charges are confirmed with the provider.</p></div>';
    if (window.zuguMainNavigation) root.insertAdjacentHTML('beforeend', window.zuguMainNavigation('Home'));
    render();
  }
  function brandButton(b){return '<button class="hc-brand" data-brand="'+b+'">'+logo(b)+'<b>'+b+'</b></button>'}
  document.addEventListener('input',e=>{if(e.target.id==='hcSearch'){state.query=e.target.value;state.all=false;render()}});
  document.addEventListener('click',e=>{
    const b=e.target.closest('.hc-page button');if(!b)return;
    if(b.dataset.car){const c=cars.find(x=>x.id===b.dataset.car);if(c&&window.onZuguHireSelect)window.onZuguHireSelect(c);return}
    if(b.dataset.favorite){const id=b.dataset.favorite;favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];try{localStorage.setItem('zrHireFavorites',JSON.stringify(favorites))}catch(_){} render();const s=document.querySelector('.hc-saved');if(s)s.textContent='Saved cars ('+favorites.length+')';return}
    if(b.dataset.type){state.type=b.dataset.type;state.brand='';state.all=false;render();document.getElementById('hireCatalogResults').scrollIntoView({block:'nearest'});return}
    if(b.dataset.brand){state.brand=state.brand===b.dataset.brand?'':b.dataset.brand;state.type='All Cars';state.all=false;state.query='';document.getElementById('hcSearch').value='';render();document.getElementById('hireCatalogResults').scrollIntoView({block:'nearest'});return}
    switch(b.dataset.action){
      case 'more':state.more=!state.more;render();break;
      case 'all':state.all=!state.all;render();break;
      case 'back':if(window.onZuguHireBack)window.onZuguHireBack();break;
      case 'menu':if(window.onZuguHireMenu)window.onZuguHireMenu();break;
      case 'saved':{
        const r=document.getElementById('hireCatalogResults');
        r.innerHTML='<div class="hc-section-head"><h2>Saved cars</h2><button class="hc-link" data-action="all">Browse cars</button></div>'+(favorites.length?cars.filter(c=>favorites.includes(c.id)).map(c=>'<button class="hc-saved-row" data-car="'+c.id+'">'+esc(c.brand+' '+c.model)+'</button>').join(''):'<p class="hc-empty">No saved cars yet.</p>');r.scrollIntoView();break
      }
    }
  });
  window.renderZuguHireCatalog=mount;
  window.ZuguHireCars=cars;
})();
