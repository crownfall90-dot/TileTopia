// Procedural world-map generator and terrain rules for location-based matches.
// Reuses the deterministic seeded RNG from ./rng.js so every client generates the exact same map from one seed.
import { rng, hash } from './rng.js';
import { TYPES } from './tiles.js';

/** Biome rule definitions shared across locations. */
export const BIOME_RULES = {
  // Village (default)
  meadow: { label: 'Поляна', allowRoad: true, allowTown: true, allowFort: true, maxCityEdges: 4 },
  forest: { label: 'Лес', allowRoad: true, allowTown: true, allowFort: true, maxCityEdges: 2, roadBonus: 1 },
  river: { label: 'Река', allowRoad: true, allowTown: false, allowFort: false, bridgeOnRoad: true, roadBonus: 2 },
  lake: { label: 'Озеро', allowRoad: false, allowTown: false, allowFort: false, blocked: true },
  mountain: { label: 'Горы', allowRoad: false, allowTown: false, allowFort: false, blocked: true, adjFortBonus: 2 },

  // Megapolis (city)
  asphalt: { label: 'Проспект', allowRoad: true, allowTown: true, allowFort: true, maxCityEdges: 4 },
  park: { label: 'Парк', allowRoad: true, allowTown: true, allowFort: true, maxCityEdges: 2, adjTownBonus: 1 },
  canal: { label: 'Канал', allowRoad: true, allowTown: false, allowFort: false, bridgeOnRoad: true, roadBonus: 2 },
  plaza: { label: 'Водоём', allowRoad: false, allowTown: false, allowFort: false, blocked: true },
  skyblock: { label: 'Небоскрёб', allowRoad: false, allowTown: false, allowFort: false, blocked: true, adjFortBonus: 2 },

  // Siberia
  snow: { label: 'Снежная равнина', allowRoad: true, allowTown: true, allowFort: true, maxCityEdges: 4 },
  taiga: { label: 'Тайга', allowRoad: true, allowTown: true, allowFort: true, maxCityEdges: 2, roadBonus: 1 },
  ice_river: { label: 'Замёрзшая река', allowRoad: true, allowTown: false, allowFort: false, roadBonus: 1 },
  ice_hole: { label: 'Полынья', allowRoad: false, allowTown: false, allowFort: false, blocked: true },
  peak: { label: 'Снежный пик', allowRoad: false, allowTown: false, allowFort: false, blocked: true, adjFortBonus: 2 },

  // Jungle
  clearing: { label: 'Расчистка', allowRoad: true, allowTown: true, allowFort: true, maxCityEdges: 4 },
  rainforest: { label: 'Джунгли', allowRoad: true, allowTown: true, allowFort: true, maxCityEdges: 2, roadBonus: 1 },
  jungle_river: { label: 'Река джунглей', allowRoad: true, allowTown: false, allowFort: false, bridgeOnRoad: true, roadBonus: 2 },
  swamp: { label: 'Болото', allowRoad: false, allowTown: false, allowFort: false, blocked: true },
  ruin_rock: { label: 'Скала с руинами', allowRoad: false, allowTown: false, allowFort: false, blocked: true, adjFortBonus: 2 },

  // Desert
  sand: { label: 'Песчаная долина', allowRoad: true, allowTown: true, allowFort: true, maxCityEdges: 4 },
  oasis: { label: 'Оазис', allowRoad: true, allowTown: true, allowFort: true, maxCityEdges: 2, adjTownBonus: 2 },
  canyon: { label: 'Каньон', allowRoad: true, allowTown: false, allowFort: false, bridgeOnRoad: true, roadBonus: 2 },
  quicksand: { label: 'Зыбучие пески', allowRoad: false, allowTown: false, allowFort: false, blocked: true },
  dune: { label: 'Высокий бархан', allowRoad: false, allowTown: false, allowFort: false, blocked: true, adjFortBonus: 2 },
};

/** Location presets mapping each world theme to its biome palette and generation weights. */
export const LOCATION_PRESETS = {
  village: {
    id: 'village',
    name: 'Деревня',
    biomes: { base: 'meadow', nature: 'forest', stream: 'river', water: 'lake', highland: 'mountain' },
    highlandClusters: 3,
    natureSeeds: 5,
    lakeSize: 3,
  },
  city: {
    id: 'city',
    name: 'Мегаполис',
    biomes: { base: 'asphalt', nature: 'park', stream: 'canal', water: 'plaza', highland: 'skyblock' },
    highlandClusters: 3,
    natureSeeds: 4,
    lakeSize: 2,
  },
  siberia: {
    id: 'siberia',
    name: 'Сибирь',
    biomes: { base: 'snow', nature: 'taiga', stream: 'ice_river', water: 'ice_hole', highland: 'peak' },
    highlandClusters: 4,
    natureSeeds: 5,
    lakeSize: 2,
  },
  jungle: {
    id: 'jungle',
    name: 'Джунгли',
    biomes: { base: 'clearing', nature: 'rainforest', stream: 'jungle_river', water: 'swamp', highland: 'ruin_rock' },
    highlandClusters: 3,
    natureSeeds: 6,
    lakeSize: 3,
  },
  desert: {
    id: 'desert',
    name: 'Пустыня',
    biomes: { base: 'sand', nature: 'oasis', stream: 'canyon', water: 'quicksand', highland: 'dune' },
    highlandClusters: 4,
    natureSeeds: 3,
    lakeSize: 2,
  },
};

