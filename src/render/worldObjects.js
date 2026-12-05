// 2.5D Clash-style world terrain props, shoreline auto-tiling, and object-only rendering for Живой мир mode.
import { TYPES } from '../engine/tiles.js';

const EDGE_MID = [
  [50, 0],   // N
  [100, 50], // E
  [50, 100], // S
  [0, 50],   // W
];

const CORNER = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];

const WATER_BIOMES = new Set(['river', 'canal', 'jungle_river', 'ice_river', 'lake', 'plaza', 'swamp', 'ice_hole', 'quicksand']);

export function isWaterBiome(biome) {
  return WATER_BIOMES.has(biome);
}

/**
 * Returns human-friendly tactical metadata for a tile/object card in Живой мир mode.
 */
export function describeWorldObject(typeId) {
  const t = TYPES[typeId] || { e: 'ffff', name: 'Угодье' };
  const e = t.e || 'ffff';
  const hasCity = e.includes('c');
  const hasRoad = e.includes('r');
  const hasWater = e.includes('w');

  if (t.end === 'mine') {
    return { icon: '⛏️', category: 'Шахта', title: t.name || 'Шахта', bonusHint: 'Горы рядом: бонус' };
  }
  if (t.fort) {
    return { icon: '🏰', category: 'Обитель', title: t.name || 'Монастырь', bonusHint: '+2 у гор / скал' };
  }
  if (t.bridge || (hasRoad && hasWater)) {
    return { icon: '🌉', category: 'Мост', title: t.name || 'Переправа', bonusHint: '+2 через реку' };
  }
  if (hasCity && hasRoad) {
    return { icon: '🏘️', category: 'Поселение', title: t.name || 'Деревня у тракта', bonusHint: '+1..2 у парка/леса' };
  }
  if (hasCity) {
    return { icon: '🏛️', category: 'Поселение', title: t.name || 'Поселение', bonusHint: '+1..2 у оазиса/парка' };
  }
  if (hasWater) {
    return { icon: '🌊', category: 'Река', title: t.name || 'Русло реки', bonusHint: 'Водная артерия' };
  }
  if (hasRoad) {
    return { icon: '🛤️', category: 'Дорога', title: t.name || 'Тракт', bonusHint: '+1 в лесу, +2 мост' };
  }
  if (t.rocks || t.end === 'boulders') {
    return { icon: '🪨', category: 'Камни', title: t.name || 'Валуны', bonusHint: 'Укрепление края' };
  }
  return { icon: '🌾', category: 'Луг', title: t.name || 'Луг', bonusHint: 'Открытое угодье' };
}

/**
 * Generates an inline SVG string for a terrain cell's 2.5D ambient props and shorelines.
 * @param {string} biome
 * @param {number} variant
 * @param {boolean[]} [waterNeighbors] - [N, E, S, W] whether adjacent cell is water
 */
