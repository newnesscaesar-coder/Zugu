(function () {
  'use strict';
  const base = 'assets/hire-reference/';
  const icons = {
    back:'<path d="m15 5-7 7 7 7"/>',
    menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
    search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    car:'<path d="m3 12 2-6h14l2 6v6h-3v-2H6v2H3Zm0 0h18M6 14h2m8 0h2"/>',
    heart:'<path d="M20.8 8.7c0 4.2-8.8 10.5-8.8 10.5S3.2 12.9 3.2 8.7a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z"/>',
    dots:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
  };
  const icon = key => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+icons[key]+'</svg>';
  const types = [
    ['SUVs','suv','Spacious & powerful','premium'],
    ['Sedans','sedan','Comfortable & efficient','standard'],
    ['Minivans','minivan','Family & group travel','mpv'],
    ['Pickups','pickup','Rough & versatile','pickup']
  ];
  const brands = ['Toyota','Nissan','Honda','Suzuki','Mazda'];
  // Reference prices are starting estimates for self-drive hire.
  const models = [
    {key:'prado',name:'Toyota Prado',brand:'Toyota',type:'SUVs',seats:7,price:450000,rate:'premium'},
    {key:'rav4',name:'Toyota RAV4',brand:'Toyota',type:'SUVs',seats:5,price:250000,rate:'standard'},
    {key:'corolla',name:'Toyota Corolla',brand:'Toyota',type:'Sedans',seats:5,price:150000,rate:'economy'}
  ];
  models.forEach(m => {
    const original = window.ZR_RENT_RATES[m.rate];
    window.ZR_RENT_RATES['model_'+m.key] = {
      ...original,label:m.name,image:base+m.key+'.webp',
      self:{...original.self,day:m.price}
    };
  });
  const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = n => 'UGX '+n.toLocaleString('en-UG');
  const favKey = () => 'zrHireModelFavorites:'+(typeof user!=='undefined' && user?.uid ? user.uid : 'guest');
  function favorites() {
    try { return JSON.parse(localStorage.getItem(favKey()) || '[]'); } catch (_) { return []; }
  }
  window.renderZuguHireCatalogue = function () {
    const app = document.getElementById('app');
    app.classList.remove('zr-home-mode','zr-booking-mode','zr-ride-picker-mode','zr-more-page');
    let type = 'All Cars', brand = '', query = '';
    app.innerHTML = '<section class="zr-hire-catalogue" aria-label="Car hire catalogue">'+
      '<header class="zr-hire-header"><button type="button" data-back aria-label="Back">'+icon('back')+'</button>'+
      '<div class="zr-hire-wordmark">Zugu<span>Ride</span></div><button type="button" data-menu aria-label="Open menu">'+icon('menu')+'</button></header>'+
      '<div class="zr-hire-hero"><div class="zr-hire-kicker"><span>'+icon('car')+'</span> CAR HIRE</div>'+
      '<h1>Hire the car <em>you want</em></h1><p>Choose a specific car, compare options, and book for your preferred period.</p></div>'+
      '<label class="zr-hire-search">'+icon('search')+'<input type="search" aria-label="Search cars" placeholder="Search by car, model or brand (e.g. Prado, RAV4...)"></label>'+
      '<div class="zr-hire-filters" aria-label="Filter by vehicle type">'+['All Cars',...types.map(t=>t[0])].map(t=>'<button type="button" data-type="'+t+'" aria-pressed="'+(t==='All Cars')+'">'+(t==='All Cars'?'':icon('car'))+t+'</button>').join('')+'</div>'+
      '<div class="zr-hire-section-title"><h2>Popular Cars</h2><button type="button" data-view>View all ›</button></div>'+
      '<div class="zr-hire-cars" aria-live="polite"></div>'+
      '<h2>Browse by Brand</h2><div class="zr-hire-brands">'+brands.map(b=>'<button type="button" data-brand="'+b+'" aria-pressed="false"><img src="'+base+b.toLowerCase()+'.webp" alt=""><b>'+b+'</b></button>').join('')+
      '<button type="button" data-more>'+icon('dots')+'<b>More</b></button></div>'+
      '<h2>Browse by Type</h2><div class="zr-hire-types">'+types.map(t=>'<button type="button" data-browse="'+t[0]+'"><img src="'+base+t[1]+'.webp" alt=""><b>'+t[0]+'</b><small>'+esc(t[2])+'</small></button>').join('')+'</div>'+
      '</section>'+window.zuguMainNavigation('Book');
    const root = app.querySelector('.zr-hire-catalogue');
    const cars = root.querySelector('.zr-hire-cars');
    function draw() {
      root.querySelectorAll('[data-type]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.type===type)));
      root.querySelectorAll('[data-brand]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.brand===brand)));
      const matches = models.filter(m=>(type==='All Cars'||m.type===type)&&(!brand||m.brand===brand)&&m.name.toLowerCase().includes(query.toLowerCase()));
      const saved = favorites();
      cars.innerHTML = matches.map(m=>'<article class="zr-hire-car">'+
        '<button type="button" class="zr-hire-car-open" data-model="'+m.key+'"><img src="'+base+m.key+'.webp" alt="'+m.name+'">'+
        '<span class="zr-hire-car-copy"><b>'+m.name+'</b><small>'+m.type.replace(/s$/,'')+' · '+m.seats+' Seats</small>'+
        '<span class="zr-hire-price">From <strong>'+money(m.price)+'</strong> /day</span></span></button>'+
        '<button type="button" class="zr-hire-heart" data-heart="'+m.key+'" aria-label="Save '+m.name+'" aria-pressed="'+saved.includes(m.key)+'">'+icon('heart')+'</button></article>').join('');
      if (!matches.length) {
        const category = types.find(t=>t[0]===type);
        cars.innerHTML = '<div class="zr-hire-empty">No matching cars listed yet.'+
          (category?'<button type="button" data-class="'+category[3]+'">Request '+esc(type)+' hire</button>':'<button type="button" data-reset>Show all cars</button>')+'</div>';
      }

    }
    function filter(t,b) { type=t; brand=b; query=''; root.querySelector('input').value=''; draw(); }
    root.querySelector('input').addEventListener('input',e=>{query=e.target.value.trim(); type='All Cars';brand='';draw();});
    root.addEventListener('click',e=>{
      const b=e.target.closest('button'); if(!b)return;
      if(b.hasAttribute('data-back')) return window.home();
      if(b.hasAttribute('data-menu')) return window.showZuguPage('More');
      if(b.dataset.type) return filter(b.dataset.type,'');
      if(b.dataset.brand) return filter('All Cars',brand===b.dataset.brand?'':b.dataset.brand);
      if(b.dataset.browse) {
        filter(b.dataset.browse,'');
        root.querySelector('.zr-hire-section-title').scrollIntoView({behavior:'smooth',block:'start'}); return;
      }
      if(b.hasAttribute('data-reset')) return filter('All Cars','');
      if(b.hasAttribute('data-view')) {
        const dialog=document.createElement('dialog');
        dialog.className='zr-hire-dialog';
        dialog.innerHTML='<h2>All cars</h2>'+models.map(m=>'<button type="button" data-select="'+m.key+'">'+m.name+' · '+money(m.price)+'/day</button>').join('')+'<button type="button" data-close>Close</button>';
        document.body.appendChild(dialog);
        dialog.addEventListener('close',()=>dialog.remove(),{once:true});
        dialog.addEventListener('click',ev=>{const choice=ev.target.closest('button');if(!choice)return;const key=choice.dataset.select;dialog.close();if(key)window.startRentBooking('model_'+key);});
        dialog.showModal(); return;
      }
      if(b.dataset.model) return window.startRentBooking('model_'+b.dataset.model);
      if(b.dataset.class) return window.startRentBooking(b.dataset.class);
      if(b.dataset.heart) {
        const saved=favorites(), key=b.dataset.heart;
        localStorage.setItem(favKey(),JSON.stringify(saved.includes(key)?saved.filter(k=>k!==key):[...saved,key]));
        draw(); return;
      }
      if(b.hasAttribute('data-more')) {
        const dialog=document.createElement('dialog');
        dialog.className='zr-hire-dialog';
        dialog.innerHTML='<h2>Browse by brand</h2>'+['Toyota','Nissan','Honda','Suzuki','Mazda','Mitsubishi','Isuzu'].map(b=>'<button type="button" data-choice="'+b+'">'+b+'</button>').join('')+'<button type="button" data-close>Close</button>';
        document.body.appendChild(dialog);
        dialog.addEventListener('close',()=>dialog.remove(),{once:true});
        dialog.addEventListener('click',ev=>{const choice=ev.target.closest('button'); if(!choice)return; if(choice.dataset.choice)filter('All Cars',choice.dataset.choice);dialog.close();});
        dialog.showModal();
      }
    });
    draw();
  };
})();
