import {newWallet,walletStatus,previewQuote,settle,repay,canAccept} from './demo/engine.mjs';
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
 plus:'<path d="M12 5v14M5 12h14"/>'
};
const icon=(name,cl='')=>'<svg class="icon '+cl+'" viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>';
const fmt=n=>new Intl.NumberFormat('en-UG').format(n);
const ugx=n=>'UGX '+fmt(n);
const $=sel=>document.querySelector(sel);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key='zugu-rider-demo-v1';
const profile={approved:true,online:false,services:['ride','deliver','transport','rent']};
const initial=()=>({profile:{...profile},wallet:newWallet(),active:null,completed:[],queue:0});
let state;try{state=JSON.parse(localStorage.getItem(key))||initial();if(!state.wallet||!state.profile)state=initial()}catch{state=initial()}
let tab='home';
let timer;
const fixtures=[
 {service:'ride',vehicle:'boda',label:'Boda ride',pickup:'Acacia Mall, Kisementi',destination:'Makerere University',km:5.2,minutes:18,payment:'cash'},
 {service:'deliver',vehicle:'boda',label:'Parcel delivery',pickup:'Wandegeya Market',destination:'Ntinda Shopping Centre',km:7,minutes:24,payment:'online'},
 {service:'ride',vehicle:'standard',label:'Standard car ride',pickup:'Lugogo Mall',destination:'Bugolobi',km:6,minutes:20,payment:'cash'},
 {service:'deliver',vehicle:'pickup',label:'Pickup delivery',pickup:'Kalerwe Market',destination:'Kyaliwajjala',km:12,minutes:36,payment:'cash'},
 {service:'transport',vehicle:'negotiated',label:'Commercial transport',pickup:'Industrial Area',destination:'Namanve',km:18,minutes:55,payment:'cash',approvedServiceCharge:165000},
 {service:'rent',vehicle:'rental',label:'Vehicle rental',pickup:'Kampala city centre',destination:'Client handover',km:0,minutes:0,payment:'online',approvedServiceCharge:120000}
];
function offer(){const sample=fixtures[state.queue%fixtures.length];return {...sample,id:'DEMO-'+(state.queue+1),quote:previewQuote(config,sample),status:'offered'}}
function save(){localStorage.setItem(key,JSON.stringify(state));render()}
function notify(msg){const t=$('#toast');t.textContent=msg;t.classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('visible'),2600)}
function showModal(title,body,actions=''){const d=$('#modal');d.innerHTML='<h2>'+esc(title)+'</h2>'+body+actions+'<button class="btn secondary full" data-action="close">Close</button>';if(!d.open)d.showModal()}
function go(next){tab=next;render();window.scrollTo({top:0,behavior:'instant'});$('#screen').focus({preventScroll:true})}
function amountMarkup(n){return '<span class="currency">UGX</span> '+fmt(n)}
function route(job){return '<div class="route"><span class="start"></span><div><p>'+esc(job.pickup)+'</p><p class="muted">Pickup</p></div><span class="path"></span><span></span><span class="end"></span><div><p>'+esc(job.destination)+'</p><p class="muted">Destination</p></div></div>'}
function warning(){const s=walletStatus(state.wallet,config);return s==='blocked'?'<div class="notice blocked"><b>New bookings locked</b><br>Clear your outstanding '+ugx(state.wallet.outstanding)+' to go online. An active job can still be completed.</div>':s==='warning'?'<div class="notice"><b>Commission balance warning</b><br>'+ugx(state.wallet.outstanding)+' outstanding. Settle your debt before it reaches '+ugx(config.wallet.block)+'.</div>':''}
function income(){return state.completed.reduce((sum,j)=>sum+j.quote.net,0)}
function offerCard(job,active=false){
 const q=job.quote, statusLabels={accepted:'Go to pickup',arrived:'Ready to start',in_progress:'In progress'};
 const status=active?statusLabels[job.status]:'Demo request';
 const label=active?({accepted:'I have arrived',arrived:'Start job',in_progress:'Complete job'}[job.status]):'Accept request';
 return '<article class="card offer"><div class="row"><div class="col"><h2>'+esc(job.label)+'</h2><p class="small muted">'+fmt(job.km)+' km · '+fmt(job.minutes)+' min · '+(job.payment==='cash'?'Cash':'Online')+'</p></div><span class="tag">'+status+'</span></div>'+route(job)+'<div class="row earn"><div class="col"><p class="small muted">Estimated net earnings</p><div class="value">'+amountMarkup(q.net)+'</div></div><button class="link" data-action="breakdown">Breakdown</button></div>'+(active?'<button class="btn full block" data-action="advance">'+label+'</button>':'<div class="offer-actions"><button class="btn secondary" data-action="decline">Decline</button><button class="btn" data-action="accept">'+label+'</button></div>')+'</article>'
}
function home(){
 const blocked=walletStatus(state.wallet,config)==='blocked';
 const online=state.profile.online&&!blocked;
 return '<div class="row"><div><h1>Welcome, Rider</h1><p class="muted" style="font-size:13px;margin-top:5px">Kampala, Uganda</p></div><span class="preview">Demo mode</span></div><section class="hero"><div class="hero-content"><div class="status '+(online?'online':'')+'"><span class="dot"></span>'+(online?'You are online':'You are offline')+'</div><h2 style="margin-top:10px">'+(online?'Ready for your next job?':'Ready to hit the road?')+'</h2><p>'+(blocked?'Clear outstanding commission to resume.':online?'Review a sample booking below.':'Go online to receive demo requests.')+'</p><button class="btn" data-action="toggle-online" '+(blocked?'disabled':'')+'>'+icon('power')+(online?'Go offline':'Go online')+'</button></div></section>'+warning()+
 '<div class="section-heading"><h2>Preview earnings</h2><button class="link" data-nav="trips">View trips</button></div><div class="stats"><div class="card"><div class="row"><p class="small muted">Net earnings</p>'+icon('cash','stat-icon')+'</div><div class="value block">'+amountMarkup(income())+'</div></div><div class="card"><div class="row"><p class="small muted">Completed jobs</p>'+icon('trips','stat-icon')+'</div><div class="value block">'+state.completed.length+'</div></div></div>'+
 '<button class="card wallet full" style="width:100%;text-align:left" data-nav="wallet"><div class="row" style="justify-content:start">'+icon('wallet')+'<div class="col"><p class="small muted">Wallet balance</p><b class="'+(state.wallet.outstanding?'negative':'')+'">'+ugx(state.wallet.available-state.wallet.outstanding)+'</b></div></div>'+icon('arrow')+'</button>'+
 '<div class="section-heading"><h2>'+(state.active?'Active job':'Booking requests')+'</h2>'+(online&&!state.active?'<span class="status online"><span class="dot"></span>Demo</span>':'')+'</div>'+
 (state.active?offerCard(state.active,true):online?offerCard(offer()):'<div class="card empty"><div class="col"><h3>No active requests</h3><p class="small muted">Go online to test the booking flow.</p></div>'+icon('location')+'</div>')
}
function trips(){return '<div class="row"><div><h1>My bookings</h1><p class="small muted block">Sample job history</p></div><span class="preview">Demo mode</span></div>'+(state.active?'<div class="section-heading"><h2>Current booking</h2></div>'+offerCard(state.active,true):'')+'<div class="section-heading"><h2>Completed</h2><span class="small muted">'+state.completed.length+' jobs</span></div>'+(!state.completed.length?'<div class="card empty"><div><h3>No completed jobs</h3><p class="muted small block">Accept a sample request to start.</p></div>'+icon('trips')+'</div>':state.completed.slice().reverse().map(j=>'<div class="card block"><div class="row"><div><h3>'+esc(j.label)+'</h3><p class="small muted">'+esc(j.id)+' · '+(j.payment==='cash'?'Cash':'Online')+'</p></div><b class="green">'+ugx(j.quote.net)+'</b></div>'+route(j)+'<div class="row earn block"><p class="small muted">Commission ('+j.quote.rate+'%)</p><b>'+ugx(j.quote.commission)+'</b></div></div>').join(''))}
function wallet(){const w=state.wallet;
 return '<div class="row"><h1>Wallet</h1><span class="preview">Demo mode</span></div><div class="balance"><p class="small muted">Net wallet balance</p><div class="value '+(w.outstanding?'negative':'')+'">'+ugx(w.available-w.outstanding)+'</div><div class="row"><div class="col"><p class="small muted">Available</p><b>'+ugx(w.available)+'</b></div><div class="col"><p class="small muted">Pending</p><b>'+ugx(w.pending)+'</b></div></div></div><div class="card block"><div class="row"><div><p class="small muted">Outstanding commission</p><div class="value '+(w.outstanding?'negative':'')+'">'+ugx(w.outstanding)+'</div></div>'+icon('shield')+'</div><button class="btn full block" data-action="repay" '+(!w.outstanding?'disabled':'')+'>Simulate repayment</button><p class="small muted block">No real money is collected in this preview.</p></div>'+warning()+'<div class="section-heading"><h2>Transaction history</h2><span class="small muted">'+w.ledger.length+' entries</span></div><div class="card">'+(!w.ledger.length?'<p class="muted small">No transactions yet.</p>':w.ledger.map(e=>'<div class="line-item"><div class="row" style="justify-content:start">'+icon(e.type==='repayment'?'check':e.payment==='cash'?'cash':'card')+'<div><h3>'+(e.type==='repayment'?'Debt repayment':e.payment==='cash'?'Cash commission':'Online earnings')+'</h3><p class="small muted">'+esc(e.id)+(e.type==='booking'?' · '+e.rate+'% commission':'')+'</p></div></div><b class="'+(e.type==='booking'&&e.payment==='cash'?'negative':'green')+'">'+(e.type==='booking'&&e.payment==='cash'?'−':'+')+ugx(e.type==='repayment'?e.value:e.payment==='cash'?e.commission:e.net)+'</b></div>').join(''))+'</div>';
}
function profileScreen(){return '<div class="row"><h1>My profile</h1><span class="preview">Demo mode</span></div><div class="card block"><div class="row" style="justify-content:start"><div class="profile-photo">'+icon('profile')+'</div><div><h2>Demo provider</h2><p class="small muted block">Sample account · No real identity</p></div></div><div class="section-heading"><h3>Verification</h3><span class="tag">Demo approved</span></div><p class="small muted">Live providers must be approved before receiving jobs.</p></div><div class="section-heading"><h2>Service categories</h2></div><div class="card"><div class="chip-list"><span class="chip">Ride</span><span class="chip">Deliver</span><span class="chip">Transport</span><span class="chip">Rent</span></div><p class="small muted block">Preview switches between sample vehicle classes. Live approval is per vehicle and service.</p></div><div class="section-heading"><h2>Onboarding checklist</h2></div><div class="card">'+['Driver licence','Vehicle registration','Ownership or authorisation','Insurance and inspection','Passenger capacity / payload','Applicable permits'].map(x=>'<div class="line-item"><span>'+esc(x)+'</span><span class="small muted">Required</span></div>').join('')+'</div><div class="section-heading"><h2>Support</h2></div><div class="card"><div class="line-item"><a href="mailto:support@zuguride.com">Contact Zugu support</a>'+icon('arrow')+'</div><div class="line-item"><button class="link" data-action="rules">View commission rules</button>'+icon('arrow')+'</div><div class="line-item"><button class="link" data-action="reset">Reset demo data</button></div></div>'}
function render(){
 $('#screen').innerHTML=({home,trips,wallet,profile:profileScreen}[tab])();
 $('#navigation').innerHTML=[['home','Home'],['trips','Bookings'],['wallet','Wallet'],['profile','Profile']].map(([id,label])=>'<button class="nav-btn '+(id===tab?'active':'')+'" data-nav="'+id+'" '+(id===tab?'aria-current="page"':'')+'>'+icon(id)+'<span>'+label+'</span></button>').join('');
}
$('#notice').innerHTML=icon('bell');
$('#notice').addEventListener('click',()=>showModal('Notifications','<p class="muted">This is a local preview. Live dispatch and push notifications are not connected.</p>'+warning()));
document.addEventListener('click',e=>{
 const nav=e.target.closest('[data-nav]');if(nav){go(nav.dataset.nav);return}
 const b=e.target.closest('[data-action]');if(!b||b.disabled)return;
 const action=b.dataset.action;
 try{
 if(action==='close'){$('#modal').close();return}
 if(action==='toggle-online'){if(state.active){notify('Complete the active demo job first.');return}if(walletStatus(state.wallet,config)==='blocked')throw Error('Settle outstanding commission first');state.profile.online=!state.profile.online;save();notify(state.profile.online?'Demo online':'You are offline');return}
 if(action==='decline'){state.queue++;save();notify('Demo request declined');return}
 if(action==='accept'){const j=offer();if(!canAccept(config,state.wallet,state.profile,state.active,j))throw Error('Cannot accept this job');state.active={...j,status:'accepted'};save();notify('Demo booking accepted');return}
 if(action==='advance'){let j=state.active;if(!j)throw Error('No active job');if(j.status==='accepted')j.status='arrived';else if(j.status==='arrived')j.status='in_progress';else if(j.status==='in_progress'){const completed={...j,status:'completed',completedAt:new Date().toISOString(),paymentConfirmed:j.payment==='online'};state.wallet=settle(config,state.wallet,completed);state.completed.push(completed);state.active=null;state.queue++;if(walletStatus(state.wallet,config)==='blocked')state.profile.online=false;notify('Demo booking completed');}save();return}
 if(action==='breakdown'){const j=state.active||offer(),q=j.quote;showModal('Earnings breakdown','<div class="legend block"><div class="row"><span class="muted">Service fare</span><b>'+ugx(q.serviceCharge)+'</b></div><div class="row"><span class="muted">Zugu commission ('+q.rate+'%)</span><b class="negative">−'+ugx(q.commission)+'</b></div><div class="row"><span class="muted">Net earnings</span><b class="green">'+ugx(q.net)+'</b></div></div><p class="small muted">'+(j.payment==='cash'?'The customer pays cash. The commission is deducted from the rider wallet.':'Online commission is deducted before earnings are credited.')+'</p>');return}
 if(action==='repay'){showModal('Simulate repayment','<p class="muted">Clear '+ugx(state.wallet.outstanding)+' in sample commission debt. No actual transaction will occur.</p>','<button class="btn full" data-action="confirm-repay">Confirm demo repayment</button>');return}
 if(action==='confirm-repay'){state.wallet=repay(state.wallet,{id:'REPAY-'+crypto.randomUUID(),value:state.wallet.outstanding,confirmed:true,at:new Date().toISOString()});$('#modal').close();save();notify('Demo debt cleared');return}
 if(action==='rules'){showModal('Commission rules','<div class="legend block">'+[['Boda ride / delivery',8],['Approved car ride',12],['Tukutuku delivery',8],['Pickup, van and truck delivery',10],['Transport / negotiated jobs',10],['Rent',10]].map(([l,r])=>'<div class="row"><span class="small muted">'+l+'</span><b>'+r+'%</b></div>').join('')+'</div><p class="small muted">Commission excludes tips, refundable deposits, tolls, parking, fuel reimbursements and pass-through expenses. Warning: '+ugx(config.wallet.warning)+'. Booking block: '+ugx(config.wallet.block)+'.</p>');return}
 if(action==='reset'){showModal('Reset preview?','<p class="muted">All locally saved sample bookings and wallet transactions will be removed.</p>','<button class="btn danger full" data-action="confirm-reset">Reset sample data</button>');return}
 if(action==='confirm-reset'){state=initial();$('#modal').close();save();go('home');notify('Demo reset');return}
 }catch(err){notify(err.message)}
});
render();
