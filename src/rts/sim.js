// Real-time 1v1 "Living Arteries" (Живые Артерии) simulation engine.
// Deterministic tick-based simulation: terrain harvesting, BFS road supply arteries,
// physical supply carts, Age I -> II -> III evolution, real-time combat, Commander skills, and AI rival.
import { rng, hash } from '../engine/rng.js';

export const GRID_W = 22;
export const GRID_H = 14;
export const TICK_DT = 0.05; // 20 ticks/sec
export const MATCH_DURATION = 240; // 4:00 duel

export const RTS_LOCATIONS = {
  valley: {
    id: 'valley',
    name: 'Изумрудная Долина',
    icon: '🌲',
    gridW: 22,
    gridH: 14,
    shape: 'oval',
    scaleLabel: '22×14 · Баланс',
    desc: 'Овальный остров с густыми лесами и равным подходом к мосту',
  },
  siberia: {
    id: 'siberia',
    name: 'Морозный Фьорд',
    icon: '❄️',
    gridW: 24,
    gridH: 14,
    shape: 'fjord',
    scaleLabel: '24×14 · Широкий',
    desc: 'Вытянутый ледяной фьорд с северной и южной бухтами',
  },
  desert: {
    id: 'desert',
    name: 'Плато Дюн',
    icon: '🏜️',
    gridW: 20,
    gridH: 16,
    shape: 'plateau',
    scaleLabel: '20×16 · Компакт',
    desc: 'Восьмиугольное песчаное плато для быстрых столкновений',
  },
  jungle: {
    id: 'jungle',
    name: 'Два Материка',
    icon: '🌴',
    gridW: 22,
    gridH: 16,
    shape: 'twin',
    scaleLabel: '22×16 · Острова',
    desc: 'Два зеркальных острова, соединённых переправой через пролив',
  },
};

export const RTS_COMMANDERS = {
  logist: {
    id: 'logist',
    name: 'Логист',
    icon: '📦',
    desc: 'Дороги −30% дерева, обозы +25% к скорости',
  },
  assault: {
    id: 'assault',
    name: 'Штурмовик',
    icon: '🔥',
    desc: 'Отряды −15% золота, Арт-залп +25% урона',
  },
  fortifier: {
    id: 'fortifier',
    name: 'Фортификатор',
    icon: '🏰',
    desc: 'Оборона +20% HP, регенерация зданий +4 HP/с',
  },
};

export const ARMY_STANCES = {
  assault: { id: 'assault', name: 'Штурм', icon: '⚔️' },
  defend: { id: 'defend', name: 'Оборона', icon: '🛡️' },
  raid: { id: 'raid', name: 'Рейд', icon: '🏃' },
};

export const AGES = {
  1: { id: 1, name: 'I · Деревянная Застава', nextCost: { wood: 130, ore: 80, gold: 95 }, citadelHp: 1850 },
  2: { id: 2, name: 'II · Каменная Цитадель', nextCost: { wood: 210, ore: 170, gold: 190 }, citadelHp: 2800 },
  3: { id: 3, name: 'III · Паровая Инженерия', nextCost: null, citadelHp: 4000 },
};

export const BUILDINGS = {
  road: {
    id: 'road', name: 'Дорога', icon: '🛤️', minAge: 1,
    cost: { wood: 12, ore: 0, gold: 0 }, hp: 130,
    desc: 'Артерия снабжения для обозов и питания башен',
  },
  bridge: {
    id: 'bridge', name: 'Мост', icon: '🌉', minAge: 1,
    cost: { wood: 35, ore: 10, gold: 0 }, hp: 260,
    desc: 'Переправа через реку для войск и обозов',
  },
  pontoon: {
    id: 'pontoon', name: 'Понтон', icon: '🛶', minAge: 2,
    cost: { wood: 55, ore: 25, gold: 30 }, hp: 200, ttl: 25,
    desc: 'Временная переправа (25 сек) для фланговой атаки',
  },
  lumber: {
    id: 'lumber', name: 'Лесопилка', icon: '🪓', minAge: 1,
    cost: { wood: 40, ore: 0, gold: 25 }, hp: 360,
    harvest: { res: 'wood', amount: 22, interval: 4.2 },
    desc: 'Ставится у леса · отправляет обозы с деревом',
  },
  farm: {
    id: 'farm', name: 'Мельница', icon: '🌾', minAge: 1,
    cost: { wood: 45, ore: 0, gold: 20 }, hp: 340,
    harvest: { res: 'gold', amount: 20, interval: 4.5 },
    desc: 'Ставится на лугу/у воды · даёт золото и провизию',
  },
  mine: {
    id: 'mine', name: 'Рудник', icon: '⛏️', minAge: 1,
    cost: { wood: 55, ore: 0, gold: 35 }, hp: 420,
    harvest: { res: 'ore', amount: 24, interval: 4.6 },
    desc: 'Ставится у гор · отправляет обозы с рудой',
  },
  barracks: {
    id: 'barracks', name: 'Казармы', icon: '⛺', minAge: 1,
    cost: { wood: 75, ore: 30, gold: 40 }, hp: 520,
    desc: 'Точка сбора и отправки штурмовых отрядов',
  },
  tower: {
    id: 'tower', name: 'Башня', icon: '🏹', minAge: 1,
    cost: { wood: 65, ore: 45, gold: 30 }, hp: 520,
    range: 3.8, dmg: 30, cooldown: 0.9,
    desc: 'Оборона · требует дорогу для 100% скорострельности',
  },
  mortar: {
    id: 'mortar', name: 'Паровая мортира', icon: '💣', minAge: 3,
    cost: { wood: 90, ore: 120, gold: 95 }, hp: 660,
    range: 5.8, dmg: 75, splash: 1.35, cooldown: 2.2,
    desc: 'Дальнобойный сплэш-урон (III эпоха)',
  },
  wall: {
    id: 'wall', name: 'Стена', icon: '🧱', minAge: 1,
    cost: { wood: 18, ore: 15, gold: 0 }, hp: 700,
    desc: 'Крепкое укрепление · задерживает врагов',
  },
  tesla: {
    id: 'tesla', name: 'Тесла-башня', icon: '⚡', minAge: 3,
    cost: { wood: 70, ore: 130, gold: 110 }, hp: 620,
    range: 3.2, dmg: 42, chain: 3, cooldown: 0.85,
    desc: 'Бьёт цепной молнией по 3 целям (III эпоха)',
  },
  citadel: {
    id: 'citadel', name: 'Цитадель', icon: '🏰', minAge: 1,
    cost: { wood: 0, ore: 0, gold: 0 }, hp: 1850,
    range: 4.2, dmg: 30, cooldown: 0.9,
    desc: 'Главный штаб и сердце снабжения',
  },
};

export const UNITS = {
  militia: {
    id: 'militia', name: 'Ополченцы', icon: '⚔️', minAge: 1, count: 2,
    cost: { wood: 20, ore: 0, gold: 40 }, hp: 145, speed: 0.95, dmg: 16, range: 0.75, cd: 0.85,
    role: 'frontline', desc: 'Отряд из 2 бойцов ближнего боя',
  },
  archer: {
    id: 'archer', name: 'Лучники', icon: '🏹', minAge: 1, count: 2,
    cost: { wood: 30, ore: 0, gold: 45 }, hp: 95, speed: 0.92, dmg: 18, range: 2.8, cd: 0.95,
    role: 'ranged', desc: 'Дальний бой поверх стен и моста · слабы против Латников',
  },
  saboteur: {
    id: 'saboteur', name: 'Диверсанты', icon: '🧨', minAge: 1, count: 2,
    cost: { wood: 15, ore: 20, gold: 45 }, hp: 105, speed: 1.48, dmg: 15, roadBonus: 3.0, range: 0.75, cd: 0.75,
    role: 'saboteur', desc: 'Быстрые рейдеры · x3.0 урона дорогам, мостам и обозам!',
  },
  knight: {
    id: 'knight', name: 'Латники', icon: '🛡️', minAge: 2, count: 2, shielded: true,
    cost: { wood: 20, ore: 50, gold: 65 }, hp: 340, speed: 0.85, dmg: 34, range: 0.8, cd: 0.9,
    role: 'heavy', desc: 'Щит −40% урона от стрел и башен · уязвимы к Тесле',
  },
  engineer: {
    id: 'engineer', name: 'Инженер', icon: '🔧', minAge: 2, count: 1,
    cost: { wood: 25, ore: 20, gold: 40 }, hp: 190, speed: 1.05, healRate: 36, range: 0.9, cd: 0.8,
    role: 'engineer', desc: 'Чинит повреждённые мосты, башни и Цитадель',
  },
  golem: {
    id: 'golem', name: 'Паровой голем', icon: '🤖', minAge: 3, count: 1, taunt: true,
    cost: { wood: 45, ore: 105, gold: 115 }, hp: 960, speed: 0.62, dmg: 92, bldgBonus: 1.7, range: 0.95, cd: 1.25,
    role: 'siege', desc: 'Осадный танк · притягивает огонь башен на себя',
  },
};

