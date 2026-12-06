// Meta-progression for "Living Arteries" (Живые Артерии):
// Leagues, Trophies, Victory Chests, Card Upgrades (Lv. 1-5), and Match Stars.

export const RTS_META_KEY = 'rtsMetaV1';

export const RTS_LEAGUES = [
  { id: 'bronze', name: 'Бронза', icon: '🥉', min: 0 },
  { id: 'silver', name: 'Серебро', icon: '🥈', min: 100 },
  { id: 'gold', name: 'Золото', icon: '🥇', min: 250 },
  { id: 'crystal', name: 'Кристалл', icon: '💎', min: 500 },
  { id: 'master', name: 'Мастер', icon: '👑', min: 800 },
  { id: 'legend', name: 'Легенда', icon: '🔥', min: 1200 },
];

export const UPGRADABLE_CARDS = [
  'militia', 'archer', 'saboteur', 'knight', 'engineer', 'golem',
  'tower', 'mortar', 'tesla',
];

export const MAX_CARD_LEVEL = 5;

export const RTS_SKINS = [
  { id: 'classic', name: 'Классика', icon: '🛡️', cost: 0, aura: '#38bdf8', road: '#fbbf24' },
  { id: 'imperial_gold', name: 'Золотая Империя', icon: '👑', cost: 180, aura: '#fbbf24', road: '#fde047' },
  { id: 'neon_steam', name: 'Неоновый Пар', icon: '⚡', cost: 260, aura: '#22d3ee', road: '#67e8f9' },
  { id: 'frost_bastion', name: 'Ледяной Бастион', icon: '❄️', cost: 320, aura: '#93c5fd', road: '#bae6fd' },
];

export const RTS_DAILY_QUESTS = [
  { id: 'build5', title: 'Построить 5 зданий', goal: 5, reward: 60, stat: 'buildingsBuilt' },
  { id: 'carts6', title: 'Доставить 6 обозов', goal: 6, reward: 70, stat: 'cartsDelivered' },
  { id: 'win1', title: 'Одержать 1 победу', goal: 1, reward: 90, stat: 'wins' },
];

export function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getSkinById(skinId) {
  return RTS_SKINS.find(s => s.id === skinId) || RTS_SKINS[0];
}

export function createDefaultRtsMeta() {
  const cards = {};
  for (const id of UPGRADABLE_CARDS) cards[id] = 1;
  return {
    trophies: 0,
    wins: 0,
    losses: 0,
    gold: 80,
    chestWins: 0,
    cards,
    skin: 'classic',
    ownedSkins: ['classic'],
    questDay: '',
    quests: { build5: 0, carts6: 0, win1: 0 },
    claimedQuests: [],
    claimedChallengeDay: '',
    campaignCleared: [],
    passClaimed: [],
  };
}

export function getLeagueForTrophies(trophies = 0) {
  const t = Math.max(0, Number(trophies) || 0);
  let current = RTS_LEAGUES[0];
  let next = RTS_LEAGUES[1] || null;
  for (let i = 0; i < RTS_LEAGUES.length; i++) {
    if (t >= RTS_LEAGUES[i].min) {
      current = RTS_LEAGUES[i];
      next = RTS_LEAGUES[i + 1] || null;
    }
  }
  return {
    ...current,
    trophies: t,
    nextMin: next ? next.min : null,
    nextName: next ? next.name : null,
  };
}

export function statMultiplierForLevel(level = 1) {
  const lv = Math.max(1, Math.min(MAX_CARD_LEVEL, Number(level) || 1));
  return 1 + (lv - 1) * 0.08;
}

export function getCardUpgradeCost(level = 1) {
  const lv = Math.max(1, Number(level) || 1);
  if (lv >= MAX_CARD_LEVEL) return null;
  return lv * 60;
}

