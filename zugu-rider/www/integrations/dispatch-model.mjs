export function securePhotoURL(account){
  const raw=account?.photoURL||account?.providerData?.find(x=>x.providerId==='google.com')?.photoURL;
  if(typeof raw!=='string'||raw.length>2048)return '';
  try{const url=new URL(raw);return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}catch{return ''}
}
export function validPoint(p){return p&&Number.isFinite(p.lat)&&p.lat>=-90&&p.lat<=90&&Number.isFinite(p.lng)&&p.lng>=-180&&p.lng<=180}
export function earningsEstimate(policy,job){
  const rate=policy.commissions?.[job?.service]?.[job?.vehicle],value=job?.serviceChargeUGX;
  if(!Number.isFinite(rate)||!Number.isSafeInteger(value)||value<=0||!Number.isSafeInteger(job.fareUGX)||job.fareUGX<value)return null;
  const commission=Math.round(value*rate/100);
  return {gross:job.fareUGX,serviceCharge:value,rate,commission,net:value-commission,passThrough:job.fareUGX-value};
}
export function etaFromRoute(route){
  if(!route||!Number.isFinite(route.durationMillis)||route.durationMillis<0||!Number.isFinite(route.distanceMeters)||route.distanceMeters<0)return null;
  return {minutes:Math.max(1,Math.ceil(route.durationMillis/60000)),km:route.distanceMeters/1000};
}
export function isAssigned(job,uid){return !!job&&job.assignedRiderUid===uid&&['offered','accepted'].includes(job.status)&&validPoint(job.pickup)&&validPoint(job.destination)}
