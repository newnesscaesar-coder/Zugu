const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();
const db = getFirestore();
const REGION = "us-central1";

const DEFAULTS = {
  currency: "UGX",
  warningOutstandingUGX: 10000,
  bookingBlockOutstandingUGX: 15000,
  commission: { ride: { boda: 8, standard: 12, xl: 12, premium: 12 }, deliver: { boda: 8, tukutuku: 8, pickup: 10, van: 10, light: 10, medium: 10, large: 10 }, rent: { economy: 10, standard: 10, premium: 10, mpv: 10, pickup: 10, van: 10 } },
  ride: {
    boda: { label: "Boda boda", base: 500, perKm: 500, perMin: 70, minimum: 2000 },
    standard: { label: "Standard car", base: 1500, perKm: 1000, perMin: 100, minimum: 6000 },
    xl: { label: "XL / family car", base: 2000, perKm: 1300, perMin: 120, minimum: 8000 },
    premium: { label: "Premium / executive", base: 3000, perKm: 1800, perMin: 150, minimum: 12000 }
  },
  deliver: {
    boda: { label: "Boda", use: "Documents and small parcels", base: 2000, perKm: 700, minimum: 3000, freeLoadingMin: 10, waitingPerMin: 300, extraStop: 2000, commission: 8 },
    tukutuku: { label: "Tukutuku", use: "Bulky local goods and shop orders", base: 5000, perKm: 1200, minimum: 7000, freeLoadingMin: 10, waitingPerMin: 500, extraStop: 2000, commission: 8 },
    pickup: { label: "Pickup", use: "Produce, furniture and supplies", base: 15000, perKm: 2500, minimum: 25000, freeLoadingMin: 15, waitingPerMin: 1000, extraStop: 5000, commission: 10 },
    van: { label: "Cargo van", use: "Enclosed cartons, stock and fragile goods", base: 20000, perKm: 3000, minimum: 35000, freeLoadingMin: 15, waitingPerMin: 1000, extraStop: 5000, commission: 10 },
    light: { label: "Light truck · 1–3 t", use: "Wholesale and shop replenishment", base: 30000, perKm: 4000, minimum: 50000, freeLoadingMin: 30, waitingPerMin: 1500, extraStop: 10000, commission: 10 },
    medium: { label: "Medium truck · 3–7 t", use: "Bulk and inter-district cargo", base: 50000, perKm: 5500, minimum: 80000, freeLoadingMin: 30, waitingPerMin: 1500, extraStop: 10000, commission: 10 },
    large: { label: "Large truck · 7 t+", use: "High-volume wholesale cargo", base: 80000, perKm: 7000, minimum: 120000, freeLoadingMin: 30, waitingPerMin: 1500, extraStop: 10000, commission: 10 }
  },
  rent: {
    economy: { label: "Economy car", self: [15000,120000,750000], driver: [25000,180000,1050000] },
    standard: { label: "Standard sedan / SUV", self: [20000,180000,1100000], driver: [35000,250000,1500000] },
    premium: { label: "Premium SUV", self: [35000,300000,1900000], driver: [55000,400000,2400000] },
    mpv: { label: "7-seat MPV", self: [25000,220000,1400000], driver: [40000,300000,1800000] },
    pickup: { label: "Pickup", self: [25000,220000,1400000], driver: [40000,300000,1800000] },
    van: { label: "Cargo van", self: [30000,250000,1600000], driver: [45000,350000,2100000] }
  }
};

async function pricing() {
  const snap = await db.doc("settings/pricing").get();
  if (!snap.exists) return DEFAULTS;
  const data = snap.data() || {};
  return {
    ...DEFAULTS,
    ...data,
    commission: { ...DEFAULTS.commission, ...(data.commission || {}) },
    ride: { ...DEFAULTS.ride, ...(data.ride || {}) },
    deliver: { ...DEFAULTS.deliver, ...(data.deliver || {}) },
    rent: { ...DEFAULTS.rent, ...(data.rent || {}) }
  };
}
function integer(value, name, max=10000000) {
  const n=Number(value);
  if (!Number.isFinite(n) || n < 0 || n > max) throw new HttpsError("invalid-argument", "Invalid " + name + ".");
  return Math.round(n);
}
function decimal(value,name,max=10000000) {\n  const n=Number(value);\n  if (!Number.isFinite(n) || n < 0 || n > max) throw new HttpsError("invalid-argument", "Invalid " + name + ".");\n  return Math.round(n*100)/100;\n}\nfunction requireAuth(request) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to continue.");
}
function isAdmin(request) { return !!(request.auth && request.auth.token && request.auth.token.admin === true); }

