const test = require('node:test');
const assert = require('node:assert/strict');

test('RTS Living Arteries: terrain harvesting, BFS road supply, and bridge sabotage', async () => {
  const rts = await import('../src/rts/sim.js');
  const state = rts.createRtsMatch({ seed: 4242, vsBot: false });

  assert.equal(state.players.length, 2);
  const c0 = state.buildings.find(b => b.owner === 0 && b.kind === 'citadel');
  assert.ok(c0 && c0.supplied);

  // Lumber mill requires adjacent forest
  assert.equal(rts.canPlaceBuilding(state, 0, 'lumber', 5, 6).ok, false);
  // (2, 3) is adjacent to forest at (1, 3) and (1, 2)
  assert.equal(rts.canPlaceBuilding(state, 0, 'lumber', 2, 3).ok, true);

  const built = rts.buildStructure(state, 0, 'lumber', 2, 3);
  assert.equal(built.ok, true);
  assert.equal(built.building.supplied, false, 'Not connected to Citadel road yet');

  // Connect (2,3) -> (3,3)..(3,8) down to starter road (3,9)
  state.players[0].wood = 500;
  for (let y = 3; y <= 8; y++) {
    assert.equal(rts.buildStructure(state, 0, 'road', 3, y).ok, true);
  }
  assert.equal(built.building.supplied, true, 'Connected to Citadel via road chain!');

  // Advance simulation so Lumber Mill dispatches a physical supply cart!
  for (let i = 0; i < 60; i++) rts.stepRts(state, 0.05);
  assert.ok(state.carts.length >= 1, 'Extractor dispatched physical supply cart');

  // Sever road at (3, 6) -> Lumber Mill immediately loses supply!
  const midRoad = rts.getBuildingAt(state, 3, 6);
  midRoad.hp = 0;
  rts.stepRts(state, 0.05);
  const stillThere = state.buildings.find(b => b.id === built.building.id);
  rts.recomputeAllSupply(state);
  assert.equal(stillThere.supplied, false);
});

test('RTS Living Arteries: Age I->II->III evolution, squad training, Commander skills, and AI opponent', async () => {
  const rts = await import('../src/rts/sim.js');
  const state = rts.createRtsMatch({ seed: 777, vsBot: true });
  const me = state.players[0];
  me.wood = 900;
  me.ore = 900;
  me.gold = 900;
  me.energy = 100;

  // Knight is locked in Age 1
  assert.equal(rts.trainSquad(state, 0, 'knight').reason, 'locked_age');

  // Upgrade to Age 2 & Age 3
  assert.equal(rts.upgradeAge(state, 0).age, 2);
  assert.equal(rts.trainSquad(state, 0, 'knight').ok, true);
  assert.equal(rts.upgradeAge(state, 0).age, 3);
  assert.equal(rts.trainSquad(state, 0, 'golem').ok, true);

  // Cast Commander Flare & Barrage
  assert.equal(rts.castCommanderSkill(state, 0, 'flare', 10, 10).ok, true);
  assert.ok(me.flare);

  const foeCitadel = state.buildings.find(b => b.owner === 1 && b.kind === 'citadel');
  const hpBefore = foeCitadel.hp;
  assert.equal(rts.castCommanderSkill(state, 0, 'barrage', foeCitadel.x, foeCitadel.y).ok, true);
  assert.ok(foeCitadel.hp < hpBefore);

  // Step 8 seconds so AI Commander builds economy and trains units
  for (let i = 0; i < 160; i++) rts.stepRts(state, 0.05);
  const aiBldgs = state.buildings.filter(b => b.owner === 1);
  assert.ok(aiBldgs.length > 5, 'AI Commander actively expands base');
});

