(() => {
  const capacitor = window.Capacitor || window.ZRAuth?.Capacitor;
  if (!capacitor?.isNativePlatform() || capacitor.getPlatform() !== 'android') return;

  const { App, Browser } = capacitor.Plugins;
  const releases = 'https://api.github.com/repos/newnesscaesar-coder/Zugu/releases/latest';
  const downloads = 'https://github.com/newnesscaesar-coder/Zugu/releases/download';
  let checking = false;
  let lastCheckAt = 0;
  let installedVersion = 0;
  let latestUpdate = null;

  function promptWasShown(tag) {
    try { return localStorage.getItem('zrUpdatePromptShown') === tag; } catch (_) { return false; }
  }

  function rememberPrompt(tag) {
    try { localStorage.setItem('zrUpdatePromptShown',tag); } catch (_) {}
  }

  function setUpdatePage(message, versionText, available) {
    const status = document.getElementById('zrUpdateStatus');
    const versions = document.getElementById('zrUpdateVersion');
    const checkButton = document.getElementById('zrUpdateCheckButton');
    const downloadButton = document.getElementById('zrUpdateDownloadButton');
    if (status) status.textContent = message;
    if (versions) versions.textContent = versionText || '';
    if (checkButton) checkButton.disabled = checking;
    if (downloadButton) downloadButton.classList.toggle('hidden',!available);
  }

  function closeUpdatePrompt() {
    document.getElementById('zrUpdatePrompt')?.remove();
  }

  function showUpdatePrompt(update) {
    closeUpdatePrompt();
    document.body.insertAdjacentHTML('beforeend',
      '<div class="zr-update-backdrop" id="zrUpdatePrompt" role="presentation">' +
      '<section class="zr-update-dialog" role="dialog" aria-modal="true" aria-labelledby="zrUpdatePromptTitle">' +
      '<button type="button" class="zr-update-close" aria-label="Remind me later" onclick="closeZuguUpdatePrompt()">×</button>' +
      '<img class="zr-update-rider" src="assets/update-rider.webp" alt="Smiling ZuguRide rider showing an app update">' +
      '<div class="zr-update-kicker">A fresh ride is ready</div>' +
      '<h2 id="zrUpdatePromptTitle">Hey, let’s update!</h2>' +
      '<p>Your ZuguRide update is ready. It brings the latest improvements to your app. Want to update now?</p>' +
      '<button type="button" class="zr-update-primary" onclick="downloadZuguUpdate()">Update now <span aria-hidden="true">→</span></button>' +
      '<button type="button" class="zr-update-later" onclick="closeZuguUpdatePrompt()">Remind me later</button>' +
      '</section></div>');
    document.getElementById('zrUpdatePrompt')?.addEventListener('click',event=>{
      if(event.target.id==='zrUpdatePrompt') closeUpdatePrompt();
    });
  }

  async function checkForUpdate(options = {}) {
    const manual = !!options.manual;
    if (checking || (!manual && Date.now() - lastCheckAt < 60_000)) return latestUpdate;
    checking = true;
    lastCheckAt = Date.now();
    try {
      const info = await App.getInfo();
      installedVersion = Number(info.build);
      if (!Number.isSafeInteger(installedVersion) || installedVersion < 1) throw new Error('Installed app version is unavailable.');
      window.resolveZuguUpdateNotifications?.(installedVersion);
      setUpdatePage('Checking for the latest version…','Installed build '+installedVersion,false);

      const response = await fetch(releases,{cache:'no-store',signal:AbortSignal.timeout(8000)});
      if (!response.ok) throw new Error('Update service is unavailable.');
      const release = await response.json();
      const version = Number(/^android-(\d+)$/.exec(release.tag_name)?.[1]);
      if (!Number.isSafeInteger(version) || version <= installedVersion) {
        latestUpdate = null;
        setUpdatePage('You’re using the latest version of ZuguRide.','Installed build '+installedVersion,false);
        return null;
      }
      const download = `${downloads}/android-${version}/ZuguRide.apk`;
      if (!release.assets?.some(asset=>asset.browser_download_url===download)) throw new Error('The latest update file is not ready yet.');
      latestUpdate = {version,download,tag:release.tag_name};
      const message = 'Version '+version+' is ready to install.';
      setUpdatePage(message,'Installed build '+installedVersion+' · Latest build '+version,true);
      window.recordZuguNotification?.({
        key:'app-update-'+release.tag_name,type:'update',version,
        title:'ZuguRide update available',body:'Version '+version+' is ready. Open the App updates tab whenever you want to install it.',actionUrl:download
      });
      if (!manual && !promptWasShown(release.tag_name)) {
        rememberPrompt(release.tag_name);
        showUpdatePrompt(latestUpdate);
      }
      return latestUpdate;
    } catch (error) {
      setUpdatePage('Could not check right now. Check your connection and try again.',installedVersion?'Installed build '+installedVersion:'',false);
      console.debug('ZuguRide update check unavailable',error);
      return null;
    } finally {
      checking = false;
      const checkButton = document.getElementById('zrUpdateCheckButton');
      if (checkButton) checkButton.disabled = false;
    }
  }

  window.closeZuguUpdatePrompt = closeUpdatePrompt;
  window.openZuguUpdate = url => Browser.open({url});
  window.downloadZuguUpdate = async () => {
    if (!latestUpdate?.download) return;
    closeUpdatePrompt();
    window.dismissZuguNotification?.('app-update-'+latestUpdate.tag);
    try {
      await Browser.open({url:latestUpdate.download});
    } catch (_) {
      window.open(latestUpdate.download,'_blank','noopener');
    }
  };
  window.checkZuguForUpdate = options => checkForUpdate(options || {manual:true});

  window.ZRAuth?.LocalNotifications?.addListener('localNotificationActionPerformed',event=>{
    const key=event?.notification?.extra?.key;
    if(key) window.openZuguNotificationByKey?.(key);
  });

  App.addListener('resume',()=>checkForUpdate());
  void checkForUpdate();
})();
