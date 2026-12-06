// 2.5D Clash/Boom-Beach style isometric Canvas renderer for "Living Arteries" (Живые Артерии).
// Renders the beveled 3D island diorama, two-tone lawn, animated river, Forma+Blender 3D .webp sprites,
// glowing supply arteries, rolling convoy carts, depth-sorted troops, projectiles, and Commander skills.
import { GRID_W, GRID_H, BUILDINGS, canPlaceBuilding, getBuildingAt } from './sim.js';

export const TILE_W = 68;
export const TILE_H = 38;

const SPRITE_NAMES = [
  'citadel_1', 'citadel_2', 'citadel_3',
  'lumber', 'mine', 'farm', 'barracks',
  'tower_1', 'tower_2', 'mortar_3', 'bridge',
  'wall', 'tesla_3', 'ruins',
  'cart',
  'unit_militia', 'unit_saboteur', 'unit_knight', 'unit_engineer', 'unit_golem',
  'prop_forest', 'prop_forest_snow', 'prop_mountain', 'prop_oasis',
];

export const BIOME_PALETTES = {
  valley: {
    sky: ['#0c2d48', '#145374', '#0b2239'],
    cliffL: '#5c4028', cliffR: '#422d1b',
    grassA: '#6ab04c', grassB: '#60a344',
    sandA: '#e5c67b', sandB: '#dbbd72',
    water: '#1e81b0', forestBase: '#3b7a38', mountainBase: '#57606f',
    forestProp: 'prop_forest',
    roadEdge: '#6b4f35', roadFill: '#c9a978', roadStone: '#8c6d4e',
    bridgeDeck: '#b47b44', bridgeTrim: '#6b4222', bridgePost: '#4a2c15',
  },
  siberia: {
    sky: ['#0f2038', '#1e3a5f', '#0b1628'],
    cliffL: '#475569', cliffR: '#334155',
    grassA: '#dce9f7', grassB: '#cfe0f2',
    sandA: '#b8cde0', sandB: '#a8bfd4',
    water: '#2b6cb0', forestBase: '#4c756d', mountainBase: '#64748b',
    forestProp: 'prop_forest_snow',
    roadEdge: '#475569', roadFill: '#cbd5e1', roadStone: '#64748b',
    bridgeDeck: '#94a3b8', bridgeTrim: '#475569', bridgePost: '#e2e8f0',
  },
  desert: {
    sky: ['#0c4a6e', '#0369a1', '#083344'],
    cliffL: '#78350f', cliffR: '#451a03',
    grassA: '#e2bd6b', grassB: '#d6b05c',
    sandA: '#ecc978', sandB: '#dfb966',
    water: '#0284c7', forestBase: '#c2994c', mountainBase: '#92400e',
    forestProp: 'prop_oasis',
    roadEdge: '#92400e', roadFill: '#eab665', roadStone: '#b45309',
    bridgeDeck: '#d99b52', bridgeTrim: '#78350f', bridgePost: '#fef3c7',
  },
  jungle: {
    sky: ['#062419', '#0d4a34', '#041810'],
    cliffL: '#3f2e1d', cliffR: '#291d12',
    grassA: '#3d9956', grassB: '#33874a',
    sandA: '#a3b16c', sandB: '#919f5c',
    water: '#0f766e', forestBase: '#1e5e32', mountainBase: '#475569',
    forestProp: 'prop_forest',
    roadEdge: '#2f4534', roadFill: '#8b9d68', roadStone: '#4d6b47',
    bridgeDeck: '#8c6239', bridgeTrim: '#4a3219', bridgePost: '#65a30d',
  },
};

const DIRS4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function createSpriteBank(basePath = 'rts/') {
  const images = {};
  if (typeof Image !== 'undefined') {
    for (const name of SPRITE_NAMES) {
      const img = new Image();
      img.decoding = 'async';
      img.src = `${basePath}${name}.webp`;
      images[name] = img;
    }
  }
  return images;
}

export function gridToIso(gx, gy) {
  return {
    x: (gx - gy) * (TILE_W * 0.5),
    y: (gx + gy) * (TILE_H * 0.5),
  };
}

export function screenToGrid(sx, sy, cam, width, height) {
  const wx = (sx - width * 0.5) / cam.zoom - cam.x;
  const wy = (sy - height * 0.5) / cam.zoom - cam.y;
  const u = wx / (TILE_W * 0.5);
  const v = wy / (TILE_H * 0.5);
  return {
    gx: (u + v) * 0.5,
    gy: (v - u) * 0.5,
  };
}

function spriteKeyForBuilding(b) {
  if (b.kind === 'citadel') return `citadel_${Math.min(3, Math.max(1, b.age || 1))}`;
  if (b.kind === 'tower') return b.age >= 2 ? 'tower_2' : 'tower_1';
  if (b.kind === 'mortar') return 'mortar_3';
  if (b.kind === 'tesla') return 'tesla_3';
  if (b.kind === 'wall' || b.kind === 'lumber' || b.kind === 'mine' || b.kind === 'farm' || b.kind === 'barracks' || b.kind === 'bridge') {
    return b.kind;
  }
  return null;
}

function drawDiamond(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h * 0.5);
  ctx.lineTo(cx + w * 0.5, cy);
  ctx.lineTo(cx, cy + h * 0.5);
  ctx.lineTo(cx - w * 0.5, cy);
  ctx.closePath();
}

function tileHash(x, y) {
  return ((x * 73856093) ^ (y * 19349663)) >>> 0;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawHpBar(ctx, cx, cy, w, h, hp, maxHp, isFriendly, showText = false) {
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  const x = cx - w * 0.5;
  const r = Math.min(3, h * 0.5);
  ctx.save();
  ctx.fillStyle = 'rgba(8, 15, 30, 0.86)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, x, cy, w, h, r);
  ctx.fill();
  ctx.stroke();

  if (ratio > 0) {
    ctx.fillStyle = isFriendly
      ? (ratio < 0.22 ? '#ef4444' : ratio < 0.45 ? '#facc15' : '#22c55e')
      : (ratio < 0.35 ? '#f97316' : '#ef4444');
    roundRectPath(ctx, x + 1, cy + 1, Math.max(2, (w - 2) * ratio), Math.max(1.5, h - 2), Math.max(1, r - 0.8));
    ctx.fill();
  }

  if (showText) {
    ctx.font = 'bold 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(8, 15, 30, 0.92)';
    const txt = String(Math.max(0, Math.ceil(hp)));
    ctx.strokeText(txt, cx, cy - 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(txt, cx, cy - 2);
  }
  ctx.restore();
}

function drawSpriteOrFallback(ctx, images, key, x, y, size, ownerColor) {
  const img = key && images[key];
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, x - size * 0.5, y - size * 0.72, size, size);
    return true;
  }
  // Instant vector fallback on frame 0 before image decode finishes
  ctx.fillStyle = ownerColor || '#cbd5e1';
  ctx.beginPath();
  ctx.arc(x, y - size * 0.2, size * 0.22, 0, Math.PI * 2);
  ctx.fill();
  return false;
}

