// 2.5D Clash/Boom-Beach style isometric Canvas renderer for "Living Arteries" (Живые Артерии).
// Renders the beveled 3D island diorama, two-tone lawn, animated river, Forma+Blender 3D .webp sprites,
// glowing supply arteries, rolling convoy carts, depth-sorted troops, projectiles, and Commander skills.
import { GRID_W, GRID_H, canPlaceBuilding, getBuildingAt } from './sim.js';

export const TILE_W = 68;
export const TILE_H = 38;

const SPRITE_NAMES = [
  'citadel_1', 'citadel_2', 'citadel_3',
  'lumber', 'mine', 'farm', 'barracks',
  'tower_1', 'tower_2', 'mortar_3', 'bridge',
  'cart',
  'unit_militia', 'unit_saboteur', 'unit_knight', 'unit_golem',
];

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
  if (b.kind === 'lumber' || b.kind === 'mine' || b.kind === 'farm' || b.kind === 'barracks' || b.kind === 'bridge') {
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

  // 1. Deep sunlit ocean / Boom-Beach archipelago backdrop
  const skyGrad = ctx.createLinearGradient(0, 0, 0, ch);
  skyGrad.addColorStop(0, '#0c2d48');
  skyGrad.addColorStop(0.5, '#145374');
  skyGrad.addColorStop(1, '#0b2239');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, cw, ch);

  const cam = uiState.cam;
  ctx.translate(cw * 0.5, ch * 0.5);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(cam.x, cam.y);

  // 2. 3D Island Cliff Rim underneath the 22x14 grid
  const topCorner = gridToIso(-0.5, -0.5);
  const rightCorner = gridToIso(GRID_W - 0.5, -0.5);
  const botCorner = gridToIso(GRID_W - 0.5, GRID_H - 0.5);
  const leftCorner = gridToIso(-0.5, GRID_H - 0.5);

  // Outer shallow turquoise reef halo
  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.beginPath();
  ctx.moveTo(topCorner.x, topCorner.y - 16);
  ctx.lineTo(rightCorner.x + 26, rightCorner.y);
  ctx.lineTo(botCorner.x, botCorner.y + 34);
  ctx.lineTo(leftCorner.x - 26, leftCorner.y);
  ctx.closePath();
  ctx.fill();

  // Left & Right 3D earthen cliff faces
  ctx.fillStyle = '#5c4028';
  ctx.beginPath();
  ctx.moveTo(leftCorner.x, leftCorner.y);
  ctx.lineTo(botCorner.x, botCorner.y);
  ctx.lineTo(botCorner.x, botCorner.y + 18);
  ctx.lineTo(leftCorner.x, leftCorner.y + 18);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#422d1b';
  ctx.beginPath();
  ctx.moveTo(botCorner.x, botCorner.y);
  ctx.lineTo(rightCorner.x, rightCorner.y);
  ctx.lineTo(rightCorner.x, rightCorner.y + 18);
  ctx.lineTo(botCorner.x, botCorner.y + 18);
  ctx.closePath();
  ctx.fill();

  // 3. Isometric Terrain Cells (Clash two-tone lawn, river shimmer, sandy shores)
  const wave = Math.sin(state.time * 2.6) * 2.5;
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const t = state.terrain[y][x];
      const p = gridToIso(x, y);
      const checker = (x + y) % 2 === 0;

      drawDiamond(ctx, p.x, p.y, TILE_W + 0.8, TILE_H + 0.8);
      if (t === 'grass') {
        ctx.fillStyle = checker ? '#6ab04c' : '#60a344';
      } else if (t === 'sand') {
        ctx.fillStyle = checker ? '#e5c67b' : '#dbbd72';
      } else if (t === 'water') {
        ctx.fillStyle = '#1e81b0';
      } else if (t === 'forest') {
        ctx.fillStyle = '#3b7a38';
      } else if (t === 'mountain') {
        ctx.fillStyle = '#57606f';
      }
      ctx.fill();

      // Subtle grid bevel
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      if (t === 'water') {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.38)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(p.x - 10 + wave, p.y - 2);
        ctx.lineTo(p.x + 8 + wave, p.y + 3);
        ctx.stroke();
      }

      // Build placement green highlight overlay!
      if (uiState.selectedBuild) {
        const ok = canPlaceBuilding(state, 0, uiState.selectedBuild, x, y).ok;
        if (ok) {
          drawDiamond(ctx, p.x, p.y, TILE_W - 4, TILE_H - 3);
          ctx.fillStyle = 'rgba(74, 222, 128, 0.28)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(134, 239, 172, 0.85)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
    }
  }

  // 4. Connected Road Network & Glowing Supply Arteries (drawn flat on ground before 3D sprites!)
  const pulseOffset = (state.time * 28) % 16;
  for (const b of state.buildings) {
    if (b.hp <= 0 || b.kind !== 'road') continue;
    const p = gridToIso(b.x, b.y);
    const roadCol = b.age >= 3 ? '#64748b' : b.age === 2 ? '#a8a29e' : '#caa468';
    ctx.strokeStyle = 'rgba(30, 20, 10, 0.42)';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';

    let anyNeighbor = false;
    for (const [dx, dy] of DIRS4) {
      const nb = getBuildingAt(state, b.x + dx, b.y + dy);
      if (nb && nb.owner === b.owner) {
        anyNeighbor = true;
        const np = gridToIso(b.x + dx, b.y + dy);
        const mx = (p.x + np.x) * 0.5;
        const my = (p.y + np.y) * 0.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(mx, my);
        ctx.stroke();

        ctx.strokeStyle = roadCol;
        ctx.lineWidth = 9.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(mx, my);
        ctx.stroke();

        // Living Artery golden pulse when supplied!
        if (b.supplied) {
          ctx.save();
          ctx.strokeStyle = b.owner === 0 ? 'rgba(253, 224, 71, 0.72)' : 'rgba(252, 165, 165, 0.65)';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([5, 11]);
          ctx.lineDashOffset = -pulseOffset;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mx, my);
          ctx.stroke();
          ctx.restore();
        }
        ctx.strokeStyle = 'rgba(30, 20, 10, 0.42)';
        ctx.lineWidth = 13;
      }
    }
    if (!anyNeighbor) {
      ctx.fillStyle = roadCol;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 9, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 5. Collect all Y/Depth-sorted 2.5D entities (Forests, Mountains, Buildings, Carts, Units)
  const drawList = [];

  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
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

  for (const u of state.units) {
    if (u.hp <= 0) continue;
    drawList.push({ depth: u.x + u.y + 0.15, kind: 'unit', u });
  }

  drawList.sort((a, b) => a.depth - b.depth);

  // 6. Render Depth-Sorted 2.5D Scene
  for (const item of drawList) {
    if (item.kind === 'terrain_prop') {
      const p = gridToIso(item.x, item.y);
      if (item.terrain === 'forest') {
        // Lush 2.5D layered pine cluster
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath(); ctx.ellipse(p.x + 2, p.y + 3, 18, 9, 0, 0, Math.PI * 2); ctx.fill();
        for (const [ox, oy, sc] of [[-9, -2, 0.85], [9, 2, 0.92], [0, -6, 1.08]]) {
          ctx.fillStyle = '#1e4d2b';
          ctx.beginPath();
          ctx.moveTo(p.x + ox, p.y + oy - 26 * sc);
          ctx.lineTo(p.x + ox - 13 * sc, p.y + oy);
          ctx.lineTo(p.x + ox + 13 * sc, p.y + oy);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#2ecc71';
          ctx.globalAlpha = 0.35;
          ctx.beginPath();
          ctx.moveTo(p.x + ox, p.y + oy - 26 * sc);
          ctx.lineTo(p.x + ox, p.y + oy);
          ctx.lineTo(p.x + ox + 13 * sc, p.y + oy);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      } else if (item.terrain === 'mountain') {
        // Faceted 2.5D peak + golden ore vein
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 4, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4b5563';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 34);
        ctx.lineTo(p.x - 24, p.y + 6);
        ctx.lineTo(p.x + 2, p.y + 11);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#6b7280';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 34);
        ctx.lineTo(p.x + 2, p.y + 11);
        ctx.lineTo(p.x + 24, p.y + 5);
        ctx.closePath();
        ctx.fill();

        // Snow cap & gleaming ore vein
        ctx.fillStyle = '#f1f5f9';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 34);
        ctx.lineTo(p.x - 8, p.y - 20);
        ctx.lineTo(p.x + 1, p.y - 17);
        ctx.lineTo(p.x + 9, p.y - 20);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.arc(p.x + 8, p.y - 5, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(p.x - 7, p.y - 2, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (item.kind === 'building') {
      const b = item.b;
      const p = gridToIso(b.x, b.y);
      const col = state.players[b.owner].color;

      // Team-colored isometric base aura
      if (b.kind !== 'bridge') {
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.2;
        drawDiamond(ctx, p.x, p.y, TILE_W * 0.78, TILE_H * 0.78);
        ctx.stroke();
      }

      const size = b.kind === 'citadel' ? 88 : b.kind === 'bridge' ? 66 : 68;
      drawSpriteOrFallback(ctx, images, spriteKeyForBuilding(b), p.x, p.y + 8, size, col);

      // HP Bar (always visible on Citadels or damaged structures)
      if (b.kind === 'citadel' || b.hp < b.maxHp) {
        const bw = b.kind === 'citadel' ? 52 : 36;
        const by = p.y - (b.kind === 'citadel' ? 54 : 38);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(p.x - bw * 0.5, by, bw, 5.5);
        ctx.fillStyle = b.owner === 0 ? '#38bdf8' : '#f87171';
        ctx.fillRect(p.x - bw * 0.5 + 1, by + 1, Math.max(0, (bw - 2) * (b.hp / b.maxHp)), 3.5);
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
      // Resource dot badge
      ctx.fillStyle = c.res === 'gold' ? '#fbbf24' : c.res === 'ore' ? '#93c5fd' : '#4ade80';
      ctx.beginPath(); ctx.arc(p.x, p.y - 16, 3.6, 0, Math.PI * 2); ctx.fill();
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
      drawSpriteOrFallback(ctx, images, `unit_${u.kind}`, p.x, p.y + 6 - bob, uSize, col);

      if (u.hp < u.maxHp) {
        const bw = 24;
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(p.x - bw * 0.5, p.y - 26, bw, 3.5);
        ctx.fillStyle = u.owner === 0 ? '#4ade80' : '#fb7185';
        ctx.fillRect(p.x - bw * 0.5, p.y - 26, bw * (u.hp / u.maxHp), 3.5);
      }
    }
  }

  // 7. Projectiles (Arrows, Bolts, Parabolic Mortar Shells)
  for (const pr of state.projectiles) {
    const a = gridToIso(pr.x, pr.y);
    const b = gridToIso(pr.tx, pr.ty);
    const t = pr.progress;
    const arc = pr.splash > 0 ? Math.sin(t * Math.PI) * 38 : Math.sin(t * Math.PI) * 12;
    const px = a.x + (b.x - a.x) * t;
    const py = a.y - 18 + (b.y - a.y) * t - arc;

    ctx.fillStyle = pr.splash > 0 ? '#fb923c' : '#fde047';
    ctx.beginPath();
    ctx.arc(px, py, pr.splash > 0 ? 4.8 : 3.0, 0, Math.PI * 2);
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
    } else if (ef.kind === 'loot' || ef.kind === 'age_up') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = ef.kind === 'age_up' ? 'bold 14px sans-serif' : 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = ef.color || '#fde047';
      ctx.fillText(ef.text, p.x, p.y - 24 - (1 - alpha) * 22);
      ctx.restore();
    }
  }

  ctx.restore();
}
