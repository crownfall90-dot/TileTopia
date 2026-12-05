// 2.5D Clash-style world terrain props and object-only tile rendering for Живой мир mode.
import { TYPES } from '../engine/tiles.js';

const EDGE_MID = [
  [50, 0],   // N
  [100, 50], // E
  [50, 100], // S
  [0, 50],   // W
];

/**
 * Generates an inline SVG string for a terrain cell's 2.5D ambient props
 * (trees on forest, peaks on mountain, shimmer on river/lake) while keeping
 * the location open and readable for object placement.
 */
export function renderTerrainPropsSvg(biome, variant = 0) {
  const v = ((variant % 4) + 4) % 4;
  if (biome === 'forest' || biome === 'rainforest' || biome === 'taiga') {
    const ox = (v % 2) * 8 - 4;
    const oy = Math.floor(v / 2) * 6 - 3;
    return `<svg class="wprop" viewBox="0 0 100 100" aria-hidden="true">
      <ellipse cx="${28 + ox}" cy="${38 + oy}" rx="14" ry="7" fill="rgba(0,0,0,.28)"/>
      <polygon points="${28 + ox},${12 + oy} ${16 + ox},${36 + oy} ${40 + ox},${36 + oy}" fill="#23572c"/>
      <polygon points="${28 + ox},${12 + oy} ${28 + ox},${36 + oy} ${40 + ox},${36 + oy}" fill="#2f7039"/>
      <ellipse cx="${72 - ox}" cy="${72 - oy}" rx="15" ry="7" fill="rgba(0,0,0,.28)"/>
      <polygon points="${72 - ox},${44 - oy} ${58 - ox},${70 - oy} ${86 - ox},${70 - oy}" fill="#1f4e27"/>
      <polygon points="${72 - ox},${44 - oy} ${72 - ox},${70 - oy} ${86 - ox},${70 - oy}" fill="#2b6835"/>
    </svg>`;
  }
  if (biome === 'mountain' || biome === 'peak' || biome === 'ruin_rock' || biome === 'dune') {
    const isDune = biome === 'dune';
    const c1 = isDune ? '#b88f46' : '#586175';
    const c2 = isDune ? '#d9b36a' : '#7b859c';
    const cap = isDune ? '#f1d494' : '#e7eef7';
    return `<svg class="wprop" viewBox="0 0 100 100" aria-hidden="true">
      <ellipse cx="52" cy="76" rx="34" ry="12" fill="rgba(0,0,0,.34)"/>
      <polygon points="48,16 18,74 52,74" fill="${c1}"/>
      <polygon points="48,16 52,74 84,74" fill="${c2}"/>
      <polygon points="48,16 38,35 48,31 58,36" fill="${cap}"/>
    </svg>`;
  }
  if (biome === 'river' || biome === 'canal' || biome === 'jungle_river' || biome === 'ice_river') {
    return `<svg class="wprop wwater" viewBox="0 0 100 100" aria-hidden="true">
      <path d="M12 36 Q38 28 62 38 T90 34" fill="none" stroke="rgba(255,255,255,.32)" stroke-width="3" stroke-linecap="round"/>
      <path d="M16 68 Q46 60 70 70 T88 66" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`;
  }
  if (biome === 'meadow' || biome === 'clearing' || biome === 'park') {
    if (v === 0) return '';
    return `<svg class="wprop" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="${24 + v * 6}" cy="${28 + v * 4}" r="2.2" fill="#ffe680" opacity=".85"/>
      <circle cx="${68 - v * 5}" cy="${74 - v * 4}" r="2" fill="#fff4b8" opacity=".8"/>
    </svg>`;
  }
  return '';
}

/**
 * Generates an inline 2.5D object-only SVG for a placed tile in Живой мир mode.
 * Instead of a flat square card, only roads, rivers, bridges, cottages, mines,
 * keeps, and meadow accents are drawn directly on top of the terrain.
 */
