(function (BB) {
  'use strict';

  BB.HudOverlay = function (hudCanvas, nameplateLayer, renderer, onSelectShip, onDoubleClickShip) {
    this.canvas = hudCanvas;
    this.ctx = hudCanvas.getContext('2d');
    this.layer = nameplateLayer;
    this.renderer = renderer;
    this.onSelectShip = onSelectShip;
    this.onDoubleClickShip = onDoubleClickShip;
    this.pool = {};
    this.cssWidth = 1280;
    this.cssHeight = 720;
    this.dpr = 1;
  };

  BB.HudOverlay.prototype.resize = function (w, h) {
    this.cssWidth = Math.max(320, Math.floor(w));
    this.cssHeight = Math.max(240, Math.floor(h));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.0);
    var width = Math.floor(this.cssWidth * this.dpr);
    var height = Math.floor(this.cssHeight * this.dpr);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  };

  BB.HudOverlay.prototype.getOrCreateCard = function (ship) {
    var card = this.pool[ship.id];
    if (card) return card;

    var el = document.createElement('div');
    el.className = 'tactical-nameplate';
    el.dataset.shipId = ship.id;

    el.innerHTML =
      '<div class="np-head">' +
        '<span class="np-callsign"></span>' +
        '<span class="np-variant"></span>' +
      '</div>' +
      '<div class="np-hull">' +
        '<div class="np-seg" data-sec="BOW"></div>' +
        '<div class="np-seg" data-sec="MIDSHIP"></div>' +
        '<div class="np-seg" data-sec="STERN"></div>' +
      '</div>' +
      '<div class="np-badges"></div>';

    var self = this;
    el.addEventListener('click', function (e) {
      e.stopPropagation();
      if (self.onSelectShip) self.onSelectShip(ship.id);
    });
    el.addEventListener('dblclick', function (e) {
      e.stopPropagation();
      if (self.onDoubleClickShip) self.onDoubleClickShip(ship.id);
    });

    this.layer.appendChild(el);
    card = {
      el: el,
      csEl: el.querySelector('.np-callsign'),
      varEl: el.querySelector('.np-variant'),
      segBow: el.querySelector('[data-sec="BOW"]'),
      segMid: el.querySelector('[data-sec="MIDSHIP"]'),
      segStn: el.querySelector('[data-sec="STERN"]'),
      badgesEl: el.querySelector('.np-badges')
    };
    this.pool[ship.id] = card;
    return card;
  };

  function updateSecSeg(el, sec) {
    var cls = 'np-seg';
    if (!sec || sec.hp <= 0) cls += ' destroyed';
    else if (sec.hp < sec.maxHp * 0.65) cls += ' damaged';
    else cls += ' ok';
    el.className = cls;
  }

  BB.HudOverlay.prototype.render = function (state, uiContext) {
    var ctx = this.ctx;
    var w = this.cssWidth || this.canvas.width;
    var h = this.cssHeight || this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!state || !this.renderer || !this.renderer.lastVP) return;

    var vp = this.renderer.lastVP;
    var cam = this.renderer.camera;
    var tier = this.renderer.getSemanticZoomTier();
    var uCtx = uiContext || {};

    // === PART A: Layer 2 HiDPI Canvas Rulers, Range KM Pills & Cursor Hints ===
    ctx.save();
    ctx.setTransform(this.dpr || 1, 0, 0, this.dpr || 1, 0, 0);
    ctx.font = 'bold 10.5px "JetBrains Mono", Consolas, monospace';

    if (this.renderer.showGrid || cam.distance < 68) {
      var step = cam.distance > 75 ? 10 : (cam.distance > 35 ? 5 : (cam.distance > 16 ? 2 : 1));
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (var col = 0; col < BB.MAP_SIZE; col += step) {
        var ptTop = BB.Math3D.projectPoint([col + 0.5, 0.02, cam.targetZ], vp, w, h);
        if (ptTop && ptTop.x >= 50 && ptTop.x <= w - 20) {
          ctx.fillStyle = 'rgba(0,0,0,0.75)';
          ctx.fillRect(ptTop.x - 12, 46, 24, 14);
          ctx.fillStyle = '#8aa0b0';
          ctx.fillText(BB.colToLetters(col), ptTop.x, 53);
        }
      }
      ctx.textAlign = 'left';
      for (var row = 0; row < BB.MAP_SIZE; row += step) {
        var ptSide = BB.Math3D.projectPoint([cam.targetX, 0.02, row + 0.5], vp, w, h);
        if (ptSide && ptSide.y >= 68 && ptSide.y <= h - 36) {
          ctx.fillStyle = 'rgba(0,0,0,0.75)';
          ctx.fillRect(4, ptSide.y - 7, 28, 14);
          ctx.fillStyle = '#8aa0b0';
          ctx.fillText(BB.rowToNumber(row), 7, ptSide.y);
        }
      }
    }

    // Selected Ship Weapon Range & Radar Occlusion Callouts
    var selShip = uCtx.selectedShipId ? state.ships[uCtx.selectedShipId] : null;
    if (selShip && cam.distance > 9.0) {
      var wpnId = selShip.selectedWeaponId;
      var wpn = wpnId && BB.WEAPONS[wpnId];
      if (wpn) {
        var effR = BB.getEffectiveWeaponRange(selShip, wpnId);
        var labelText = BB.i18n.t(wpn.nameKey) + ' · ' +
          (wpn.tier === BB.WEAPON_TIERS.MAP_WIDE ? BB.i18n.t('lbl_map_wide') : BB.formatKm(effR));
        var labelR = (wpn.tier === BB.WEAPON_TIERS.MAP_WIDE) ? 25 : effR;
        var lx = BB.clamp(selShip.x + Math.cos(-0.65) * labelR, 4, BB.MAP_SIZE - 4);
        var lz = BB.clamp(selShip.z + Math.sin(-0.65) * labelR, 4, BB.MAP_SIZE - 4);
        var lpt = BB.Math3D.projectPoint([lx, 0.12, lz], vp, w, h);
        if (lpt && lpt.x > 60 && lpt.x < w - 60 && lpt.y > 68 && lpt.y < h - 40) {
          ctx.font = 'bold 10px "JetBrains Mono", Consolas, monospace';
          var tw = ctx.measureText(labelText).width + 12;
          ctx.fillStyle = 'rgba(0,0,0,0.88)';
          ctx.fillRect(lpt.x - tw * 0.5, lpt.y - 8, tw, 16);
          ctx.strokeStyle = wpn.hex;
          ctx.lineWidth = 1.2;
          ctx.strokeRect(lpt.x - tw * 0.5, lpt.y - 8, tw, 16);
          ctx.fillStyle = wpn.hex;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(labelText, lpt.x, lpt.y);
        }
      }
    }

    // Island Labels in Tactical & Strategic Views
    if (cam.distance >= 12.0 && state.map && state.map.islands) {
      ctx.font = '9.5px "JetBrains Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (var ii = 0; ii < state.map.islands.length; ii++) {
        var isl = state.map.islands[ii];
        if (isl.cells.length < 18 && cam.distance > 46) continue;
        var ipt = BB.Math3D.projectPoint([isl.cx, 1.4, isl.cz], vp, w, h);
        if (!ipt || ipt.x < 40 || ipt.x > w - 40 || ipt.y < 64 || ipt.y > h - 36) continue;
        ctx.fillStyle = 'rgba(180, 192, 188, 0.65)';
        ctx.fillText(isl.name, ipt.x, ipt.y);
      }
    }

    // Hover Path Distance / RMB Aim Badge
    if (uCtx.hoverPos && uCtx.hoverPos.inBounds && selShip) {
      var hp = uCtx.hoverPos;
      var bPos = BB.Math3D.projectPoint([hp.x, 0.25, hp.z], vp, w, h);
      if (bPos && bPos.x > 60 && bPos.x < w - 60 && bPos.y > 68 && bPos.y < h - 36) {
        var badgeStr = null;
        var bgCol = '#88FFEE';
        if (uCtx.previewPath && uCtx.previewPath.length >= 2) {
          var pDist = 0;
          for (var pi = 0; pi < uCtx.previewPath.length - 1; pi++) {
            pDist += BB.dist(uCtx.previewPath[pi].x, uCtx.previewPath[pi].z, uCtx.previewPath[pi + 1].x, uCtx.previewPath[pi + 1].z);
          }
          badgeStr = BB.i18n.t('lbl_rmb_sail', { km: BB.formatKm(pDist) });
        } else if (hp.isLand) {
          badgeStr = BB.i18n.t('lbl_rmb_aim');
          bgCol = '#FFB86C';
        }
        if (badgeStr) {
          ctx.font = 'bold 10px "JetBrains Mono", Consolas, monospace';
          var btw = ctx.measureText(badgeStr).width + 10;
          ctx.fillStyle = bgCol;
          ctx.fillRect(bPos.x - btw * 0.5, bPos.y - 26, btw, 15);
          ctx.fillStyle = '#000000';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeStr, bPos.x, bPos.y - 18.5);
        }
      }
    }

    // === PART B: Semantic Zoom HTML/CSS Nameplates (Strictly Outside ASCII Shader!) ===
    var placedBoxes = [];
    var shipKeys = Object.keys(state.ships);
    var activeSet = {};

    for (var si = 0; si < shipKeys.length; si++) {
      var ship = state.ships[shipKeys[si]];
      activeSet[ship.id] = true;
      var card = this.getOrCreateCard(ship);
      var vis = this.renderer.shipVisuals[ship.id];
      var wx = vis ? vis.x : ship.x;
      var wz = vis ? vis.z : ship.z;

      var pt = BB.Math3D.projectPoint([wx, 0.72, wz], vp, w, h);
      var isSel = uCtx.selectedShipId === ship.id;
      var isContact = ship.side === 'CONTACT';

      // Semantic Zoom Visibility Rule
      var visible = !!pt && pt.x > 30 && pt.x < w - 30 && pt.y > 56 && pt.y < h - 24;
      if (tier === 'CLOSEUP' && !isSel) visible = false;

      if (!visible) {
        card.el.style.display = 'none';
        continue;
      }

      card.el.style.display = 'flex';
      card.el.className = 'tactical-nameplate mode-' + tier.toLowerCase() +
        (isSel ? ' selected' : '') + (isContact ? ' contact' : '');

      var variant = BB.getVariant(ship.variantId);
      card.csEl.textContent = ship.callsign;
      card.varEl.textContent = tier === 'STRATEGIC' ? BB.i18n.t(variant.nameKey) : ship.classId;

      updateSecSeg(card.segBow, ship.sections.BOW);
      updateSecSeg(card.segMid, ship.sections.MIDSHIP);
      updateSecSeg(card.segStn, ship.sections.STERN);

      // Crisp Status Badges outside ASCII pass
      var badges = [];
      if (isContact) {
        badges.push({ cls: 'b-warn', txt: BB.i18n.t('badge_target') });
      } else {
        if (tier === 'STRATEGIC') {
          badges.push({
            cls: ship.hasFired ? 'b-dim' : 'b-ok',
            txt: BB.i18n.t(ship.hasFired ? 'badge_wpn_used' : 'badge_wpn_rdy')
          });
        }
        if (ship.submerged) {
          badges.push({ cls: 'b-cyan', txt: BB.i18n.t('badge_sub') });
        } else if (ship.emconSilent) {
          badges.push({ cls: 'b-dim', txt: BB.i18n.t('badge_emcon') });
        } else if (ship.radarActive) {
          badges.push({ cls: 'b-cyan', txt: BB.i18n.t('badge_rdr_rdy') });
        }
        if (variant.aegisRadius > 0 && tier === 'STRATEGIC') {
          badges.push({ cls: 'b-blue', txt: BB.i18n.t('badge_aegis') });
        }
        if (ship.sections.MIDSHIP.hp < ship.sections.MIDSHIP.maxHp * 0.65) {
          badges.push({ cls: 'b-crit', txt: BB.i18n.t('badge_eng_dmg') });
        }
        if (ship.sections.BOW.hp < ship.sections.BOW.maxHp * 0.65) {
          badges.push({ cls: 'b-crit', txt: BB.i18n.t('badge_rdr_dmg') });
        }
        if (ship.sections.STERN.hp < ship.sections.STERN.maxHp * 0.65) {
          badges.push({ cls: 'b-crit', txt: BB.i18n.t('badge_wpn_dmg') });
        }
        if (ship.hasMoved && ship.hasScanned && ship.hasFired && tier === 'STRATEGIC') {
          badges.push({ cls: 'b-dim', txt: BB.i18n.t('badge_act_done') });
        }
      }

      var bHtml = '';
      for (var bi = 0; bi < badges.length; bi++) {
        bHtml += '<span class="np-badge ' + badges[bi].cls + '">' + badges[bi].txt + '</span>';
      }
      if (card._lastBadges !== bHtml) {
        card.badgesEl.innerHTML = bHtml;
        card._lastBadges = bHtml;
      }

      // Declutter strategic nameplates gently if overlapping near each other
      var cardW = tier === 'STRATEGIC' ? 148 : 88;
      var cardH = tier === 'STRATEGIC' ? 50 : 28;
      var px = BB.clamp(pt.x - cardW * 0.5, 290, w - cardW - 14);
      var py = BB.clamp(pt.y - cardH - 12, 58, h - cardH - 12);

      if (tier === 'STRATEGIC') {
        for (var ov = 0; ov < 5; ov++) {
          var hit = false;
          for (var pb = 0; pb < placedBoxes.length; pb++) {
            var bx = placedBoxes[pb];
            if (Math.abs(px - bx.x) < cardW - 8 && Math.abs(py - bx.y) < cardH + 2) {
              hit = true;
              break;
            }
          }
          if (!hit) break;
          py = (ov % 2 === 0) ? (py - (cardH + 4)) : (pt.y + 14 + ov * 24);
          py = BB.clamp(py, 58, h - cardH - 12);
        }
      }
      placedBoxes.push({ x: px, y: py });
      card.el.style.transform = 'translate3d(' + Math.round(px) + 'px,' + Math.round(py) + 'px,0)';

      // Draw crisp leader line from shifted card back to projected ship position
      if (tier === 'STRATEGIC') {
        var anchorX = px + cardW * 0.5;
        var anchorY = (py + cardH * 0.5 < pt.y) ? (py + cardH) : py;
        ctx.strokeStyle = isSel ? 'rgba(136,255,238,0.85)' : 'rgba(140,175,205,0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(anchorX, anchorY);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
      }
    }

    var poolKeys = Object.keys(this.pool);
    for (var pk = 0; pk < poolKeys.length; pk++) {
      if (!activeSet[poolKeys[pk]]) {
        this.pool[poolKeys[pk]].el.remove();
        delete this.pool[poolKeys[pk]];
      }
    }

    ctx.restore();
  };
})(window.BB = window.BB || {});
