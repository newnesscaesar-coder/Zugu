// A server-acknowledged foreground lease or live push channel is required.
export const foregroundLease=180000;
export const pushLease=30*86400000;
function fresh(t,limit,now){const ms=t?.toMillis?.();return Number.isFinite(ms)&&ms>=now-limit&&ms<=now+10000}
export function desiredOnline(profile,localChoice){return ['online','offline'].includes(profile?.availabilityPreference)?profile.availabilityPreference==='online':localChoice!=='offline'}
export function availability(profile,runtime,now=Date.now()){
 if(profile?.approved!==true||profile.online!==true||profile.availabilityPreference==='offline')return 'offline';
 if(typeof profile.pushInstallationId==='string'&&profile.pushInstallationId&&fresh(profile.pushRegisteredAt,pushLease,now)&&runtime?.ready===true&&fresh(runtime.updatedAt,foregroundLease,now))return 'push';
 return fresh(profile.heartbeatAt,foregroundLease,now)?'foreground':'offline';
}
