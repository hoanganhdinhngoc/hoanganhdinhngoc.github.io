(function (WW) {
  'use strict';

  var bboxesReady = false;

  function ensureBBoxes() {
    if (bboxesReady) return;
    var polys = WW.WORLD_POLYGONS || [];
    for (var i = 0; i < polys.length; i++) {
      var pts = polys[i].poly;
      var minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
      for (var j = 0; j < pts.length; j++) {
        if (pts[j][0] < minLon) minLon = pts[j][0];
        if (pts[j][0] > maxLon) maxLon = pts[j][0];
        if (pts[j][1] < minLat) minLat = pts[j][1];
        if (pts[j][1] > maxLat) maxLat = pts[j][1];
      }
      polys[i]._bbox = [minLon, maxLon, minLat, maxLat];
    }
    bboxesReady = true;
  }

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

  function sampleLonLatOwnerBiome(lon, lat) {
    ensureBBoxes();
    var owner = null;
    var biome = WW.TERRAIN.OCEAN;
    var polys = WW.WORLD_POLYGONS;
    for (var p = 0; p < polys.length; p++) {
      var layer = polys[p];
      var bb = layer._bbox;
      if (lon < bb[0] || lon > bb[1] || lat < bb[2] || lat > bb[3]) continue;
      if (pointInPoly(lon, lat, layer.poly)) {
        owner = layer.owner;
        biome = layer.biome;
      }
    }
    return { owner: owner, biome: biome };
  }

  function organicRegionPick(baseCountry, lon, lat) {
    var regMap = WW.COUNTRY_REGIONS || {};
    var list = regMap[baseCountry];
    if (!list || list.length === 0) {
      var nat = WW.NATIONS[baseCountry];
      return {
        id: baseCountry + '_MAIN',
        name: nat ? nat.capital.name : baseCountry
      };
    }
    // Gentle deterministic geographic warp so internal territory borders curve naturally
    var wLon = lon + Math.sin(lat * 0.42 + lon * 0.17) * 1.15;
    var wLat = lat + Math.cos(lon * 0.31 - lat * 0.21) * 0.95;
    var best = list[0];
    var bestDist = Infinity;
    for (var k = 0; k < list.length; k++) {
      var reg = list[k];
      var dlon = wLon - reg.lon;
      var dlat = (wLat - reg.lat) * 1.32;
      var d2 = dlon * dlon + dlat * dlat;
      if (d2 < bestDist) {
        bestDist = d2;
        best = reg;
      }
    }
    return best;
  }

  WW.MapGenerator = {
    generateTiles: function () {
      var W = WW.GRID_W;
      var H = WW.GRID_H;
      var tiles = new Array(W * H);

      for (var y = 0; y < H; y++) {
        for (var x = 0; x < W; x++) {
          var ll = WW.gridToLonLat(x, y);
          var hit = sampleLonLatOwnerBiome(ll.lon, ll.lat);
          var owner = hit.owner;
          var biome = hit.biome;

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
            elevation: 0.0,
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
          for (var r = 1; r <= 4 && !found; r++) {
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
          var ll = WW.gridToLonLat(x, y);
          var reg = organicRegionPick(baseCountry, ll.lon, ll.lat);
          t.regionId = reg.id;
          t.regionName = reg.name;
        }
      }
    },

    // 2x Super-Sampled Continuous Border Field (448x224) synchronized with live tile ownership
    buildBorderField: function (state) {
      var W = WW.GRID_W;
      var H = WW.GRID_H;
      var subW = W * 2;
      var subH = H * 2;
      var total = subW * subH;
      var owners = new Array(total);
      var regions = new Array(total);
      var isLand = new Uint8Array(total);
      var b = WW.MAP_BOUNDS;
      var tiles = state.tiles;

      // Track annexation ownership per original country if country lost all original tiles
      var annexFallback = {};
      var cKeys = Object.keys(state.countries || {});
      for (var ci = 0; ci < cKeys.length; ci++) {
        var cid = cKeys[ci];
        var cObj = state.countries[cid];
        if (cObj && !cObj.alive && cObj.capitalCoord) {
          var capT = tiles[cObj.capitalCoord.y * W + cObj.capitalCoord.x];
          if (capT && capT.owner) annexFallback[cid] = capT.owner;
        }
      }

      for (var sy = 0; sy < subH; sy++) {
        var lat = b.latMax - ((sy + 0.5) / subH) * (b.latMax - b.latMin);
        var ty = sy >> 1;
        for (var sx = 0; sx < subW; sx++) {
          var lon = b.lonMin + ((sx + 0.5) / subW) * (b.lonMax - b.lonMin);
          var tx = sx >> 1;
          var parentTile = tiles[ty * W + tx];

          var hit = sampleLonLatOwnerBiome(lon, lat);
          var origCountry = hit.owner;
          var liveOwner = null;

          if (origCountry) {
            if (parentTile && parentTile.isLand && parentTile.originalCountry === origCountry) {
              liveOwner = parentTile.owner;
            } else if (annexFallback[origCountry]) {
              liveOwner = annexFallback[origCountry];
            } else {
              liveOwner = origCountry;
            }
          } else if (parentTile && parentTile.isLand && parentTile.isCapital) {
            // Guaranteed capital fallback tile if polygon missed tiny island
            origCountry = parentTile.originalCountry || parentTile.owner;
            liveOwner = parentTile.owner;
          }

          var idx = sy * subW + sx;
          if (liveOwner) {
            isLand[idx] = 1;
            owners[idx] = liveOwner;
            regions[idx] = organicRegionPick(origCountry || liveOwner, lon, lat).id;
          } else {
            isLand[idx] = 0;
            owners[idx] = null;
            regions[idx] = null;
          }
        }
      }

      return {
        subW: subW,
        subH: subH,
        owners: owners,
        regions: regions,
        isLand: isLand
      };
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
