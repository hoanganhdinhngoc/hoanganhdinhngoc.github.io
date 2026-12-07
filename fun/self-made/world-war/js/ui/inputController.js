(function (WW) {
  'use strict';

  WW.InputController = function (canvas, renderer, ui) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.ui = ui;
    this.keys = {};
    this.draggingRight = false;
    this.draggingLeft = false;
    this.dragMoved = 0;
    this.lastMouse = { x: 0, y: 0 };
    this.bindEvents();
  };

  WW.InputController.prototype.bindEvents = function () {
    var self = this;

    window.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      var k = e.key.toLowerCase();
      self.keys[k] = true;

      if (e.key === 'Escape') {
        if (self.ui.isModalOpen()) {
          self.ui.closeModal();
        } else if (self.ui.actionMode) {
          self.ui.clearActionMode();
        }
        return;
      }

      if (!self.ui.isGameActive() || self.ui.isModalOpen()) return;

      if (e.code === 'Space') {
        e.preventDefault();
        self.ui.onNextTurn();
      } else if (k === 'g') {
        self.ui.toggleGrid();
      } else if (k === 'r') {
        self.ui.resetCameraToCapital();
      } else if (k === 't') {
        self.ui.openModal('TECH');
      } else if (k === 'p') {
        self.ui.openModal('DIPLO');
      } else if (k === 'i') {
        self.ui.openModal('STATS');
      } else if (k === 'o') {
        self.ui.openModal('SETTINGS');
      } else if (k === 'm') {
        self.ui.openModal('MP');
      } else if (e.key === '?') {
        self.ui.openModal('HELP');
      }
    });

    window.addEventListener('keyup', function (e) {
      self.keys[e.key.toLowerCase()] = false;
    });

    window.addEventListener('blur', function () {
      self.keys = {};
    });

    this.canvas.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });

    this.canvas.addEventListener('mousedown', function (e) {
      if (!self.ui.isGameActive()) return;
      self.lastMouse.x = e.clientX;
      self.lastMouse.y = e.clientY;
      self.dragMoved = 0;
      if (e.button === 2) {
        self.draggingRight = true;
      } else if (e.button === 0) {
        self.draggingLeft = true;
      }
    });

    window.addEventListener('mousemove', function (e) {
      if (!self.draggingRight && !self.draggingLeft) return;
      var dx = e.clientX - self.lastMouse.x;
      var dy = e.clientY - self.lastMouse.y;
      self.dragMoved += Math.hypot(dx, dy);
      self.lastMouse.x = e.clientX;
      self.lastMouse.y = e.clientY;

      var cam = self.renderer.camera;
      if (self.draggingRight) {
        cam.yaw -= dx * 0.006;
        cam.pitch = Math.max(0.32, Math.min(1.42, cam.pitch + dy * 0.005));
      } else if (self.draggingLeft && self.dragMoved > 6) {
        // Optional left-drag pan for trackpad/mouse convenience
        var panSpeed = cam.distance * 0.0022;
        var cos = Math.cos(cam.yaw);
        var sin = Math.sin(cam.yaw);
        cam.targetX = WW.wrapX(cam.targetX - (dx * cos + dy * sin) * panSpeed);
        cam.targetZ = Math.max(2, Math.min(WW.GRID_H - 2, cam.targetZ - (-dx * sin + dy * cos) * panSpeed));
      }
    });

    window.addEventListener('mouseup', function (e) {
      if (!self.ui.isGameActive()) {
        self.draggingRight = false;
        self.draggingLeft = false;
        return;
      }
      if (e.button === 0 && self.draggingLeft && self.dragMoved < 6) {
        var tile = self.renderer.screenToTile(e.clientX, e.clientY, self.ui.state);
        if (tile) self.ui.onTileClicked(tile);
      } else if (e.button === 2 && self.draggingRight && self.dragMoved < 6) {
        if (self.ui.actionMode) {
          self.ui.clearActionMode();
        }
      }
      self.draggingRight = false;
      self.draggingLeft = false;
    });

    this.canvas.addEventListener('wheel', function (e) {
      if (!self.ui.isGameActive() || self.ui.isModalOpen()) return;
      e.preventDefault();
      var cam = self.renderer.camera;
      var factor = e.deltaY > 0 ? 1.12 : 0.89;
      cam.distance = Math.max(9.0, Math.min(82.0, cam.distance * factor));
    }, { passive: false });
  };

  WW.InputController.prototype.update = function (dt) {
    if (!this.ui.isGameActive() || this.ui.isModalOpen()) return;
    var cam = this.renderer.camera;
    var panRate = Math.max(10, cam.distance * 0.85) * dt;

    var moveForward = 0;
    var moveRight = 0;
    if (this.keys['w'] || this.keys['arrowup']) moveForward += 1;
    if (this.keys['s'] || this.keys['arrowdown']) moveForward -= 1;
    if (this.keys['d'] || this.keys['arrowright']) moveRight += 1;
    if (this.keys['a'] || this.keys['arrowleft']) moveRight -= 1;

    if (moveForward !== 0 || moveRight !== 0) {
      var cos = Math.cos(cam.yaw);
      var sin = Math.sin(cam.yaw);
      var vx = moveRight * cos - moveForward * sin;
      var vz = -moveRight * sin - moveForward * cos;
      cam.targetX = WW.wrapX(cam.targetX + vx * panRate);
      cam.targetZ = Math.max(2, Math.min(WW.GRID_H - 2, cam.targetZ + vz * panRate));
    }

    if (this.keys['q']) cam.yaw += 1.4 * dt;
    if (this.keys['e']) cam.yaw -= 1.4 * dt;
  };
})(window.WW = window.WW || {});
