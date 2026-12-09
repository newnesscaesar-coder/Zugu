(function () {
  'use strict';

  var app = document.getElementById('app');
  var docs = window.ZUGU_POLICIES || {};
  var supportPhone = '+256764861546';
  var supportPhoneLabel = '+256 764 861546';
  var supportEmail = 'support@zuguride.com';
  var customerTermsVersion = '1.0|08/12/2026';
  var lockAfterMs = 120000;
  var introIndex = 0;
  var wantsSignup = false;
  var slides = [
    {title:'Beyond a Ride',text:'Your all-in-one mobility, delivery, transport and rental partner in Uganda.',image:assets.Ride},
    {title:'Deliver with ease',text:'Send parcels, order food and shop for everyday items.',image:assets.Deliver},
    {title:'Move more',text:'Book cargo transport and vehicle rentals in one place.',image:assets.Transport}
  ];
  var inactiveAt = 0;
  var privacyCover = null;
  var appLocked = false;
  var screenToRestore = null;
  var originalAuthPage = window.authPage;
  var originalHome = window.home;
  var originalStartBooking = window.startBooking;

  function hasAcceptedTerms() {
    return localStorage.getItem('zrCustomerTermsVersion') === customerTermsVersion;
  }
  function linksBar(active) {
    var links = [['Home', '⌂', "showZuguPage('Home')"], ['Bookings', '▤', "showZuguPage('Bookings')"], ['Book', '+', "openZuguService('Ride')"], ['Wallet', '▣', "showZuguPage('Wallet')"], ['Profile', '♙', "showZuguPage('Profile')"]];
    return '<nav class="zr-bottom-nav">' + links.map(function (item) {
      return '<button class="' + (active === item[0] ? 'active ' : '') + (item[0] === 'Book' ? 'zr-tab-book' : '') + '" onclick="' + item[2] + '"><span>' + item[1] + '</span>' + (item[0] === 'Book' ? '' : item[0]) + '</button>';
    }).join('') + '</nav>';
  }
  function pageHeader(title, back) {
    return '<div class="zr-page-header"><button class="back" onclick="' + (back || "showZuguPage('Home')") + '">‹</button><strong>' + title + '</strong><button class="zr-menu-button" aria-label="Open menu" onclick="showZuguPage(' + "'More'" + ')">☰</button></div>';
  }
  function renderConsent() {
    app.innerHTML = '<div class="zr-consent-backdrop"><section class="zr-consent-card" role="dialog" aria-modal="true" aria-labelledby="zrConsentTitle">' +
      '<div class="eyebrow">Welcome to ZuguRide</div><h1 class="title" id="zrConsentTitle">Before you get moving</h1>' +
      '<p class="sub">Please read and agree to the Customer Terms &amp; Conditions before signing in or booking.</p>' +
      '<details><summary>Customer Terms &amp; Conditions</summary><pre class="zr-legal-copy">' + esc(docs.customer || 'Terms document unavailable.') + '</pre></details>' +
      '<label class="zr-consent-check"><input id="zrAcceptTerms" type="checkbox" onchange="setZuguTermsChecked(this.checked)"><span>I have read and agree to the Customer Terms &amp; Conditions.</span></label>' +
      '<button class="btn primary" id="zrAcceptButton" disabled onclick="acceptZuguTerms()">Agree and continue</button>' +
      '<p class="small">You can review these terms later from the menu.</p></section></div>';
  }
  function showFullPolicy(kind) {
    var title = kind === 'customer' ? 'Customer Terms' : kind === 'provider' ? 'Provider Terms' : 'Pricing & Service Rules';
    app.innerHTML = pageHeader(title) + '<section class="card"><pre class="zr-legal-copy zr-legal-page">' + esc(docs[kind] || 'Document unavailable.') + '</pre></section>' + linksBar('More');
  }
  function showSupport() {
    app.innerHTML = pageHeader('Support') + '<section class="card"><div class="eyebrow">We are here to help</div><h1 class="title">Contact ZuguRide</h1>' +
      '<p class="sub">Choose a contact option and our support team can help with your account or booking.</p>' +
      '<a class="zr-contact-link" href="tel:' + supportPhone + '"><span>☎</span><span><b>Call support</b><small>' + supportPhoneLabel + '</small></span></a>' +
      '<a class="zr-contact-link" href="mailto:' + supportEmail + '"><span>✉</span><span><b>Email support</b><small>' + supportEmail + '</small></span></a></section>' + linksBar('More');
  }
  function serviceScreen(service) {
    if (service === 'Ride') {
      app.innerHTML = pageHeader('Ride') + '<div class="eyebrow">Choose how you want to move</div><h1 class="title">Book a ride</h1><p class="sub">A quick, safe ride around Uganda.</p>' +
        '<div class="ride-grid"><button class="ride ' + (selected === 'boda' ? 'active' : '') + '" onclick="selectRide(' + "'boda'" + ')"><span class="emoji">🏍️</span><strong>Boda</strong><small>UGX 500 base · UGX 500/km · UGX 70/min · minimum UGX 2,000</small></button>' +
        '<button class="ride ' + (selected === 'car' ? 'active' : '') + '" onclick="selectRide(' + "'car'" + ')"><span class="emoji">🚘</span><strong>Car</strong><small>Choose Standard, XL/family, or Premium</small></button></div>' +
        (selected === 'car' ? '<label for="carClass">Car class</label><select id="carClass" class="btn" onchange="setCarClass(this.value)"><option value="standard" ' + (carClass === 'standard' ? 'selected' : '') + '>Standard · UGX 1,000/km · minimum UGX 6,000</option><option value="xl" ' + (carClass === 'xl' ? 'selected' : '') + '>XL / family · UGX 1,300/km · minimum UGX 8,000</option><option value="premium" ' + (carClass === 'premium' ? 'selected' : '') + '>Premium / executive · UGX 1,800/km · minimum UGX 12,000</option></select>' : '') +
        '<section class="card"><p>Fare estimate uses road distance, estimated trip time, and the minimum fare for your selected ride. Review it before you confirm.</p><button class="btn primary" onclick="startBooking()">Set pickup and destination →</button></section>' + linksBar('Home');
      return;
    }
    var detail = {
      Deliver: ['Send and receive across Uganda', 'Packages, food, groceries and shop-and-send orders.', '📦'],
      Transport: ['Move bigger items and cargo', 'Pickup and truck transport for personal or business cargo. Request a quote for commercial jobs.', '🚚'],
      Rent: ['Rent a vehicle', 'Browse vehicle hire for personal and business use. Rental terms and deposits must be shown before confirmation.', '🔑']
    }[service];
    app.innerHTML = pageHeader(service) + '<div class="eyebrow">ZuguRide services</div><h1 class="title">' + detail[0] + '</h1>' +
      '<section class="card"><div class="zr-service-emoji">' + detail[2] + '</div><p class="sub">' + detail[1] + '</p><p class="small">This booking flow is still being connected. Contact support for help with this service.</p><button class="btn primary" onclick="showZuguPage(' + "'Support'" + ')">Contact support →</button></section>' +
      '<section class="card"><button class="zr-policy-button" onclick="showZuguPolicy(' + "'pricing'" + ')">Read Pricing &amp; Service Rules</button></section>' + linksBar('Home');
  }
  function homePage() {
    if (!hasAcceptedTerms()) { renderConsent(); return; }
    var name = esc(user && (user.displayName || (user.email && user.email.split('@')[0])) || 'rider');
    app.innerHTML = '<div class="zr-dashboard">' +
      '<header class="zr-home-topbar"><button class="zr-menu-button" aria-label="Open menu" onclick="showZuguPage(' + "'More'" + ')">☰</button>' +
      '<div class="zr-home-brand">' + brand() + '</div><button class="zr-bell-button" aria-label="Notifications" onclick="showZuguPage(' + "'Notifications'" + ')"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><i></i></button></header>' +
      '<div class="zr-home-greeting"><h2>Hello, ' + name + ' 👋</h2><button onclick="openDashboardMaps()">📍 <span id="zrCurrentCity">Kampala</span>⌄</button></div>' +
      '<input class="zr-service-search" id="zrServiceSearch" placeholder="What do you need today?" oninput="filterZuguServices(this.value)">' +
      '<div class="zr-service-grid zr-dashboard-grid" id="zrServiceGrid">' +
      '<button class="zr-service-card ride-card" data-service="Ride" onclick="openZuguService(' + "'Ride'" + ')"><img src="' + assets.Ride + '" alt=""><b>Ride</b><small>Get around safely and affordably</small></button>' +
      '<button class="zr-service-card deliver-card" data-service="Deliver" onclick="openZuguService(' + "'Deliver'" + ')"><img src="' + assets.Deliver + '" alt=""><b>Deliver</b><small>Send parcels, food and shop items</small></button>' +
      '<button class="zr-service-card transport-card" data-service="Transport" onclick="openZuguService(' + "'Transport'" + ')"><img src="' + assets.Transport + '" alt=""><b>Transport</b><small>Move goods, bulky items and cargo</small></button>' +
      '<button class="zr-service-card rent-card" data-service="Rent" onclick="openZuguService(' + "'Rent'" + ')"><img src="' + assets.Rent + '" alt=""><b>Rent</b><small>Vehicles, equipment and more</small></button></div>' +
      '<div class="zr-home-spacer"></div>' + linksBar('Home') + '</div>';
  }
  function morePage() {
    app.innerHTML = pageHeader('More in ZuguRide') + '<div class="zr-more-grid">' +
      '<button onclick="showZuguPage(' + "'Support'" + ')"><span>☎</span><b>Support</b><small>Call or email ZuguRide</small></button>' +
      '<button onclick="showZuguPolicy(' + "'pricing'" + ')"><span>₵</span><b>Pricing rules</b><small>Rates and booking rules</small></button>' +
      '<button onclick="showZuguPage(' + "'Security'" + ')"><span>🔒</span><b>Safety &amp; security</b><small>App lock and help</small></button>' +
      '<button onclick="showZuguPolicy(' + "'provider'" + ')"><span>🧾</span><b>Provider terms</b><small>Service provider policies</small></button></div>' +
      '<section class="card"><h2>Terms and information</h2><button class="zr-policy-button" onclick="showZuguPolicy(' + "'customer'" + ')">Customer Terms &amp; Conditions</button><button class="zr-policy-button" onclick="shareZuguRide()">Share ZuguRide</button><button class="zr-policy-button" onclick="signOut()">Sign out</button></section>' + linksBar('More');
  }
  function screenLock() {
    app.innerHTML = '<div class="zr-lock-screen"><div class="zr-lock-icon">🔒</div><div class="eyebrow">ZuguRide security</div><h1 class="title">App locked</h1><p class="sub">Unlock with your fingerprint or your phone PIN, pattern or password.</p><button class="btn primary" onclick="unlockZuguRide()">Unlock ZuguRide</button><p class="small" id="zrLockMessage"></p></div>';
  }
  function startAuthentication() {
    var native = !!(window.ZRAuth && window.ZRAuth.Capacitor && window.ZRAuth.Capacitor.isNativePlatform());
    if (!native) {
      var message = document.getElementById('zrLockMessage');
      if (message) message.textContent = 'Preview mode: Android device authentication is available in the installed app.';
      return;
    }
    var biometric = window.ZRAuth && window.ZRAuth.BiometricAuth;
    if (!biometric || !biometric.authenticate) {
      var missing = document.getElementById('zrLockMessage');
      if (missing) missing.textContent = 'Device authentication is unavailable. Please update the app build.';
      return;
    }
    biometric.authenticate({
      reason: 'Unlock ZuguRide',
      allowDeviceCredential: true,
      iosFallbackTitle: 'Use passcode',
      androidTitle: 'Unlock ZuguRide',
      androidSubtitle: 'Use fingerprint or your phone screen lock'
    }).then(function () {
      appLocked = false;
      screenToRestore = null;
      homeOrAuth();
    }).catch(function () {
      var message = document.getElementById('zrLockMessage');
      if (message) message.textContent = 'Authentication was not completed. ZuguRide remains locked. Tap to try again.';
    });
  }
  function coverApp() {
    if (privacyCover) return;
    inactiveAt = Date.now();
    privacyCover = document.createElement('div');
    privacyCover.className = 'zr-privacy-cover';
    privacyCover.setAttribute('aria-hidden', 'true');
    document.body.appendChild(privacyCover);
  }
  function resumeApp() {
    if (!inactiveAt) return;
    var awayFor = Date.now() - inactiveAt;
    inactiveAt = 0;
    if (privacyCover) { privacyCover.remove(); privacyCover = null; }
    if (awayFor >= lockAfterMs) {
      appLocked = true;
      screenToRestore = user ? 'home' : 'auth';
      screenLock();
      startAuthentication();
    }
  }
  window.setZuguTermsChecked = function (checked) {
    var button = document.getElementById('zrAcceptButton');
    if (button) button.disabled = !checked;
  };
  window.acceptZuguTerms = function () {
    var checkbox = document.getElementById('zrAcceptTerms');
    if (!checkbox || !checkbox.checked) return;
    localStorage.setItem('zrCustomerTermsVersion', customerTermsVersion);
    localStorage.setItem('zrCustomerTermsAcceptedAt', new Date().toISOString());
    homeOrAuth();
  };
  function homeOrAuth() {
    if (!hasAcceptedTerms()) { renderConsent(); return; }
    if (user) { homePage(); return; }
    originalAuthPage();
    if (wantsSignup) { wantsSignup = false; toggleAuth(); }
  }
    function onboardingComplete() { return localStorage.getItem('zrOnboardingComplete') === 'yes'; }
  function renderOnboarding() {
    var slide = slides[introIndex];
    app.innerHTML = '<section class="zr-onboarding"><header class="zr-onboarding-top"><div class="zr-onboard-logo">' + brand() + '</div><button class="zr-skip" onclick="finishZuguOnboarding(false)">Skip</button></header>' +
      '<div class="zr-onboard-hero" style="background-image:linear-gradient(180deg,#06100900 20%,#061009d9 100%),url(&quot;' + slide.image + '&quot;)"><div class="zr-onboard-glow"></div></div>' +
      '<div class="zr-onboard-copy"><h1>' + slide.title.replace('Ride','<i>Ride</i>') + '</h1><p>' + slide.text + '</p>' +
      '<div class="zr-onboard-dots">' + slides.map(function (_,n){return '<button aria-label="Slide '+(n+1)+'" class="'+(n===introIndex?'active':'')+'" onclick="setZuguIntroSlide('+n+')"></button>';}).join('') + '</div>' +
      '<button class="btn primary zr-get-started" onclick="finishZuguOnboarding(false)">Get Started →</button>' +
      '<button class="zr-create-account" onclick="finishZuguOnboarding(true)">Create an Account</button></div></section>';
    var hero = app.querySelector('.zr-onboard-hero'), startX = 0;
    if (hero) {
      hero.addEventListener('touchstart', function(e){startX=e.changedTouches[0].screenX;},{passive:true});
      hero.addEventListener('touchend', function(e){var dx=e.changedTouches[0].screenX-startX;if(Math.abs(dx)>45)window.setZuguIntroSlide(introIndex+(dx<0?1:-1));},{passive:true});
    }
  }
  window.setZuguIntroSlide = function(index){introIndex=(Number(index)+slides.length)%slides.length;renderOnboarding();};
  window.finishZuguOnboarding = function(createAccount){
    localStorage.setItem('zrOnboardingComplete','yes');
    wantsSignup=!!createAccount;
    if (!hasAcceptedTerms()) renderConsent(); else homeOrAuth();
  };
  function startLaunchFlow() {
    var splash=document.getElementById('zrLaunchScreen');
    var startedAt=Date.now();
    function finishLaunch() {
      if (splash) splash.remove();
      if (!onboardingComplete()) renderOnboarding();
      else if (user && hasAcceptedTerms()) homePage();
      else if (!hasAcceptedTerms()) renderConsent();
      else window.authPage();
    }
    function waitForAuthRestore() {
      var elapsed=Date.now()-startedAt;
      if (elapsed<1500 || (!window.__zrAuthReady && elapsed<8000)) { window.setTimeout(waitForAuthRestore,100); return; }
      finishLaunch();
    }
    waitForAuthRestore();
  }
  window.openGoogleMapsForPickup = function(){
    if (!pickup || !pickup.location) return;
    var rawLat=typeof pickup.location.lat==='function'?pickup.location.lat():pickup.location.lat;
    var rawLng=typeof pickup.location.lng==='function'?pickup.location.lng():pickup.location.lng;
    var lat=Number(rawLat),lng=Number(rawLng);
    if (!Number.isFinite(lat)||!Number.isFinite(lng)) return;
    var geo='geo:'+lat+','+lng+'?q='+lat+','+lng+'(ZuguRide%20pickup)';
    var web='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(lat+','+lng);
    var native=!!(window.ZRAuth&&window.ZRAuth.Capacitor&&window.ZRAuth.Capacitor.isNativePlatform());
    var launcher=window.ZRAuth&&window.ZRAuth.AppLauncher;
    if (native&&launcher) launcher.openUrl({url:geo}).then(function(result){if(result&&result.completed===false&&window.ZRAuth.Browser)window.ZRAuth.Browser.open({url:web});}).catch(function(){
      if(window.ZRAuth.Browser)window.ZRAuth.Browser.open({url:web});else window.open(web,'_blank','noopener');
    });
    else if(native&&window.ZRAuth.Browser)window.ZRAuth.Browser.open({url:web});
    else window.location.assign(web);
  };
  window.openDashboardMaps = function(){
    if (!navigator.geolocation) { alert('Location access is unavailable on this device.'); return; }
    navigator.geolocation.getCurrentPosition(function(pos){
      pickup={location:{lat:pos.coords.latitude,lng:pos.coords.longitude},label:'My current location'};
      window.openGoogleMapsForPickup();
    },function(){alert('Allow location access to mark your pickup in Google Maps.');},{enableHighAccuracy:true,timeout:15000,maximumAge:30000});
  };
  window.showZuguPolicy = function (kind) { showFullPolicy(kind); };
  window.showZuguPage = function (name) {
    if (name === 'Home') return homePage();
    if (name === 'More') return morePage();
    if (name === 'Support') return showSupport();
    if (name === 'Security') {
      app.innerHTML = pageHeader('App Security') + '<section class="card"><h1 class="title">Screen lock</h1><p class="sub">ZuguRide locks after it has been in the background for 2 minutes. Use fingerprint or your phone PIN, pattern or password.</p><button class="btn primary" onclick="lockZuguRide()">Lock ZuguRide now</button></section>' + linksBar('More');
      return;
    }
    if (name === 'Profile') {
      app.innerHTML = pageHeader('Profile') + '<section class="card"><h1 class="title">' + esc(user && (user.displayName || user.email) || 'Guest') + '</h1><button class="zr-policy-button" onclick="showZuguPage(' + "'Support'" + ')">Support</button><button class="zr-policy-button" onclick="signOut()">Sign out</button></section>' + linksBar('Profile');
      return;
    }
    app.innerHTML = pageHeader(name) + '<section class="card"><h1 class="title">' + name + '</h1><p class="sub">Your ' + name.toLowerCase() + ' activity will appear here when this feature is connected.</p><button class="btn primary" onclick="showZuguPage(' + "'Support'" + ')">Contact support →</button></section>' + linksBar(name);
  };
  window.openZuguService = function (service) {
    if (service === 'Ride') serviceScreen('Ride'); else serviceScreen(service);
  };
  window.filterZuguServices = function (query) {
    document.querySelectorAll('.zr-service-card').forEach(function (card) {
      card.hidden = !card.dataset.service.toLowerCase().includes(String(query || '').toLowerCase());
    });
  };
  window.selectRide = function (value) {
    selected = value;
    if (document.getElementById('zrServiceGrid')) homePage();
    else serviceScreen('Ride');
  };
  window.shareZuguRide = function () {
    if (navigator.share) navigator.share({ title: 'ZuguRide', text: 'Ride, deliver, transport and rent with ZuguRide.' }).catch(function () {});
    else alert('Share ZuguRide with a friend.');
  };
  window.lockZuguRide = function () {
    screenToRestore = user ? 'home' : 'auth';
    appLocked = true;
    screenLock();
    startAuthentication();
  };
  window.unlockZuguRide = function () {
    if (window.ZRAuth && window.ZRAuth.Capacitor && window.ZRAuth.Capacitor.isNativePlatform()) startAuthentication();
    else {
      appLocked = false;
      homeOrAuth();
    }
  };
  window.authPage = function () {
    if (!onboardingComplete()) return renderOnboarding();
    if (!hasAcceptedTerms()) return renderConsent();
    return originalAuthPage();
  };
  window.home = function () {
    if (!onboardingComplete()) return renderOnboarding();
    if (!hasAcceptedTerms()) return renderConsent();
    return homePage();
  };
  window.startBooking = function () {
    if (!onboardingComplete()) return renderOnboarding();
    if (!hasAcceptedTerms()) return renderConsent();
    if (appLocked) return screenLock();
    return originalStartBooking();
  };
  window.home = window.home;

  function installSecurity() {
    var native = !!(window.ZRAuth && window.ZRAuth.Capacitor && window.ZRAuth.Capacitor.isNativePlatform());
    if (native && window.ZRAuth.App) {
      var lastBackAt=0;
      function exitOnSecondBack() {
        var now=Date.now();
        if (now-lastBackAt<2200) { lastBackAt=0; window.ZRAuth.App.exitApp(); return; }
        lastBackAt=now;
        var toast=document.querySelector('.zr-back-toast');
        if (!toast) { toast=document.createElement('div'); toast.className='zr-back-toast'; document.body.appendChild(toast); }
        toast.textContent='Press back again to exit';
        window.setTimeout(function(){ if(toast&&toast.parentNode)toast.remove(); },1900);
      }
      window.ZRAuth.App.addListener('backButton', function () {
        if (document.querySelector('#zrLaunchScreen')) return;
        if (app.querySelector('.zr-consent-backdrop,.zr-lock-screen')) return;
        if (app.querySelector('.zr-onboarding')) {
          if (introIndex>0) { window.setZuguIntroSlide(introIndex-1); return; }
          exitOnSecondBack(); return;
        }
        if (!app.querySelector('.zr-dashboard')) {
          lastBackAt=0;
          if (user) homePage(); else originalAuthPage();
          return;
        }
        exitOnSecondBack();
      });
      window.ZRAuth.App.addListener('appStateChange', function (state) {
        if (state.isActive) resumeApp(); else coverApp();
      });
      if (window.ZRAuth.SplashScreen) window.ZRAuth.SplashScreen.hide().catch(function () {});
    } else {
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) coverApp(); else resumeApp();
      });
    }
    window.addEventListener('pagehide', coverApp);
    window.addEventListener('pageshow', resumeApp);
  }

  startLaunchFlow();
  installSecurity();
}());