const KEY = (x, y) => `${x},${y}`;
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

function inBounds(x, y, half) {
  return x >= -half && x <= half && y >= -half && y <= half;
}

function isCenterSafe(x, y) {
  return Math.abs(x) <= 1 && Math.abs(y) <= 1;
}

function buildMapOnce(seedNum, preset, size) {
  const rnd = rng(seedNum);
  const half = Math.floor(size / 2);
  const b = preset.biomes;
  const cells = new Map();

  for (let y = -half; y <= half; y++) {
    for (let x = -half; x <= half; x++) {
      cells.set(KEY(x, y), { x, y, biome: b.base });
    }
  }

  // 1. Mountain / highland clusters away from the center 3x3
  for (let c = 0; c < preset.highlandClusters; c++) {
    let sx = Math.floor(rnd() * size) - half;
    let sy = Math.floor(rnd() * size) - half;
    if (isCenterSafe(sx, sy)) {
      sx = sx >= 0 ? half - 1 : -half + 1;
      sy = sy >= 0 ? half - 1 : -half + 1;
    }
    const clusterLen = 2 + Math.floor(rnd() * 3);
    for (let step = 0; step < clusterLen; step++) {
      if (inBounds(sx, sy, half) && !isCenterSafe(sx, sy)) {
        cells.get(KEY(sx, sy)).biome = b.highland;
      }
      const [dx, dy] = DIRS[Math.floor(rnd() * 4)];
      sx += dx;
      sy += dy;
    }
  }

  // 2. Continuous stream / river from one edge to the opposite edge (avoiding center 0,0)
  const horizontal = rnd() < 0.5;
  let rx = horizontal ? -half : (rnd() < 0.5 ? -2 : 2);
  let ry = horizontal ? (rnd() < 0.5 ? -2 : 2) : -half;
  const maxSteps = size * 3;
  for (let i = 0; i < maxSteps; i++) {
    if (!inBounds(rx, ry, half)) break;
    if (!isCenterSafe(rx, ry)) {
      cells.get(KEY(rx, ry)).biome = b.stream;
    }
    if (horizontal) {
      if (rx >= half) break;
      const moveCross = rnd() < 0.35;
      if (moveCross) {
        const ny = ry + (rnd() < 0.5 ? -1 : 1);
        if (inBounds(rx, ny, half) && !isCenterSafe(rx, ny)) ry = ny;
        else rx += 1;
      } else {
        rx += 1;
      }
    } else {
      if (ry >= half) break;
      const moveCross = rnd() < 0.35;
      if (moveCross) {
        const nx = rx + (rnd() < 0.5 ? -1 : 1);
        if (inBounds(nx, ry, half) && !isCenterSafe(nx, ry)) rx = nx;
        else ry += 1;
      } else {
        ry += 1;
      }
    }
  }

  // 3. Small lake / pond / oasis water cluster away from center
  let lx = (rnd() < 0.5 ? -1 : 1) * (2 + Math.floor(rnd() * Math.max(1, half - 1)));
  let ly = (rnd() < 0.5 ? -1 : 1) * (2 + Math.floor(rnd() * Math.max(1, half - 1)));
  for (let i = 0; i < preset.lakeSize; i++) {
    if (inBounds(lx, ly, half) && !isCenterSafe(lx, ly)) {
      cells.get(KEY(lx, ly)).biome = b.water;
    }
    const [dx, dy] = DIRS[Math.floor(rnd() * 4)];
    lx += dx;
    ly += dy;
  }

  // 4. Nature / forest / park / oasis clusters
  for (let n = 0; n < preset.natureSeeds; n++) {
    let nx = Math.floor(rnd() * size) - half;
    let ny = Math.floor(rnd() * size) - half;
    const count = 2 + Math.floor(rnd() * 4);
    for (let k = 0; k < count; k++) {
      if (inBounds(nx, ny, half) && !isCenterSafe(nx, ny)) {
        const cell = cells.get(KEY(nx, ny));
        if (cell.biome === b.base) cell.biome = b.nature;
      }
      const [dx, dy] = DIRS[Math.floor(rnd() * 4)];
      nx += dx;
      ny += dy;
    }
  }

  // Guarantee center (0,0) and its 4 orthogonal neighbors are clean base terrain
  cells.get(KEY(0, 0)).biome = b.base;
  for (const [dx, dy] of DIRS) {
    const nb = cells.get(KEY(dx, dy));
    if (nb) nb.biome = b.base;
  }

  // Flood-fill connectivity check over buildable cells (!rule.blocked)
  const visited = new Set([KEY(0, 0)]);
  const queue = [[0, 0]];
  let head = 0;
  while (head < queue.length) {
    const [cx, cy] = queue[head++];
    for (const [dx, dy] of DIRS) {
      const k = KEY(cx + dx, cy + dy);
      if (visited.has(k)) continue;
      const cell = cells.get(k);
      if (!cell) continue;
      const rule = BIOME_RULES[cell.biome];
      if (!rule || rule.blocked) continue;
      visited.add(k);
      queue.push([cx + dx, cy + dy]);
    }
  }

  const total = size * size;
  const stats = {};
  for (const cell of cells.values()) {
    stats[cell.biome] = (stats[cell.biome] || 0) + 1;
  }

  return {
    cells,
    reachableCount: visited.size,
    reachableRatio: visited.size / total,
    stats,
  };
}

