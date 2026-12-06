const test = require('node:test');
const assert = require('node:assert/strict');

test('RTS meta: getLeagueForTrophies covers all 6 tiers', async () => {
  const m = await import('../src/rts/meta.js');
  assert.equal(m.getLeagueForTrophies(0).id, 'bronze');
  assert.equal(m.getLeagueForTrophies(100).id, 'silver');
  assert.equal(m.getLeagueForTrophies(250).id, 'gold');
  assert.equal(m.getLeagueForTrophies(500).id, 'crystal');
  assert.equal(m.getLeagueForTrophies(800).id, 'master');
  assert.equal(m.getLeagueForTrophies(1200).id, 'legend');
});

test('RTS meta: recordRtsMatchResult, claimVictoryChest, upgradeCard, and computeMatchStars', async () => {
  const m = await import('../src/rts/meta.js');
  let meta = m.createDefaultRtsMeta();

  assert.equal(m.computeMatchStars({ winner: 0, enemyBuildingsDestroyed: 1, playerAge: 1 }), 3);
  assert.equal(m.computeMatchStars({ winner: 1, enemyBuildingsDestroyed: 3, playerAge: 1 }), 2);
  assert.equal(m.computeMatchStars({ winner: 1, enemyBuildingsDestroyed: 0, playerAge: 2 }), 1);
  assert.equal(m.computeMatchStars({ winner: 1, enemyBuildingsDestroyed: 0, playerAge: 1 }), 0);

  // 3 wins fill Victory Chest
  for (let i = 0; i < 3; i++) {
    const res = m.recordRtsMatchResult(meta, { winner: 0, stars: 3 });
    meta = res.meta;
    assert.equal(res.trophyDelta, 28);
    assert.equal(res.goldEarned, 65);
  }
  assert.equal(meta.trophies, 84);
  assert.equal(meta.wins, 3);
  assert.equal(meta.chestWins, 3);

  // Draw & Loss
  const drawRes = m.recordRtsMatchResult(meta, { winner: 'draw' });
  assert.equal(drawRes.trophyDelta, 5);
  const lossRes = m.recordRtsMatchResult(drawRes.meta, { winner: 1 });
  assert.equal(lossRes.trophyDelta, -12);
  meta = lossRes.meta;

  // Claim Victory Chest
  const goldBeforeChest = meta.gold;
  const chestRes = m.claimVictoryChest(meta);
  assert.equal(chestRes.ok, true);
  assert.equal(chestRes.meta.chestWins, 0);
  assert.ok(chestRes.meta.gold >= goldBeforeChest + 120);
  meta = chestRes.meta;

  // Upgrade card up to Lv 5 cap
  meta.gold = 1000;
  const startLv = meta.cards.militia;
  for (let lv = startLv + 1; lv <= 5; lv++) {
    const upg = m.upgradeCard(meta, 'militia');
    assert.equal(upg.ok, true);
    assert.equal(upg.level, lv);
    meta = upg.meta;
  }
  const capped = m.upgradeCard(meta, 'militia');
  assert.equal(capped.ok, false);
  assert.equal(capped.reason, 'max_level');
  assert.ok(Math.abs(m.statMultiplierForLevel(5) - 1.32) < 1e-6);
});

test('RTS meta: daily quests & Citadel/Artery skins', async () => {
  const m = await import('../src/rts/meta.js');
  let meta = m.syncDailyQuests(m.createDefaultRtsMeta(), '2026-12-06');
  meta = m.applyMatchStatsToQuests(meta, { winner: 0, buildingsBuilt: 5, cartsDelivered: 6 }, '2026-12-06');
  assert.equal(meta.quests.build5, 5);
  assert.equal(meta.quests.carts6, 6);
  assert.equal(meta.quests.win1, 1);

  const c1 = m.claimRtsQuest(meta, 'win1', '2026-12-06');
  assert.equal(c1.ok, true);
  assert.equal(c1.reward, 90);
  assert.equal(m.claimRtsQuest(c1.meta, 'win1', '2026-12-06').ok, false);

  // New day resets daily quests
  const nextDay = m.syncDailyQuests(c1.meta, '2026-12-07');
  assert.equal(nextDay.quests.win1, 0);
  assert.equal(nextDay.claimedQuests.length, 0);

  // Skins: buy & equip
  let skinMeta = { ...nextDay, gold: 200 };
  const failSkin = m.buyOrEquipSkin(skinMeta, 'frost_bastion');
  assert.equal(failSkin.ok, false);
  const bought = m.buyOrEquipSkin(skinMeta, 'imperial_gold');
  assert.equal(bought.ok, true);
  assert.equal(bought.action, 'bought');
  assert.equal(bought.meta.skin, 'imperial_gold');
  const eqClassic = m.buyOrEquipSkin(bought.meta, 'classic');
  assert.equal(eqClassic.ok, true);
  assert.equal(eqClassic.action, 'equipped');
  assert.equal(eqClassic.meta.skin, 'classic');
});
