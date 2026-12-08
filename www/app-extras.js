(function () {
  'use strict';

  var app = document.getElementById('app');
  var docs = window.ZUGU_POLICIES || {};
  var supportPhone = '+256764861546';
  var supportPhoneLabel = '+256 764 861546';
  var supportEmail = 'support@zuguride.com';
  var customerTermsVersion = '1.0|08/12/2026';
  var lockAfterMs = 120000;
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
    var links = [['Home', '⌂'], ['Bookings', '▤'], ['Wallet', '▣'], ['More', '☰'], ['Profile', '♙']];
    return '<nav class="zr-bottom-nav">' + links.map(function (item) {
      return '<button class="' + (active === item[0] ? 'active' : '') + '" onclick="showZuguPage(' + "'" + item[0] + "'" + ')"><span>' + item[1] + '</span>' + item[0] + '</button>';
    }).join('') + '</nav>';
  }
  function pageHeader(title, back) {
    return '<div class="zr-page-header"><button class="back" onclick="' + (back || "showZuguPage('Home')") + '">‹</button><strong>' + title + '</strong><button class="zr-menu-button" aria-label="Open menu" onclick="showZuguPage(' + "'More'" + ')">☰</button></div>';
  }
  function renderConsent() {
    app.innerHTML = '<div class="zr-consent-backdrop"><section class="zr-consent-card" role="dialog" aria-modal="true" aria-labelledby="zrConsentTitle">' +
      '<div class="eyebrow">Welcome to ZuguRide</div><h1 class="title" id="zrConsentTitle">Before you get moving</h1>' +
      '<p class="sub">Please read the Customer Terms &amp; Conditions and Pricing &amp; Service Rules. You must agree before signing in or booking.</p>' +
      '<details><summary>Customer Terms &amp; Conditions</summary><pre class="zr-legal-copy">' + esc(docs.customer || 'Terms document unavailable.') + '</pre></details>' +
      '<details><summary>Pricing &amp; Service Rules</summary><pre class="zr-legal-copy">' + esc(docs.pricing || 'Pricing document unavailable.') + '</pre></details>' +
      '<label class="zr-consent-check"><input id="zrAcceptTerms" type="checkbox" onchange="setZuguTermsChecked(this.checked)"><span>I have read and agree to the Customer Terms &amp; Conditions and Pricing &amp; Service Rules.</span></label>' +
      '<button class="btn primary" id="zrAcceptButton" disabled onclick="acceptZuguTerms()">Agree and continue</button>' +
      '<p class="small">The supplied terms still have placeholders for the registered company name and address.</p></section></div>';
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
        '<div class="ride-grid"><button class="ride ' + (selected === 'boda' ? 'active' : '') + '" onclick="selectRide(' + "'boda'" + ')"><span class="emoji">🏍️</span><strong>Boda</strong><small>Base UGX 500 · UGX 500/km · UGX 70/min · min UGX 2,000</small></button>' +
        '<button class="ride ' + (selected === 'car' ? 'active' : '') + '" onclick="selectRide(' + "'car'" + ')"><span class="emoji">🚘</span><strong>Car</strong><small>Base UGX 1,500 · UGX 1,000/km · UGX 100/min · min UGX 6,000</small></button></div>' +
        '<section class="card"><p>Fare estimate uses road distance and estimated travel time. Waiting, route changes, or disclosed add-ons can change the final quote.</p><button class="btn primary" onclick="startBooking()">Set pickup and destination →</button></section>' + linksBar('Home');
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
    app.innerHTML = '<div class="zr-home-heading"><div>' + brand() + '<div class="eyebrow">Hello, ' + name + ' 👋</div><h1 class="title">Where are you going?</h1></div><button class="zr-menu-button" aria-label="Open menu" onclick="showZuguPage(' + "'More'" + ')">☰</button></div>' +
      '<input class="zr-service-search" id="zrServiceSearch" placeholder="What do you need today?" oninput="filterZuguServices(this.value)">' +
      '<div class="zr-service-grid" id="zrServiceGrid">' +
      '<button class="zr-service-card ride-card" data-service="Ride" onclick="openZuguService(' + "'Ride'" + ')"><span>🚘</span><b>Ride</b><small>Cars · Boda · Shared</small></button>' +
      '<button class="zr-service-card deliver-card" data-service="Deliver" onclick="openZuguService(' + "'Deliver'" + ')"><span>📦</span><b>Deliver</b><small>Packages · Food · Shop &amp; Send</small></button>' +
      '<button class="zr-service-card transport-card" data-service="Transport" onclick="openZuguService(' + "'Transport'" + ')"><span>🚚</span><b>Transport</b><small>Trucks · Movers · Cargo</small></button>' +
      '<button class="zr-service-card rent-card" data-service="Rent" onclick="openZuguService(' + "'Rent'" + ')"><span>🔑</span><b>Rent</b><small>Cars · Vans · Trucks</small></button></div>' +
      '<section class="card"><div class="row"><b>One App. Every Move.</b><span class="eyebrow">Kampala</span></div><p class="small">People · Parcels · Cargo · Vehicles</p></section>' +
      '<section class="card"><div class="row"><b>Quick ride</b><button class="link" onclick="openZuguService(' + "'Ride'" + ')">Choose ride type</button></div>' +
      '<div class="zr-inline-choices"><button class="ride-mini ' + (selected === 'boda' ? 'active' : '') + '" onclick="selectRide(' + "'boda'" + ')">🏍️ Boda</button><button class="ride-mini ' + (selected === 'car' ? 'active' : '') + '" onclick="selectRide(' + "'car'" + ')">🚘 Car</button></div>' +
      '<button class="btn primary" onclick="startBooking()">Book a ride →</button></section>' + linksBar('Home');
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
    if (user) homePage(); else if (auth) originalAuthPage(); else originalAuthPage();
  }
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
    if (!hasAcceptedTerms()) return renderConsent();
    return originalAuthPage();
  };
  window.home = function () {
    if (!hasAcceptedTerms()) return renderConsent();
    return homePage();
  };
  window.startBooking = function () {
    if (!hasAcceptedTerms()) return renderConsent();
    if (appLocked) return screenLock();
    return originalStartBooking();
  };
  window.home = window.home;

  function installSecurity() {
    var native = !!(window.ZRAuth && window.ZRAuth.Capacitor && window.ZRAuth.Capacitor.isNativePlatform());
    if (native && window.ZRAuth.App) {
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

  window.authPage();
  if (user) homePage();
  installSecurity();
}());