export function renderWorldObjectSvg(typeId, rot = 0, asBridge = false) {
  const t = TYPES[typeId] || { e: 'ffff' };
  const raw = [...(t.e || 'ffff')];
  const r = ((rot % 4) + 4) % 4;
  const edges = [0, 1, 2, 3].map(d => raw[(d - r + 4) % 4]);

  const parts = [];
  const roadDirs = [];
  const waterDirs = [];
  const cityDirs = [];

  for (let d = 0; d < 4; d++) {
    if (edges[d] === 'r') roadDirs.push(d);
    else if (edges[d] === 'w') waterDirs.push(d);
    else if (edges[d] === 'c') cityDirs.push(d);
  }

  // 1. River channels
  if (waterDirs.length > 0) {
    for (const d of waterDirs) {
      const [mx, my] = EDGE_MID[d];
      parts.push(`<line x1="50" y1="50" x2="${mx}" y2="${my}" stroke="#1d659e" stroke-width="26" stroke-linecap="round"/>`);
      parts.push(`<line x1="50" y1="50" x2="${mx}" y2="${my}" stroke="#3a96d8" stroke-width="18" stroke-linecap="round"/>`);
      parts.push(`<line x1="50" y1="50" x2="${mx}" y2="${my}" stroke="rgba(255,255,255,.35)" stroke-width="3" stroke-dasharray="6 8" stroke-linecap="round"/>`);
    }
  }

  // 2. Sculpted roads
  if (roadDirs.length > 0) {
    for (const d of roadDirs) {
      const [mx, my] = EDGE_MID[d];
      parts.push(`<line x1="50" y1="50" x2="${mx}" y2="${my}" stroke="rgba(0,0,0,.28)" stroke-width="17" stroke-linecap="round"/>`);
      parts.push(`<line x1="50" y1="50" x2="${mx}" y2="${my}" stroke="#c9a976" stroke-width="13" stroke-linecap="round"/>`);
      parts.push(`<line x1="50" y1="50" x2="${mx}" y2="${my}" stroke="#e3ca9b" stroke-width="5" stroke-dasharray="5 7" stroke-linecap="round"/>`);
    }
    parts.push(`<circle cx="50" cy="50" r="8" fill="#c9a976" stroke="rgba(0,0,0,.22)" stroke-width="1.5"/>`);
  }

  // 3. Bridge deck if road crosses water or bridge tile
  if (asBridge || t.bridge || (roadDirs.length > 0 && waterDirs.length > 0)) {
    parts.push(`<g class="wobj-bridge">
      <rect x="33" y="38" width="34" height="24" rx="5" fill="#7c522d" stroke="#3f2713" stroke-width="2"/>
      <line x1="36" y1="44" x2="64" y2="44" stroke="#a67243" stroke-width="2.5"/>
      <line x1="36" y1="56" x2="64" y2="56" stroke="#a67243" stroke-width="2.5"/>
    </g>`);
  }

  // 4. 2.5D Village / City buildings
  if (cityDirs.length > 0) {
    const cx = cityDirs.length >= 3 ? 50 : Math.round(50 + cityDirs.reduce((s, d) => s + (EDGE_MID[d][0] - 50) * 0.38, 0));
    const cy = cityDirs.length >= 3 ? 50 : Math.round(50 + cityDirs.reduce((s, d) => s + (EDGE_MID[d][1] - 50) * 0.38, 0));
    parts.push(`<g class="wobj-town">
      <ellipse cx="${cx}" cy="${cy + 14}" rx="20" ry="9" fill="rgba(0,0,0,.35)"/>
      <rect x="${cx - 14}" y="${cy - 4}" width="28" height="18" rx="3" fill="#e2d2b5" stroke="#5c4732" stroke-width="1.5"/>
      <rect x="${cx + 2}" y="${cy - 4}" width="12" height="18" rx="2" fill="#c4b08e"/>
      <polygon points="${cx - 17},${cy - 3} ${cx},${cy - 20} ${cx + 17},${cy - 3}" fill="#c84b31" stroke="#6e2214" stroke-width="1.5"/>
      <rect x="${cx - 4}" y="${cy + 3}" width="7" height="11" rx="1.5" fill="#5e3b22"/>
    </g>`);
  }

  // 5. 2.5D Keep / Monastery
  if (t.fort) {
    parts.push(`<g class="wobj-fort">
      <ellipse cx="50" cy="68" rx="20" ry="8" fill="rgba(0,0,0,.38)"/>
      <rect x="35" y="34" width="30" height="32" rx="3" fill="#b7beca" stroke="#454c59" stroke-width="1.5"/>
      <polygon points="32,34 50,14 68,34" fill="#3a7ca5" stroke="#204a66" stroke-width="1.5"/>
      <rect x="46" y="48" width="8" height="18" rx="4" fill="#463223"/>
    </g>`);
  }

  // 6. 2.5D Mine entrance
  if (t.end === 'mine') {
    parts.push(`<g class="wobj-mine">
      <ellipse cx="50" cy="64" rx="22" ry="9" fill="rgba(0,0,0,.36)"/>
      <path d="M30 62 L38 32 L62 32 L70 62 Z" fill="#5b6270" stroke="#313640" stroke-width="1.5"/>
      <path d="M40 62 L40 42 Q50 36 60 42 L60 62 Z" fill="#1e2229"/>
      <rect x="38" y="40" width="24" height="4" fill="#8b5a2b"/>
    </g>`);
  }

  // 7. Boulders or pure meadow accent
  if (t.rocks || t.end === 'boulders') {
    parts.push(`<g>
      <ellipse cx="50" cy="62" rx="18" ry="7" fill="rgba(0,0,0,.32)"/>
      <circle cx="43" cy="52" r="10" fill="#778091" stroke="#454c59" stroke-width="1.5"/>
      <circle cx="57" cy="55" r="8" fill="#636b7a" stroke="#454c59" stroke-width="1.5"/>
    </g>`);
  } else if (parts.length === 0) {
    // Pure meadow tile -> wildflowers & wooden fence post
    parts.push(`<g>
      <circle cx="38" cy="46" r="3" fill="#ffe169"/>
      <circle cx="62" cy="58" r="2.8" fill="#fff3b0"/>
      <circle cx="54" cy="38" r="2.5" fill="#ffd166"/>
    </g>`);
  }

  return `<svg class="wobj-svg" viewBox="0 0 100 100" aria-hidden="true">${parts.join('')}</svg>`;
}
