import { DEFAULT_LEG_REACH, solveFootRig, type Platform, type Vec2, type WorldSnapshot } from './api';
import { WORLD_HEIGHT, type SceneDef } from './level';
import type { PlatformerSim } from './sim';

const ANIM_ID = 'animation-principles-anticipation-follow-through-overshoot';
const FOOT_IK_ID = 'inverse-kinematics-ik-foot-planting';

/** Solid hillside polygon + glowing top trim for slope scenes. */
function drawTerrain(ctx: CanvasRenderingContext2D, terrain: Vec2[], camX: number, viewW: number) {
  const x0 = camX - 20;
  const x1 = camX + viewW + 20;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(terrain[0].x, WORLD_HEIGHT + 260);
  for (const pt of terrain) ctx.lineTo(pt.x, pt.y);
  ctx.lineTo(terrain[terrain.length - 1].x, WORLD_HEIGHT + 260);
  ctx.closePath();
  ctx.fillStyle = '#1B1B22';
  ctx.fill();

  // Subtle vertical panel lines, clipped to the hill body
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let tx = Math.floor(x0 / 36) * 36; tx < x1; tx += 36) {
    ctx.beginPath();
    ctx.moveTo(tx, 0);
    ctx.lineTo(tx, WORLD_HEIGHT + 260);
    ctx.stroke();
  }
  ctx.restore();

  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(terrain[0].x, terrain[0].y);
  for (const pt of terrain) ctx.lineTo(pt.x, pt.y);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#A7F3D0';
  ctx.lineWidth = 2.5;
  ctx.translate(0, -2);
  ctx.stroke();
  ctx.restore();
}