/** Returns an odd grid size (7x7, 9x9, 13x13) adapted to the match deck size. */
export function worldSizeForDeck(deckCount = 50) {
  const n = +deckCount || 50;
  if (n <= 35) return 7;
  if (n <= 65) return 9;
  return 13;
}

/**
 * Generates a deterministic, connectivity-validated world map for a match.
 * @param {{ seed?: string|number, locId?: string, size?: number }} opts
 */
export function generateWorld({ seed = 'tiletopia', locId = 'village', size = 9 } = {}) {
  const preset = LOCATION_PRESETS[locId] || LOCATION_PRESETS.village;
  const oddSize = Math.max(7, size % 2 === 0 ? size + 1 : size);
  const baseSeed = typeof seed === 'number' ? (seed | 0) : hash(String(seed));

  let best = null;
  let usedSeed = baseSeed;
  for (let attempt = 0; attempt < 16; attempt++) {
    const candidateSeed = (baseSeed + attempt * 7919) | 0;
    const built = buildMapOnce(candidateSeed, preset, oddSize);
    if (!best || built.reachableRatio > best.reachableRatio) {
      best = built;
      usedSeed = candidateSeed;
    }
    if (built.reachableRatio >= 0.6) break;
  }

  return {
    locId: preset.id,
    size: oddSize,
    half: Math.floor(oddSize / 2),
    seed: String(seed),
    usedSeed,
    center: { x: 0, y: 0 },
    cells: best.cells,
    reachableRatio: best.reachableRatio,
    stats: best.stats,
  };
}

/** Extracts tile object characteristics from a card type id (or explicit descriptor). */
export function inspectTileFeatures(typeOrFeatures) {
  if (typeOrFeatures && typeof typeOrFeatures === 'object') return typeOrFeatures;
  const t = TYPES[typeOrFeatures];
  if (!t) return { cityEdges: 0, roadEdges: 0, fort: false };
  const edges = [...(t.e || 'ffff')];
  return {
    cityEdges: edges.filter(c => c === 'c').length,
    roadEdges: edges.filter(c => c === 'r').length,
    fort: Boolean(t.fort),
  };
}

/**
 * Checks whether an object/tile can be placed on a given terrain cell.
 * Returns { ok: boolean, asBridge?: boolean, reason?: string }.
 */
export function canPlaceOnTerrain(cell, typeOrFeatures) {
  if (!cell) return { ok: false, reason: 'out_of_bounds' };
  const rule = BIOME_RULES[cell.biome];
  if (!rule || rule.blocked) return { ok: false, reason: 'blocked_terrain' };

  const f = inspectTileFeatures(typeOrFeatures);
  if (f.fort && !rule.allowFort) return { ok: false, reason: 'no_fort_on_terrain' };
  if (f.cityEdges > 0) {
    if (!rule.allowTown) return { ok: false, reason: 'no_town_on_terrain' };
    if (rule.maxCityEdges != null && f.cityEdges > rule.maxCityEdges) {
      return { ok: false, reason: 'town_too_large_for_terrain' };
    }
  }
  if (f.roadEdges > 0 && !rule.allowRoad) return { ok: false, reason: 'no_road_on_terrain' };

  return {
    ok: true,
    asBridge: Boolean(rule.bridgeOnRoad && f.roadEdges > 0),
  };
}

/**
 * Computes tactical terrain bonus points for placing an object at (x, y).
 */
export function terrainScoreBonus(world, x, y, typeOrFeatures) {
  if (!world || !world.cells) return 0;
  const cell = world.cells.get(KEY(x, y));
  if (!cell) return 0;
  const rule = BIOME_RULES[cell.biome];
  if (!rule) return 0;

  const f = inspectTileFeatures(typeOrFeatures);
  let bonus = 0;
  if (f.roadEdges > 0 && rule.roadBonus) bonus += rule.roadBonus;

  for (const [dx, dy] of DIRS) {
    const nb = world.cells.get(KEY(x + dx, y + dy));
    if (!nb) continue;
    const nbRule = BIOME_RULES[nb.biome];
    if (!nbRule) continue;
    if (f.fort && nbRule.adjFortBonus) bonus += nbRule.adjFortBonus;
    if (f.cityEdges > 0 && nbRule.adjTownBonus) bonus += nbRule.adjTownBonus;
  }
  return bonus;
}