export function normalizeRtsMeta(raw) {
  const def = createDefaultRtsMeta();
  if (!raw || typeof raw !== 'object') return def;
  const cards = { ...def.cards };
  if (raw.cards && typeof raw.cards === 'object') {
    for (const id of UPGRADABLE_CARDS) {
      const lv = Number(raw.cards[id]);
      if (Number.isFinite(lv)) {
        cards[id] = Math.max(1, Math.min(MAX_CARD_LEVEL, Math.round(lv)));
      }
    }
  }
  const ownedSkins = Array.isArray(raw.ownedSkins)
    ? [...new Set(['classic', ...raw.ownedSkins.filter(id => RTS_SKINS.some(s => s.id === id))])]
    : ['classic'];
  const skin = ownedSkins.includes(raw.skin) ? raw.skin : 'classic';
  const quests = { build5: 0, carts6: 0, win1: 0 };
  if (raw.quests && typeof raw.quests === 'object') {
    for (const q of RTS_DAILY_QUESTS) {
      quests[q.id] = Math.max(0, Math.round(Number(raw.quests[q.id]) || 0));
    }
  }
  const claimedQuests = Array.isArray(raw.claimedQuests)
    ? [...new Set(raw.claimedQuests.filter(id => RTS_DAILY_QUESTS.some(q => q.id === id)))]
    : [];
  return {
    trophies: Math.max(0, Math.round(Number(raw.trophies) || 0)),
    wins: Math.max(0, Math.round(Number(raw.wins) || 0)),
    losses: Math.max(0, Math.round(Number(raw.losses) || 0)),
    gold: Math.max(0, Math.round(Number(raw.gold) || 0)),
    chestWins: Math.max(0, Math.min(3, Math.round(Number(raw.chestWins) || 0))),
    cards,
    skin,
    ownedSkins,
    questDay: typeof raw.questDay === 'string' ? raw.questDay : '',
    quests,
    claimedQuests,
    claimedChallengeDay: typeof raw.claimedChallengeDay === 'string' ? raw.claimedChallengeDay : '',
    campaignCleared: Array.isArray(raw.campaignCleared) ? [...new Set(raw.campaignCleared.map(String))] : [],
    passClaimed: Array.isArray(raw.passClaimed) ? [...new Set(raw.passClaimed.map(Number).filter(Number.isFinite))] : [],
  };
}

export function loadRtsMeta(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(RTS_META_KEY);
    if (!raw) return createDefaultRtsMeta();
    return normalizeRtsMeta(JSON.parse(raw));
  } catch {
    return createDefaultRtsMeta();
  }
}

export function saveRtsMeta(meta, storage = globalThis.localStorage) {
  const clean = normalizeRtsMeta(meta);
  try {
    storage?.setItem?.(RTS_META_KEY, JSON.stringify(clean));
  } catch {}
  return clean;
}

export function computeMatchStars({ winner, enemyBuildingsDestroyed = 0, playerAge = 1 } = {}) {
  if (winner === 0) return 3;
  if (enemyBuildingsDestroyed >= 3) return 2;
  if (enemyBuildingsDestroyed >= 1 || playerAge >= 2) return 1;
  return 0;
}

export function recordRtsMatchResult(meta, { winner, stars = 1 } = {}) {
  const next = normalizeRtsMeta(meta);
  let trophyDelta = 0;
  let goldEarned = 0;

  if (winner === 0) {
    trophyDelta = 28;
    goldEarned = 35 + Math.max(0, Math.min(3, stars)) * 10;
    next.trophies += trophyDelta;
    next.wins += 1;
    next.chestWins = Math.min(3, next.chestWins + 1);
    next.gold += goldEarned;
  } else if (winner === 'draw') {
    trophyDelta = 5;
    goldEarned = 15;
    next.trophies += trophyDelta;
    next.gold += goldEarned;
  } else {
    const prevT = next.trophies;
    next.trophies = Math.max(0, next.trophies - 12);
    trophyDelta = next.trophies - prevT;
    goldEarned = 10;
    next.losses += 1;
    next.gold += goldEarned;
  }

  return {
    meta: next,
    trophyDelta,
    goldEarned,
    chestReady: next.chestWins >= 3,
  };
}

export function claimVictoryChest(meta) {
  const next = normalizeRtsMeta(meta);
  if (next.chestWins < 3) {
    return { ok: false, reason: 'not_ready', meta: next };
  }
  next.chestWins = 0;
  let goldBonus = 120;
  const upgradable = UPGRADABLE_CARDS.filter(id => next.cards[id] < MAX_CARD_LEVEL);
  let bonusCard = null;
  if (upgradable.length > 0) {
    bonusCard = upgradable[(next.wins + next.trophies) % upgradable.length];
    next.cards[bonusCard] += 1;
  } else {
    goldBonus += 40;
  }
  next.gold += goldBonus;
  return { ok: true, goldBonus, bonusCard, meta: next };
}

export function upgradeCard(meta, cardId) {
  const next = normalizeRtsMeta(meta);
  if (!UPGRADABLE_CARDS.includes(cardId)) {
    return { ok: false, reason: 'unknown_card', meta: next };
  }
  const curLv = next.cards[cardId] || 1;
  const cost = getCardUpgradeCost(curLv);
  if (cost === null) {
    return { ok: false, reason: 'max_level', meta: next };
  }
  if (next.gold < cost) {
    return { ok: false, reason: 'no_gold', cost, meta: next };
  }
  next.gold -= cost;
  next.cards[cardId] = curLv + 1;
  return { ok: true, level: next.cards[cardId], cost, meta: next };
}