let _terrainCache = { key: '', canvas: null, ox: 0, oy: 0 };

function getStaticTerrainLayer(state, palette, GW, GH) {
  if (typeof document === 'undefined') return null;
  const key = `${state.seed}:${state.location || state.biome}:${GW}x${GH}`;
  if (_terrainCache.key === key && _terrainCache.canvas) return _terrainCache;

  const padX = Math.ceil((GW + GH) * (TILE_W * 0.5)) + 160;
  const padY = Math.ceil((GW + GH) * (TILE_H * 0.5)) + 180;
  const ox = Math.ceil(GH * (TILE_W * 0.5)) + 80;
  const oy = 70;

  const off = document.createElement('canvas');
  off.width = padX;
  off.height = padY;
  const octx = off.getContext('2d');
  if (!octx) return null;

  const isSolid = (gx, gy) => gx >= 0 && gx < GW && gy >= 0 && gy < GH && state.terrain[gy][gx] !== 'void';
  const cliffH = 22;

  octx.save();
  octx.translate(ox, oy);
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      const t = state.terrain[y][x];
      if (t === 'void') continue;
      const p = gridToIso(x, y);
      if (!isSolid(x, y + 1)) {
        octx.fillStyle = palette.cliffL;
        octx.beginPath();
        octx.moveTo(p.x - TILE_W * 0.5, p.y);
        octx.lineTo(p.x, p.y + TILE_H * 0.5);
        octx.lineTo(p.x, p.y + TILE_H * 0.5 + cliffH);
        octx.lineTo(p.x - TILE_W * 0.5, p.y + cliffH);
        octx.closePath();
        octx.fill();
      }
      if (!isSolid(x + 1, y)) {
        octx.fillStyle = palette.cliffR;
        octx.beginPath();
        octx.moveTo(p.x, p.y + TILE_H * 0.5);
        octx.lineTo(p.x + TILE_W * 0.5, p.y);
        octx.lineTo(p.x + TILE_W * 0.5, p.y + cliffH);
        octx.lineTo(p.x, p.y + TILE_H * 0.5 + cliffH);
        octx.closePath();
        octx.fill();
      }
      if (t !== 'water') {
        const checker = (x + y) % 2 === 0;
        drawDiamond(octx, p.x, p.y, TILE_W + 0.8, TILE_H + 0.8);
        octx.fillStyle = t === 'grass' ? (checker ? palette.grassA : palette.grassB)
          : t === 'sand' ? (checker ? palette.sandA : palette.sandB)
          : t === 'forest' ? palette.forestBase
          : palette.mountainBase;
        octx.fill();
      }
    }
  }
  octx.restore();

  _terrainCache = { key, canvas: off, ox, oy };
  return _terrainCache;
}