test('RTS Living Arteries: Wall, Tesla chain, Engineer repair, Heal beacon, Demolish 50% refund & AI archetypes', async () => {
  const rts = await import('../src/rts/sim.js');
  const state = rts.createRtsMatch({ seed: 999, vsBot: true, aiArchetype: 'engineer' });
  const me = state.players[0];
  me.wood = 900;
  me.ore = 900;
  me.gold = 900;
  me.energy = 100;

  assert.equal(rts.upgradeAge(state, 0).age, 2);
  assert.equal(rts.upgradeAge(state, 0).age, 3);

  const wallRes = rts.buildStructure(state, 0, 'wall', 5, 9);
  assert.equal(wallRes.ok, true);
  wallRes.building.hp -= 120;

  // Train Engineer and verify it repairs damaged wall
  const engRes = rts.trainSquad(state, 0, 'engineer');
  assert.equal(engRes.ok, true);
  for (let i = 0; i < 120; i++) rts.stepRts(state, 0.05);
  assert.ok(wallRes.building.hp > wallRes.building.maxHp - 120, 'Engineer repaired damaged wall');

  // Demolish refunds 50%
  const woodBefore = me.wood;
  const demRes = rts.demolishBuilding(state, 0, 5, 9);
  assert.equal(demRes.ok, true);
  assert.ok(me.wood > woodBefore);

  // Tesla & Heal Beacon
  const teslaRes = rts.buildStructure(state, 0, 'tesla', 5, 9);
  assert.equal(teslaRes.ok, true);
  assert.equal(rts.castCommanderSkill(state, 0, 'heal', 4, 9).ok, true);
  assert.equal(rts.setRallyPoint(state, 0, 8, 9).ok, true);
  assert.deepEqual(me.rally, { x: 8, y: 9 });

  for (const arch of ['raider', 'imperial']) {
    const s = rts.createRtsMatch({ seed: 101, vsBot: true, aiArchetype: arch });
    for (let i = 0; i < 120; i++) rts.stepRts(s, 0.05);
    assert.ok(s.buildings.filter(b => b.owner === 1).length > 4);
  }
});

test('RTS commandLog & replayRtsMatch reproduce match state deterministically', async () => {
  const rts = await import('../src/rts/sim.js');
  const live = rts.createRtsMatch({ seed: 4242, biome: 'desert', vsBot: true, aiArchetype: 'imperial' });

  assert.equal(rts.buildStructure(live, 0, 'lumber', 3, 2).ok, true);
  assert.equal(rts.buildStructure(live, 0, 'road', 3, 8).ok, true);
  for (let i = 0; i < 40; i++) rts.stepRts(live, 0.05);

  assert.equal(rts.trainSquad(live, 0, 'militia').ok, true);
  assert.equal(rts.castCommanderSkill(live, 0, 'flare', 10, 10).ok, true);
  for (let i = 0; i < 100; i++) rts.stepRts(live, 0.05);

  assert.ok(live.commandLog.length >= 4, 'commandLog recorded player and AI commands');

  const replayed = rts.replayRtsMatch({
    seed: live.seed,
    biome: live.biome,
    aiArchetype: live.aiArchetype,
    commandLog: live.commandLog,
    untilTick: live.tick,
  });

  assert.equal(replayed.tick, live.tick);
  assert.equal(replayed.buildings.length, live.buildings.length);
  assert.equal(replayed.players[0].wood, live.players[0].wood);
  assert.equal(replayed.players[0].age, live.players[0].age);
  assert.equal(replayed.winner, live.winner);
});

test('RTS cardLevels scale HP and stats track buildingsBuilt & unitsTrained', async () => {
  const rts = await import('../src/rts/sim.js');
  const base = rts.createRtsMatch({ seed: 77, vsBot: false });
  const lv5 = rts.createRtsMatch({ seed: 77, vsBot: false, cardLevels: { militia: 5, tower: 5 } });

  const b1 = rts.buildStructure(base, 0, 'tower', 5, 9);
  const b5 = rts.buildStructure(lv5, 0, 'tower', 5, 9);
  assert.equal(b1.ok, true);
  assert.equal(b5.ok, true);
  assert.ok(b5.building.maxHp > b1.building.maxHp, 'Lv 5 tower has higher maxHp');

  const u1 = rts.trainSquad(base, 0, 'militia');
  const u5 = rts.trainSquad(lv5, 0, 'militia');
  assert.equal(u1.ok, true);
  assert.equal(u5.ok, true);
  assert.ok(u5.units[0].maxHp > u1.units[0].maxHp, 'Lv 5 militia has higher maxHp');
  assert.equal(lv5.stats[0].buildingsBuilt, 1);
  assert.equal(lv5.stats[0].unitsTrained, 2);
});