export const SKILLS = {
  flare: { id: 'flare', name: 'Маяк', icon: '🎯', energy: 20, duration: 7.0, radius: 2.5, desc: 'Все ваши войска идут к точке маяка' },
  smoke: { id: 'smoke', name: 'Дым', icon: '💨', energy: 30, duration: 6.0, radius: 2.1, desc: 'Скрывает отряды в области от огня башен' },
  heal: { id: 'heal', name: 'Лечение', icon: '💚', energy: 30, duration: 6.0, radius: 2.2, healPerSec: 32, desc: 'Восстанавливает HP ваших отрядов в зоне' },
  barrage: { id: 'barrage', name: 'Арт-залп', icon: '💥', energy: 45, dmg: 230, radius: 1.75, desc: 'Удар артиллерии по мосту, башне или скоплению' },
};

export const AI_ARCHETYPES = {
  engineer: 'Инженер',
  raider: 'Рейдер',
  imperial: 'Имперец',
};

const DIRS4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const DIRS8 = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];

export function cellKey(x, y) {
  return `${x},${y}`;
}

export function inBounds(x, y, state = null) {
  const w = state?.gridW || GRID_W;
  const h = state?.gridH || GRID_H;
  return x >= 0 && x < w && y >= 0 && y < h;
}

/**
 * Generates a balanced 1v1 non-rectangular organic island/continent map
 * with a symmetric winding river, one permanent central bridge, forests, and ore mountains.
 */
export function createRtsMatch({ seed = 'arteries-1v1', biome = 'valley', location = null, vsBot = true, difficulty = 'normal', aiArchetype = 'imperial', commander = 'logist', fogOfWar = true, challenge = null, recordCommands = true, cardLevels = {} } = {}) {
  const locId = RTS_LOCATIONS[location || biome] ? (location || biome) : 'valley';
  const loc = RTS_LOCATIONS[locId];
  const W = loc.gridW;
  const H = loc.gridH;
  const sNum = typeof seed === 'number' ? seed : hash(String(seed));
  const rnd = rng(sNum);
  const terrain = Array.from({ length: H }, () => Array(W).fill(locId === 'desert' ? 'sand' : 'grass'));

  const midX = Math.floor(W / 2) - 1;
  const midY = Math.floor(H / 2) - 1;

  // Carve non-rectangular 100% point-symmetric island silhouette with 'void' ocean
  const cx = (W - 1) / 2;
  const cy = (H - 1) / 2;
  const isProtected = (x, y) => {
    if (Math.abs(x - 3) <= 2 && Math.abs(y - (H - 4)) <= 2) return true;
    if (Math.abs(x - (W - 4)) <= 2 && Math.abs(y - 3) <= 2) return true;
    if (Math.abs(x - midX - 0.5) <= 2.5 && Math.abs(y - midY - 0.5) <= 1.5) return true;
    if (Math.abs(x - (midX - 2)) <= 1 && Math.abs(y - 3) <= 1) return true;
    if (Math.abs(x - (W - 1 - (midX - 2))) <= 1 && Math.abs(y - (H - 4)) <= 1) return true;
    return false;
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (isProtected(x, y)) continue;
      const nx = (x - cx) / cx;
      const ny = (y - cy) / cy;
      let isVoid = false;
      if (loc.shape === 'oval') {
        isVoid = nx * nx + ny * ny > 1.24;
      } else if (loc.shape === 'fjord') {
        isVoid = nx * nx + ny * ny > 1.18 || (Math.abs(nx) < 0.25 && Math.abs(ny) > 0.72);
      } else if (loc.shape === 'plateau') {
        isVoid = Math.abs(nx) + Math.abs(ny) > 1.54;
      } else if (loc.shape === 'twin') {
        isVoid = nx * nx + ny * ny > 1.20 || (Math.abs(nx) < 0.28 && Math.abs(ny) > 0.52);
      }
      if (isVoid) {
        terrain[y][x] = 'void';
        terrain[H - 1 - y][W - 1 - x] = 'void';
      }
    }
  }

  // 100% point-symmetric winding S-curve river around the center (non-void tiles only)
  const offsets = locId === 'desert'
    ? [2, 2, 1, 1, 0, -1, 0, 0]
    : locId === 'siberia'
      ? [2, 2, 2, 1, 0, -1, 0, 0]
      : [2, 2, 1, 1, 0, -1, 0, 0];
  for (let y = 0; y < Math.ceil(H / 2); y++) {
    const off = offsets[Math.min(y, offsets.length - 1)];
    const rx0 = midX + off;
    const rx1 = midX + 1 + off;
    const my = H - 1 - y;
    for (const rx of [rx0, rx1]) {
      if (rx >= 0 && rx < W && terrain[y][rx] !== 'void') terrain[y][rx] = 'water';
      const mx = W - 1 - rx;
      if (mx >= 0 && mx < W && terrain[my][mx] !== 'void') terrain[my][mx] = 'water';
    }
  }

  // Symmetric resource clusters so 1v1 is 100% fair!
  const stampMirror = (x, y, kind) => {
    if (x >= 0 && x < W && y >= 0 && y < H && terrain[y][x] !== 'void') terrain[y][x] = kind;
    const mx = W - 1 - x;
    const my = H - 1 - y;
    if (mx >= 0 && mx < W && my >= 0 && my < H && terrain[my][mx] !== 'void') terrain[my][mx] = kind;
  };

  // Home forests & mountains near each player's shore + rich central contested ridges
  stampMirror(1, 2, 'forest');
  stampMirror(2, 1, 'forest');
  stampMirror(1, 3, 'forest');
  stampMirror(2, 2, 'forest');
  stampMirror(5, 1, 'mountain');
  stampMirror(6, 1, 'mountain');
  stampMirror(2, H - 3, 'mountain');
  stampMirror(3, H - 2, 'mountain');
  stampMirror(6, H - 4, 'forest');
  stampMirror(7, H - 3, 'forest');
  // Rich central contested mountains near river crossings
  stampMirror(midX - 1, 2, 'mountain');
  stampMirror(midX - 1, H - 3, 'mountain');
  if (locId === 'jungle') {
    stampMirror(4, 5, 'forest');
    stampMirror(5, 6, 'forest');
  } else if (locId === 'siberia') {
    stampMirror(4, 2, 'mountain');
    stampMirror(7, 2, 'forest');
  }

  // Slight decorative scatter that preserves symmetry
  for (let i = 0; i < 4; i++) {
    const sx = 4 + Math.floor(rnd() * Math.max(2, midX - 5));
    const sy = 3 + Math.floor(rnd() * Math.max(2, H - 6));
    if (terrain[sy][sx] === 'grass' || terrain[sy][sx] === 'sand') {
      stampMirror(sx, sy, rnd() < 0.55 ? 'forest' : 'sand');
    }
  }

  // Sandy approaches to the permanent central bridge (y = midY..midY+1)
  for (const fy of [midY, midY + 1]) {
    if (terrain[fy][midX - 1] === 'grass') terrain[fy][midX - 1] = 'sand';
    if (terrain[fy][midX + 2] === 'grass') terrain[fy][midX + 2] = 'sand';
  }

  const state = {
    seed: sNum,
    biome: locId,
    location: locId,
    gridW: W,
    gridH: H,
    vsBot,
    difficulty,
    aiArchetype: AI_ARCHETYPES[aiArchetype] ? aiArchetype : 'imperial',
    fogOfWar: Boolean(fogOfWar),
    challenge: challenge || null,
    weather: {
      kind: locId === 'siberia' ? 'freeze' : locId === 'desert' ? 'sandstorm' : null,
      active: false,
      timer: 45,
      duration: 10,
    },
    tick: 0,
    time: 0,
    maxTime: MATCH_DURATION,
    overdrive: false,
    suddenDeath: false,
    winner: null, // null | 0 | 1 | 'draw'
    nextId: 1,
    terrain,
    shrines: [
      { id: 1, x: midX - 2, y: 3, owner: null, capture: 0, radius: 2.2 },
      { id: 2, x: W - 1 - (midX - 2), y: H - 4, owner: null, capture: 0, radius: 2.2 },
    ],
    outposts: [
      { id: 1, kind: 'goldmine', x: 5, y: 3, owner: null, capture: 0, radius: 2.0 },
      { id: 2, kind: 'goldmine', x: W - 6, y: H - 4, owner: null, capture: 0, radius: 2.0 },
      { id: 3, kind: 'watchtower', x: midX - 1, y: Math.max(1, midY - 2), owner: null, capture: 0, radius: 2.0 },
      { id: 4, kind: 'watchtower', x: W - 1 - (midX - 1), y: H - 1 - Math.max(1, midY - 2), owner: null, capture: 0, radius: 2.0 },
    ],
    players: [
      {
        id: 0, name: 'Вы', color: '#3b82f6', age: 1,
        commander: RTS_COMMANDERS[commander] ? commander : 'logist',
        stance: 'assault',
        wood: 180, ore: 100, gold: 140, energy: 45, maxEnergy: 100,
        flare: null, rally: null, aiTimer: 0,
      },
      {
        id: 1, name: vsBot ? 'Командир Валькор' : 'Соперник', color: '#ef4444', age: 1,
        commander: 'fortifier',
        stance: 'assault',
        wood: 180, ore: 100, gold: 140, energy: 45, maxEnergy: 100,
        flare: null, rally: null, aiTimer: 1.2,
      },
    ],
    buildings: [],
    ruins: [],
    carts: [],
    units: [],
    projectiles: [],
    effects: [], // smoke clouds, explosions, floating loot text
    commandLog: [],
    recordCommands,
    cardLevels: { ...cardLevels },
    stats: [
      { buildingsBuilt: 0, cartsDelivered: 0, unitsTrained: 0, enemyDestroyed: 0 },
      { buildingsBuilt: 0, cartsDelivered: 0, unitsTrained: 0, enemyDestroyed: 0 },
    ],
  };

  // Place starting Citadels + starter roads & initial bridges at crossings
  const c0 = placeBuildingInternal(state, 0, 'citadel', 3, H - 4);
  const c1 = placeBuildingInternal(state, 1, 'citadel', W - 4, 3);
  c0.supplied = true;
  c1.supplied = true;

  // Starter roads out of each Citadel
  placeBuildingInternal(state, 0, 'road', 4, H - 4);
  placeBuildingInternal(state, 0, 'road', 3, H - 5);
  placeBuildingInternal(state, 1, 'road', W - 5, 3);
  placeBuildingInternal(state, 1, 'road', W - 4, 4);

  // ONE permanent, indestructible central stone bridge equidistant from both Citadels
  for (const [bx, by] of [[midX, midY], [midX + 1, midY], [midX, midY + 1], [midX + 1, midY + 1]]) {
    terrain[by][bx] = 'water';
    const br = placeBuildingInternal(state, -1, 'bridge', bx, by);
    br.permanent = true;
    br.hp = 99999;
    br.maxHp = 99999;
    br.supplied = true;
  }

  recomputeAllSupply(state);
  return state;
}

