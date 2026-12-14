(function () {
  'use strict';
  var states = new WeakMap();
  var framesPerRow = 4;
  var frameCount = 16;

  function showFrame(viewer, state) {
    state.frame = ((state.frame % frameCount) + frameCount) % frameCount;
    var col = state.frame % framesPerRow;
    var row = Math.floor(state.frame / framesPerRow);
    viewer.style.backgroundPosition = (col * 100 / 3) + '% ' + (row * 100 / 3) + '%';
  }

  function initViewer(viewer) {
    if (states.has(viewer)) return;
    var type = viewer.getAttribute('data-boda-spin');
    var state = { frame: 0, pointerX: null, dragRemainder: 0 };
    states.set(viewer, state);
    viewer.style.backgroundImage = 'url("assets/boda-' + type + '-sprite.webp")';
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
      var steps = Math.trunc(state.dragRemainder / 10);
      if (!steps) return;
      state.dragRemainder -= steps * 10;
      state.frame -= steps;
      showFrame(viewer, state);
    });
    function endDrag() { state.pointerX = null; }
    viewer.addEventListener('pointerup', endDrag);
    viewer.addEventListener('pointercancel', endDrag);
    viewer.addEventListener('lostpointercapture', endDrag);
  }

  window.initZuguBoda360Viewers = function (container) {
    (container || document).querySelectorAll('.zr-boda-viewer[data-boda-spin]').forEach(initViewer);
  };

  window.rotateZuguBodaView = function (step) {
    var viewer = document.querySelector('.zr-boda-viewer[data-boda-spin]');
    if (!viewer) return;
    initViewer(viewer);
    var state = states.get(viewer);
    state.frame += step < 0 ? -1 : 1;
    showFrame(viewer, state);
  };
})();
