const test = require('node:test');
const assert = require('node:assert/strict');

test('engine/world: generates deterministic, connected maps across all 5 locations', async () => {
  const { generateWorld, LOCATION_PRESETS } = await import('../src/engine/world.js');

  for (const locId of Object.keys(LOCATION_PRESETS)) {
    const a = generateWorld({ seed: 'alpha-42', locId, size: 9 });
    const b = generateWorld({ seed: 'alpha-42', locId, size: 9 });
    assert.equal(a.usedSeed, b.usedSeed, `${locId} deterministic seed`);
    assert.deepEqual([...a.cells.entries()], [...b.cells.entries()], `${locId} identical cells`);

    for (let i = 0; i < 15; i++) {
      const w = generateWorld({ seed: `${locId}-seed-${i}`, locId, size: 9 });
      assert.equal(w.cells.get('0,0').biome, LOCATION_PRESETS[locId].biomes.base, `${locId} center is base terrain`);
      assert.ok(w.reachableRatio >= 0.6, `${locId} seed ${i} reachableRatio ${w.reachableRatio} >= 0.6`);
    }
  }
});

test('engine/world: enforces terrain placement rules and computes tactical bonuses', async () => {
  const { generateWorld, canPlaceOnTerrain, terrainScoreBonus } = await import('../src/engine/world.js');

  assert.equal(canPlaceOnTerrain({ biome: 'mountain' }, 'cap').ok, false, 'no town on mountain');
  assert.equal(canPlaceOnTerrain({ biome: 'mountain' }, 'rS').ok, false, 'no road on mountain');
  assert.equal(canPlaceOnTerrain({ biome: 'lake' }, 'fort').ok, false, 'no fort on lake');

  const riverRoad = canPlaceOnTerrain({ biome: 'river' }, 'rS');
  assert.equal(riverRoad.ok, true, 'road allowed on river');
  assert.equal(riverRoad.asBridge, true, 'road on river becomes bridge');
  assert.equal(canPlaceOnTerrain({ biome: 'river' }, 'cap').ok, false, 'no town on river');

  assert.equal(canPlaceOnTerrain({ biome: 'forest' }, 'cap').ok, true, 'small 1-edge town allowed in forest');
  assert.equal(canPlaceOnTerrain({ biome: 'forest' }, 'c3').ok, false, 'large 3-edge city blocked in forest');

  const w = generateWorld({ seed: 'bonus-test', locId: 'village', size: 9 });
  w.cells.set('1,0', { x: 1, y: 0, biome: 'mountain' });
  w.cells.set('2,0', { x: 2, y: 0, biome: 'river' });
  assert.equal(terrainScoreBonus(w, 0, 0, 'fort'), 2, 'fort next to mountain gets +2 bonus');
  assert.equal(terrainScoreBonus(w, 2, 0, 'rS'), 2, 'bridge over river gets +2 bonus');

  const desert = generateWorld({ seed: 'desert-test', locId: 'desert', size: 9 });
  desert.cells.set('1,0', { x: 1, y: 0, biome: 'oasis' });
  assert.equal(terrainScoreBonus(desert, 0, 0, 'cap'), 2, 'town next to oasis gets +2 bonus');
});

test('engine/board: allMoves filters placements by world terrain map', async () => {
  const { allMoves, hasPlacement, key } = await import('../src/engine/board.js');
  const { generateWorld } = await import('../src/engine/world.js');

  const w = generateWorld({ seed: 'board-filter', locId: 'village', size: 9 });
  w.cells.set('1,0', { x: 1, y: 0, biome: 'mountain' });
  w.cells.set('0,1', { x: 0, y: 1, biome: 'river' });
  w.cells.set('-1,0', { x: -1, y: 0, biome: 'meadow' });
  w.cells.set('0,-1', { x: 0, y: -1, biome: 'meadow' });

  const tiles = new Map([[key(0, 0), { x: 0, y: 0, type: 'r4', r: 0 }]]);
  const roadMoves = allMoves(tiles, 'rS', w);
  assert.ok(!roadMoves.some(m => m.x === 1 && m.y === 0), 'mountain blocks road moves');
  assert.ok(roadMoves.some(m => m.x === 0 && m.y === 1), 'river allows road/bridge moves');

  const townMoves = allMoves(tiles, 'cap', w);
  assert.ok(!townMoves.some(m => m.x === 0 && m.y === 1), 'river blocks town moves');
  assert.equal(hasPlacement(tiles, 'rS', w), true);
});

test('state/catalog: sharedLocIds allows only locations unlocked by all players in room', async () => {
  const { unlockedLocIds, sharedLocIds } = await import('../src/state/catalog.js');

  assert.deepEqual(unlockedLocIds({}), ['village']);
  assert.deepEqual(unlockedLocIds({ locs: ['city', 'siberia'] }), ['village', 'city', 'siberia']);

  const allHaveCity = [
    { owner: 'p1', locs: ['village', 'city'] },
    { owner: 'p2', locs: ['village', 'city', 'jungle'] },
  ];
  assert.deepEqual(sharedLocIds(allHaveCity), ['village', 'city']);

  const oneMissingCity = [
    { owner: 'p1', locs: ['village', 'city'] },
    { owner: 'p2', locs: ['village'] },
  ];
  assert.deepEqual(sharedLocIds(oneMissingCity), ['village']);
});

test('engine/world: adapts map size to deck and bots respect terrain constraints', async () => {
  const { generateWorld, worldSizeForDeck } = await import('../src/engine/world.js');
  const { levelPick } = await import('../src/engine/bots.js');
  const { key } = await import('../src/engine/board.js');

  assert.equal(worldSizeForDeck(30), 7);
  assert.equal(worldSizeForDeck(50), 9);
  assert.equal(worldSizeForDeck(100), 13);

  for (const size of [7, 9, 13]) {
    const w = generateWorld({ seed: `size-${size}`, locId: 'village', size });
    assert.equal(w.size, size);
    assert.ok(w.reachableRatio >= 0.6, `size ${size} reachableRatio ${w.reachableRatio} >= 0.6`);
  }

  const w = generateWorld({ seed: 'bot-terrain', locId: 'village', size: 7 });
  w.cells.set('1,0', { x: 1, y: 0, biome: 'mountain' });
  w.cells.set('-1,0', { x: -1, y: 0, biome: 'lake' });
  w.cells.set('0,1', { x: 0, y: 1, biome: 'mountain' });
  w.cells.set('0,-1', { x: 0, y: -1, biome: 'meadow' });
  const tiles = new Map([[key(0, 0), { x: 0, y: 0, type: 'r4', r: 0 }]]);
  for (const lvl of ['easy', 'normal', 'hard']) {
    const m = levelPick(tiles, [], 'rS', 0, 2, () => 0.5, lvl, null, w);
    assert.deepEqual({ x: m.x, y: m.y }, { x: 0, y: -1 }, `${lvl} bot picks only open meadow cell`);
  }
});