exports.getPricingCatalog = onCall({ region: REGION }, async (request) => {
  requireAuth(request);
  const p=await pricing();
  return { currency:p.currency, warningOutstandingUGX:p.warningOutstandingUGX, bookingBlockOutstandingUGX:p.bookingBlockOutstandingUGX, commission:p.commission, ride:p.ride, deliver:p.deliver, rent:p.rent };
});

exports.calculateServiceQuote = onCall({ region: REGION }, async (request) => {
  requireAuth(request);
  const d=request.data || {}, p=await pricing(), service=String(d.service || "").toLowerCase(), kind=String(d.vehicleClass || "");
  if (service === "ride") {
    const r=p.ride[kind];
    if(!r) throw new HttpsError("invalid-argument","Choose an approved ride class.");
    const km=decimal(d.km,"route distance",2000), minutes=integer(d.minutes,"trip time",10000);
    const fare=Math.max(r.minimum,Math.round(r.base+km*r.perKm+minutes*r.perMin));
    return { service, vehicleClass:kind, fareUGX:fare, breakdown:{base:r.base,distanceUGX:Math.round(km*r.perKm),timeUGX:Math.round(minutes*r.perMin),minimum:r.minimum,km,minutes}, commissionPercent:p.commission.ride[kind] };
  }
  if (service === "deliver") {
    const r=p.deliver[kind];
    if(!r) throw new HttpsError("invalid-argument","Choose an approved delivery vehicle.");
    const km=decimal(d.km,"route distance",2000), extraKm=decimal(d.extraKm,"extra route distance",2000);
    const stops=integer(d.extraStops,"number of extra stops",20), waiting=integer(d.waitingMinutes,"waiting time",10000);
    const helpers=integer(d.helpers,"number of helpers",10), hours=Math.max(1,integer(d.helperHours,"helper hours",168));
    const base=Math.max(r.minimum,Math.round(r.base+km*r.perKm));
    const stopFee=stops?Math.round(stops*r.extraStop+extraKm*r.perKm):0;
    const waitFee=Math.max(0,waiting-r.freeLoadingMin)*r.waitingPerMin;
    const helperFee=helpers*hours*15000;
    const passThrough=integer(d.tollsParkingUGX||0,"tolls and parking");
    const serviceCharge=base+stopFee+waitFee+helperFee;
    return { service,vehicleClass:kind,fareUGX:serviceCharge+passThrough,serviceChargeUGX:serviceCharge,breakdown:{dispatchAndDistance:base,extraStopsAndDistance:stopFee,waiting:waitFee,helpers:helperFee,passThrough,freeLoadingMinutes:r.freeLoadingMin,km,extraKm},commissionPercent:p.commission.deliver[kind] };
  }
  if (service === "rent") {
    const r=p.rent[kind], mode=d.mode==="driver"?"driver":"self", term=String(d.term||"day"), count=integer(d.count||1,"rental count",30);
    if(!r || !["hour","day","week"].includes(term)) throw new HttpsError("invalid-argument","Choose an approved rental class and period.");
    if(term==="hour"&&count<2) throw new HttpsError("failed-precondition","Hourly rentals have a 2-hour minimum.");
    const rate=r[mode][term==="hour"?0:term==="day"?1:2], amount=rate*count;
    return {service,vehicleClass:kind,fareUGX:amount,breakdown:{rate,count,term,mode},commissionPercent:p.commission.rent[kind]};
  }
  throw new HttpsError("invalid-argument","Unsupported service.");
});

exports.providerCanAcceptBooking = onCall({ region: REGION }, async (request) => {
  requireAuth(request);
  const snap=await db.doc("providerWallets/"+request.auth.uid).get(), p=await pricing(), d=snap.exists?snap.data():{};
  const outstanding=Math.max(0,Number(d.outstanding||0));
  return { allowed: outstanding < Number(p.bookingBlockOutstandingUGX||15000), outstandingUGX:outstanding, blockAtUGX:Number(p.bookingBlockOutstandingUGX||15000), warningAtUGX:Number(p.warningOutstandingUGX||10000) };
});

