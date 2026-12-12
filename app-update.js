(() => {
  const capacitor = window.Capacitor;
  if (!capacitor?.isNativePlatform() || capacitor.getPlatform() !== 'android') return;

  const { App, Browser } = capacitor.Plugins;
  const releases = 'https://api.github.com/repos/newnesscaesar-coder/Zugu/releases/latest';
  const downloads = 'https://github.com/newnesscaesar-coder/Zugu/releases/download';
  let checking = false;
  let lastCheckAt = 0;
  let offeredVersion = 0;
  window.openZuguUpdate = url => Browser.open({ url });

  async function checkForUpdate() {
    if (checking || Date.now() - lastCheckAt < 60_000) return;
    checking = true;
    lastCheckAt = Date.now();

    try {
      const installedVersion = Number((await App.getInfo()).build);
      if (!Number.isSafeInteger(installedVersion) || installedVersion < 1) return;
      window.resolveZuguUpdateNotifications?.(installedVersion);

      const response = await fetch(releases, {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return;

      const release = await response.json();
      const version = Number(/^android-(\d+)$/.exec(release.tag_name)?.[1]);
      if (!Number.isSafeInteger(version) || version <= Math.max(installedVersion, offeredVersion)) return;

      const download = `${downloads}/android-${version}/ZuguRide.apk`;
      if (!release.assets?.some(asset => asset.browser_download_url === download)) return;

      offeredVersion = version;
      window.recordZuguNotification?.({
        key: `app-update-${release.tag_name}`,
        type: 'update',
        version,
        title: 'ZuguRide update available',
        body: `Version ${version} is ready. Open the update to download it.`,
        actionUrl: download,
      });
      if (window.confirm('A ZuguRide update is available. Download it now?')) {
        window.dismissZuguNotification?.(`app-update-${release.tag_name}`);
        await Browser.open({ url: download });
      }
    } catch (error) {
      console.debug('ZuguRide update check unavailable', error);
    } finally {
      checking = false;
    }
  }

  App.addListener('resume', checkForUpdate);
  void checkForUpdate();
})();