export function getBuildingAt(state, x, y) {
  return state.buildings.find(b => b.hp > 0 && b.x === x && b.y === y) || null;
}

export function hasAdjacentTerrain(state, x, y, kind) {
  for (const [dx, dy] of DIRS8) {
    const nx = x + dx, ny = y + dy;
    if (inBounds(nx, ny, state) && state.terrain[ny][nx] === kind) return true;
  }
  return false;
}

export function canPlaceBuilding(state, owner, kindId, x, y) {
  const spec = BUILDINGS[kindId];
  const W = state?.gridW || GRID_W;
  if (!spec || !inBounds(x, y, state)) return { ok: false, reason: 'out_of_bounds' };
  const pl = state.players[owner];
  if (!pl || pl.age < spec.minAge) return { ok: false, reason: 'locked_age' };
  if (getBuildingAt(state, x, y)) return { ok: false, reason: 'occupied' };

  // Territory rule: build on your half or within 2 tiles of any friendly building/road!
  const ownHalf = owner === 0 ? x <= Math.floor(W / 2) + 1 : x >= W - Math.floor(W / 2) - 2;
  const nearFriendly = state.buildings.some(
    b => b.hp > 0 && b.owner === owner && Math.abs(b.x - x) + Math.abs(b.y - y) <= 2
  );
  if (!ownHalf && !nearFriendly) return { ok: false, reason: 'too_far' };

  const t = state.terrain[y][x];
  if (kindId === 'bridge' || kindId === 'pontoon') {
    if (t !== 'water') return { ok: false, reason: 'need_water' };
  } else {
    if (t !== 'grass' && t !== 'sand') return { ok: false, reason: 'blocked_terrain' };
  }

  if (kindId === 'lumber' && !hasAdjacentTerrain(state, x, y, 'forest')) {
    return { ok: false, reason: 'need_forest' };
  }
  if (kindId === 'mine' && !hasAdjacentTerrain(state, x, y, 'mountain')) {
    return { ok: false, reason: 'need_mountain' };
  }

  const cost = getBuildCost(state, owner, kindId);
  if (pl.wood < cost.wood || pl.ore < cost.ore || pl.gold < cost.gold) {
    return { ok: false, reason: 'no_resources' };
  }
  return { ok: true };
}

export function getBuildCost(state, owner, kindId) {
  const spec = BUILDINGS[kindId];
  if (!spec) return { wood: 0, ore: 0, gold: 0 };
  const pl = state?.players?.[owner];
  const wood = (pl?.commander === 'logist' && kindId === 'road') ? Math.round(spec.cost.wood * 0.7) : spec.cost.wood;
  return { wood, ore: spec.cost.ore, gold: spec.cost.gold };
}

export function getUnitCost(state, owner, unitId) {
  const spec = UNITS[unitId];
  if (!spec) return { wood: 0, ore: 0, gold: 0 };
  const pl = state?.players?.[owner];
  const gold = pl?.commander === 'assault' ? Math.round(spec.cost.gold * 0.85) : spec.cost.gold;
  return { wood: spec.cost.wood, ore: spec.cost.ore, gold };
}

function cardLevelMult(state, owner, kindId) {
  if (owner !== 0 || !state.cardLevels) return 1;
  const lv = Math.max(1, Math.min(5, Number(state.cardLevels[kindId]) || 1));
  return 1 + (lv - 1) * 0.08;
}

function placeBuildingInternal(state, owner, kindId, x, y) {
  const spec = BUILDINGS[kindId];
  const pl = state.players[owner];
  const age = pl?.age || 1;
  const hpMult = kindId === 'citadel' ? 1 : (1 + (age - 1) * 0.25);
  const fortMult = (pl?.commander === 'fortifier' && (kindId === 'tower' || kindId === 'wall' || kindId === 'mortar' || kindId === 'tesla')) ? 1.2 : 1;
  const lvlMult = cardLevelMult(state, owner, kindId);
  const maxHp = Math.round(spec.hp * hpMult * lvlMult * fortMult);
  const b = {
    id: state.nextId++,
    owner,
    kind: kindId,
    age,
    level: 1,
    lvlMult,
    x,
    y,
    hp: maxHp,
    maxHp,
    supplied: kindId === 'citadel',
    harvestTimer: spec.harvest ? spec.harvest.interval * 0.6 : 0,
    fireCd: 0,
    ttl: spec.ttl || null,
  };
  state.buildings.push(b);
  return b;
}

function logCmd(state, owner, cmd, args) {
  if (state.recordCommands !== false && Array.isArray(state.commandLog)) {
    state.commandLog.push({ tick: state.tick, owner, cmd, args });
  }
}

export function buildStructure(state, owner, kindId, x, y) {
  const check = canPlaceBuilding(state, owner, kindId, x, y);
  if (!check.ok) return check;
  const cost = getBuildCost(state, owner, kindId);
  const pl = state.players[owner];
  pl.wood -= cost.wood;
  pl.ore -= cost.ore;
  pl.gold -= cost.gold;

  const b = placeBuildingInternal(state, owner, kindId, x, y);
  recomputeAllSupply(state);
  if (state.stats?.[owner]) state.stats[owner].buildingsBuilt += 1;
  state.effects.push({ kind: 'build', x, y, ttl: 0.55, maxTtl: 0.55 });
  logCmd(state, owner, 'build', { kindId, x, y });
  return { ok: true, building: b };
}

export function getUpgradeCost(b) {
  if (!b || (b.level || 1) >= 3) return null;
  const lv = b.level || 1;
  return { wood: 45 * lv, ore: 35 * lv, gold: 45 * lv };
}

export function upgradeBuilding(state, owner, x, y) {
  const b = getBuildingAt(state, x, y);
  if (!b || b.owner !== owner) return { ok: false, reason: 'not_found' };
  const upgradable = ['lumber', 'farm', 'mine', 'barracks', 'tower', 'wall', 'mortar', 'tesla'];
  if (!upgradable.includes(b.kind)) return { ok: false, reason: 'cannot_upgrade' };
  const cost = getUpgradeCost(b);
  if (!cost) return { ok: false, reason: 'max_level' };
  const pl = state.players[owner];
  if (pl.wood < cost.wood || pl.ore < cost.ore || pl.gold < cost.gold) {
    return { ok: false, reason: 'no_resources' };
  }
  pl.wood -= cost.wood;
  pl.ore -= cost.ore;
  pl.gold -= cost.gold;
  b.level = (b.level || 1) + 1;
  b.lvlMult = (b.lvlMult || 1) + 0.30;
  const oldMax = b.maxHp;
  b.maxHp = Math.round(oldMax * 1.35);
  b.hp = Math.min(b.maxHp, b.hp + (b.maxHp - oldMax));
  state.effects.push({ kind: 'loot', x: b.x, y: b.y, text: `Ур.${b.level} ★`, color: '#fde047', ttl: 1.0, maxTtl: 1.0 });
  logCmd(state, owner, 'upgrade', { x, y });
  return { ok: true, level: b.level };
}

