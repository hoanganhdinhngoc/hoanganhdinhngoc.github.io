(function (BB) {
  'use strict';

  BB.MapPreview = {
    renderToCanvas: function (canvas, map, playerFaction) {
      if (!canvas || !map) return;
      var ctx = canvas.getContext('2d');
      if (!ctx) return;

      var w = canvas.width || 420;
      var h = canvas.height || 300;
      var N = BB.MAP_SIZE || 300;
      var scaleX = w / N;
      var scaleY = h / N;

      // Deep tactical ocean radial backdrop
      var grad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.08, w * 0.5, h * 0.5, w * 0.72);
      grad.addColorStop(0, '#091823');
      grad.addColorStop(1, '#040a10');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle tactical chart gridlines (every 30 km)
      ctx.strokeStyle = 'rgba(136, 255, 238, 0.075)';
      ctx.lineWidth = 1;
      for (var g = 30; g < N; g += 30) {
        var gx = g * scaleX;
        var gy = g * scaleY;
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      }

      // Render smooth terrain & bathymetry directly from high-res heightMap / subHeight
      var img = ctx.getImageData(0, 0, w, h);
      var px = img.data;
      var subN = N * 2;
      var subH = map.subHeight;

      function sampleH(wx, wz) {
        if (subH) {
          var sx = Math.min(subN - 1, Math.max(0, Math.floor(wx * 2.0)));
          var sz = Math.min(subN - 1, Math.max(0, Math.floor(wz * 2.0)));
          return subH[sz * subN + sx];
        }
        var ix = Math.min(N - 1, Math.max(0, Math.floor(wx)));
        var iz = Math.min(N - 1, Math.max(0, Math.floor(wz)));
        return map.heightMap[iz * N + ix];
      }

      for (var py = 0; py < h; py++) {
        var wz = (py / h) * N;
        for (var pxX = 0; pxX < w; pxX++) {
          var wx = (pxX / w) * N;
          var hv = sampleH(wx, wz);
          if (hv < 0.06) continue;
          var o = (py * w + pxX) * 4;
          if (hv < 0.095) {
            // Crisp glowing shoreline contour
            px[o] = 136; px[o + 1] = 245; px[o + 2] = 230; px[o + 3] = 230;
          } else if (hv < 0.45) {
            px[o] = 44; px[o + 1] = 88; px[o + 2] = 74; px[o + 3] = 255;
          } else if (hv < 0.90) {
            px[o] = 82; px[o + 1] = 118; px[o + 2] = 92; px[o + 3] = 255;
          } else {
            px[o] = 166; px[o + 1] = 152; px[o + 2] = 128; px[o + 3] = 255;
          }
        }
      }
      ctx.putImageData(img, 0, 0);

      // Re-draw tactical gridlines lightly over map & weather patches
      if (map.weatherZones) {
        for (var wi = 0; wi < map.weatherZones.length; wi++) {
          var wzObj = map.weatherZones[wi];
          var wxC = wzObj.x * scaleX;
          var wzC = wzObj.z * scaleY;
          var wr = (wzObj.radius || 14) * ((scaleX + scaleY) * 0.5);
          ctx.save();
          ctx.beginPath();
          ctx.arc(wxC, wzC, wr, 0, Math.PI * 2);
          if (wzObj.type === BB.WEATHER.STORM) {
            ctx.fillStyle = 'rgba(190, 145, 255, 0.16)';
            ctx.strokeStyle = 'rgba(190, 145, 255, 0.45)';
          } else {
            ctx.fillStyle = 'rgba(160, 210, 240, 0.14)';
            ctx.strokeStyle = 'rgba(160, 210, 240, 0.36)';
          }
          ctx.setLineDash([4, 3]);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw Southern Allied & Northern Opposing deployment zones
      var blueAcc = (playerFaction === 'CRN') ? '#ff7b7e' : '#7adcff';
      var redAcc = (playerFaction === 'CRN') ? '#7adcff' : '#ff7b7e';
      var blueMinY = ((BB.ZONES && BB.ZONES.BLUE ? BB.ZONES.BLUE.minZ : 244) / N) * h;
      var redMaxY = ((BB.ZONES && BB.ZONES.RED ? BB.ZONES.RED.maxZ : 56) / N) * h;

      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = blueAcc;
      ctx.fillStyle = playerFaction === 'CRN' ? 'rgba(255, 123, 126, 0.09)' : 'rgba(122, 220, 255, 0.09)';
      ctx.fillRect(0, blueMinY, w, h - blueMinY);
      ctx.beginPath(); ctx.moveTo(0, blueMinY); ctx.lineTo(w, blueMinY); ctx.stroke();

      ctx.strokeStyle = redAcc;
      ctx.fillStyle = playerFaction === 'CRN' ? 'rgba(122, 220, 255, 0.07)' : 'rgba(255, 123, 126, 0.07)';
      ctx.fillRect(0, 0, w, redMaxY);
      ctx.beginPath(); ctx.moveTo(0, redMaxY); ctx.lineTo(w, redMaxY); ctx.stroke();
      ctx.restore();

      // Sector axis corner labels
      ctx.font = 'bold 10px "Share Tech Mono", monospace';
      ctx.fillStyle = 'rgba(210, 240, 255, 0.72)';
      ctx.fillText('RED SECTOR (NORTH)', 8, 15);
      ctx.fillText((playerFaction || 'UFN') + ' DEPLOYMENT (SOUTH)', 8, h - 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(136, 255, 238, 0.75)';
      ctx.fillText(N + 'x' + N + ' KM · ' + (map.islands ? map.islands.length : 0) + ' ISL', w - 8, 15);
    }
  };
})(window.BB = window.BB || {});