export function renderTerrainPropsSvg(biome, variant = 0, waterNeighbors = null) {
  const v = ((variant % 4) + 4) % 4;
  const parts = [];

  // Shoreline sandy/stone banks on land cells bordering water
  if (!isWaterBiome(biome) && Array.isArray(waterNeighbors)) {
    const bankCol = biome === 'snow' ? '#d8e8f8' : biome === 'asphalt' ? '#6d7691' : '#d9be82';
    if (waterNeighbors[0]) parts.push(`<rect x="0" y="0" width="100" height="8" fill="${bankCol}" opacity=".72"/>`);
    if (waterNeighbors[1]) parts.push(`<rect x="92" y="0" width="8" height="100" fill="${bankCol}" opacity=".72"/>`);
    if (waterNeighbors[2]) parts.push(`<rect x="0" y="92" width="100" height="8" fill="${bankCol}" opacity=".72"/>`);
    if (waterNeighbors[3]) parts.push(`<rect x="0" y="0" width="8" height="100" fill="${bankCol}" opacity=".72"/>`);
  }

  if (biome === 'forest' || biome === 'rainforest' || biome === 'taiga') {
    const ox = (v % 2) * 7 - 3;
    const oy = Math.floor(v / 2) * 6 - 3;
    const snow = biome === 'taiga';
    const leafDark = snow ? '#1e4638' : '#1f5229';
    const leafLit = snow ? '#2f6853' : '#357d3f';
    const crownTip = snow ? `<polygon points="${26 + ox},${10 + oy} ${20 + ox},${21 + oy} ${32 + ox},${21 + oy}" fill="#e6f2ff"/>` : '';
    parts.push(`
      <ellipse cx="${26 + ox}" cy="${40 + oy}" rx="15" ry="7" fill="rgba(0,0,0,.3)"/>
      <rect x="${24 + ox}" y="${33 + oy}" width="4" height="7" rx="1" fill="#5b3c24"/>
      <polygon points="${26 + ox},${16 + oy} ${13 + ox},${36 + oy} ${39 + ox},${36 + oy}" fill="${leafDark}"/>
      <polygon points="${26 + ox},${10 + oy} ${16 + ox},${28 + oy} ${36 + ox},${28 + oy}" fill="${leafLit}"/>
      ${crownTip}
      <ellipse cx="${73 - ox}" cy="${74 - oy}" rx="16" ry="7.5" fill="rgba(0,0,0,.3)"/>
      <rect x="${71 - ox}" y="${67 - oy}" width="4" height="7" rx="1" fill="#5b3c24"/>
      <polygon points="${73 - ox},${46 - oy} ${58 - ox},${70 - oy} ${88 - ox},${70 - oy}" fill="${leafDark}"/>
      <polygon points="${73 - ox},${39 - oy} ${61 - ox},${60 - oy} ${85 - ox},${60 - oy}" fill="${leafLit}"/>
    `);
  } else if (biome === 'mountain' || biome === 'peak' || biome === 'ruin_rock' || biome === 'dune' || biome === 'skyblock') {
    if (biome === 'skyblock') {
      parts.push(`
        <ellipse cx="52" cy="78" rx="30" ry="11" fill="rgba(0,0,0,.42)"/>
        <polygon points="28,74 28,24 52,16 52,74" fill="#3d4966"/>
        <polygon points="52,74 52,16 74,24 74,74" fill="#56668c"/>
        <polygon points="28,24 52,16 74,24 52,31" fill="#7d90ba"/>
        <rect x="34" y="32" width="5" height="7" fill="#ffe28a" opacity=".75"/>
        <rect x="42" y="44" width="5" height="7" fill="#ffe28a" opacity=".6"/>
        <rect x="58" y="34" width="5" height="7" fill="#9fd8ff" opacity=".7"/>
      `);
    } else {
      const isDune = biome === 'dune';
      const c1 = isDune ? '#b88b3c' : '#4e576b';
      const c2 = isDune ? '#deb565' : '#76829b';
      const cap = isDune ? '#f6dc9c' : '#eef5fc';
      parts.push(`
        <ellipse cx="51" cy="77" rx="36" ry="13" fill="rgba(0,0,0,.36)"/>
        <polygon points="30,36 12,74 38,74" fill="${c1}"/>
        <polygon points="30,36 38,74 52,74" fill="${c2}"/>
        <polygon points="54,14 24,75 56,75" fill="${c1}"/>
        <polygon points="54,14 56,75 86,75" fill="${c2}"/>
        <polygon points="54,14 43,35 54,30 65,36" fill="${cap}"/>
      `);
    }
  } else if (biome === 'river' || biome === 'canal' || biome === 'jungle_river' || biome === 'ice_river') {
    parts.push(`
      <path d="M10 34 Q36 24 62 36 T92 32" fill="none" stroke="rgba(255,255,255,.36)" stroke-width="3" stroke-linecap="round"/>
      <path d="M14 68 Q44 58 70 70 T90 64" fill="none" stroke="rgba(255,255,255,.24)" stroke-width="2.5" stroke-linecap="round"/>
    `);
  } else if (biome === 'lake' || biome === 'swamp' || biome === 'oasis') {
    parts.push(`
      <ellipse cx="48" cy="48" rx="24" ry="14" fill="none" stroke="rgba(255,255,255,.24)" stroke-width="2"/>
      <circle cx="68" cy="64" r="4.5" fill="#469d4c" opacity=".88"/>
      <circle cx="69" cy="63" r="1.8" fill="#ffd6e0"/>
    `);
  } else if (biome === 'meadow' || biome === 'clearing' || biome === 'park') {
    if (v > 0) {
      parts.push(`
        <path d="M${20 + v * 7} ${32 + v * 4} l-2 -6 m2 6 l2 -6" stroke="#366e2a" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="${24 + v * 6}" cy="${28 + v * 4}" r="2.3" fill="#ffe680" opacity=".9"/>
        <circle cx="${70 - v * 5}" cy="${74 - v * 4}" r="2.1" fill="#fff4b8" opacity=".85"/>
      `);
    }
  } else if (biome === 'sand' && v === 2) {
    parts.push(`
      <ellipse cx="72" cy="70" rx="6" ry="2.5" fill="rgba(0,0,0,.22)"/>
      <rect x="70" y="54" width="4" height="16" rx="2" fill="#478a43"/>
      <path d="M70 62 H66 V57 M74 60 H78 V55" fill="none" stroke="#478a43" stroke-width="2.6" stroke-linecap="round"/>
    `);
  }

  if (!parts.length) return '';
  const cls = isWaterBiome(biome) ? 'wprop wwater' : 'wprop';
  return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${parts.join('')}</svg>`;
}

function buildCurvedNetwork(dirs, outerStroke, outerW, innerStroke, innerW, dashStroke) {
  const out = [];
  if (dirs.length === 2) {
    const [ax, ay] = EDGE_MID[dirs[0]];
    const [bx, by] = EDGE_MID[dirs[1]];
    const d = `M${ax} ${ay} Q50 50 ${bx} ${by}`;
    out.push(`<path d="${d}" fill="none" stroke="${outerStroke}" stroke-width="${outerW}" stroke-linecap="round"/>`);
    out.push(`<path d="${d}" fill="none" stroke="${innerStroke}" stroke-width="${innerW}" stroke-linecap="round"/>`);
    if (dashStroke) {
      out.push(`<path d="${d}" fill="none" stroke="${dashStroke}" stroke-width="3.2" stroke-dasharray="6 8" stroke-linecap="round"/>`);
    }
  } else {
    for (const dir of dirs) {
      const [mx, my] = EDGE_MID[dir];
      const d = `M50 50 L${mx} ${my}`;
      out.push(`<path d="${d}" fill="none" stroke="${outerStroke}" stroke-width="${outerW}" stroke-linecap="round"/>`);
      out.push(`<path d="${d}" fill="none" stroke="${innerStroke}" stroke-width="${innerW}" stroke-linecap="round"/>`);
      if (dashStroke) {
        out.push(`<path d="${d}" fill="none" stroke="${dashStroke}" stroke-width="3" stroke-dasharray="5 7" stroke-linecap="round"/>`);
      }
    }
  }
  return out.join('');
}

function buildCityFoundationPath(cityDirs) {
  if (cityDirs.length === 4) return 'M4 4 H96 V96 H4 Z';
  return cityDirs.map(d => {
    const [c1x, c1y] = CORNER[d];
    const [c2x, c2y] = CORNER[(d + 1) % 4];
    const [mx, my] = EDGE_MID[d];
    const ix = 50 + (mx - 50) * 0.25;
    const iy = 50 + (my - 50) * 0.25;
    return `M${c1x} ${c1y} L${c2x} ${c2y} Q${ix} ${iy} ${c1x} ${c1y} Z`;
  }).join(' ');
}

function renderHouseCluster(cx, cy, scale = 1, multi = false) {
  const second = multi ? `
    <g transform="translate(13, -6) scale(0.82)">
      <ellipse cx="0" cy="12" rx="14" ry="6" fill="rgba(0,0,0,.3)"/>
      <rect x="-10" y="-3" width="20" height="14" rx="2" fill="#dfd0b4" stroke="#533e2b" stroke-width="1.4"/>
      <polygon points="-13,-2 0,-15 13,-2" fill="#486b8a" stroke="#263b4d" stroke-width="1.4"/>
      <rect x="-2" y="2" width="4" height="5" rx="1" fill="#ffe082"/>
    </g>` : '';
  return `<g class="wobj-town wobj-up" style="transform-origin:${cx}px ${cy}px" transform="translate(${cx}, ${cy}) scale(${scale})">
    ${second}
    <ellipse cx="0" cy="14" rx="18" ry="8" fill="rgba(0,0,0,.36)"/>
    <rect x="-13" y="-4" width="26" height="17" rx="2.5" fill="#ebd9bc" stroke="#57412d" stroke-width="1.5"/>
    <rect x="2" y="-4" width="11" height="17" rx="2" fill="#cbb692"/>
    <rect x="5" y="-16" width="4" height="9" fill="#8c6d53"/>
    <circle cx="7" cy="-19" r="2.2" fill="rgba(255,255,255,.55)"/>
    <polygon points="-16,-3 0,-19 16,-3" fill="#c84b31" stroke="#6e2214" stroke-width="1.5"/>
    <polygon points="0,-19 16,-3 3,-3" fill="#a63820"/>
    <rect x="-9" y="1" width="5" height="5" rx="1" fill="#ffe28a" stroke="#6e4b2a" stroke-width="1"/>
    <rect x="-1" y="3" width="6" height="10" rx="1.5" fill="#5c3a21"/>
  </g>`;
}

/**
 * Generates an inline 2.5D object-only SVG for a placed tile in Живой мир mode.
 * Ground paths are drawn in canonical unrotated orientation so `.face` `--r` CSS
 * rotation animates smoothly, while `.wobj-up` structures counter-rotate in CSS
 * so roofs and shadows always stay upright!
 */
export function renderWorldObjectSvg(typeId, _rot = 0, asBridge = false) {
  const t = TYPES[typeId] || { e: 'ffff' };
  const edges = [...(t.e || 'ffff')];

  const parts = [];
  const roadDirs = [];
  const waterDirs = [];
  const cityDirs = [];

  for (let d = 0; d < 4; d++) {
    if (edges[d] === 'r') roadDirs.push(d);
    else if (edges[d] === 'w') waterDirs.push(d);
    else if (edges[d] === 'c') cityDirs.push(d);
  }

  // 1. Winding river channels + lake basin
  if (waterDirs.length > 0) {
    parts.push(buildCurvedNetwork(waterDirs, '#d4ba82', 30, '#1e6aa6', 23, null));
    parts.push(buildCurvedNetwork(waterDirs, 'transparent', 0, '#3da0e3', 15, 'rgba(255,255,255,.42)'));
    if (t.lake || waterDirs.length >= 3) {
      parts.push(`<circle cx="50" cy="50" r="20" fill="#2c89cc" stroke="#d4ba82" stroke-width="3"/>`);
      parts.push(`<ellipse cx="47" cy="47" rx="12" ry="8" fill="#52b4f5" opacity=".55"/>`);
    }
  }

  // 2. Curved cobblestone / sandstone roads
  if (roadDirs.length > 0) {
    parts.push(buildCurvedNetwork(roadDirs, 'rgba(35,24,12,.38)', 18, '#c9a66b', 13.5, '#ead4a8'));
    if (roadDirs.length >= 3) {
      parts.push(`<circle cx="50" cy="50" r="9.5" fill="#c9a66b" stroke="rgba(35,24,12,.32)" stroke-width="2"/>`);
      parts.push(`<circle cx="50" cy="50" r="4" fill="#e5cf9e"/>`);
    }
  }

  // 3. Arched timber-and-stone bridge
  if (asBridge || t.bridge || (roadDirs.length > 0 && waterDirs.length > 0)) {
    parts.push(`<g class="wobj-bridge">
      <ellipse cx="50" cy="54" rx="20" ry="12" fill="rgba(0,0,0,.32)"/>
      <rect x="32" y="37" width="36" height="26" rx="5" fill="#8b5d33" stroke="#422914" stroke-width="2"/>
      <line x1="35" y1="42" x2="65" y2="42" stroke="#b98552" stroke-width="2.6"/>
      <line x1="35" y1="50" x2="65" y2="50" stroke="#704825" stroke-width="1.6"/>
      <line x1="35" y1="58" x2="65" y2="58" stroke="#b98552" stroke-width="2.6"/>
    </g>`);
  }

  // 4. Town cobblestone plaza + upright 2.5D medieval cottages
  if (cityDirs.length > 0) {
    const plazaPath = buildCityFoundationPath(cityDirs);
    parts.push(`<path d="${plazaPath}" fill="#8e8679" fill-opacity=".86" stroke="#575046" stroke-width="2.2" stroke-linejoin="round"/>`);
    const cx = cityDirs.length >= 3 ? 50 : Math.round(50 + cityDirs.reduce((s, d) => s + (EDGE_MID[d][0] - 50) * 0.44, 0));
    const cy = cityDirs.length >= 3 ? 50 : Math.round(50 + cityDirs.reduce((s, d) => s + (EDGE_MID[d][1] - 50) * 0.44, 0));
    parts.push(renderHouseCluster(cx, cy, cityDirs.length >= 2 ? 0.96 : 0.88, cityDirs.length >= 2));
  }

  // 5. Upright 2.5D Keep / Monastery
  if (t.fort) {
    parts.push(`<g class="wobj-fort wobj-up" style="transform-origin:50px 50px">
      <ellipse cx="50" cy="68" rx="22" ry="9" fill="rgba(0,0,0,.4)"/>
      <circle cx="50" cy="58" r="21" fill="#6ca853" opacity=".55"/>
      <rect x="34" y="34" width="32" height="31" rx="3" fill="#d4dae4" stroke="#454d5c" stroke-width="1.6"/>
      <rect x="52" y="34" width="14" height="31" rx="2" fill="#b3bccb"/>
      <polygon points="30,35 50,13 70,35" fill="#2f6f9e" stroke="#1b4361" stroke-width="1.6"/>
      <polygon points="50,13 70,35 53,35" fill="#23557a"/>
      <circle cx="50" cy="27" r="3" fill="#ffe082"/>
      <rect x="46" y="49" width="8" height="16" rx="4" fill="#4a3321"/>
    </g>`);
  }

  // 6. Upright 2.5D Mine entrance + rail track
  if (t.end === 'mine') {
    parts.push(`<g class="wobj-mine wobj-up" style="transform-origin:50px 50px">
      <ellipse cx="50" cy="65" rx="24" ry="9.5" fill="rgba(0,0,0,.38)"/>
      <path d="M27 63 L36 30 L64 30 L73 63 Z" fill="#606878" stroke="#313640" stroke-width="1.6"/>
      <path d="M50 30 L64 30 L73 63 L54 63 Z" fill="#4a5160"/>
      <path d="M39 63 L39 42 Q50 35 61 42 L61 63 Z" fill="#181b22"/>
      <rect x="36" y="39" width="28" height="4.5" rx="1" fill="#946132" stroke="#4a2e15" stroke-width="1"/>
      <rect x="37" y="43" width="3.5" height="20" fill="#7c4f28"/>
      <rect x="59.5" y="43" width="3.5" height="20" fill="#7c4f28"/>
      <circle cx="64" cy="43" r="2.6" fill="#ffd166"/>
    </g>`);
  }

  // 7. Boulders or meadow windmill/haystack accents
  if (t.rocks || t.end === 'boulders') {
    parts.push(`<g class="wobj-up" style="transform-origin:50px 52px">
      <ellipse cx="50" cy="62" rx="20" ry="7.5" fill="rgba(0,0,0,.34)"/>
      <circle cx="42" cy="52" r="10.5" fill="#7e889b" stroke="#454c59" stroke-width="1.5"/>
      <circle cx="57" cy="55" r="8.5" fill="#636c7d" stroke="#454c59" stroke-width="1.5"/>
    </g>`);
  } else if (parts.length === 0) {
    parts.push(`<g class="wobj-up" style="transform-origin:50px 50px">
      <ellipse cx="48" cy="56" rx="12" ry="5" fill="rgba(0,0,0,.22)"/>
      <path d="M38 55 Q48 39 58 55 Z" fill="#e5be5c" stroke="#9e7b2b" stroke-width="1.3"/>
      <circle cx="34" cy="42" r="2.6" fill="#ffe169"/>
      <circle cx="66" cy="60" r="2.5" fill="#fff3b0"/>
    </g>`);
  }

  return `<svg class="wobj-svg" viewBox="0 0 100 100" aria-hidden="true">${parts.join('')}</svg>`;
}
