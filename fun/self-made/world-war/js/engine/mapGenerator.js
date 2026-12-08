(function (WW) {
  'use strict';

  function pointInPoly(lon, lat, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1];
      var xj = poly[j][0], yj = poly[j][1];
      var intersect = ((yi > lat) !== (yj > lat)) &&
        (lon < (xj - xi) * (lat - yi) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function inAnyBox(lon, lat, boxes) {
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      if (lon >= b[0] && lon <= b[1] && lat >= b[2] && lat <= b[3]) return true;
    }
    return false;
  }

  WW.MapGenerator = {
    generateTiles: function () {
      var W = WW.GRID_W;
      var H = WW.GRID_H;
      var tiles = new Array(W * H);

      for (var y = 0; y < H; y++) {
        for (var x = 0; x < W; x++) {
          var ll = WW.gridToLonLat(x, y);
          var owner = null;
          var biome = WW.TERRAIN.OCEAN;

          for (var p = 0; p < WW.WORLD_POLYGONS.length; p++) {
            var layer = WW.WORLD_POLYGONS[p];
            if (pointInPoly(ll.lon, ll.lat, layer.poly)) {
              owner = layer.owner;
              biome = layer.biome;
            }
          }

          if (owner) {
            if (inAnyBox(ll.lon, ll.lat, WW.MOUNTAIN_ZONES)) {
              biome = WW.TERRAIN.MOUNTAIN;
            } else if (inAnyBox(ll.lon, ll.lat, WW.DESERT_ZONES)) {
              biome = WW.TERRAIN.DESERT;
            }
          }

          tiles[y * W + x] = {
            x: x,
            y: y,
            coord: WW.tileCoordLabel(x, y),
            terrain: biome,
            elevation: 0.0, // Clean flat black map floor; borders & 3D units carry full visual depth
            isLand: !!owner,
            isCoastal: false,
            owner: owner,
            originalCountry: owner,
            regionId: null,
            regionName: null,
            isCapital: false
          };
        }
      }

      // Guarantee every country in WW.NATIONS has its capital tile on land owned by it
      var nationKeys = Object.keys(WW.NATIONS);
      for (var i = 0; i < nationKeys.length; i++) {
        var nid = nationKeys[i];
        var nat = WW.NATIONS[nid];
        var cap = WW.lonLatToGrid(nat.capital.lon, nat.capital.lat);
        var capTile = tiles[cap.y * W + cap.x];

        if (capTile.owner !== nid) {
          var found = null;
          for (var r = 1; r <= 3 && !found; r++) {
            for (var dy = -r; dy <= r && !found; dy++) {
              for (var dx = -r; dx <= r && !found; dx++) {
                var ny = cap.y + dy;
                if (!WW.inBoundsY(ny)) continue;
                var nx = WW.wrapX(cap.x + dx);
                var cand = tiles[ny * W + nx];
                if (cand.owner === nid) {
                  found = cand;
                }
              }
            }
          }
          if (found) {
            capTile = found;
          } else {
            capTile.isLand = true;
            capTile.owner = nid;
            capTile.originalCountry = nid;
            capTile.terrain = WW.TERRAIN.PLAINS;
          }
        }
        capTile.isCapital = true;
        if (capTile.terrain === WW.TERRAIN.MOUNTAIN) {
          capTile.terrain = WW.TERRAIN.PLAINS;
        }
      }

      WW.MapGenerator.updateCoastalFlags(tiles);
      WW.MapGenerator.assignRegions(tiles);
      return tiles;
    },

    assignRegions: function (tiles) {
      var W = WW.GRID_W;
      var H = WW.GRID_H;
      var regMap = WW.COUNTRY_REGIONS || {};

      for (var y = 0; y < H; y++) {
        for (var x = 0; x < W; x++) {
          var t = tiles[y * W + x];
          t.elevation = 0.0;
          if (!t.isLand) {
            t.regionId = null;
            t.regionName = null;
            continue;
          }
          var baseCountry = t.originalCountry || t.owner;
          var list = regMap[baseCountry];
          if (!list || list.length === 0) {
            t.regionId = baseCountry + '_MAIN';
            var nat = WW.NATIONS[baseCountry];
            t.regionName = nat ? nat.capital.name : baseCountry;
            continue;
          }
          var ll = WW.gridToLonLat(x, y);
          var best = list[0];
          var bestDist = Infinity;
          for (var k = 0; k < list.length; k++) {
            var reg = list[k];
            var dlon = ll.lon - reg.lon;
            var dlat = (ll.lat - reg.lat) * 1.35;
            var d2 = dlon * dlon + dlat * dlat;
            if (d2 < bestDist) {
              bestDist = d2;
              best = reg;
            }
          }
          t.regionId = best.id;
          t.regionName = best.name;
        }
      }
    },

    computeRegionCenters: function (tiles) {
      var buckets = {};
      for (var i = 0; i < tiles.length; i++) {
        var t = tiles[i];
        if (!t.isLand || !t.regionId) continue;
        var b = buckets[t.regionId];
        if (!b) {
          b = {
            regionId: t.regionId,
            name: t.regionName || t.regionId,
            owner: t.owner,
            sumX: 0,
            sumY: 0,
            refX: t.x,
            count: 0
          };
          buckets[t.regionId] = b;
        }
        // Unwrap relative to refX so Pacific-spanning regions average properly
        var relX = b.refX + WW.wrappedSignedDx(b.refX, t.x);
        b.sumX += relX + 0.5;
        b.sumY += t.y + 0.5;
        b.count += 1;
      }

      var out = [];
      var keys = Object.keys(buckets);
      for (var j = 0; j < keys.length; j++) {
        var k = buckets[keys[j]];
        out.push({
          regionId: k.regionId,
          name: k.name,
          owner: k.owner,
          x: WW.wrapX(Math.floor(k.sumX / k.count)) + ((k.sumX / k.count) % 1),
          y: k.sumY / k.count,
          tileCount: k.count
        });
      }
      return out;
    },

    updateCoastalFlags: function (tiles) {
      var W = WW.GRID_W;
      var H = WW.GRID_H;
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var y = 0; y < H; y++) {
        for (var x = 0; x < W; x++) {
          var t = tiles[y * W + x];
          if (!t.isLand) {
            t.isCoastal = false;
            continue;
          }
          var coastal = false;
          for (var d = 0; d < 4; d++) {
            var ny = y + dirs[d][1];
            if (!WW.inBoundsY(ny)) continue;
            var nx = WW.wrapX(x + dirs[d][0]);
            if (!tiles[ny * W + nx].isLand) {
              coastal = true;
              break;
            }
          }
          t.isCoastal = coastal;
        }
      }
    },

    getAdjacentOceanTile: function (tiles, x, y) {
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
      for (var d = 0; d < dirs.length; d++) {
        var ny = y + dirs[d][1];
        if (!WW.inBoundsY(ny)) continue;
        var nx = WW.wrapX(x + dirs[d][0]);
        var t = tiles[ny * WW.GRID_W + nx];
        if (!t.isLand) return t;
      }
      return null;
    },

    getCountryTiles: function (tiles, countryId) {
      var res = [];
      for (var i = 0; i < tiles.length; i++) {
        if (tiles[i].owner === countryId) res.push(tiles[i]);
      }
      return res;
    }
  };
})(window.WW = window.WW || {});