export function syncDailyQuests(meta, dayKey = getTodayKey()) {
  const next = normalizeRtsMeta(meta);
  if (next.questDay !== dayKey) {
    next.questDay = dayKey;
    next.quests = { build5: 0, carts6: 0, win1: 0 };
    next.claimedQuests = [];
  }
  return next;
}

export function applyMatchStatsToQuests(meta, { winner, buildingsBuilt = 0, cartsDelivered = 0 } = {}, dayKey = getTodayKey()) {
  const next = syncDailyQuests(meta, dayKey);
  next.quests.build5 = Math.min(5, next.quests.build5 + Math.max(0, Math.round(buildingsBuilt)));
  next.quests.carts6 = Math.min(6, next.quests.carts6 + Math.max(0, Math.round(cartsDelivered)));
  if (winner === 0) {
    next.quests.win1 = Math.min(1, next.quests.win1 + 1);
  }
  return next;
}

export function claimRtsQuest(meta, questId, dayKey = getTodayKey()) {
  const next = syncDailyQuests(meta, dayKey);
  const spec = RTS_DAILY_QUESTS.find(q => q.id === questId);
  if (!spec) return { ok: false, reason: 'unknown_quest', meta: next };
  if (next.claimedQuests.includes(questId)) return { ok: false, reason: 'already_claimed', meta: next };
  if ((next.quests[questId] || 0) < spec.goal) return { ok: false, reason: 'incomplete', meta: next };
  next.claimedQuests.push(questId);
  next.gold += spec.reward;
  return { ok: true, reward: spec.reward, meta: next };
}

export function buyOrEquipSkin(meta, skinId) {
  const next = normalizeRtsMeta(meta);
  const spec = RTS_SKINS.find(s => s.id === skinId);
  if (!spec) return { ok: false, reason: 'unknown_skin', meta: next };
  if (next.ownedSkins.includes(skinId)) {
    next.skin = skinId;
    return { ok: true, action: 'equipped', skin: spec, meta: next };
  }
  if (next.gold < spec.cost) {
    return { ok: false, reason: 'no_gold', cost: spec.cost, meta: next };
  }
  next.gold -= spec.cost;
  next.ownedSkins.push(skinId);
  next.skin = skinId;
  return { ok: true, action: 'bought', skin: spec, meta: next };
}

export const RTS_CHALLENGES = [
  {
    mod: 'age1_only',
    location: 'valley',
    aiArchetype: 'imperial',
    title: 'Только I эпоха',
    desc: 'Эволюция эпох заблокирована — победите базовыми войсками!',
    reward: 150,
  },
  {
    mod: 'double_bridge_gold',
    location: 'siberia',
    aiArchetype: 'engineer',
    title: 'Золотой Мост',
    desc: 'Контроль центрального моста приносит +6 🪙/сек',
    reward: 150,
  },
  {
    mod: 'raider_waves',
    location: 'desert',
    aiArchetype: 'raider',
    title: 'Натиск Рейдера',
    desc: 'ИИ действует на 25% быстрее в условиях песчаных бурь',
    reward: 150,
  },
];

export function getDailyChallenge(date = new Date()) {
  const day = getTodayKey(date);
  let h = 0;
  for (let i = 0; i < day.length; i++) {
    h = (h * 31 + day.charCodeAt(i)) >>> 0;
  }
  const tpl = RTS_CHALLENGES[h % RTS_CHALLENGES.length];
  return {
    day,
    seed: (h % 900000) + 100000,
    ...tpl,
  };
}

export function claimDailyChallenge(meta, dayKey = getTodayKey()) {
  const next = normalizeRtsMeta(meta);
  if (next.claimedChallengeDay === dayKey) {
    return { ok: false, reason: 'already_claimed', meta: next };
  }
  next.claimedChallengeDay = dayKey;
  next.gold += 150;
  return { ok: true, reward: 150, meta: next };
}

export const RTS_REPLAYS_KEY = 'rtsReplaysV1';
export const RTS_EMOTES = ['👍', '⚔️', '🔥', '😅'];