exports.settleCompletedBookingCommission = onCall({ region: REGION }, async (request) => {
  requireAuth(request);
  const uid=request.auth.uid, id=String((request.data||{}).bookingId||"");
  if(!id || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new HttpsError("invalid-argument","A valid booking ID is required.");
  const p=await pricing(), bookingRef=db.collection("serviceBookings").doc(id), ledgerRef=db.collection("walletLedger").doc(id);
  return db.runTransaction(async tx=>{
    const [bookingSnap,ledgerSnap]=await Promise.all([tx.get(bookingRef),tx.get(ledgerRef)]);
    if(ledgerSnap.exists) return {alreadySettled:true,ledgerId:id};
    if(!bookingSnap.exists) throw new HttpsError("not-found","Booking record not found.");
    const b=bookingSnap.data();
    if(b.providerUid!==uid) throw new HttpsError("permission-denied","Only the assigned provider can settle this booking.");
    if(b.status!=="completed") throw new HttpsError("failed-precondition","Commission is settled only after a booking is completed.");
    const service=String(b.service||"").toLowerCase(), kind=String(b.vehicleClass||"");
    const rate=Number(((p.commission[service]||{})[kind]));
    if(!Number.isFinite(rate)||rate<0||rate>100) throw new HttpsError("failed-precondition","No approved commission rate exists for this booking.");
    const gross=integer(b.serviceChargeUGX,"service charge");
    const passThrough=integer(b.passThroughUGX||0,"pass-through charges");
    const tip=integer(b.tipUGX||0,"tip");
    const commission=Math.round(gross*rate/100);
    const walletRef=db.doc("providerWallets/"+uid), walletSnap=await tx.get(walletRef), wallet=walletSnap.exists?walletSnap.data():{};
    let available=Number(wallet.available||0),pending=Number(wallet.pending||0),outstanding=Math.max(0,Number(wallet.outstanding||0));
    if(b.paymentMethod==="cash"){
      const due=outstanding+commission, deduction=Math.min(Math.max(0,available),due);
      available-=deduction;outstanding=due-deduction;
    }else if(b.paymentMethod==="online"){
      pending+=Math.max(0,gross-commission+tip);
    }else throw new HttpsError("failed-precondition","Payment method must be cash or a verified online payment.");
    tx.set(walletRef,{available,pending,outstanding,updatedAt:FieldValue.serverTimestamp()},{merge:true});
    tx.create(ledgerRef,{bookingId:id,providerUid:uid,service,vehicleClass:kind,paymentMethod:b.paymentMethod,grossServiceChargeUGX:gross,commissionPercent:rate,commissionUGX:commission,passThroughUGX:passThrough,tipUGX:tip,providerNetUGX:gross-commission+tip,outstandingAfterUGX:outstanding,createdAt:FieldValue.serverTimestamp()});
    return {alreadySettled:false,commissionUGX:commission,outstandingUGX:outstanding,availableUGX:available,pendingUGX:pending,blocked:outstanding>=Number(p.bookingBlockOutstandingUGX||15000)};
  });
});

exports.savePricingRules = onCall({ region: REGION }, async (request) => {
  requireAuth(request);
  if(!isAdmin(request)) throw new HttpsError("permission-denied","Admin access is required.");
  const next=request.data && request.data.pricing;
  if(!next || typeof next!=="object" || Array.isArray(next)) throw new HttpsError("invalid-argument","Pricing rules are required.");
  const ref=db.doc("settings/pricing"), before=await ref.get(), old=before.exists?before.data():DEFAULTS;
  const warning=integer(next.warningOutstandingUGX,"warning threshold"), block=integer(next.bookingBlockOutstandingUGX,"booking block threshold");
  if(!warning || block<=warning) throw new HttpsError("invalid-argument","The block threshold must be greater than the warning threshold.");
  for(const group of ["ride","deliver","rent"]){
    if(!next[group] || typeof next[group]!=="object") throw new HttpsError("invalid-argument","Pricing rules are missing "+group+".");
    for(const [key,value] of Object.entries(next[group])){
      if(group==="rent"){
        for(const mode of ["self","driver"]) if(!Array.isArray(value[mode])||value[mode].length!==3||value[mode].some(n=>!Number.isFinite(Number(n))||Number(n)<=0)) throw new HttpsError("invalid-argument","Invalid rental rate for "+key+".");
      }else{
        const required=group==="ride"?["base","perKm","perMin","minimum"]:["base","perKm","minimum","freeLoadingMin","waitingPerMin","extraStop"];
        for(const field of required) if(!Number.isFinite(Number(value[field]))||Number(value[field])<0) throw new HttpsError("invalid-argument","Invalid "+field+" for "+key+".");
      }
    }
  }
  for(const group of ["ride","deliver","rent"]){
    const rates=next.commission&&next.commission[group];
    if(!rates) throw new HttpsError("invalid-argument","Commission rates are missing for "+group+".");
    for(const [key,value] of Object.entries(rates)) if(!Number.isFinite(Number(value))||Number(value)<0||Number(value)>100) throw new HttpsError("invalid-argument","Invalid commission rate for "+key+".");
  }
  await ref.set({...next,warningOutstandingUGX:warning,bookingBlockOutstandingUGX:block,updatedAt:FieldValue.serverTimestamp(),updatedBy:request.auth.uid},{merge:true});
  await db.collection("pricingAudit").add({oldValue:old,newValue:next,administratorUid:request.auth.uid,reason:String(request.data.reason||"Pricing settings updated").slice(0,300),createdAt:FieldValue.serverTimestamp()});
  return {saved:true,warningOutstandingUGX:warning,bookingBlockOutstandingUGX:block};
});

exports.applyVerifiedWalletRepayment = onCall({ region: REGION }, async (request) => {
  requireAuth(request);
  const uid=request.auth.uid, id=String((request.data||{}).transactionId||"");
  if(!id || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new HttpsError("invalid-argument","A valid payment transaction ID is required.");
  const p=await pricing();
  const paymentRef=db.collection("paymentTransactions").doc(id), repaymentRef=db.collection("walletRepayments").doc(id), walletRef=db.doc("providerWallets/"+uid), ledgerRef=db.collection("walletLedger").doc("repayment-"+id);
  return db.runTransaction(async tx=>{
    const [paymentSnap,repaymentSnap,walletSnap]=await Promise.all([tx.get(paymentRef),tx.get(repaymentRef),tx.get(walletRef)]);
    if(repaymentSnap.exists) return {alreadyApplied:true};
    if(!paymentSnap.exists) throw new HttpsError("not-found","Verified payment record not found.");
    const payment=paymentSnap.data();
    if(payment.providerUid!==uid || payment.purpose!=="wallet_repayment" || payment.status!=="confirmed") throw new HttpsError("permission-denied","This payment is not a verified wallet repayment for this provider.");
    const amount=integer(payment.amountUGX,"repayment amount"),wallet=walletSnap.exists?walletSnap.data():{};
    const outstanding=Math.max(0,Number(wallet.outstanding||0)),paid=Math.min(amount,outstanding),remaining=Math.max(0,outstanding-paid),excess=amount-paid;
    const available=Number(wallet.available||0)+excess,pending=Number(wallet.pending||0);
    tx.set(walletRef,{available,pending,outstanding:remaining,updatedAt:FieldValue.serverTimestamp()},{merge:true});
    tx.create(repaymentRef,{transactionId:id,providerUid:uid,amountUGX:amount,appliedToDebtUGX:paid,excessCreditedUGX:excess,createdAt:FieldValue.serverTimestamp()});
    tx.create(ledgerRef,{entryType:"wallet_repayment",providerUid:uid,transactionId:id,amountUGX:amount,appliedToDebtUGX:paid,excessCreditedUGX:excess,outstandingAfterUGX:remaining,createdAt:FieldValue.serverTimestamp()});
    tx.update(paymentRef,{walletRepaymentApplied:true,appliedAt:FieldValue.serverTimestamp()});
    return {alreadyApplied:false,appliedToDebtUGX:paid,outstandingUGX:remaining,availableUGX:available,bookingAccessRestored:remaining<Number(p.bookingBlockOutstandingUGX||15000)};
  });
});