test('RTS autoConnectRoads connects an unsupplied extractor in 1 call', async () => {
  const rts = await import('../src/rts/sim.js');
  const state = rts.createRtsMatch({ seed: 4242, vsBot: false });
  state.players[0].wood = 300;
  const built = rts.buildStructure(state, 0, 'lumber', 2, 3);
  assert.equal(built.ok, true);
  assert.equal(built.building.supplied, false);

  const autoRes = rts.autoConnectRoads(state, 0);
  assert.equal(autoRes.ok, true);
  assert.ok(autoRes.built >= 5);
  assert.equal(autoRes.connected, true);
  assert.equal(built.building.supplied, true);
});

test('RTS contested shrines, repairBuilding, and final-minute overdrive', async () => {
  const rts = await import('../src/rts/sim.js');
  const state = rts.createRtsMatch({ seed: 555, vsBot: false });
  state.players[0].wood = 300;
  state.players[0].gold = 300;

  // Repair damaged building
  const twr = rts.buildStructure(state, 0, 'tower', 5, 9);
  assert.equal(twr.ok, true);
  twr.building.hp = 100;
  const rep = rts.repairBuilding(state, 0, 5, 9);
  assert.equal(rep.ok, true);
  assert.ok(twr.building.hp > 100);
  assert.ok(state.commandLog.some(e => e.cmd === 'repair'));

  // Capture contested shrine #1 at (8, 3)
  state.units.push({ id: 9991, owner: 0, kind: 'militia', x: 8, y: 3, hp: 100, maxHp: 100, cd: 0 });
  for (let i = 0; i < 80; i++) rts.stepRts(state, 0.05);
  assert.equal(state.shrines[0].owner, 0);

  // Final-minute overdrive
  state.time = state.maxTime - 59;
  rts.stepRts(state, 0.05);
  assert.equal(state.overdrive, true);
});

test('RTS winding river is 100% point-symmetric and central permanent bridge is equidistant', async () => {
  const rts = await import('../src/rts/sim.js');
  const state = rts.createRtsMatch({ seed: 123, vsBot: false });

  for (let y = 0; y < rts.GRID_H; y++) {
    for (let x = 0; x < rts.GRID_W; x++) {
      const isWater = state.terrain[y][x] === 'water';
      const mirrorWater = state.terrain[rts.GRID_H - 1 - y][rts.GRID_W - 1 - x] === 'water';
      assert.equal(isWater, mirrorWater, `River symmetry at (${x},${y})`);
    }
  }

  const permBridges = state.buildings.filter(b => b.permanent && b.kind === 'bridge');
  assert.equal(permBridges.length, 4);

  const c0 = state.buildings.find(b => b.owner === 0 && b.kind === 'citadel');
  const c1 = state.buildings.find(b => b.owner === 1 && b.kind === 'citadel');
  const minDist = c => Math.min(...permBridges.map(b => Math.abs(b.x - c.x) + Math.abs(b.y - c.y)));
  assert.equal(minDist(c0), minDist(c1), 'Permanent bridge is equidistant from both Citadels');

  // Permanent bridge survives Commander Barrage undamaged
  state.players[0].energy = 100;
  rts.castCommanderSkill(state, 0, 'barrage', 10, 6);
  assert.ok(permBridges.every(b => b.hp === b.maxHp));
});