export function setArmyStance(state, owner, stance) {
  if (!ARMY_STANCES[stance] || !state?.players?.[owner]) return { ok: false, reason: 'invalid_stance' };
  state.players[owner].stance = stance;
  logCmd(state, owner, 'stance', { stance });
  return { ok: true, stance };
}

export function autoConnectRoads(state, owner, targetBuilding = null) {
  const target = targetBuilding || state.buildings.find(
    b => b.hp > 0 && b.owner === owner && !b.supplied && b.kind !== 'road' && b.kind !== 'bridge' && b.kind !== 'wall'
  );
  if (!target) return { ok: false, reason: 'all_supplied', built: 0, connected: true };

  // BFS from all supplied road/bridge/citadel cells to find shortest road path to a neighbor of target
  const queue = [];
  const parent = new Map();
  const isSuppliedSeed = b => b.hp > 0 && b.owner === owner && b.supplied && (b.kind === 'citadel' || b.kind === 'road' || b.kind === 'bridge');
  for (const b of state.buildings) {
    if (isSuppliedSeed(b)) {
      const k = cellKey(b.x, b.y);
      parent.set(k, null);
      queue.push({ x: b.x, y: b.y });
    }
  }
  if (!queue.length) return { ok: false, reason: 'no_citadel', built: 0, connected: false };

  let goal = null;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (Math.abs(cur.x - target.x) + Math.abs(cur.y - target.y) === 1) {
      goal = cur;
      break;
    }
    for (const [dx, dy] of DIRS4) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny, state)) continue;
      const k = cellKey(nx, ny);
      if (parent.has(k)) continue;
      const existing = getBuildingAt(state, nx, ny);
      const canPass = existing
        ? (existing.owner === owner && (existing.kind === 'road' || existing.kind === 'bridge' || existing.kind === 'citadel'))
        : canPlaceBuilding(state, owner, 'road', nx, ny).ok;
      if (!canPass) continue;
      parent.set(k, cur);
      queue.push({ x: nx, y: ny });
    }
  }

  if (!goal) return { ok: false, reason: 'no_path', built: 0, connected: false };

  const path = [];
  let cur = goal;
  while (cur) {
    if (!getBuildingAt(state, cur.x, cur.y)) path.push(cur);
    cur = parent.get(cellKey(cur.x, cur.y));
  }
  path.reverse();

  let built = 0;
  let lastReason = null;
  for (const step of path) {
    const res = buildStructure(state, owner, 'road', step.x, step.y);
    if (!res.ok) {
      lastReason = res.reason;
      break;
    }
    built += 1;
  }
  return { ok: built > 0, built, connected: target.supplied, reason: lastReason };
}

export function demolishBuilding(state, owner, x, y) {
  const b = getBuildingAt(state, x, y);
  if (!b || b.owner !== owner) return { ok: false, reason: 'not_found' };
  if (b.kind === 'citadel') return { ok: false, reason: 'cannot_demolish_citadel' };
  const spec = BUILDINGS[b.kind];
  const pl = state.players[owner];
  const refund = {
    wood: Math.round((spec.cost.wood || 0) * 0.5),
    ore: Math.round((spec.cost.ore || 0) * 0.5),
    gold: Math.round((spec.cost.gold || 0) * 0.5),
  };
  pl.wood += refund.wood;
  pl.ore += refund.ore;
  pl.gold += refund.gold;
  b.hp = 0;
  state.buildings = state.buildings.filter(x => x.hp > 0);
  recomputeAllSupply(state);
  state.effects.push({ kind: 'loot', x, y, text: 'Снос +50%', color: '#fde047', ttl: 0.9, maxTtl: 0.9 });
  logCmd(state, owner, 'demolish', { x, y });
  return { ok: true, refund };
}

export function setRallyPoint(state, owner, x, y) {
  if (!inBounds(Math.round(x), Math.round(y), state)) return { ok: false, reason: 'out_of_bounds' };
  state.players[owner].rally = { x: Math.round(x), y: Math.round(y) };
  logCmd(state, owner, 'rally', { x: Math.round(x), y: Math.round(y) });
  return { ok: true, rally: state.players[owner].rally };
}

export function repairBuilding(state, owner, x, y) {
  const b = getBuildingAt(state, x, y);
  if (!b || b.owner !== owner) return { ok: false, reason: 'not_found' };
  if (b.hp >= b.maxHp) return { ok: false, reason: 'full_hp' };
  const pl = state.players[owner];
  if (pl.wood < 20 || pl.gold < 15) return { ok: false, reason: 'no_resources' };
  pl.wood -= 20;
  pl.gold -= 15;
  const heal = Math.round(b.maxHp * 0.45);
  b.hp = Math.min(b.maxHp, b.hp + heal);
  state.effects.push({ kind: 'loot', x, y, text: `+${heal} 🔧`, color: '#4ade80', ttl: 0.9, maxTtl: 0.9 });
  logCmd(state, owner, 'repair', { x, y });
  return { ok: true, hp: b.hp };
}

export function upgradeAge(state, owner) {
  if (state.challenge?.mod === 'age1_only') return { ok: false, reason: 'challenge_locked' };
  const pl = state.players[owner];
  const curAge = AGES[pl.age];
  if (!curAge || !curAge.nextCost) return { ok: false, reason: 'max_age' };
  const c = curAge.nextCost;
  if (pl.wood < c.wood || pl.ore < c.ore || pl.gold < c.gold) {
    return { ok: false, reason: 'no_resources' };
  }
  pl.wood -= c.wood;
  pl.ore -= c.ore;
  pl.gold -= c.gold;
  pl.age += 1;

  const nextSpec = AGES[pl.age];
  const cit = state.buildings.find(b => b.hp > 0 && b.owner === owner && b.kind === 'citadel');
  if (cit) {
    const gain = nextSpec.citadelHp - cit.maxHp;
    cit.maxHp = nextSpec.citadelHp;
    cit.hp = Math.min(cit.maxHp, cit.hp + gain);
    cit.age = pl.age;
    state.effects.push({ kind: 'age_up', x: cit.x, y: cit.y, text: nextSpec.name, color: '#fbbf24', ttl: 1.8, maxTtl: 1.8 });
  }
  for (const b of state.buildings) {
    if (b.hp > 0 && b.owner === owner && (b.kind === 'tower' || b.kind === 'road' || b.kind === 'bridge')) {
      b.age = pl.age;
    }
  }
  logCmd(state, owner, 'age', {});
  return { ok: true, age: pl.age };
}

export function trainSquad(state, owner, unitId) {
  const spec = UNITS[unitId];
  if (!spec) return { ok: false, reason: 'unknown_unit' };
  const pl = state.players[owner];
  if (pl.age < spec.minAge) return { ok: false, reason: 'locked_age' };
  const cost = getUnitCost(state, owner, unitId);
  if (pl.wood < cost.wood || pl.ore < cost.ore || pl.gold < cost.gold) {
    return { ok: false, reason: 'no_resources' };
  }

  // Spawn from supplied Barracks first, else any Barracks, else Citadel!
  const spawner =
    state.buildings.find(b => b.hp > 0 && b.owner === owner && b.kind === 'barracks' && b.supplied) ||
    state.buildings.find(b => b.hp > 0 && b.owner === owner && b.kind === 'barracks') ||
    state.buildings.find(b => b.hp > 0 && b.owner === owner && b.kind === 'citadel');
  if (!spawner) return { ok: false, reason: 'no_spawner' };

  pl.wood -= cost.wood;
  pl.ore -= cost.ore;
  pl.gold -= cost.gold;

  const spawned = [];
  const lvlMult = cardLevelMult(state, owner, unitId);
  const unitMaxHp = Math.round(spec.hp * lvlMult);
  for (let i = 0; i < spec.count; i++) {
    const offset = (i - (spec.count - 1) / 2) * 0.42;
    const u = {
      id: state.nextId++,
      owner,
      kind: unitId,
      lvlMult,
      x: spawner.x + (owner === 0 ? 0.55 : -0.55),
      y: spawner.y + offset,
      hp: unitMaxHp,
      maxHp: unitMaxHp,
      cd: 0,
    };
    state.units.push(u);
    spawned.push(u);
  }
  if (state.stats?.[owner]) state.stats[owner].unitsTrained += spec.count;
  logCmd(state, owner, 'train', { unitId });
  return { ok: true, units: spawned };
}

