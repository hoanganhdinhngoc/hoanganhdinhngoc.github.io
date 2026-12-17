(function (BB) {
  'use strict';

  window.addEventListener('DOMContentLoaded', function () {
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

    function handleResize() {
      var w = window.innerWidth;
      var h = window.innerHeight;
      renderer.resize(w, h);
      overlay.resize(w, h);
    }
    window.addEventListener('resize', handleResize);
    handleResize();

    ui.startNewSandbox('BB-7K4M9Q', true);

    BB.App = {
      renderer: renderer,
      overlay: overlay,
      input: input,
      ui: ui
    };

    var lastTime = performance.now();
    function frame(now) {
      var dt = Math.min(0.05, (now - lastTime) * 0.001);
      lastTime = now;
      input.update(dt);
      ui.tickUpdate();
      if (ui.state) {
        var ctx = ui.getUiContext();
        renderer.render(ui.state, ctx);
        overlay.render(ui.state, ctx);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
})(window.BB = window.BB || {});
