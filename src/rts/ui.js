// Interactive controller & tactical HUD for "Living Arteries" (Живые Артерии 1v1 RTS).
import {
  AGES, BUILDINGS, UNITS, SKILLS, AI_ARCHETYPES, ARMY_STANCES, GRID_W, GRID_H,
  createRtsMatch, stepRts, buildStructure, demolishBuilding, upgradeAge, trainSquad, castCommanderSkill, applyRtsCommand, autoConnectRoads,
  repairBuilding, setRallyPoint, getBuildingAt, getBuildCost, getUnitCost, getUpgradeCost, upgradeBuilding, setArmyStance,
} from './sim.js';
import { createSpriteBank, gridToIso, screenToGrid, renderRtsFrame, renderRtsMinimap } from './render25d.js';
import {
  loadRtsMeta, saveRtsMeta, getLeagueForTrophies, recordRtsMatchResult, claimVictoryChest,
  upgradeCard, getCardUpgradeCost, computeMatchStars, UPGRADABLE_CARDS, statMultiplierForLevel,
  RTS_SKINS, RTS_DAILY_QUESTS, syncDailyQuests, applyMatchStatsToQuests, claimRtsQuest, buyOrEquipSkin, getSkinById,
  getDailyChallenge, claimDailyChallenge, loadRtsReplays, saveRtsReplay,
  RTS_CAMPAIGN_ISLANDS, RTS_PASS_TIERS, completeCampaignIsland, claimPassTier,
} from './meta.js';
import { createRtsPvpChannel, newRtsRoomCode, startRtsMatchmaking } from './pvp.js';

const BUILD_ORDER = ['road', 'bridge', 'pontoon', 'lumber', 'mine', 'farm', 'barracks', 'wall', 'tower', 'mortar', 'tesla'];
const UNIT_ORDER = ['militia', 'archer', 'saboteur', 'knight', 'engineer', 'golem'];
const SKILL_ORDER = ['flare', 'smoke', 'heal', 'barrage'];

const BUILD_THUMBS = {
  bridge: 'rts/bridge.webp',
  lumber: 'rts/lumber.webp',
  mine: 'rts/mine.webp',
  farm: 'rts/farm.webp',
  barracks: 'rts/barracks.webp',
  wall: 'rts/wall.webp',
  tower: 'rts/tower_1.webp',
  mortar: 'rts/mortar_3.webp',
  tesla: 'rts/tesla_3.webp',
};

const UNIT_THUMBS = {
  militia: 'rts/unit_militia.webp',
  saboteur: 'rts/unit_saboteur.webp',
  knight: 'rts/unit_knight.webp',
  engineer: 'rts/unit_engineer.webp',
  golem: 'rts/unit_golem.webp',
};

function fmtCost(cost) {
  const parts = [];
  if (cost.wood) parts.push(`🌲${cost.wood}`);
  if (cost.ore) parts.push(`⛏️${cost.ore}`);
  if (cost.gold) parts.push(`🪙${cost.gold}`);
  return parts.join(' ');
}