/** Counter-wave telegraph + burst (Animation Cancelling scene). */
function drawPulse(ctx: CanvasRenderingContext2D, scene: SceneDef, world: WorldSnapshot) {
  const cp = scene.counterPulse;
  const pulse = world.pulse;
  if (!cp || !pulse) return;
  const x = pulse.x - cp.halfWidth;
  const y = cp.floorY - cp.height;
  const w = cp.halfWidth * 2;
  const burstEnd = cp.delayFrames + cp.activeFrames;
  ctx.save();
  if (pulse.age < cp.delayFrames) {
    const t = pulse.age / cp.delayFrames;
    ctx.fillStyle = `rgba(255, 51, 102, ${0.1 + t * 0.28})`;
    ctx.fillRect(x, cp.floorY - cp.height * t, w, cp.height * t);
    ctx.strokeStyle = `rgba(255, 51, 102, ${0.45 + 0.45 * Math.abs(Math.sin(world.time * 22))})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(x, y, w, cp.height);
    ctx.setLineDash([]);
    ctx.fillStyle = '#FF3366';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillText(`COUNTER-WAVE  T-${cp.delayFrames - pulse.age}f`, pulse.x - 62, y - 8);
  } else if (pulse.age < burstEnd) {
    // Live burst: jagged crest of fire columns across the whole zone
    ctx.fillStyle = 'rgba(255, 51, 102, 0.55)';
    ctx.fillRect(x, y, w, cp.height);
    ctx.fillStyle = '#FF3366';
    const step = 14;
    for (let cx = x; cx < x + w; cx += step) {
      const jag = 10 + ((Math.floor(cx / step) * 37 + Math.floor(world.time * 30) * 11) % 18);
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(cx + step / 2, y - jag);
      ctx.lineTo(cx + step, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#FFD426';
    ctx.fillRect(x, cp.floorY - 8, w, 8);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, cp.height);
  } else {
    const fade = Math.max(0, 1 - (pulse.age - burstEnd) / 10);
    ctx.fillStyle = `rgba(255, 51, 102, ${0.35 * fade})`;
    ctx.fillRect(x, y, w, cp.height);
  }
  ctx.restore();
}

const GREY_FILL = '#34343C';
const GREY_TOP = '#4C4C57';

/** Flat, signifier-free block — what every interactive element looks like with Affordance OFF. */
function drawGreyBlock(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, alpha: number) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = GREY_FILL;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = GREY_TOP;
  ctx.fillRect(x, y, w, Math.min(4, h));
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

/**
 * Affordance scene elements. `clarity` ∈ [0,1] cross-fades from identical grey blocks (0) to unmistakable
 * game-design signifiers (1): coiled amber spring + rising chevrons, glowing fissures, red-striped spike teeth.
 */
function drawAffordanceElements(ctx: CanvasRenderingContext2D, scene: SceneDef, world: WorldSnapshot, clarity: number) {
  const t = world.time;
  const grey = 1 - clarity * 0.96;

  for (const pl of scene.platforms) {
    if (pl.role === 'spring') {
      drawGreyBlock(ctx, pl.x, pl.y, pl.w, pl.h, grey);
      if (clarity > 0.01) drawSpring(ctx, pl, t, clarity);
    } else if (pl.role === 'barrier' && pl.x >= 0) {
      drawGreyBlock(ctx, pl.x, pl.y, pl.w, pl.h, grey);
      if (clarity > 0.01) drawBarrier(ctx, pl, t, clarity);
    } else if (pl.role === 'barrier' && pl.homeX !== undefined) {
      // Broken: faint outline where it will regrow
      ctx.save();
      ctx.strokeStyle = 'rgba(200, 200, 215, 0.22)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(pl.homeX + 2, pl.y + 2, pl.w - 4, pl.h - 4);
      ctx.restore();
    }
  }
  for (const dz of scene.dangerZones ?? []) {
    if (dz.role !== 'spikes') continue;
    drawGreyBlock(ctx, dz.x, dz.y, dz.w, dz.h, grey);
    if (clarity > 0.01) drawSpikes(ctx, dz.x, dz.y, dz.w, dz.h, t, clarity);
  }
}

function drawSpring(ctx: CanvasRenderingContext2D, pl: Platform, t: number, clarity: number) {
  const squash = pl.squash ?? 0;
  const bob = Math.sin(t * 6) * 1.2 * (1 - squash);
  const plateY = pl.y + 2 + squash * 5 + bob;
  const baseY = pl.y + pl.h - 3;
  ctx.save();
  ctx.globalAlpha = clarity;
  // Warm glow pool
  const glow = ctx.createRadialGradient(pl.x + pl.w / 2, pl.y, 2, pl.x + pl.w / 2, pl.y, 56);
  glow.addColorStop(0, 'rgba(245, 158, 11, 0.38)');
  glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(pl.x - 40, pl.y - 56, pl.w + 80, 70);
  // Base plate
  ctx.fillStyle = '#92400E';
  ctx.fillRect(pl.x + 2, baseY, pl.w - 4, 3);
  // Coil
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const coils = 4;
  const cx0 = pl.x + 10;
  const cx1 = pl.x + pl.w - 10;
  ctx.moveTo(cx0, baseY);
  for (let i = 0; i < coils; i++) {
    const a = cx0 + ((cx1 - cx0) * (i + 0.5)) / coils;
    const b = cx0 + ((cx1 - cx0) * (i + 1)) / coils;
    ctx.lineTo(a, i % 2 === 0 ? plateY + 4 : baseY - 1);
    ctx.lineTo(b, i % 2 === 0 ? baseY - 1 : plateY + 4);
  }
  ctx.stroke();
  // Top plate
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(pl.x, plateY, pl.w, 4);
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(pl.x + 2, plateY, pl.w - 4, 1.5);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2;
  ctx.strokeRect(pl.x, plateY, pl.w, 4);
  // Rising upward chevrons
  const cxm = pl.x + pl.w / 2;
  for (let k = 0; k < 3; k++) {
    const phase = (t * 1.4 + k / 3) % 1;
    const cy = pl.y - 8 - phase * 40;
    ctx.globalAlpha = clarity * Math.sin(phase * Math.PI) * 0.95;
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cxm - 11, cy + 6);
    ctx.lineTo(cxm, cy - 4);
    ctx.lineTo(cxm + 11, cy + 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBarrier(ctx: CanvasRenderingContext2D, pl: Platform, t: number, clarity: number) {
  const hp = pl.hp ?? 3;
  const maxHp = pl.maxHp ?? 3;
  const damage = 1 - hp / maxHp; // 0 fresh … ~0.67 nearly broken
  const pulse = 0.6 + 0.4 * Math.sin(t * 3.2);
  ctx.save();
  ctx.globalAlpha = clarity;
  // Cracked masonry body
  ctx.fillStyle = '#6B4A35';
  ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1.5;
  for (let by = pl.y + 20; by < pl.y + pl.h; by += 20) {
    ctx.beginPath();
    ctx.moveTo(pl.x, by);
    ctx.lineTo(pl.x + pl.w, by);
    ctx.stroke();
  }
  // Glowing fissures — more and wider as it takes damage
  const cx = pl.x + pl.w / 2;
  const crack: [number, number][] = [
    [0, 0.05], [-0.18, 0.2], [0.14, 0.34], [-0.1, 0.5], [0.2, 0.66], [-0.14, 0.82], [0.04, 0.97],
  ];
  const drawCrack = (offX: number, width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    crack.forEach(([dx, fy], i) => {
      const px = cx + dx * pl.w + offX;
      const py = pl.y + fy * pl.h;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  };
  drawCrack(0, 5 + damage * 5, `rgba(255, 140, 40, ${0.28 * pulse})`);
  drawCrack(0, 2 + damage * 2.5, `rgba(255, 190, 70, ${0.7 + 0.3 * pulse})`);
  drawCrack(0, 0.9, '#FFF1B8');
  if (damage > 0.3) {
    drawCrack(-7, 1.6, `rgba(255, 190, 70, ${0.55 * pulse})`);
  }
  if (damage > 0.6) {
    drawCrack(7, 1.6, `rgba(255, 190, 70, ${0.55 * pulse})`);
  }
  if ((pl.hitFlash ?? 0) > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, (pl.hitFlash ?? 0) * 6)})`;
    ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);
  ctx.restore();
}

