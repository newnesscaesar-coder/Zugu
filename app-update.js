(() => {
  const auth = window.ZRAuth || {};
  const capacitor = auth.Capacitor || window.Capacitor;
  const App = auth.App || capacitor?.Plugins?.App;
  const Browser = auth.Browser || capacitor?.Plugins?.Browser;
  const releases = 'https://api.github.com/repos/newnesscaesar-coder/Zugu/releases?per_page=100';
  let checking = false;
  let lastCheckAt = 0;
  let offeredVersion = 0;

  async function latestInfo() {
    if (!capacitor?.isNativePlatform?.() || capacitor.getPlatform?.() !== 'android') {
      return { native: false };
    }
    if (!App?.getInfo) throw new Error('App version service is unavailable.');
    const info = await App.getInfo();
    const installed = Number(info.build);
    if (!Number.isSafeInteger(installed) || installed < 1) {
      throw new Error('Could not read the installed app version.');
    }

    const response = await fetch(releases, {
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('Could not check the latest version.');
    const releasesList = await response.json();
    const release = (Array.isArray(releasesList) ? releasesList : [])
      .map(item => {
        const match = /^android-(\d+)$/.exec(item.tag_name || '');
        return { item, version: Number(match?.[1]) };
      })
      .filter(entry =>
        !entry.item.draft &&
        Number.isSafeInteger(entry.version) &&
        entry.item.assets?.some(asset => asset.name === 'ZuguRide.apk' && asset.browser_download_url)
      )
      .sort((a, b) => b.version - a.version)[0]?.item;
    const match = /^android-(\d+)$/.exec(release?.tag_name || '');
    const version = Number(match?.[1]);
    const asset = release?.assets?.find(item => item.name === 'ZuguRide.apk');
    if (!Number.isSafeInteger(version) || !asset?.browser_download_url) {
      throw new Error('No Android release with an installable update was found.');
    }
    return { native: true, installed, version, release, url: asset.browser_download_url };
  }

  async function openDownload(url) {
    if (!Browser?.open) throw new Error('The app browser is unavailable.');
    await Browser.open({ url });
  }

  window.refreshZuguAppUpdateStatus = async function () {
    const status = document.getElementById('zrUpdateStatus');
    if (!status) return;
    try {
      const info = await latestInfo();
      if (!info.native) {
        status.textContent = 'App updates are available in the Android app.';
        return;
      }
      status.textContent = info.version > info.installed
        ? 'Update available · version ' + info.version + ' (installed: ' + info.installed + ')'
        : 'You have the latest version · ' + info.installed;
    } catch (error) {
      status.textContent = error?.message || 'Could not check for updates. Try again.';
    }
  };

  window.checkZuguAppUpdate = async function () {
    const status = document.getElementById('zrUpdateStatus');
    if (status) status.textContent = 'Checking for the latest version…';
    try {
      const info = await latestInfo();
      if (!info.native) {
        if (status) status.textContent = 'App updates are available in the Android app.';
        return;
      }
      if (info.version <= info.installed) {
        if (status) status.textContent = 'You have the latest version · ' + info.installed;
        return;
      }
      if (status) status.textContent = 'Opening download for version ' + info.version + '…';
      await openDownload(info.url);
    } catch (error) {
      if (status) status.textContent = error?.message || 'Could not open the update. Try again.';
    }
  };

  async function checkForUpdate() {
    if (checking || Date.now() - lastCheckAt < 60_000) return;
    checking = true;
    lastCheckAt = Date.now();
    try {
      const info = await latestInfo();
      if (!info.native || info.version <= Math.max(info.installed, offeredVersion)) return;
      offeredVersion = info.version;
      if (window.confirm('A ZuguRide update is available. Download it now?')) {
        await openDownload(info.url);
      }
    } catch (error) {
      console.debug('ZuguRide update check unavailable', error);
    } finally {
      checking = false;
    }
  }

  if (capacitor?.isNativePlatform?.() && capacitor.getPlatform?.() === 'android') {
    App?.addListener?.('resume', checkForUpdate);
    void checkForUpdate();
  }
})();