(function () {
  'use strict';
  const paths = {
    back:'<path d="m14 5-7 7 7 7M7 12h14"/>',
    support:'<path d="M4 14v-3a8 8 0 0 1 16 0v3M4 12h2v6H4a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2Zm16 0h-2v6h2a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2Zm0 6c0 2-2 3-6 3"/>',
    locate:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2"/>',
    boda:'<circle cx="5" cy="17" r="4"/><circle cx="19" cy="17" r="4"/><path d="m5 17 5-8h5l4 8M8 8h4m3-3h3l2 5"/>',
    wallet:'<rect x="3" y="6" width="18" height="15" rx="3"/><path d="M3 9V6l13-4 2 4m3 7h-6a2 2 0 0 0 0 4h6"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',
    car:'<path d="m3 12 2-6h14l2 6v6h-3v-2H6v2H3Zm0 0h18M6 14h2m8 0h2"/>',
    family:'<circle cx="12" cy="7" r="3"/><circle cx="5" cy="9" r="2"/><circle cx="19" cy="9" r="2"/><path d="M6 20v-3a6 6 0 0 1 12 0v3ZM2 17v-2a4 4 0 0 1 4-3m16 5v-2a4 4 0 0 0-4-3"/>',
    crown:'<path d="m3 7 5 4 4-7 4 7 5-4-3 12H6Zm3 15h12"/>',
    hand:'<path d="M9 13V5a2 2 0 0 1 4 0v6l2-1 5 3v5l-3 4h-7l-6-8a2 2 0 0 1 3-2l2 2"/>',
    arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
    check:'<path d="m5 12 4 4L19 6"/>'
  };
  function icon(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + paths[name] + '</svg>';
  }
  function localDateTime(date) {
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0,16);
  }
  function modal(title, content) {
    const old = document.getElementById('zrRideDialog');
    if (old) old.remove();
    const dialog = document.createElement('dialog');
    dialog.id = 'zrRideDialog';
    dialog.className = 'zr-ride-dialog';
    dialog.innerHTML = '<h2></h2>' + content;
    dialog.querySelector('h2').textContent = title;
    document.body.appendChild(dialog);
    dialog.addEventListener('close', () => dialog.remove(), {once:true});
    dialog.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => dialog.close()));
    dialog.showModal();
    return dialog;
  }
  window.shareZuguRideNative = async function () {
    const url = 'https://github.com/newnesscaesar-coder/Zugu/releases/latest';
    const data = {title:'ZuguRide', text:'Ride, deliver, transport and rent with ZuguRide.', url};
    const cap = window.Capacitor || window.ZRAuth?.Capacitor;
    const nativeShare = cap?.Plugins?.Share || window.ZRAuth?.Share;
    if (cap?.isNativePlatform?.() && nativeShare?.share && (!cap.isPluginAvailable || cap.isPluginAvailable('Share'))) {
      try { await nativeShare.share(data); return; } catch (e) { if (/cancel/i.test(String(e?.message))) return; }
    }
    if (navigator.share) {
      try { await navigator.share(data); return; } catch (e) { if (e?.name === 'AbortError') return; }
    }
    const d = modal('Share ZuguRide', '<p>Copy the link to share it with another app.</p><input readonly aria-label="ZuguRide link"><p class="zr-share-status" role="status"></p><div class="zr-dialog-actions"><button type="button" data-close>Close</button><button type="button" class="zr-dialog-primary" data-copy>Copy link</button></div>');
    const field = d.querySelector('input');
    field.value = url;
    d.querySelector('[data-copy]').onclick = async () => {
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(url);
        d.querySelector('[role=status]').textContent = 'Link copied.';
      } catch (_) {
        field.focus(); field.select();
        d.querySelector('[role=status]').textContent = 'Select and copy the link above.';
      }
    };
  };
  window.renderZuguRidePicker = function (initialMode, callbacks) {
    const app = document.getElementById('app');
    let mode = initialMode === 'car' ? 'car' : 'boda';
    let category = 'standard', shared = false, scheduledAt = '';
    const classes = [
      ['standard','Standard','Up to 4 seats','car'],
      ['xl','XL / Family','Up to 6 seats','family'],
      ['premium','Premium','Executive comfort','crown']
    ];
    function render() {
      const car = mode === 'car';
      const carArt = {
        standard: ['assets/ride-car-clean.webp', 'Standard ZuguRide SUV'],
        xl: ['assets/ride-car-xl.webp', 'XL family ZuguRide SUV'],
        premium: ['assets/ride-car-premium.webp', 'Premium ZuguRide executive sedan']
      };
      const artwork = car ? carArt[category] : ['assets/ride-boda-clean.webp', 'ZuguRide boda'];
      app.classList.remove('zr-home-mode', 'zr-booking-mode', 'zr-more-page');
      app.classList.add('zr-ride-picker-mode');
      app.innerHTML = '<section class="zr-ride-picker" aria-label="Ride options">' +
        '<header class="zr-ride-header"><button type="button" class="zr-round" data-back aria-label="Back">' + icon('back') + '</button>' +
        '<div class="zr-wordmark">Zugu<span>Ride</span></div><button type="button" class="zr-round" data-support aria-label="Help and support">' + icon('support') + '</button></header>' +
        '<p class="zr-ride-subtitle">Get a safe, fast and affordable ride around Kampala.</p>' +
        '<div class="zr-ride-locations">' +
        '<button type="button" data-map><span class="zr-pin zr-pickup-pin" aria-hidden="true">●</span><span><small>Pickup location</small><strong>Current location</strong></span><i>' + icon('locate') + '</i></button>' +
        '<div class="zr-drop-row"><button type="button" class="zr-drop-map" data-map><span class="zr-pin zr-dropoff-pin" aria-hidden="true">●</span><span><small>Drop-off location</small><strong class="zr-destination">Where are you going?</strong></span></button>' +
        '<button type="button" class="zr-later-button" data-schedule aria-label="Schedule for Later" aria-pressed="' + !!scheduledAt + '">' + icon('calendar') + '<span>Later</span></button></div></div>' +
        '<div class="zr-ride-vehicle-stage ' + (car ? 'is-car' : 'is-boda') + (car && category !== 'standard' ? ' has-category-art' : '') + '" tabindex="0" role="group" aria-label="' + (car ? 'Car' : 'Boda') + ' artwork. Swipe or use arrow keys to switch vehicle.">' +
        '<div class="zr-art-crop"><img draggable="false" src="' + artwork[0] + '" alt="' + artwork[1] + '"></div></div>' +
        '<button type="button" class="zr-switch-ride ' + (car ? 'to-boda' : 'to-car') + '" data-switch>' +
          '<svg class="zr-swipe-hand" viewBox="0 0 44 40" aria-hidden="true" focusable="false">' +
          '<g class="zr-swipe-direction"' + (car ? ' transform="translate(44 0) scale(-1 1)"' : '') + '><path d="M6 10 Q22 -1 37 9 M30 3l7 6-8 3"/></g>' +
          '<path d="M18 25 13 13a2.4 2.4 0 0 1 4.5-1.7l5 11-1-4a2.2 2.2 0 0 1 4.2-1l1 3a2.2 2.2 0 0 1 4.1-.5l1 3a2.2 2.2 0 0 1 4.1 0l1.5 5c1 4-1 7-2 9l-10 2c-3-2-5-4-7-6l-6-7a2.4 2.4 0 0 1 3.5-3l3 3"/></svg>' +
          '<span>Slide to book a ' + (car ? 'Boda' : 'car') + '</span><b aria-hidden="true">' + (car ? '‹‹' : '››') + '</b></button>' +
        (car ? '<div class="zr-ride-classes"><h2>Car options</h2><div class="zr-ride-class-grid">' +
          classes.map(([id,label,desc,ic]) => '<button type="button" data-class="' + id + '" aria-pressed="' + (category === id) + '"><span class="zr-class-check">' + (category === id ? icon('check') : '') + '</span>' + icon(ic) + '<strong>' + label + '</strong><small>' + desc + '</small></button>').join('') +
          '</div></div>' :
          '<div class="zr-ride-extras"><button type="button" data-shared aria-pressed="' + shared + '">' + icon('boda') + '<span><strong>Share Boda</strong><small>Ride with another passenger &amp; save</small></span><i class="zr-option-check">' + (shared ? icon('check') : '') + '</i></button></div>') +
        '<div class="zr-ride-fare"><span>' + icon('wallet') + '<span><small>Fare from</small><strong>UGX ' + (car ? ({standard:'6,000',xl:'8,000',premium:'12,000'}[category]) : '2,000') + '</strong></span></span>' +
        '<span>' + icon('clock') + '<span><small>Estimated time</small><strong>After route</strong></span></span></div>' +
        '<button type="button" class="zr-ride-find" data-book>Find a ' + (car ? 'Car' : 'Boda') + ' ' + icon('arrow') + '</button>' +
        '<figure class="zr-ride-scenery"><img src="assets/' + (car ? 'home-scenic-footer.webp' : 'home-rider-sunset.webp') + '" alt="Kampala at sunset"></figure></section>' +
        window.zuguMainNavigation('Book');
      const on = (selector, fn) => app.querySelectorAll(selector).forEach(el => el.addEventListener('click', fn));
      const book = () => callbacks.book(mode, category, {shared:!car && shared, scheduledAt:scheduledAt});
      const switchMode = () => { mode = car ? 'boda' : 'car'; render(); };
      on('[data-back]', () => { app.classList.remove('zr-ride-picker-mode'); callbacks.back(); });
      on('[data-support]', () => { app.classList.remove('zr-ride-picker-mode'); window.showZuguPage('Support'); });
      on('[data-map], [data-book]', book);
      const switchHint = app.querySelector('[data-switch]');
      let hintStart = null, hintMoved = false;
      switchHint.addEventListener('pointerdown', e => {
        hintStart = {x:e.clientX, y:e.clientY};
        hintMoved = false;
        switchHint.setPointerCapture(e.pointerId);
      });
      switchHint.addEventListener('pointerup', e => {
        if (!hintStart) return;
        const dx = e.clientX - hintStart.x, dy = e.clientY - hintStart.y;
        hintStart = null;
        if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy)) {
          hintMoved = true;
          switchMode();
        }
      });
      switchHint.addEventListener('pointercancel', () => { hintStart = null; });
      switchHint.addEventListener('click', () => { if (!hintMoved) switchMode(); hintMoved = false; });
      on('[data-class]', e => {
        category = e.currentTarget.dataset.class;
        render();
        app.querySelector('[data-class="' + category + '"]').focus({preventScroll:true});
      });
      on('[data-shared]', () => { shared = !shared; render(); });
      on('[data-schedule]', () => {
        const d = modal('Schedule for later', '<p>Choose your preferred pickup date and time.</p><form><input type="datetime-local" required aria-label="Pickup date and time"><div class="zr-dialog-actions"><button type="button" data-clear>Clear</button><button type="submit" class="zr-dialog-primary">Save</button></div></form>');
        const input = d.querySelector('input');
        input.min = localDateTime(new Date(Date.now() + 60000));
        input.value = scheduledAt || input.min;
        d.querySelector('[data-clear]').onclick = () => { scheduledAt = ''; d.close(); render(); };
        d.querySelector('form').onsubmit = e => { e.preventDefault(); if (input.reportValidity()) { scheduledAt = input.value; d.close(); render(); } };
      });
      const art = app.querySelector('.zr-ride-vehicle-stage');
      let startX = null, startY = null;
      art.addEventListener('pointerdown', e => { startX = e.clientX; startY = e.clientY; art.setPointerCapture(e.pointerId); });
      art.addEventListener('pointerup', e => {
        if (startX === null) return;
        const dx = e.clientX - startX, dy = e.clientY - startY;
        startX = null;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) switchMode();
      });
      art.addEventListener('pointercancel', () => { startX = null; });
      art.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); switchMode(); app.querySelector('.zr-ride-vehicle-stage').focus(); } });
    }
    render();
  };
})();