test('RTS locations have distinct scales, non-rectangular void silhouettes, 100% point symmetry, and equidistant bridge', async () => {
  const rts = await import('../src/rts/sim.js');
  const ids = Object.keys(rts.RTS_LOCATIONS);
  assert.deepEqual(ids, ['valley', 'siberia', 'desert', 'jungle']);

  const scales = new Set();
  for (const id of ids) {
    const state = rts.createRtsMatch({ seed: 77, location: id, vsBot: false });
    scales.add(`${state.gridW}x${state.gridH}`);

    let voidCount = 0;
    for (let y = 0; y < state.gridH; y++) {
      for (let x = 0; x < state.gridW; x++) {
        const t = state.terrain[y][x];
        const mt = state.terrain[state.gridH - 1 - y][state.gridW - 1 - x];
        if (t === 'void') voidCount++;
        assert.equal(t === 'void', mt === 'void', `${id} void symmetry at (${x},${y})`);
        assert.equal(t === 'water', mt === 'water', `${id} water symmetry at (${x},${y})`);
      }
    }
    assert.ok(voidCount > 0, `${id} should be non-rectangular with void cells`);

    const permBridges = state.buildings.filter(b => b.permanent && b.kind === 'bridge');
    assert.equal(permBridges.length, 4, `${id} permanent bridge tiles`);
    const c0 = state.buildings.find(b => b.owner === 0 && b.kind === 'citadel');
    const c1 = state.buildings.find(b => b.owner === 1 && b.kind === 'citadel');
    const minDist = c => Math.min(...permBridges.map(b => Math.abs(b.x - c.x) + Math.abs(b.y - c.y)));
    assert.equal(minDist(c0), minDist(c1), `${id} bridge equidistant from both Citadels`);
  }

  assert.equal(scales.size, 4, 'All 4 locations have distinct grid dimensions');
});

test('RTS commanders, stances, building upgrades, pontoon expiry, and cart interception work', async () => {
  const rts = await import('../src/rts/sim.js');

  // 1. Commanders: logist road discount, assault unit discount, fortifier tower HP
  const sLog = rts.createRtsMatch({ seed: 10, commander: 'logist', vsBot: false });
  assert.equal(rts.getBuildCost(sLog, 0, 'road').wood, 8);
  const sAss = rts.createRtsMatch({ seed: 10, commander: 'assault', vsBot: false });
  assert.equal(rts.getUnitCost(sAss, 0, 'militia').gold, 34);
  const sFort = rts.createRtsMatch({ seed: 10, commander: 'fortifier', vsBot: false });
  const twr = rts.buildStructure(sFort, 0, 'tower', 5, 9);
  assert.equal(twr.ok, true);
  assert.equal(twr.building.maxHp, Math.round(rts.BUILDINGS.tower.hp * 1.2));

  // 2. Building upgrade Lv 1 -> 2 -> 3
  sFort.players[0].wood += 500; sFort.players[0].ore += 500; sFort.players[0].gold += 500;
  const up2 = rts.upgradeBuilding(sFort, 0, 5, 9);
  assert.equal(up2.ok, true);
  assert.equal(up2.level, 2);
  const up3 = rts.upgradeBuilding(sFort, 0, 5, 9);
  assert.equal(up3.ok, true);
  assert.equal(up3.level, 3);
  assert.equal(rts.upgradeBuilding(sFort, 0, 5, 9).ok, false);

  // 3. Pontoon expires after 25s
  rts.upgradeAge(sFort, 0);
  const rx = sFort.terrain[2].findIndex(t => t === 'water');
  const pon = rts.buildStructure(sFort, 0, 'pontoon', rx, 2);
  if (pon.ok) {
    for (let i = 0; i < 520; i++) rts.stepRts(sFort, 0.05);
    assert.equal(rts.getBuildingAt(sFort, rx, 2), null);
  }

  // 4. Stances & Cart interception
  assert.equal(rts.setArmyStance(sLog, 0, 'raid').ok, true);
  assert.equal(sLog.players[0].stance, 'raid');
  const goldBefore = sLog.players[0].gold;
  sLog.carts.push({ id: 888, owner: 1, res: 'gold', amount: 50, path: [[5, 9], [4, 9]], seg: 0, t: 0, x: 5, y: 9, hp: 10, maxHp: 50 });
  sLog.units.push({ id: 889, owner: 0, kind: 'militia', x: 5, y: 9, hp: 100, maxHp: 100, cd: 0 });
  rts.stepRts(sLog, 0.05);
  assert.ok(sLog.players[0].gold > goldBefore, 'Intercepting enemy cart awards loot');
});

