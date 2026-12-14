(function () {
  'use strict';

  // The uploaded clip is a 16-frame turntable. Keep it still on first render;
  // drag or the arrow buttons select each captured view manually.
  var frameCount = 16;
  var states = new WeakMap();

  function showFrame(viewer, state) {
    state.frame = (state.frame % frameCount + frameCount) % frameCount;
    var col = state.frame % 4;
    var row = Math.floor(state.frame / 4);
    viewer.style.backgroundPosition = (col * 100 / 3) + '% ' + (row * 100 / 3) + '%';
    viewer.setAttribute('aria-label', 'ZuguRide bike, view ' + (state.frame + 1) + ' of ' + frameCount + '. Drag or use the arrows to rotate manually.');
  }

  function initViewer(viewer) {
    if (states.has(viewer)) return;
    var state = { frame: 5, pointerX: null, dragRemainder: 0 };
    states.set(viewer, state);
    viewer.style.backgroundImage = 'url("assets/boda-video-spin.webp")';
    showFrame(viewer, state);

    viewer.addEventListener('pointerdown', function (event) {
      state.pointerX = event.clientX;
      state.dragRemainder = 0;
      if (viewer.setPointerCapture) viewer.setPointerCapture(event.pointerId);
    });
    viewer.addEventListener('pointermove', function (event) {
      if (state.pointerX === null) return;
      state.dragRemainder += event.clientX - state.pointerX;
      state.pointerX = event.clientX;
      var steps = Math.trunc(state.dragRemainder / 9);
      if (!steps) return;
      state.dragRemainder -= steps * 9;
      state.frame -= steps;
      showFrame(viewer, state);
    });
    function endDrag() { state.pointerX = null; }
    viewer.addEventListener('pointerup', endDrag);
    viewer.addEventListener('pointercancel', endDrag);
    viewer.addEventListener('lostpointercapture', endDrag);
  }

  window.initZuguBodaTurntableViewers = function (container) {
    (container || document).querySelectorAll('.zr-boda-model').forEach(initViewer);
  };

  window.rotateZuguBodaView = function (step) {
    var viewer = document.querySelector('.zr-boda-model');
    if (!viewer) return;
    initViewer(viewer);
    var state = states.get(viewer);
    state.frame += step < 0 ? -1 : 1;
    showFrame(viewer, state);
  };
})();
