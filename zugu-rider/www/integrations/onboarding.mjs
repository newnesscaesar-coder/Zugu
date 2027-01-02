const KEY='zugu-rider-welcome-complete-v1';
export const welcomeSlides=Object.freeze([
 {title:'Your road. Your opportunity.',description:'Join Zugu Rider and connect with customers who need rides and deliveries.',image:'assets/onboarding-driver.webp',position:'center 35%'},
 {title:'Work on your terms.',description:'Choose when to go online and receive bookings for your approved vehicle.',image:'assets/onboarding-delivery.webp',position:'center 40%'},
 {title:'Get verified. Get moving.',description:'Sign in, register your vehicle and submit your documents when registration opens. Start accepting bookings once approved.',image:'assets/onboarding-cargo.webp',position:'center 40%'}
]);
export function welcomeSeen(storage){
 try{return storage.getItem(KEY)==='yes'||!!storage.getItem('zugu-rider-installation')||storage.getItem('zugu-notification-permission-requested-v1')==='1';}catch{return false}
}
export function markWelcomeSeen(storage){try{storage.setItem(KEY,'yes')}catch{}}
export function slideIndex(index){return Math.max(0,Math.min(welcomeSlides.length-1,Number.isFinite(index)?Math.trunc(index):0))}
// This is navigation only. Dispatch access still requires the live server-approved rider record.
export function riderEntry(previous,{profile,error}={}){
 if(profile?.approved===true)return 'dashboard';
 if(!error)return 'application';
 if(previous==='dashboard'||previous==='application')return previous;
 return 'connection-error';
}