export function castCommanderSkill(state, owner, skillId, x, y) {
  const spec = SKILLS[skillId];
  if (!spec || !inBounds(Math.round(x), Math.round(y), state)) return { ok: false, reason: 'invalid' };
  const pl = state.players[owner];
  if (pl.energy < spec.energy) return { ok: false, reason: 'no_energy' };
  pl.energy -= spec.energy;

  if (skillId === 'flare') {
    pl.flare = { x, y, ttl: spec.duration };
    state.effects.push({ kind: 'flare', x, y, radius: spec.radius, color: pl.color, ttl: spec.duration, maxTtl: spec.duration });
  } else if (skillId === 'smoke') {
    state.effects.push({ kind: 'smoke', owner, x, y, radius: spec.radius, ttl: spec.duration, maxTtl: spec.duration });
  } else if (skillId === 'heal') {
    state.effects.push({ kind: 'heal', owner, x, y, radius: spec.radius, healPerSec: spec.healPerSec, ttl: spec.duration, maxTtl: spec.duration });
  } else if (skillId === 'barrage') {
    const dmg = Math.round(spec.dmg * (pl.commander === 'assault' ? 1.25 : 1));
    state.effects.push({ kind: 'barrage', x, y, radius: spec.radius, ttl: 0.9, maxTtl: 0.9 });
    for (const u of state.units) {
      if (u.hp > 0 && u.owner !== owner && Math.hypot(u.x - x, u.y - y) <= spec.radius) {
        u.hp -= dmg * 0.8;
      }
    }
    let roadBroken = false;
    for (const b of state.buildings) {
      if (b.hp > 0 && !b.permanent && b.owner >= 0 && b.owner !== owner && Math.hypot(b.x - x, b.y - y) <= spec.radius) {
        b.hp -= dmg;
        if (b.hp <= 0) roadBroken = true;
      }
    }
    if (roadBroken) cleanupDeadBuildings(state);
    cleanupDeadUnits(state);
  }
  logCmd(state, owner, 'skill', { skillId, x, y });
  return { ok: true };
}

/**
 * Recomputes BFS road/bridge connectivity from each player's Citadel,
 * plus parent pointers so supply carts know the exact road route home!
 */
export function recomputeAllSupply(state) {
  state.roadParents = [{}, {}];
  for (const owner of [0, 1]) {
    const cits = state.buildings.filter(b => b.hp > 0 && b.owner === owner && b.kind === 'citadel');
    const roadSet = new Set();
    for (const b of state.buildings) {
      if (b.hp <= 0) continue;
      // Bridges can be used by their owner, plus neutral permanent bridges are open to both sides
      if ((b.owner === owner || (b.permanent && b.kind === 'bridge')) && (b.kind === 'road' || b.kind === 'bridge' || b.kind === 'pontoon' || b.kind === 'citadel')) {
        roadSet.add(cellKey(b.x, b.y));
      }
    }

    const visited = new Set();
    const parents = {};
    const queue = [];
    for (const c of cits) {
      const k = cellKey(c.x, c.y);
      visited.add(k);
      queue.push([c.x, c.y]);
    }

    while (queue.length > 0) {
      const [cx, cy] = queue.shift();
      for (const [dx, dy] of DIRS4) {
        const nx = cx + dx, ny = cy + dy;
        const nk = cellKey(nx, ny);
        if (roadSet.has(nk) && !visited.has(nk)) {
          visited.add(nk);
          parents[nk] = [cx, cy];
          queue.push([nx, ny]);
        }
      }
    }

    state.roadParents[owner] = parents;

    for (const b of state.buildings) {
      if (b.hp <= 0 || b.owner !== owner) continue;
      if (visited.has(cellKey(b.x, b.y))) {
        b.supplied = true;
        continue;
      }
      let adjRoad = null;
      for (const [dx, dy] of DIRS4) {
        const nk = cellKey(b.x + dx, b.y + dy);
        if (visited.has(nk)) {
          adjRoad = [b.x + dx, b.y + dy];
          break;
        }
      }
      b.supplied = Boolean(adjRoad);
      if (adjRoad) parents[cellKey(b.x, b.y)] = adjRoad;
    }
  }
}

function traceRoadPathToCitadel(state, owner, startX, startY) {
  const parents = state.roadParents?.[owner] || {};
  const path = [[startX, startY]];
  let cur = cellKey(startX, startY);
  let guard = 0;
  while (parents[cur] && guard++ < 64) {
    const [nx, ny] = parents[cur];
    path.push([nx, ny]);
    cur = cellKey(nx, ny);
  }
  return path.length >= 2 ? path : null;
}

function isUnitSmoked(state, u) {
  return state.effects.some(
    e => e.kind === 'smoke' && e.ttl > 0 && Math.hypot(u.x - e.x, u.y - e.y) <= e.radius
  );
}

function isPassableForUnit(state, gx, gy) {
  if (!inBounds(gx, gy, state)) return false;
  const t = state.terrain[gy][gx];
  if (t === 'void' || t === 'mountain' || t === 'forest') return false;
  if (t === 'water') {
    if (state.weather?.kind === 'freeze' && state.weather.active) return true;
    const b = getBuildingAt(state, gx, gy);
    return Boolean(b && (b.kind === 'bridge' || b.kind === 'pontoon'));
  }
  return true;
}

function stepTowards(state, u, tx, ty, speed, dt) {
  const dx = tx - u.x;
  const dy = ty - u.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.05) return;

  // If crossing river, steer toward nearest intact bridge if water blocks direct line!
  const midX = Math.round(u.x + (dx / dist) * 0.65);
  const midY = Math.round(u.y + (dy / dist) * 0.65);
  let goalX = tx, goalY = ty;

  if (!isPassableForUnit(state, midX, midY)) {
    // Look for nearest passable neighbor or bridge toward target
    const bridges = state.buildings.filter(b => b.hp > 0 && b.kind === 'bridge');
    if (inBounds(midX, midY, state) && state.terrain[midY][midX] === 'water' && bridges.length > 0) {
      bridges.sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y));
      goalX = bridges[0].x;
      goalY = bridges[0].y;
    } else {
      // Slide around local obstacle (forest/mountain)
      let bestScore = Infinity;
      for (const [ox, oy] of DIRS8) {
        const nx = Math.round(u.x) + ox;
        const ny = Math.round(u.y) + oy;
        if (!isPassableForUnit(state, nx, ny)) continue;
        const sc = Math.hypot(tx - nx, ty - ny);
        if (sc < bestScore) {
          bestScore = sc;
          goalX = nx;
          goalY = ny;
        }
      }
    }
  }

  const gdx = goalX - u.x;
  const gdy = goalY - u.y;
  const gdist = Math.hypot(gdx, gdy) || 1;
  const step = Math.min(gdist, speed * dt);
  u.x = Math.max(0.2, Math.min((state.gridW || GRID_W) - 1.2, u.x + (gdx / gdist) * step));
  u.y = Math.max(0.2, Math.min((state.gridH || GRID_H) - 1.2, u.y + (gdy / gdist) * step));
}

function cleanupDeadBuildings(state) {
  let changed = false;
  state.buildings = state.buildings.filter(b => {
    if (b.hp > 0) return true;
    changed = true;
    if (b.kind !== 'road' && b.kind !== 'bridge') {
      state.ruins.push({ x: b.x, y: b.y });
      if (state.ruins.length > 24) state.ruins.shift();
    }
    state.effects.push({ kind: 'boom', x: b.x, y: b.y, ttl: 0.65, maxTtl: 0.65 });
    const killer = 1 - b.owner;
    if (b.kind !== 'road' && state.stats?.[killer]) state.stats[killer].enemyDestroyed += 1;
    state.players[killer].energy = Math.min(state.players[killer].maxEnergy, state.players[killer].energy + 8);
    if (b.kind === 'citadel' && state.winner === null) {
      state.winner = killer;
    }
    return false;
  });
  if (changed) recomputeAllSupply(state);
}

function cleanupDeadUnits(state) {
  state.units = state.units.filter(u => u.hp > 0);
}

/**
 * Advances the real-time match by `dt` seconds.
 */
