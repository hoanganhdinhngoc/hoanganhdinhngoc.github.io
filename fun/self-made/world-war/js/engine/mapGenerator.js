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

          var tStats = WW.TERRAIN_STATS[biome] || WW.TERRAIN_STATS.OCEAN;
          // Subtle natural micro-variation for visual depth
          var hash = ((x * 73856093) ^ (y * 19349663)) & 255;
          var elevJitter = owner ? ((hash / 255) - 0.5) * 0.08 : 0.0;

          tiles[y * W + x] = {
            x: x,
            y: y,
            coord: WW.tileCoordLabel(x, y),
            terrain: biome,
            elevation: Math.max(0, tStats.elevation + elevJitter),
            isLand: !!owner,
            isCoastal: false,
            owner: owner,
            originalCountry: owner,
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

        // If the exact projected tile is owned by someone else or water, check immediate 3x3 for owned tile first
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
            // Stamp capital onto its geographic coordinate so no nation is landless
            capTile.isLand = true;
            capTile.owner = nid;
            capTile.originalCountry = nid;
            capTile.terrain = WW.TERRAIN.PLAINS;
            capTile.elevation = WW.TERRAIN_STATS.PLAINS.elevation;
          }
        }
        capTile.isCapital = true;
        if (capTile.terrain === WW.TERRAIN.MOUNTAIN) {
          capTile.terrain = WW.TERRAIN.PLAINS;
          capTile.elevation = WW.TERRAIN_STATS.PLAINS.elevation;
        }
      }

      // Refresh coastal flags
      WW.MapGenerator.updateCoastalFlags(tiles);
      return tiles;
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
