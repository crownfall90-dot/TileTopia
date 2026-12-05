const test = require('node:test');
const assert = require('node:assert/strict');

test('hybridEngine falls back transparently to JS world engine', async () => {
  const hybrid = await import('../src/engine/hybridEngine.js');
  hybrid.resetHybridEngineForTest();

  const res = await hybrid.initHybridEngine(async () => {
    throw new Error('no wasm asset');
  });
  assert.equal(res.backend, 'js');
  assert.equal(hybrid.getHybridBackend(), 'js');

  assert.equal(hybrid.worldSizeForDeck(30), 7);
  assert.equal(hybrid.worldSizeForDeck(50), 9);
  assert.equal(hybrid.worldSizeForDeck(72), 13);

  const world = hybrid.generateWorld({ locId: 'village', size: 9, seed: 12345 });
  assert.equal(world.size, 9);
  assert.equal(world.cells.get('0,0').biome, 'meadow');

  assert.equal(hybrid.canPlaceOnTerrain({ biome: 'mountain' }, { roadEdges: 1, cityEdges: 0, fort: false }).ok, false);
  assert.equal(hybrid.canPlaceOnTerrain({ biome: 'meadow' }, { roadEdges: 1, cityEdges: 0, fort: false }).ok, true);
  assert.equal(hybrid.terrainScoreBonus(world, 0, 0, { roadEdges: 1, cityEdges: 0, fort: false }) >= 0, true);
});

test('hybridEngine delegates to WASM exports when loaded', async () => {
  const hybrid = await import('../src/engine/hybridEngine.js');
  hybrid.resetHybridEngineForTest();

  const mockWasm = {
    world_size_for_deck: (n) => (n > 20 ? 11 : 7),
    generate_world_json: (biome, _len, seed) => JSON.stringify({
      size: 9,
      half: 4,
      biome,
      seed,
      cells: { '0,0': { terrain: 'meadow', height: 0 } },
      objects: [],
    }),
    can_place_on_terrain: (type, terrain) => type === 'mine' && terrain === 'mountain',
    terrain_score_bonus: () => 5,
  };

  const res = await hybrid.initHybridEngine(async () => mockWasm);
  assert.equal(res.backend, 'rust-wasm');
  assert.equal(hybrid.worldSizeForDeck(25), 11);
  assert.equal(hybrid.canPlaceOnTerrain({ biome: 'mountain' }, 'mine').ok, true);
  assert.equal(hybrid.canPlaceOnTerrain({ biome: 'meadow' }, 'road').ok, false);

  const w = hybrid.generateWorld({ locId: 'desert', size: 9, seed: 777 });
  assert.equal(w.locId, 'desert');
  assert.equal(w.cells.get('0,0').biome, 'meadow');
  assert.equal(hybrid.terrainScoreBonus(w, 0, 0, 'forest'), 5);

  hybrid.resetHybridEngineForTest();
});