export function stepRts(state, dt = TICK_DT) {
  if (state.winner !== null) return state;

  state.tick += 1;
  state.time += dt;
  state.overdrive = state.time >= state.maxTime - 60;
  if (state.time >= state.maxTime && !state.suddenDeath) {
    state.suddenDeath = true;
  }

  // 0. Dynamic location weather (Siberia Freeze / Desert Sandstorm)
  if (state.weather?.kind) {
    state.weather.timer -= dt;
    if (state.weather.timer <= 0) {
      state.weather.active = !state.weather.active;
      state.weather.timer = state.weather.active ? (state.weather.duration || 10) : 45;
    }
  }

  // 1. Passive HQ trickles + Commander energy + flare countdown + Overdrive
  const trickleMult = state.suddenDeath ? 2.0 : state.overdrive ? 1.5 : 1.0;
  for (const pl of state.players) {
    pl.wood += 1.6 * dt * trickleMult;
    pl.gold += 1.8 * dt * trickleMult;
    pl.ore += 0.9 * dt * trickleMult;
    pl.energy = Math.min(pl.maxEnergy, pl.energy + 2.4 * dt * trickleMult);
    if (pl.flare) {
      pl.flare.ttl -= dt;
      if (pl.flare.ttl <= 0) pl.flare = null;
    }
    if (state.suddenDeath) {
      // Sudden death drains Citadels slowly, forcing decisive climax
      const cit = state.buildings.find(b => b.hp > 0 && b.owner === pl.id && b.kind === 'citadel');
      if (cit) cit.hp -= 18 * dt;
    }
  }

  // 1b. Contested Bridge Shrines capture & income
  if (Array.isArray(state.shrines)) {
    for (const sh of state.shrines) {
      let c0 = 0, c1 = 0;
      for (const u of state.units) {
        if (u.hp <= 0) continue;
        if (Math.hypot(u.x - sh.x, u.y - sh.y) <= sh.radius) {
          if (u.owner === 0) c0++;
          else c1++;
        }
      }
      if (c0 > c1) {
        sh.capture = Math.min(1, sh.capture + 0.5 * dt);
        if (sh.capture >= 1) sh.owner = 0;
      } else if (c1 > c0) {
        sh.capture = Math.max(-1, sh.capture - 0.5 * dt);
        if (sh.capture <= -1) sh.owner = 1;
      }
      if (sh.owner !== null) {
        const spl = state.players[sh.owner];
        spl.gold += 5 * dt;
        const energyRate = state.location === 'jungle' ? 4.0 : 2.5;
        spl.energy = Math.min(spl.maxEnergy, spl.energy + energyRate * dt);
      }
    }
  }

  // 1c. Neutral Outposts (Abandoned Goldmines & Watchtowers)
  if (Array.isArray(state.outposts)) {
    for (const op of state.outposts) {
      let c0 = 0, c1 = 0;
      for (const u of state.units) {
        if (u.hp <= 0) continue;
        if (Math.hypot(u.x - op.x, u.y - op.y) <= op.radius) {
          if (u.owner === 0) c0++;
          else c1++;
        }
      }
      if (c0 > c1) {
        op.capture = Math.min(1, op.capture + 0.5 * dt);
        if (op.capture >= 1) op.owner = 0;
      } else if (c1 > c0) {
        op.capture = Math.max(-1, op.capture - 0.5 * dt);
        if (op.capture <= -1) op.owner = 1;
      }
      if (op.owner !== null && op.kind === 'goldmine') {
        const linked = state.buildings.some(
          b => b.hp > 0 && b.owner === op.owner && b.supplied && Math.hypot(b.x - op.x, b.y - op.y) <= 2.2
        );
        state.players[op.owner].gold += (linked ? 9 : 6) * dt;
      }
    }
  }

  // 1d. Daily Challenge: double_bridge_gold
  if (state.challenge?.mod === 'double_bridge_gold') {
    const cx = (state.gridW || GRID_W) / 2;
    const cy = (state.gridH || GRID_H) / 2;
    if (state.units.some(u => u.hp > 0 && u.owner === 0 && Math.hypot(u.x - cx, u.y - cy) <= 3.5)) {
      state.players[0].gold += 6 * dt;
    }
  }

  // Time cap tie-breaker at 4:45
  if (state.time >= state.maxTime + 45 && state.winner === null) {
    const c0 = state.buildings.find(b => b.owner === 0 && b.kind === 'citadel');
    const c1 = state.buildings.find(b => b.owner === 1 && b.kind === 'citadel');
    const r0 = c0 ? c0.hp / c0.maxHp : 0;
    const r1 = c1 ? c1.hp / c1.maxHp : 0;
    state.winner = r0 === r1 ? 'draw' : (r0 > r1 ? 0 : 1);
    return state;
  }

  // 2. Extractor harvesting -> dispatches physical Supply Carts along roads!
  let pontoonExpired = false;
  for (const b of state.buildings) {
    if (b.hp <= 0) continue;
    if (b.kind === 'pontoon' && typeof b.ttl === 'number') {
      b.ttl -= dt;
      if (b.ttl <= 0) {
        b.hp = 0;
        pontoonExpired = true;
        continue;
      }
    }
    const plB = state.players[b.owner];
    if (plB?.commander === 'fortifier' && b.supplied && b.hp < b.maxHp && (b.kind === 'citadel' || b.kind === 'tower' || b.kind === 'wall' || b.kind === 'mortar' || b.kind === 'tesla')) {
      b.hp = Math.min(b.maxHp, b.hp + 4 * dt);
    }
    const spec = BUILDINGS[b.kind];
    if (spec.harvest) {
      b.harvestTimer -= dt;
      if (b.harvestTimer <= 0) {
        const ageBoost = 1 + (state.players[b.owner].age - 1) * 0.25;
        const locMult = (state.location === 'valley' && b.kind === 'lumber') ? 1.2 : 1.0;
        const upgMult = 1 + ((b.level || 1) - 1) * 0.28;
        const amt = Math.round(spec.harvest.amount * ageBoost * locMult * upgMult);
        b.harvestTimer = spec.harvest.interval;
        if (b.supplied) {
          const path = traceRoadPathToCitadel(state, b.owner, b.x, b.y);
          if (path) {
            const cartHp = state.players[b.owner].age >= 3 ? 95 : 55;
            state.carts.push({
              id: state.nextId++,
              owner: b.owner,
              res: spec.harvest.res,
              amount: amt,
              path,
              seg: 0,
              t: 0,
              x: b.x,
              y: b.y,
              hp: cartHp,
              maxHp: cartHp,
            });
          } else {
            state.players[b.owner][spec.harvest.res] += Math.round(amt * 0.4);
          }
        } else {
          // Cut off from road! Only tiny local trickle (25%) reaches HQ
          state.players[b.owner][spec.harvest.res] += Math.round(amt * 0.25);
        }
      }
    }

    // 3. Tower / Mortar / Tesla / Citadel defensive fire (powered by road supply!)
    if (spec.dmg && spec.range) {
      const rangeMult = (state.weather?.kind === 'sandstorm' && state.weather.active) ? 0.7 : 1.0;
      const effRange = spec.range * rangeMult;
      b.fireCd = Math.max(0, b.fireCd - dt);
      if (b.fireCd <= 0) {
        const supplyMult = b.supplied ? 1.0 : 0.35;
        const ageMult = 1 + (b.age - 1) * 0.22;
        if (spec.chain) {
          const targets = state.units
            .filter(u => u.hp > 0 && u.owner !== b.owner && !isUnitSmoked(state, u) && Math.hypot(u.x - b.x, u.y - b.y) <= effRange)
            .sort((a, z) => (UNITS[z.kind]?.taunt ? 1 : 0) - (UNITS[a.kind]?.taunt ? 1 : 0))
            .slice(0, spec.chain);
          if (targets.length > 0) {
            b.fireCd = spec.cooldown / (b.supplied ? 1.0 : 0.55);
            const dmgEach = Math.round(spec.dmg * supplyMult * ageMult * (b.lvlMult || 1));
            for (const tgt of targets) {
              const vsShield = UNITS[tgt.kind]?.shielded ? 1.35 : 1.0;
              tgt.hp -= Math.round(dmgEach * vsShield);
              state.effects.push({ kind: 'lightning', x: b.x, y: b.y, tx: tgt.x, ty: tgt.y, ttl: 0.25, maxTtl: 0.25 });
            }
          }
        } else {
          const inRange = state.units.filter(
            u => u.hp > 0 && u.owner !== b.owner && !isUnitSmoked(state, u) && Math.hypot(u.x - b.x, u.y - b.y) <= effRange
          );
          const target = inRange.find(u => UNITS[u.kind]?.taunt) || inRange[0];
          if (target) {
            b.fireCd = spec.cooldown / (b.supplied ? 1.0 : 0.55);
            state.projectiles.push({
              owner: b.owner,
              sourceKind: b.kind,
              x: b.x,
              y: b.y,
              tx: target.x,
              ty: target.y,
              targetId: target.id,
              dmg: Math.round(spec.dmg * supplyMult * ageMult * (b.lvlMult || 1)),
              splash: spec.splash || 0,
              progress: 0,
              speed: b.kind === 'mortar' ? 1.9 : 3.8,
            });
          }
        }
      }
    }
  }

  if (pontoonExpired) cleanupDeadBuildings(state);

  // 4. Move Supply Carts along roads & deliver cargo to Citadel
  const nextCarts = [];
  for (const c of state.carts) {
    if (c.hp <= 0) continue;
    const cmdMult = state.players[c.owner]?.commander === 'logist' ? 1.25 : 1.0;
    const speed = (state.players[c.owner].age >= 3 ? 2.4 : 1.75) * (state.overdrive ? 1.4 : 1.0) * cmdMult;
    c.t += speed * dt;
    while (c.t >= 1 && c.seg < c.path.length - 1) {
      c.t -= 1;
      c.seg += 1;
      // Verify road cell ahead still exists!
      const [nx, ny] = c.path[c.seg];
      const roadAhead = getBuildingAt(state, nx, ny);
      if (!roadAhead || (roadAhead.owner !== c.owner && !(roadAhead.permanent && roadAhead.kind === 'bridge'))) {
        c.hp = 0;
        break;
      }
    }
    if (c.hp <= 0) continue;
    if (c.seg >= c.path.length - 1) {
      state.players[c.owner][c.res] += c.amount;
      if (state.stats?.[c.owner]) state.stats[c.owner].cartsDelivered += 1;
      state.effects.push({
        kind: 'loot', x: c.x, y: c.y,
        text: `+${c.amount}`, color: c.res === 'gold' ? '#fbbf24' : c.res === 'ore' ? '#93c5fd' : '#86efac',
        ttl: 0.9, maxTtl: 0.9,
      });
    } else {
      const [ax, ay] = c.path[c.seg];
      const [bx, by] = c.path[c.seg + 1];
      c.x = ax + (bx - ax) * c.t;
      c.y = ay + (by - ay) * c.t;
      nextCarts.push(c);
    }
  }
  state.carts = nextCarts;

  // 5. Update Projectiles
  const liveProj = [];
  for (const p of state.projectiles) {
    p.progress += p.speed * dt;
    if (p.progress >= 1) {
      if (p.splash > 0) {
        state.effects.push({ kind: 'boom', x: p.tx, y: p.ty, ttl: 0.45, maxTtl: 0.45 });
        for (const u of state.units) {
          if (u.hp > 0 && u.owner !== p.owner && Math.hypot(u.x - p.tx, u.y - p.ty) <= p.splash) {
            u.hp -= p.dmg;
            u.hitFlash = 0.14;
            state.effects.push({ kind: 'dmg', x: u.x, y: u.y, text: `-${p.dmg}`, color: '#fca5a5', ttl: 0.6, maxTtl: 0.6 });
          }
        }
      } else {
        const tgt = state.units.find(u => u.id === p.targetId && u.hp > 0);
        if (tgt) {
          const shieldMult = (UNITS[tgt.kind]?.shielded && (p.sourceKind === 'tower' || p.sourceKind === 'archer')) ? 0.6 : 1.0;
          const finalDmg = Math.round(p.dmg * shieldMult);
          tgt.hp -= finalDmg;
          tgt.hitFlash = 0.14;
          state.effects.push({ kind: 'dmg', x: tgt.x, y: tgt.y, text: `-${finalDmg}`, color: '#fca5a5', ttl: 0.6, maxTtl: 0.6 });
        }
      }
    } else {
      liveProj.push(p);
    }
  }
  state.projectiles = liveProj;

  // 6. Update Squad Units (Target selection, Saboteur artery raiding, & Combat)
  let anyBuildingKilled = false;
  for (const u of state.units) {
    if (u.hp <= 0) continue;
    const spec = UNITS[u.kind];
    u.cd = Math.max(0, u.cd - dt);
    const pl = state.players[u.owner];

    // If Commander Flare is active and unit isn't right at the flare yet, march to Flare!
    if (pl.flare && Math.hypot(u.x - pl.flare.x, u.y - pl.flare.y) > 1.15) {
      stepTowards(state, u, pl.flare.x, pl.flare.y, spec.speed * 1.18, dt);
      continue;
    }

    // Engineers seek most-damaged friendly building and repair it!
    if (spec.role === 'engineer') {
      const damaged = state.buildings
        .filter(b => b.hp > 0 && b.owner === u.owner && b.hp < b.maxHp)
        .sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
      if (damaged) {
        const d = Math.hypot(damaged.x - u.x, damaged.y - u.y);
        if (d <= spec.range + 0.35) {
          if (u.cd <= 0) {
            u.cd = spec.cd;
            const healAmt = Math.round(spec.healRate * (u.lvlMult || 1));
            damaged.hp = Math.min(damaged.maxHp, damaged.hp + healAmt);
            state.effects.push({ kind: 'loot', x: damaged.x, y: damaged.y, text: `+${healAmt}🔧`, color: '#4ade80', ttl: 0.7, maxTtl: 0.7 });
          }
        } else {
          stepTowards(state, u, damaged.x, damaged.y, spec.speed, dt);
        }
        continue;
      }
    }

    // Saboteurs & Raid-stance squads prioritize nearby enemy Supply Carts (any unit within 1.05 intercepts!)
    const cartSeekDist = (spec.role === 'saboteur' || pl.stance === 'raid') ? 4.5 : 1.05;
    const enemyCart = state.carts.find(c => c.owner !== u.owner && c.hp > 0 && Math.hypot(c.x - u.x, c.y - u.y) <= cartSeekDist);
    if (enemyCart) {
      const d = Math.hypot(enemyCart.x - u.x, enemyCart.y - u.y);
      if (d <= spec.range + 0.3) {
        if (u.cd <= 0) {
          u.cd = spec.cd;
          enemyCart.hp -= (spec.dmg || 16) * (spec.role === 'saboteur' ? 2.5 : 1.5);
          if (enemyCart.hp <= 0) {
            const loot = Math.round(enemyCart.amount * 0.6);
            pl[enemyCart.res] += loot;
            state.effects.push({ kind: 'loot', x: enemyCart.x, y: enemyCart.y, text: `+${loot} 🪙`, color: '#f97316', ttl: 1.2, maxTtl: 1.2 });
          }
        }
      } else {
        stepTowards(state, u, enemyCart.x, enemyCart.y, spec.speed, dt);
      }
      continue;
    }

    // Check nearby enemy unit (prefer Taunt units like Golem; Ranged units fire over walls/water)
    const searchDist = spec.role === 'ranged' ? Math.max(spec.range + 1.2, 3.6) : (pl.stance === 'defend' ? 5.5 : 2.6);
    let bestUnit = null, bestUDist = searchDist;
    for (const eu of state.units) {
      if (eu.hp <= 0 || eu.owner === u.owner) continue;
      const d = Math.hypot(eu.x - u.x, eu.y - u.y);
      const effD = UNITS[eu.kind]?.taunt ? d * 0.55 : d;
      if (effD < bestUDist) {
        bestUDist = effD;
        bestUnit = eu;
      }
    }

    if (bestUnit && spec.role !== 'siege') {
      const actualDist = Math.hypot(bestUnit.x - u.x, bestUnit.y - u.y);
      if (actualDist <= spec.range) {
        if (u.cd <= 0) {
          u.cd = spec.cd;
          const rawDmg = Math.round(spec.dmg * (u.lvlMult || 1));
          if (spec.role === 'ranged') {
            state.projectiles.push({
              owner: u.owner,
              sourceKind: 'archer',
              x: u.x,
              y: u.y,
              tx: bestUnit.x,
              ty: bestUnit.y,
              targetId: bestUnit.id,
              dmg: rawDmg,
              splash: 0,
              progress: 0,
              speed: 4.5,
            });
          } else {
            bestUnit.hp -= rawDmg;
          }
        }
      } else {
        stepTowards(state, u, bestUnit.x, bestUnit.y, spec.speed, dt);
      }
      continue;
    }

    // Defend stance: hold near central bridge/own flank instead of marching into enemy Citadel
    if (pl.stance === 'defend') {
      const holdX = u.owner === 0 ? Math.floor((state.gridW || GRID_W) / 2) - 2 : Math.floor((state.gridW || GRID_W) / 2) + 1;
      const holdY = Math.floor((state.gridH || GRID_H) / 2);
      if (Math.hypot(u.x - holdX, u.y - holdY) > 1.8) {
        stepTowards(state, u, holdX, holdY, spec.speed, dt);
      }
      continue;
    }

    // Pick best enemy building (Saboteurs/Raid prefer Bridges/Roads/Extractors; Siege/Heavy prefer Towers/Citadel)
    let bestBldg = null, bestScore = Infinity;
    for (const eb of state.buildings) {
      if (eb.hp <= 0 || eb.permanent || eb.owner < 0 || eb.owner === u.owner) continue;
      const d = Math.hypot(eb.x - u.x, eb.y - u.y);
      let weight = d;
      if (spec.role === 'saboteur' || pl.stance === 'raid') {
        if (eb.kind === 'bridge' || eb.kind === 'pontoon' || eb.kind === 'road' || eb.kind === 'mine' || eb.kind === 'lumber') weight *= 0.45;
      } else if (eb.kind === 'road') {
        weight *= 2.8; // Normal troops ignore roads unless nothing else is near
      }
      if (weight < bestScore) {
        bestScore = weight;
        bestBldg = eb;
      }
    }

    if (bestBldg) {
      const dist = Math.hypot(bestBldg.x - u.x, bestBldg.y - u.y);
      if (dist <= spec.range + 0.35) {
        if (u.cd <= 0) {
          u.cd = spec.cd;
          let dmg = spec.dmg * (u.lvlMult || 1);
          if (spec.roadBonus && (bestBldg.kind === 'road' || bestBldg.kind === 'bridge')) dmg *= spec.roadBonus;
          if (spec.bldgBonus) dmg *= spec.bldgBonus;
          bestBldg.hp -= Math.round(dmg);
          if (bestBldg.hp <= 0) anyBuildingKilled = true;
        }
      } else {
        stepTowards(state, u, bestBldg.x, bestBldg.y, spec.speed, dt);
      }
    }
  }

  if (anyBuildingKilled) cleanupDeadBuildings(state);
  cleanupDeadUnits(state);

  // 7. Tick visual effects & Heal Beacon aura
  state.effects = state.effects.filter(e => {
    if (e.kind === 'heal' && e.ttl > 0) {
      for (const u of state.units) {
        if (u.hp > 0 && u.owner === e.owner && Math.hypot(u.x - e.x, u.y - e.y) <= e.radius) {
          u.hp = Math.min(u.maxHp, u.hp + (e.healPerSec || 26) * dt);
        }
      }
    }
    e.ttl -= dt;
    return e.ttl > 0;
  });

  // 8. AI Commander decision loop (Player 1 when vsBot)
  if (state.vsBot && state.winner === null) {
    stepAiCommander(state, 1, dt);
  }

  return state;
}

