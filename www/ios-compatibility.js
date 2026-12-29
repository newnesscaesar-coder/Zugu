/* iOS-specific adapters. The Android and browser flows keep their existing behavior. */
(function () {
  'use strict';
  const cap = window.Capacitor || window.ZRAuth?.Capacitor;
  const isIOS = () => cap?.isNativePlatform?.() === true && cap?.getPlatform?.() === 'ios';
  window.isZuguIOS = isIOS;
  if (!isIOS()) return;
  document.documentElement.classList.add('zr-ios');

  const plugins = window.ZRAuth || {};
  const nativeAuthReady = () => window.ZR_IOS_BUILD?.nativeAuthReady === true &&
    Array.isArray(cap.PluginHeaders) &&
    cap.PluginHeaders.some(p => p.name === 'FirebaseAuthentication');
  window.zuguIOSNativeAuthReady = nativeAuthReady;

  window.zuguAppleSignInMarkup = () =>
    '<button type="button" class="btn zr-apple-signin" id="zrAppleSignIn" onclick="zuguAppleSignIn()"><span aria-hidden="true" class="zr-apple-mark"></span>Sign in with Apple</button>';

  window.zuguAppleSignIn = async () => {
    const message = document.getElementById('authMessage');
    const button = document.getElementById('zrAppleSignIn');
    if (button?.disabled || window.isZuguRideLocked?.()) return;
    if (!nativeAuthReady() || !plugins.FirebaseAuthentication || typeof auth === 'undefined' || !auth) {
      if (message) message.textContent = 'Apple sign-in is not configured in this build. Please use email.';
      return;
    }
    if (button) button.disabled = true;
    if (message) message.textContent = '';
    try {
      const result = await plugins.FirebaseAuthentication.signInWithApple({
        skipNativeAuth: true, scopes: ['name', 'email']
      });
      const {idToken, nonce} = result.credential || {};
      if (!idToken || !nonce) throw new Error('Apple sign-in did not return a valid credential.');
      // The same Firebase JS session drives Firestore bookings and account setup.
      const provider = new firebase.auth.OAuthProvider('apple.com');
      const credential = provider.credential({idToken, rawNonce: nonce});
      const signedIn = await auth.signInWithCredential(credential);
      const name = result.user?.displayName;
      if (name && signedIn.user && !signedIn.user.displayName) {
        try { await signedIn.user.updateProfile({displayName: name}); } catch (_) {}
      }
    } catch (error) {
      if (message) message.textContent = typeof friendly === 'function' ? friendly(error) : 'Apple sign-in could not finish. Please try again.';
    } finally {
      if (button) button.disabled = false;
    }
  };

  // Preserve the existing callback API used by the ride and machinery maps.
  window.zuguGeolocation = () => ({
    getCurrentPosition(success, failure, options = {}) {
      (async () => {
        const geo = plugins.Geolocation;
        if (!geo) throw new Error('iOS location service unavailable');
        let permission = await geo.checkPermissions();
        if (permission.location === 'prompt' || permission.location === 'prompt-with-rationale') {
          permission = await geo.requestPermissions({permissions: ['location']});
        }
        if (permission.location !== 'granted') throw Object.assign(new Error('Location permission denied'), {code: 1});
        return geo.getCurrentPosition(options);
      })().then(success, error => {
        const denied = error?.code === 1 || error?.code === 'OS-PLUG-GLOC-0003';
        failure?.({code: denied ? 1 : 2, message: error?.message || 'Could not get your location'});
      });
    }
  });

  // A real App Store listing is required; never attempt to download an Android APK.
  const storeID = String(window.ZR_IOS_BUILD?.appStoreId || '');
  const hasStoreID = /^\d{5,20}$/.test(storeID);
  const storeUrl = 'https://apps.apple.com/app/id' + storeID;
  let checking = false, canOpenStore = false;
  const page = (status, version, available) => {
    const statusNode = document.getElementById('zrUpdateStatus');
    const versions = document.getElementById('zrUpdateVersion');
    const checkButton = document.getElementById('zrUpdateCheckButton');
    const openButton = document.getElementById('zrUpdateDownloadButton');
    if (statusNode) statusNode.textContent = status;
    if (versions) versions.textContent = version;
    if (checkButton) checkButton.disabled = checking;
    if (openButton) {
      openButton.textContent = 'Open App Store →';
      openButton.classList.toggle('hidden', !available);
    }
  };
  const compareVersions = (latest, installed) => {
    if (!/^\d+(\.\d+)*$/.test(latest) || !/^\d+(\.\d+)*$/.test(installed)) return null;
    const a = latest.split('.').map(Number), b = installed.split('.').map(Number);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const diff = (a[i] || 0) - (b[i] || 0);
      if (diff) return Math.sign(diff);
    }
    return 0;
  };
  window.checkZuguForUpdate = async () => {
    if (checking) return;
    checking = true; canOpenStore = false;
    let installed = '';
    try {
      const info = await plugins.App.getInfo();
      installed = 'Installed version ' + info.version + ' (' + info.build + ')';
      if (!hasStoreID) {
        page('This is an iOS development build. App Store updates will be available after ZuguRide is published.', installed, false);
        return;
      }
      page('Checking the App Store…', installed, false);
      const response = await plugins.CapacitorHttp.get({
        url: 'https://itunes.apple.com/lookup',
        params: {id: storeID, country: 'ug'},
        connectTimeout: 8000, readTimeout: 8000
      });
      const data = typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
      const listing = data?.results?.find(x => String(x.trackId) === storeID && x.bundleId === info.id);
      if (response.status !== 200 || !listing) throw new Error('App Store listing unavailable');
      const comparison = compareVersions(String(listing.version), String(info.version));
      if (comparison === null) throw new Error('Invalid App Store version');
      canOpenStore = true;
      page(comparison > 0 ? 'A new version of ZuguRide is available.' : 'Your installed version is up to date or newer than the App Store release.',
        installed + ' · App Store ' + listing.version, true);
    } catch (_) {
      page('Could not check the App Store right now. Please try again.', installed, false);
    } finally {
      checking = false;
      const button = document.getElementById('zrUpdateCheckButton');
      if (button) button.disabled = false;
    }
  };
  window.downloadZuguUpdate = async () => {
    if (!canOpenStore || !hasStoreID) return;
    try {
      const result = await plugins.AppLauncher.openUrl({url:storeUrl});
      if (result?.completed === false) throw new Error('App Store unavailable');
    } catch (_) {
      try { await plugins.Browser.open({url:storeUrl}); }
      catch (_) { page('Could not open the App Store. Please try again.', '', true); }
    }
  };
  window.openZuguUpdate = () => window.downloadZuguUpdate();
  // Android registers this in its updater; iOS needs its own listener.
  const installNotifications = () => {
    plugins.LocalNotifications?.addListener('localNotificationActionPerformed', event => {
      const key = event?.notification?.extra?.key;
      if (key) window.openZuguNotificationByKey?.(key);
    });
  };
  document.addEventListener('DOMContentLoaded', installNotifications, {once:true});
})();
