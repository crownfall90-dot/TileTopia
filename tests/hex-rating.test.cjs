const { gameSource } = require('../scripts/compose-page.cjs');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('Classic 2.0 cups go to their own board, the others stay on the main one', () => {
  const h = gameSource();
  assert.match(h, /const hexRated = !!\(gameRules && gameRules\.mode === 'hex'\);/);
  assert.match(h, /if \(rated && hexRated\) \{ PROG\.hcups = \(PROG\.hcups \|\| 0\) \+ cups; syncRating\(false, 'hex'\); \}/);
  assert.match(h, /else if \(rated\) \{ PROG\.cups \+= cups; syncRating\(\); \}/);
  assert.match(h, /const uid = fbAuth\.uid;\s*const r = await fetch\(`\$\{FB\.dbUrl\}\/\$\{hex \? 'leaders_hex' : 'leaders'\}\/\$\{uid\}\.json/);
  assert.match(h, /\$\{hexBoard \? 'leaders_hex' : 'leaders'\}\.json\?auth=/);
  assert.match(h, /id="topBoardHex">Классика 2\.0</);
});

test('the progress road counts the cups of both ratings', () => {
  const h = gameSource();
  assert.strictEqual((h.match(/myCups = \(PROG\.cups \|\| 0\) \+ \(PROG\.hcups \|\| 0\)/g) || []).length, 3);
});

test('database rules have the same checks for the Classic 2.0 board', () => {
  const r = JSON.parse(read('docs/firebase-rules.json')).rules;
  assert.ok(r.leaders_hex, 'leaders_hex rules exist');
  assert.strictEqual(r.leaders_hex.$uid['.validate'], r.leaders.$uid['.validate']);
  assert.strictEqual(r.leaders_hex.$uid['.write'], r.leaders.$uid['.write']);
  assert.deepStrictEqual(r.leaders_hex['.indexOn'], ['r']);
});
