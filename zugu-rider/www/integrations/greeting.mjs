const nightMessages=['Good to see you, night owl 🦉','Out after hours? Stay safe 🌙','Quiet roads, careful journeys.','Working late? Remember to take a break.','Night shift? Take it steady.'];
export function riderGreeting(name,hour=new Date().getHours(),variant=0){
 const n=String(name||'Rider');
 if(hour>=23||hour<4)return {title:nightMessages[((variant%nightMessages.length)+nightMessages.length)%nightMessages.length],subtitle:n+', take care on the road tonight.'};
 const period=hour<12?'morning':hour<17?'afternoon':'evening';
 return {title:'Good '+period+', '+n+' 👋',subtitle:period==='morning'?'Ready for a great day on the road?':period==='afternoon'?'Keep moving safely today.':'Have a safe evening on the road.'};
}
