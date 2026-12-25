(function (BB) {
  'use strict';

  BB.InputController = function (canvas, renderer, ui) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.ui = ui;
    this.keys = {};
    this.draggingLeft = false;
    this.draggingMiddle = false;
    this.dragMoved = 0;
    this.lastMouse = { x: 0, y: 0 };
    this.mouseX = -1;
    this.mouseY = -1;
    this.pointerInside = false;
    this.edgeRotateEnabled = true;
    this.edgeGlowL = document.getElementById('edge-glow-left');
    this.edgeGlowR = document.getElementById('edge-glow-right');
    this.installOperaHistoryGuard();
    this.bindEvents();
  };

  // Prevent Opera Left-Drag / Horizontal Swipe from navigating Back/Forward off the battlefield
  BB.InputController.prototype.installOperaHistoryGuard = function () {
    try {
      if (window.history && window.history.pushState) {
        window.history.pushState({ bbGuard: true }, '');
        window.addEventListener('popstate', function () {
          window.history.pushState({ bbGuard: true }, '');
        });
      }
    } catch (e) { /* ignore on restricted file:// histories */ }
  };

  BB.InputController.prototype.bindEvents = function () {
    var self = this;

    window.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      var k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') {
        e.preventDefault();
      }
      self.keys[k] = true;

      if (e.key === 'Escape') {
        if (self.ui.reviewOpen) self.ui.closeMatchReview();
        else if (self.ui.dossierVariantId) self.ui.closeUnitDossier();
        else if (self.ui.aboutOpen) self.ui.closeAboutModal();
        else if (self.ui.isMenuOpen()) self.ui.closeMenu();
        else self.ui.clearSelection();
        return;
      }

      if (self.ui.isMenuOpen() || self.ui.isBlockingModalOpen()) return;

      if (e.code === 'Space') { e.preventDefault(); self.ui.onEndTurn(); }
      else if (k === 'z') self.ui.onZoomCloseUp();
      else if (k === 'x') self.ui.onZoomStrategic();
      else if (k === 'v') self.ui.onToggleSpin360();
      else if (k === 'f') self.ui.onToggleAnimSpeed();
      else if (k === 'g') self.ui.onToggleGrid();
      else if (k === 'r') self.ui.onResetFleetCam();
      else if (k === 'n') self.ui.onNewSeedMap();
      else if (k >= '1' && k <= '6') self.ui.selectShipByIndex(parseInt(k, 10) - 1);
    });

    window.addEventListener('keyup', function (e) {
      self.keys[e.key.toLowerCase()] = false;
    });

    window.addEventListener('blur', function () {
      self.keys = {};
      self.draggingLeft = false;
      self.draggingMiddle = false;
      self.pointerInside = false;
    });

    // Block context menu & mouse gesture interference on Opera completely
    this.canvas.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      e.stopPropagation();
    });
    this.canvas.addEventListener('auxclick', function (e) {
      e.preventDefault();
    });
    this.canvas.addEventListener('dragstart', function (e) { e.preventDefault(); });
    this.canvas.addEventListener('selectstart', function (e) { e.preventDefault(); });

    this.canvas.addEventListener('mouseenter', function () { self.pointerInside = true; });
    this.canvas.addEventListener('mouseleave', function () { self.pointerInside = false; });

    this.canvas.addEventListener('mousedown', function (e) {
      // Lock Left-Drag / Middle-Drag browser gestures (Opera autoscroll & swipe-back!)
      e.preventDefault();
      self.lastMouse.x = e.clientX;
      self.lastMouse.y = e.clientY;
      self.mouseX = e.clientX;
      self.mouseY = e.clientY;
      self.dragMoved = 0;

      // RIGHT-CLICK = ACTION ONLY (Attack / Satellite / Radar / Move / Deploy), fired IMMEDIATELY on mousedown
      // Zero camera rotation on right-click so Opera never gets stuck rotating!
      if (e.button === 2) {
        if (!self.ui.isMenuOpen() && !self.ui.isBlockingModalOpen()) {
          var rHit = self.renderer.screenToWorld(e.clientX, e.clientY, self.ui.getRenderState());
          if (rHit) self.ui.onRightClick(rHit);
        }
        return;
      }

      if (e.button === 1) {
        self.draggingMiddle = true;
      } else if (e.button === 0) {
        self.draggingLeft = true;
      }
    });

    window.addEventListener('mousemove', function (e) {
      self.mouseX = e.clientX;
      self.mouseY = e.clientY;

      if (!self.draggingLeft && !self.draggingMiddle) {
        if (!self.ui.isMenuOpen() && !self.ui.isBlockingModalOpen()) {
          var hit = self.renderer.screenToWorld(e.clientX, e.clientY, self.ui.getRenderState());
          self.ui.onHoverWorld(hit);
        }
        return;
      }

      var dx = e.clientX - self.lastMouse.x;
      var dy = e.clientY - self.lastMouse.y;
      self.dragMoved += Math.hypot(dx, dy);
      self.lastMouse.x = e.clientX;
      self.lastMouse.y = e.clientY;

      var cam = self.renderer.camera;
      if (self.draggingMiddle) {
        self.renderer.spin360ShipId = null;
        cam.goalPitch = null;
        cam.goalYaw = null;
        cam.yaw -= dx * 0.0075;
        cam.pitch = BB.clamp(cam.pitch + dy * 0.0055, 0.06, 1.48);
      } else if (self.draggingLeft && self.dragMoved > 6) {
        self.renderer.spin360ShipId = null;
        cam.goalX = null;
        cam.goalZ = null;
        var panSpeed = cam.distance * 0.0018;
        var cos = Math.cos(cam.yaw), sin = Math.sin(cam.yaw);
        cam.targetX = BB.clamp(cam.targetX - (dx * cos + dy * sin) * panSpeed, 0.5, BB.MAP_SIZE - 0.5);
        cam.targetZ = BB.clamp(cam.targetZ - (-dx * sin + dy * cos) * panSpeed, 0.5, BB.MAP_SIZE - 0.5);
      }
    });

    window.addEventListener('mouseup', function (e) {
      if (e.button === 0 && self.draggingLeft && self.dragMoved < 6) {
        if (!self.ui.isMenuOpen() && !self.ui.isBlockingModalOpen()) {
          var hitL = self.renderer.screenToWorld(e.clientX, e.clientY, self.ui.getRenderState());
          if (hitL) self.ui.onLeftClick(hitL);
        }
      }
      if (e.button === 0) self.draggingLeft = false;
      if (e.button === 1) self.draggingMiddle = false;
    });

    this.canvas.addEventListener('wheel', function (e) {
      // Also suppress horizontal wheel deltaX inside canvas so touchpad/tilt wheel never triggers Opera Back!
      e.preventDefault();
      if (self.ui.isMenuOpen() || self.ui.isBlockingModalOpen()) return;
      if (Math.abs(e.deltaY) < 0.01) return;
      var cam = self.renderer.camera;
      cam.goalDistance = null;
      var factor = e.deltaY > 0 ? 1.13 : 0.88;
      cam.distance = BB.clamp(cam.distance * factor, BB.ZOOM.MIN, BB.ZOOM.MAX);
    }, { passive: false });
  };

  BB.InputController.prototype.update = function (dt) {
    if (this.ui.isMenuOpen() || this.ui.isBlockingModalOpen()) {
      if (this.edgeGlowL) this.edgeGlowL.style.opacity = '0';
      if (this.edgeGlowR) this.edgeGlowR.style.opacity = '0';
      return;
    }

    var cam = this.renderer.camera;
    var panRate = Math.max(4.5, cam.distance * 0.82) * dt;

    var moveForward = 0, moveRight = 0;
    if (this.keys['w']) moveForward += 1;
    if (this.keys['s']) moveForward -= 1;
    if (this.keys['d']) moveRight += 1;
    if (this.keys['a']) moveRight -= 1;

    if (moveForward !== 0 || moveRight !== 0) {
      this.renderer.spin360ShipId = null;
      cam.goalX = null;
      cam.goalZ = null;
      var cos = Math.cos(cam.yaw), sin = Math.sin(cam.yaw);
      cam.targetX = BB.clamp(cam.targetX + (moveRight * cos - moveForward * sin) * panRate, 0.5, BB.MAP_SIZE - 0.5);
      cam.targetZ = BB.clamp(cam.targetZ + (-moveRight * sin - moveForward * cos) * panRate, 0.5, BB.MAP_SIZE - 0.5);
    }

    if (this.keys['q'] || this.keys['arrowleft']) {
      this.renderer.spin360ShipId = null;
      cam.goalYaw = null;
      cam.yaw += 1.55 * dt;
    }
    if (this.keys['e'] || this.keys['arrowright']) {
      this.renderer.spin360ShipId = null;
      cam.goalYaw = null;
      cam.yaw -= 1.55 * dt;
    }
    if (this.keys['arrowup']) {
      this.renderer.spin360ShipId = null;
      cam.goalPitch = null;
      cam.pitch = BB.clamp(cam.pitch - 1.05 * dt, 0.06, 1.48);
    }
    if (this.keys['arrowdown']) {
      this.renderer.spin360ShipId = null;
      cam.goalPitch = null;
      cam.pitch = BB.clamp(cam.pitch + 1.05 * dt, 0.06, 1.48);
    }

    // Total War Style Screen-Edge Left / Right Camera Rotation (outside top bar)
    var rotL = false, rotR = false;
    if (this.edgeRotateEnabled && this.pointerInside && !this.draggingLeft && !this.draggingMiddle && this.mouseY > 38) {
      var w = window.innerWidth;
      if (this.mouseX >= 0 && this.mouseX <= 16) {
        this.renderer.spin360ShipId = null;
        cam.goalYaw = null;
        cam.yaw += 1.35 * dt;
        rotL = true;
      } else if (this.mouseX >= w - 16) {
        this.renderer.spin360ShipId = null;
        cam.goalYaw = null;
        cam.yaw -= 1.35 * dt;
        rotR = true;
      }
    }
    if (this.edgeGlowL) this.edgeGlowL.style.opacity = rotL ? '1' : '0';
    if (this.edgeGlowR) this.edgeGlowR.style.opacity = rotR ? '1' : '0';
  };
})(window.BB = window.BB || {});
