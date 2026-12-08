(function (WW) {
  'use strict';

  window.addEventListener('DOMContentLoaded', function () {
    var glCanvas = document.getElementById('gl-canvas');
    var hudCanvas = document.getElementById('hud-canvas');

    var renderer = new WW.WebGLAsciiRenderer(glCanvas);
    var hudOverlay = new WW.HudCanvasOverlay(hudCanvas, renderer);
    var ui = new WW.UIController(renderer);
    var input = new WW.InputController(glCanvas, renderer, ui);

    WW.App = {
      renderer: renderer,
      hudOverlay: hudOverlay,
      ui: ui,
      input: input
    };

    function handleResize() {
      var w = window.innerWidth;
      var h = window.innerHeight;
      renderer.resize(w, h);
      hudOverlay.resize(w, h);
    }

    window.addEventListener('resize', handleResize);
    handleResize();

    var lastTime = performance.now();
    function frame(now) {
      var dt = Math.min(0.05, (now - lastTime) * 0.001);
      lastTime = now;

      input.update(dt);

      if (ui.state && ui.isGameActive()) {
        var ctx = ui.getOverlayContext();
        renderer.render(ui.state, ctx);
        hudOverlay.render(ui.state, ctx);
      }

      if (ui.hangarPreview && ui.activeModal === 'HANGAR') {
        ui.hangarPreview.renderFrame(dt);
      }

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  });
})(window.WW = window.WW || {});