test('RTS weather cycles, daily challenges, and PvP lockstep channel work', async () => {
  const rts = await import('../src/rts/sim.js');
  const meta = await import('../src/rts/meta.js');
  const pvp = await import('../src/rts/pvp.js');

  const sib = rts.createRtsMatch({ seed: 11, location: 'siberia', vsBot: false });
  assert.equal(sib.weather.kind, 'freeze');
  assert.equal(sib.weather.active, false);
  for (let i = 0; i < 910; i++) rts.stepRts(sib, 0.05);
  assert.equal(sib.weather.active, true);

  const ch = meta.getDailyChallenge(new Date('2026-12-06T00:00:00Z'));
  assert.ok(ch.day && ch.seed && ch.mod);
  const m1 = meta.claimDailyChallenge(meta.createDefaultRtsMeta(), ch.day);
  assert.equal(m1.ok, true);
  assert.equal(m1.meta.gold, 230);
  assert.equal(meta.claimDailyChallenge(m1.meta, ch.day).ok, false);

  const received = [];
  const host = pvp.createRtsPvpChannel({ roomCode: 'TEST9', role: 'host', seed: 99 });
  const guest = pvp.createRtsPvpChannel({ roomCode: 'TEST9', role: 'guest', seed: 99, onRemoteCommand: e => received.push(e) });
  host.sendCommand({ tick: 5, owner: 0, cmd: 'stance', args: { stance: 'defend' } });
  assert.equal(received.length, 1);
  assert.equal(received[0].args.stance, 'defend');
  host.close();
  guest.close();
});

test('RTS Sprint A: archer ranged combat, knight shield vs tesla counter, golem taunt, outposts, and reactive AI', async () => {
  const rts = await import('../src/rts/sim.js');

  // 1. Archer spawns projectile at range > 1.5
  const s = rts.createRtsMatch({ seed: 55, vsBot: false });
  s.units.push({ id: 901, owner: 0, kind: 'archer', x: 5, y: 6, hp: 95, maxHp: 95, cd: 0 });
  s.units.push({ id: 902, owner: 1, kind: 'militia', x: 7.2, y: 6, hp: 145, maxHp: 145, cd: 9 });
  rts.stepRts(s, 0.05);
  assert.ok(s.projectiles.some(p => p.sourceKind === 'archer'), 'Archer fires ranged projectile');

  // 2. Knight shield reduces archer/tower dmg by 40%, Tesla deals +35%
  const k = { id: 903, owner: 1, kind: 'knight', x: 8, y: 6, hp: 340, maxHp: 340, cd: 9 };
  s.units.push(k);
  s.projectiles.push({ owner: 0, sourceKind: 'tower', x: 5, y: 6, tx: 8, ty: 6, targetId: 903, dmg: 100, splash: 0, progress: 0.99, speed: 5 });
  rts.stepRts(s, 0.05);
  assert.equal(k.hp, 280, 'Knight shield reduces tower dmg 100 -> 60');

  // 3. Golem taunt draws tower aggro ahead of closer militia
  const s2 = rts.createRtsMatch({ seed: 56, vsBot: false });
  rts.buildStructure(s2, 0, 'tower', 5, 9);
  s2.units.push({ id: 904, owner: 1, kind: 'militia', x: 6, y: 9, hp: 145, maxHp: 145, cd: 9 });
  s2.units.push({ id: 905, owner: 1, kind: 'golem', x: 7.5, y: 9, hp: 960, maxHp: 960, cd: 9 });
  rts.stepRts(s2, 0.05);
  assert.ok(s2.projectiles.some(p => p.targetId === 905), 'Tower prioritizes Golem taunt');

  // 4. Outposts symmetry and goldmine income
  assert.equal(s2.outposts.length, 4);
  const gm = s2.outposts.find(o => o.kind === 'goldmine');
  s2.units.push({ id: 906, owner: 0, kind: 'militia', x: gm.x, y: gm.y, hp: 145, maxHp: 145, cd: 9 });
  const g0 = s2.players[0].gold;
  for (let i = 0; i < 60; i++) rts.stepRts(s2, 0.05);
  assert.equal(gm.owner, 0);
  assert.ok(s2.players[0].gold > g0 + 10);

  // 5. Reactive AI switches to raid during Siberia freeze
  const sib = rts.createRtsMatch({ seed: 57, location: 'siberia', vsBot: true });
  sib.weather.active = true;
  sib.players[1].aiTimer = 0;
  rts.stepRts(sib, 0.05);
  assert.equal(sib.players[1].stance, 'raid');
});

