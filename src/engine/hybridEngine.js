// Hybrid Rust/WASM <-> JS engine bridge with transparent JS fallback.
import * as worldFallback from './world.js';

let wasmModule = null;
let loadAttempted = false;
let backendName = 'js';

/**
 * Attempts to initialize the compiled Rust/WASM core if present.
 * Never throws: falls back to the JS engine when WASM is unavailable or not yet built.
 */
export async function initHybridEngine(loader) {
  if (wasmModule) return { backend: backendName, wasm: wasmModule };
  if (loadAttempted) return { backend: backendName, wasm: null };
  loadAttempted = true;

  if (typeof WebAssembly !== 'object') {
    backendName = 'js';
    return { backend: backendName, wasm: null };
  }

  try {
    const mod = typeof loader === 'function' ? await loader() : null;
    if (mod && typeof mod.generate_world_json === 'function') {
      wasmModule = mod;
      backendName = 'rust-wasm';
    }
  } catch {
    backendName = 'js';
  }
  return { backend: backendName, wasm: wasmModule };
}

export function getHybridBackend() {
  return backendName;
}

export function resetHybridEngineForTest() {
  wasmModule = null;
  loadAttempted = false;
  backendName = 'js';
}

export function worldSizeForDeck(deckCount = 50) {
  if (wasmModule && typeof wasmModule.world_size_for_deck === 'function') {
    return wasmModule.world_size_for_deck(+deckCount || 50);
  }
  return worldFallback.worldSizeForDeck(deckCount);
}

export function generateWorld(opts = {}) {
  const { seed = 'tiletopia', locId = 'village', size = 9 } = opts || {};
  if (wasmModule && typeof wasmModule.generate_world_json === 'function') {
    try {
      const deckApprox = size <= 7 ? 30 : size <= 9 ? 50 : 72;
      const numericSeed = typeof seed === 'number' ? (seed >>> 0) : 12345;
      const parsed = JSON.parse(wasmModule.generate_world_json(String(locId), deckApprox, numericSeed));
      if (parsed && parsed.cells) {
        const cellMap = parsed.cells instanceof Map
          ? parsed.cells
          : new Map(Object.entries(parsed.cells).map(([k, v]) => {
              const [x, y] = k.split(',').map(Number);
              return [k, { x, y, biome: v.terrain || v.biome || 'meadow', height: v.height || 0 }];
            }));
        return {
          locId: parsed.biome || locId,
          size: parsed.size || size,
          half: parsed.half ?? Math.floor((parsed.size || size) / 2),
          seed: String(seed),
          center: { x: 0, y: 0 },
          cells: cellMap,
          objects: parsed.objects || [],
        };
      }
    } catch {
      // Fall through to JS engine
    }
  }
  return worldFallback.generateWorld(opts);
}

export function canPlaceOnTerrain(cell, typeOrFeatures) {
  if (wasmModule && typeof wasmModule.can_place_on_terrain === 'function') {
    const typeId = typeof typeOrFeatures === 'string' ? typeOrFeatures : (typeOrFeatures?.type || 'road');
    const terrain = cell?.biome || cell?.terrain || 'meadow';
    return { ok: Boolean(wasmModule.can_place_on_terrain(String(typeId), String(terrain))) };
  }
  return worldFallback.canPlaceOnTerrain(cell, typeOrFeatures);
}

export function terrainScoreBonus(world, x, y, typeOrFeatures) {
  if (wasmModule && typeof wasmModule.terrain_score_bonus === 'function') {
    const cell = world?.cells?.get ? world.cells.get(`${x},${y}`) : world?.cells?.[`${x},${y}`];
    const terrain = cell?.biome || cell?.terrain || 'meadow';
    const typeId = typeof typeOrFeatures === 'string' ? typeOrFeatures : (typeOrFeatures?.type || 'road');
    return wasmModule.terrain_score_bonus(String(typeId), String(terrain)) | 0;
  }
  return worldFallback.terrainScoreBonus(world, x, y, typeOrFeatures);
}
