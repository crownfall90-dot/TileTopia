const test = require('node:test');
const assert = require('node:assert/strict');

test('worldObjects renders 2.5D terrain props and object-only SVGs', async () => {
  const { renderTerrainPropsSvg, renderWorldObjectSvg } = await import('../src/render/worldObjects.js');

  const forestSvg = renderTerrainPropsSvg('forest', 1);
  assert.ok(forestSvg.includes('<polygon'));

  const mountainSvg = renderTerrainPropsSvg('mountain', 0);
  assert.ok(mountainSvg.includes('<polygon'));

  const riverSvg = renderTerrainPropsSvg('river', 0);
  assert.ok(riverSvg.includes('wwater'));

  const cityObj = renderWorldObjectSvg('capRS', 0, false);
  assert.ok(cityObj.includes('wobj-town'));
  assert.ok(cityObj.includes('stroke="#c9a976"'));

  const mineObj = renderWorldObjectSvg('rMine', 0, false);
  assert.ok(mineObj.includes('wobj-mine'));

  const bridgeObj = renderWorldObjectSvg('wBr', 0, true);
  assert.ok(bridgeObj.includes('wobj-bridge'));
});

test('wasmLoader returns null gracefully when wasm artifact is absent', async () => {
  const { loadTiletopiaWasm, decodeBase64Bytes } = await import('../src/engine/wasmLoader.js');
  const bytes = decodeBase64Bytes('AQID');
  assert.deepEqual([...bytes], [1, 2, 3]);

  const mod = await loadTiletopiaWasm({ glueUrl: './nonexistent-wasm-glue.js' });
  assert.equal(mod, null);
});