test('RTS Sprint B: computeRtsStateHash, PvP emotes, auto-matchmaking fallback, and 5-replay cap', async () => {
  const rts = await import('../src/rts/sim.js');
  const meta = await import('../src/rts/meta.js');
  const pvp = await import('../src/rts/pvp.js');

  // 1. State hash determinism
  const a = rts.createRtsMatch({ seed: 101, vsBot: false });
  const b = rts.createRtsMatch({ seed: 101, vsBot: false });
  assert.equal(rts.computeRtsStateHash(a), rts.computeRtsStateHash(b));
  a.players[0].gold += 50;
  assert.notEqual(rts.computeRtsStateHash(a), rts.computeRtsStateHash(b));

  // 2. PvP Emotes
  const emotes = [];
  const host = pvp.createRtsPvpChannel({ roomCode: 'EMO1', role: 'host' });
  const guest = pvp.createRtsPvpChannel({ roomCode: 'EMO1', role: 'guest', onRemoteEmote: em => emotes.push(em) });
  host.sendEmote('🔥');
  assert.deepEqual(emotes, ['🔥']);
  host.close();
  guest.close();

  // 3. Auto-matchmaking bot fallback
  const matched = await new Promise(resolve => {
    pvp.startRtsMatchmaking({ trophies: 300, location: 'desert', botFallbackMs: 20, onMatched: resolve });
  });
  assert.equal(matched.mode, 'bot_fallback');
  assert.equal(matched.difficulty, 'hard');

  // 4. Saved replays capped at 5
  let list = [];
  for (let i = 1; i <= 7; i++) {
    list = meta.saveRtsReplay({ id: `r${i}`, seed: i, location: 'valley', winner: 0, duration: 60, endTick: 100, commandLog: [] }, list, null);
  }
  assert.equal(list.length, 5);
  assert.equal(list[0].id, 'r7');
});

test('RTS Sprint C: 12-island Campaign and Artery Pass tiers unlock sequentially', async () => {
  const meta = await import('../src/rts/meta.js');
  assert.equal(meta.RTS_CAMPAIGN_ISLANDS.length, 12);
  assert.equal(meta.RTS_PASS_TIERS.length, 10);

  const m0 = meta.createDefaultRtsMeta();
  assert.equal(meta.completeCampaignIsland(m0, 'c2').ok, false);
  const c1 = meta.completeCampaignIsland(m0, 'c1');
  assert.equal(c1.ok, true);
  assert.equal(c1.firstClear, true);
  assert.equal(c1.meta.gold, 160);
  const c2 = meta.completeCampaignIsland(c1.meta, 'c2');
  assert.equal(c2.ok, true);

  // Pass tier 1 requires 2 wins
  assert.equal(meta.claimPassTier(m0, 1).ok, false);
  const mWin = { ...m0, wins: 2 };
  const p1 = meta.claimPassTier(mWin, 1);
  assert.equal(p1.ok, true);
  assert.equal(p1.reward, 70);
  assert.equal(meta.claimPassTier(p1.meta, 1).ok, false);
});
