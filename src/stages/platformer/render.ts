import { WORLD_HEIGHT } from './level';
import type { PlatformerSim } from './sim';

export interface RenderOptions {
  width: number;
  height: number;
  xray: boolean;
  label?: string;
  labelAccent?: string;
  soloId?: string | null;
}

export function renderPlatformer(
  ctx: CanvasRenderingContext2D,
  sim: PlatformerSim,
  opts: RenderOptions
) {
  const { width, height, xray, label, labelAccent, soloId } = opts;
  const { world, scene } = sim;
  const scaleY = height / WORLD_HEIGHT;
  const viewWorldW = width / scaleY;

  ctx.save();

  // Crisp OLED carbon-night sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#09090C');
  sky.addColorStop(0.6, '#121217');
  sky.addColorStop(1, '#1C1A22');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.scale(scaleY, scaleY);

  const camX = world.camera.x;
  const camY = world.camera.y;

  if (Math.abs(world.camera.shakeAngle) > 0.0001) {
    ctx.translate(viewWorldW / 2, WORLD_HEIGHT / 2);
    ctx.rotate(world.camera.shakeAngle);
    ctx.translate(-viewWorldW / 2, -WORLD_HEIGHT / 2);
  }

  // Parallax pixel stars
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  for (let i = 0; i < 36; i++) {
    const sx = ((i * 197 - camX * 0.12) % (viewWorldW + 80) + (viewWorldW + 80)) % (viewWorldW + 80) - 40;
    const sy = 24 + ((i * 73) % 210);
    const sz = i % 3 === 0 ? 3 : 2;
    ctx.fillRect(Math.floor(sx), Math.floor(sy), sz, sz);
  }

  // Distant parallax arcade city skyline silhouettes
  const bldgSpacing = 96;
  const startBldg = Math.floor((camX * 0.22) / bldgSpacing) - 1;
  const endBldg = startBldg + Math.ceil(viewWorldW / bldgSpacing) + 3;
  for (let i = startBldg; i <= endBldg; i++) {
    const bx = i * bldgSpacing - camX * 0.22;
    const bh = 95 + (Math.abs(i * 53 + 17) % 135);
    const bw = 64 + (Math.abs(i * 29) % 28);
    const by = WORLD_HEIGHT - 100 - bh;

    ctx.fillStyle = '#111116';
    ctx.fillRect(bx, by, bw, bh + 120);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, bh + 120);

    // Tiny lit windows
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 107, 74, 0.14)' : 'rgba(245, 184, 46, 0.14)';
    for (let wy = by + 14; wy < WORLD_HEIGHT - 120; wy += 22) {
      for (let wx = bx + 10; wx < bx + bw - 14; wx += 16) {
        if ((Math.abs(i * 11 + wx + wy) % 5) !== 0) {
          ctx.fillRect(wx, wy, 7, 10);
        }
      }
    }
  }

  // Subtle perspective arcade grid on lower sky
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.055)';
  ctx.lineWidth = 1;
  const gridSize = 48;
  const startGridX = -((camX * 0.45) % gridSize);
  for (let x = startGridX; x < viewWorldW + gridSize; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y < WORLD_HEIGHT; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(viewWorldW, y);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(-camX, -camY);

  // In Sandbox mode (multi-zone room), paint each zone's signpost in world space
  if (scene.id === 'sandbox') {
    for (const z of scene.labels) {
      ctx.fillStyle = '#38D9E8';
      ctx.font = '700 10px "Silkscreen", monospace';
      ctx.fillText(z.code, z.x, z.y);

      ctx.font = '700 26px "Chakra Petch", sans-serif';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillText(z.title, z.x + 2, z.y + 30);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(z.title, z.x, z.y + 28);

      ctx.fillStyle = 'rgba(218, 228, 255, 0.72)';
      ctx.font = '500 13px "Space Grotesk", sans-serif';
      ctx.fillText(z.hint, z.x, z.y + 49);
    }
  }

  // Danger pit hazard stripes (Coyote Gap)
  if (scene.dangerZones) {
    for (const dz of scene.dangerZones) {
      ctx.fillStyle = 'rgba(255, 51, 102, 0.14)';
      ctx.fillRect(dz.x, dz.y + 12, dz.w, dz.h - 12);

      // Animated hazard chevrons
      ctx.save();
      ctx.beginPath();
      ctx.rect(dz.x, dz.y, dz.w, 12);
      ctx.clip();
      ctx.fillStyle = '#FF3366';
      ctx.fillRect(dz.x, dz.y, dz.w, 12);
      ctx.fillStyle = '#131629';
      const shift = (world.time * 32) % 24;
      for (let x = dz.x - 24 + shift; x < dz.x + dz.w + 24; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, dz.y + 12);
        ctx.lineTo(x + 10, dz.y + 12);
        ctx.lineTo(x + 18, dz.y);
        ctx.lineTo(x + 8, dz.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Chunky video-game platforms with bold ink outlines & glowing top trim
  for (const plat of scene.platforms) {
    if (plat.x < 0 || plat.x >= scene.worldWidth) continue; // skip invisible boundary walls

    if (plat.kind === 'ledge') {
      // Floating deck
      ctx.fillStyle = '#25252E';
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
      ctx.fillStyle = '#FF6B4A';
      ctx.fillRect(plat.x, plat.y, plat.w, 5);
      ctx.fillStyle = '#FFB3A1';
      ctx.fillRect(plat.x + 2, plat.y + 1, plat.w - 4, 2);
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
    } else {
      // Solid ground / hurdle block
      ctx.fillStyle = '#1B1B22';
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

      // Subtle inner tile panel lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let tx = plat.x + 36; tx < plat.x + plat.w; tx += 36) {
        ctx.beginPath();
        ctx.moveTo(tx, plat.y + 8);
        ctx.lineTo(tx, plat.y + plat.h);
        ctx.stroke();
      }

      // Bright emerald top cap
      ctx.fillStyle = '#34D399';
      ctx.fillRect(plat.x, plat.y, plat.w, 8);
      ctx.fillStyle = '#A7F3D0';
      ctx.fillRect(plat.x, plat.y, plat.w, 3);

      // Crisp black outline
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
    }
  }

  // Crates (juicy stylized arcade crates!)
  for (const c of world.crates) {
    if (c.broken) {
      ctx.strokeStyle = 'rgba(255, 212, 38, 0.28)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
      ctx.setLineDash([]);
      continue;
    }
    ctx.save();
    ctx.translate(c.x + c.w / 2 + c.wobble, c.y + c.h / 2);
    // Hard drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(-c.w / 2 + 4, -c.h / 2 + 4, c.w, c.h);

    // Crate body
    ctx.fillStyle = c.hitFlash > 0 ? '#FFFFFF' : c.hp < c.maxHp ? '#D97706' : '#F59E0B';
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);

    // Inner recessed panel
    ctx.fillStyle = c.hitFlash > 0 ? '#FFFFFF' : c.hp < c.maxHp ? '#B45309' : '#D97706';
    ctx.fillRect(-c.w / 2 + 5, -c.h / 2 + 5, c.w - 10, c.h - 10);

    // Diagonal wood brace
    ctx.strokeStyle = c.hitFlash > 0 ? '#FFF' : '#FFD426';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-c.w / 2 + 6, -c.h / 2 + 6);
    ctx.lineTo(c.w / 2 - 6, c.h / 2 - 6);
    ctx.moveTo(c.w / 2 - 6, -c.h / 2 + 6);
    ctx.lineTo(-c.w / 2 + 6, c.h / 2 - 6);
    ctx.stroke();

    // Bold black ink outline
    ctx.strokeStyle = '#070914';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }

  // Training Dummy (retro arcade target!)
  const d = world.dummy;
  if (d) {
    ctx.save();
    ctx.translate(d.x + d.w / 2, d.y + d.h);
    ctx.fillStyle = '#3B4270';
    ctx.strokeStyle = '#070914';
    ctx.lineWidth = 2.5;
    ctx.fillRect(-20, -8, 40, 8);
    ctx.strokeRect(-20, -8, 40, 8);

    ctx.rotate(d.tilt * 0.24);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-4, -56, 8, 50);
    ctx.strokeRect(-4, -56, 8, 50);

    // Torso
    ctx.fillStyle = d.hitFlash > 0 ? '#FFFFFF' : '#FAF6E8';
    ctx.fillRect(-15, -52, 30, 32);
    ctx.strokeRect(-15, -52, 30, 32);

    // Target bullseye
    ctx.fillStyle = '#FF3366';
    ctx.beginPath();
    ctx.arc(0, -36, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FAF6E8';
    ctx.beginPath();
    ctx.arc(0, -36, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FF3366';
    ctx.beginPath();
    ctx.arc(0, -36, 2, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = d.hitFlash > 0 ? '#FFFFFF' : '#FFD426';
    ctx.beginPath();
    ctx.arc(0, -62, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Crisp square arcade particles
  for (const pt of world.particles) {
    const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  // Expressive Hero Character (Cyber-Runner / Celeste-inspired!)
  const p = world.player;
  const s = sim.getSpriteScale();
  const runBob = p.grounded && Math.abs(p.vx) > 25 ? Math.sin(world.time * 22) * 2.2 : 0;

  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h + p.stepVisualY);
  ctx.scale(s.x, s.y);

  // Ground shadow
  if (p.grounded) {
    ctx.fillStyle = 'rgba(7, 9, 20, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 1, p.w * 0.65, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flowing scarf tail behind the hero
  const tailDir = -p.facing;
  const flutter = Math.sin(world.time * 18) * 3;
  ctx.fillStyle = '#FF3366';
  ctx.strokeStyle = '#070914';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tailDir * 8, -p.h + 23 + runBob);
  ctx.lineTo(tailDir * (20 + Math.min(10, Math.abs(p.vx) * 0.03)), -p.h + 21 + flutter);
  ctx.lineTo(tailDir * (18 + Math.min(10, Math.abs(p.vx) * 0.03)), -p.h + 29 + flutter);
  ctx.lineTo(tailDir * 6, -p.h + 29 + runBob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Body (crisp white-cream suit with bold black outline)
  ctx.fillStyle = world.frozen ? '#FFD426' : '#FAF6E8';
  ctx.strokeStyle = '#070914';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-p.w / 2, -p.h + runBob, p.w, p.h - runBob, 5);
  ctx.fill();
  ctx.stroke();

  // Visor (electric cyan glowing eyes!)
  const eyeX = p.facing === 1 ? 1 : -13;
  ctx.fillStyle = '#0D1026';
  ctx.fillRect(eyeX, -p.h + 8 + runBob, 12, 9);
  ctx.fillStyle = '#00E5FF';
  ctx.fillRect(eyeX + (p.facing === 1 ? 6 : 2), -p.h + 11 + runBob, 4, 4);

  // Scarf collar
  ctx.fillStyle = '#FF3366';
  ctx.fillRect(-p.w / 2 + 1, -p.h + 21 + runBob, p.w - 2, 6);
  ctx.restore();

  // Neon Energy Slash Arc
  if (p.attackTimer > 0) {
    const progress = 1 - p.attackTimer / 0.14;
    ctx.save();
    ctx.translate(p.x + p.w / 2 + p.facing * 20, p.y + p.h / 2);
    ctx.scale(p.facing, 1);

    // Outer cyan glow arc
    ctx.strokeStyle = `rgba(0, 229, 255, ${0.9 - progress * 0.7})`;
    ctx.lineWidth = 10 - progress * 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 28, -1.0, 1.0);
    ctx.stroke();

    // Inner white-hot core arc
    ctx.strokeStyle = `rgba(255, 255, 255, ${1 - progress * 0.6})`;
    ctx.lineWidth = 4 - progress * 2;
    ctx.beginPath();
    ctx.arc(0, 0, 28, -0.85, 0.85);
    ctx.stroke();
    ctx.restore();
  }

  // Per-concept X-Ray overlays
  if (xray) {
    for (const rt of sim.runtimes.values()) {
      if (!rt.enabled || !rt.module.renderXray) continue;
      if (soloId && rt.module.id !== soloId) continue;
      ctx.save();
      rt.module.renderXray(ctx, {
        params: rt.params,
        state: rt.state,
        world,
        rng: () => 0.5,
      });
      ctx.restore();
    }
  }

  ctx.restore();
  ctx.restore();

  // Always-on concept overlays (screen space, independent of X-Ray) — e.g. impact-frame flash
  for (const rt of sim.runtimes.values()) {
    if (!rt.enabled || !rt.module.renderOverlay) continue;
    if (soloId && rt.module.id !== soloId) continue;
    ctx.save();
    rt.module.renderOverlay(
      ctx,
      { params: rt.params, state: rt.state, world, rng: () => 0.5 },
      { width, height, scale: scaleY, camX, camY }
    );
    ctx.restore();
  }

  // Arcade HUD corner label (A/B Twin mode)
  if (label) {
    ctx.save();
    ctx.fillStyle = '#0B0E20';
    ctx.fillRect(14, 14, 152, 28);
    ctx.strokeStyle = labelAccent || '#38D9E8';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, 152, 28);

    ctx.fillStyle = labelAccent || '#38D9E8';
    ctx.font = '700 10px "Silkscreen", monospace';
    ctx.fillText(label, 24, 32);
    ctx.restore();
  }

  // Dedicated study scenes: pin title & hint in screen space so it follows the camera
  if (scene.id !== 'sandbox' && scene.labels.length > 0) {
    const z = scene.labels[0];
    const topY = label ? 64 : 26;
    ctx.save();
    ctx.fillStyle = '#38D9E8';
    ctx.font = '700 10px "Silkscreen", monospace';
    ctx.fillText(z.code, 18, topY);

    ctx.font = '700 24px "Chakra Petch", sans-serif';
    ctx.fillStyle = 'rgba(9, 12, 23, 0.75)';
    ctx.fillText(z.title, 20, topY + 28);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(z.title, 18, topY + 26);

    ctx.fillStyle = 'rgba(218, 228, 255, 0.8)';
    ctx.font = '500 13px "Space Grotesk", sans-serif';
    ctx.fillText(z.hint, 18, topY + 46);
    ctx.restore();
  }

  ctx.restore();
}