/**
 * Connects target `(tx, ty)` back to the nearest supplied tile of `owner` by building 1 road step.
 */
function buildOneRoadStepToward(state, owner, tx, ty) {
  const suppliedCells = state.buildings.filter(
    b => b.hp > 0 && b.owner === owner && (b.kind === 'citadel' || ((b.kind === 'road' || b.kind === 'bridge') && b.supplied))
  );
  if (!suppliedCells.length) return false;
  suppliedCells.sort((a, b) => Math.abs(a.x - tx) + Math.abs(a.y - ty) - (Math.abs(b.x - tx) + Math.abs(b.y - ty)));
  const src = suppliedCells[0];
  if (Math.abs(src.x - tx) + Math.abs(src.y - ty) <= 1) return false;

  const stepX = src.x + Math.sign(tx - src.x);
  const stepY = stepX !== src.x ? src.y : src.y + Math.sign(ty - src.y);
  for (const [cx, cy] of [[stepX, src.y], [src.x, src.y + Math.sign(ty - src.y)]]) {
    if (!inBounds(cx, cy, state)) continue;
    const kind = state.terrain[cy][cx] === 'water' ? 'bridge' : 'road';
    if (canPlaceBuilding(state, owner, kind, cx, cy).ok) {
      buildStructure(state, owner, kind, cx, cy);
      return true;
    }
  }
  return false;
}

