(function (BB) {
  'use strict';

  BB.InputController = function (canvas, renderer, ui) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.ui = ui;
    this.keys = {};
    this.draggingLeft = false;
    this.draggingRight = false;
    this.dragMoved = 0;
    this.lastMouse = { x: 0, y: 0 };
    this.bindEvents();
  };

  BB.InputController.prototype.bindEvents = function () {
    var self = this;

    window.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      var k = e.key.toLowerCase();
      self.keys[k] = true;

      if (e.key === 'Escape') {
        if (self.ui.isModalOpen()) {
          self.ui.closeModal();
        } else {
          self.ui.clearSelection();
        }
        return;
      }

      if (self.ui.isModalOpen()) return;

      if (e.code === 'Space') {
        e.preventDefault();
        self.ui.onEndTurnReset();
      } else if (k === 'z') {
        self.ui.onZoomCloseUp();
      } else if (k === 'x') {
        self.ui.onZoomStrategic();
      } else if (k === 'v') {
        self.ui.onToggleSpin360();
      } else if (k === 'g') {
        self.ui.onToggleGrid();
      } else if (k === 'r') {
        self.ui.onResetFleetCam();
      } else if (k === 'n') {
        self.ui.onNewSeedMap();
      } else if (e.key === '?') {
        self.ui.openModal('HELP');
      } else if (k >= '1' && k <= '6') {
        self.ui.selectShipByIndex(parseInt(k, 10) - 1);
      }
    });

    window.addEventListener('keyup', function (e) {
      self.keys[e.key.toLowerCase()] = false;
    });

    window.addEventListener('blur', function () {
      self.keys = {};
      self.draggingLeft = false;
      self.draggingRight = false;
    });

    this.canvas.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });

    this.canvas.addEventListener('mousedown', function (e) {
      self.lastMouse.x = e.clientX;
      self.lastMouse.y = e.clientY;
      self.dragMoved = 0;
      if (e.button === 2) self.draggingRight = true;
      else if (e.button === 0) self.draggingLeft = true;
    });

    window.addEventListener('mousemove', function (e) {
      if (!self.draggingLeft && !self.draggingRight) {
        if (!self.ui.isModalOpen()) {
          var hit = self.renderer.screenToWorld(e.clientX, e.clientY, self.ui.state);
          self.ui.onHoverWorld(hit, e.shiftKey);
        }
        return;
      }

      var dx = e.clientX - self.lastMouse.x;
      var dy = e.clientY - self.lastMouse.y;
      self.dragMoved += Math.hypot(dx, dy);
      self.lastMouse.x = e.clientX;
      self.lastMouse.y = e.clientY;

      var cam = self.renderer.camera;
      if (self.draggingRight) {
        self.renderer.spin360ShipId = null;
        cam.goalPitch = null;
        cam.goalYaw = null;
        cam.yaw -= dx * 0.0065;
        cam.pitch = BB.clamp(cam.pitch + dy * 0.005, 0.20, 1.48);
      } else if (self.draggingLeft && self.dragMoved > 6) {
        self.renderer.spin360ShipId = null;
        cam.goalX = null;
        cam.goalZ = null;
        var panSpeed = cam.distance * 0.0020;
        var cos = Math.cos(cam.yaw);
        var sin = Math.sin(cam.yaw);
        cam.targetX = BB.clamp(cam.targetX - (dx * cos + dy * sin) * panSpeed, 0.5, BB.MAP_SIZE - 0.5);
        cam.targetZ = BB.clamp(cam.targetZ - (-dx * sin + dy * cos) * panSpeed, 0.5, BB.MAP_SIZE - 0.5);
      }
    });

    window.addEventListener('mouseup', function (e) {
      if (e.button === 0 && self.draggingLeft && self.dragMoved < 6) {
        var hitL = self.renderer.screenToWorld(e.clientX, e.clientY, self.ui.state);
        if (hitL) self.ui.onLeftClick(hitL);
      } else if (e.button === 2 && self.draggingRight && self.dragMoved < 6) {
        var hitR = self.renderer.screenToWorld(e.clientX, e.clientY, self.ui.state);
        if (hitR) self.ui.onRightClick(hitR, e.shiftKey);
      }
      self.draggingLeft = false;
      self.draggingRight = false;
    });

    this.canvas.addEventListener('wheel', function (e) {
      if (self.ui.isModalOpen()) return;
      e.preventDefault();
      var cam = self.renderer.camera;
      cam.goalDistance = null;
      var factor = e.deltaY > 0 ? 1.13 : 0.88;
      cam.distance = BB.clamp(cam.distance * factor, BB.ZOOM.MIN, BB.ZOOM.MAX);
    }, { passive: false });
  };

  BB.InputController.prototype.update = function (dt) {
    if (this.ui.isModalOpen()) return;
    var cam = this.renderer.camera;
    var panRate = Math.max(3.5, cam.distance * 0.85) * dt;

    var moveForward = 0, moveRight = 0;
    if (this.keys['w'] || this.keys['arrowup']) moveForward += 1;
    if (this.keys['s'] || this.keys['arrowdown']) moveForward -= 1;
    if (this.keys['d'] || this.keys['arrowright']) moveRight += 1;
    if (this.keys['a'] || this.keys['arrowleft']) moveRight -= 1;

    if (moveForward !== 0 || moveRight !== 0) {
      this.renderer.spin360ShipId = null;
      cam.goalX = null;
      cam.goalZ = null;
      var cos = Math.cos(cam.yaw);
      var sin = Math.sin(cam.yaw);
      var vx = moveRight * cos - moveForward * sin;
      var vz = -moveRight * sin - moveForward * cos;
      cam.targetX = BB.clamp(cam.targetX + vx * panRate, 0.5, BB.MAP_SIZE - 0.5);
      cam.targetZ = BB.clamp(cam.targetZ + vz * panRate, 0.5, BB.MAP_SIZE - 0.5);
    }

    if (this.keys['q']) {
      this.renderer.spin360ShipId = null;
      cam.goalYaw = null;
      cam.yaw += 1.45 * dt;
    }
    if (this.keys['e']) {
      this.renderer.spin360ShipId = null;
      cam.goalYaw = null;
      cam.yaw -= 1.45 * dt;
    }
  };
})(window.BB = window.BB || {});