export function renderRtsFrame(ctx, canvas, state, uiState, images) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = canvas.clientWidth || 360;
  const ch = canvas.clientHeight || 640;
  if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
  }

  ctx.save();
  ctx.scale(dpr, dpr);

  const palette = BIOME_PALETTES[state.biome] || BIOME_PALETTES.valley;

  // 1. Deep sunlit ocean / Boom-Beach archipelago backdrop + gentle ocean wave arcs
  const skyGrad = ctx.createLinearGradient(0, 0, 0, ch);
  skyGrad.addColorStop(0, palette.sky[0]);
  skyGrad.addColorStop(0.5, palette.sky[1]);
  skyGrad.addColorStop(1, palette.sky[2]);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, cw, ch);

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.08)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    const wy = ((i * 85 + state.time * 9) % (ch + 40)) - 20;
    const wx = ((i * 190 + Math.sin(state.time * 0.7 + i) * 28) % cw);
    ctx.beginPath();
    ctx.arc(wx, wy, 38 + (i % 3) * 14, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  const cam = uiState.cam;
  let shakeX = 0, shakeY = 0;
  for (const ef of state.effects) {
    if ((ef.kind === 'barrage' || ef.kind === 'boom') && ef.ttl > 0 && ef.maxTtl > 0) {
      const amp = (ef.ttl / ef.maxTtl) * (ef.kind === 'barrage' ? 4.5 : 2.2);
      shakeX += (Math.random() - 0.5) * 2 * amp;
      shakeY += (Math.random() - 0.5) * 2 * amp;
    }
  }
  ctx.save();
  ctx.translate(cw * 0.5 + shakeX, ch * 0.5 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(cam.x, cam.y);

  // 2. Scenic Surrounding World (Mountains, Outer Forests & Archipelago Islets on all 4 sides — zero void!)
  const GW = state.gridW || GRID_W;
  const GH = state.gridH || GRID_H;
  const surf = Math.sin(state.time * 1.9) * 3.5;

  // 2a. Archipelago sea islets in outer ocean (lower-left, lower-right, far-left, far-right)
  const islets = [
    { gx: -3.6, gy: GH * 0.54, r: 34, prop: palette.forestProp },
    { gx: -3.2, gy: GH - 0.2, r: 42, prop: 'prop_mountain' },
    { gx: 4.5, gy: GH + 3.6, r: 32, prop: palette.forestProp },
    { gx: GW + 2.8, gy: 5.5, r: 38, prop: 'prop_mountain' },
    { gx: GW + 2.5, gy: GH - 1.4, r: 35, prop: palette.forestProp },
  ];
  for (const isl of islets) {
    const ip = gridToIso(isl.gx, isl.gy);
    ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
    ctx.beginPath(); ctx.ellipse(ip.x, ip.y + 4, isl.r + 14 + surf * 0.5, (isl.r + 14) * 0.52, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(ip.x, ip.y + 4, isl.r + 5 + surf * 0.35, (isl.r + 5) * 0.52, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = palette.sandA;
    ctx.beginPath(); ctx.ellipse(ip.x, ip.y + 2, isl.r, isl.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = palette.grassB;
    ctx.beginPath(); ctx.ellipse(ip.x, ip.y, isl.r * 0.72, isl.r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    drawSpriteOrFallback(ctx, images, isl.prop, ip.x, ip.y + 2, isl.r * 1.45, palette.forestBase);
  }

  // 2c. Per-tile organic turquoise reef glow & shallow lagoon around non-void island tiles
  const isSolid = (gx, gy) => gx >= 0 && gx < GW && gy >= 0 && gy < GH && state.terrain[gy][gx] !== 'void';
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      if (!isSolid(x, y)) continue;
      if (isSolid(x - 1, y) && isSolid(x + 1, y) && isSolid(x, y - 1) && isSolid(x, y + 1)) continue;
      const p = gridToIso(x, y);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 12, TILE_W * 0.85 + surf * 0.4, TILE_H * 0.95 + surf * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 9, TILE_W * 0.68 + surf * 0.2, TILE_H * 0.72 + surf * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2d. Per-tile sculpted 3D earthen cliff faces along every coastal edge bordering 'void'
  const cliffH = 22;
  let wfX = Math.floor(GW / 2) - 1;
  let wfY = GH - 1;
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      const t = state.terrain[y][x];
      if (t === 'void') continue;
      if (t === 'water' && !isSolid(x, y + 1)) {
        wfX = x;
        wfY = y;
      }
      const p = gridToIso(x, y);
      const botL = !isSolid(x, y + 1);
      const botR = !isSolid(x + 1, y);
      if (botL) {
        // Left-facing cliff (south-west edge of tile: left vertex -> bottom vertex)
        ctx.fillStyle = palette.cliffL;
        ctx.beginPath();
        ctx.moveTo(p.x - TILE_W * 0.5, p.y);
        ctx.lineTo(p.x, p.y + TILE_H * 0.5);
        ctx.lineTo(p.x, p.y + TILE_H * 0.5 + cliffH);
        ctx.lineTo(p.x - TILE_W * 0.5, p.y + cliffH);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(10, 14, 24, 0.26)';
        ctx.beginPath();
        ctx.moveTo(p.x - TILE_W * 0.5, p.y + 11);
        ctx.lineTo(p.x, p.y + TILE_H * 0.5 + 11);
        ctx.lineTo(p.x, p.y + TILE_H * 0.5 + cliffH);
        ctx.lineTo(p.x - TILE_W * 0.5, p.y + cliffH);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(240, 249, 255, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x - TILE_W * 0.5 - 2, p.y + cliffH + 3 + surf * 0.25);
        ctx.lineTo(p.x, p.y + TILE_H * 0.5 + cliffH + 3 + surf * 0.25);
        ctx.stroke();
      }
      if (botR) {
        // Right-facing cliff (south-east edge of tile: bottom vertex -> right vertex)
        ctx.fillStyle = palette.cliffR;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + TILE_H * 0.5);
        ctx.lineTo(p.x + TILE_W * 0.5, p.y);
        ctx.lineTo(p.x + TILE_W * 0.5, p.y + cliffH);
        ctx.lineTo(p.x, p.y + TILE_H * 0.5 + cliffH);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(10, 14, 24, 0.26)';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + TILE_H * 0.5 + 11);
        ctx.lineTo(p.x + TILE_W * 0.5, p.y + 11);
        ctx.lineTo(p.x + TILE_W * 0.5, p.y + cliffH);
        ctx.lineTo(p.x, p.y + TILE_H * 0.5 + cliffH);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(240, 249, 255, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + TILE_H * 0.5 + cliffH + 3 + surf * 0.25);
        ctx.lineTo(p.x + TILE_W * 0.5 + 2, p.y + cliffH + 3 + surf * 0.25);
        ctx.stroke();
      }
    }
  }

  // Animated Waterfall where river exits southern cliff!
  const wfTop = gridToIso(wfX - 0.3, wfY + 0.45);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
  ctx.fillRect(wfTop.x - 14, wfTop.y - 2, 28, 25);
  ctx.strokeStyle = 'rgba(240, 249, 255, 0.85)';
  ctx.lineWidth = 2;
  for (let s = 0; s < 3; s++) {
    const sx = wfTop.x - 8 + s * 8;
    const off = (state.time * 26 + s * 7) % 14;
    ctx.beginPath();
    ctx.moveTo(sx, wfTop.y + off * 0.4);
    ctx.lineTo(sx, wfTop.y + off * 0.4 + 10);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(240, 249, 255, 0.65)';
  ctx.beginPath();
  ctx.ellipse(wfTop.x, wfTop.y + 24, 18 + Math.sin(state.time * 5) * 2.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boom-Beach Wooden Pier & Bobbing Boat on player's south-western shore
  const pierBase = gridToIso(3, GH - 1.4);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(pierBase.x, pierBase.y + 2);
  ctx.lineTo(pierBase.x - 16, pierBase.y + 26);
  ctx.stroke();
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(pierBase.x, pierBase.y + 2);
  ctx.lineTo(pierBase.x - 16, pierBase.y + 26);
  ctx.stroke();
  const boatBob = Math.sin(state.time * 2.5) * 2;
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.ellipse(pierBase.x - 28, pierBase.y + 30 + boatBob, 10, 4.5, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.moveTo(pierBase.x - 28, pierBase.y + 29 + boatBob);
  ctx.lineTo(pierBase.x - 28, pierBase.y + 16 + boatBob);
  ctx.lineTo(pierBase.x - 20, pierBase.y + 24 + boatBob);
  ctx.closePath();
  ctx.fill();

  const isVisible = (gx, gy) => {
    if (!state.fogOfWar) return true;
    for (const b of state.buildings) {
      if (b.hp > 0 && b.owner === 0 && Math.hypot(b.x - gx, b.y - gy) <= 5.5) return true;
    }
    for (const sh of (state.shrines || [])) {
    ctx.fillStyle = sh.owner === 0 ? '#60a5fa' : sh.owner === 1 ? '#fb7185' : '#fde047';
    ctx.fillRect(sh.x * cw - 1.5, sh.y * ch - 1.5, 4, 4);
  }
  for (const op of (state.outposts || [])) {
    ctx.fillStyle = op.owner === 0 ? '#38bdf8' : op.owner === 1 ? '#f87171' : '#e2e8f0';
    ctx.fillRect(op.x * cw - 1, op.y * ch - 1, 3, 3);
  }

  for (const u of state.units) {
      if (u.hp > 0 && u.owner === 0 && Math.hypot(u.x - gx, u.y - gy) <= 4.5) return true;
    }
    if (Array.isArray(state.outposts)) {
      for (const op of state.outposts) {
        if (op.owner === 0 && op.kind === 'watchtower' && Math.hypot(op.x - gx, op.y - gy) <= 6.5) return true;
      }
    }
    const fl = state.players[0]?.flare;
    if (fl && Math.hypot(fl.x - gx, fl.y - gy) <= 5.0) return true;
    return false;
  };

  const cachedTerrain = getStaticTerrainLayer(state, palette, GW, GH);
  if (cachedTerrain?.canvas) {
    ctx.drawImage(cachedTerrain.canvas, -cachedTerrain.ox, -cachedTerrain.oy);
  }

  // 3. Isometric Terrain Cells (Clash two-tone lawn, flowers/tufts, wet sand, river shimmer)
  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      const t = state.terrain[y][x];
      if (t === 'void') continue;
      const p = gridToIso(x, y);
      const checker = (x + y) % 2 === 0;
      const h = tileHash(x, y);

      drawDiamond(ctx, p.x, p.y, TILE_W + 0.8, TILE_H + 0.8);
      if (t === 'water') {
        ctx.fillStyle = (state.weather?.kind === 'freeze' && state.weather.active) ? '#bae6fd' : palette.water;
        ctx.fill();
      } else if (!cachedTerrain?.canvas) {
        ctx.fillStyle = t === 'grass' ? (checker ? palette.grassA : palette.grassB)
          : t === 'sand' ? (checker ? palette.sandA : palette.sandB)
          : t === 'forest' ? palette.forestBase
          : palette.mountainBase;
        ctx.fill();
      }

      // Subtle grid bevel
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Deterministic Clash-of-Clans terrain micro-details
      if (t === 'grass') {
        if ((h & 3) === 0) {
          const ox = ((h >> 3) % 18) - 9;
          const oy = ((h >> 7) % 8) - 4;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(p.x + ox, p.y + oy);
          ctx.lineTo(p.x + ox - 2, p.y + oy - 3.5);
          ctx.moveTo(p.x + ox, p.y + oy);
          ctx.lineTo(p.x + ox + 2, p.y + oy - 3);
          ctx.stroke();
        }
        if ((h & 15) === 5) {
          const fx = ((h >> 5) % 20) - 10;
          const fy = ((h >> 9) % 10) - 5;
          ctx.fillStyle = state.biome === 'siberia' ? '#f8fafc' : (h & 16 ? '#fde047' : '#f472b6');
          ctx.beginPath();
          ctx.arc(p.x + fx, p.y + fy, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (t === 'sand' && (h & 7) < 3) {
        const sx = ((h >> 4) % 18) - 9;
        const sy = ((h >> 8) % 8) - 4;
        ctx.fillStyle = 'rgba(120, 53, 15, 0.22)';
        ctx.beginPath();
        ctx.arc(p.x + sx, p.y + sy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === 'water') {
        // Recessed riverbanks on all 4 edges bordering land
        const nwLand = y > 0 && state.terrain[y - 1][x] !== 'water' && state.terrain[y - 1][x] !== 'void';
        const neLand = x > 0 && state.terrain[y][x - 1] !== 'water' && state.terrain[y][x - 1] !== 'void';
        const seLand = y < GH - 1 && state.terrain[y + 1][x] !== 'water' && state.terrain[y + 1][x] !== 'void';
        const swLand = x < GW - 1 && state.terrain[y][x + 1] !== 'water' && state.terrain[y][x + 1] !== 'void';
        if (nwLand) {
          ctx.strokeStyle = palette.sandB;
          ctx.lineWidth = 3.6;
          ctx.beginPath();
          ctx.moveTo(p.x - TILE_W * 0.5, p.y);
          ctx.lineTo(p.x, p.y - TILE_H * 0.5);
          ctx.stroke();
        }
        if (neLand) {
          ctx.strokeStyle = palette.cliffL;
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - TILE_H * 0.5);
          ctx.lineTo(p.x + TILE_W * 0.5, p.y);
          ctx.stroke();
        }
        if (seLand) {
          ctx.strokeStyle = 'rgba(240, 249, 255, 0.35)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.x + TILE_W * 0.5, p.y);
          ctx.lineTo(p.x, p.y + TILE_H * 0.5);
          ctx.stroke();
        }
        if (swLand) {
          ctx.strokeStyle = 'rgba(240, 249, 255, 0.35)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y + TILE_H * 0.5);
          ctx.lineTo(p.x - TILE_W * 0.5, p.y);
          ctx.stroke();
        }

        // Deeper azure inner channel
        drawDiamond(ctx, p.x, p.y + 1, TILE_W * 0.64, TILE_H * 0.64);
        ctx.fillStyle = 'rgba(12, 74, 110, 0.34)';
        ctx.fill();

        // Animated flowing current ribbons gliding southward + sun glint
        const flow = ((state.time * 18 + (h % 20)) % 18) - 9;
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.52)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(p.x - 8 - flow * 0.35, p.y - 4 + flow * 0.25);
        ctx.lineTo(p.x + 6 - flow * 0.35, p.y + 3 + flow * 0.25);
        ctx.stroke();

        const glint = Math.sin(state.time * 3.8 + h) * 0.5 + 0.5;
        if (glint > 0.72) {
          ctx.fillStyle = `rgba(255, 255, 255, ${(glint - 0.72) * 2.2})`;
          ctx.beginPath();
          ctx.arc(p.x - 4 + (h % 9), p.y - 2 + (h % 5), 1.4, 0, Math.PI * 2);
          ctx.fill();
        }

        // River pebbles near bank or occasional lilypad with lotus
        if ((h & 7) === 2) {
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.ellipse(p.x + 10, p.y + 3, 4.2, 2.4, 0.2, 0.3, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fbcfe8';
          ctx.beginPath();
          ctx.arc(p.x + 10, p.y + 2, 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else if ((h & 7) === 5 && (nwLand || neLand)) {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
          ctx.beginPath();
          ctx.arc(p.x - 10, p.y - 3, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Build placement green highlight overlay! (Smart Road also highlights buildable Bridge water!)
      if (uiState.selectedBuild && uiState.selectedBuild !== '_demolish') {
        const ok = canPlaceBuilding(state, 0, uiState.selectedBuild, x, y).ok
          || (uiState.selectedBuild === 'road' && t === 'water' && canPlaceBuilding(state, 0, 'bridge', x, y).ok);
        if (ok) {
          drawDiamond(ctx, p.x, p.y, TILE_W - 4, TILE_H - 3);
          ctx.fillStyle = t === 'water' ? 'rgba(56, 189, 248, 0.34)' : 'rgba(74, 222, 128, 0.28)';
          ctx.fill();
          ctx.strokeStyle = t === 'water' ? 'rgba(125, 211, 252, 0.9)' : 'rgba(134, 239, 172, 0.85)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
    }
  }

  // 3b. Tower / Mortar / Tesla Firing Range Preview Ring on hover
  if ((uiState.selectedBuild === 'tower' || uiState.selectedBuild === 'mortar' || uiState.selectedBuild === 'tesla') && uiState.hoverCell) {
    const spec = BUILDINGS[uiState.selectedBuild];
    const hp = gridToIso(uiState.hoverCell.x, uiState.hoverCell.y);
    ctx.save();
    ctx.fillStyle = uiState.selectedBuild === 'mortar' ? 'rgba(251, 146, 60, 0.14)' : uiState.selectedBuild === 'tesla' ? 'rgba(34, 211, 238, 0.16)' : 'rgba(56, 189, 248, 0.14)';
    ctx.strokeStyle = uiState.selectedBuild === 'mortar' ? 'rgba(251, 146, 60, 0.72)' : uiState.selectedBuild === 'tesla' ? 'rgba(34, 211, 238, 0.78)' : 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.ellipse(hp.x, hp.y, spec.range * TILE_W * 0.5, spec.range * TILE_H * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 4. Connected Road Network & Glowing Supply Arteries (biome-matched cobbles/pavers)
  const pulseOffset = (state.time * 28) % 16;
  for (const b of state.buildings) {
    if (b.hp <= 0 || b.kind !== 'road') continue;
    const p = gridToIso(b.x, b.y);
    const roadCol = b.age >= 3 ? '#94a3b8' : b.age === 2 ? '#cbd5e1' : palette.roadFill;
    const curbCol = b.age >= 3 ? '#334155' : b.age === 2 ? '#64748b' : palette.roadEdge;
    ctx.lineCap = 'round';

    let anyNeighbor = false;
    for (const [dx, dy] of DIRS4) {
      const nb = getBuildingAt(state, b.x + dx, b.y + dy);
      if (nb && (nb.owner === b.owner || nb.permanent)) {
        anyNeighbor = true;
        const np = gridToIso(b.x + dx, b.y + dy);
        const mx = (p.x + np.x) * 0.5;
        const my = (p.y + np.y) * 0.5;

        // Drop shadow + bevelled stone curb
        ctx.strokeStyle = 'rgba(10, 15, 25, 0.42)';
        ctx.lineWidth = 16;
        ctx.beginPath(); ctx.moveTo(p.x, p.y + 1.5); ctx.lineTo(mx, my + 1.5); ctx.stroke();

        ctx.strokeStyle = curbCol;
        ctx.lineWidth = 13;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mx, my); ctx.stroke();

        // Inner biome roadbed + textured stone pavers
        ctx.strokeStyle = roadCol;
        ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mx, my); ctx.stroke();

        ctx.save();
        ctx.strokeStyle = palette.roadStone;
        ctx.lineWidth = 6.5;
        ctx.setLineDash([3, 5]);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mx, my); ctx.stroke();
        ctx.restore();

        // Living Artery golden pulse when supplied!
        if (b.supplied) {
          ctx.save();
          const skinRoad = uiState?.skin?.road || 'rgba(253, 224, 71, 0.78)';
          ctx.strokeStyle = b.owner === 0 ? skinRoad : 'rgba(252, 165, 165, 0.68)';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([5, 11]);
          ctx.lineDashOffset = -pulseOffset;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mx, my); ctx.stroke();
          ctx.restore();
        }
      }
    }
    // Central stone junction cap on every road tile
    ctx.fillStyle = curbCol;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, anyNeighbor ? 8 : 10, anyNeighbor ? 4.8 : 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = roadCol;
    ctx.beginPath(); ctx.ellipse(p.x, p.y - 0.5, anyNeighbor ? 6 : 7.5, anyNeighbor ? 3.5 : 4.5, 0, 0, Math.PI * 2); ctx.fill();
  }

  // 4b. Contested Bridge Shrines
  if (Array.isArray(state.shrines)) {
    for (const sh of state.shrines) {
      const sp = gridToIso(sh.x, sh.y);
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y + 2, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = sh.owner === 0 ? '#38bdf8' : sh.owner === 1 ? '#f87171' : '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y + 2, 20, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (Math.abs(sh.capture) > 0.02) {
        ctx.strokeStyle = sh.capture > 0 ? '#60a5fa' : '#fb7185';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y + 2, 24, 13, 0, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.abs(sh.capture));
        ctx.stroke();
      }
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sh.owner === 0 ? '👑' : sh.owner === 1 ? '🏴' : '🪙', sp.x, sp.y - 6 + Math.sin(state.time * 3 + sh.id) * 2);
      ctx.restore();
    }
  }

  // 4b-2. Neutral Outposts (Abandoned Goldmines & Watchtowers)
  if (Array.isArray(state.outposts)) {
    for (const op of state.outposts) {
      const sp = gridToIso(op.x, op.y);
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y + 2, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = op.owner === 0 ? '#38bdf8' : op.owner === 1 ? '#f87171' : '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y + 2, 18, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (Math.abs(op.capture) > 0.02) {
        ctx.strokeStyle = op.capture > 0 ? '#60a5fa' : '#fb7185';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y + 2, 22, 11, 0, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.abs(op.capture));
        ctx.stroke();
      }
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(op.kind === 'watchtower' ? '🗼' : '⛏️', sp.x, sp.y - 5 + Math.sin(state.time * 2.5 + op.id) * 1.5);
      ctx.restore();
    }
  }

  // 4c. Shattered Ruins from destroyed buildings
  if (Array.isArray(state.ruins)) {
    for (const r of state.ruins) {
      const rp = gridToIso(r.x, r.y);
      drawSpriteOrFallback(ctx, images, 'ruins', rp.x, rp.y + 6, 56, '#475569');
    }
  }

  // 5. Collect all Y/Depth-sorted 2.5D entities (Forests, Mountains, Buildings, Carts, Units)
  const drawList = [];

  for (let y = 0; y < GH; y++) {
    for (let x = 0; x < GW; x++) {
      const t = state.terrain[y][x];
      if (t === 'forest' || t === 'mountain') {
        drawList.push({ depth: x + y, kind: 'terrain_prop', terrain: t, x, y });
      }
    }
  }

  for (const b of state.buildings) {
    if (b.hp <= 0 || b.kind === 'road') continue;
    drawList.push({ depth: b.x + b.y + (b.kind === 'bridge' ? -0.4 : 0.05), kind: 'building', b });
  }

  for (const c of state.carts) {
    if (c.hp <= 0) continue;
    drawList.push({ depth: c.x + c.y + 0.1, kind: 'cart', c });
  }

  for (const sh of (state.shrines || [])) {
    ctx.fillStyle = sh.owner === 0 ? '#60a5fa' : sh.owner === 1 ? '#fb7185' : '#fde047';
    ctx.fillRect(sh.x * cw - 1.5, sh.y * ch - 1.5, 4, 4);
  }
  for (const op of (state.outposts || [])) {
    ctx.fillStyle = op.owner === 0 ? '#38bdf8' : op.owner === 1 ? '#f87171' : '#e2e8f0';
    ctx.fillRect(op.x * cw - 1, op.y * ch - 1, 3, 3);
  }

  for (const u of state.units) {
    if (u.hp <= 0) continue;
    if (u.owner !== 0 && !isVisible(u.x, u.y)) continue;
    drawList.push({ depth: u.x + u.y + 0.15, kind: 'unit', u });
  }

  drawList.sort((a, b) => a.depth - b.depth);

  // 6. Render Depth-Sorted 2.5D Scene
  for (const item of drawList) {
    if (item.kind === 'terrain_prop') {
      const p = gridToIso(item.x, item.y);
      const spriteKey = item.terrain === 'mountain' ? 'prop_mountain' : palette.forestProp;
      const sz = item.terrain === 'mountain' ? 76 : 70;
      ctx.fillStyle = 'rgba(8, 18, 28, 0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x + 2, p.y + 4, 24, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      drawSpriteOrFallback(ctx, images, spriteKey, p.x, p.y + 8, sz, '#475569');
    } else if (item.kind === 'building') {
      const b = item.b;
      const p = gridToIso(b.x, b.y);
      const col = b.owner >= 0 ? state.players[b.owner].color : '#eab308';

      // Grounded contact shadow & team-colored isometric base aura
      if (b.kind !== 'bridge') {
        ctx.fillStyle = 'rgba(8, 18, 28, 0.30)';
        ctx.beginPath();
        ctx.ellipse(p.x + 2, p.y + 4, b.kind === 'citadel' ? 32 : 23, b.kind === 'citadel' ? 16 : 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.2;
        drawDiamond(ctx, p.x, p.y, TILE_W * 0.78, TILE_H * 0.78);
        ctx.stroke();
      }

      const buildEf = state.effects.find(ef => ef.kind === 'build' && ef.x === b.x && ef.y === b.y && ef.ttl > 0 && ef.maxTtl > 0);
      const popScale = buildEf ? (0.55 + 0.45 * (1 - buildEf.ttl / buildEf.maxTtl)) : 1.0;

      if (b.kind === 'bridge' || b.kind === 'pontoon') {
        // Detailed 2.5D biome-matched isometric Bridge / Pontoon
        ctx.save();
        // Water shadow & pontoon barrel floats
        ctx.fillStyle = 'rgba(6, 16, 30, 0.36)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 28, 14, 0, 0, Math.PI * 2); ctx.fill();
        if (b.kind === 'pontoon') {
          ctx.fillStyle = '#78350f';
          ctx.beginPath(); ctx.ellipse(p.x - 13, p.y + 4, 7, 4, 0.4, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(p.x + 13, p.y + 4, 7, 4, -0.4, 0, Math.PI * 2); ctx.fill();
        }
        // 3D deck side thickness
        ctx.fillStyle = palette.bridgeTrim;
        ctx.beginPath();
        ctx.moveTo(p.x - TILE_W * 0.42, p.y);
        ctx.lineTo(p.x, p.y + TILE_H * 0.42);
        ctx.lineTo(p.x + TILE_W * 0.42, p.y);
        ctx.lineTo(p.x + TILE_W * 0.42, p.y + 6);
        ctx.lineTo(p.x, p.y + TILE_H * 0.42 + 6);
        ctx.lineTo(p.x - TILE_W * 0.42, p.y + 6);
        ctx.closePath();
        ctx.fill();
        // Top biome deck
        drawDiamond(ctx, p.x, p.y - 2, TILE_W * 0.84, TILE_H * 0.84);
        ctx.fillStyle = b.permanent ? '#d4a359' : palette.bridgeDeck;
        ctx.fill();
        ctx.strokeStyle = b.permanent ? '#fde047' : palette.bridgeTrim;
        ctx.lineWidth = b.permanent ? 1.8 : 1.2;
        ctx.stroke();
        // Cross-plank / stone-slab ribs
        ctx.strokeStyle = 'rgba(20, 14, 8, 0.35)';
        ctx.lineWidth = 1.2;
        for (const t of [-0.22, 0, 0.22]) {
          ctx.beginPath();
          ctx.moveTo(p.x + t * TILE_W - 10, p.y - 2 + t * TILE_H - 5);
          ctx.lineTo(p.x + t * TILE_W + 10, p.y - 2 + t * TILE_H + 5);
          ctx.stroke();
        }
        // Corner posts & side railings
        const posts = [
          [p.x - 18, p.y - 2], [p.x + 18, p.y - 2],
          [p.x, p.y - 14], [p.x, p.y + 10],
        ];
        ctx.fillStyle = b.permanent ? '#fef08a' : palette.bridgePost;
        for (const [px, py] of posts) {
          ctx.fillRect(px - 2, py - 8, 4, 8);
        }
        ctx.restore();
      } else {
        const baseSize = b.kind === 'citadel' ? 88 : 68;
        drawSpriteOrFallback(ctx, images, spriteKeyForBuilding(b), p.x, p.y + 8, baseSize * popScale, col);
      }

      if (b.level > 1) {
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde047';
        ctx.fillText(`★${b.level}`, p.x - 16, p.y - 26);
      }
      if (b.kind === 'pontoon' && typeof b.ttl === 'number') {
        drawHpBar(ctx, p.x, p.y - 28, 34, 4, Math.max(0, b.ttl), 25, true, true);
      }

      // Always-visible HP Bar above every building (except roads & permanent bridges)
      if (!b.permanent) {
        const bw = b.kind === 'citadel' ? 58 : 38;
        const bh = b.kind === 'citadel' ? 7 : 5;
        const by = p.y - (b.kind === 'citadel' ? 56 : 40);
        drawHpBar(ctx, p.x, by, bw, bh, b.hp, b.maxHp, b.owner === 0, b.kind === 'citadel' || b.hp < b.maxHp);
      }

      // Age III Citadel rising steam puffs & player Citadel skin aura
      if (b.kind === 'citadel') {
        if (b.owner === 0 && uiState?.skin?.aura) {
          ctx.save();
          ctx.strokeStyle = uiState.skin.aura;
          ctx.globalAlpha = 0.35 + Math.sin(state.time * 3) * 0.14;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 2, 34, 18, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        if (b.age >= 3) {
          const puff = (state.time * 1.4) % 1;
          ctx.fillStyle = `rgba(226, 232, 240, ${(1 - puff) * 0.45})`;
          ctx.beginPath();
          ctx.arc(p.x + 12, p.y - 44 - puff * 18, 4 + puff * 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Unsupplied warning badge!
      if (!b.supplied && b.kind !== 'bridge' && b.kind !== 'citadel') {
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde047';
        ctx.fillText('⚡', p.x + 16, p.y - 26 + Math.sin(state.time * 6) * 2);
      }
    } else if (item.kind === 'cart') {
      const c = item.c;
      const p = gridToIso(c.x, c.y);
      const col = state.players[c.owner].color;
      drawSpriteOrFallback(ctx, images, 'cart', p.x, p.y + 6, 38, col);
      // Floating cargo icon & mini HP bar
      const cargoIcon = c.res === 'gold' ? '🪙' : c.res === 'ore' ? '⛏️' : '🌲';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cargoIcon, p.x, p.y - 21 + Math.sin(state.time * 6 + c.id) * 1.8);
      drawHpBar(ctx, p.x, p.y - 16, 20, 3.2, c.hp, c.maxHp || 80, c.owner === 0, false);
    } else if (item.kind === 'unit') {
      const u = item.u;
      const p = gridToIso(u.x, u.y);
      const col = state.players[u.owner].color;
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 2, 10, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

      const uSize = u.kind === 'golem' ? 54 : 40;
      const bob = Math.abs(Math.sin(state.time * 7 + u.id)) * 2.2;
      const drew = drawSpriteOrFallback(ctx, images, `unit_${u.kind}`, p.x, p.y + 6 - bob, uSize, col);
      if (!drew && u.kind === 'archer') {
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🏹', p.x, p.y - 4 - bob);
      }

      // Always-visible HP Bar above every unit
      const ubw = u.kind === 'golem' ? 34 : 24;
      const uby = p.y - (u.kind === 'golem' ? 36 : 27) - bob;
      drawHpBar(ctx, p.x, uby, ubw, 4.5, u.hp, u.maxHp, u.owner === 0, false);
    }
  }

  // 6b. Selected Building Highlight & Range Ring + Visible Rally Flag
  if (uiState.selectedBuildingId) {
    const sb = state.buildings.find(b => b.hp > 0 && b.id === uiState.selectedBuildingId);
    if (sb) {
      const sp = gridToIso(sb.x, sb.y);
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y + 2, 28 + Math.sin(state.time * 5) * 2, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
      const spec = BUILDINGS[sb.kind];
      if (spec?.range) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, spec.range * TILE_W * 0.5, spec.range * TILE_H * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  const rally = state.players[0]?.rally;
  if (rally) {
    const rp = gridToIso(rally.x, rally.y);
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y + 2, 16, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🚩', rp.x, rp.y - 6 + Math.sin(state.time * 4) * 1.5);
    ctx.restore();
  }

  // 6c. Ghost Building Preview + Supply Artery Connection Line on hover
  if (uiState.selectedBuild && uiState.selectedBuild !== '_demolish' && uiState.hoverCell) {
    const hx = uiState.hoverCell.x, hy = uiState.hoverCell.y;
    const hp = gridToIso(hx, hy);
    const valid = canPlaceBuilding(state, 0, uiState.selectedBuild, hx, hy).ok;

    ctx.save();
    drawDiamond(ctx, hp.x, hp.y, TILE_W - 2, TILE_H - 2);
    ctx.fillStyle = valid ? 'rgba(74, 222, 128, 0.32)' : 'rgba(248, 113, 113, 0.34)';
    ctx.fill();
    ctx.strokeStyle = valid ? '#4ade80' : '#f87171';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (valid) {
      for (const [dx, dy] of DIRS4) {
        const nb = getBuildingAt(state, hx + dx, hy + dy);
        if (nb && nb.owner === 0 && nb.supplied && (nb.kind === 'citadel' || nb.kind === 'road' || nb.kind === 'bridge')) {
          const np = gridToIso(nb.x, nb.y);
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.moveTo(hp.x, hp.y);
          ctx.lineTo(np.x, np.y);
          ctx.stroke();
          break;
        }
      }
    }

    const previewKey = spriteKeyForBuilding({ kind: uiState.selectedBuild, age: state.players[0]?.age || 1 });
    if (previewKey) {
      ctx.globalAlpha = valid ? 0.65 : 0.35;
      drawSpriteOrFallback(ctx, images, previewKey, hp.x, hp.y + 8, 68, '#4ade80');
    }
    ctx.restore();
  }

  // 7. Projectiles (Arrows, Bolts, Parabolic Mortar Shells with ground shadow)
  for (const pr of state.projectiles) {
    const a = gridToIso(pr.x, pr.y);
    const b = gridToIso(pr.tx, pr.ty);
    const t = pr.progress;
    const gx = a.x + (b.x - a.x) * t;
    const gy = a.y + (b.y - a.y) * t;
    const arc = pr.splash > 0 ? Math.sin(t * Math.PI) * 52 : Math.sin(t * Math.PI) * 12;
    if (pr.splash > 0) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(gx, gy, 5, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = pr.splash > 0 ? '#fb923c' : '#fde047';
    ctx.beginPath();
    ctx.arc(gx, gy - 18 - arc, pr.splash > 0 ? 5.2 : 3.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 8. Commander Tactical Effects (Flare, Smoke Screen, Barrage Explosions, Loot Text)
  for (const ef of state.effects) {
    const p = gridToIso(ef.x, ef.y);
    const alpha = Math.max(0, Math.min(1, ef.ttl / ef.maxTtl));
    if (ef.kind === 'smoke') {
      ctx.fillStyle = `rgba(203, 213, 225, ${0.46 * Math.min(1, ef.ttl)})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 6, ef.radius * TILE_W * 0.48, ef.radius * TILE_H * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (ef.kind === 'heal') {
      ctx.fillStyle = `rgba(74, 222, 128, ${0.24 * Math.min(1, ef.ttl)})`;
      ctx.strokeStyle = `rgba(134, 239, 172, ${0.75 * Math.min(1, ef.ttl)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, ef.radius * TILE_W * 0.46, ef.radius * TILE_H * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (ef.kind === 'lightning') {
      const tp = gridToIso(ef.tx, ef.ty);
      ctx.strokeStyle = `rgba(103, 232, 249, ${alpha})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 26);
      ctx.lineTo((p.x + tp.x) * 0.5 + (Math.random() - 0.5) * 14, (p.y + tp.y) * 0.5 - 16);
      ctx.lineTo(tp.x, tp.y - 10);
      ctx.stroke();
    } else if (ef.kind === 'flare') {
      ctx.strokeStyle = ef.color || '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const r = (1 - (state.time * 1.5) % 1) * 26 + 8;
      ctx.ellipse(p.x, p.y, r, r * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🎯', p.x, p.y - 8);
    } else if (ef.kind === 'barrage' || ef.kind === 'boom') {
      const r = (1 - alpha) * (ef.kind === 'barrage' ? 54 : 28) + 8;
      ctx.fillStyle = `rgba(251, 146, 60, ${alpha * 0.7})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 8, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (ef.kind === 'loot' || ef.kind === 'age_up' || ef.kind === 'dmg') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = ef.kind === 'age_up' ? 'bold 14px sans-serif' : ef.kind === 'dmg' ? 'bold 11px sans-serif' : 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = 'rgba(8, 15, 30, 0.88)';
      const dy = p.y - 24 - (1 - alpha) * 22;
      ctx.strokeText(ef.text, p.x, dy);
      ctx.fillStyle = ef.color || '#fde047';
      ctx.fillText(ef.text, p.x, dy);
      ctx.restore();
    }
  }

  // Ambient drifting cloud shadows across the island
  ctx.save();
  ctx.fillStyle = 'rgba(6, 14, 28, 0.11)';
  for (let i = 0; i < 3; i++) {
    const cx = (((state.time * 18 + i * 380) % 1300) - 520);
    const cy = 120 + i * 135;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 115, 42, -0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 8b. Subtle Fog-of-War veil over unrevealed tiles
  if (state.fogOfWar) {
    ctx.fillStyle = 'rgba(8, 15, 28, 0.22)';
    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < GW; x++) {
        if (state.terrain[y][x] === 'void' || isVisible(x, y)) continue;
        const p = gridToIso(x, y);
        drawDiamond(ctx, p.x, p.y, TILE_W + 0.8, TILE_H + 0.8);
        ctx.fill();
      }
    }
  }

  ctx.restore();

  // 9. Time-of-Day Ambient Lighting & Desert Sandstorm Overlay
  if (state.time >= 180) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fillRect(0, 0, cw, ch);
  } else if (state.time >= 90) {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.08)';
    ctx.fillRect(0, 0, cw, ch);
  }
  if (state.weather?.kind === 'sandstorm' && state.weather.active) {
    ctx.fillStyle = 'rgba(217, 119, 6, 0.14)';
    ctx.fillRect(0, 0, cw, ch);
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.26)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 10; i++) {
      const sy = ((i * 53 + state.time * 40) % ch);
      const sx = ((i * 130 + state.time * 280) % (cw + 120)) - 120;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 80, sy + 12);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function renderRtsMinimap(ctx, canvas, state, cam, mainW, mainH) {
  if (!ctx || !canvas || !state) return;
  const GW = state.gridW || GRID_W;
  const GH = state.gridH || GRID_H;
  const w = canvas.width;
  const h = canvas.height;
  const cw = w / GW;
  const ch = h / GH;
  const pal = BIOME_PALETTES[state.biome] || BIOME_PALETTES.valley;

  ctx.clearRect(0, 0, w, h);
  for (let gy = 0; gy < GH; gy++) {
    for (let gx = 0; gx < GW; gx++) {
      const t = state.terrain[gy][gx];
      if (t === 'void') continue;
      ctx.fillStyle = t === 'water' ? pal.water
        : t === 'forest' ? pal.forestBase
        : t === 'mountain' ? pal.mountainBase
        : t === 'sand' ? pal.sandA
        : pal.grassB;
      ctx.fillRect(gx * cw, gy * ch, Math.ceil(cw), Math.ceil(ch));
    }
  }

  for (const b of state.buildings) {
    if (b.hp <= 0) continue;
    if (b.kind === 'road' || b.kind === 'bridge') {
      ctx.fillStyle = b.permanent ? '#fde047' : b.supplied ? '#fbbf24' : '#94a3b8';
      ctx.fillRect(b.x * cw + 1, b.y * ch + 1, Math.max(2, cw - 2), Math.max(2, ch - 2));
    } else {
      ctx.fillStyle = b.owner === 0 ? '#3b82f6' : '#ef4444';
      const pad = b.kind === 'citadel' ? 0 : 0.6;
      ctx.fillRect(b.x * cw + pad, b.y * ch + pad, Math.max(3, cw - pad * 2), Math.max(3, ch - pad * 2));
    }
  }

  for (const sh of (state.shrines || [])) {
    ctx.fillStyle = sh.owner === 0 ? '#60a5fa' : sh.owner === 1 ? '#fb7185' : '#fde047';
    ctx.fillRect(sh.x * cw - 1.5, sh.y * ch - 1.5, 4, 4);
  }
  for (const op of (state.outposts || [])) {
    ctx.fillStyle = op.owner === 0 ? '#38bdf8' : op.owner === 1 ? '#f87171' : '#e2e8f0';
    ctx.fillRect(op.x * cw - 1, op.y * ch - 1, 3, 3);
  }

  for (const u of state.units) {
    if (u.hp <= 0) continue;
    ctx.fillStyle = u.owner === 0 ? '#bae6fd' : '#fecaca';
    ctx.fillRect(u.x * cw - 1, u.y * ch - 1, 2.5, 2.5);
  }

  // Camera viewport indicator
  if (cam && mainW > 0 && mainH > 0) {
    const tl = screenToGrid(0, 0, cam, mainW, mainH);
    const br = screenToGrid(mainW, mainH, cam, mainW, mainH);
    const minX = Math.max(0, Math.min(GW, tl.gx));
    const minY = Math.max(0, Math.min(GH, tl.gy));
    const maxX = Math.max(0, Math.min(GW, br.gx));
    const maxY = Math.max(0, Math.min(GH, br.gy));
    const rx = Math.min(minX, maxX) * cw;
    const ry = Math.min(minY, maxY) * ch;
    const rw = Math.max(6, Math.abs(maxX - minX) * cw);
    const rh = Math.max(4, Math.abs(maxY - minY) * ch);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(rx, ry, rw, rh);
  }
}