function fmtTime(sec) {
  const rem = Math.max(0, Math.ceil(sec));
  const m = Math.floor(rem / 60);
  const s = rem % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function mountRtsController({ root, onExit, onMatchEnd, onSound } = {}) {
  if (!root) return null;
  const playSfx = k => { if (typeof onSound === 'function') onSound(k); };
  const canvas = root.querySelector('#rtsCanvas');
  const ctx = canvas.getContext('2d');
  const images = createSpriteBank('rts/');

  let state = null;
  let rafId = 0;
  let lastTs = 0;
  let accum = 0;
  let hudTick = 0;
  let simSpeed = 1;
  let replayState = null;
  let meta = syncDailyQuests(loadRtsMeta());
  let prevSuppliedCount = null;
  let prevCitadelHp = null;
  let lastAlertAt = 0;
  let alertTimer = 0;
  let commanderId = 'logist';
  let matchMode = 'ai';
  let pvpChannel = null;
  let pvpRoomCode = '';
  let pvpSeed = 0;
  let dailyChallenge = getDailyChallenge();
  let lastSentCmdIdx = 0;
  let mmHandle = null;
  let savedReplays = loadRtsReplays();
  let selectedCampaignId = 'c1';
  let activeCampaignId = null;
  let introTimer = 0;
  let introActive = false;
  const heldKeys = new Set();
  const buzz = (ms = 18) => { try { navigator.vibrate?.(ms); } catch {} };

  const TUT_STEPS = [
    'Постройте Лесопилку 🪓 рядом с лесом',
    'Соедините её Дорогой 🛤️ с Цитаделью — поедут обозы!',
    'Откройте «⚔️ Войска» и отправьте отряд в атаку!',
    'Выберите «🎯 Приказы» и примените приказ на карте!',
  ];
  let tutStep = 0;
  let tutDone = false;
  try { tutDone = localStorage.getItem('rtsTutDone') === '1'; } catch {}

  const BIOMES = [
    { id: 'valley', label: '🌲 Долина' },
    { id: 'siberia', label: '❄️ Сибирь' },
    { id: 'desert', label: '🏜️ Каньон' },
    { id: 'jungle', label: '🌴 Джунгли' },
  ];
  let biomeIdx = 0;

  const uiState = {
    tab: 'build', // 'build' | 'units' | 'skills'
    selectedBuild: 'lumber',
    selectedSkill: null,
    selectedBuildingId: null,
    settingRally: false,
    hoverCell: null,
    cam: { x: 0, y: 0, zoom: 0.92 },
  };

  const AI_MODES = [
    { id: 'imperial', label: '🤖 Имперец' },
    { id: 'engineer', label: '🤖 Инженер' },
    { id: 'raider', label: '🤖 Рейдер' },
  ];
  let aiIdx = 0;

  const els = {
    wood: root.querySelector('#rtsWood'),
    ore: root.querySelector('#rtsOre'),
    gold: root.querySelector('#rtsGold'),
    energy: root.querySelector('#rtsEnergy'),
    timer: root.querySelector('#rtsTimer'),
    myHp: root.querySelector('#rtsMyHp'),
    foeHp: root.querySelector('#rtsFoeHp'),
    ageBtn: root.querySelector('#rtsAgeBtn'),
    speedBtn: root.querySelector('#rtsSpeedBtn'),
    metaBtn: root.querySelector('#rtsMetaBtn'),
    preMatch: root.querySelector('#rtsPreMatch'),
    locCards: [...root.querySelectorAll('[data-rts-loc]')],
    aiPicks: [...root.querySelectorAll('[data-rts-ai]')],
    cmdPicks: [...root.querySelectorAll('[data-rts-cmd]')],
    modeTabs: [...root.querySelectorAll('[data-rts-mode]')],
    dailyBox: root.querySelector('#rtsDailyBox'),
    dailyTitle: root.querySelector('#rtsDailyTitle'),
    dailyDesc: root.querySelector('#rtsDailyDesc'),
    pvpRow: root.querySelector('#rtsPvpRow'),
    pvpFindBtn: root.querySelector('#rtsPvpFindBtn'),
    pvpCreateBtn: root.querySelector('#rtsPvpCreateBtn'),
    pvpCodeInput: root.querySelector('#rtsPvpCodeInput'),
    pvpJoinBtn: root.querySelector('#rtsPvpJoinBtn'),
    pvpStatus: root.querySelector('#rtsPvpStatus'),
    emoteBtn: root.querySelector('#rtsEmoteBtn'),
    emotePop: root.querySelector('#rtsEmotePop'),
    emoteItems: [...root.querySelectorAll('[data-rts-emote]')],
    replayList: root.querySelector('#rtsReplayList'),
    passStrip: root.querySelector('#rtsPassStrip'),
    campaignRow: root.querySelector('#rtsCampaignRow'),
    introOverlay: root.querySelector('#rtsIntroOverlay'),
    introNum: root.querySelector('#rtsIntroNum'),
    introSub: root.querySelector('#rtsIntroSub'),
    weatherPill: root.querySelector('#rtsWeatherPill'),
    stanceBtn: root.querySelector('#rtsStanceBtn'),
    inspUpgrade: root.querySelector('#rtsInspUpgrade'),
    startMatchBtn: root.querySelector('#rtsStartMatchBtn'),
    preBackBtn: root.querySelector('#rtsPreBackBtn'),
    supplyBadge: root.querySelector('#rtsSupplyBadge'),
    quickMilitia: root.querySelector('#rtsQuickMilitia'),
    quickSaboteur: root.querySelector('#rtsQuickSaboteur'),
    minimap: root.querySelector('#rtsMinimap'),
    zoomInBtn: root.querySelector('#rtsZoomIn'),
    zoomOutBtn: root.querySelector('#rtsZoomOut'),
    tutBanner: root.querySelector('#rtsTutBanner'),
    tutStepEl: root.querySelector('#rtsTutStep'),
    tutTextEl: root.querySelector('#rtsTutText'),
    tutSkipBtn: root.querySelector('#rtsTutSkip'),
    hint: root.querySelector('#rtsHint'),
    cards: root.querySelector('#rtsCards'),
    tabs: [...root.querySelectorAll('[data-rts-tab]')],
    over: root.querySelector('#rtsOver'),
    overStars: root.querySelector('#rtsOverStars'),
    overTitle: root.querySelector('#rtsOverTitle'),
    overSub: root.querySelector('#rtsOverSub'),
    overStats: root.querySelector('#rtsOverStats'),
    rematchBtn: root.querySelector('#rtsRematchBtn'),
    replayBtn: root.querySelector('#rtsReplayBtn'),
    exitBtn: root.querySelector('#rtsExitBtn'),
    metaModal: root.querySelector('#rtsMetaModal'),
    metaLeague: root.querySelector('#rtsMetaLeague'),
    metaSub: root.querySelector('#rtsMetaSub'),
    chestText: root.querySelector('#rtsChestText'),
    chestBtn: root.querySelector('#rtsChestBtn'),
    cardUpgrades: root.querySelector('#rtsCardUpgrades'),
    questList: root.querySelector('#rtsQuestList'),
    skinGrid: root.querySelector('#rtsSkinGrid'),
    alertBanner: root.querySelector('#rtsAlert'),
    inspectBar: root.querySelector('#rtsInspectBar'),
    inspTitle: root.querySelector('#rtsInspTitle'),
    inspRepair: root.querySelector('#rtsInspRepair'),
    inspConnect: root.querySelector('#rtsInspConnect'),
    inspRally: root.querySelector('#rtsInspRally'),
    inspDemolish: root.querySelector('#rtsInspDemolish'),
    inspClose: root.querySelector('#rtsInspClose'),
    metaClose: root.querySelector('#rtsMetaClose'),
    backBtn: root.querySelector('#rtsBackBtn'),
    homeBtn: root.querySelector('#rtsHomeBtn'),
    fsBtn: root.querySelector('#rtsFsBtn'),
  };
  const minimapCtx = els.minimap ? els.minimap.getContext('2d') : null;

  function showAlert(msg) {
    const now = Date.now();
    if (!els.alertBanner || now - lastAlertAt < 6000) return;
    lastAlertAt = now;
    els.alertBanner.textContent = msg;
    els.alertBanner.hidden = false;
    clearTimeout(alertTimer);
    alertTimer = setTimeout(() => { if (els.alertBanner) els.alertBanner.hidden = true; }, 2600);
  }

  function syncMetaHud() {
    meta = syncDailyQuests(meta);
    uiState.skin = getSkinById(meta.skin);
    const lg = getLeagueForTrophies(meta.trophies);
    const hasClaimableQuest = RTS_DAILY_QUESTS.some(q => (meta.quests[q.id] || 0) >= q.goal && !meta.claimedQuests.includes(q.id));
    if (els.metaBtn) {
      els.metaBtn.textContent = `${lg.icon} ${meta.trophies} 🏆${meta.chestWins >= 3 ? ' 🎁' : ''}${hasClaimableQuest ? ' 📋' : ''}`;
    }
    if (els.metaLeague) {
      els.metaLeague.textContent = `${lg.icon} ${lg.name} · ${meta.trophies} 🏆${lg.nextMin ? ` / ${lg.nextMin}` : ''}`;
    }
    if (els.metaSub) {
      els.metaSub.textContent = `Побед: ${meta.wins} · Поражений: ${meta.losses} · Золото: ${meta.gold} 🪙`;
    }
    if (els.chestText) {
      els.chestText.textContent = meta.chestWins >= 3 ? '🎁 Сундук побед готов!' : `🎁 Сундук побед: ${meta.chestWins}/3 побед`;
    }
    if (els.chestBtn) {
      els.chestBtn.disabled = meta.chestWins < 3;
    }
    if (els.cardUpgrades) {
      els.cardUpgrades.innerHTML = UPGRADABLE_CARDS.map(id => {
        const spec = UNITS[id] || BUILDINGS[id];
        const lv = meta.cards[id] || 1;
        const cost = getCardUpgradeCost(lv);
        const bonusPct = Math.round((statMultiplierForLevel(lv) - 1) * 100);
        const thumb = UNIT_THUMBS[id] || BUILD_THUMBS[id];
        return `<div class="rts-upg-card">
          <div class="rts-upg-top">
            ${thumb ? `<img src="${thumb}" alt="">` : `<span>${spec.icon}</span>`}
            <div><b>${spec.name}</b><small>Ур. ${lv}/5 · +${bonusPct}%</small></div>
          </div>
          <button type="button" class="rts-upg-btn" data-upg-card="${id}" ${cost === null || meta.gold < cost ? 'disabled' : ''}>
            ${cost === null ? 'МАКС' : `⬆️ ${cost} 🪙`}
          </button>
        </div>`;
      }).join('');
    }
    if (els.questList) {
      els.questList.innerHTML = RTS_DAILY_QUESTS.map(q => {
        const prog = Math.min(q.goal, meta.quests[q.id] || 0);
        const claimed = meta.claimedQuests.includes(q.id);
        const ready = prog >= q.goal && !claimed;
        return `<div class="rts-quest-row">
          <div><b>${q.title}</b><small>${prog}/${q.goal} · +${q.reward} 🪙</small></div>
          <button type="button" class="rts-upg-btn" data-claim-quest="${q.id}" ${ready ? '' : 'disabled'}>
            ${claimed ? '✓ Получено' : ready ? `Забрать +${q.reward} 🪙` : `${prog}/${q.goal}`}
          </button>
        </div>`;
      }).join('');
    }
    if (els.skinGrid) {
      els.skinGrid.innerHTML = RTS_SKINS.map(s => {
        const owned = meta.ownedSkins.includes(s.id);
        const eq = meta.skin === s.id;
        return `<button type="button" class="rts-skin-card${eq ? ' equipped' : ''}" data-skin-id="${s.id}">
          <span>${s.icon} ${s.name}</span>
          <small>${eq ? '✓ Выбран' : owned ? 'Надеть' : `🪙 ${s.cost}`}</small>
        </button>`;
      }).join('');
    }
    if (els.passStrip) {
      els.passStrip.innerHTML = RTS_PASS_TIERS.map(t => {
        const done = (meta.passClaimed || []).includes(t.tier);
        const ready = !done && (meta.wins || 0) >= t.winsRequired;
        return `<button type="button" class="rts-pass-chip${done ? ' done' : ready ? ' ready' : ''}" data-claim-pass="${t.tier}" ${ready ? '' : 'disabled'}>
          <b>${t.title}</b>
          <small>${done ? '✓ Получено' : ready ? `Забрать +${t.reward} 🪙` : `🔒 ${meta.wins || 0}/${t.winsRequired} побед`}</small>
        </button>`;
      }).join('');
    }
    if (els.replayList) {
      savedReplays = loadRtsReplays();
      els.replayList.innerHTML = savedReplays.length
        ? savedReplays.map((r, i) => `<div class="rts-replay-row">
            <span>${r.winner === 0 ? '🏆 Победа' : r.winner === 1 ? '💀 Поражение' : '🤝 Ничья'} · ${r.location} · ${r.duration}с</span>
            <button type="button" class="rts-upg-btn" data-play-replay="${i}">🎬 Повтор</button>
          </div>`).join('')
        : '<small style="color:#94a3b8">Сыграйте бой, чтобы сохранить повтор</small>';
    }
  }

  function syncSpeedBtn() {
    if (!els.speedBtn) return;
    els.speedBtn.textContent = simSpeed === 0 ? '⏸️' : `×${simSpeed}`;
    els.speedBtn.classList.toggle('fast', simSpeed > 1);
  }

  function syncInspectBar() {
    if (!els.inspectBar || !state) return;
    const b = uiState.selectedBuildingId
      ? state.buildings.find(x => x.hp > 0 && x.id === uiState.selectedBuildingId)
      : null;
    if (!b) {
      uiState.selectedBuildingId = null;
      els.inspectBar.hidden = true;
      return;
    }
    const spec = BUILDINGS[b.kind] || { name: b.kind };
    const isMine = b.owner === 0;
    els.inspectBar.hidden = false;
    if (els.inspTitle) {
      els.inspTitle.textContent = `${spec.name}${b.level > 1 ? ` ★${b.level}` : ''} · ${Math.ceil(b.hp)}/${b.maxHp} HP${isMine && !b.supplied && b.kind !== 'wall' && b.kind !== 'bridge' && b.kind !== 'pontoon' ? ' · ⚡Нет дороги' : ''}`;
    }
    const upgCost = isMine ? getUpgradeCost(b) : null;
    if (els.inspUpgrade) {
      const upgradable = ['lumber', 'farm', 'mine', 'barracks', 'tower', 'wall', 'mortar', 'tesla'].includes(b.kind);
      els.inspUpgrade.hidden = !isMine || !upgradable || !upgCost;
      if (upgCost) els.inspUpgrade.textContent = `⬆️ Ур.${(b.level || 1) + 1} (${upgCost.gold}🪙)`;
    }
    if (els.inspRepair) els.inspRepair.hidden = !isMine || b.hp >= b.maxHp;
    if (els.inspConnect) els.inspConnect.hidden = !isMine || b.supplied || b.kind === 'road' || b.kind === 'bridge' || b.kind === 'wall';
    if (els.inspRally) els.inspRally.hidden = !isMine || (b.kind !== 'barracks' && b.kind !== 'citadel');
    if (els.inspDemolish) els.inspDemolish.hidden = !isMine || b.kind === 'citadel';
  }

  function renderTutBanner() {
    if (!els.tutBanner) return;
    if (tutDone || replayState || !state || state.winner !== null) {
      els.tutBanner.hidden = true;
      return;
    }
    els.tutBanner.hidden = false;
    if (els.tutStepEl) els.tutStepEl.textContent = `${tutStep + 1}/${TUT_STEPS.length}`;
    if (els.tutTextEl) els.tutTextEl.textContent = TUT_STEPS[tutStep] || '';
  }

  function advanceTut(stepIndex) {
    if (tutDone || replayState || tutStep !== stepIndex) return;
    tutStep += 1;
    if (tutStep >= TUT_STEPS.length) {
      tutDone = true;
      try { localStorage.setItem('rtsTutDone', '1'); } catch {}
      setHint('Обучение пройдено! Развивайте Эпохи и берите Цитадель врага!');
    }
    renderTutBanner();
  }

  function centerOnPlayerCitadel() {
    const cw = canvas.clientWidth || window.innerWidth || 800;
    const ch = canvas.clientHeight || window.innerHeight || 420;
    const isLandscape = cw >= ch;
    const gw = state?.gridW || GRID_W;
    const gh = state?.gridH || GRID_H;
    const gx = isLandscape ? gw * 0.48 : gw * 0.36;
    const gy = isLandscape ? gh * 0.50 : gh * 0.60;
    const iso = gridToIso(gx, gy);
    uiState.cam.x = -iso.x;
    uiState.cam.y = -iso.y - (isLandscape ? 8 : 0);
    const fitZoom = Math.min((cw * 0.92) / (gw * 50), (ch * 0.84) / (gh * 42));
    uiState.cam.zoom = clampZoom(isLandscape ? Math.max(0.58, Math.min(1.45, fitZoom)) : Math.max(0.58, fitZoom * 1.15));
    clampCamera();
  }

  function setHint(msg) {
    if (els.hint) els.hint.textContent = msg;
  }

  function renderDeckCards() {
    if (!state || !els.cards) return;
    const me = state.players[0];
    els.tabs.forEach(t => t.classList.toggle('active', t.dataset.rtsTab === uiState.tab));

    if (uiState.tab === 'build') {
      const cardsHtml = BUILD_ORDER.map(id => {
        const b = BUILDINGS[id];
        const cost = getBuildCost(state, 0, id);
        const locked = me.age < b.minAge;
        const canAfford = me.wood >= cost.wood && me.ore >= cost.ore && me.gold >= cost.gold;
        const active = uiState.selectedBuild === id;
        const thumbSrc = id === 'tower' && me.age >= 2 ? 'rts/tower_2.webp' : BUILD_THUMBS[id];
        const media = thumbSrc ? `<img class="rc-thumb" src="${thumbSrc}" alt="">` : `<span class="rc-ic">${b.icon}</span>`;
        return `<button type="button" class="rts-card${active ? ' sel' : ''}${locked || !canAfford ? ' dim' : ''}" data-build="${id}" ${locked ? 'disabled' : ''}>
          ${media}
          <b class="rc-nm">${b.name}</b>
          <small class="rc-cost">${locked ? `Эпоха ${b.minAge}` : fmtCost(cost)}</small>
        </button>`;
      }).join('');
      const demSel = uiState.selectedBuild === '_demolish';
      els.cards.innerHTML = cardsHtml + `<button type="button" class="rts-card${demSel ? ' sel' : ''}" data-build="_demolish">
        <span class="rc-ic">🧨</span>
        <b class="rc-nm">Снос</b>
        <small class="rc-cost">+50% рес.</small>
      </button>`;
    } else if (uiState.tab === 'units') {
      els.cards.innerHTML = UNIT_ORDER.map(id => {
        const u = UNITS[id];
        const cost = getUnitCost(state, 0, id);
        const locked = me.age < u.minAge;
        const canAfford = me.wood >= cost.wood && me.ore >= cost.ore && me.gold >= cost.gold;
        const thumbSrc = UNIT_THUMBS[id];
        const media = thumbSrc ? `<img class="rc-thumb" src="${thumbSrc}" alt="">` : `<span class="rc-ic">${u.icon}</span>`;
        return `<button type="button" class="rts-card${locked || !canAfford ? ' dim' : ''}" data-unit="${id}" ${locked ? 'disabled' : ''}>
          ${media}
          <b class="rc-nm">${u.name} ×${u.count}</b>
          <small class="rc-cost">${locked ? `Эпоха ${u.minAge}` : fmtCost(cost)}</small>
        </button>`;
      }).join('');
    } else {
      els.cards.innerHTML = SKILL_ORDER.map(id => {
        const s = SKILLS[id];
        const active = uiState.selectedSkill === id;
        const canAfford = me.energy >= s.energy;
        return `<button type="button" class="rts-card${active ? ' sel' : ''}${!canAfford ? ' dim' : ''}" data-skill="${id}">
          <span class="rc-ic">${s.icon}</span>
          <b class="rc-nm">${s.name}</b>
          <small class="rc-cost">⚡${s.energy}</small>
        </button>`;
      }).join('');
    }
  }

  function updateTopHud() {
    if (!state) return;
    const me = state.players[0];
    els.wood.textContent = Math.floor(me.wood);
    els.ore.textContent = Math.floor(me.ore);
    els.gold.textContent = Math.floor(me.gold);
    els.energy.textContent = Math.floor(me.energy);

    const left = state.maxTime - state.time;
    els.timer.textContent = state.suddenDeath ? '⚡ ШТУРМ!' : state.overdrive ? `⚡×1.5 ${fmtTime(left)}` : fmtTime(left);
    syncInspectBar();

    const c0 = state.buildings.find(b => b.owner === 0 && b.kind === 'citadel');
    const c1 = state.buildings.find(b => b.owner === 1 && b.kind === 'citadel');
    if (els.myHp) els.myHp.style.width = `${c0 ? Math.max(0, (c0.hp / c0.maxHp) * 100) : 0}%`;
    if (els.foeHp) els.foeHp.style.width = `${c1 ? Math.max(0, (c1.hp / c1.maxHp) * 100) : 0}%`;

    const ageSpec = AGES[me.age];
    if (els.ageBtn) {
      if (!ageSpec.nextCost) {
        els.ageBtn.disabled = true;
        els.ageBtn.textContent = '⚙️ Эпоха III (Макс)';
      } else {
        const c = ageSpec.nextCost;
        const ok = me.wood >= c.wood && me.ore >= c.ore && me.gold >= c.gold;
        els.ageBtn.disabled = !ok;
        els.ageBtn.textContent = `⬆️ Эпоха ${me.age + 1}`;
        els.ageBtn.title = `Перейти в Эпоху ${me.age + 1} (${fmtCost(c)})`;
      }
    }

    if (els.weatherPill) {
      const w = state.weather;
      if (w?.kind && w.active) {
        els.weatherPill.hidden = false;
        els.weatherPill.textContent = w.kind === 'freeze' ? `❄️ Ледостав ${Math.ceil(w.timer)}с` : `🏜️ Буря ${Math.ceil(w.timer)}с`;
      } else {
        els.weatherPill.hidden = true;
      }
    }
    if (els.stanceBtn) {
      const st = ARMY_STANCES[me.stance || 'assault'] || ARMY_STANCES.assault;
      els.stanceBtn.innerHTML = `${st.icon}<small>${st.name}</small>`;
    }
    if (els.supplyBadge) {
      const myB = state.buildings.filter(b => b.hp > 0 && b.owner === 0 && b.kind !== 'road' && b.kind !== 'bridge' && b.kind !== 'wall');
      const sup = myB.filter(b => b.supplied).length;
      els.supplyBadge.textContent = sup < myB.length ? `🔗 ${sup}/${myB.length} · Проложить!` : `🔗 ${sup}/${myB.length}`;
      els.supplyBadge.classList.toggle('warn', sup < myB.length);
      if (prevSuppliedCount !== null && sup < prevSuppliedCount && sup < myB.length && state.winner === null) {
        showAlert('⚠️ Артерия снабжения перерезана!');
      }
      prevSuppliedCount = sup;
    }
    if (els.quickMilitia) {
      const cm = UNITS.militia.cost;
      els.quickMilitia.classList.toggle('dim', me.wood < cm.wood || me.gold < cm.gold);
    }
    if (els.quickSaboteur) {
      const cs = UNITS.saboteur.cost;
      els.quickSaboteur.classList.toggle('dim', me.wood < cs.wood || me.ore < cs.ore || me.gold < cs.gold);
    }
    if (c0 && prevCitadelHp !== null && c0.hp < prevCitadelHp - 15 && state.winner === null) {
      showAlert('🚨 Ваша Цитадель под атакой!');
    }
    if (c0) prevCitadelHp = c0.hp;

    if (state.winner !== null && els.over && els.over.hidden) {
      els.over.hidden = false;
      const won = state.winner === 0;
      const st0 = state.stats?.[0] || { buildingsBuilt: 0, cartsDelivered: 0, unitsTrained: 0, enemyDestroyed: 0 };
      const stars = computeMatchStars({ winner: state.winner, enemyBuildingsDestroyed: st0.enemyDestroyed, playerAge: me.age });
      if (els.overStars) {
        els.overStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      }
      els.overTitle.textContent = state.winner === 'draw' ? 'Боевая ничья!' : won ? 'Победа! Цитадель взята!' : 'Поражение';
      if (replayState) {
        els.overSub.textContent = 'Повтор боя завершён!';
        if (els.overStats) els.overStats.innerHTML = '';
      } else {
        const res = recordRtsMatchResult(meta, { winner: state.winner, stars });
        meta = applyMatchStatsToQuests(res.meta, { winner: state.winner, buildingsBuilt: st0.buildingsBuilt, cartsDelivered: st0.cartsDelivered });
        let chBonus = 0;
        if (won && state.challenge?.day) {
          const chRes = claimDailyChallenge(meta, state.challenge.day);
          if (chRes.ok) {
            meta = chRes.meta;
            chBonus = chRes.reward;
          }
        }
        if (won && activeCampaignId) {
          const campRes = completeCampaignIsland(meta, activeCampaignId);
          if (campRes.ok) {
            meta = campRes.meta;
            chBonus += campRes.reward;
          }
        }
        meta = saveRtsMeta(meta);
        syncMetaHud();
        const deltaStr = res.trophyDelta >= 0 ? `+${res.trophyDelta}` : `${res.trophyDelta}`;
        els.overSub.textContent = won
          ? `Живые артерии обеспечили штурм! ${deltaStr} 🏆 · +${res.goldEarned + chBonus} 🪙${chBonus ? ' (Вызов дня!)' : ''}${res.chestReady ? ' · 🎁 Сундук готов!' : ''}`
          : `${deltaStr} 🏆 · +${res.goldEarned} 🪙 · Перерезайте мосты врага диверсантами!`;
        if (els.overStats) {
          els.overStats.innerHTML = `<span>🛒 Обозы: <b>${st0.cartsDelivered}</b></span><span>🏗️ Стройки: <b>${st0.buildingsBuilt}</b></span><span>⚔️ Отряды: <b>${st0.unitsTrained}</b></span><span>💥 Снесено: <b>${st0.enemyDestroyed}</b></span>`;
        }
        savedReplays = saveRtsReplay({
          seed: state.seed,
          location: state.location || state.biome,
          aiArchetype: state.aiArchetype,
          commander: state.players[0]?.commander || commanderId,
          winner: state.winner,
          duration: state.time,
          endTick: state.tick,
          commandLog: state.commandLog || [],
        }, savedReplays);
      }
      if (els.replayBtn) els.replayBtn.hidden = !(state.commandLog && state.commandLog.length > 0) && !replayState;
      renderTutBanner();
      if (!replayState && typeof onMatchEnd === 'function') onMatchEnd({ winner: state.winner, stars, meta });
      playSfx(won ? 'big' : 'turn');
    }
  }

  // Pointer pan, 2-finger pinch-to-zoom, hover range preview, wheel zoom, & tap-to-build / tap-to-cast
  const pointers = new Map();
  let drag = null;
  let pinchDist0 = 0;
  let pinchZoom0 = 1;

  function clampZoom(z) {
    return Math.max(0.55, Math.min(2.1, z));
  }

  function clampCamera() {
    const gw = state?.gridW || GRID_W;
    const gh = state?.gridH || GRID_H;
    const center = gridToIso(gw * 0.5, gh * 0.5);
    uiState.cam.x = Math.max(-center.x - 240, Math.min(-center.x + 240, uiState.cam.x));
    uiState.cam.y = Math.max(-center.y - 135, Math.min(-center.y + 135, uiState.cam.y));
  }

  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist0 = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      pinchZoom0 = uiState.cam.zoom;
      drag = null;
    } else if (pointers.size === 1) {
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, cx: uiState.cam.x, cy: uiState.cam.y, moved: false };
    }
  });

  canvas.addEventListener('pointermove', e => {
    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      uiState.cam.zoom = clampZoom(pinchZoom0 * (dist / pinchDist0));
      return;
    }
    if (!drag) {
      const rect = canvas.getBoundingClientRect();
      const { gx, gy } = screenToGrid(e.clientX - rect.left, e.clientY - rect.top, uiState.cam, rect.width, rect.height);
      const hx = Math.round(gx), hy = Math.round(gy);
      const gw = state?.gridW || GRID_W;
      const gh = state?.gridH || GRID_H;
      uiState.hoverCell = (hx >= 0 && hx < gw && hy >= 0 && hy < gh) ? { x: hx, y: hy } : null;
      return;
    }
    if (drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.sx;
    const dy = e.clientY - drag.sy;
    if (Math.hypot(dx, dy) > 7) drag.moved = true;
    if (drag.moved) {
      uiState.cam.x = drag.cx + dx / uiState.cam.zoom;
      uiState.cam.y = drag.cy + dy / uiState.cam.zoom;
      clampCamera();
    }
  });

  canvas.addEventListener('pointercancel', e => {
    pointers.delete(e.pointerId);
    if (drag && drag.id === e.pointerId) drag = null;
  });

  canvas.addEventListener('pointerup', e => {
    pointers.delete(e.pointerId);
    if (!drag || drag.id !== e.pointerId) return;
    const wasTap = !drag.moved;
    drag = null;
    if (!wasTap || !state || state.winner !== null || replayState) return;

    const rect = canvas.getBoundingClientRect();
    const { gx, gy } = screenToGrid(e.clientX - rect.left, e.clientY - rect.top, uiState.cam, rect.width, rect.height);
    const tx = Math.round(gx);
    const ty = Math.round(gy);

    if (uiState.settingRally) {
      const res = setRallyPoint(state, 0, tx, ty);
      uiState.settingRally = false;
      if (res.ok) {
        playSfx('score');
        setHint('🚩 Точка сбора установлена!');
      }
      return;
    }

    if (uiState.tab === 'skills' && uiState.selectedSkill) {
      const res = castCommanderSkill(state, 0, uiState.selectedSkill, gx, gy);
      if (res.ok) {
        playSfx(uiState.selectedSkill === 'barrage' ? 'big' : 'score');
        setHint(`Приказ «${SKILLS[uiState.selectedSkill].name}» выполнен!`);
        advanceTut(3);
        uiState.selectedSkill = null;
        renderDeckCards();
      } else {
        setHint('Недостаточно энергии штаба ⚡');
      }
      return;
    }

    if (uiState.tab === 'build' && uiState.selectedBuild === '_demolish') {
      const res = demolishBuilding(state, 0, tx, ty);
      if (res.ok) {
        playSfx('place');
        setHint('Постройка разобрана · возвращено 50% ресурсов');
        renderDeckCards();
        syncInspectBar();
      } else {
        setHint('Нажмите на свою постройку (кроме Цитадели) для сноса');
      }
      return;
    }

    const existing = getBuildingAt(state, tx, ty);
    if (existing) {
      uiState.selectedBuildingId = existing.id;
      syncInspectBar();
      return;
    }
    uiState.selectedBuildingId = null;
    syncInspectBar();

    if (uiState.tab === 'build' && uiState.selectedBuild) {
      const kindToBuild = (uiState.selectedBuild === 'road' && state.terrain[ty]?.[tx] === 'water')
        ? 'bridge'
        : uiState.selectedBuild;
      const res = buildStructure(state, 0, kindToBuild, tx, ty);
      if (res.ok) {
        playSfx('place');
        const b = BUILDINGS[kindToBuild];
        setHint(b.harvest && !res.building.supplied
          ? `${b.name} построена! Протяните к ней дорогу 🛤️ от Цитадели для обозов!`
          : `${b.name} построена!`);
        if (kindToBuild === 'lumber' || kindToBuild === 'mine' || kindToBuild === 'farm') advanceTut(0);
        else if (kindToBuild === 'road' || kindToBuild === 'bridge') advanceTut(1);
        renderDeckCards();
      } else {
        const reasons = {
          need_forest: 'Лесопилку нужно ставить рядом с лесом 🌲',
          need_mountain: 'Рудник ставится вплотную к горам ⛏️',
          need_water: 'Мост строится только на клетках реки 🌊',
          no_resources: 'Не хватает ресурсов для постройки',
          occupied: 'Клетка уже занята',
          too_far: 'Стройте на своём берегу или рядом со своими дорогами',
          blocked_terrain: 'Здесь нельзя строить (вода/скалы/чаща)',
        };
        setHint(reasons[res.reason] || 'Сюда нельзя поставить объект');
      }
    }
  });

  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    uiState.cam.zoom = Math.max(0.55, Math.min(2.1, uiState.cam.zoom * factor));
  }, { passive: false });

  canvas.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (!state || replayState) return;
    if (uiState.selectedBuild || uiState.selectedSkill || uiState.settingRally) {
      uiState.selectedBuild = null;
      uiState.selectedSkill = null;
      uiState.settingRally = false;
      renderDeckCards();
      setHint('Выбор отменён');
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const { gx, gy } = screenToGrid(e.clientX - rect.left, e.clientY - rect.top, uiState.cam, rect.width, rect.height);
    const rx = Math.round(gx), ry = Math.round(gy);
    if (castCommanderSkill(state, 0, 'flare', rx, ry).ok) {
      playSfx('place');
      setHint('🎯 Маяк установлен (ПКМ)');
      updateTopHud();
    }
  });
  if (els.alertBanner) els.alertBanner.onclick = centerOnPlayerCitadel;

  els.tabs.forEach(btn => {
    btn.onclick = () => {
      uiState.tab = btn.dataset.rtsTab;
      if (uiState.tab !== 'build') uiState.selectedBuild = null;
      else if (!uiState.selectedBuild) uiState.selectedBuild = 'road';
      if (uiState.tab !== 'skills') uiState.selectedSkill = null;
      renderDeckCards();
      setHint(
        uiState.tab === 'build'
          ? 'Выберите здание и нажмите на подсвеченную зелёную клетку карты'
          : uiState.tab === 'units'
            ? 'Нажмите на отряд для немедленной отправки из Казарм / Цитадели'
            : 'Выберите приказ штаба и укажите точку удара/манёвра на карте'
      );
    };
  });

  els.cards?.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn || !state || replayState) return;
    if (btn.dataset.build) {
      uiState.selectedBuild = uiState.selectedBuild === btn.dataset.build ? null : btn.dataset.build;
      if (uiState.selectedBuild === '_demolish') setHint('Нажмите на свою постройку на карте, чтобы снести и вернуть 50% ресурсов');
      else if (uiState.selectedBuild) setHint(BUILDINGS[uiState.selectedBuild].desc);
      renderDeckCards();
    } else if (btn.dataset.unit) {
      const res = trainSquad(state, 0, btn.dataset.unit);
      if (res.ok) {
        playSfx('meeple');
        setHint(`Отряд «${UNITS[btn.dataset.unit].name}» выступил в поход!`);
        advanceTut(2);
        renderDeckCards();
      } else {
        setHint('Не хватает ресурсов на отряд');
      }
    } else if (btn.dataset.skill) {
      uiState.selectedSkill = uiState.selectedSkill === btn.dataset.skill ? null : btn.dataset.skill;
      if (uiState.selectedSkill) setHint(`${SKILLS[uiState.selectedSkill].desc} — нажмите на карту!`);
      renderDeckCards();
    }
  });

  if (els.ageBtn) {
    els.ageBtn.onclick = () => {
      if (!state || replayState) return;
      const res = upgradeAge(state, 0);
      if (res.ok) {
        playSfx('big');
        setHint(`Переход завершён: ${AGES[res.age].name}! Открыты новые войска и технологии!`);
        renderDeckCards();
        updateTopHud();
      }
    };
  }

  if (els.speedBtn) {
    els.speedBtn.onclick = () => {
      if (pvpChannel) {
        simSpeed = 1;
      } else {
        simSpeed = simSpeed === 1 ? 1.5 : simSpeed === 1.5 ? 2 : simSpeed === 2 ? 0 : 1;
      }
      syncSpeedBtn();
    };
  }
  if (els.tutSkipBtn) {
    els.tutSkipBtn.onclick = () => {
      tutDone = true;
      try { localStorage.setItem('rtsTutDone', '1'); } catch {}
      renderTutBanner();
    };
  }
  if (els.replayBtn) {
    els.replayBtn.onclick = () => {
      if (!state) return;
      const log = [...(state.commandLog || [])];
      const seed = state.seed;
      const biome = state.biome;
      const aiArchetype = state.aiArchetype;
      const endTick = state.tick;
      cancelAnimationFrame(rafId);
      replayState = { log, cursor: 0, endTick };
      simSpeed = 2;
      syncSpeedBtn();
      state = createRtsMatch({ seed, biome, aiArchetype, vsBot: false, recordCommands: false });
      while (replayState.cursor < replayState.log.length && replayState.log[replayState.cursor].tick <= 0) {
        applyRtsCommand(state, replayState.log[replayState.cursor++]);
      }
      if (els.over) els.over.hidden = true;
      uiState.selectedBuild = null;
      uiState.selectedSkill = null;
      renderTutBanner();
      renderDeckCards();
      updateTopHud();
      setHint('🎬 Повтор боя (×2) — нажмите «Новый бой» или ← для выхода');
      lastTs = 0;
      accum = 0;
      rafId = requestAnimationFrame(frame);
    };
  }

  if (els.homeBtn) els.homeBtn.onclick = centerOnPlayerCitadel;
  if (els.fsBtn) {
    const canFs = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
    if (!canFs) {
      els.fsBtn.hidden = true;
    } else {
      const syncFsIcon = () => {
        const active = !!(document.fullscreenElement || document.webkitFullscreenElement);
        els.fsBtn.textContent = active ? '🗗' : '⛶';
      };
      els.fsBtn.onclick = () => {
        const active = !!(document.fullscreenElement || document.webkitFullscreenElement);
        if (active) {
          (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
        } else {
          const el = document.documentElement;
          (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)?.catch?.(() => {});
        }
      };
      document.addEventListener('fullscreenchange', syncFsIcon);
      document.addEventListener('webkitfullscreenchange', syncFsIcon);
    }
  }
  let resizeTimer = 0;
  const onViewportChange = () => {
    if (root.hidden || !state) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (!root.hidden && state) centerOnPlayerCitadel(); }, 80);
  };
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('orientationchange', onViewportChange);
  if (els.supplyBadge) {
    els.supplyBadge.onclick = () => {
      if (!state || replayState) return;
      const res = autoConnectRoads(state, 0);
      if (res.ok) {
        playSfx('place');
        advanceTut(1);
        renderDeckCards();
        updateTopHud();
        setHint(`🛤️ Авто-дорога проложена (${res.built} звеньев)!`);
      } else {
        setHint(res.reason === 'all_supplied' ? 'Все ваши здания уже подключены к Цитадели!' : 'Не хватает дерева или нет пути для дороги');
      }
    };
  }
  const quickTrain = unitId => {
    if (!state || replayState) return;
    const res = trainSquad(state, 0, unitId);
    if (res.ok) {
      playSfx('meeple');
      advanceTut(2);
      setHint(`Отряд «${UNITS[unitId].name}» выступил в поход!`);
      renderDeckCards();
      updateTopHud();
    } else {
      setHint('Не хватает ресурсов на отряд');
    }
  };
  if (els.emoteBtn && els.emotePop) {
    els.emoteBtn.onclick = () => { els.emotePop.hidden = !els.emotePop.hidden; };
    els.emoteItems.forEach(btn => {
      btn.onclick = () => {
        const em = btn.dataset.rtsEmote;
        els.emotePop.hidden = true;
        if (!state || !em) return;
        const c0 = state.buildings.find(b => b.owner === 0 && b.kind === 'citadel');
        if (c0) state.effects.push({ kind: 'loot', x: c0.x, y: c0.y, text: em, color: '#fde047', ttl: 1.6, maxTtl: 1.6 });
        pvpChannel?.sendEmote(em);
        playSfx('place');
      };
    });
  }
  if (els.replayList) {
    els.replayList.addEventListener('click', e => {
      const btn = e.target.closest('[data-play-replay]');
      if (!btn) return;
      const rep = savedReplays[Number(btn.dataset.playReplay)];
      if (!rep) return;
      if (els.metaModal) els.metaModal.hidden = true;
      if (els.preMatch) els.preMatch.hidden = true;
      startNewMatch({
        seed: rep.seed,
        biome: rep.location,
        aiArchetype: rep.aiArchetype,
        commander: rep.commander,
        vsBot: false,
        recordCommands: false,
      });
      replayState = { log: rep.commandLog || [], cursor: 0, endTick: rep.endTick || 100 };
      simSpeed = 2;
      syncSpeedBtn();
      setHint('🎬 Просмотр сохранённого повтора (×2)');
    });
  }
  if (els.quickMilitia) els.quickMilitia.onclick = () => quickTrain('militia');
  if (els.quickSaboteur) els.quickSaboteur.onclick = () => quickTrain('saboteur');

  if (els.inspClose) {
    els.inspClose.onclick = () => { uiState.selectedBuildingId = null; syncInspectBar(); };
  }
  if (els.inspUpgrade) {
    els.inspUpgrade.onclick = () => {
      if (!state || replayState) return;
      const b = state.buildings.find(x => x.hp > 0 && x.id === uiState.selectedBuildingId);
      if (!b) return;
      const res = upgradeBuilding(state, 0, b.x, b.y);
      if (res.ok) {
        playSfx('big');
        buzz(25);
        syncInspectBar();
        updateTopHud();
        renderDeckCards();
        setHint(`⬆️ Здание улучшено до Ур.${res.level}!`);
      } else {
        setHint('Не хватает ресурсов для улучшения');
      }
    };
  }
  if (els.stanceBtn) {
    const order = ['assault', 'defend', 'raid'];
    els.stanceBtn.onclick = () => {
      if (!state || replayState) return;
      const cur = state.players[0]?.stance || 'assault';
      const next = order[(order.indexOf(cur) + 1) % order.length];
      setArmyStance(state, 0, next);
      playSfx('place');
      updateTopHud();
      setHint(`Стойка армии: ${ARMY_STANCES[next].icon} ${ARMY_STANCES[next].name}`);
    };
  }
  if (els.inspRepair) {
    els.inspRepair.onclick = () => {
      if (!state || replayState) return;
      const b = state.buildings.find(x => x.hp > 0 && x.id === uiState.selectedBuildingId);
      if (!b) return;
      const res = repairBuilding(state, 0, b.x, b.y);
      if (res.ok) {
        playSfx('score');
        syncInspectBar();
        updateTopHud();
        setHint('🔧 Постройка отремонтирована!');
      } else {
        setHint('Нужно 20 🌲 и 15 🪙 для ремонта');
      }
    };
  }
  if (els.inspConnect) {
    els.inspConnect.onclick = () => {
      if (!state || replayState) return;
      const b = state.buildings.find(x => x.hp > 0 && x.id === uiState.selectedBuildingId);
      if (!b) return;
      const res = autoConnectRoads(state, 0, b);
      if (res.ok) {
        playSfx('place');
        advanceTut(1);
        syncInspectBar();
        updateTopHud();
        setHint('🛤️ Дорога к зданию проложена!');
      } else {
        setHint('Не хватает дерева или нет пути для дороги');
      }
    };
  }
  if (els.inspRally) {
    els.inspRally.onclick = () => {
      uiState.settingRally = true;
      setHint('🚩 Нажмите на любую точку карты для установки точки сбора!');
    };
  }
  if (els.inspDemolish) {
    els.inspDemolish.onclick = () => {
      if (!state || replayState) return;
      const b = state.buildings.find(x => x.hp > 0 && x.id === uiState.selectedBuildingId);
      if (!b) return;
      const res = demolishBuilding(state, 0, b.x, b.y);
      if (res.ok) {
        playSfx('place');
        uiState.selectedBuildingId = null;
        syncInspectBar();
        renderDeckCards();
        updateTopHud();
        setHint('Постройка разобрана · возвращено 50% ресурсов');
      }
    };
  }
  if (els.zoomInBtn) els.zoomInBtn.onclick = () => { uiState.cam.zoom = clampZoom(uiState.cam.zoom * 1.18); };
  if (els.zoomOutBtn) els.zoomOutBtn.onclick = () => { uiState.cam.zoom = clampZoom(uiState.cam.zoom * 0.84); };
  const savePrefs = () => {
    try {
      localStorage.setItem('rtsPrefsV1', JSON.stringify({
        biome: BIOMES[biomeIdx].id,
        ai: AI_MODES[aiIdx].id,
        commander: commanderId,
      }));
    } catch {}
  };
  try {
    const saved = JSON.parse(localStorage.getItem('rtsPrefsV1') || 'null');
    if (saved) {
      const bi = BIOMES.findIndex(b => b.id === saved.biome);
      if (bi >= 0) biomeIdx = bi;
      const ai = AI_MODES.findIndex(a => a.id === saved.ai);
      if (ai >= 0) aiIdx = ai;
      if (saved.commander) commanderId = saved.commander;
    }
  } catch {}
  els.locCards.forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.rtsLoc;
      const idx = BIOMES.findIndex(b => b.id === id);
      if (idx >= 0) biomeIdx = idx;
      els.locCards.forEach(c => c.classList.toggle('on', c === btn));
      savePrefs();
    };
  });
  els.aiPicks.forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.rtsAi;
      const idx = AI_MODES.findIndex(a => a.id === id);
      if (idx >= 0) aiIdx = idx;
      els.aiPicks.forEach(c => c.classList.toggle('on', c === btn));
      savePrefs();
    };
  });
  els.cmdPicks.forEach(btn => {
    btn.onclick = () => {
      commanderId = btn.dataset.rtsCmd || 'logist';
      els.cmdPicks.forEach(c => c.classList.toggle('on', c === btn));
      savePrefs();
    };
  });
  const renderCampaignRow = () => {
    if (!els.campaignRow) return;
    const cleared = meta.campaignCleared || [];
    els.campaignRow.innerHTML = RTS_CAMPAIGN_ISLANDS.map((isl, idx) => {
      const done = cleared.includes(isl.id);
      const unlocked = idx === 0 || cleared.includes(RTS_CAMPAIGN_ISLANDS[idx - 1].id);
      const on = selectedCampaignId === isl.id;
      return `<button type="button" class="rts-camp-chip${on ? ' on' : ''}${done ? ' done' : ''}" data-camp-id="${isl.id}" ${unlocked ? '' : 'disabled'}>
        <b>${isl.boss ? '👑 ' : ''}${isl.num}. ${isl.title}</b>
        <small>${done ? '✓ Пройден' : unlocked ? `+${isl.reward} 🪙` : '🔒 Закрыт'}</small>
      </button>`;
    }).join('');
  };
  if (els.campaignRow) {
    els.campaignRow.addEventListener('click', e => {
      const btn = e.target.closest('[data-camp-id]');
      if (!btn || btn.disabled) return;
      selectedCampaignId = btn.dataset.campId;
      const isl = RTS_CAMPAIGN_ISLANDS.find(x => x.id === selectedCampaignId);
      if (isl) {
        const idx = BIOMES.findIndex(b => b.id === isl.location);
        if (idx >= 0) biomeIdx = idx;
        els.locCards.forEach(c => c.classList.toggle('on', c.dataset.rtsLoc === isl.location));
      }
      renderCampaignRow();
    });
  }
  if (els.passStrip) {
    els.passStrip.addEventListener('click', e => {
      const btn = e.target.closest('[data-claim-pass]');
      if (!btn || btn.disabled) return;
      const res = claimPassTier(meta, btn.dataset.claimPass);
      if (!res.ok) return;
      meta = saveRtsMeta(res.meta);
      syncMetaHud();
      playSfx('big');
      setHint(`🎖️ Награда пропуска: +${res.reward} 🪙!`);
    });
  }
  els.modeTabs.forEach(btn => {
    btn.onclick = () => {
      matchMode = btn.dataset.rtsMode || 'ai';
      els.modeTabs.forEach(c => c.classList.toggle('on', c === btn));
      if (els.campaignRow) {
        els.campaignRow.hidden = matchMode !== 'campaign';
        if (matchMode === 'campaign') renderCampaignRow();
      }
      if (els.dailyBox) {
        els.dailyBox.hidden = matchMode !== 'daily';
        if (matchMode === 'daily') {
          dailyChallenge = getDailyChallenge();
          if (els.dailyTitle) els.dailyTitle.textContent = `🏆 ${dailyChallenge.title} (+${dailyChallenge.reward} 🪙)`;
          if (els.dailyDesc) els.dailyDesc.textContent = dailyChallenge.desc;
        }
      }
      if (els.pvpRow) els.pvpRow.hidden = matchMode !== 'pvp';
    };
  });
  const initPvpRoom = (role, codeInput) => {
    pvpChannel?.close?.();
    pvpSeed = Date.now() & 0x7fffffff;
    pvpRoomCode = codeInput || newRtsRoomCode();
    if (els.pvpCodeInput) els.pvpCodeInput.value = pvpRoomCode;
    pvpChannel = createRtsPvpChannel({
      roomCode: pvpRoomCode,
      role,
      seed: pvpSeed,
      location: BIOMES[biomeIdx].id,
      commander: commanderId,
      db: window.firebaseDb || null,
      onStatus: msg => { if (els.pvpStatus) els.pvpStatus.textContent = msg; },
      onPeerReady: info => {
        if (els.pvpStatus) els.pvpStatus.textContent = `✅ Соперник подключён (${pvpRoomCode})`;
        if (els.preMatch && !els.preMatch.hidden) {
          els.preMatch.hidden = true;
          startNewMatch({
            seed: info.seed || pvpSeed,
            biome: info.location || BIOMES[biomeIdx].id,
            vsBot: false,
            commander: commanderId,
          });
        }
      },
      onRemoteCommand: entry => {
        if (state && entry) applyRtsCommand(state, { ...entry, owner: 1 });
      },
      onRemoteEmote: em => {
        if (!state || !em) return;
        const c1 = state.buildings.find(b => b.owner === 1 && b.kind === 'citadel');
        if (c1) state.effects.push({ kind: 'loot', x: c1.x, y: c1.y, text: em, color: '#fca5a5', ttl: 1.6, maxTtl: 1.6 });
      },
    });
    pvpChannel.start();
  };
  if (els.pvpFindBtn) {
    els.pvpFindBtn.onclick = () => {
      mmHandle?.cancel?.();
      mmHandle = startRtsMatchmaking({
        trophies: meta.trophies || 0,
        location: BIOMES[biomeIdx].id,
        commander: commanderId,
        db: window.firebaseDb || null,
        botFallbackMs: 10000,
        onStatus: msg => { if (els.pvpStatus) els.pvpStatus.textContent = msg; },
        onMatched: m => {
          if (m.mode === 'pvp') {
            initPvpRoom(m.role, m.roomCode);
          } else {
            if (els.preMatch) els.preMatch.hidden = true;
            startNewMatch({
              seed: m.seed,
              biome: m.location || BIOMES[biomeIdx].id,
              aiArchetype: m.aiArchetype || 'imperial',
              difficulty: m.difficulty || 'normal',
              commander: commanderId,
              vsBot: true,
            });
          }
        },
      });
    };
  }
  if (els.pvpCreateBtn) els.pvpCreateBtn.onclick = () => initPvpRoom('host', '');
  if (els.pvpJoinBtn) {
    els.pvpJoinBtn.onclick = () => {
      const code = String(els.pvpCodeInput?.value || '').trim().toUpperCase();
      if (code.length >= 4) initPvpRoom('guest', code);
    };
  }
  if (els.startMatchBtn) {
    els.startMatchBtn.onclick = () => {
      if (els.preMatch) els.preMatch.hidden = true;
      activeCampaignId = null;
      if (matchMode === 'campaign') {
        const isl = RTS_CAMPAIGN_ISLANDS.find(x => x.id === selectedCampaignId) || RTS_CAMPAIGN_ISLANDS[0];
        activeCampaignId = isl.id;
        startNewMatch({
          seed: 9000 + isl.num * 77,
          biome: isl.location,
          aiArchetype: isl.aiArchetype,
          difficulty: isl.difficulty,
          commander: commanderId,
        });
      } else if (matchMode === 'daily') {
        dailyChallenge = getDailyChallenge();
        startNewMatch({
          seed: dailyChallenge.seed,
          biome: dailyChallenge.location,
          aiArchetype: dailyChallenge.aiArchetype,
          commander: commanderId,
          challenge: dailyChallenge,
        });
      } else {
        startNewMatch({
          biome: BIOMES[biomeIdx].id,
          aiArchetype: AI_MODES[aiIdx].id,
          commander: commanderId,
          vsBot: matchMode !== 'pvp',
        });
      }
    };
  }
  if (els.metaBtn && els.metaModal) {
    els.metaBtn.onclick = () => {
      syncMetaHud();
      els.metaModal.hidden = false;
    };
  }
  if (els.metaClose && els.metaModal) {
    els.metaClose.onclick = () => { els.metaModal.hidden = true; };
    els.metaModal.addEventListener('click', e => {
      if (e.target === els.metaModal) els.metaModal.hidden = true;
    });
  }
  if (els.chestBtn) {
    els.chestBtn.onclick = () => {
      const res = claimVictoryChest(meta);
      if (!res.ok) return;
      meta = saveRtsMeta(res.meta);
      syncMetaHud();
      playSfx('big');
      setHint(`🎁 Сундук открыт: +${res.goldBonus} 🪙${res.bonusCard ? ` и карта ${(UNITS[res.bonusCard] || BUILDINGS[res.bonusCard]).name} улучшена!` : '!'}`);
    };
  }
  if (els.cardUpgrades) {
    els.cardUpgrades.addEventListener('click', e => {
      const btn = e.target.closest('[data-upg-card]');
      if (!btn) return;
      const res = upgradeCard(meta, btn.dataset.upgCard);
      if (!res.ok) return;
      meta = saveRtsMeta(res.meta);
      if (state) state.cardLevels = { ...meta.cards };
      syncMetaHud();
      playSfx('score');
    });
  }
  if (els.questList) {
    els.questList.addEventListener('click', e => {
      const btn = e.target.closest('[data-claim-quest]');
      if (!btn) return;
      const res = claimRtsQuest(meta, btn.dataset.claimQuest);
      if (!res.ok) return;
      meta = saveRtsMeta(res.meta);
      syncMetaHud();
      playSfx('big');
      setHint(`📋 Награда за задание: +${res.reward} 🪙!`);
    });
  }
  if (els.skinGrid) {
    els.skinGrid.addEventListener('click', e => {
      const btn = e.target.closest('[data-skin-id]');
      if (!btn) return;
      const res = buyOrEquipSkin(meta, btn.dataset.skinId);
      if (!res.ok) {
        setHint(`Недостаточно боевого золота (нужно ${res.cost} 🪙)`);
        return;
      }
      meta = saveRtsMeta(res.meta);
      syncMetaHud();
      playSfx('score');
    });
  }

  const onKeyDown = e => {
    if (root.hidden) return;
    if (e.key === 'Escape') {
      if (els.metaModal && !els.metaModal.hidden) { els.metaModal.hidden = true; return; }
      if (els.emotePop && !els.emotePop.hidden) { els.emotePop.hidden = true; return; }
      if (uiState.selectedBuildingId) { uiState.selectedBuildingId = null; syncInspectBar(); return; }
    }
    if (!state || (els.metaModal && !els.metaModal.hidden)) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const k = e.key.toLowerCase();
    if (e.key.startsWith('Arrow')) { heldKeys.add(e.key); return; }
    if (k === 'q') { root.querySelector('[data-rts-tab="build"]')?.click(); }
    else if (k === 'w') { root.querySelector('[data-rts-tab="units"]')?.click(); }
    else if (k === 'e') { root.querySelector('[data-rts-tab="skills"]')?.click(); }
    else if (k === 'x') { els.speedBtn?.click(); }
    else if (k === 'p' && !pvpChannel) { simSpeed = simSpeed === 0 ? 1 : 0; syncSpeedBtn(); }
    else if (e.key === ' ') { e.preventDefault(); centerOnPlayerCitadel(); }
    else if (e.key === '+' || e.key === '=') { uiState.cam.zoom = clampZoom(uiState.cam.zoom * 1.15); }
    else if (e.key === '-') { uiState.cam.zoom = clampZoom(uiState.cam.zoom * 0.87); }
    else if (/^[1-9]$/.test(e.key)) {
      const card = els.cards?.querySelectorAll('.rts-card')?.[Number(e.key) - 1];
      if (card && !card.disabled) card.click();
    }
  };
  const onKeyUp = e => { heldKeys.delete(e.key); };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  if (els.minimap) {
    let mmDrag = false;
    const panToMinimap = e => {
      const rect = els.minimap.getBoundingClientRect();
      const gw = state?.gridW || GRID_W;
      const gh = state?.gridH || GRID_H;
      const gx = Math.max(0, Math.min(gw - 1, ((e.clientX - rect.left) / rect.width) * gw));
      const gy = Math.max(0, Math.min(gh - 1, ((e.clientY - rect.top) / rect.height) * gh));
      const iso = gridToIso(gx, gy);
      uiState.cam.x = -iso.x;
      uiState.cam.y = -iso.y;
      clampCamera();
    };
    els.minimap.addEventListener('pointerdown', e => { mmDrag = true; els.minimap.setPointerCapture?.(e.pointerId); panToMinimap(e); });
    els.minimap.addEventListener('pointermove', e => { if (mmDrag) panToMinimap(e); });
    els.minimap.addEventListener('pointerup', () => { mmDrag = false; });
    els.minimap.addEventListener('pointercancel', () => { mmDrag = false; });
  }
  if (els.rematchBtn) els.rematchBtn.onclick = () => startNewMatch({ biome: BIOMES[biomeIdx].id, aiArchetype: AI_MODES[aiIdx].id });
  const handleExit = () => {
    stop();
    if (typeof onExit === 'function') onExit();
  };
  if (els.exitBtn) els.exitBtn.onclick = handleExit;
  if (els.backBtn) els.backBtn.onclick = handleExit;
  if (els.preBackBtn) els.preBackBtn.onclick = handleExit;

  function frame(ts) {
    if (!state) return;
    if (!lastTs) lastTs = ts;
    const rawDt = Math.min(0.15, (ts - lastTs) / 1000);
    if (heldKeys.size > 0) {
      const pan = (420 * rawDt) / uiState.cam.zoom;
      if (heldKeys.has('ArrowLeft')) uiState.cam.x += pan;
      if (heldKeys.has('ArrowRight')) uiState.cam.x -= pan;
      if (heldKeys.has('ArrowUp')) uiState.cam.y += pan;
      if (heldKeys.has('ArrowDown')) uiState.cam.y -= pan;
      clampCamera();
    }
    const elapsed = rawDt * simSpeed;
    lastTs = ts;
    accum += elapsed;
    while (accum >= 0.05) {
      if (!introActive) {
        stepRts(state, 0.05);
        if (pvpChannel && Array.isArray(state.commandLog)) {
          while (lastSentCmdIdx < state.commandLog.length) {
            const entry = state.commandLog[lastSentCmdIdx++];
            if (entry && entry.owner === 0) pvpChannel.sendCommand(entry);
          }
        }
        if (replayState) {
          while (replayState.cursor < replayState.log.length && replayState.log[replayState.cursor].tick <= state.tick) {
            applyRtsCommand(state, replayState.log[replayState.cursor++]);
          }
          if (state.tick >= replayState.endTick && state.winner === null) {
            state.winner = 'draw';
          }
        }
      }
      accum -= 0.05;
    }
    renderRtsFrame(ctx, canvas, state, uiState, images);
    if (minimapCtx && els.minimap) {
      renderRtsMinimap(minimapCtx, els.minimap, state, uiState.cam, canvas.clientWidth, canvas.clientHeight);
    }
    if (++hudTick % 6 === 0) {
      updateTopHud();
      renderDeckCards();
    }
    rafId = requestAnimationFrame(frame);
  }

  function startNewMatch(opts = {}) {
    cancelAnimationFrame(rafId);
    replayState = null;
    simSpeed = 1;
    lastSentCmdIdx = 0;
    syncSpeedBtn();
    const biomeId = opts.biome || BIOMES[biomeIdx].id;
    const archId = opts.aiArchetype || AI_MODES[aiIdx].id;
    meta = syncDailyQuests(loadRtsMeta());
    prevSuppliedCount = null;
    prevCitadelHp = null;
    if (els.alertBanner) els.alertBanner.hidden = true;
    syncMetaHud();
    state = createRtsMatch({ seed: Date.now() & 0x7fffffff, biome: biomeId, aiArchetype: archId, commander: commanderId, cardLevels: meta.cards, ...opts });
    if (els.over) els.over.hidden = true;
    if (els.metaModal) els.metaModal.hidden = true;
    if (els.preMatch) els.preMatch.hidden = true;
    uiState.tab = 'build';
    uiState.selectedBuild = 'lumber';
    uiState.selectedSkill = null;
    uiState.selectedBuildingId = null;
    uiState.settingRally = false;
    syncInspectBar();
    centerOnPlayerCitadel();
    renderTutBanner();
    renderDeckCards();
    updateTopHud();
    setHint('Постройте Лесопилку у леса 🌲, Рудник у гор ⛏️ и соедините их Дорогой 🛤️ с Цитаделью!');
    clearInterval(introTimer);
    introActive = false;
    if (els.introOverlay && !opts.skipIntro && !replayState) {
      introActive = true;
      let count = 3;
      els.introOverlay.hidden = false;
      els.introOverlay.classList.remove('parting');
      if (els.introSub) els.introSub.textContent = 'Разведка острова...';
      if (els.introNum) els.introNum.textContent = '3';
      playSfx('place');
      introTimer = setInterval(() => {
        count -= 1;
        if (count > 0) {
          if (els.introNum) els.introNum.textContent = String(count);
          if (count === 1) els.introOverlay?.classList.add('parting');
          playSfx('place');
        } else if (count === 0) {
          if (els.introNum) els.introNum.textContent = '⚔️ В БОЙ!';
          if (els.introSub) els.introSub.textContent = 'Удачи, Командир!';
          playSfx('big');
          buzz(30);
        } else {
          clearInterval(introTimer);
          introActive = false;
          if (els.introOverlay) els.introOverlay.hidden = true;
        }
      }, 650);
    }
    lastTs = 0;
    accum = 0;
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    cancelAnimationFrame(rafId);
    rafId = 0;
    heldKeys.clear();
    clearTimeout(alertTimer);
    clearInterval(introTimer);
    introActive = false;
    if (els.introOverlay) els.introOverlay.hidden = true;
    mmHandle?.cancel?.();
    mmHandle = null;
    pvpChannel?.close?.();
    pvpChannel = null;
    state = null;
  }

  function openPreMatch() {
    stop();
    const curLoc = BIOMES[biomeIdx].id;
    const curAi = AI_MODES[aiIdx].id;
    els.locCards.forEach(c => c.classList.toggle('on', c.dataset.rtsLoc === curLoc));
    els.aiPicks.forEach(c => c.classList.toggle('on', c.dataset.rtsAi === curAi));
    els.cmdPicks.forEach(c => c.classList.toggle('on', c.dataset.rtsCmd === commanderId));
    if (els.over) els.over.hidden = true;
    if (els.metaModal) els.metaModal.hidden = true;
    if (els.preMatch) els.preMatch.hidden = false;
  }

  return { startNewMatch, openPreMatch, stop, getState: () => state };
}