function stepAiCommander(state, owner, dt) {
  const ai = state.players[owner];
  ai.aiTimer -= dt;
  if (ai.aiTimer > 0) return;
  const baseTimer = state.time < 12 ? 1.5 : (state.difficulty === 'hard' ? 1.7 : 2.5);
  ai.aiTimer = state.challenge?.mod === 'raider_waves' ? baseTimer * 0.75 : baseTimer;

  const myBldgs = state.buildings.filter(b => b.hp > 0 && b.owner === owner);
  const countOf = k => myBldgs.filter(b => b.kind === k).length;

  // 1. Connect any unsupplied extractor or tower with a road!
  const unsupplied = myBldgs.find(b => !b.supplied && b.kind !== 'road' && b.kind !== 'bridge');
  if (unsupplied && buildOneRoadStepToward(state, owner, unsupplied.x, unsupplied.y)) return;

  // 2. Economy foundation: Lumber Mill -> Mine -> Farm -> Barracks -> Tower
  const tryBuildNear = kind => {
    const W = state.gridW || GRID_W;
    const H = state.gridH || GRID_H;
    for (let y = 1; y < H - 1; y++) {
      for (let x = W - 2; x >= Math.floor(W / 2); x--) {
        if (canPlaceBuilding(state, owner, kind, x, y).ok) {
          buildStructure(state, owner, kind, x, y);
          return true;
        }
      }
    }
    return false;
  };

  const arch = state.aiArchetype || 'imperial';
  const enemySabs = state.units.filter(u => u.hp > 0 && u.owner !== owner && u.kind === 'saboteur').length;
  const enemyKnights = state.units.filter(u => u.hp > 0 && u.owner !== owner && u.kind === 'knight').length;
  if (state.weather?.kind === 'freeze' && state.weather.active) {
    ai.stance = 'raid';
  } else if (enemySabs >= 2) {
    ai.stance = 'defend';
  } else {
    ai.stance = 'assault';
  }

  if (countOf('lumber') < 1 && tryBuildNear('lumber')) return;
  if (countOf('mine') < 1 && tryBuildNear('mine')) return;
  if (countOf('farm') < 1 && tryBuildNear('farm')) return;
  if (countOf('barracks') < 1 && tryBuildNear('barracks')) return;
  if (countOf('tower') < (arch === 'engineer' || enemySabs >= 2 ? 2 : 1) && tryBuildNear('tower')) return;
  if (arch === 'engineer' && countOf('wall') < 2 && tryBuildNear('wall')) return;

  // 3. Age Evolution when affordable!
  if (ai.age < 3 && upgradeAge(state, owner).ok) return;

  // 4. Extra economy & Age III defenses (counter Knights with Tesla!)
  if (ai.age >= 2 && countOf('mine') < 2 && tryBuildNear('mine')) return;
  if (ai.age >= 3 && (arch === 'engineer' || enemyKnights >= 2) && countOf('tesla') < 1 && tryBuildNear('tesla')) return;
  if (ai.age >= 3 && countOf('mortar') < 1 && tryBuildNear('mortar')) return;

  // 5. Train raid & assault squads per archetype (after initial 18s economy setup; save for Age II around 45s)
  if (state.time >= 18 && !(ai.age === 1 && state.time >= 45 && ai.gold < 95)) {
    if (arch === 'engineer' && ai.age >= 2 && myBldgs.some(b => b.hp < b.maxHp) && trainSquad(state, owner, 'engineer').ok) return;
    if (ai.age >= 3 && trainSquad(state, owner, 'golem').ok) return;
    if (ai.age >= 2 && Math.random() < (arch === 'imperial' ? 0.68 : 0.45) && trainSquad(state, owner, 'knight').ok) return;
    if (Math.random() < (arch === 'raider' || ai.stance === 'raid' ? 0.65 : 0.35) && trainSquad(state, owner, 'saboteur').ok) return;
    if (Math.random() < 0.35 && trainSquad(state, owner, 'archer').ok) return;
    trainSquad(state, owner, 'militia');
  }

  // 6. Use Commander Barrage on player's bridge or tower when energy >= 65
  if (ai.energy >= 65) {
    const enemyTarget = state.buildings.find(b => b.hp > 0 && !b.permanent && b.owner >= 0 && b.owner !== owner && (b.kind === 'tower' || b.kind === 'bridge' || b.kind === 'mortar'));
    if (enemyTarget) castCommanderSkill(state, owner, 'barrage', enemyTarget.x, enemyTarget.y);
  }
}

export function applyRtsCommand(state, entry) {
  if (!state || !entry) return { ok: false, reason: 'invalid' };
  const prevRec = state.recordCommands;
  state.recordCommands = false;
  try {
    const { owner, cmd, args = {} } = entry;
    if (cmd === 'build') return buildStructure(state, owner, args.kindId, args.x, args.y);
    if (cmd === 'demolish') return demolishBuilding(state, owner, args.x, args.y);
    if (cmd === 'age') return upgradeAge(state, owner);
    if (cmd === 'train') return trainSquad(state, owner, args.unitId);
    if (cmd === 'skill') return castCommanderSkill(state, owner, args.skillId, args.x, args.y);
    if (cmd === 'rally') return setRallyPoint(state, owner, args.x, args.y);
    if (cmd === 'repair') return repairBuilding(state, owner, args.x, args.y);
    if (cmd === 'upgrade') return upgradeBuilding(state, owner, args.x, args.y);
    if (cmd === 'stance') return setArmyStance(state, owner, args.stance);
    return { ok: false, reason: 'unknown_cmd' };
  } finally {
    state.recordCommands = prevRec;
  }
}

export function replayRtsMatch({ seed, biome = 'valley', aiArchetype = 'imperial', commandLog = [], untilTick = 0 } = {}) {
  const state = createRtsMatch({ seed, biome, vsBot: false, aiArchetype, recordCommands: false });
  let idx = 0;
  while (idx < commandLog.length && commandLog[idx].tick <= 0) {
    applyRtsCommand(state, commandLog[idx++]);
  }
  while (state.tick < untilTick && state.winner === null) {
    stepRts(state, TICK_DT);
    while (idx < commandLog.length && commandLog[idx].tick <= state.tick) {
      applyRtsCommand(state, commandLog[idx++]);
    }
  }
  return state;
}

export function computeRtsStateHash(state) {
  if (!state) return '00000000';
  let h = 2166136261 >>> 0;
  const mix = (n) => {
    h ^= (Math.round(n) | 0);
    h = Math.imul(h, 16777619) >>> 0;
  };
  mix(state.tick || 0);
  for (const pl of (state.players || [])) {
    mix(pl.wood || 0);
    mix(pl.ore || 0);
    mix(pl.gold || 0);
    mix(pl.age || 1);
  }
  let bHp = 0;
  for (const b of (state.buildings || [])) bHp += Math.max(0, Math.round(b.hp || 0));
  let uHp = 0;
  for (const u of (state.units || [])) uHp += Math.max(0, Math.round(u.hp || 0));
  mix(state.buildings?.length || 0);
  mix(bHp);
  mix(state.units?.length || 0);
  mix(uHp);
  return h.toString(16).padStart(8, '0');
}
