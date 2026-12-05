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
  'militia', 'saboteur', 'knight', 'engineer', 'golem',
  'tower', 'mortar', 'tesla',
];

export const MAX_CARD_LEVEL = 5;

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
  return {
    trophies: Math.max(0, Math.round(Number(raw.trophies) || 0)),
    wins: Math.max(0, Math.round(Number(raw.wins) || 0)),
    losses: Math.max(0, Math.round(Number(raw.losses) || 0)),
    gold: Math.max(0, Math.round(Number(raw.gold) || 0)),
    chestWins: Math.max(0, Math.min(3, Math.round(Number(raw.chestWins) || 0))),
    cards,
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
