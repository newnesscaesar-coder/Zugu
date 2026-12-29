// Pricing and settlement domain logic. The production service must load this policy from an
// authenticated, admin-versioned store and make every mutation atomic and idempotent.
const amount = (value = 0, name = 'amount') => {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid ' + name);
  return value;
};
const quantity = (value = 0, name = 'quantity') => {
  if (!Number.isFinite(value) || value < 0 || value > 100000) throw new Error('Invalid ' + name);
  return value;
};
export const newWallet = () => ({available:0,pending:0,outstanding:0,restricted:false,ledger:[]});
export function walletStatus(wallet, config) {
  if (wallet.restricted || wallet.outstanding >= config.wallet.block) return 'blocked';
  return wallet.outstanding >= config.wallet.warning ? 'warning' : 'clear';
}
export function previewQuote(config, job) {
  const rates = config.commissions[job.service];
  if (!rates || !Object.hasOwn(rates, job.vehicle)) throw new Error('Unsupported service / vehicle');
  const rate = rates[job.vehicle];
  let serviceCharge;
  const km = quantity(job.km, 'km'), minutes = quantity(job.minutes, 'minutes');
  if (job.service === 'ride') {
    const p = config.rides[job.vehicle];
    serviceCharge = Math.max(p.minimum, Math.round(p.base + km*p.km + minutes*p.minute));
  } else if (job.service === 'deliver') {
    const p = config.deliveries[job.vehicle];
    const waiting = Math.max(0, quantity(job.loadingMinutes)-p.freeLoading)*p.waiting;
    const stops = amount(job.additionalStops, 'stops')*p.stop;
    const helper = quantity(job.helperHours)*config.helperHourly;
    serviceCharge = Math.max(p.minimum, Math.round(p.base + km*p.km + waiting + stops + helper));
  } else {
    // Negotiated commercial and rental jobs arrive with an approved service charge.
    serviceCharge = amount(job.approvedServiceCharge,'approved service charge');
    if (!serviceCharge) throw new Error('Approved quote required');
  }
  const tips = amount(job.tips,'tips'), passThroughs = amount(job.passThroughs,'pass-throughs');
  const deposit = amount(job.deposit,'deposit');
  const commission = Math.round(serviceCharge*rate/100);
  return {policyVersion:config.version, serviceCharge, rate, commission, tips, passThroughs, deposit,
    discount:0,refund:0,gross:serviceCharge+tips+passThroughs+deposit,
    net:serviceCharge-commission+tips+passThroughs};
}
function applyCredit(wallet, credit) {
  const repaid = Math.min(wallet.outstanding, credit);
  return {...wallet,outstanding:wallet.outstanding-repaid,available:wallet.available+credit-repaid,
    restricted:wallet.restricted && wallet.outstanding-repaid>0};
}
export function settle(config, wallet, booking) {
  if (!booking.id || booking.status !== 'completed') throw new Error('Completed booking required');
  if (wallet.ledger.some(entry=>entry.id===booking.id && entry.type==='booking')) return wallet;
  if (!['cash','online'].includes(booking.payment)) throw new Error('Payment method required');
  if (booking.payment==='online' && booking.paymentConfirmed!==true) throw new Error('Online payment not confirmed');
  if (!booking.quote || booking.quote.policyVersion!==config.version) throw new Error('Saved quote required');
  const quote=booking.quote; // Immutable accepted quote must come from a server-owned booking record.
  const expected=previewQuote(config,booking);
  for(const key of ['serviceCharge','rate','commission','net','gross','tips','passThroughs','deposit'])
    if (quote[key]!==expected[key]) throw new Error('Quote mismatch');
  let next;
  if(booking.payment==='cash'){
    const deduction=Math.min(wallet.available,quote.commission);
    next={...wallet,available:wallet.available-deduction,outstanding:wallet.outstanding+quote.commission-deduction};
  }else next=applyCredit(wallet,quote.net);
  next.restricted=next.restricted || next.outstanding>=config.wallet.block;
  return {...next,ledger:[{id:booking.id,type:'booking',service:booking.service,vehicle:booking.vehicle,
    payment:booking.payment,at:booking.completedAt,...quote},...wallet.ledger]};
}
export function repay(wallet, {id, confirmed, value, at}) {
  if (!id || confirmed!==true) throw new Error('Confirmed payment required');
  if(wallet.ledger.some(e=>e.id===id && e.type==='repayment')) return wallet;
  amount(value);
  if(!value || value>wallet.outstanding) throw new Error('Repayment must be within outstanding debt');
  const next=applyCredit(wallet,value);
  return {...next,ledger:[{id,type:'repayment',value,at},...wallet.ledger]};
}
export function canAccept(config,wallet,profile,active,job) {
  return !active && profile.approved===true && profile.services.includes(job.service) &&
    profile.online===true && walletStatus(wallet,config)!=='blocked';
}