function drawSpikes(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: number, clarity: number) {
  ctx.save();
  ctx.globalAlpha = clarity;
  // Red/black hazard base band
  const bandH = 7;
  ctx.fillStyle = '#FF3366';
  ctx.fillRect(x, y + h - bandH, w, bandH);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y + h - bandH, w, bandH);
  ctx.clip();
  ctx.fillStyle = '#12121A';
  for (let sx = x - 14; sx < x + w + 14; sx += 14) {
    ctx.beginPath();
    ctx.moveTo(sx, y + h);
    ctx.lineTo(sx + 5, y + h);
    ctx.lineTo(sx + 12, y + h - bandH);
    ctx.lineTo(sx + 7, y + h - bandH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Sharp teeth with stripes
  const toothW = 13;
  const n = Math.floor(w / toothW);
  const tw = w / n;
  for (let i = 0; i < n; i++) {
    const tx = x + i * tw;
    const tipPulse = 0.5 + 0.5 * Math.sin(t * 4 + i * 0.9);
    ctx.beginPath();
    ctx.moveTo(tx, y + h - bandH);
    ctx.lineTo(tx + tw / 2, y - 2);
    ctx.lineTo(tx + tw, y + h - bandH);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#E11D48' : '#FF3366';
    ctx.fill();
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Glint on the tip
    ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + tipPulse * 0.55})`;
    ctx.fillRect(tx + tw / 2 - 1, y, 2, 4);
  }
  // Warning glow above the strip
  const glow = ctx.createLinearGradient(0, y - 22, 0, y);
  glow.addColorStop(0, 'rgba(255, 51, 102, 0)');
  glow.addColorStop(1, `rgba(255, 51, 102, ${0.16 + 0.1 * Math.sin(t * 5)})`);
  ctx.fillStyle = glow;
  ctx.fillRect(x, y - 22, w, 22);
  ctx.restore();
}

/** Collectable arcade coins. Sterile (Juice OFF) = dull static boxes; otherwise spinning gold coins with a glow. */
function drawCoins(ctx: CanvasRenderingContext2D, world: WorldSnapshot, sterile: boolean) {
  for (const c of world.coins) {
    if (c.collected) continue;
    if (sterile) {
      ctx.fillStyle = '#8F8460';
      ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      ctx.strokeRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
      continue;
    }
    const bob = Math.sin(c.age * 3 + c.id) * 2;
    const w = Math.max(2.5, c.r * Math.abs(Math.cos(c.age * 5 + c.id)));
    const glow = ctx.createRadialGradient(c.x, c.y + bob, 1, c.x, c.y + bob, c.r * 2.4);
    glow.addColorStop(0, 'rgba(255, 212, 38, 0.35)');
    glow.addColorStop(1, 'rgba(255, 212, 38, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(c.x - c.r * 2.4, c.y + bob - c.r * 2.4, c.r * 4.8, c.r * 4.8);
    ctx.fillStyle = '#FFD426';
    ctx.fillRect(c.x - w, c.y + bob - c.r, w * 2, c.r * 2);
    ctx.fillStyle = '#FFF1B8';
    ctx.fillRect(c.x - w + 1.5, c.y + bob - c.r + 1.5, Math.max(1, w * 0.6), c.r * 2 - 3);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x - w, c.y + bob - c.r, w * 2, c.r * 2);
  }
}

/** Signifiers room, OFF baseline: a grey slab and a grey wall with nothing to connect them. */
function drawSignifiersBase(ctx: CanvasRenderingContext2D, scene: SceneDef) {
  const pz = scene.puzzle;
  if (!pz) return;
  ctx.fillStyle = GREY_FILL;
  ctx.fillRect(pz.plate.x, pz.plate.y, pz.plate.w, pz.plate.h);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2;
  ctx.strokeRect(pz.plate.x, pz.plate.y, pz.plate.w, pz.plate.h);
  for (const pl of scene.platforms) {
    if (pl.role === 'gate' && pl.x >= 0) drawGreyBlock(ctx, pl.x, pl.y, pl.w, pl.h, 1);
  }
}

/** Runway ticks + zone captions for the Animation Principles course. */
function drawAnimCourse(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  for (let x = 120; x <= 700; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 438);
    ctx.lineTo(x, x % 120 === 0 ? 454 : 446);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(218, 228, 255, 0.5)';
  ctx.font = '700 10px "Silkscreen", monospace';
  ctx.fillText('RUNWAY →', 120, 476);
  ctx.fillText('STRIKE PLINTH', 770, 476);
  ctx.fillText('LANDING PAD', 1040, 476);
  ctx.restore();
}

/** Hero with an articulated 2-bone left/right leg rig (hip → knee → ankle) solved by `solveFootRig`. */
function drawLeggedHero(
  ctx: CanvasRenderingContext2D,
  world: WorldSnapshot,
  blend: number,
  reach: number,
  pelvis: number,
  dyL: number,
  dyR: number
) {
  const p = world.player;
  const rig = solveFootRig(p, reach, blend, pelvis, dyL, dyR);
  const cx = p.x + p.w / 2;
  const topY = rig.pelvisY - rig.torsoH;
  const runBob = p.grounded && Math.abs(p.vx) > 25 ? Math.sin(world.time * 22) * 1.2 : 0;

  // Back leg first (darker), then the front leg
  const leg = (l: typeof rig.left, fill: string) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#070914';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(l.hip.x, l.hip.y);
    ctx.lineTo(l.knee.x, l.knee.y);
    ctx.lineTo(l.foot.x, l.foot.y);
    ctx.stroke();
    ctx.strokeStyle = fill;
    ctx.lineWidth = 4;
    ctx.stroke();
    // Boot
    const bx = l.foot.x - 4.5 + (p.facing === 1 ? 1.5 : -1.5);
    ctx.fillStyle = '#FF3366';
    ctx.fillRect(bx, l.foot.y - 3, 9, 4);
    ctx.strokeStyle = '#070914';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, l.foot.y - 3, 9, 4);
  };
  leg(p.facing === 1 ? rig.left : rig.right, '#B8AA96');
  leg(p.facing === 1 ? rig.right : rig.left, '#FAF6E8');

  // Scarf tail
  const tailDir = -p.facing;
  const flutter = Math.sin(world.time * 18) * 3;
  const ext = Math.min(10, Math.abs(p.vx) * 0.03);
  ctx.fillStyle = '#FF3366';
  ctx.strokeStyle = '#070914';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + tailDir * 8, topY + 23 + runBob);
  ctx.lineTo(cx + tailDir * (20 + ext), topY + 21 + flutter);
  ctx.lineTo(cx + tailDir * (18 + ext), topY + 29 + flutter);
  ctx.lineTo(cx + tailDir * 6, topY + 29 + runBob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Torso (rides the pelvis)
  const th = Math.max(8, rig.torsoH + 3);
  ctx.fillStyle = '#FAF6E8';
  ctx.strokeStyle = '#070914';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(cx - p.w / 2, topY + runBob, p.w, th - runBob, 5);
  ctx.fill();
  ctx.stroke();
  const eyeX = p.facing === 1 ? 1 : -13;
  ctx.fillStyle = '#0D1026';
  ctx.fillRect(cx + eyeX, topY + 7 + runBob, 12, 9);
  ctx.fillStyle = '#00E5FF';
  ctx.fillRect(cx + eyeX + (p.facing === 1 ? 6 : 2), topY + 10 + runBob, 4, 4);
  ctx.fillStyle = '#FF3366';
  ctx.fillRect(cx - p.w / 2 + 1, topY + 18 + runBob, p.w - 2, 5);
}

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
  // Juice OFF = sterile (no flash / wobble / squash / particles); Anim Principles OFF = rigid pose snapping
  const sterile = !!scene.sterileUnless && !sim.runtimes.get(scene.sterileUnless)?.enabled;
  const rigid = sterile || (scene.id === ANIM_ID && !sim.runtimes.get(ANIM_ID)?.enabled);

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

  if (scene.terrain) drawTerrain(ctx, scene.terrain, camX, viewWorldW);

  // Danger pit hazard stripes (Coyote Gap)
  if (scene.dangerZones) {
    for (const dz of scene.dangerZones) {
      if (dz.role === 'spikes') continue; // drawn by the Affordance element pass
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
    if (plat.role) continue; // interactive elements are drawn by the Affordance pass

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

  // Affordance scene: spring / barrier / spikes cross-fade from grey blocks to real signifiers
  if (scene.id === 'affordance') {
    const aff = sim.runtimes.get('affordance');
    const clarity = aff && aff.enabled ? Math.max(0, Math.min(1, (aff.params.clarity ?? 100) / 100)) : 0;
    drawAffordanceElements(ctx, scene, world, clarity);
  }

  if (scene.id === 'signifiers') drawSignifiersBase(ctx, scene);
  if (scene.id === ANIM_ID) drawAnimCourse(ctx);

  drawPulse(ctx, scene, world);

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
    ctx.translate(c.x + c.w / 2 + (sterile ? 0 : c.wobble), c.y + c.h / 2);
    // Hard drop shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(-c.w / 2 + 4, -c.h / 2 + 4, c.w, c.h);

    // Crate body
    ctx.fillStyle = (c.hitFlash > 0 && !sterile) ? '#FFFFFF' : c.hp < c.maxHp ? '#D97706' : '#F59E0B';
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);

    // Inner recessed panel
    ctx.fillStyle = (c.hitFlash > 0 && !sterile) ? '#FFFFFF' : c.hp < c.maxHp ? '#B45309' : '#D97706';
    ctx.fillRect(-c.w / 2 + 5, -c.h / 2 + 5, c.w - 10, c.h - 10);

    // Diagonal wood brace
    ctx.strokeStyle = (c.hitFlash > 0 && !sterile) ? '#FFF' : '#FFD426';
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

    ctx.rotate((sterile ? 0 : d.tilt) * 0.24);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-4, -56, 8, 50);
    ctx.strokeRect(-4, -56, 8, 50);

    // Torso
    ctx.fillStyle = (d.hitFlash > 0 && !sterile) ? '#FFFFFF' : '#FAF6E8';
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
    ctx.fillStyle = (d.hitFlash > 0 && !sterile) ? '#FFFFFF' : '#FFD426';
    ctx.beginPath();
    ctx.arc(0, -62, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (world.coins.length > 0) drawCoins(ctx, world, sterile);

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
  const runBob = !rigid && p.grounded && Math.abs(p.vx) > 25 ? Math.sin(world.time * 22) * 2.2 : 0;

  // Concept-owned hero rigs (Anim Principles ON) and the legged Foot IK hero replace the default sprite
  let heroDone = false;
  for (const rt of sim.runtimes.values()) {
    if (!rt.enabled || !rt.module.renderHero) continue;
    if (soloId && rt.module.id !== soloId) continue;
    ctx.save();
    const handled = rt.module.renderHero(ctx, {
      enabled: true,
      params: rt.params,
      state: rt.state,
      world,
      rng: () => 0.5,
    });
    ctx.restore();
    heroDone = heroDone || handled;
  }
  if (!heroDone && scene.id === FOOT_IK_ID) {
    const rt = sim.runtimes.get(FOOT_IK_ID);
    const on = !!rt?.enabled;
    const st = (rt?.state ?? {}) as { pelvis?: number; dyL?: number; dyR?: number };
    ctx.save();
    drawLeggedHero(
      ctx,
      world,
      on ? (rt?.params.blend ?? 100) / 100 : 0,
      on ? (rt?.params.reach ?? DEFAULT_LEG_REACH) : DEFAULT_LEG_REACH,
      on ? (st.pelvis ?? 0) : 0,
      on ? (st.dyL ?? 0) : 0,
      on ? (st.dyR ?? 0) : 0
    );
    ctx.restore();
    heroDone = true;
  }
  if (!heroDone) {

  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h + p.stepVisualY);
  // Slope scenes: lean the hero onto the surface so the feet sit flush on the incline
  if (p.grounded && p.onTerrain && p.slopeAngle !== 0) ctx.rotate(p.slopeAngle);
  ctx.scale(s.x, s.y);

  // Ground shadow
  if (p.grounded && !sterile) {
    ctx.fillStyle = 'rgba(7, 9, 20, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 1, p.w * 0.65, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flowing scarf tail behind the hero
  const tailDir = -p.facing;
  const flutter = rigid ? 0 : Math.sin(world.time * 18) * 3;
  const tailExt = rigid ? 0 : Math.min(10, Math.abs(p.vx) * 0.03);
  ctx.fillStyle = '#FF3366';
  ctx.strokeStyle = '#070914';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tailDir * 8, -p.h + 23 + runBob);
  ctx.lineTo(tailDir * (20 + tailExt), -p.h + 21 + flutter);
  ctx.lineTo(tailDir * (18 + tailExt), -p.h + 29 + flutter);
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
  }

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

  // Always-on world-space concept layers (popups, signifiers, beams) — independent of X-Ray
  for (const rt of sim.runtimes.values()) {
    if (!rt.enabled || !rt.module.renderWorld) continue;
    if (soloId && rt.module.id !== soloId) continue;
    ctx.save();
    rt.module.renderWorld(ctx, { enabled: true, params: rt.params, state: rt.state, world, rng: () => 0.5 });
    ctx.restore();
  }

  // Per-concept X-Ray overlays
  if (xray) {
    for (const rt of sim.runtimes.values()) {
      if (!rt.enabled || !rt.module.renderXray) continue;
      if (soloId && rt.module.id !== soloId) continue;
      ctx.save();
      rt.module.renderXray(ctx, {
        enabled: true,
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
      { enabled: true, params: rt.params, state: rt.state, world, rng: () => 0.5 },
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
