(function (BB) {
  'use strict';

  function boot() {
    var viewport = document.getElementById('viewport-wrap');
    var glCanvas = document.getElementById('gl-canvas');
    var hudCanvas = document.getElementById('hud-canvas');
    var nameplateLayer = document.getElementById('nameplate-layer');

    var renderer = new BB.WebGLAsciiRenderer(glCanvas);
    var ui = new BB.UIController(renderer);
    var overlay = new BB.HudOverlay(
      hudCanvas,
      nameplateLayer,
      renderer,
      function (shipId) { ui.selectShip(shipId, false); },
      function (shipId) { ui.selectShip(shipId, true); }
    );
    var input = new BB.InputController(glCanvas, renderer, ui);
    ui.setInput(input);

    function syncSize() {
      var rect = viewport.getBoundingClientRect();
      var w = Math.max(320, Math.floor(rect.width || window.innerWidth));
      var h = Math.max(240, Math.floor(rect.height || window.innerHeight));
      renderer.resize(w, h);
      overlay.resize(w, h);
    }

    window.addEventListener('resize', syncSize);
    syncSize();

    // Prevent Opera / Chrome middle-click autoscroll or accidental right-drag browser gestures on document
    document.addEventListener('contextmenu', function (e) {
      if (e.target === glCanvas || viewport.contains(e.target)) {
        e.preventDefault();
      }
    });

    BB.Audio.setBgmMode('menu');
    ui.initMatch('BB-9X2M7K', 'SKIRMISH', 'MAIN_MENU');

    if (BB.OnlineClient && BB.OnlineClient.extractRoomId && window.location && window.location.search) {
      var inviteCode = BB.OnlineClient.extractRoomId(window.location.search);
      if (inviteCode && ui.openOnlineModal) {
        ui.openOnlineModal('join', inviteCode);
      }
    }

    var lastTime = performance.now();
    function frame(now) {
      var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;

      input.update(dt);
      ui.tickUpdate();

      var renderState = ui.getRenderState();
      if (renderState) {
        var ctx = ui.getUiContext();
        renderer.render(renderState, ctx);
        overlay.render(renderState, ctx);
      }
      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);

    // Expose safe debug/telemetry handle for QA inspection
    window.BB_APP = {
      renderer: renderer,
      overlay: overlay,
      input: input,
      ui: ui
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.BB = window.BB || {});
