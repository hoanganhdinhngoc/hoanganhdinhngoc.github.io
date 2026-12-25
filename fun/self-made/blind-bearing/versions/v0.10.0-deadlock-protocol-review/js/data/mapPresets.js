(function (BB) {
  'use strict';

  BB.MAP_PRESET_ORDER = [
    'ARCHIPELAGO_CLASSIC',
    'OPEN_OCEAN',
    'TWIN_CORNERS',
    'SPARSE_OUTPOSTS',
    'DENSE_ATOLLS',
    'STRAIT_CHOKEPOINT',
    'CENTRAL_VOLCANO',
    'TWIN_BARRIERS',
    'CORRIDOR_FJORD',
    'RING_ATOLL',
    'COASTAL_SHELF',
    'FOUR_QUADRANTS',
    'SHATTERED_ISLES',
    'FOG_BANK_BASIN',
    'TYPHOON_ALLEY',
    'DIAGONAL_CHAIN'
  ];

  BB.MAP_PRESETS = {
    ARCHIPELAGO_CLASSIC: { id: 'ARCHIPELAGO_CLASSIC', nameKey: 'map_ARCHIPELAGO_CLASSIC_name', descKey: 'map_ARCHIPELAGO_CLASSIC_desc', fogCount: 7, stormCount: 3, deadlockKind: 'ISLAND_COAST' },
    OPEN_OCEAN:          { id: 'OPEN_OCEAN',          nameKey: 'map_OPEN_OCEAN_name',          descKey: 'map_OPEN_OCEAN_desc',          fogCount: 6, stormCount: 3, deadlockKind: 'SEA_BASIN' },
    TWIN_CORNERS:        { id: 'TWIN_CORNERS',        nameKey: 'map_TWIN_CORNERS_name',        descKey: 'map_TWIN_CORNERS_desc',        fogCount: 5, stormCount: 2, deadlockKind: 'SEA_BASIN' },
    SPARSE_OUTPOSTS:     { id: 'SPARSE_OUTPOSTS',     nameKey: 'map_SPARSE_OUTPOSTS_name',     descKey: 'map_SPARSE_OUTPOSTS_desc',     fogCount: 6, stormCount: 2, deadlockKind: 'SEA_BASIN' },
    DENSE_ATOLLS:        { id: 'DENSE_ATOLLS',        nameKey: 'map_DENSE_ATOLLS_name',        descKey: 'map_DENSE_ATOLLS_desc',        fogCount: 6, stormCount: 3, deadlockKind: 'ISLAND_COAST' },
    STRAIT_CHOKEPOINT:   { id: 'STRAIT_CHOKEPOINT',   nameKey: 'map_STRAIT_CHOKEPOINT_name',   descKey: 'map_STRAIT_CHOKEPOINT_desc',   fogCount: 5, stormCount: 3, deadlockKind: 'STRAIT_CORRIDOR' },
    CENTRAL_VOLCANO:     { id: 'CENTRAL_VOLCANO',     nameKey: 'map_CENTRAL_VOLCANO_name',     descKey: 'map_CENTRAL_VOLCANO_desc',     fogCount: 6, stormCount: 4, deadlockKind: 'ISLAND_COAST' },
    TWIN_BARRIERS:       { id: 'TWIN_BARRIERS',       nameKey: 'map_TWIN_BARRIERS_name',       descKey: 'map_TWIN_BARRIERS_desc',       fogCount: 6, stormCount: 3, deadlockKind: 'STRAIT_CORRIDOR' },
    CORRIDOR_FJORD:      { id: 'CORRIDOR_FJORD',      nameKey: 'map_CORRIDOR_FJORD_name',      descKey: 'map_CORRIDOR_FJORD_desc',      fogCount: 7, stormCount: 3, deadlockKind: 'STRAIT_CORRIDOR' },
    RING_ATOLL:          { id: 'RING_ATOLL',          nameKey: 'map_RING_ATOLL_name',          descKey: 'map_RING_ATOLL_desc',          fogCount: 5, stormCount: 2, deadlockKind: 'ISLAND_COAST' },
    COASTAL_SHELF:       { id: 'COASTAL_SHELF',       nameKey: 'map_COASTAL_SHELF_name',       descKey: 'map_COASTAL_SHELF_desc',       fogCount: 6, stormCount: 3, deadlockKind: 'ISLAND_COAST' },
    FOUR_QUADRANTS:      { id: 'FOUR_QUADRANTS',      nameKey: 'map_FOUR_QUADRANTS_name',      descKey: 'map_FOUR_QUADRANTS_desc',      fogCount: 6, stormCount: 3, deadlockKind: 'SEA_BASIN' },
    SHATTERED_ISLES:     { id: 'SHATTERED_ISLES',     nameKey: 'map_SHATTERED_ISLES_name',     descKey: 'map_SHATTERED_ISLES_desc',     fogCount: 5, stormCount: 3, deadlockKind: 'ISLAND_COAST' },
    FOG_BANK_BASIN:      { id: 'FOG_BANK_BASIN',      nameKey: 'map_FOG_BANK_BASIN_name',      descKey: 'map_FOG_BANK_BASIN_desc',      fogCount: 14, stormCount: 2, deadlockKind: 'SEA_BASIN' },
    TYPHOON_ALLEY:       { id: 'TYPHOON_ALLEY',       nameKey: 'map_TYPHOON_ALLEY_name',       descKey: 'map_TYPHOON_ALLEY_desc',       fogCount: 5, stormCount: 9, deadlockKind: 'SEA_BASIN' },
    DIAGONAL_CHAIN:      { id: 'DIAGONAL_CHAIN',      nameKey: 'map_DIAGONAL_CHAIN_name',      descKey: 'map_DIAGONAL_CHAIN_desc',      fogCount: 6, stormCount: 3, deadlockKind: 'ISLAND_COAST' }
  };
})(window.BB = window.BB || {});
