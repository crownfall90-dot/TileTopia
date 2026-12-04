// Tests for Security & Bug Audit 2026-12: XSS escaping, staging PIN gate, COINS.give args, Firebase rules, CI injection.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('security 2026-12: escapeHtml and safeColor sanitize untrusted values', async () => {
  const {escapeHtml, safeColor} = await import('../src/ui/escape.js');

  assert.equal(escapeHtml(`<img src=x onerror="alert('xss')">&`), '&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(123), '123');

  assert.equal(safeColor('#ff00aa'), '#ff00aa');
  assert.equal(safeColor('#abc'), '#abc');
  assert.equal(safeColor('#11223344'), '#11223344');
  assert.equal(safeColor('red;background:url(javascript:alert(1))'), '#5b6684');
  assert.equal(safeColor('"><img src=x>'), '#5b6684');
});

test('security 2026-12: renderUpdPlayerRowsHtml escapes player name and validates color', async () => {
  const {renderUpdPlayerRowsHtml} = await import('../src/app/update.js');
  const html = renderUpdPlayerRowsHtml([
    {owner: 'u1', human: true, resigned: false, name: '"><img src=x onerror=alert(1)>', col: 'red;" onclick="evil()'}
  ], new Set(['u1']));

  assert.ok(!html.includes('<img'), 'raw <img> must not appear in update pause list');
  assert.ok(html.includes('&lt;img'), 'name must be HTML-escaped');
  assert.ok(!html.includes('onclick='), 'invalid color must not inject attributes');
  assert.ok(html.includes('background:#5b6684'), 'invalid color falls back to default hex');
});

test('security 2026-12: formatTurnStatusText escapes player name', async () => {
  const {formatTurnStatusText} = await import('../src/game/turns.js');
  const html1 = formatTurnStatusText({turnPlayerName: '<img src=x onerror=1>', isLocal: false});
  const html2 = formatTurnStatusText({turnPlayerName: '<b>Evil</b>', isLocal: true, localHumansCount: 2});

  assert.ok(!html1.includes('<img'), 'remote turn status must escape HTML');
  assert.ok(html1.includes('&lt;img src=x onerror=1&gt;'));
  assert.ok(!html2.includes('<b><b>Evil</b>'), 'local multi-human turn status must escape HTML');
  assert.ok(html2.includes('&lt;b&gt;Evil&lt;/b&gt;'));
});

test('security 2026-12: notifications.js passes amount before currency to COINS.give', () => {
  const src = read('src/app/runtime/notifications.js');
  assert.ok(!src.includes("COINS.give(wallet, 'tile'"), 'COINS.give must not have swapped arguments');
  assert.ok(src.includes("COINS.give(wallet, 300, 'tile')"), 'COINS.give receives (wallet, 300, "tile")');
});

test('security 2026-12: staging PIN gate enforces exact stagingPin match without bypass', () => {
  const src = read('src/app/runtime/platform-shell.js');
  assert.ok(!src.includes('val.length >= 4'), 'staging PIN gate must not accept any 4+ character string');
  assert.ok(!src.includes("val === '0000'"), 'staging PIN gate must not hardcode 0000 bypass');
  assert.match(src, /if\s*\(\s*val\s*&&\s*val\s*===\s*stagingPin\s*\)/, 'staging PIN gate checks val && val === stagingPin');
});

test('security 2026-12: firebase rules require u and server ts in rooms and validate leader/feedback/error fields', () => {
  const rules = JSON.parse(read('docs/firebase-rules.json')).rules;

  const roomVal = rules.rooms.$code.msgs.$id['.validate'];
  assert.ok(roomVal.includes("hasChildren(['m', 'ts', 'u'])"), 'rooms msgs require m, ts, u');
  assert.ok(roomVal.includes("newData.child('u').val() === auth.uid"), 'rooms msgs require u === auth.uid');
  assert.ok(roomVal.includes("newData.child('ts').val() === now"), 'rooms msgs require ts === now');

  for (const board of ['leaders', 'leaders_hex']) {
    const val = rules[board].$uid['.validate'];
    assert.ok(val.includes("newData.child('fr')"), `${board} validates fr`);
    assert.ok(val.includes("newData.child('w')"), `${board} validates w`);
  }

  const fbVal = rules.feedback.$uid.$key['.validate'];
  assert.ok(fbVal.includes("newData.child('stars')"), 'feedback validates stars');

  const errVal = rules.errors.$id['.validate'];
  assert.ok(errVal.includes("newData.child('uid').val() === auth.uid"), 'errors enforce uid === auth.uid');
});

test('security 2026-12: GitHub workflows do not interpolate inputs directly inside run scripts', () => {
  for (const wfPath of ['.github/workflows/notify.yml', '.github/workflows/telegram-bot-setup.yml']) {
    const yml = read(wfPath);
    const runLines = yml.split(/\r?\n/).filter(l => /^\s*(run:|python3\b)/.test(l));
    for (const line of runLines) {
      assert.ok(!line.includes('${{ inputs.'), `${wfPath} must not interpolate inputs directly in run line: ${line}`);
    }
  }
});