export function loadRtsReplays(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    const raw = storage?.getItem(RTS_REPLAYS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function saveRtsReplay(replay, existingList = null, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!replay || !Array.isArray(replay.commandLog)) return loadRtsReplays(storage);
  const base = Array.isArray(existingList) ? existingList.slice() : loadRtsReplays(storage);
  const entry = {
    id: replay.id || `rep_${Date.now()}`,
    ts: replay.ts || Date.now(),
    seed: replay.seed,
    location: replay.location || replay.biome || 'valley',
    aiArchetype: replay.aiArchetype || 'imperial',
    commander: replay.commander || 'logist',
    winner: replay.winner ?? 'draw',
    duration: Math.round(Number(replay.duration) || 0),
    endTick: Math.max(1, Number(replay.endTick) || 1),
    commandLog: replay.commandLog.slice(0, 600),
  };
  const next = [entry, ...base.filter(r => r && r.id !== entry.id)].slice(0, 5);
  try {
    storage?.setItem(RTS_REPLAYS_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export const RTS_CAMPAIGN_ISLANDS = [
  { id: 'c1', num: 1, location: 'valley', title: 'Тихая Застава', aiArchetype: 'imperial', difficulty: 'normal', reward: 80, boss: false },
  { id: 'c2', num: 2, location: 'valley', title: 'Лесной Перевал', aiArchetype: 'raider', difficulty: 'normal', reward: 100, boss: false },
  { id: 'c3', num: 3, location: 'valley', title: 'Босс: Барон Рощи', aiArchetype: 'engineer', difficulty: 'hard', reward: 160, boss: true },
  { id: 'c4', num: 4, location: 'siberia', title: 'Ледяной Брод', aiArchetype: 'raider', difficulty: 'normal', reward: 110, boss: false },
  { id: 'c5', num: 5, location: 'siberia', title: 'Снежный Редут', aiArchetype: 'engineer', difficulty: 'normal', reward: 120, boss: false },
  { id: 'c6', num: 6, location: 'siberia', title: 'Босс: Ярл Фьорда', aiArchetype: 'imperial', difficulty: 'hard', reward: 190, boss: true },
  { id: 'c7', num: 7, location: 'desert', title: 'Песчаный Форпост', aiArchetype: 'raider', difficulty: 'normal', reward: 130, boss: false },
  { id: 'c8', num: 8, location: 'desert', title: 'Каньон Бурь', aiArchetype: 'imperial', difficulty: 'normal', reward: 140, boss: false },
  { id: 'c9', num: 9, location: 'desert', title: 'Босс: Эмир Дюн', aiArchetype: 'raider', difficulty: 'hard', reward: 220, boss: true },
  { id: 'c10', num: 10, location: 'jungle', title: 'Берег Пролива', aiArchetype: 'imperial', difficulty: 'normal', reward: 150, boss: false },
  { id: 'c11', num: 11, location: 'jungle', title: 'Тайная Тропа', aiArchetype: 'engineer', difficulty: 'normal', reward: 170, boss: false },
  { id: 'c12', num: 12, location: 'jungle', title: 'Босс: Император Моста', aiArchetype: 'imperial', difficulty: 'hard', reward: 250, boss: true },
];

export const RTS_PASS_TIERS = Array.from({ length: 10 }, (_, i) => ({
  tier: i + 1,
  winsRequired: (i + 1) * 2,
  reward: 70 + i * 25,
  title: i === 9 ? '👑 Корона Артерий' : `🎖️ Этап ${i + 1}`,
}));

export function completeCampaignIsland(meta, islandId) {
  const next = normalizeRtsMeta(meta);
  const idx = RTS_CAMPAIGN_ISLANDS.findIndex(x => x.id === islandId);
  if (idx < 0) return { ok: false, reason: 'unknown_island', meta: next };
  if (idx > 0 && !next.campaignCleared.includes(RTS_CAMPAIGN_ISLANDS[idx - 1].id)) {
    return { ok: false, reason: 'locked', meta: next };
  }
  const isl = RTS_CAMPAIGN_ISLANDS[idx];
  const firstClear = !next.campaignCleared.includes(islandId);
  if (firstClear) {
    next.campaignCleared.push(islandId);
    next.gold += isl.reward;
  }
  return { ok: true, firstClear, reward: firstClear ? isl.reward : 0, island: isl, meta: next };
}

export function claimPassTier(meta, tierNumber) {
  const next = normalizeRtsMeta(meta);
  const spec = RTS_PASS_TIERS.find(t => t.tier === Number(tierNumber));
  if (!spec) return { ok: false, reason: 'unknown_tier', meta: next };
  if (next.wins < spec.winsRequired) return { ok: false, reason: 'locked', meta: next };
  if (next.passClaimed.includes(spec.tier)) return { ok: false, reason: 'already_claimed', meta: next };
  next.passClaimed.push(spec.tier);
  next.gold += spec.reward;
  return { ok: true, reward: spec.reward, tier: spec.tier, meta: next };
}
