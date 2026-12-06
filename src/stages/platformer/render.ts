import {
  AGENCY_FIT_GAP,
  AGENCY_FLOOR_Y,
  AGENCY_LOW_Y0,
  AGENCY_LOW_Y1,
  AGENCY_DOOR_Y0,
  AGENCY_DOOR_Y1,
  AGENCY_RAFTS,
  AGENCY_SHAFT_X1,
  AGENCY_SPRING,
  AGENCY_TRENCH_X,
  AGENCY_TRENCH_Y,
  AGENCY_VAULT,
  AGENCY_WALL_TOP,
  AGENCY_WALL_W,
  AGENCY_WALL_X,
  COL_COUNT,
  COL_RELICS,
  COL_WORLD_W,
  EXPR_BUFFER,
  EXPR_FLOOR_Y,
  EXPR_MOVE_COLOR,
  EXPR_PADS,
  EXPR_RANKS,
  EXPR_RANK_AT,
  EXPR_RINGS,
  EXPR_TARGETS,
  EXPR_WORLD_W,
  POI_FLOOR_Y,
  POI_GOAL_X,
  POI_KIND_COLOR,
  POI_NAMES,
  POI_WORLD_W,
  RHY_FLOOR_Y,
  IM_FLOOR_Y,
  IM_MARKERS,
  IM_RINGS,
  IM_TASK_JUMPS,
  IM_TASK_MARKERS,
  FT_CRYSTALS,
  FT_FLOOR_Y,
  FT_GOAL_X,
  FT_LEDGE,
  FT_PIT,
  FT_POPUPS,
  SP_CAIRNS,
  SP_WORLD_W,
  PH_FLOOR_Y,
  PH_WORLD_W,
  RP_BASE,
  RP_BTN_NEW,
  RP_FLOOR_Y,
  RP_LEDGE_W,
  RP_MUT_COLOR,
  RP_PORTAL_X,
  RP_SHARD_N,
  photoButtons,
  RHY_BIRDS,
  RHY_HOUSES,
  RHY_LEDGES,
  RHY_ROUTINES,
  RHY_STALLS,
  RHY_WINDOWS,
  CRUMB_G,
  CRUMB_JUMPS,
  CRUMB_PLATS,
  CRUMB_POINTS,
  CRUMB_V0,
  CRUMB_VX,
  CRUMB_WORLD_W,
  DIEG_CORNER,
  DIEG_MAX_PIPS,
  GOLD_ALCOVE_A,
  GOLD_EXIT,
  GOLD_FLOOR_Y,
  GOLD_MAIN_LEDGES,
  GOLD_NOOK,
  GOLD_NOOK_CAP,
  GOLD_PATH,
  GOLD_WORLD_W,
  LM_DOOR_H,
  LM_HORIZON_Y,
  LM_WALLS,
  TEACH_FLOOR_Y,
  TEACH_PIT,
  TEACH_WALL_TEXT,
  TEACH_ZONES,
  crumbArcY,
  lmFloorAt,
  type GoldenState,
  AIM,
  AMB_LANTERN_L,
  AMB_STARTLE_R,
  STORY_BEATS,
  STORY_FLOOR_Y,
  STORY_WORLD_W,
  SYS_COIL,
  SYS_FLOOR_Y,
  SYS_GATE_HOME,
  SYS_GOAL,
  SYS_NODES,
  SYS_PUDDLE,
  SYS_RECEIVER,
  SYS_WORLD_W,
  TOY_BUMPER,
  TOY_CHIME,
  TOY_TRAMP,
  type StoryState,
  type SysNode,
  MM_FLOOR_Y,
  MM_TAUS,
  MM_WORLD_W,
  PACE_FINISH_X,
  PACE_FLOOR_Y,
  PACE_STAGES,
  PACE_START_X,
  TRIG_BREAK,
  TRIG_FINGER_MAX,
  TRIG_FLOOR_Y,
  TRIG_WEAPONS,
  TURN_BOOST_MAX,
  TURN_FLOOR_Y,
  TURN_PIVOT,
  TURN_ZONE,
  paceIntensity,
  trigForce,
  turnRate,
  HAP_DUMMY_X,
  HAP_FLOOR_Y,
  HAP_LEDGE,
  HAP_SPRING,
  HAP_ZONES,
  MC_DECKS,
  MC_FINISH_X,
  MC_FLOOR_Y,
  MC_MUD,
  MC_MUD_MULT,
  MC_PADS,
  MC_START_X,
  META_GATE,
  META_MAGNET_R,
  META_RUN_SECONDS,
  META_THRESHOLDS,
  META_UPGRADES,
  META_VAULT,
  RM_BONE,
  RM_FLOOR_Y,
  RM_REST_HIP,
  RM_WORLD_W,
  mcMedals,
  solveLeg,
  type Rect,
  CHOICE_BUILDS,
  CHOICE_EXIT_X,
  CHOICE_SHRINES,
  CORE_MAX_TIER,
  DOJO_FLOOR_Y,
  DOJO_GONG,
  EMG_BRAZIER,
  EMG_CHEST,
  EMG_FAN,
  EMG_FLOOR_Y,
  EMG_GATE_HOME,
  EMG_PIT,
  EMG_SWITCH,
  MOM_CHASMS,
  MOM_FLOOR_Y,
  MOM_GOAL_X,
  MOM_PAD,
  PLATFORMER_PHYSICS,
  RACE_FINISH_X,
  RACE_FLOOR_Y,
  RACE_HURDLES,
  RACE_PADS,
  RACE_START_X,
  SENT_CX,
  SENT_EYE_Y,
  SENT_FLOOR_Y,
  SENT_WORLD_W,
  sentinelBeam,
  LOOT_COLORS,
  LOOT_TIER_NAMES,
  STICK,
  CORE_SHARDS_PER_TIER,
  DEFAULT_LEG_REACH,
  solveFootRig,
  type Platform,
  type Vec2,
  type WorldSnapshot,
} from './api';
import { WORLD_HEIGHT, procOrbAt, type SceneDef } from './level';
import type { PlatformerSim } from './sim';
import {
  MM_DB,
  TOY_BUMP_VX,
  TOY_BUMP_VY,
  TOY_TRAMP_V,
  ambFarBird,
  rhyClock,
  rhyCrystalPos,
  ftFunSeconds,
  ftStep,
  imRingAlive,
  rpSeedLabel,
  rpShardPos,
  boxGap,
  lanternBob,
  paceDroneY,
  storyAlpha,
  sysBoxes,
  toyMoving,
} from './studies';

const ANIM_ID = 'animation-principles-anticipation-follow-through-overshoot';
const FOOT_IK_ID = 'inverse-kinematics-ik-foot-planting';
const PROC_ID = 'procedural-animation';
const CORE_ID = 'core-loop';
const SECRET_ID = 'discoverability-secrets';

// ───────────────────────── Pointer plumbing (Aim Assist) ─────────────────────────

interface CanvasPointer {
  cx: number;
  cy: number;
  inside: boolean;
  down: boolean;
}
const pointerByCanvas = new WeakMap<HTMLCanvasElement, CanvasPointer>();

/** Lazily tracks the cursor over a stage canvas (CSS px relative to the canvas) — no host wiring needed. */
function trackPointer(canvas: HTMLCanvasElement): CanvasPointer {
  const existing = pointerByCanvas.get(canvas);
  if (existing) return existing;
  const ptr: CanvasPointer = { cx: 0, cy: 0, inside: false, down: false };
  pointerByCanvas.set(canvas, ptr);
  const host: HTMLElement = canvas.parentElement ?? canvas;
  const move = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ptr.cx = e.clientX - r.left;
    ptr.cy = e.clientY - r.top;
    ptr.inside = ptr.cx >= 0 && ptr.cy >= 0 && ptr.cx <= r.width && ptr.cy <= r.height;
  };
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerenter', move);
  host.addEventListener('pointerleave', () => {
    ptr.inside = false;
  });
  host.addEventListener('pointerdown', (e) => {
    move(e);
    ptr.down = true;
  });
  const release = () => {
    ptr.down = false;
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  return ptr;
}

// ───────────────────────── Procedural-animation hero rig ─────────────────────────

export interface RigLimb {
  /** Upper-bone angle from vertical (rad, + = forward in facing direction). */
  a: number;
  /** Knee / elbow bend (rad, ≥ 0 folds the lower bone backward). */
  bend: number;
}

export interface ProcRigPose {
  /** Feet centre in world space. */
  x: number;
  y: number;
  facing: 1 | -1;
  /** Torso lean about the hip (rad, + = leaning forward). */
  lean: number;
  /** Body lift (px, + = up) — stride bob / crouch. */
  lift: number;
  legBack: RigLimb;
  legFront: RigLimb;
  armBack: RigLimb;
  armFront: RigLimb;
  /** Head tilt relative to the torso (rad). */
  headTilt: number;
  /** Pupil offset (−1..1 each axis, in facing-local space). */
  look: Vec2;
  /** World-space spring nodes of the trailing scarf / antenna, or null for the rigid un-animated stubs. */
  scarf: Vec2[] | null;
  antenna: Vec2[] | null;
}

export const RIG_DIM = { thigh: 8.5, shin: 8.5, upperArm: 7, foreArm: 6.5, torso: 13, headR: 6.5 } as const;

/** Pose of a perfectly rigid rig: zero tilt, zero stride, zero head-look, zero secondary motion. */
export function staticRigPose(x: number, y: number, facing: 1 | -1): ProcRigPose {
  const z: RigLimb = { a: 0, bend: 0 };
  return { x, y, facing, lean: 0, lift: 0, legBack: z, legFront: z, armBack: z, armFront: z, headTilt: 0, look: { x: 0, y: 0 }, scarf: null, antenna: null };
}

function twoBone(ox: number, oy: number, l1: number, l2: number, limb: RigLimb) {
  const kx = ox + Math.sin(limb.a) * l1;
  const ky = oy + Math.cos(limb.a) * l1;
  const a2 = limb.a - limb.bend;
  return { kx, ky, fx: kx + Math.sin(a2) * l2, fy: ky + Math.cos(a2) * l2 };
}

function strokeBone(ctx: CanvasRenderingContext2D, pts: number[], fill: string, w: number) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [col, lw] of [['#070914', w + 3], [fill, w]] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.stroke();
  }
}

function strokeRibbon(ctx: CanvasRenderingContext2D, nodes: Vec2[], fill: string, w0: number, w1: number) {
  if (nodes.length < 2) return;
  const L: number[][] = [];
  const R: number[][] = [];
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[Math.max(0, i - 1)];
    const b = nodes[Math.min(nodes.length - 1, i + 1)];
    let tx = b.x - a.x;
    let ty = b.y - a.y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const wd = w0 + (w1 - w0) * (i / (nodes.length - 1));
    L.push([nodes[i].x - ty * wd, nodes[i].y + tx * wd]);
    R.push([nodes[i].x + ty * wd, nodes[i].y - tx * wd]);
  }
  ctx.beginPath();
  ctx.moveTo(L[0][0], L[0][1]);
  for (const [x, y] of L) ctx.lineTo(x, y);
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.strokeStyle = '#070914';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.fill();
  ctx.stroke();
}

/** Multi-part articulated hero: head, torso, two arms, two 2-bone legs, scarf + antenna. Used for both the rigid OFF rig and the procedural ON rig. */
export function drawProcRig(ctx: CanvasRenderingContext2D, rig: ProcRigPose) {
  const { thigh, shin, upperArm, foreArm, torso, headR } = RIG_DIM;
  const f = rig.facing;
  const hipY = rig.y - (thigh + shin) - rig.lift;
  const CREAM = '#FAF6E8';
  const SHADE = '#CFC6B1';

  // Ground shadow
  ctx.fillStyle = 'rgba(7, 9, 20, 0.5)';
  ctx.beginPath();
  ctx.ellipse(rig.x, rig.y + 1, 15 - rig.lift * 0.4, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Scarf behind the body (spring nodes in world space, else a rigid horizontal stub)
  const neck = { x: rig.x, y: hipY - torso + 2 };
  if (rig.scarf) {
    strokeRibbon(ctx, [{ x: neck.x - f * 3, y: neck.y + 1 }, ...rig.scarf], '#FF3366', 3.4, 1.2);
  } else {
    ctx.fillStyle = '#FF3366';
    ctx.strokeStyle = '#070914';
    ctx.lineWidth = 2;
    ctx.fillRect(Math.min(neck.x - f * 3, neck.x - f * 17), neck.y - 2, 14, 6);
    ctx.strokeRect(Math.min(neck.x - f * 3, neck.x - f * 17), neck.y - 2, 14, 6);
  }

  ctx.save();
  ctx.translate(rig.x, hipY);
  ctx.scale(f, 1);

  // Back limbs
  const lb = twoBone(0, 0, thigh, shin, rig.legBack);
  strokeBone(ctx, [0, 0, lb.kx, lb.ky, lb.fx, lb.fy], SHADE, 4.4);
  ctx.fillStyle = '#2A2A33';
  ctx.fillRect(lb.fx - 3, lb.fy - 2, 8, 4);

  // Torso + head, rotated about the hip by the lean
  ctx.save();
  ctx.rotate(rig.lean);
  const sx = 0;
  const sy = -torso + 3;
  const ab = twoBone(sx, sy, upperArm, foreArm, rig.armBack);
  strokeBone(ctx, [sx, sy, ab.kx, ab.ky, ab.fx, ab.fy], SHADE, 3.6);

  ctx.fillStyle = CREAM;
  ctx.strokeStyle = '#070914';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-6.5, -torso, 13, torso + 1, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#E85D3F';
  ctx.fillRect(-6.5, -3, 13, 3);

  // Head
  ctx.save();
  ctx.translate(0, -torso - headR + 2);
  ctx.rotate(rig.headTilt);
  const ant = rig.antenna;
  if (!ant) {
    ctx.strokeStyle = '#070914';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -headR + 1);
    ctx.lineTo(0, -headR - 6);
    ctx.stroke();
    ctx.fillStyle = '#FF3366';
    ctx.fillRect(-2, -headR - 9, 4, 4);
  }
  ctx.fillStyle = CREAM;
  ctx.strokeStyle = '#070914';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Visor
  ctx.fillStyle = '#0D1026';
  ctx.fillRect(-1, -3.2, 8.5, 6);
  ctx.fillStyle = '#00E5FF';
  ctx.fillRect(2.6 + rig.look.x * 2.1, -1.6 + rig.look.y * 1.6, 3, 3);
  ctx.restore();

  const af = twoBone(sx, sy, upperArm, foreArm, rig.armFront);
  strokeBone(ctx, [sx, sy, af.kx, af.ky, af.fx, af.fy], CREAM, 3.6);
  ctx.restore();

  // Front leg
  const lf = twoBone(0, 0, thigh, shin, rig.legFront);
  strokeBone(ctx, [0, 0, lf.kx, lf.ky, lf.fx, lf.fy], CREAM, 4.6);
  ctx.fillStyle = '#E85D3F';
  ctx.strokeStyle = '#070914';
  ctx.lineWidth = 1.5;
  ctx.fillRect(lf.fx - 3, lf.fy - 2, 8, 4);
  ctx.strokeRect(lf.fx - 3, lf.fy - 2, 8, 4);
  ctx.restore();

  // Antenna spring chain (world space, drawn after the head so it springs over it)
  if (ant && ant.length > 1) {
    ctx.strokeStyle = '#070914';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ant[0].x, ant[0].y);
    for (let i = 1; i < ant.length; i++) ctx.lineTo(ant[i].x, ant[i].y);
    ctx.stroke();
    ctx.strokeStyle = '#FFB3A1';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    const tip = ant[ant.length - 1];
    ctx.fillStyle = '#FF3366';
    ctx.strokeStyle = '#070914';
    ctx.lineWidth = 1.5;
    ctx.fillRect(tip.x - 2.5, tip.y - 2.5, 5, 5);
    ctx.strokeRect(tip.x - 2.5, tip.y - 2.5, 5, 5);
  }
}

/** Sprint pads + bobbing orbs on the procedural-animation showcase track. */
function drawProcTrack(ctx: CanvasRenderingContext2D, scene: SceneDef, world: WorldSnapshot) {
  const t = world.time;
  for (const pad of scene.speedPads ?? []) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.x, pad.y - 2, pad.w, pad.h + 2);
    ctx.clip();
    ctx.fillStyle = '#E85D3F';
    ctx.fillRect(pad.x, pad.y - 2, pad.w, pad.h + 2);
    ctx.fillStyle = '#070914';
    const shift = (t * 70) % 22;
    for (let x = pad.x - 22 + shift; x < pad.x + pad.w; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, pad.y + pad.h);
      ctx.lineTo(x + 7, pad.y + pad.h);
      ctx.lineTo(x + 13, pad.y - 2);
      ctx.lineTo(x + 6, pad.y - 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(232, 93, 63, 0.7)';
    ctx.font = '700 10px "Silkscreen", monospace';
    ctx.fillText('SPRINT PAD', pad.x + pad.w / 2 - 34, pad.y + 30);
  }
  for (let i = 0; i < (scene.orbs?.length ?? 0); i++) {
    const o = procOrbAt(i, t);
    const pulse = 0.5 + 0.5 * Math.sin(t * 3 + i);
    const glow = ctx.createRadialGradient(o.x, o.y, 2, o.x, o.y, 30);
    glow.addColorStop(0, 'rgba(0, 229, 255, 0.55)');
    glow.addColorStop(1, 'rgba(0, 229, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(o.x - 32, o.y - 32, 64, 64);
    ctx.strokeStyle = `rgba(0, 229, 255, ${0.35 + pulse * 0.3})`;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(o.x - 12 - pulse * 2, o.y - 12 - pulse * 2, 24 + pulse * 4, 24 + pulse * 4);
    ctx.fillStyle = '#050507';
    ctx.fillRect(o.x - 7, o.y - 7, 14, 14);
    ctx.fillStyle = '#00E5FF';
    ctx.fillRect(o.x - 5, o.y - 5, 10, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(o.x - 3, o.y - 3, 3, 3);
  }
}

// ───────────────────────── Aim Assist range ─────────────────────────

function drawAimRange(ctx: CanvasRenderingContext2D, scene: SceneDef, world: WorldSnapshot) {
  const a = world.aim;
  if (!a) return;
  // Floor distance ticks
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.font = '700 9px "Silkscreen", monospace';
  for (let x = 200; x < scene.worldWidth; x += 200) {
    ctx.fillRect(x, 420, 2, 8);
    ctx.fillText(`${x - 110}`, x - 8, 444);
  }
  const t = world.time;
  // Drones
  for (let i = 0; i < a.drones.length; i++) {
    const d = a.drones[i];
    const flash = d.hitFlash > 0;
    ctx.save();
    ctx.translate(d.x, d.y);
    // Hover glow
    const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 30);
    glow.addColorStop(0, flash ? 'rgba(255,255,255,0.65)' : 'rgba(232, 93, 63, 0.4)');
    glow.addColorStop(1, 'rgba(232, 93, 63, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-32, -32, 64, 64);
    // Rotor bars
    const spin = Math.sin(t * 40 + i) * 6;
    ctx.fillStyle = '#9A8F82';
    ctx.fillRect(-20 - spin * 0.2, -13, 14 + spin * 0.4, 3);
    ctx.fillRect(6 - spin * 0.2, -13, 14 + spin * 0.4, 3);
    // Body
    ctx.fillStyle = flash ? '#FFFFFF' : '#2A2A33';
    ctx.fillRect(-13, -9, 26, 18);
    ctx.fillStyle = flash ? '#FFE3A1' : '#E85D3F';
    ctx.fillRect(-13, -9, 26, 4);
    ctx.fillStyle = '#050507';
    ctx.fillRect(-7, -2, 14, 8);
    ctx.fillStyle = flash ? '#FF3366' : '#FFD426';
    ctx.fillRect(-3 + Math.sin(t * 3 + i) * 3, 0, 5, 4);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-13, -9, 26, 18);
    ctx.restore();
  }
  // Bolts
  for (const b of a.bolts) {
    const locked = b.lock >= 0;
    const col = locked ? '#FDE68A' : '#38D9E8';
    for (let k = 0; k < b.trail.length; k++) {
      const q = b.trail[k];
      const f = (k + 1) / (b.trail.length + 1);
      ctx.globalAlpha = f * 0.55;
      ctx.fillStyle = col;
      ctx.fillRect(q.x - 2.5 * f, q.y - 2.5 * f, 5 * f, 5 * f);
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.heading);
    ctx.fillStyle = locked ? 'rgba(253, 230, 138, 0.35)' : 'rgba(56, 217, 232, 0.35)';
    ctx.fillRect(-14, -5, 26, 10);
    ctx.fillStyle = col;
    ctx.fillRect(-10, -2.5, 18, 5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-2, -1.5, 8, 3);
    ctx.restore();
  }
  // Barrel + muzzle flash
  const p = world.player;
  const mx = p.x + p.w / 2;
  const my = p.y + p.h / 2 + AIM.muzzleDy;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(a.aimAngle);
  ctx.fillStyle = '#050507';
  ctx.fillRect(2, -4.5, 22, 9);
  ctx.fillStyle = '#E85D3F';
  ctx.fillRect(4, -3, 18, 6);
  ctx.fillStyle = '#FFB3A1';
  ctx.fillRect(4, -3, 18, 2);
  if (a.muzzleFlash > 0) {
    ctx.fillStyle = `rgba(255, 245, 200, ${a.muzzleFlash})`;
    ctx.fillRect(22, -7 * a.muzzleFlash, 14 * a.muzzleFlash + 4, 14 * a.muzzleFlash);
  }
  ctx.restore();
  // Cursor reticle
  if (world.pointer.active) {
    const { x, y } = world.pointer;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 11, y);
    ctx.lineTo(x - 4, y);
    ctx.moveTo(x + 4, y);
    ctx.lineTo(x + 11, y);
    ctx.moveTo(x, y - 11);
    ctx.lineTo(x, y - 4);
    ctx.moveTo(x, y + 4);
    ctx.lineTo(x, y + 11);
    ctx.stroke();
    ctx.fillStyle = '#E85D3F';
    ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
}

// ───────────────────────── Core Loop arena ─────────────────────────

function drawCoreLoopArena(ctx: CanvasRenderingContext2D, scene: SceneDef, world: WorldSnapshot, on: boolean) {
  const c = world.core;
  const def = scene.coreLoop;
  if (!c || !def) return;
  const t = world.time;
  const al = def.altar;
  const ax = al.x + al.w / 2;
  const live = on && c.upgradeFlash > 0;
  const accent = on ? '#F59E0B' : '#6B7280';

  // Altar beam + pedestal
  const beam = ctx.createLinearGradient(0, al.y - 140, 0, al.y);
  beam.addColorStop(0, 'rgba(245, 158, 11, 0)');
  beam.addColorStop(1, on ? `rgba(245, 158, 11, ${0.2 + (live ? 0.35 : 0)})` : 'rgba(107, 114, 128, 0.1)');
  ctx.fillStyle = beam;
  ctx.fillRect(ax - 26, al.y - 140, 52, 140);
  ctx.fillStyle = '#050507';
  ctx.fillRect(al.x - 3, al.y - 3, al.w + 6, al.h + 3);
  ctx.fillStyle = '#25252E';
  ctx.fillRect(al.x, al.y, al.w, al.h);
  ctx.fillStyle = live ? '#FFFFFF' : accent;
  ctx.fillRect(al.x, al.y, al.w, 5);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(al.x + 8, al.y + 10, al.w - 16, 3);
  // Slots for the 3 shards of the next tier
  for (let k = 0; k < CORE_SHARDS_PER_TIER; k++) {
    const filled = k < Math.min(c.carried, CORE_SHARDS_PER_TIER);
    ctx.fillStyle = '#050507';
    ctx.fillRect(al.x + 18 + k * 26 - 1, al.y + 14, 14, 10);
    ctx.fillStyle = filled ? '#FDE68A' : '#3A3A44';
    ctx.fillRect(al.x + 18 + k * 26, al.y + 15, 12, 8);
  }
  ctx.font = '700 10px "Silkscreen", monospace';
  ctx.fillStyle = accent;
  ctx.fillText(on ? 'UPGRADE ALTAR' : 'ALTAR (NO LINK)', ax - (on ? 44 : 52), al.y - 10);
  if (!on && c.deadEndFlash > 0) {
    ctx.globalAlpha = Math.min(1, c.deadEndFlash);
    ctx.fillStyle = '#FF3366';
    ctx.fillText('NOTHING HAPPENS — DEAD END', ax - 78, al.y - 28 - (1.2 - c.deadEndFlash) * 14);
    ctx.globalAlpha = 1;
  }
  if (on && c.atAltar && c.tier < CORE_MAX_TIER && c.carried > 0 && c.carried < CORE_SHARDS_PER_TIER) {
    ctx.fillStyle = '#FDE68A';
    ctx.fillText(`NEED ${CORE_SHARDS_PER_TIER - c.carried} MORE`, ax - 36, al.y - 28);
  }

  // Shards / crystals
  for (const sh of c.shards) {
    if (sh.collected) {
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.2)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 4]);
      const r = sh.high ? 13 : 9;
      ctx.strokeRect(sh.x - r, sh.y - r, r * 2, r * 2);
      ctx.setLineDash([]);
      continue;
    }
    const bob = Math.sin(sh.age * 2.4) * 3;
    const r = sh.high ? 15 : 10;
    const w = Math.max(2, Math.abs(Math.cos(sh.age * 2.2)) * r);
    const glow = ctx.createRadialGradient(sh.x, sh.y + bob, 2, sh.x, sh.y + bob, r * 2.6);
    glow.addColorStop(0, sh.high ? 'rgba(255, 51, 102, 0.5)' : 'rgba(253, 230, 138, 0.5)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sh.x - r * 2.6, sh.y + bob - r * 2.6, r * 5.2, r * 5.2);
    ctx.beginPath();
    ctx.moveTo(sh.x, sh.y + bob - r * 1.25);
    ctx.lineTo(sh.x + w, sh.y + bob);
    ctx.lineTo(sh.x, sh.y + bob + r * 1.25);
    ctx.lineTo(sh.x - w, sh.y + bob);
    ctx.closePath();
    ctx.fillStyle = sh.high ? '#FF3366' : '#FDE68A';
    ctx.fill();
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(sh.x - 1.5, sh.y + bob - r * 0.8, 3, r * 0.7);
    if (sh.high) {
      const open = on && c.tier >= sh.tierReq;
      ctx.font = '700 9px "Silkscreen", monospace';
      ctx.fillStyle = open ? '#34D399' : '#FF3366';
      ctx.fillText(open ? `T${sh.tierReq} · OPEN` : `T${sh.tierReq} JUMP`, sh.x - 22, sh.y + bob - r * 1.25 - 8);
    }
  }
  // Shards the hero carries orbit it (real state in both ON and OFF)
  const p = world.player;
  const n = Math.min(c.carried, 9);
  for (let k = 0; k < n; k++) {
    const ang = t * 3 + (k / Math.max(1, n)) * Math.PI * 2;
    const ox = p.x + p.w / 2 + Math.cos(ang) * 26;
    const oy = p.y + p.h / 2 + Math.sin(ang) * 10 - 4;
    ctx.fillStyle = '#FDE68A';
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ox, oy - 5);
    ctx.lineTo(ox + 3.5, oy);
    ctx.lineTo(ox, oy + 5);
    ctx.lineTo(ox - 3.5, oy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

// ───────────────────────── Discoverability: false wall + alcove ─────────────────────────

function drawStone(ctx: CanvasRenderingContext2D, r: { x: number; y: number; w: number; h: number }) {
  ctx.fillStyle = '#1B1B22';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  // Masonry courses: horizontal joints every 30px, vertical joints staggered per course
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
  ctx.lineWidth = 1;
  let course = 0;
  for (let y = r.y + 30; y < r.y + r.h; y += 30, course++) {
    ctx.beginPath();
    ctx.moveTo(r.x, y);
    ctx.lineTo(r.x + r.w, y);
    ctx.stroke();
    for (let x = r.x + 36 + (course % 2) * 18; x < r.x + r.w; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, y - 30);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
}

function drawSecretRock(
  ctx: CanvasRenderingContext2D,
  scene: SceneDef,
  world: WorldSnapshot,
  xrayOn: boolean
) {
  const def = scene.secret;
  const st = world.secret;
  if (!def || !st) return;
  const { mass, wall, chest } = def;

  // Hidden alcove interior (always drawn, then covered by stone)
  ctx.fillStyle = '#08080B';
  ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
  const warm = ctx.createRadialGradient(chest.x + chest.w / 2, chest.y, 4, chest.x + chest.w / 2, chest.y, 110);
  warm.addColorStop(0, `rgba(253, 230, 138, ${0.28 + st.chestFlash * 0.4})`);
  warm.addColorStop(1, 'rgba(253, 230, 138, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
  // Chest
  const cx = chest.x;
  const cy = chest.y;
  ctx.fillStyle = '#050507';
  ctx.fillRect(cx - 2, cy - 2, chest.w + 4, chest.h + 2);
  ctx.fillStyle = '#92400E';
  ctx.fillRect(cx, cy + 8, chest.w, chest.h - 8);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(cx, cy + 8, chest.w, 4);
  if (st.chestOpen) {
    ctx.fillStyle = '#B45309';
    ctx.fillRect(cx, cy - 8, chest.w, 6);
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(cx + 4, cy + 4, chest.w - 8, 5);
    ctx.fillStyle = `rgba(253, 230, 138, ${0.3 + st.chestFlash * 0.5})`;
    ctx.fillRect(cx + chest.w / 2 - 3, cy - 60, 6, 56);
  } else {
    ctx.fillStyle = '#B45309';
    ctx.fillRect(cx, cy, chest.w, 10);
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(cx + chest.w / 2 - 3, cy + 7, 6, 6);
  }
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx, cy + (st.chestOpen ? -8 : 0), chest.w, chest.h + (st.chestOpen ? 8 : 0));

  // Stone mass minus the false-wall region (always fully opaque)
  ctx.save();
  ctx.beginPath();
  ctx.rect(mass.x, mass.y, mass.w, mass.h);
  ctx.rect(wall.x, wall.y, wall.w, wall.h);
  ctx.clip('evenodd');
  drawStone(ctx, mass);
  ctx.restore();
  // False wall: pixel-identical stone, fading out as you walk into it (or under X-Ray)
  let stoneA = 1 - st.reveal * 0.9;
  if (xrayOn) stoneA = Math.min(stoneA, 0.3);
  ctx.save();
  ctx.globalAlpha = stoneA;
  ctx.beginPath();
  ctx.rect(wall.x, wall.y, wall.w, wall.h);
  ctx.clip();
  drawStone(ctx, mass);
  ctx.restore();
  // Top cap + outline: identical to the other solid blocks
  ctx.fillStyle = '#34D399';
  ctx.fillRect(mass.x, mass.y, mass.w, 8);
  ctx.fillStyle = '#A7F3D0';
  ctx.fillRect(mass.x, mass.y, mass.w, 3);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(mass.x, mass.y, mass.w, mass.h);
}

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


// ───────────────────────── Wave 7 study scenes: base (ON + OFF) drawing ─────────────────────────

const INK = '#070914';
const CREAM = '#FAF6E8';

/** The Verlet test dummy: articulated limbs when the skeleton is live, one rigid slab otherwise. */
function drawRagdoll(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const rd = world.ragdoll;
  if (!rd) return;
  const P = rd.pts;
  const flash = rd.hitFlash > 0;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Ground contact shadow under the lowest point
  let low = P[0];
  for (const pt of P) if (pt.y > low.y) low = pt;

  if (!rd.articulated) {
    // OFF: a single rigid body — orientation from pelvis → head, drawn in the standing frame
    const pel = P[2];
    const head = P[0];
    const ang = Math.atan2(head.x - pel.x, -(head.y - pel.y));
    ctx.translate(pel.x, pel.y);
    ctx.rotate(ang);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.fillStyle = flash ? '#FFFFFF' : CREAM;
    ctx.fillRect(-13, -26, 26, 52);
    ctx.strokeRect(-13, -26, 26, 52);
    ctx.fillStyle = '#E85D3F';
    ctx.fillRect(-13, 12, 26, 6);
    ctx.fillStyle = '#FF3366';
    ctx.beginPath();
    ctx.arc(0, -8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(0, -8, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#FFD426';
    ctx.beginPath();
    ctx.arc(0, -36, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  const seg = (idx: number[], fill: string, w: number) => {
    ctx.beginPath();
    ctx.moveTo(P[idx[0]].x, P[idx[0]].y);
    for (let k = 1; k < idx.length; k++) ctx.lineTo(P[idx[k]].x, P[idx[k]].y);
    ctx.strokeStyle = INK;
    ctx.lineWidth = w + 3;
    ctx.stroke();
    ctx.strokeStyle = flash ? '#FFFFFF' : fill;
    ctx.lineWidth = w;
    ctx.stroke();
  };
  seg([2, 7, 8], '#B8AA96', 5.5);
  seg([1, 3, 4], '#B8AA96', 4.6);
  seg([1, 2], CREAM, 13);
  seg([2, 9, 10], CREAM, 5.5);
  seg([1, 5, 6], CREAM, 4.6);
  // Boots + target bullseye on the chest + head
  for (const i of [8, 10]) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#E85D3F';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(P[i].x, P[i].y, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  const mx = (P[1].x + P[2].x) / 2;
  const my = (P[1].y + P[2].y) / 2;
  ctx.fillStyle = '#FF3366';
  ctx.beginPath();
  ctx.arc(mx, my, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.arc(mx, my, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#FFFFFF' : '#FFD426';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(P[0].x, P[0].y, P[0].r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Flat OLED panel in world space pinned to the camera (HUD chips, graphs). */
function hudPanel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, border = 'rgba(255,255,255,0.22)') {
  ctx.fillStyle = 'rgba(5, 5, 8, 0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
}

/** Virtual analog stick (always visible): ring, crosshair and the dot the "hardware" is reporting — drift included. */
function drawStickBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot, on: boolean) {
  const st = world.stick;
  if (!st) return;
  const cx = world.camera.x + STICK.cx;
  const cy = world.camera.y + STICK.cy;
  const R = STICK.r;
  hudPanel(ctx, cx - R - 14, cy - R - 22, R * 2 + 28, R * 2 + 36, st.dragging ? '#E85D3F' : 'rgba(255,255,255,0.22)');
  ctx.font = '700 9px "Silkscreen", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText(on ? 'STICK · FILTERED' : 'STICK · RAW', cx - R - 8, cy - R - 9);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - R, cy);
  ctx.lineTo(cx + R, cy);
  ctx.moveTo(cx, cy - R);
  ctx.lineTo(cx, cy + R);
  ctx.stroke();
  // The dot the game would read when OFF (hardware position = intent + drift)
  const dx = cx + st.rawX * R;
  const dy = cy + st.rawY * R;
  ctx.fillStyle = '#050507';
  ctx.fillRect(dx - 8, dy - 8, 16, 16);
  ctx.fillStyle = st.dragging ? '#FFB3A1' : '#E85D3F';
  ctx.fillRect(dx - 6, dy - 6, 12, 12);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(dx - 6, dy - 6, 12, 12);
}

/** Loot reward popups + shard HUD. OFF = muted grey "+10"; ON = tiered colour, size and label. */
function drawLootBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const L = world.loot;
  if (!L) return;
  ctx.textAlign = 'left';
  for (const r of L.reveals) {
    if (!r.revealed) continue;
    const u = Math.min(1, r.shown / 2.4);
    const alpha = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
    const rise = Math.min(1, r.shown / 0.35);
    const y = r.y - 14 - rise * 26 - r.shown * 10;
    ctx.globalAlpha = Math.max(0, alpha);
    if (!r.fancy) {
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillStyle = '#6B7280';
      ctx.fillText('+10', r.x - 11, y);
      // flat grey shard
      ctx.fillStyle = '#4B5563';
      ctx.fillRect(r.x - 4, y + 5, 8, 8);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(r.x - 4, y + 5, 8, 8);
    } else {
      const size = 13 + r.tier * 4 + (r.shown < 0.25 ? (0.25 - r.shown) * 30 : 0);
      ctx.font = `700 ${size}px "JetBrains Mono", monospace`;
      const label = `+${r.value}`;
      const w = ctx.measureText(label).width;
      ctx.fillStyle = INK;
      ctx.fillText(label, r.x - w / 2 + 1.5, y + 1.5);
      ctx.fillStyle = LOOT_COLORS[r.tier];
      ctx.fillText(label, r.x - w / 2, y);
      if (r.tier >= 1) {
        ctx.font = '700 10px "Silkscreen", monospace';
        const name = LOOT_TIER_NAMES[r.tier] + (r.tier === 3 ? '!!' : r.tier === 2 ? '!' : '');
        const nw = ctx.measureText(name).width;
        ctx.fillText(name, r.x - nw / 2, y - size - 2);
      }
    }
  }
  ctx.globalAlpha = 1;
  // Shard counter chip
  const w = 128;
  const x = world.camera.x + world.viewW - w - 14;
  const y = world.camera.y + 14;
  hudPanel(ctx, x, y, w, 26);
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('SHARDS', x + 10, y + 17);
  ctx.fillStyle = L.last >= 0 && world.loot ? '#FDE68A' : 'rgba(255,255,255,0.8)';
  ctx.fillText(String(L.shards), x + 70, y + 17);
}

/** Flow gauntlet: glowing energy orbs (low = ground lane, high = head-height lane) + streak chip. */
function drawFlowBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const f = world.flow;
  if (!f) return;
  const t = world.time;
  for (const o of f.orbs) {
    const col = o.high ? '255, 51, 102' : '255, 140, 40';
    const pulse = 0.5 + 0.5 * Math.sin(t * 9 + o.x * 0.05);
    const glow = ctx.createRadialGradient(o.x, o.y, 2, o.x, o.y, o.r * 3);
    glow.addColorStop(0, `rgba(${col}, ${0.55 + pulse * 0.2})`);
    glow.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(o.x - o.r * 3, o.y - o.r * 3, o.r * 6, o.r * 6);
    // Motion streak behind the orb
    ctx.fillStyle = `rgba(${col}, 0.28)`;
    ctx.fillRect(o.x, o.y - 3, Math.min(70, Math.abs(o.vx) * 0.22), 6);
    ctx.fillStyle = INK;
    ctx.fillRect(o.x - o.r - 2, o.y - o.r - 2, o.r * 2 + 4, o.r * 2 + 4);
    ctx.fillStyle = o.high ? '#FF3366' : '#FF8C28';
    ctx.fillRect(o.x - o.r, o.y - o.r, o.r * 2, o.r * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(o.x - o.r * 0.45, o.y - o.r * 0.45, o.r * 0.9, o.r * 0.9);
  }
  // Lane tick marks on the right edge
  ctx.font = '700 9px "Silkscreen", monospace';
  ctx.fillStyle = 'rgba(255, 140, 40, 0.5)';
  ctx.fillText('LOW ORB · JUMP', world.camera.x + world.viewW - 112, 396);
  ctx.fillStyle = 'rgba(255, 51, 102, 0.5)';
  ctx.fillText('HIGH ORB · DON\'T JUMP', world.camera.x + world.viewW - 140, 330);

  // Hit flash vignette + streak chip
  if (f.hitFlash > 0) {
    ctx.fillStyle = `rgba(255, 51, 102, ${Math.min(0.28, f.hitFlash * 0.7)})`;
    ctx.fillRect(world.camera.x, world.camera.y, world.viewW, WORLD_HEIGHT);
  }
  const w = 132;
  const x = world.camera.x + world.viewW - w - 14;
  const y = world.camera.y + 14;
  hudPanel(ctx, x, y, w, 26);
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('STREAK', x + 10, y + 17);
  ctx.fillStyle = f.streak >= 5 ? '#FDE68A' : 'rgba(255,255,255,0.85)';
  ctx.fillText(String(f.streak), x + 74, y + 17);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillText(`✕${f.hits}`, x + 100, y + 17);
}

// ───────────────────────── Wave 8 study scenes: base (ON + OFF) drawing ─────────────────────────

/** Sentinel boss: gantry turret, beam emitter ports, and the attacks themselves (telegraph visuals belong to the concept). */
function drawSentinelBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const s = world.sentinel;
  if (!s) return;
  const t = world.time;
  const cx = SENT_CX;
  // Gantry rail + cable
  ctx.fillStyle = '#16161D';
  ctx.fillRect(0, 36, SENT_WORLD_W, 10);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 36, SENT_WORLD_W, 10);
  ctx.fillStyle = '#2A2A33';
  ctx.fillRect(cx - 4, 46, 8, 24);
  // Body
  const bx = cx - 46;
  const by = 68;
  ctx.fillStyle = '#12121A';
  ctx.fillRect(bx, by, 92, 70);
  ctx.fillStyle = '#E85D3F';
  ctx.fillRect(bx, by, 92, 7);
  ctx.fillStyle = '#25252E';
  ctx.fillRect(bx + 8, by + 52, 76, 10);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 3;
  ctx.strokeRect(bx, by, 92, 70);
  // Eye
  const charging = s.phase === 'TELEGRAPH';
  const active = s.phase === 'ACTIVE';
  const pulse = 0.5 + 0.5 * Math.sin(t * (charging ? 10 + s.tele * 30 : 3));
  const eye = active ? '#FFFFFF' : charging ? (pulse > 0.5 ? '#FF3366' : '#FF8FA8') : s.phase === 'RECOVERY' ? '#4B1D2A' : '#7F1D1D';
  if (charging || active) {
    const g = ctx.createRadialGradient(cx, SENT_EYE_Y, 4, cx, SENT_EYE_Y, 54 + s.tele * 24);
    g.addColorStop(0, active ? 'rgba(255, 255, 255, 0.6)' : 'rgba(255, 51, 102, 0.55)');
    g.addColorStop(1, 'rgba(255, 51, 102, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 90, SENT_EYE_Y - 90, 180, 180);
  }
  ctx.fillStyle = '#050507';
  ctx.fillRect(cx - 17, SENT_EYE_Y - 17, 34, 34);
  ctx.fillStyle = eye;
  ctx.fillRect(cx - 13, SENT_EYE_Y - 13, 26, 26);
  // Slam piston
  ctx.fillStyle = '#2A2A33';
  ctx.fillRect(cx - 9, by + 70, 18, 14 + (s.kind === 'SLAM' && active ? 10 : 0));
  ctx.strokeRect(cx - 9, by + 70, 18, 14 + (s.kind === 'SLAM' && active ? 10 : 0));
  // Emitter ports (both walls, one pair per beam lane)
  for (const lane of [SENT_FLOOR_Y - 23, SENT_FLOOR_Y - 79]) {
    for (const px of [0, SENT_WORLD_W - 14]) {
      ctx.fillStyle = '#1B1B22';
      ctx.fillRect(px, lane - 17, 14, 34);
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, lane - 17, 14, 34);
      ctx.fillStyle = active && sentinelBeam(s.kind) && Math.abs(lane - ((sentinelBeam(s.kind)?.y ?? 0) + (sentinelBeam(s.kind)?.h ?? 0) / 2)) < 4 ? '#FFFFFF' : '#5B1A2A';
      ctx.fillRect(px + (px === 0 ? 7 : 1), lane - 5, 6, 10);
    }
  }
  // The attacks
  const beam = sentinelBeam(s.kind);
  if (active && beam) {
    const flick = 0.82 + 0.18 * Math.sin(t * 90);
    const glow = ctx.createLinearGradient(0, beam.y - 20, 0, beam.y + beam.h + 20);
    glow.addColorStop(0, 'rgba(255, 51, 102, 0)');
    glow.addColorStop(0.5, `rgba(255, 51, 102, ${0.55 * flick})`);
    glow.addColorStop(1, 'rgba(255, 51, 102, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(beam.x, beam.y - 20, beam.w, beam.h + 40);
    ctx.fillStyle = '#FF3366';
    ctx.fillRect(beam.x, beam.y, beam.w, beam.h);
    ctx.fillStyle = `rgba(255, 255, 255, ${flick})`;
    ctx.fillRect(beam.x, beam.y + beam.h * 0.28, beam.w, beam.h * 0.44);
  }
  for (const w of s.waves) {
    const g = ctx.createLinearGradient(w.x - w.dir * 70, 0, w.x, 0);
    g.addColorStop(0, 'rgba(255, 51, 102, 0)');
    g.addColorStop(1, 'rgba(255, 51, 102, 0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(Math.min(w.x, w.x - w.dir * 70), SENT_FLOOR_Y - 24, 70, 24);
    ctx.fillStyle = '#FF3366';
    ctx.beginPath();
    ctx.moveTo(w.x - 15, SENT_FLOOR_Y);
    ctx.lineTo(w.x - 15 + (w.dir > 0 ? 0 : 6), SENT_FLOOR_Y - 20);
    ctx.lineTo(w.x + (w.dir > 0 ? 6 : 0), SENT_FLOOR_Y - 36);
    ctx.lineTo(w.x + 15, SENT_FLOOR_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(w.x - 5, SENT_FLOOR_Y - 20, 10, 20);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2;
    ctx.strokeRect(w.x - 15, SENT_FLOOR_Y - 36, 30, 36);
  }
  if (s.hitFlash > 0) {
    ctx.fillStyle = `rgba(255, 51, 102, ${Math.min(0.3, s.hitFlash * 0.7)})`;
    ctx.fillRect(world.camera.x, world.camera.y, world.viewW, WORLD_HEIGHT);
  }
}

/** Armoured anvil target; OFF = tapped in place, ON = blasted across the arena. */
function drawHeftBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const h = world.heft;
  if (!h) return;
  const a = h.anvil;
  const flash = a.hitFlash > 0;
  // Contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(a.x - 8, a.homeY + a.h - 3, a.w + 16, 5);
  ctx.save();
  ctx.translate(a.x + a.w / 2, a.y + a.h / 2);
  ctx.rotate(a.rot + a.wobble * 0.02);
  const hw = a.w / 2;
  const hh = a.h / 2;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  const body = flash ? '#FFFFFF' : '#4B5563';
  // Base
  ctx.fillStyle = flash ? '#FFFFFF' : '#374151';
  ctx.fillRect(-hw, hh - 11, a.w, 11);
  ctx.strokeRect(-hw, hh - 11, a.w, 11);
  // Waist
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.5, -hh + 15);
  ctx.lineTo(hw * 0.5, -hh + 15);
  ctx.lineTo(hw * 0.74, hh - 11);
  ctx.lineTo(-hw * 0.74, hh - 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Face + horn
  ctx.fillStyle = flash ? '#FFFFFF' : '#6B7280';
  ctx.beginPath();
  ctx.moveTo(-hw - 8, -hh);
  ctx.lineTo(hw + 6, -hh);
  ctx.lineTo(hw + 26, -hh + 8);
  ctx.lineTo(hw + 6, -hh + 17);
  ctx.lineTo(-hw - 8, -hh + 17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = flash ? '#FFFFFF' : '#D1D5DB';
  ctx.fillRect(-hw - 6, -hh + 2, a.w + 10, 3);
  // Target roundel + rivets
  ctx.fillStyle = '#E85D3F';
  ctx.beginPath();
  ctx.arc(0, 2, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.arc(0, 2, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9CA3AF';
  for (const rx of [-hw * 0.62, hw * 0.62]) ctx.fillRect(rx - 1.5, hh - 8, 3, 3);
  ctx.restore();
}

/** Spikes under the high wire + score chip and pickup popups. */
function drawVaultBase(ctx: CanvasRenderingContext2D, scene: SceneDef, world: WorldSnapshot) {
  const v = world.vault;
  if (!v) return;
  for (const dz of scene.dangerZones ?? []) {
    if (dz.role === 'spikes') drawSpikes(ctx, dz.x, dz.y, dz.w, dz.h, world.time, 1);
  }
  ctx.textAlign = 'left';
  for (const pop of v.popups) {
    const u = Math.min(1, pop.age / 1.6);
    ctx.globalAlpha = u < 0.65 ? 1 : 1 - (u - 0.65) / 0.35;
    const y = pop.y - 16 - Math.min(1, pop.age / 0.3) * 24 - pop.age * 14;
    const size = pop.risky && pop.value > 10 ? Math.min(30, 15 + pop.value * 0.28) : 12;
    ctx.font = `700 ${size}px "JetBrains Mono", monospace`;
    const label = `+${pop.value}`;
    const w = ctx.measureText(label).width;
    ctx.fillStyle = INK;
    ctx.fillText(label, pop.x - w / 2 + 1.5, y + 1.5);
    ctx.fillStyle = pop.risky && pop.value > 10 ? '#FDE68A' : '#9CA3AF';
    ctx.fillText(label, pop.x - w / 2, y);
  }
  ctx.globalAlpha = 1;
  if (v.flash > 0) {
    ctx.fillStyle = `rgba(253, 230, 138, ${v.flash * 0.14})`;
    ctx.fillRect(world.camera.x, world.camera.y, world.viewW, WORLD_HEIGHT);
  }
}

/** Race track furniture (start/finish lines, hurdles, boost pads, distance ticks) and the AI rival runner. */
function drawRaceTrack(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const r = world.race;
  if (!r) return;
  const t = world.time;
  // Distance ticks
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  for (let x = RACE_START_X; x <= RACE_FINISH_X; x += 100) ctx.fillRect(x - 1, RACE_FLOOR_Y + 14, 2, x % 500 === RACE_START_X % 500 ? 14 : 7);
  // Boost pads
  for (const pad of RACE_PADS) {
    ctx.fillStyle = '#0E3B44';
    ctx.fillRect(pad.x, pad.y, pad.w, pad.h);
    ctx.fillStyle = '#38D9E8';
    const shift = (t * 60) % 22;
    for (let x = pad.x - 22 + shift; x < pad.x + pad.w; x += 22) {
      if (x < pad.x) continue;
      ctx.beginPath();
      ctx.moveTo(x, pad.y + pad.h);
      ctx.lineTo(x + 8, pad.y + pad.h);
      ctx.lineTo(x + 14, pad.y + pad.h / 2);
      ctx.lineTo(x + 8, pad.y);
      ctx.lineTo(x, pad.y);
      ctx.lineTo(x + 6, pad.y + pad.h / 2);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Start line
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fillRect(RACE_START_X - 1.5, RACE_FLOOR_Y - 90, 3, 90);
  ctx.font = '700 9px "Silkscreen", monospace';
  ctx.fillText('START', RACE_START_X - 16, RACE_FLOOR_Y - 96);
  // Finish line (checker strip + banner)
  for (let i = 0; i < 10; i++) {
    for (let k = 0; k < 2; k++) {
      ctx.fillStyle = (i + k) % 2 === 0 ? '#FAF6E8' : '#050507';
      ctx.fillRect(RACE_FINISH_X - 8 + k * 8, RACE_FLOOR_Y - 120 + i * 12, 8, 12);
    }
  }
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(RACE_FINISH_X - 40, RACE_FLOOR_Y - 150, 80, 20);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(RACE_FINISH_X - 40, RACE_FLOOR_Y - 150, 80, 20);
  ctx.fillStyle = INK;
  ctx.font = '700 11px "Silkscreen", monospace';
  ctx.fillText('FINISH', RACE_FINISH_X - 25, RACE_FLOOR_Y - 136);
  // Hurdles
  for (const hd of RACE_HURDLES) {
    ctx.fillStyle = '#FAF6E8';
    ctx.fillRect(hd.x, hd.y, hd.w, hd.h);
    ctx.fillStyle = '#E85D3F';
    for (let y = hd.y + 4; y < hd.y + hd.h - 4; y += 12) ctx.fillRect(hd.x, y, hd.w, 6);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(hd.x, hd.y, hd.w, hd.h);
  }
  // Rival runner
  const rv = r.rival;
  const fy = RACE_FLOOR_Y - rv.hop;
  const stride = Math.sin(rv.stride * 0.085) * (rv.hop > 4 ? 0.3 : 1);
  ctx.fillStyle = 'rgba(7, 9, 20, 0.5)';
  ctx.beginPath();
  ctx.ellipse(rv.x, RACE_FLOOR_Y + 1, 17 - rv.hop * 0.12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(rv.x, fy);
  ctx.lineCap = 'round';
  // Legs
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-4, -12);
  ctx.lineTo(-4 + stride * 9, -1);
  ctx.moveTo(4, -12);
  ctx.lineTo(4 - stride * 9, -1);
  ctx.stroke();
  ctx.strokeStyle = '#A78BFA';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-4, -12);
  ctx.lineTo(-4 + stride * 9, -1);
  ctx.moveTo(4, -12);
  ctx.lineTo(4 - stride * 9, -1);
  ctx.stroke();
  // Scarf
  ctx.fillStyle = '#7C3AED';
  ctx.fillRect(-26 - Math.abs(stride) * 4, -34, 14, 5);
  // Body + visor
  ctx.fillStyle = '#C084FC';
  ctx.fillRect(-12, -40, 24, 30);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-12, -40, 24, 30);
  ctx.fillStyle = CREAM;
  ctx.fillRect(2, -35, 10, 8);
  ctx.fillStyle = '#7C3AED';
  ctx.fillRect(-12, -16, 24, 6);
  ctx.restore();
  ctx.font = '700 9px "Silkscreen", monospace';
  ctx.fillStyle = '#C084FC';
  ctx.fillText('RIVAL', rv.x - 14, fy - 48);
}

/** Screen-pinned HUD chips for the Wave 8 scenes (always on, ON + OFF). */
function drawWave8Hud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const w = 150;
  const x = world.camera.x + world.viewW - w - 14;
  const y = world.camera.y + 14;
  ctx.textAlign = 'left';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  const s = world.sentinel;
  if (s) {
    hudPanel(ctx, x, y, w, 26, s.hitFlash > 0 ? '#FF3366' : 'rgba(255,255,255,0.22)');
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('DODGED', x + 10, y + 17);
    ctx.fillStyle = '#34D399';
    ctx.fillText(String(s.dodged), x + 66, y + 17);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('HIT', x + 92, y + 17);
    ctx.fillStyle = s.hits > 0 ? '#FF3366' : 'rgba(255,255,255,0.8)';
    ctx.fillText(String(s.hits), x + 120, y + 17);
  }
  const hf = world.heft;
  if (hf) {
    hudPanel(ctx, x, y, w, 26);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('STRIKES', x + 10, y + 17);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(String(hf.strikes), x + 76, y + 17);
  }
  const v = world.vault;
  if (v) {
    hudPanel(ctx, x, y, w, 26, v.flash > 0 ? '#FDE68A' : 'rgba(255,255,255,0.22)');
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('SCORE', x + 10, y + 17);
    ctx.fillStyle = v.flash > 0 ? '#FDE68A' : 'rgba(255,255,255,0.88)';
    ctx.fillText(String(v.score), x + 66, y + 17);
  }
  const r = world.race;
  if (r) {
    const mw = 270;
    const mx = world.camera.x + world.viewW - mw - 14;
    hudPanel(ctx, mx, y, mw, 44);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '700 9px "Silkscreen", monospace';
    ctx.fillText(`LAP ${r.laps + 1}`, mx + 10, y + 14);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillText(`W ${r.wins} · L ${r.losses}`, mx + mw - 60, y + 14);
    const tx0 = mx + 14;
    const tx1 = mx + mw - 14;
    const ty = y + 31;
    const at = (px: number) => tx0 + ((px - RACE_START_X) / (RACE_FINISH_X - RACE_START_X)) * (tx1 - tx0);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(tx0, ty - 1, tx1 - tx0, 2);
    ctx.fillStyle = '#FAF6E8';
    ctx.fillRect(tx1 - 2, ty - 7, 3, 14);
    const pcx = world.player.x + world.player.w / 2;
    const rx = Math.max(tx0, Math.min(tx1, at(r.rival.x)));
    const px = Math.max(tx0, Math.min(tx1, at(pcx)));
    ctx.fillStyle = INK;
    ctx.fillRect(rx - 6, ty - 6, 12, 12);
    ctx.fillStyle = '#C084FC';
    ctx.fillRect(rx - 4, ty - 4, 8, 8);
    ctx.fillStyle = INK;
    ctx.fillRect(px - 6, ty - 6, 12, 12);
    ctx.fillStyle = '#FF6B4A';
    ctx.fillRect(px - 4, ty - 4, 8, 8);
    if (r.resultTimer > 0 && r.lastResult) {
      const win = r.lastResult === 'WIN';
      hudPanel(ctx, mx, y + 50, mw, 24, win ? '#34D399' : '#FF3366');
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillStyle = win ? '#34D399' : '#FF3366';
      ctx.fillText(win ? `LAP ${r.laps} · WIN BY ${Math.round(r.lastMargin)} px` : `LAP ${r.laps} · RIVAL FIRST BY ${Math.round(r.lastMargin)} px`, mx + 10, y + 66);
    }
    if (r.fade > 0.01) {
      ctx.fillStyle = `rgba(5, 5, 7, ${Math.min(0.92, r.fade * 0.92)})`;
      ctx.fillRect(world.camera.x - 40, world.camera.y - 40, world.viewW + 80, WORLD_HEIGHT + 80);
    }
  }
}


// ───────────────────────── Wave 9 scene furniture ─────────────────────────

function wave9Text(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, font = '700 10px "Silkscreen", monospace', align: CanvasTextAlign = 'left') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.fillStyle = INK;
  ctx.fillText(text, x + 1, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

/** Momentum Preservation: chasm voids, the animated turbo pad, the take-off marker and the finish flag. */
function drawMomentumBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot, boost: number) {
  const m = world.momentum;
  if (!m) return;
  const t = world.time;
  for (const c of MOM_CHASMS) {
    const w = c.x1 - c.x0;
    const grad = ctx.createLinearGradient(0, MOM_FLOOR_Y, 0, 540);
    grad.addColorStop(0, 'rgba(255, 51, 102, 0.20)');
    grad.addColorStop(1, 'rgba(5, 5, 7, 0.96)');
    ctx.fillStyle = grad;
    ctx.fillRect(c.x0, MOM_FLOOR_Y + 12, w, 120);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = c.x0 + 40; x < c.x1; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, MOM_FLOOR_Y + 14);
      ctx.lineTo(x, 540);
      ctx.stroke();
    }
    wave9Text(ctx, `${Math.round(w)} px GAP`, c.x0 + w / 2, MOM_FLOOR_Y + 52, 'rgba(255,107,74,0.85)', '700 11px "JetBrains Mono", monospace', 'center');
  }
  // Turbo pad
  ctx.fillStyle = '#2A1410';
  ctx.fillRect(MOM_PAD.x, MOM_PAD.y, MOM_PAD.w, MOM_PAD.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(MOM_PAD.x, MOM_PAD.y - 2, MOM_PAD.w, MOM_PAD.h + 2);
  ctx.clip();
  ctx.fillStyle = '#E85D3F';
  const shift = (t * 90) % 26;
  for (let x = MOM_PAD.x - 26 + shift; x < MOM_PAD.x + MOM_PAD.w; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, MOM_PAD.y + MOM_PAD.h);
    ctx.lineTo(x + 8, MOM_PAD.y + MOM_PAD.h);
    ctx.lineTo(x + 16, MOM_PAD.y + MOM_PAD.h / 2);
    ctx.lineTo(x + 8, MOM_PAD.y);
    ctx.lineTo(x, MOM_PAD.y);
    ctx.lineTo(x + 8, MOM_PAD.y + MOM_PAD.h / 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const glow = ctx.createLinearGradient(0, MOM_PAD.y - 40, 0, MOM_PAD.y);
  glow.addColorStop(0, 'rgba(232, 93, 63, 0)');
  glow.addColorStop(1, `rgba(232, 93, 63, ${0.22 + 0.1 * Math.sin(t * 6)})`);
  ctx.fillStyle = glow;
  ctx.fillRect(MOM_PAD.x, MOM_PAD.y - 40, MOM_PAD.w, 40);
  wave9Text(ctx, `TURBO PAD ${boost.toFixed(2)}×`, MOM_PAD.x + MOM_PAD.w / 2, MOM_PAD.y - 48, '#FF8A6B', '700 10px "Silkscreen", monospace', 'center');
  // Take-off marker at the chasm lip
  const lip = MOM_CHASMS[0].x0;
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(lip, MOM_FLOOR_Y - 90);
  ctx.lineTo(lip, MOM_FLOOR_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  wave9Text(ctx, 'JUMP ▸', lip - 8, MOM_FLOOR_Y - 96, '#FDE68A', '700 10px "Silkscreen", monospace', 'right');
  // Finish flag
  const fx = MOM_GOAL_X;
  ctx.fillStyle = '#E5E7EB';
  ctx.fillRect(fx, MOM_FLOOR_Y - 96, 3, 96);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#FAF6E8' : '#070914';
      ctx.fillRect(fx + 3 + c * 9, MOM_FLOOR_Y - 96 + r * 9, 9, 9);
    }
  }
  wave9Text(ctx, 'FINISH', fx + 20, MOM_FLOOR_Y - 106, '#FAF6E8', '700 10px "Silkscreen", monospace', 'center');
  // OFF baseline: red clamp callout the moment speed is thrown away
  if (m.clampFlash > 0.02 && m.clampLost > 4) {
    const p = world.player;
    ctx.globalAlpha = Math.min(1, m.clampFlash * 1.6);
    wave9Text(ctx, `CLAMPED −${Math.round(m.clampLost)} px/s`, p.x + p.w / 2, p.y - 18 - (1 - m.clampFlash) * 18, '#FF3366', '700 12px "JetBrains Mono", monospace', 'center');
    ctx.globalAlpha = 1;
  }
}

/** Feedback Layering: dojo mats, the hanging armoured gong, and the little controller pad that buzzes on rumble. */
function drawDojoBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const d = world.dojo;
  if (!d) return;
  // Tatami mats
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let x = 120; x < 900; x += 120) ctx.fillRect(x, DOJO_FLOOR_Y + 10, 118, 6);
  const gx = DOJO_GONG.x;
  const cy = DOJO_GONG.cy;
  const r = DOJO_GONG.r;
  const pivotY = 296;
  // Frame
  ctx.fillStyle = '#2B2530';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.fillRect(gx - 74, pivotY - 8, 148, 10);
  ctx.strokeRect(gx - 74, pivotY - 8, 148, 10);
  for (const px of [gx - 72, gx + 62]) {
    ctx.fillRect(px, pivotY - 8, 10, DOJO_FLOOR_Y - pivotY + 8);
    ctx.strokeRect(px, pivotY - 8, 10, DOJO_FLOOR_Y - pivotY + 8);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(gx - 62, DOJO_FLOOR_Y - 4, 124, 5);
  // Disc swings about its pivot
  ctx.save();
  ctx.translate(gx, pivotY);
  ctx.rotate(d.swing);
  ctx.translate(-gx, -pivotY);
  ctx.strokeStyle = '#9CA3AF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gx - 16, pivotY);
  ctx.lineTo(gx - 10, cy - r + 2);
  ctx.moveTo(gx + 16, pivotY);
  ctx.lineTo(gx + 10, cy - r + 2);
  ctx.stroke();
  const hot = d.on ? d.flash : 0;
  ctx.fillStyle = '#7C4A12';
  ctx.beginPath();
  ctx.arc(gx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = hot > 0.05 ? `rgb(${Math.round(245 + 10 * hot)}, ${Math.round(158 + 80 * hot)}, ${Math.round(11 + 160 * hot)})` : '#C2790F';
  ctx.beginPath();
  ctx.arc(gx, cy, r - 7, 0, Math.PI * 2);
  ctx.fill();
  // Armour plates on the rim
  ctx.strokeStyle = '#6B7280';
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    const a0 = (i * Math.PI) / 2 + 0.25;
    ctx.beginPath();
    ctx.arc(gx, cy, r - 3.5, a0, a0 + 1.05);
    ctx.stroke();
  }
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(gx, cy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Layer visuals: ON = bright rim flash, OFF = a faint flat grey tint
  if (d.on && d.flash > 0.02) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, d.flash * Math.min(1.4, d.intensity + 0.2))})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(gx, cy, r + 2, 0, Math.PI * 2);
    ctx.stroke();
  } else if (!d.on && d.tint > 0.02) {
    ctx.fillStyle = `rgba(156, 163, 175, ${0.2 * d.tint})`;
    ctx.beginPath();
    ctx.arc(gx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  wave9Text(ctx, 'ARMOURED GONG', gx, DOJO_FLOOR_Y + 32, 'rgba(255,255,255,0.45)', '700 9px "Silkscreen", monospace', 'center');

  // Simulated controller (top-right under the HUD): buzzes while the haptic layer fires
  const px = world.camera.x + world.viewW - 78;
  const py = world.camera.y + 64;
  const buzz = d.padBuzz > 0 ? Math.sin(world.time * 110) * 2.4 * Math.min(1.2, d.rumble + 0.3) : 0;
  ctx.save();
  ctx.translate(px + buzz, py + (d.padBuzz > 0 ? Math.cos(world.time * 97) * 1.6 : 0));
  ctx.fillStyle = 'rgba(5, 5, 8, 0.82)';
  ctx.strokeStyle = d.padBuzz > 0 ? '#38BDF8' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.fillRect(0, 0, 64, 34);
  ctx.strokeRect(0, 0, 64, 34);
  ctx.fillStyle = d.padBuzz > 0 ? '#38BDF8' : 'rgba(255,255,255,0.3)';
  ctx.fillRect(8, 14, 12, 4);
  ctx.fillRect(12, 10, 4, 12);
  ctx.fillRect(42, 10, 6, 6);
  ctx.fillRect(50, 18, 6, 6);
  ctx.restore();
  wave9Text(ctx, d.on ? 'RUMBLE' : 'NO RUMBLE', px + 32, py + 48, d.on ? '#38BDF8' : 'rgba(255,255,255,0.35)', '700 8px "Silkscreen", monospace', 'center');
}

/** Emergence: fan + switch, brazier, pit, wooden crates / oil barrel, gate + treasure, embers and the blast shockwave. */
function drawEmergenceBase(ctx: CanvasRenderingContext2D, scene: SceneDef, world: WorldSnapshot) {
  const e = world.emerge;
  if (!e) return;
  const t = world.time;
  // Pit void
  const pg = ctx.createLinearGradient(0, EMG_FLOOR_Y, 0, 540);
  pg.addColorStop(0, 'rgba(255, 51, 102, 0.12)');
  pg.addColorStop(1, 'rgba(5, 5, 7, 0.96)');
  ctx.fillStyle = pg;
  ctx.fillRect(EMG_PIT.x0, EMG_FLOOR_Y + 12, EMG_PIT.x1 - EMG_PIT.x0, 120);

  // Airstream streaks (visual only — they exist ON and OFF; only ON lets them push embers)
  if (e.fanPower > 0.05) {
    const fx0 = EMG_FAN.x + EMG_FAN.w;
    for (let i = 0; i < 16; i++) {
      const sy = 322 + ((i * 37) % 92);
      const speed = (260 + (i % 4) * 70) * e.fanPower;
      const span = 700;
      const x = fx0 + 6 + ((t * speed + i * 91) % span);
      const fade = Math.exp(-(x - fx0) / 520) * e.fanPower;
      ctx.strokeStyle = `rgba(147, 197, 253, ${0.5 * fade})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, sy);
      ctx.lineTo(x + 22 + (i % 3) * 8, sy);
      ctx.stroke();
    }
  }

  // Fan
  const fcx = EMG_FAN.x + EMG_FAN.w / 2;
  const fcy = EMG_FAN.y + 28;
  ctx.fillStyle = '#2B2F3A';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.fillRect(EMG_FAN.x - 4, EMG_FLOOR_Y - 14, EMG_FAN.w + 8, 14);
  ctx.strokeRect(EMG_FAN.x - 4, EMG_FLOOR_Y - 14, EMG_FAN.w + 8, 14);
  ctx.fillRect(fcx - 4, fcy, 8, EMG_FLOOR_Y - 14 - fcy);
  ctx.beginPath();
  ctx.arc(fcx, fcy, 28, 0, Math.PI * 2);
  ctx.fillStyle = '#1B1E27';
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.translate(fcx, fcy);
  ctx.rotate(e.fanAngle);
  ctx.fillStyle = e.fanOn ? '#93C5FD' : '#6B7280';
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.ellipse(11, 0, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = e.fanOn ? '#34D399' : '#FF3366';
  ctx.fillRect(fcx - 3, fcy - 3, 6, 6);
  wave9Text(ctx, 'WIND FAN', fcx, EMG_FLOOR_Y + 32, 'rgba(255,255,255,0.45)', '700 9px "Silkscreen", monospace', 'center');

  // Switch (strike to toggle)
  ctx.fillStyle = '#2B2F3A';
  ctx.fillRect(EMG_SWITCH.x, EMG_SWITCH.y + 12, EMG_SWITCH.w, EMG_SWITCH.h - 12);
  ctx.strokeRect(EMG_SWITCH.x, EMG_SWITCH.y + 12, EMG_SWITCH.w, EMG_SWITCH.h - 12);
  ctx.save();
  ctx.translate(EMG_SWITCH.x + EMG_SWITCH.w / 2, EMG_SWITCH.y + 14);
  ctx.rotate(e.fanOn ? 0.7 : -0.7);
  ctx.fillStyle = e.switchFlash > 0.05 ? '#FFFFFF' : e.fanOn ? '#34D399' : '#E85D3F';
  ctx.fillRect(-3, -20, 6, 22);
  ctx.strokeRect(-3, -20, 6, 22);
  ctx.restore();
  wave9Text(ctx, 'STRIKE ▸ SWITCH', EMG_SWITCH.x + EMG_SWITCH.w / 2, EMG_SWITCH.y - 30, 'rgba(255,255,255,0.5)', '700 8px "Silkscreen", monospace', 'center');

  // Brazier
  const bx = EMG_BRAZIER.x + EMG_BRAZIER.w / 2;
  ctx.fillStyle = '#3B3340';
  ctx.beginPath();
  ctx.moveTo(EMG_BRAZIER.x, EMG_BRAZIER.y + 8);
  ctx.lineTo(EMG_BRAZIER.x + EMG_BRAZIER.w, EMG_BRAZIER.y + 8);
  ctx.lineTo(EMG_BRAZIER.x + EMG_BRAZIER.w - 10, EMG_BRAZIER.y + 24);
  ctx.lineTo(EMG_BRAZIER.x + 10, EMG_BRAZIER.y + 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(bx - 3, EMG_BRAZIER.y + 24, 6, EMG_FLOOR_Y - EMG_BRAZIER.y - 24);
  ctx.fillRect(bx - 16, EMG_FLOOR_Y - 5, 32, 5);
  const fl = 1 + e.brazierFlash * 0.7;
  for (let i = 0; i < 3; i++) {
    const hgt = (22 + 9 * Math.sin(t * 11 + i * 2.1)) * fl;
    const wdt = (11 - i * 2.5) * fl;
    ctx.fillStyle = i === 0 ? '#F59E0B' : i === 1 ? '#FDBA3D' : '#FFF1B8';
    ctx.beginPath();
    ctx.moveTo(bx - wdt, EMG_BRAZIER.y + 9);
    ctx.quadraticCurveTo(bx - wdt * 0.2, EMG_BRAZIER.y + 9 - hgt * 0.6, bx + Math.sin(t * 9 + i) * 3, EMG_BRAZIER.y + 9 - hgt);
    ctx.quadraticCurveTo(bx + wdt * 0.2, EMG_BRAZIER.y + 9 - hgt * 0.6, bx + wdt, EMG_BRAZIER.y + 9);
    ctx.closePath();
    ctx.fill();
  }
  wave9Text(ctx, 'FIRE BRAZIER', bx, EMG_FLOOR_Y + 32, 'rgba(255,255,255,0.45)', '700 9px "Silkscreen", monospace', 'center');

  // Props: dry crates / oil barrel / burning / ash
  for (const q of e.props) {
    if (q.status === 'blasted') {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(q.x - 6, EMG_FLOOR_Y - 3, q.w + 12, 4);
      continue;
    }
    if (q.status === 'ash') {
      ctx.fillStyle = '#3A3633';
      ctx.fillRect(q.x + 3, q.y + q.h - 10, q.w - 6, 10);
      ctx.fillStyle = '#57514B';
      ctx.fillRect(q.x + 8, q.y + q.h - 14, q.w - 18, 5);
      continue;
    }
    const heatU = Math.min(1, q.heat / (q.kind === 'barrel' ? 1.6 : 1));
    const flash = q.flash > 0 || q.status === 'fuse' ? '#FFFFFF' : null;
    if (q.kind === 'crate') {
      ctx.fillStyle = flash ?? (q.status === 'burning' ? '#7C2D12' : `rgb(${Math.round(245 - 60 * heatU)}, ${Math.round(158 - 70 * heatU)}, ${Math.round(11 + 10 * heatU)})`);
      ctx.fillRect(q.x, q.y, q.w, q.h);
      ctx.fillStyle = q.status === 'burning' ? '#431407' : '#D97706';
      ctx.fillRect(q.x + 5, q.y + 5, q.w - 10, q.h - 10);
      ctx.strokeStyle = '#FFD426';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(q.x + 6, q.y + 6);
      ctx.lineTo(q.x + q.w - 6, q.y + q.h - 6);
      ctx.moveTo(q.x + q.w - 6, q.y + 6);
      ctx.lineTo(q.x + 6, q.y + q.h - 6);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(q.x, q.y, q.w, q.h);
    } else {
      const glowFuse = q.status === 'fuse' ? 0.5 + 0.5 * Math.sin(t * 40) : 0;
      ctx.fillStyle = flash ?? (glowFuse > 0.5 ? '#FF6B4A' : '#7A2E1D');
      ctx.fillRect(q.x, q.y, q.w, q.h);
      ctx.fillStyle = '#2B2B33';
      ctx.fillRect(q.x - 1, q.y + 8, q.w + 2, 5);
      ctx.fillRect(q.x - 1, q.y + q.h - 13, q.w + 2, 5);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(q.x, q.y, q.w, q.h);
      ctx.fillStyle = '#FDE68A';
      ctx.font = '700 8px "Silkscreen", monospace';
      ctx.fillText('OIL', q.x + 7, q.y + 29);
    }
    if (q.status === 'burning' || q.status === 'fuse') {
      for (let i = 0; i < 3; i++) {
        const fx = q.x + q.w * (0.2 + i * 0.3);
        const hgt = 16 + 8 * Math.sin(t * 13 + i * 1.7 + q.id);
        ctx.fillStyle = i === 1 ? '#FDBA3D' : '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(fx - 6, q.y + 6);
        ctx.quadraticCurveTo(fx, q.y - hgt * 0.5, fx + Math.sin(t * 8 + i) * 2, q.y - hgt);
        ctx.quadraticCurveTo(fx + 2, q.y - hgt * 0.3, fx + 6, q.y + 6);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  wave9Text(ctx, 'DRY CRATES', 658, EMG_FLOOR_Y + 32, 'rgba(255,255,255,0.45)', '700 9px "Silkscreen", monospace', 'center');
  wave9Text(ctx, 'OIL BARREL', 753, EMG_FLOOR_Y + 46, 'rgba(255,255,255,0.45)', '700 9px "Silkscreen", monospace', 'center');

  // Treasure vault: chest + gate
  const glow = e.gateOpen ? 0.5 + 0.2 * Math.sin(t * 5) : 0.12;
  const cg = ctx.createRadialGradient(EMG_CHEST.x + 22, EMG_CHEST.y + 14, 4, EMG_CHEST.x + 22, EMG_CHEST.y + 14, 70);
  cg.addColorStop(0, `rgba(253, 230, 138, ${glow})`);
  cg.addColorStop(1, 'rgba(253, 230, 138, 0)');
  ctx.fillStyle = cg;
  ctx.fillRect(EMG_CHEST.x - 50, EMG_CHEST.y - 56, 150, 140);
  ctx.fillStyle = '#92400E';
  ctx.fillRect(EMG_CHEST.x, EMG_CHEST.y + 10, EMG_CHEST.w, EMG_CHEST.h - 10);
  ctx.fillStyle = '#B45309';
  ctx.fillRect(EMG_CHEST.x, EMG_CHEST.y, EMG_CHEST.w, 14);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(EMG_CHEST.x, EMG_CHEST.y, EMG_CHEST.w, EMG_CHEST.h);
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(EMG_CHEST.x + EMG_CHEST.w / 2 - 4, EMG_CHEST.y + 10, 8, 10);
  const gate = scene.platforms.find((pl) => pl.role === 'gate');
  if (gate && gate.x >= 0) {
    ctx.fillStyle = '#2B2F3A';
    ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
    ctx.fillStyle = '#434A5B';
    for (let y = gate.y + 8; y < gate.y + gate.h; y += 22) ctx.fillRect(gate.x + 3, y, gate.w - 6, 4);
    ctx.fillStyle = '#FF3366';
    ctx.fillRect(gate.x + gate.w / 2 - 5, gate.y + gate.h / 2 - 6, 10, 12);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(gate.x, gate.y, gate.w, gate.h);
  } else {
    ctx.fillStyle = '#3A3633';
    ctx.fillRect(EMG_GATE_HOME.x - 6, EMG_FLOOR_Y - 8, EMG_GATE_HOME.w + 12, 8);
  }
  wave9Text(ctx, e.gateOpen ? 'VAULT OPEN' : 'SEALED VAULT', EMG_GATE_HOME.x + 60, EMG_FLOOR_Y + 32, e.gateOpen ? '#34D399' : '#FF3366', '700 9px "Silkscreen", monospace', 'center');

  // Embers
  for (const m of e.embers) {
    const u = 1 - m.age / m.life;
    ctx.fillStyle = `rgba(${m.wind ? '255, 190, 80' : '255, 140, 50'}, ${Math.max(0, u)})`;
    ctx.fillRect(m.x - 2, m.y - 2, 4, 4);
  }
  // Shockwave
  if (e.blastT > 0.02) {
    const u = 1 - e.blastT;
    ctx.strokeStyle = `rgba(255, 190, 90, ${e.blastT})`;
    ctx.lineWidth = 6 * e.blastT + 1;
    ctx.beginPath();
    ctx.arc(e.blastX, e.blastY, 12 + 150 * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 220, 160, ${e.blastT * 0.18})`;
    ctx.fillRect(world.camera.x, world.camera.y, world.viewW, WORLD_HEIGHT);
  }
}

/** Meaningful Choice: loadout shrines, the stone wall, lane signage, hero tint, the exit vault and the cleared-route toast. */
function drawChoiceBase(ctx: CanvasRenderingContext2D, scene: SceneDef, world: WorldSnapshot) {
  const c = world.choice;
  if (!c) return;
  const t = world.time;
  const p = world.player;
  // Lane signage (always on)
  wave9Text(ctx, 'SKY ROUTE ▸ gaps', 1230, 170, 'rgba(56,217,232,0.55)', '700 9px "Silkscreen", monospace', 'center');
  wave9Text(ctx, 'MID ROUTE ▸ hurdles', 1010, 318, 'rgba(245,184,46,0.55)', '700 9px "Silkscreen", monospace', 'center');
  wave9Text(ctx, 'LOW ROUTE ▸ stone wall', 1170, 408, 'rgba(232,93,63,0.7)', '700 9px "Silkscreen", monospace', 'center');
  // Shrines
  for (const sh of CHOICE_SHRINES) {
    const active = c.build === sh.id;
    const pulse = active ? 0.55 + 0.45 * Math.sin(t * 5) : 0.25;
    const g = ctx.createRadialGradient(sh.x, 380, 2, sh.x, 380, 54);
    g.addColorStop(0, `${sh.color}${Math.round(pulse * 90 + 20).toString(16).padStart(2, '0')}`);
    g.addColorStop(1, `${sh.color}00`);
    ctx.fillStyle = g;
    ctx.fillRect(sh.x - 60, 322, 120, 100);
    ctx.fillStyle = '#25252E';
    ctx.fillRect(sh.x - 26, 386, 52, 34);
    ctx.strokeStyle = active ? sh.color : INK;
    ctx.lineWidth = active ? 3 : 2.5;
    ctx.strokeRect(sh.x - 26, 386, 52, 34);
    ctx.fillStyle = sh.color;
    ctx.globalAlpha = active ? 1 : 0.7;
    ctx.beginPath();
    ctx.moveTo(sh.x, 352 - (active ? 3 : 0));
    ctx.lineTo(sh.x + 11, 372);
    ctx.lineTo(sh.x, 386 - 4);
    ctx.lineTo(sh.x - 11, 372);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    wave9Text(ctx, `${sh.key}`, sh.x, 408, '#FAF6E8', '700 13px "JetBrains Mono", monospace', 'center');
    wave9Text(ctx, sh.id, sh.x, 340, active ? sh.color : 'rgba(255,255,255,0.55)', '700 9px "Silkscreen", monospace', 'center');
  }
  if (c.flash > 0.02) {
    ctx.fillStyle = `rgba(255,255,255,${c.flash * 0.1})`;
    ctx.fillRect(world.camera.x, world.camera.y, world.viewW, WORLD_HEIGHT);
  }
  // Stone wall
  for (const b of scene.platforms) {
    if (b.role !== 'stone' || b.x < 0) continue;
    const u = Math.max(0, (b.hp ?? 3) / (b.maxHp ?? 3));
    ctx.fillStyle = b.hitFlash && b.hitFlash > 0 ? '#FFFFFF' : '#4B4F5C';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    for (let y = b.y + 18; y < b.y + b.h; y += 18) {
      ctx.beginPath();
      ctx.moveTo(b.x, y);
      ctx.lineTo(b.x + b.w, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(b.x + b.w / 2, b.y);
    ctx.lineTo(b.x + b.w / 2, b.y + b.h);
    ctx.stroke();
    if (u < 0.99) {
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x + 4, b.y + 10);
      ctx.lineTo(b.x + b.w / 2, b.y + 34);
      ctx.lineTo(b.x + 10, b.y + 58);
      if (u < 0.6) ctx.lineTo(b.x + b.w - 6, b.y + 78);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    wave9Text(ctx, 'THICK STONE', b.x + b.w / 2, b.y - 8, 'rgba(255,255,255,0.45)', '700 8px "Silkscreen", monospace', 'center');
  }
  // Exit vault
  const ex = CHOICE_EXIT_X + 120;
  ctx.fillStyle = 'rgba(253, 230, 138, 0.10)';
  ctx.fillRect(ex - 40, 300, 80, 120);
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(ex - 28, 330, 56, 90);
  wave9Text(ctx, 'VAULT', ex, 322, '#FDE68A', '700 10px "Silkscreen", monospace', 'center');
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.5)';
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(CHOICE_EXIT_X, 300);
  ctx.lineTo(CHOICE_EXIT_X, 420);
  ctx.stroke();
  ctx.setLineDash([]);

  if (c.toastTimer > 0) {
    ctx.globalAlpha = Math.min(1, c.toastTimer * 2);
    wave9Text(ctx, c.toast, world.camera.x + world.viewW / 2, world.camera.y + 110, '#FDE68A', '700 18px "Chakra Petch", sans-serif', 'center');
    ctx.globalAlpha = 1;
  }
}


/** Hero tint (the ONLY thing a false choice changes) — drawn over the finished hero sprite. */
function drawChoiceHeroTint(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const c = world.choice;
  if (!c) return;
  const p = world.player;
  if (c.build) {
    const sh = CHOICE_SHRINES.find((s) => s.id === c.build);
    if (sh) {
      ctx.save();
      ctx.translate(p.x + p.w / 2, p.y + p.h + p.stepVisualY);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = sh.color;
      ctx.beginPath();
      ctx.roundRect(-p.w / 2, -p.h, p.w, p.h, 5);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.restore();
      wave9Text(ctx, `${sh.key} ${sh.id}`, p.x + p.w / 2, p.y - 12, sh.color, '700 9px "Silkscreen", monospace', 'center');
    }
  }
}

/** Screen-pinned HUD chips for the Wave 9 scenes. */
function drawWave9Hud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const w = 168;
  const x = world.camera.x + world.viewW - w - 14;
  const y = world.camera.y + 14;
  ctx.textAlign = 'left';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  const m = world.momentum;
  if (m) {
    const spd = Math.abs(world.player.vx);
    const over = spd > PLATFORMER_PHYSICS.moveSpeed * 1.04;
    hudPanel(ctx, x, y, w, 26, m.clampFlash > 0.1 ? '#FF3366' : over ? '#E85D3F' : 'rgba(255,255,255,0.22)');
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('SPEED', x + 10, y + 17);
    ctx.fillStyle = m.clampFlash > 0.1 ? '#FF3366' : over ? '#FF8A6B' : 'rgba(255,255,255,0.88)';
    ctx.fillText(`${Math.round(spd)} px/s`, x + 66, y + 17);
  }
  const d = world.dojo;
  if (d) {
    hudPanel(ctx, x, y, w, 26, d.on && d.flash > 0.1 ? '#FDE68A' : 'rgba(255,255,255,0.22)');
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('COMBO', x + 10, y + 17);
    ctx.fillStyle = d.combo > 1 ? '#FDE68A' : 'rgba(255,255,255,0.88)';
    ctx.fillText(`×${d.combo}`, x + 66, y + 17);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillText(`HITS ${d.hits}`, x + 104, y + 17);
  }
  const e = world.emerge;
  if (e) {
    hudPanel(ctx, x, y, w, 26, e.blastT > 0.1 ? '#FF9F43' : 'rgba(255,255,255,0.22)');
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('FAN', x + 10, y + 17);
    ctx.fillStyle = e.fanOn ? '#34D399' : '#FF3366';
    ctx.fillText(e.fanOn ? 'ON' : 'OFF', x + 40, y + 17);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('VAULT', x + 76, y + 17);
    ctx.fillStyle = e.gateOpen ? '#34D399' : '#FF3366';
    ctx.fillText(e.gateOpen ? 'OPEN' : 'SEALED', x + 124, y + 17);
  }
  const c = world.choice;
  if (c) {
    const sh = CHOICE_SHRINES.find((s) => s.id === c.build);
    hudPanel(ctx, x, y, w, 26, sh ? sh.color : 'rgba(255,255,255,0.22)');
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('BUILD', x + 10, y + 17);
    ctx.fillStyle = sh ? sh.color : 'rgba(255,255,255,0.6)';
    ctx.fillText(sh ? sh.id : 'NONE', x + 62, y + 17);
  }
}

// ───────────────────────── Wave 10 scene furniture ─────────────────────────

const W10_MONO = '700 9px "JetBrains Mono", monospace';

function w10Rule(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

// ── Root Motion ──

/** Floor ruler: crisp 10 / 50 / 100 px ticks so a foot sliding even a few pixels is unmistakable. */
function drawRootMotionBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const rm = world.rootMotion;
  if (!rm) return;
  const x0 = Math.max(0, Math.floor((world.camera.x - 20) / 10) * 10);
  const x1 = Math.min(RM_WORLD_W, world.camera.x + viewW + 20);
  // Ruler band: alternating 20 px tiles
  for (let x = x0; x < x1; x += 20) {
    ctx.fillStyle = (x / 20) % 2 === 0 ? 'rgba(255,255,255,0.075)' : 'rgba(255,255,255,0.02)';
    ctx.fillRect(x, RM_FLOOR_Y + 8, 20, 14);
  }
  for (let x = x0; x <= x1; x += 10) {
    const major = x % 100 === 0;
    const mid = x % 50 === 0;
    const len = major ? 26 : mid ? 16 : 8;
    w10Rule(ctx, x + 0.5, RM_FLOOR_Y + 8, x + 0.5, RM_FLOOR_Y + 8 + len, major ? '#FDE68A' : mid ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.32)', major ? 2 : 1);
    if (major) wave9Text(ctx, String(x), x, RM_FLOOR_Y + 52, 'rgba(253,230,138,0.85)', '700 10px "JetBrains Mono", monospace', 'center');
  }
  w10Rule(ctx, x0, RM_FLOOR_Y + 8.5, x1, RM_FLOOR_Y + 8.5, 'rgba(255,255,255,0.5)', 1);
  wave9Text(ctx, 'px', x0 + 4, RM_FLOOR_Y + 70, 'rgba(255,255,255,0.35)', W10_MONO);
  // Skid streak: the stance foot dragged away from where it touched down (only exists when the foot actually slides)
  for (const pin of rm.pins) {
    if (!pin.live || pin.drift < 2.5) continue;
    const fx = rm.prevFootX;
    w10Rule(ctx, pin.x, RM_FLOOR_Y + 4, fx, RM_FLOOR_Y + 4, '#FF3366', 4);
  }
}

/** Hero with articulated 2-bone legs driven straight from the gait state (hip → knee → ankle by analytic IK). */
function drawRootMotionHero(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const rm = world.rootMotion;
  if (!rm) return;
  const p = world.player;
  const f = p.facing;
  const cx = p.x + p.w / 2;
  const gy = p.y + p.h + p.stepVisualY;
  const air = !p.grounded;
  const feet = [0, 1].map((i) => (air ? { x: cx + f * (i === 0 ? 9 : -6), y: gy - 8 - (i === 0 ? 3 : 0) } : { x: cx + f * rm.off[i], y: gy - rm.lift[i] }));
  const reach = RM_BONE * 2 - 0.6;
  const dxMax = Math.max(Math.abs(feet[0].x - cx), Math.abs(feet[1].x - cx));
  const hipH = air ? RM_REST_HIP - 6 : Math.min(RM_REST_HIP, Math.sqrt(Math.max(36, reach * reach - dxMax * dxMax)));
  const hip = { x: cx, y: gy - hipH };

  if (p.grounded) {
    ctx.fillStyle = 'rgba(7, 9, 20, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, gy + 1, p.w * 0.7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const bend = f;
  const drawLeg = (i: 0 | 1, fill: string) => {
    const sol = solveLeg({ x: hip.x + (i === 0 ? 3 : -3), y: hip.y }, feet[i], RM_BONE, RM_BONE, bend);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#070914';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(sol.hip.x, sol.hip.y);
    ctx.lineTo(sol.knee.x, sol.knee.y);
    ctx.lineTo(sol.foot.x, sol.foot.y);
    ctx.stroke();
    ctx.strokeStyle = fill;
    ctx.lineWidth = 4;
    ctx.stroke();
    const bx = sol.foot.x - 4.5 + (f === 1 ? 1.5 : -1.5);
    ctx.fillStyle = '#FF3366';
    ctx.fillRect(bx, sol.foot.y - 3, 9, 4);
    ctx.strokeStyle = '#070914';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, sol.foot.y - 3, 9, 4);
  };
  drawLeg(1, '#B8AA96');
  drawLeg(0, '#FAF6E8');

  // Torso leans into a lunge
  const lean = f * (0.05 + 0.26 * rm.lungeFlash + Math.min(0.08, Math.abs(p.vx) / 4000));
  ctx.save();
  ctx.translate(hip.x, hip.y);
  ctx.rotate(lean);
  const tailDir = -f;
  const flutter = Math.sin(world.time * 18) * 3;
  const ext = Math.min(10, Math.abs(p.vx) * 0.03) + rm.lungeFlash * 8;
  ctx.fillStyle = '#FF3366';
  ctx.strokeStyle = '#070914';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tailDir * 8, -9);
  ctx.lineTo(tailDir * (20 + ext), -11 + flutter);
  ctx.lineTo(tailDir * (18 + ext), -3 + flutter);
  ctx.lineTo(tailDir * 6, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FAF6E8';
  ctx.strokeStyle = '#070914';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-p.w / 2, -21, p.w, 24, 5);
  ctx.fill();
  ctx.stroke();
  const eyeX = f === 1 ? 1 : -13;
  ctx.fillStyle = '#0D1026';
  ctx.fillRect(eyeX, -15, 12, 9);
  ctx.fillStyle = '#00E5FF';
  ctx.fillRect(eyeX + (f === 1 ? 6 : 2), -12, 4, 4);
  ctx.fillStyle = '#FF3366';
  ctx.fillRect(-p.w / 2 + 1, -5, p.w - 2, 5);
  ctx.restore();
}

function drawRootMotionXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const rm = world.rootMotion;
  if (!rm) return;
  const p = world.player;
  const gy = RM_FLOOR_Y;
  // Ground-anchor pins: green = the foot stayed put, red = the foot slid
  for (const pin of rm.pins) {
    const bad = pin.drift > 1.5;
    const col = bad ? '#FF3366' : '#34D399';
    const a = Math.max(0.28, 1 - pin.age / 6);
    ctx.globalAlpha = a;
    w10Rule(ctx, pin.x, gy - 16, pin.x, gy + 24, col, 2);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(pin.x, gy + 2);
    ctx.lineTo(pin.x + 5, gy - 5);
    ctx.lineTo(pin.x, gy - 12);
    ctx.lineTo(pin.x - 5, gy - 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (bad || pin.live) wave9Text(ctx, `${pin.drift.toFixed(1)}px`, pin.x, gy + 38, col, W10_MONO, 'center');
    ctx.globalAlpha = 1;
  }
  // Feet: ring each foot, green when it is planted and locked
  const cx = p.x + p.w / 2;
  for (let i = 0; i < 2; i++) {
    const fx = cx + p.facing * rm.off[i];
    const fy = p.y + p.h - rm.lift[i];
    const stanceFoot = p.grounded && rm.stance === i;
    const slipping = stanceFoot && Math.abs(rm.slipRaw) > 4;
    ctx.strokeStyle = !stanceFoot ? 'rgba(255,255,255,0.45)' : slipping ? '#FF3366' : '#34D399';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(fx, fy - 2, 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Screen-pinned curve panel
  const w = 252;
  const h = 112;
  const x = world.camera.x + 14;
  const y = world.camera.y + 84;
  ctx.fillStyle = 'rgba(5, 5, 8, 0.9)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('ROOT DISPLACEMENT CURVE', x + 8, y + 14);
  const px = x + 8;
  const py = y + 22;
  const pw = w - 16;
  const ph = 50;
  ctx.fillStyle = '#101016';
  ctx.fillRect(px, py, pw, ph);
  const vmax = 720;
  const yOf = (v: number) => py + ph - Math.max(0, Math.min(1, v / vmax)) * ph;
  w10Rule(ctx, px, yOf(PLATFORMER_PHYSICS.moveSpeed), px + pw, yOf(PLATFORMER_PHYSICS.moveSpeed), 'rgba(255,255,255,0.15)', 1);
  const n = rm.hist.length;
  if (n > 2) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const sx = px + (i / 159) * pw;
      const sy = yOf(Math.abs(rm.hist[i].root));
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.strokeStyle = rm.slip > 1 ? '#FF3366' : '#34D399';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const sx = px + (i / 159) * pw;
      const sy = yOf(Math.abs(rm.hist[i].foot));
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('— root speed', x + 8, y + py - y + ph + 12);
  ctx.fillStyle = rm.slip > 1 ? '#FF3366' : '#34D399';
  ctx.fillText('— planted-foot world speed', x + 92, y + py - y + ph + 12);
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText(`FOOT SLIP ${Math.round(rm.slip)} px/s`, x + 8, y + h - 10);
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText(rm.on ? 'locked: Δroot = −Δfoot' : 'capsule ≠ animation', x + 150, y + h - 10);
}

// ── Haptics & Rumble ──

function hapSurfaceColor(s: string): string {
  return s === 'GRAVEL' ? '#C9A66B' : s === 'METAL' ? '#7DD3FC' : s === 'SPRING' ? '#F5B82E' : s === 'AIR' ? 'rgba(255,255,255,0.5)' : '#A5B4FC';
}

function drawHapticsBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const h = world.haptics;
  if (!h) return;
  const t = world.time;
  for (const z of HAP_ZONES) {
    const w = z.x1 - z.x0;
    if (z.id === 'STONE') {
      ctx.fillStyle = '#2A2A34';
      ctx.fillRect(z.x0, HAP_FLOOR_Y, w, 18);
      ctx.fillStyle = '#9CA3C7';
      ctx.fillRect(z.x0, HAP_FLOOR_Y, w, 4);
      for (let x = z.x0 + 56; x < z.x1; x += 56) w10Rule(ctx, x, HAP_FLOOR_Y + 4, x, HAP_FLOOR_Y + 18, 'rgba(255,255,255,0.12)', 1);
    } else if (z.id === 'GRAVEL') {
      ctx.fillStyle = '#3A3226';
      ctx.fillRect(z.x0, HAP_FLOOR_Y, w, 18);
      for (let x = z.x0; x < z.x1; x += 6) {
        const r = Math.abs(Math.sin(x * 12.9898) * 43758.5453) % 1;
        const r2 = Math.abs(Math.sin(x * 78.233) * 12345.678) % 1;
        ctx.fillStyle = r > 0.66 ? '#C9A66B' : r > 0.33 ? '#8E7B5B' : '#B8B2A5';
        ctx.fillRect(x, HAP_FLOOR_Y - 2 + r2 * 5, 3 + r * 3, 3 + r2 * 2);
      }
    } else if (z.id === 'METAL') {
      ctx.fillStyle = 'rgba(5,5,7,0.95)';
      ctx.fillRect(z.x0, HAP_FLOOR_Y + 18, w, 102);
      ctx.fillStyle = '#4B5563';
      ctx.fillRect(z.x0, HAP_FLOOR_Y, w, 14);
      ctx.fillStyle = '#9CA3AF';
      ctx.fillRect(z.x0, HAP_FLOOR_Y, w, 3);
      for (let x = z.x0 + 12; x < z.x1; x += 24) {
        ctx.fillStyle = '#1F2937';
        ctx.fillRect(x - 1.5, HAP_FLOOR_Y + 6, 4, 4);
      }
      ctx.strokeStyle = '#6B7280';
      ctx.lineWidth = 3;
      for (let x = z.x0; x < z.x1 - 40; x += 80) {
        ctx.beginPath();
        ctx.moveTo(x, HAP_FLOOR_Y + 14);
        ctx.lineTo(x + 40, HAP_FLOOR_Y + 60);
        ctx.lineTo(x + 80, HAP_FLOOR_Y + 14);
        ctx.stroke();
      }
      w10Rule(ctx, z.x0, HAP_FLOOR_Y + 60, z.x1, HAP_FLOOR_Y + 60, '#6B7280', 3);
    }
    wave9Text(
      ctx,
      z.id === 'STONE' ? 'SMOOTH STONE' : z.id === 'GRAVEL' ? 'CRUNCHY GRAVEL' : z.id === 'METAL' ? 'RESONANT METAL BRIDGE' : 'SPRING PAD',
      (z.x0 + z.x1) / 2,
      HAP_FLOOR_Y + 40 + (z.id === 'METAL' ? 36 : 0),
      hapSurfaceColor(z.id),
      '700 10px "Silkscreen", monospace',
      'center'
    );
  }
  // Spring pad
  const sp = HAP_SPRING;
  ctx.fillStyle = '#1B1B22';
  ctx.fillRect(sp.x - 4, sp.y + sp.h - 2, sp.w + 8, 4);
  ctx.strokeStyle = '#F5B82E';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const x = sp.x + 6 + (i / 8) * (sp.w - 12);
    const y = sp.y + (i % 2 === 0 ? 1 : sp.h - 1);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(sp.x, sp.y - 4, sp.w, 5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(sp.x, sp.y - 4, sp.w, 5);
  // Ledge label
  wave9Text(ctx, 'DROP ▾ HARD LANDING', HAP_LEDGE.x + HAP_LEDGE.w / 2, HAP_LEDGE.y - 12, 'rgba(255,255,255,0.5)', '700 9px "Silkscreen", monospace', 'center');
  wave9Text(ctx, 'METAL TARGET ▸ STRIKE', HAP_DUMMY_X + 18, HAP_FLOOR_Y - 84, '#7DD3FC', '700 9px "Silkscreen", monospace', 'center');
  // Impact ring at the feet
  if (h.eventFlash > 0.05) {
    const p = world.player;
    const r = (1 - h.eventFlash) * 34 + 6;
    ctx.strokeStyle = h.on ? `rgba(125, 211, 252, ${h.eventFlash * 0.8})` : `rgba(156, 163, 175, ${h.eventFlash * 0.7})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, p.y + p.h, r * 1.6, r * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  void t;
}

/** Screen-pinned dual-motor controller: both grips vibrate live at their own frequency. */
function drawHapticsController(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const h = world.haptics;
  if (!h) return;
  const t = world.time;
  const w = 196;
  const hh = 96;
  const x = world.camera.x + world.viewW - w - 14;
  const y = world.camera.y + 48;
  const jx = Math.sin(t * 190) * h.low * 2.2 + Math.sin(t * 430) * h.high * 1.4;
  const jy = Math.cos(t * 170) * h.low * 1.6 + Math.cos(t * 390) * h.high * 1.1;
  ctx.save();
  ctx.translate(jx, jy);
  ctx.fillStyle = 'rgba(5, 5, 8, 0.92)';
  ctx.fillRect(x, y, w, hh);
  ctx.strokeStyle = h.low + h.high > 0.05 ? (h.on ? '#7DD3FC' : '#9CA3AF') : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, hh);
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('DUAL-MOTOR CONTROLLER', x + 8, y + 13);
  const motor = (mx: number, label: string, level: number, color: string, freq: number) => {
    const ox = Math.sin(t * freq) * level * 2.4;
    const oy = Math.cos(t * freq * 0.93) * level * 1.8;
    const bw = 76;
    const bh = 58;
    const bx = mx + ox;
    const by = y + 24 + oy;
    ctx.fillStyle = '#12121A';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.28 + 0.6 * level;
    ctx.fillRect(bx, by + bh - bh * level, bw, bh * level);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    // Rotating eccentric mass (low) / pulsing coil (high)
    ctx.beginPath();
    ctx.arc(bx + bw / 2, by + 28, 11 + level * 3, 0, Math.PI * 2);
    ctx.stroke();
    const a = t * (freq / 7);
    w10Rule(ctx, bx + bw / 2, by + 28, bx + bw / 2 + Math.cos(a) * 10, by + 28 + Math.sin(a) * 10, color, 3);
    ctx.fillStyle = color;
    ctx.font = W10_MONO;
    ctx.fillText(label, bx + 5, by + 12);
    ctx.fillText(`${Math.round(level * 100)}%`, bx + bw - 30, by + bh - 6);
  };
  motor(x + 10, 'LOW 40Hz', h.low, '#F5B82E', 190);
  motor(x + w - 86, 'HIGH 220Hz', h.high, '#38D9E8', 430);
  ctx.fillStyle = h.on ? '#7DD3FC' : 'rgba(255,255,255,0.4)';
  ctx.font = '700 8px "Silkscreen", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(h.on ? 'HAPTICS' : 'FLAT', x + w / 2, y + 48);
  ctx.fillText(h.on ? 'ON' : 'BUZZ', x + w / 2, y + 60);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawHapticsXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const h = world.haptics;
  if (!h) return;
  const w = 300;
  const hh = 118;
  const x = world.camera.x + 14;
  const y = world.camera.y + 84;
  ctx.fillStyle = 'rgba(5, 5, 8, 0.92)';
  ctx.fillRect(x, y, w, hh);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, hh);
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('MOTOR ENVELOPE SCOPE', x + 8, y + 14);
  // Active-surface tag
  const tag = `SURFACE · ${h.surface}`;
  const tw = tag.length * 6.2 + 12;
  ctx.fillStyle = hapSurfaceColor(h.surface);
  ctx.fillRect(x + w - tw - 8, y + 5, tw, 14);
  ctx.fillStyle = INK;
  ctx.fillText(tag, x + w - tw - 2, y + 15);
  const px = x + 8;
  const pw = w - 16;
  const trace = (key: 'low' | 'high', py: number, ph: number, color: string, label: string) => {
    ctx.fillStyle = '#101016';
    ctx.fillRect(px, py, pw, ph);
    w10Rule(ctx, px, py + ph, px + pw, py + ph, 'rgba(255,255,255,0.18)', 1);
    const n = h.hist.length;
    if (n > 1) {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.beginPath();
      ctx.moveTo(px, py + ph);
      for (let i = 0; i < n; i++) ctx.lineTo(px + (i / 239) * pw, py + ph - h.hist[i][key] * (ph - 2));
      ctx.lineTo(px + ((n - 1) / 239) * pw, py + ph);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const sx = px + (i / 239) * pw;
        const sy = py + ph - h.hist[i][key] * (ph - 2);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fillText(label, px + 4, py + 10);
  };
  trace('low', y + 24, 38, '#F5B82E', 'LEFT LOW');
  trace('high', y + 66, 38, '#38D9E8', 'RIGHT HIGH');
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText(`LAST EVENT · ${h.lastEvent}`, x + 8, y + hh - 5);
}

// ── Mastery Curve ──

function mcArc(a: Vec2, b: Vec2, lift: number, steps = 14): Vec2[] {
  const pts: Vec2[] = [];
  const top = Math.min(a.y, b.y) - lift;
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    // Quadratic Bézier through a control point at the apex height midway
    const cxp = (a.x + b.x) / 2;
    const x = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * cxp + u * u * b.x;
    const y = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * (2 * top - (a.y + b.y) / 2) + u * u * b.y;
    pts.push({ x, y });
  }
  return pts;
}

/** The optimal speedrun line (feet height): ground → deck A1 → A2 → sky deck → drop → pad → deck B1 → B2 → drop → finish. */
function masteryLine(): Vec2[] {
  const g = MC_FLOOR_Y;
  const d = 330;
  const s = 240;
  const pts: Vec2[] = [{ x: MC_START_X, y: g }, { x: 430, y: g }];
  pts.push(...mcArc({ x: 430, y: g }, { x: 515, y: d }, 36));
  pts.push({ x: 600, y: d });
  pts.push(...mcArc({ x: 600, y: d }, { x: 705, y: d }, 34));
  pts.push({ x: 790, y: d });
  pts.push(...mcArc({ x: 790, y: d }, { x: 812, y: s }, 34));
  pts.push({ x: 880, y: s });
  pts.push(...mcArc({ x: 880, y: s }, { x: 1010, y: g }, 24));
  pts.push({ x: 1290, y: g });
  pts.push(...mcArc({ x: 1290, y: g }, { x: 1360, y: d }, 40));
  pts.push({ x: 1450, y: d });
  pts.push(...mcArc({ x: 1450, y: d }, { x: 1555, y: d }, 34));
  pts.push({ x: 1720, y: d });
  pts.push(...mcArc({ x: 1720, y: d }, { x: 1830, y: g }, 20));
  pts.push({ x: MC_FINISH_X, y: g });
  return pts;
}

function drawDeckSlab(ctx: CanvasRenderingContext2D, r: Rect, open: boolean, t: number) {
  if (open) {
    ctx.fillStyle = '#25252E';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(r.x, r.y, r.w, 5);
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(r.x + 2, r.y + 1, r.w - 4, 2);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 51, 102, 0.1)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = 'rgba(255, 51, 102, 0.45)';
    ctx.lineWidth = 2;
    for (let x = r.x - r.h; x < r.x + r.w + r.h; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, r.y + r.h);
      ctx.lineTo(x + r.h, r.y);
      ctx.stroke();
    }
    ctx.restore();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = 'rgba(255, 51, 102, 0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.setLineDash([]);
    void t;
  }
}

function drawMasteryBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const m = world.mastery;
  if (!m) return;
  const t = world.time;
  const on = m.on;
  // Sludge
  for (const z of MC_MUD) {
    ctx.fillStyle = '#3B2B1A';
    ctx.fillRect(z.x0, MC_FLOOR_Y, z.x1 - z.x0, 16);
    ctx.fillStyle = '#7A5A33';
    ctx.fillRect(z.x0, MC_FLOOR_Y, z.x1 - z.x0, 4);
    for (let x = z.x0 + 10; x < z.x1 - 6; x += 22) {
      const bob = Math.sin(t * 3 + x * 0.1) * 2;
      ctx.fillStyle = 'rgba(160, 120, 70, 0.8)';
      ctx.beginPath();
      ctx.arc(x, MC_FLOOR_Y + 8 + bob, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    wave9Text(ctx, `SLUDGE ×${MC_MUD_MULT.toFixed(2)}`, (z.x0 + z.x1) / 2, MC_FLOOR_Y + 42, '#C79A5C', '700 10px "Silkscreen", monospace', 'center');
  }
  // Decks (open when ON, sealed when OFF)
  for (const d of MC_DECKS) drawDeckSlab(ctx, d, on, t);
  wave9Text(ctx, on ? 'SKILL SHORTCUT ▸' : 'SEALED — NO SHORTCUT', MC_DECKS[0].x + 56, MC_DECKS[0].y - 16, on ? '#FDE68A' : '#FF6B8A', '700 9px "Silkscreen", monospace', 'center');
  wave9Text(ctx, on ? 'SKILL SHORTCUT ▸' : 'SEALED', MC_DECKS[3].x + 56, MC_DECKS[3].y - 16, on ? '#FDE68A' : '#FF6B8A', '700 9px "Silkscreen", monospace', 'center');
  wave9Text(ctx, on ? 'SKY DECK' : 'SEALED', MC_DECKS[2].x + 56, MC_DECKS[2].y - 16, on ? '#FDE68A' : '#FF6B8A', '700 9px "Silkscreen", monospace', 'center');
  // Boost pads
  const mult = 1 + 0.8 * m.reward;
  for (const pad of MC_PADS) {
    if (!on && pad.tier !== 'ground') continue; // sealed decks hold their pads
    ctx.fillStyle = on ? '#2A1A08' : '#1A1A20';
    ctx.fillRect(pad.x, pad.y, pad.w, pad.h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.x, pad.y - 2, pad.w, pad.h + 2);
    ctx.clip();
    ctx.fillStyle = on ? (pad.tier === 'ground' ? '#E85D3F' : '#F59E0B') : '#4B5563';
    const shift = on ? (t * 90) % 26 : 0;
    for (let x = pad.x - 26 + shift; x < pad.x + pad.w; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, pad.y + pad.h);
      ctx.lineTo(x + 8, pad.y + pad.h);
      ctx.lineTo(x + 16, pad.y + pad.h / 2);
      ctx.lineTo(x + 8, pad.y);
      ctx.lineTo(x, pad.y);
      ctx.lineTo(x + 8, pad.y + pad.h / 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    wave9Text(ctx, on ? `BOOST ×${mult.toFixed(1)}` : 'PAD ×1.0 (NORMALIZED)', pad.x + pad.w / 2, pad.y - 10, on ? '#FDE68A' : 'rgba(255,255,255,0.4)', '700 9px "Silkscreen", monospace', 'center');
  }
  // Start / finish lines
  const flag = (x: number, label: string, col: string, checker: boolean) => {
    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(x, MC_FLOOR_Y - 96, 3, 96);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = checker ? ((r + c) % 2 === 0 ? '#FAF6E8' : '#070914') : col;
        ctx.fillRect(x + 3 + c * 9, MC_FLOOR_Y - 96 + r * 9, 9, 9);
      }
    }
    wave9Text(ctx, label, x + 20, MC_FLOOR_Y - 106, col === '#34D399' ? '#34D399' : '#FAF6E8', '700 10px "Silkscreen", monospace', 'center');
  };
  flag(MC_START_X, 'START', '#34D399', false);
  flag(MC_FINISH_X, 'FINISH', '#FAF6E8', true);
  // Medal popup
  if (m.phase === 'finished') {
    const col = m.medal === 'GOLD' ? '#FDE68A' : m.medal === 'SILVER' ? '#E5E7EB' : m.medal === 'BRONZE' ? '#D6894F' : '#9CA3AF';
    const bx = world.camera.x + world.viewW / 2 - 130;
    const by = world.camera.y + 150;
    ctx.fillStyle = 'rgba(5, 5, 8, 0.92)';
    ctx.fillRect(bx, by, 260, 70);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, 260, 70);
    wave9Text(ctx, `${m.medal === 'NONE' ? 'FINISHED' : m.medal + ' MEDAL'}`, bx + 130, by + 28, col, '700 18px "Chakra Petch", sans-serif', 'center');
    wave9Text(ctx, `${(m.last ?? 0).toFixed(2)} s${m.usedDeck ? ' · shortcut used' : ' · ground route'}`, bx + 130, by + 52, 'rgba(255,255,255,0.8)', '700 11px "JetBrains Mono", monospace', 'center');
  }
}

function drawMasteryXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const m = world.mastery;
  if (!m) return;
  // Baseline (safe ground) route
  ctx.setLineDash([8, 7]);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MC_START_X, MC_FLOOR_Y - 14);
  ctx.lineTo(MC_FINISH_X, MC_FLOOR_Y - 14);
  ctx.stroke();
  // Optimal racing line (dashed gold, hovering above the baseline)
  if (m.on) {
    const pts = masteryLine();
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    pts.forEach((q, i) => {
      if (i === 0) ctx.moveTo(q.x, q.y - 34);
      else ctx.lineTo(q.x, q.y - 34);
    });
    ctx.stroke();
  }
  ctx.setLineDash([]);
  wave9Text(ctx, 'BASELINE ROUTE', MC_START_X + 140, MC_FLOOR_Y - 22, 'rgba(255,255,255,0.7)', W10_MONO);
  if (m.on) wave9Text(ctx, 'OPTIMAL LINE', 1000, 352, '#FDE68A', W10_MONO);
  // Pace panel (screen-pinned)
  const w = 232;
  const h = 86;
  const x = world.camera.x + 14;
  const y = world.camera.y + 84;
  ctx.fillStyle = 'rgba(5, 5, 8, 0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText(m.paceVsBest ? 'PACE DELTA vs BEST SPLIT' : 'PACE DELTA vs GOLD PACE', x + 8, y + 14);
  const pace = m.pace;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = pace === null ? 'rgba(255,255,255,0.4)' : pace <= 0 ? '#34D399' : '#FF6B8A';
  ctx.fillText(pace === null ? '— —' : `${pace <= 0 ? '−' : '+'}${Math.abs(pace).toFixed(2)} s`, x + 8, y + 42);
  const bx = x + 8;
  const bw = w - 16;
  ctx.fillStyle = '#101016';
  ctx.fillRect(bx, y + 52, bw, 10);
  w10Rule(ctx, bx + bw / 2, y + 50, bx + bw / 2, y + 64, '#FFFFFF', 1.5);
  if (pace !== null) {
    const f = Math.max(-1, Math.min(1, pace / 1.5));
    ctx.fillStyle = f <= 0 ? '#34D399' : '#FF6B8A';
    ctx.fillRect(f <= 0 ? bx + bw / 2 + f * (bw / 2) : bx + bw / 2, y + 52, Math.abs(f) * (bw / 2), 10);
  }
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText(m.on ? 'ceiling OPEN: shortcuts + boost pads' : 'ceiling CLOSED: everyone ≈ 8.5 s', x + 8, y + h - 8);
}

// ── Meta Loop ──

function drawMetaBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const m = world.meta;
  if (!m) return;
  const t = world.time;
  // Gate
  const g = META_GATE;
  ctx.fillStyle = '#2B2530';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.fillRect(g.x - 8, g.y - 10, 10, g.h + 10);
  ctx.strokeRect(g.x - 8, g.y - 10, 10, g.h + 10);
  ctx.fillRect(g.x + g.w - 2, g.y - 10, 10, g.h + 10);
  ctx.strokeRect(g.x + g.w - 2, g.y - 10, 10, g.h + 10);
  ctx.fillRect(g.x - 8, g.y - 18, g.w + 18, 10);
  ctx.strokeRect(g.x - 8, g.y - 18, g.w + 18, 10);
  const glow = ctx.createRadialGradient(g.x + g.w / 2, g.y + g.h / 2, 4, g.x + g.w / 2, g.y + g.h / 2, 60);
  glow.addColorStop(0, `rgba(253, 230, 138, ${0.55 + 0.2 * Math.sin(t * 5)})`);
  glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(g.x - 40, g.y - 20, g.w + 80, g.h + 40);
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = t * 2 + i * 2.1;
    ctx.beginPath();
    ctx.ellipse(g.x + g.w / 2, g.y + g.h / 2, 12 + i * 5, 34 + i * 6, a * 0.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  wave9Text(ctx, 'EXTRACTION GATE', g.x + g.w / 2, g.y - 26, '#FDE68A', '700 10px "Silkscreen", monospace', 'center');
  // Vault + tier labels
  const locked = m.activeTier < 3;
  wave9Text(ctx, locked ? 'HIGH VAULT · TIER 3 REACH' : 'HIGH VAULT · OPEN', META_VAULT.x + META_VAULT.w / 2, META_VAULT.y - 56, locked ? '#FF8A6B' : '#FDE68A', '700 9px "Silkscreen", monospace', 'center');
  wave9Text(ctx, m.activeTier >= 1 ? 'T1 JUMP SHARDS' : 'T1 · NEEDS +20% JUMP', 1210, 205, m.activeTier >= 1 ? '#38D9E8' : 'rgba(255,255,255,0.4)', '700 9px "Silkscreen", monospace', 'center');
  // Shards
  for (const sh of m.shards) {
    if (sh.taken) continue;
    const pulse = 0.5 + 0.5 * Math.sin(t * 5 + sh.id);
    const col = sh.kind === 'vault' ? '#FDE68A' : sh.kind === 'jump' ? '#38D9E8' : '#F59E0B';
    const rad = glowRadius(sh.kind);
    const gl = ctx.createRadialGradient(sh.x, sh.y, 1, sh.x, sh.y, rad);
    gl.addColorStop(0, col + 'CC');
    gl.addColorStop(1, col + '00');
    ctx.fillStyle = gl;
    ctx.fillRect(sh.x - rad, sh.y - rad, rad * 2, rad * 2);
    const r = 9 + pulse * 2;
    ctx.fillStyle = col;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sh.x, sh.y - r);
    ctx.lineTo(sh.x + r * 0.7, sh.y);
    ctx.lineTo(sh.x, sh.y + r);
    ctx.lineTo(sh.x - r * 0.7, sh.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(sh.x - 1, sh.y - r + 3, 2, 5);
  }
  // Magnet field
  if (m.activeTier >= 2) {
    const p = world.player;
    ctx.strokeStyle = 'rgba(56, 217, 232, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(p.x + p.w / 2, p.y + p.h / 2, META_MAGNET_R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Banking popup
  if (m.phase === 'banking') {
    const bx = world.camera.x + world.viewW / 2 - 170;
    const by = world.camera.y + 130;
    const col = m.on ? '#FDE68A' : '#9CA3AF';
    ctx.fillStyle = 'rgba(5, 5, 8, 0.93)';
    ctx.fillRect(bx, by, 340, 98);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, 340, 98);
    wave9Text(ctx, m.lastExtracted ? 'EXTRACTED' : 'TIME UP', bx + 170, by + 26, col, '700 18px "Chakra Petch", sans-serif', 'center');
    wave9Text(
      ctx,
      m.on ? `+${m.lastBank} META-SHARDS BANKED  ·  TOTAL ${m.meta}` : `RUN WIPED — 0 BANKED (${m.runShards} collected, all lost)`,
      bx + 170,
      by + 50,
      m.on ? '#F59E0B' : '#FF6B8A',
      '700 11px "JetBrains Mono", monospace',
      'center'
    );
    wave9Text(
      ctx,
      m.on ? (m.newTier ? `UNLOCKED · ${META_UPGRADES[m.newTier]}` : `next unlock at ${META_THRESHOLDS[Math.min(2, m.tier)]} banked`) : 'next run starts from zero again',
      bx + 170,
      by + 72,
      m.on && m.newTier ? '#34D399' : 'rgba(255,255,255,0.6)',
      '700 11px "JetBrains Mono", monospace',
      'center'
    );
    wave9Text(ctx, `RUN ${m.run + 1} ▸`, bx + 170, by + 90, 'rgba(255,255,255,0.45)', W10_MONO, 'center');
  }
}

function glowRadius(kind: string): number {
  return kind === 'vault' ? 22 : 18;
}

function drawMetaXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const m = world.meta;
  if (!m) return;
  const cx = world.camera.x + 106;
  const cy = world.camera.y + 190;
  const R = 90;
  ctx.fillStyle = 'rgba(5, 5, 8, 0.9)';
  ctx.fillRect(cx - 98, cy - 100, 196, 206);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - 98, cy - 100, 196, 206);
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('CORE RUN ⊂ META PROGRESSION', cx - 90, cy - 86);
  // Outer loop = meta progression (arc = banked progress toward the next threshold)
  ctx.strokeStyle = m.on ? 'rgba(245, 158, 11, 0.35)' : 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy + 6, R - 8, 0, Math.PI * 2);
  ctx.stroke();
  const nextT = META_THRESHOLDS[Math.min(2, m.tier)];
  const prevT = m.tier === 0 ? 0 : META_THRESHOLDS[m.tier - 1];
  const f = m.tier >= 3 ? 1 : Math.max(0, Math.min(1, (m.meta - prevT) / (nextT - prevT)));
  if (m.on && f > 0) {
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy + 6, R - 8, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2);
    ctx.stroke();
  }
  // Inner loop = the 10 s core run (arc = time left)
  ctx.strokeStyle = 'rgba(56, 217, 232, 0.25)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy + 6, R - 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#38D9E8';
  ctx.beginPath();
  ctx.arc(cx, cy + 6, R - 42, -Math.PI / 2, -Math.PI / 2 + (m.timer / META_RUN_SECONDS) * Math.PI * 2);
  ctx.stroke();
  wave9Text(ctx, `RUN ${m.run}`, cx, cy + 2, '#38D9E8', '700 12px "JetBrains Mono", monospace', 'center');
  wave9Text(ctx, `${m.timer.toFixed(1)}s`, cx, cy + 18, 'rgba(255,255,255,0.7)', '700 10px "JetBrains Mono", monospace', 'center');
  // Upgrade nodes on the outer loop
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (i / 4) * Math.PI * 2 + 0.0;
    const nx = cx + Math.cos(a) * (R - 8);
    const ny = cy + 6 + Math.sin(a) * (R - 8);
    const lit = m.on && m.tier >= i;
    ctx.fillStyle = lit ? '#FDE68A' : '#1B1B22';
    ctx.strokeStyle = lit ? '#F59E0B' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(nx, ny, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    wave9Text(ctx, `R${i + 1}`, nx, ny + 3, lit ? INK : 'rgba(255,255,255,0.45)', '700 8px "JetBrains Mono", monospace', 'center');
  }
  // Core-run → bank arrow
  if (m.phase === 'banking') {
    wave9Text(ctx, m.on ? `▸ +${m.lastBank} BANKED` : '▸ WIPED', cx, cy + 40, m.on ? '#F59E0B' : '#FF6B8A', '700 10px "JetBrains Mono", monospace', 'center');
  }
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText(m.on ? `meta ${m.meta} · tier ${m.tier}/3` : 'no meta loop: runs never connect', cx - 90, cy + 98);
}

function drawWave10Hud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const w = 168;
  const x = world.camera.x + world.viewW - w - 14;
  const y = world.camera.y + 14;
  ctx.textAlign = 'left';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  const rm = world.rootMotion;
  if (rm) {
    const slipping = rm.slip > 2;
    hudPanel(ctx, x, y, w, 26, slipping ? '#FF3366' : rm.on ? '#34D399' : 'rgba(255,255,255,0.22)');
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('FOOT SLIP', x + 10, y + 17);
    ctx.fillStyle = slipping ? '#FF3366' : '#34D399';
    ctx.fillText(`${Math.round(rm.slip)} px/s`, x + 84, y + 17);
    hudPanel(ctx, x, y + 34, w, 26, rm.on ? '#E85D3F' : 'rgba(255,255,255,0.22)');
    ctx.fillStyle = rm.on ? '#FF8A6B' : 'rgba(255,255,255,0.7)';
    ctx.fillText(rm.on ? 'ROOT MOTION' : 'ICE SKATE', x + 10, y + 51);
  }
  const hp = world.haptics;
  if (hp) {
    hudPanel(ctx, x, y, w, 26, hp.on ? '#7DD3FC' : 'rgba(255,255,255,0.22)');
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('SURFACE', x + 10, y + 17);
    ctx.fillStyle = hapSurfaceColor(hp.surface);
    ctx.fillText(hp.surface, x + 84, y + 17);
    drawHapticsController(ctx, world);
  }
  const mc = world.mastery;
  if (mc) {
    const medals = mcMedals(mc.on ? mc.reward : 1);
    hudPanel(ctx, x, y, w, 26, mc.phase === 'running' ? '#F59E0B' : 'rgba(255,255,255,0.22)');
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('TIME', x + 10, y + 17);
    ctx.fillStyle = mc.phase === 'running' ? '#FDE68A' : 'rgba(255,255,255,0.88)';
    ctx.fillText(`${mc.t.toFixed(2)} s`, x + 62, y + 17);
    hudPanel(ctx, x, y + 34, w, 62);
    const rows: [string, number, string][] = [
      ['GOLD', medals.gold, '#FDE68A'],
      ['SILVER', medals.silver, '#E5E7EB'],
      ['BRONZE', medals.bronze, '#D6894F'],
    ];
    rows.forEach(([name, tm, col], i) => {
      const dead = mc.phase === 'running' && mc.t > tm;
      const got = mc.phase === 'finished' && mc.medal === name;
      ctx.fillStyle = dead ? 'rgba(255,255,255,0.22)' : col;
      ctx.fillRect(x + 10, y + 44 + i * 16, 8, 8);
      ctx.fillStyle = got ? '#FFFFFF' : dead ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.75)';
      ctx.fillText(`${name}  ≤ ${tm.toFixed(1)}s${got ? '  ✓' : ''}`, x + 26, y + 52 + i * 16);
    });
  }
  const mt = world.meta;
  if (mt) {
    hudPanel(ctx, x, y, w, 26, mt.phase === 'running' ? (mt.timer < 3 ? '#FF3366' : '#F59E0B') : 'rgba(255,255,255,0.22)');
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText(`RUN ${mt.run}`, x + 10, y + 17);
    ctx.fillStyle = mt.timer < 3 && mt.phase === 'running' ? '#FF3366' : '#FDE68A';
    ctx.fillText(`${mt.timer.toFixed(1)}s`, x + 66, y + 17);
    ctx.fillStyle = '#F59E0B';
    ctx.fillText(`◆${mt.runShards}`, x + 120, y + 17);
    hudPanel(ctx, x, y + 34, w, 82);
    const labels = ['R1  BASE', 'R2  +20% JUMP', 'R3  +25% SPD·MAG', 'R4  HIGH VAULT'];
    labels.forEach((l, i) => {
      const lit = mt.activeTier >= i;
      ctx.fillStyle = lit ? '#FDE68A' : 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + 10, y + 44 + i * 18, 8, 8);
      ctx.fillStyle = lit ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.35)';
      ctx.fillText(l, x + 26, y + 52 + i * 18);
    });
  }
}


// ───────────────────────── Wave 11 scenes ─────────────────────────

const W11_FONT = '700 11px "JetBrains Mono", monospace';

function w11Text(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, size = 10, align: CanvasTextAlign = 'left') {
  wave9Text(ctx, text, x, y, color, `700 ${size}px "JetBrains Mono", monospace`, align);
}

// ── Motion Matching ──

function drawMotionBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const mm = world.motion;
  if (!mm) return;
  const x0 = Math.max(0, Math.floor((world.camera.x - 20) / 100) * 100);
  const x1 = Math.min(MM_WORLD_W, world.camera.x + viewW + 20);
  // Lane ticks + cones: plant a foot, cut, repeat
  for (let x = x0; x <= x1; x += 100) {
    const major = x % 300 === 0;
    w10Rule(ctx, x + 0.5, MM_FLOOR_Y + 6, x + 0.5, MM_FLOOR_Y + (major ? 26 : 14), major ? '#FDE68A' : 'rgba(255,255,255,0.3)', major ? 2 : 1);
    if (major) {
      ctx.fillStyle = '#E85D3F';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 9, MM_FLOOR_Y);
      ctx.lineTo(x + 9, MM_FLOOR_Y);
      ctx.lineTo(x, MM_FLOOR_Y - 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FAF6E8';
      ctx.fillRect(x - 5, MM_FLOOR_Y - 10, 10, 3);
      w11Text(ctx, String(x), x, MM_FLOOR_Y + 42, 'rgba(253,230,138,0.75)', 9, 'center');
    }
  }
  w10Rule(ctx, x0, MM_FLOOR_Y + 6.5, x1, MM_FLOOR_Y + 6.5, 'rgba(255,255,255,0.4)', 1);
  // Pose pop flash on the ground under the hero (OFF baseline only ever triggers it)
  if (mm.popFlash > 0.02) {
    const cx = world.player.x + world.player.w / 2;
    ctx.strokeStyle = `rgba(255, 51, 102, ${mm.popFlash})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, MM_FLOOR_Y + 1, 26 + (1 - mm.popFlash) * 22, 7 + (1 - mm.popFlash) * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawMotionHero(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const mm = world.motion;
  if (!mm) return;
  const p = world.player;
  const f = mm.facing;
  const cx = p.x + p.w / 2;
  const gy = p.y + p.h + p.stepVisualY;
  const air = !p.grounded;
  const pose = mm.pose;
  const feet = [0, 1].map((i) => ({ x: cx + f * pose[i], y: gy - Math.max(0, pose[2 + i]) }));
  const reach = RM_BONE * 2 - 0.6;
  const dxMax = Math.max(Math.abs(feet[0].x - cx), Math.abs(feet[1].x - cx));
  const lowLift = Math.min(pose[2], pose[3]);
  const hipH = air ? RM_REST_HIP - 6 : Math.min(RM_REST_HIP - pose[5], Math.sqrt(Math.max(36, reach * reach - dxMax * dxMax)) + lowLift);
  const hip = { x: cx, y: gy - hipH };
  if (p.grounded) {
    ctx.fillStyle = 'rgba(7, 9, 20, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, gy + 1, p.w * 0.7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const drawLeg = (i: 0 | 1, fill: string) => {
    const sol = solveLeg({ x: hip.x + (i === 0 ? 3 : -3), y: hip.y }, feet[i], RM_BONE, RM_BONE, f);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(sol.hip.x, sol.hip.y);
    ctx.lineTo(sol.knee.x, sol.knee.y);
    ctx.lineTo(sol.foot.x, sol.foot.y);
    ctx.stroke();
    ctx.strokeStyle = fill;
    ctx.lineWidth = 4;
    ctx.stroke();
    const bx = sol.foot.x - 4.5 + (f === 1 ? 1.5 : -1.5);
    ctx.fillStyle = '#FF3366';
    ctx.fillRect(bx, sol.foot.y - 3, 9, 4);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, sol.foot.y - 3, 9, 4);
  };
  drawLeg(1, '#B8AA96');
  drawLeg(0, '#FAF6E8');
  ctx.save();
  ctx.translate(hip.x, hip.y);
  ctx.rotate(f * pose[4]);
  const tailDir = -f;
  const flutter = Math.sin(world.time * 18) * 3;
  const ext = Math.min(10, Math.abs(p.vx) * 0.03);
  ctx.fillStyle = '#FF3366';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tailDir * 8, -9);
  ctx.lineTo(tailDir * (20 + ext), -11 + flutter);
  ctx.lineTo(tailDir * (18 + ext), -3 + flutter);
  ctx.lineTo(tailDir * 6, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = world.frozen ? '#FFD426' : '#FAF6E8';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-p.w / 2, -21, p.w, 24, 5);
  ctx.fill();
  ctx.stroke();
  const eyeX = f === 1 ? 1 : -13;
  ctx.fillStyle = '#0D1026';
  ctx.fillRect(eyeX, -15, 12, 9);
  ctx.fillStyle = '#00E5FF';
  ctx.fillRect(eyeX + (f === 1 ? 6 : 2), -12, 4, 4);
  ctx.fillStyle = '#FF3366';
  ctx.fillRect(-p.w / 2 + 1, -5, p.w - 2, 5);
  ctx.restore();
  // Intent arrow (what the player is asking for) vs the way the rig is facing
  const dir = world.moveDir;
  if (dir !== 0) {
    const ay = p.y - 14;
    const wrong = dir !== f;
    ctx.fillStyle = wrong ? '#FF3366' : '#38D9E8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + dir * 14, ay);
    ctx.lineTo(cx + dir * 2, ay - 7);
    ctx.lineTo(cx + dir * 2, ay + 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (wrong) w11Text(ctx, 'LEGS DISAGREE', cx, ay - 14, '#FF6B8A', 9, 'center');
  }
}

function drawMotionXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const mm = world.motion;
  if (!mm) return;
  const p = world.player;
  const cx = p.x + p.w / 2;
  const by = MM_FLOOR_Y + 22;
  // Predicted future trajectory breadcrumbs
  ctx.setLineDash([5, 5]);
  w10Rule(ctx, cx, by, cx + mm.traj[2], by, mm.on ? 'rgba(56,217,232,0.6)' : 'rgba(255,255,255,0.22)', 2);
  ctx.setLineDash([]);
  MM_TAUS.forEach((tau, i) => {
    const x = cx + mm.traj[i];
    ctx.fillStyle = mm.on ? '#38D9E8' : 'rgba(255,255,255,0.35)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, by, 6 - i, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    w11Text(ctx, `+${tau.toFixed(1)}s`, x, by + 20, mm.on ? '#7DE9F2' : 'rgba(255,255,255,0.45)', 9, 'center');
  });
  // Search panel (screen-pinned)
  const w = 262;
  const h = 134;
  const x = world.camera.x + 14;
  const y = world.camera.y + 84;
  hudPanel(ctx, x, y, w, h, mm.on ? '#E85D3F' : 'rgba(255,255,255,0.22)');
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText(`POSE DB · ${mm.dbSize} entries · q = futurePos + footVel + hipYaw`, x + 8, y + 14);
  const e = MM_DB[mm.best];
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.fillStyle = mm.on ? '#FF8A6B' : 'rgba(255,255,255,0.7)';
  ctx.fillText(`${mm.on ? 'BEST' : 'PLAYING'} #${mm.best} · ${e ? e.clip : '—'} · yaw ${e ? (e.yaw > 0 ? '+1' : '−1') : '—'}`, x + 8, y + 32);
  // Cost bar (stacked terms)
  const bx = x + 8;
  const bw = w - 16;
  ctx.fillStyle = '#101016';
  ctx.fillRect(bx, y + 40, bw, 10);
  const scale = 0.5;
  let cur = 0;
  const seg = (v: number, col: string) => {
    const wv = Math.min(bw - cur, (Math.max(0, v) / scale) * bw);
    ctx.fillStyle = col;
    ctx.fillRect(bx + cur, y + 40, wv, 10);
    cur += wv;
  };
  seg(mm.costTraj, '#38D9E8');
  seg(mm.costFoot, '#F59E0B');
  seg(mm.costYaw, '#A78BFA');
  seg(mm.costPhase, '#34D399');
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText('cost: traj · foot · yaw · phase', bx, y + 63);
  // Database search heat strip
  const cell = bw / MM_DB.length;
  for (let i = 0; i < MM_DB.length; i++) {
    const c = mm.costs[i];
    const a = Math.max(0.08, 1 - Math.min(1, c * 2.2));
    ctx.fillStyle = `rgba(232, 93, 63, ${a})`;
    ctx.fillRect(bx + i * cell, y + 70, Math.max(1, cell), 22);
  }
  w10Rule(ctx, bx + (mm.best + 0.5) * cell, y + 66, bx + (mm.best + 0.5) * cell, y + 96, '#FFFFFF', 2);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText('search heat (bright = low cost)', bx, y + 108);
  ctx.fillStyle = mm.on ? '#34D399' : '#FF6B8A';
  ctx.fillText(
    mm.on ? `inertialized blend · latency ${mm.latencyMs} ms` : `canned ${mm.sm}${mm.pend ? ` → ${mm.pend} in ${Math.max(0, mm.pendT).toFixed(2)}s` : ''} · pops ${mm.pops}`,
    bx,
    y + 124
  );
}

// ── Adaptive Triggers ──

function drawTriggerBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const tr = world.trigger;
  if (!tr) return;
  const t = world.time;
  // Targets on posts (low ground board, mid post, high post — jump to line the bolt up)
  tr.targets.forEach((tg, i) => {
    ctx.fillStyle = '#25252E';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.fillRect(tg.x - 4, tg.y + tg.r, 8, TRIG_FLOOR_Y - tg.y - tg.r);
    ctx.strokeRect(tg.x - 4, tg.y + tg.r, 8, TRIG_FLOOR_Y - tg.y - tg.r);
    ctx.fillRect(tg.x - 18, TRIG_FLOOR_Y - 7, 36, 7);
    ctx.strokeRect(tg.x - 18, TRIG_FLOOR_Y - 7, 36, 7);
    if (!tg.alive) {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    const flash = tg.flash > 0;
    const rings = [tg.r, tg.r * 0.68, tg.r * 0.36];
    rings.forEach((r, k) => {
      ctx.fillStyle = flash ? '#FFFFFF' : k % 2 === 0 ? '#FAF6E8' : '#FF3366';
      ctx.beginPath();
      ctx.arc(tg.x, tg.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (k === 0) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    });
    w11Text(ctx, ['GROUND', 'JUMP', 'APEX'][i], tg.x, tg.y - tg.r - 8, 'rgba(255,255,255,0.5)', 9, 'center');
  });
  // Bolts
  for (const b of tr.bolts) {
    const dir = Math.sign(b.vx) || 1;
    const len = b.heavy ? 90 : 34;
    ctx.lineCap = 'round';
    ctx.strokeStyle = b.heavy ? 'rgba(56,217,232,0.35)' : 'rgba(253,230,138,0.3)';
    ctx.lineWidth = b.heavy ? 9 : 5;
    ctx.beginPath();
    ctx.moveTo(b.x - dir * len, b.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = b.heavy ? '#E0FBFF' : '#FDE68A';
    ctx.lineWidth = b.heavy ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(b.x - dir * len, b.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  void t;
}

/** The weapon in the hero's hands: bow string / rifle charge follows the live trigger travel. */
function drawTriggerWeapon(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const tr = world.trigger;
  if (!tr) return;
  const p = world.player;
  const f = p.facing;
  const cx = p.x + p.w / 2;
  const cy = p.y + 14;
  ctx.save();
  ctx.translate(cx + f * 12, cy);
  ctx.scale(f, 1);
  ctx.lineCap = 'round';
  if (tr.weapon === 'BOW') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(8, 0, 22, -1.15, 1.15);
    ctx.stroke();
    ctx.strokeStyle = '#E85D3F';
    ctx.lineWidth = 3;
    ctx.stroke();
    const pull = tr.travel * 16;
    ctx.strokeStyle = '#FAF6E8';
    ctx.lineWidth = 1.5;
    const tipY = Math.sin(1.15) * 22;
    const tipX = 8 + Math.cos(1.15) * 22;
    ctx.beginPath();
    ctx.moveTo(tipX, -tipY);
    ctx.lineTo(tipX - pull, 0);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    if (tr.armed && tr.travel > 0.02) {
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tipX - pull, 0);
      ctx.lineTo(tipX - pull + 26, 0);
      ctx.stroke();
    }
  } else {
    const jam = tr.weapon === 'JAMMED';
    const col = jam ? '#FF3366' : '#38D9E8';
    ctx.fillStyle = '#2B2530';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.fillRect(-4, -5, 46, 10);
    ctx.strokeRect(-4, -5, 46, 10);
    ctx.fillStyle = col;
    const charge = jam ? 0.35 + (tr.travel > 0.3 ? Math.sin(world.time * 70) * 0.05 : 0) : Math.min(1, tr.travel / 0.65);
    ctx.fillRect(0, -2, 38 * charge, 4);
    ctx.fillRect(40, -3, 4, 6);
  }
  if (tr.muzzle > 0.02) {
    ctx.fillStyle = `rgba(255, 255, 255, ${tr.muzzle})`;
    ctx.beginPath();
    ctx.arc(tr.weapon === 'BOW' ? 38 : 48, 0, 6 + tr.muzzle * 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Always-on trigger gauge: weapon chips, travel bar with the Break Wall, force meter and state chip. */
function drawTriggerGauge(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const tr = world.trigger;
  if (!tr) return;
  const w = 388;
  const h = 84;
  const x = world.camera.x + world.viewW / 2 - w / 2;
  const y = world.camera.y + 442;
  const stateCol = tr.state === 'BREAK' ? '#FF3366' : tr.state === 'WALL' ? '#F59E0B' : '#34D399';
  hudPanel(ctx, x, y, w, h, stateCol);
  TRIG_WEAPONS.forEach((wp, i) => {
    const on = tr.weapon === wp;
    const cx0 = x + 8 + i * 94;
    ctx.fillStyle = on ? (wp === 'JAMMED' ? '#FF3366' : '#E85D3F') : '#15151B';
    ctx.fillRect(cx0, y + 7, 88, 16);
    ctx.strokeStyle = on ? '#FFFFFF' : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx0, y + 7, 88, 16);
    w11Text(ctx, `${i + 1} ${wp}`, cx0 + 44, y + 19, on ? '#FFFFFF' : 'rgba(255,255,255,0.45)', 10, 'center');
  });
  w11Text(ctx, tr.on ? 'ADAPTIVE' : 'LINEAR', x + w - 8, y + 19, tr.on ? '#FF8A6B' : 'rgba(255,255,255,0.5)', 10, 'right');
  const bx = x + 10;
  const bw = w - 20;
  const by = y + 30;
  ctx.fillStyle = '#0C0C11';
  ctx.fillRect(bx, by, bw, 16);
  if (tr.on && tr.weapon !== 'JAMMED') {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
    ctx.fillRect(bx + bw * 0.45, by, bw * (TRIG_BREAK - 0.45), 16);
    ctx.fillStyle = 'rgba(255, 51, 102, 0.28)';
    ctx.fillRect(bx + bw * TRIG_BREAK, by, bw * 0.08, 16);
    w10Rule(ctx, bx + bw * TRIG_BREAK, by - 3, bx + bw * TRIG_BREAK, by + 19, '#FFFFFF', 2);
    w11Text(ctx, 'BREAK WALL', bx + bw * TRIG_BREAK, by + 29, '#FDE68A', 8, 'center');
  } else if (tr.on) {
    ctx.fillStyle = 'rgba(255, 51, 102, 0.35)';
    ctx.fillRect(bx + bw * 0.35, by, bw * 0.65, 16);
    w10Rule(ctx, bx + bw * 0.35, by - 3, bx + bw * 0.35, by + 19, '#FF3366', 2);
    w11Text(ctx, 'JAM', bx + bw * 0.35, by + 29, '#FF6B8A', 8, 'center');
  }
  ctx.fillStyle = stateCol;
  ctx.fillRect(bx, by, bw * tr.travel, 16);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, bw, 16);
  w10Rule(ctx, bx + bw * tr.travel, by - 2, bx + bw * tr.travel, by + 18, '#FFFFFF', 2);
  w11Text(ctx, `TRAVEL ${Math.round(tr.travel * 100)}%`, x + 10, y + 74, 'rgba(255,255,255,0.85)', 10);
  w11Text(ctx, `FORCE ${tr.force.toFixed(1)} N`, x + 142, y + 74, '#FDE68A', 10);
  w11Text(ctx, tr.state, x + w - 10, y + 74, stateCol, 11, 'right');
}

function drawTriggerXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const tr = world.trigger;
  if (!tr) return;
  const w = 252;
  const h = 168;
  const x = world.camera.x + 14;
  const y = world.camera.y + 84;
  hudPanel(ctx, x, y, w, h, 'rgba(255,255,255,0.22)');
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('FORCE (N) vs TRIGGER TRAVEL (%)', x + 8, y + 14);
  const px = x + 34;
  const py = y + 26;
  const pw = w - 46;
  const ph = h - 54;
  const fmax = TRIG_FINGER_MAX;
  const X = (t: number) => px + t * pw;
  const Y = (f: number) => py + ph - (Math.min(fmax, f) / fmax) * ph;
  ctx.fillStyle = '#0C0C11';
  ctx.fillRect(px, py, pw, ph);
  // Break-wall zone
  if (tr.on && tr.weapon !== 'JAMMED') {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.2)';
    ctx.fillRect(X(0.45), py, X(TRIG_BREAK) - X(0.45), ph);
    ctx.fillStyle = 'rgba(255, 51, 102, 0.22)';
    ctx.fillRect(X(TRIG_BREAK), py, X(TRIG_BREAK + 0.08) - X(TRIG_BREAK), ph);
  }
  // Grid
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let k = 0; k <= 4; k++) {
    ctx.beginPath();
    ctx.moveTo(px, py + (ph * k) / 4);
    ctx.lineTo(px + pw, py + (ph * k) / 4);
    ctx.stroke();
  }
  // OFF baseline (linear spring)
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let k = 0; k <= 40; k++) {
    const t = k / 40;
    const f = trigForce(tr.weapon, t, tr.wall, false);
    if (k === 0) ctx.moveTo(X(t), Y(f));
    else ctx.lineTo(X(t), Y(f));
  }
  ctx.stroke();
  ctx.setLineDash([]);
  if (tr.on) {
    ctx.strokeStyle = tr.weapon === 'JAMMED' ? '#FF3366' : '#FF8A6B';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let k = 0; k <= 100; k++) {
      const t = k / 100;
      const f = trigForce(tr.weapon, t, tr.wall, true);
      if (k === 0) ctx.moveTo(X(t), Y(f));
      else ctx.lineTo(X(t), Y(f));
    }
    ctx.stroke();
  }
  // Finger force line
  if (tr.held) w10Rule(ctx, px, Y(tr.fingerF), px + pw, Y(tr.fingerF), 'rgba(125,211,252,0.6)', 1);
  // Live pull trace + cursor dot
  if (tr.trace.length > 1) {
    ctx.strokeStyle = 'rgba(253,230,138,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    tr.trace.forEach((s, i) => (i === 0 ? ctx.moveTo(X(s.t), Y(s.f)) : ctx.lineTo(X(s.t), Y(s.f))));
    ctx.stroke();
  }
  ctx.fillStyle = tr.state === 'BREAK' ? '#FF3366' : '#FFFFFF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(X(tr.travel), Y(tr.force), 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillText('0', px - 4, py + ph + 12);
  ctx.fillText('50', X(0.5) - 6, py + ph + 12);
  ctx.fillText('100%', px + pw - 24, py + ph + 12);
  ctx.fillText(`${fmax}N`, x + 6, py + 8);
  ctx.fillText('0N', x + 10, py + ph);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText(tr.on ? 'solid = sculpted · dashed = linear spring' : 'linear spring: no wall, no click', x + 8, y + h - 8);
}

// ── Turn Curves ──

function drawTurnBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const tn = world.turn;
  if (!tn) return;
  const c = TURN_PIVOT;
  // Arena rings + 30° ticks
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (const r of [120, 165, 200]) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let a = 0; a < 360; a += 30) {
    const rad = (a * Math.PI) / 180;
    w10Rule(ctx, c.x + Math.cos(rad) * 214, c.y + Math.sin(rad) * 214, c.x + Math.cos(rad) * 224, c.y + Math.sin(rad) * 224, 'rgba(255,255,255,0.28)', 1);
  }
  for (const t of tn.targets) {
    const x = c.x + Math.cos(t.ang) * t.R;
    const y = c.y + Math.sin(t.ang) * t.R;
    if (!t.alive) continue;
    const flank = t.kind === 'flank';
    const col = flank ? '#FF3366' : t.kind === 'fast' ? '#F59E0B' : '#38D9E8';
    ctx.fillStyle = t.flash > 0 ? '#FFFFFF' : '#FAF6E8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1.5, t.r * 0.18), 0, Math.PI * 2);
    ctx.fill();
    if (flank) {
      ctx.strokeStyle = 'rgba(255,51,102,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, t.r + 6, -Math.PI / 2, -Math.PI / 2 + (t.ttl / 2.6) * Math.PI * 2);
      ctx.stroke();
    }
  }
  // Fired beam
  if (tn.beam > 0.02) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = tn.beamHit ? `rgba(253,230,138,${tn.beam})` : `rgba(56,217,232,${tn.beam * 0.8})`;
    ctx.lineWidth = 2 + tn.beam * 5;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x + Math.cos(tn.beamAng) * 250, c.y + Math.sin(tn.beamAng) * 250);
    ctx.stroke();
  }
}

function drawTurret(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const tn = world.turn;
  if (!tn) return;
  const c = TURN_PIVOT;
  // Pylon
  ctx.fillStyle = '#25252E';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.fillRect(c.x - 10, c.y + 12, 20, TURN_FLOOR_Y - c.y - 12);
  ctx.strokeRect(c.x - 10, c.y + 12, 20, TURN_FLOOR_Y - c.y - 12);
  ctx.fillRect(c.x - 34, TURN_FLOOR_Y - 10, 68, 10);
  ctx.strokeRect(c.x - 34, TURN_FLOOR_Y - 10, 68, 10);
  // Laser sight
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = tn.on ? 'rgba(52, 211, 153, 0.55)' : 'rgba(255, 107, 138, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y);
  ctx.lineTo(c.x + Math.cos(tn.aim) * 240, c.y + Math.sin(tn.aim) * 240);
  ctx.stroke();
  ctx.setLineDash([]);
  // Barrel
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(tn.aim);
  ctx.fillStyle = '#2B2530';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.fillRect(0, -6, 46, 12);
  ctx.strokeRect(0, -6, 46, 12);
  ctx.fillStyle = '#E85D3F';
  ctx.fillRect(36, -4, 10, 8);
  ctx.restore();
  ctx.fillStyle = '#FAF6E8';
  ctx.beginPath();
  ctx.arc(c.x, c.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#00E5FF';
  ctx.fillRect(c.x - 5, c.y - 3, 10, 6);
}

function drawTurnStickGauge(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const tn = world.turn;
  if (!tn) return;
  const w = 340;
  const h = 70;
  const x = world.camera.x + world.viewW / 2 - w / 2;
  const y = world.camera.y + 448;
  hudPanel(ctx, x, y, w, h, tn.zone === 'BOOST' ? '#F59E0B' : 'rgba(255,255,255,0.22)');
  const bx = x + 14;
  const bw = w - 28;
  const by = y + 24;
  ctx.fillStyle = '#0C0C11';
  ctx.fillRect(bx, by, bw, 14);
  const mid = bx + bw / 2;
  const inner = (bw / 2) * TURN_ZONE;
  ctx.fillStyle = 'rgba(56,217,232,0.2)';
  ctx.fillRect(mid - inner, by, inner * 2, 14);
  ctx.fillStyle = 'rgba(245,158,11,0.24)';
  ctx.fillRect(bx, by, bw / 2 - inner, 14);
  ctx.fillRect(mid + inner, by, bw / 2 - inner, 14);
  w10Rule(ctx, mid - inner, by - 2, mid - inner, by + 16, 'rgba(255,255,255,0.4)', 1);
  w10Rule(ctx, mid + inner, by - 2, mid + inner, by + 16, 'rgba(255,255,255,0.4)', 1);
  w10Rule(ctx, mid, by - 2, mid, by + 16, 'rgba(255,255,255,0.7)', 1.5);
  const nx = mid + tn.delta * (bw / 2);
  ctx.fillStyle = tn.zone === 'BOOST' ? '#F59E0B' : '#38D9E8';
  ctx.fillRect(Math.min(mid, nx), by + 3, Math.abs(nx - mid), 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillRect(nx - 3, by - 4, 6, 22);
  ctx.strokeRect(nx - 3, by - 4, 6, 22);
  w11Text(ctx, `STICK ${tn.delta >= 0 ? '+' : '−'}${Math.abs(tn.delta).toFixed(2)}  ·  ${tn.src.toUpperCase()}`, x + 14, y + 16, 'rgba(255,255,255,0.8)', 10);
  w11Text(ctx, tn.on ? 'S-CURVE' : 'FLAT LINEAR', x + w - 14, y + 16, tn.on ? '#34D399' : '#FF8A8A', 10, 'right');
  w11Text(ctx, 'PRECISION', mid, by + 30, '#7DE9F2', 8, 'center');
  w11Text(ctx, 'BOOST', bx + (bw / 2 - inner) / 2, by + 30, '#FDE68A', 8, 'center');
  w11Text(ctx, 'BOOST', bx + bw - (bw / 2 - inner) / 2, by + 30, '#FDE68A', 8, 'center');
  w11Text(ctx, `${Math.round(Math.abs(tn.omega))} °/s`, x + w / 2, y + 62, tn.zone === 'BOOST' ? '#FDE68A' : '#FFFFFF', 12, 'center');
}

function drawTurnXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const tn = world.turn;
  if (!tn) return;
  const c = TURN_PIVOT;
  // Hit cones: the angular tolerance the beam must land inside
  for (const t of tn.targets) {
    if (!t.alive) continue;
    const rad = Math.atan2(t.r, t.R) + 0.012;
    ctx.fillStyle = 'rgba(253, 230, 138, 0.14)';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.arc(c.x, c.y, t.R + t.r, t.ang - rad, t.ang + rad);
    ctx.closePath();
    ctx.fill();
  }
  const w = 252;
  const h = 188;
  const x = world.camera.x + 14;
  const y = world.camera.y + 84;
  hudPanel(ctx, x, y, w, h, 'rgba(255,255,255,0.22)');
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fillText('STICK INPUT → ANGULAR VELOCITY (°/s)', x + 8, y + 14);
  const px = x + 36;
  const py = y + 26;
  const pw = w - 50;
  const ph = h - 58;
  const ymax = Math.max(TURN_BOOST_MAX, 320) * Math.max(0.4, tn.base) * 1.05;
  const X = (d: number) => px + d * pw;
  const Y = (v: number) => py + ph - (Math.min(ymax, v) / ymax) * ph;
  ctx.fillStyle = '#0C0C11';
  ctx.fillRect(px, py, pw, ph);
  ctx.fillStyle = 'rgba(56, 217, 232, 0.16)';
  ctx.fillRect(px, py, pw * TURN_ZONE, ph);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.2)';
  ctx.fillRect(px + pw * TURN_ZONE, py, pw * (1 - TURN_ZONE), ph);
  w11Text(ctx, 'PRECISION', px + (pw * TURN_ZONE) / 2, py + 12, '#7DE9F2', 8, 'center');
  w11Text(ctx, 'BOOST', px + pw * (TURN_ZONE + (1 - TURN_ZONE) / 2), py + 12, '#FDE68A', 8, 'center');
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let k = 1; k < 4; k++) {
    ctx.beginPath();
    ctx.moveTo(px, py + (ph * k) / 4);
    ctx.lineTo(px + pw, py + (ph * k) / 4);
    ctx.stroke();
  }
  const curve = (on: boolean, stroke: string, dash: number[], lw: number) => {
    ctx.setLineDash(dash);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let k = 0; k <= 60; k++) {
      const d = k / 60;
      const v = Math.abs(turnRate(d, on, tn.base, tn.exp));
      if (k === 0) ctx.moveTo(X(d), Y(v));
      else ctx.lineTo(X(d), Y(v));
    }
    ctx.stroke();
    ctx.setLineDash([]);
  };
  curve(false, 'rgba(255,255,255,0.55)', [5, 4], 1.5);
  curve(true, tn.on ? '#34D399' : 'rgba(52,211,153,0.35)', [], tn.on ? 2.6 : 1.5);
  // Live cursor dot
  const dd = Math.abs(tn.delta);
  const ww = Math.abs(tn.omega);
  ctx.fillStyle = tn.zone === 'BOOST' ? '#F59E0B' : '#38D9E8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(X(dd), Y(ww), 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.font = W10_MONO;
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillText('0', px - 4, py + ph + 12);
  ctx.fillText('stick travel', px + pw / 2 - 28, py + ph + 12);
  ctx.fillText('1.0', px + pw - 14, py + ph + 12);
  ctx.fillText(`${Math.round(ymax)}`, x + 6, py + 8);
  ctx.fillText('0', x + 22, py + ph);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText(tn.on ? `solid = S-curve (boost ^${tn.exp.toFixed(1)}) · dashed = flat` : 'dashed = flat linear (active)', x + 8, y + h - 8);
}

// ── Difficulty Pacing ──

const PACE_CURVE_Y0 = 190;
const PACE_CURVE_H = 92;

function drawPacingBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const pc = world.pacing;
  if (!pc) return;
  const t = world.time;
  const on = pc.on;
  // Stage bands on the floor + breather tint
  PACE_STAGES.forEach((s, i) => {
    ctx.fillStyle = s.color;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(s.x0, PACE_FLOOR_Y - 3, s.x1 - s.x0, 3);
    ctx.globalAlpha = 1;
    if (on && i === 2) {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.05)';
      ctx.fillRect(s.x0, 100, s.x1 - s.x0, PACE_FLOOR_Y - 100);
    }
    // Stage gate
    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(s.x0, PACE_FLOOR_Y - 120, 3, 120);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? s.color : INK;
        ctx.fillRect(s.x0 + 3 + c * 9, PACE_FLOOR_Y - 120 + r * 9, 9, 9);
      }
    }
    w11Text(ctx, `${s.id}: ${s.name}`, s.x0 + 20, PACE_FLOOR_Y - 130, s.color, 11, 'center');
    if (on) w11Text(ctx, s.beat, s.x0 + 20, PACE_FLOOR_Y - 144, 'rgba(255,255,255,0.55)', 9, 'center');
  });
  // Finish flag
  ctx.fillStyle = '#E5E7EB';
  ctx.fillRect(PACE_FINISH_X, PACE_FLOOR_Y - 120, 3, 120);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#FAF6E8' : '#070914';
      ctx.fillRect(PACE_FINISH_X + 3 + c * 9, PACE_FLOOR_Y - 120 + r * 9, 9, 9);
    }
  }
  w11Text(ctx, 'FINISH', PACE_FINISH_X + 20, PACE_FLOOR_Y - 130, '#FAF6E8', 11, 'center');
  // Hazards
  for (const h of pc.hazards) {
    if (h.alpha < 0.03) continue;
    if (h.x < world.camera.x - 80 || h.x > world.camera.x + world.viewW + 80) continue;
    ctx.globalAlpha = Math.min(1, h.alpha);
    if (h.kind === 'spike') {
      const n = Math.max(2, Math.round(h.w / 11));
      const tw = h.w / n;
      ctx.fillStyle = '#FF3366';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      for (let k = 0; k < n; k++) {
        ctx.beginPath();
        ctx.moveTo(h.x + k * tw, PACE_FLOOR_Y);
        ctx.lineTo(h.x + k * tw + tw / 2, PACE_FLOOR_Y - 24);
        ctx.lineTo(h.x + (k + 1) * tw, PACE_FLOOR_Y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else {
      const y = paceDroneY(h, t);
      const x = h.x + 11;
      ctx.strokeStyle = 'rgba(255, 107, 74, 0.25)';
      ctx.setLineDash([3, 5]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, PACE_FLOOR_Y - 20);
      ctx.lineTo(x, PACE_FLOOR_Y - 130);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      const sp = (t * 14) % (Math.PI * 2);
      w10Rule(ctx, x - 13 * Math.cos(sp), y - 12, x + 13 * Math.cos(sp), y - 12, '#FDE68A', 2);
    }
    ctx.globalAlpha = 1;
  }
  // Death flash vignette + cleared banner (screen-pinned)
  if (pc.deathFlash > 0.02) {
    ctx.fillStyle = `rgba(255, 51, 102, ${pc.deathFlash * 0.22})`;
    ctx.fillRect(world.camera.x, world.camera.y, world.viewW, 540);
  }
  if (pc.phase === 'cleared') {
    const bx = world.camera.x + world.viewW / 2 - 150;
    const by = world.camera.y + 150;
    ctx.fillStyle = 'rgba(5, 5, 8, 0.92)';
    ctx.fillRect(bx, by, 300, 70);
    ctx.strokeStyle = on ? '#FDE68A' : '#9CA3AF';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, 300, 70);
    wave9Text(ctx, 'GAUNTLET CLEARED', bx + 150, by + 28, on ? '#FDE68A' : '#E5E7EB', '700 18px "Chakra Petch", sans-serif', 'center');
    w11Text(ctx, `${pc.clears} clear${pc.clears === 1 ? '' : 's'} · ${pc.deaths} death${pc.deaths === 1 ? '' : 's'}${on ? '' : ' · flat grind'}`, bx + 150, by + 52, 'rgba(255,255,255,0.8)', 11, 'center');
  }
}

function drawPacingXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const pc = world.pacing;
  if (!pc) return;
  const yOf = (i: number) => PACE_CURVE_Y0 - i * PACE_CURVE_H;
  const x0 = PACE_START_X;
  const x1 = PACE_FINISH_X;
  // Plot backdrop across the whole stage
  ctx.fillStyle = 'rgba(5, 5, 8, 0.7)';
  ctx.fillRect(x0 - 12, yOf(1) - 14, x1 - x0 + 24, PACE_CURVE_H + 28);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 - 12, yOf(1) - 14, x1 - x0 + 24, PACE_CURVE_H + 28);
  w10Rule(ctx, x0 - 12, yOf(1), x1 + 12, yOf(1), 'rgba(255,255,255,0.1)', 1);
  w10Rule(ctx, x0 - 12, yOf(0), x1 + 12, yOf(0), 'rgba(255,255,255,0.25)', 1);
  PACE_STAGES.forEach((s) => {
    ctx.fillStyle = s.color;
    ctx.globalAlpha = 0.07;
    ctx.fillRect(s.x0, yOf(1) - 14, s.x1 - s.x0, PACE_CURVE_H + 28);
    ctx.globalAlpha = 1;
    w10Rule(ctx, s.x0, yOf(1) - 14, s.x0, yOf(0) + 14, 'rgba(255,255,255,0.18)', 1);
    w11Text(ctx, `${s.id} ${s.beat}`, s.x0 + 8, yOf(1) - 3, s.color, 9);
  });
  w11Text(ctx, 'INTENSITY', x0 - 6, yOf(1) + 12, 'rgba(255,255,255,0.45)', 8);
  // Flat OFF line
  ctx.setLineDash([7, 5]);
  w10Rule(ctx, x0, yOf(1), x1, yOf(1), pc.on ? 'rgba(255,255,255,0.4)' : '#FF3366', pc.on ? 1.5 : 3);
  ctx.setLineDash([]);
  // Live curve (filled)
  ctx.beginPath();
  ctx.moveTo(x0, yOf(0));
  for (let x = x0; x <= x1; x += 10) ctx.lineTo(x, yOf(paceIntensity(x, pc.on, pc.contrast)));
  ctx.lineTo(x1, yOf(0));
  ctx.closePath();
  ctx.fillStyle = pc.on ? 'rgba(245, 158, 11, 0.16)' : 'rgba(255, 51, 102, 0.1)';
  ctx.fill();
  ctx.strokeStyle = pc.on ? '#FDE68A' : 'rgba(255, 107, 138, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 4) {
    const i = paceIntensity(x, pc.on, pc.contrast);
    // Break the polyline at the sawtooth drops
    const atEdge = PACE_STAGES.some((s) => Math.abs(x - s.x0) < 2.5 && s.x0 > x0);
    if (x === x0 || atEdge) ctx.moveTo(x, yOf(i));
    else ctx.lineTo(x, yOf(i));
  }
  ctx.stroke();
  // Ghosts of hazards the curve currently suppresses
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1;
  for (const h of pc.hazards) {
    if (h.alpha > 0.5 || h.x < world.camera.x - 40 || h.x > world.camera.x + world.viewW + 40) continue;
    if (h.kind === 'spike') ctx.strokeRect(h.x, PACE_FLOOR_Y - 24, h.w, 24);
    else {
      ctx.beginPath();
      ctx.arc(h.x + 11, PACE_FLOOR_Y - 75, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  // Player marker advancing along the curve
  const p = world.player;
  const cx = Math.max(x0, Math.min(x1, p.x + p.w / 2));
  const iNow = pc.intensity;
  ctx.setLineDash([2, 4]);
  w10Rule(ctx, cx, yOf(iNow), cx, p.y - 6, 'rgba(255,255,255,0.35)', 1);
  ctx.setLineDash([]);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, yOf(iNow), 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  w11Text(ctx, `${Math.round(iNow * 100)}%`, cx, yOf(iNow) - 12, '#FFFFFF', 11, 'center');
}

function drawWave11Hud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const w = 176;
  const x = world.camera.x + world.viewW - w - 14;
  const y = world.camera.y + 14;
  ctx.textAlign = 'left';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  const row = (yy: number, label: string, value: string, vx: number, border: string, valueCol: string) => {
    hudPanel(ctx, x, yy, w, 26, border);
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText(label, x + 10, yy + 17);
    ctx.fillStyle = valueCol;
    ctx.fillText(value, x + vx, yy + 17);
  };
  const mm = world.motion;
  if (mm) {
    row(y, 'ENGINE', mm.on ? 'MOTION MATCH' : 'STATE MACHINE', 66, mm.on ? '#E85D3F' : 'rgba(255,255,255,0.22)', mm.on ? '#FF8A6B' : 'rgba(255,255,255,0.8)');
    row(y + 34, 'TURN LAG', `${mm.latencyMs} ms`, 84, mm.latencyMs > 120 ? '#FF3366' : '#34D399', mm.latencyMs > 120 ? '#FF6B8A' : '#34D399');
    if (!mm.on) row(y + 68, 'POSE POPS', String(mm.pops), 94, mm.popFlash > 0.2 ? '#FF3366' : 'rgba(255,255,255,0.22)', '#FF6B8A');
  }
  const tr = world.trigger;
  if (tr) {
    row(y, 'HITS', `${tr.hits} / ${tr.shots} shots`, 52, 'rgba(255,255,255,0.22)', '#FDE68A');
    row(y + 34, 'PULL TIME', tr.lastPull > 0 ? `${tr.lastPull.toFixed(2)} s` : '— —', 90, tr.on ? '#E85D3F' : 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0.85)');
    if (tr.dry > 0) row(y + 68, 'DRY CLICKS', String(tr.dry), 100, '#FF3366', '#FF6B8A');
  }
  const tn = world.turn;
  if (tn) {
    row(y, 'HITS', `${tn.hits} / ${tn.shots} shots`, 52, 'rgba(255,255,255,0.22)', '#FDE68A');
    row(y + 34, 'PEAK FLICK', `${Math.round(tn.peak)} °/s`, 98, tn.on ? '#34D399' : 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0.85)');
  }
  const pc = world.pacing;
  if (pc) {
    const st = PACE_STAGES[pc.stage];
    row(y, st.id, pc.on ? st.beat : st.name, 38, st.color, st.color);
    hudPanel(ctx, x, y + 34, w, 26, pc.intensity > 0.8 ? '#FF3366' : pc.intensity < 0.35 ? '#34D399' : '#F59E0B');
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('INTENSITY', x + 10, y + 51);
    ctx.fillStyle = '#101016';
    ctx.fillRect(x + 84, y + 41, 80, 10);
    ctx.fillStyle = pc.intensity > 0.8 ? '#FF3366' : pc.intensity < 0.35 ? '#34D399' : '#F59E0B';
    ctx.fillRect(x + 84, y + 41, 80 * pc.intensity, 10);
    row(y + 68, 'CLEARS', `${pc.clears}  ·  DEATHS ${pc.deaths}`, 66, 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0.88)');
  }
}


// ───────────────────────── Wave 12 study scenes ─────────────────────────

const w12Hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Crisp square-cornered state tag (X-Ray). */
function w12Chip(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, color: string) {
  ctx.font = '700 9px "JetBrains Mono", monospace';
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = 'rgba(5,5,8,0.88)';
  ctx.fillRect(cx - w / 2, y, w, 15);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - w / 2, y, w, 15);
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, cx, y + 11);
  ctx.textAlign = 'left';
}

function w12Arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, width = 2) {
  w10Rule(ctx, x0, y0, x1, y1, color, width);
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - Math.cos(a - 0.45) * 9, y1 - Math.sin(a - 0.45) * 9);
  ctx.lineTo(x1 - Math.cos(a + 0.45) * 9, y1 - Math.sin(a + 0.45) * 9);
  ctx.closePath();
  ctx.fill();
}

/** Jagged electric arc between two points (re-rolled ~18× / s). */
function w12Arc(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, seed: number, time: number, color: string, width = 2, amp = 9) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(3, Math.round(len / 12));
  const nx = -(y1 - y0) / (len || 1);
  const ny = (x1 - x0) / (len || 1);
  const tick = Math.floor(time * 18);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i < n; i++) {
    const f = i / n;
    const off = (w12Hash(seed * 31 + i * 7 + tick * 13) - 0.5) * 2 * amp;
    ctx.lineTo(x0 + (x1 - x0) * f + nx * off, y0 + (y1 - y0) * f + ny * off);
  }
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function w12Nearest(b: { x: number; y: number; w: number; h: number }, px: number, py: number) {
  return { x: Math.max(b.x, Math.min(px, b.x + b.w)), y: Math.max(b.y, Math.min(py, b.y + b.h)) };
}

// ── Systemic Design ──

const SYS_LABELS: Record<SysNode, string> = { coil: 'ELECTRIC COIL', crate: 'METAL CRATE', puddle: 'WATER PUDDLE', receiver: 'GATE RECEIVER' };

function sysEdgePoints(boxes: Record<SysNode, { x: number; y: number; w: number; h: number }>, e: { a: SysNode; b: SysNode }) {
  const A = boxes[e.a];
  const B = boxes[e.b];
  const pa = w12Nearest(A, B.x + B.w / 2, B.y + B.h / 2);
  const pb = w12Nearest(B, pa.x, pa.y);
  const pa2 = w12Nearest(A, pb.x, pb.y);
  return { x0: pa2.x, y0: Math.min(pa2.y, A.y + 10), x1: pb.x, y1: Math.min(pb.y, B.y + 10) };
}

function drawSystemicBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const sy = world.systemic;
  if (!sy) return;
  const t = world.time;
  const boxes = sysBoxes(sy);
  const on = sy.on;

  // Floor tick marks so slides are readable
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let x = 40; x < SYS_WORLD_W; x += 40) ctx.fillRect(x, SYS_FLOOR_Y + 10, 2, x % 200 === 0 ? 10 : 5);

  // Goal flag
  const g = SYS_GOAL;
  ctx.fillStyle = 'rgba(52,211,153,0.10)';
  ctx.fillRect(g.x, g.y, g.w, g.h);
  ctx.strokeStyle = 'rgba(52,211,153,0.55)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(g.x, g.y, g.w, g.h);
  ctx.setLineDash([]);
  ctx.fillStyle = '#E5E7EB';
  ctx.fillRect(g.x + 96, SYS_FLOOR_Y - 90, 4, 90);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    ctx.fillStyle = (r + c) % 2 === 0 ? '#FAF6E8' : '#101016';
    ctx.fillRect(g.x + 100 + c * 9, SYS_FLOOR_Y - 90 + r * 9, 9, 9);
  }
  w11Text(ctx, 'GOAL', g.x + 100, SYS_FLOOR_Y - 98, '#34D399', 11, 'center');

  // Puddle
  const pu = SYS_PUDDLE;
  const livePud = on && sy.powered.puddle;
  ctx.fillStyle = livePud ? 'rgba(125,211,252,0.55)' : 'rgba(56,130,200,0.38)';
  ctx.fillRect(pu.x, pu.y, pu.w, pu.h);
  ctx.fillStyle = livePud ? '#E0F7FF' : 'rgba(150,200,255,0.6)';
  for (let i = 0; i < 6; i++) {
    const rx = pu.x + 10 + ((i * 19 + t * (livePud ? 40 : 14)) % (pu.w - 20));
    ctx.fillRect(rx, pu.y + 2 + (i % 2) * 4, 8, 2);
  }
  ctx.strokeStyle = livePud ? '#7DD3FC' : '#3B82F6';
  ctx.lineWidth = 2;
  ctx.strokeRect(pu.x, pu.y, pu.w, pu.h);
  if (livePud) {
    for (let i = 0; i < 5; i++) {
      const ax = pu.x + 12 + i * 24;
      w12Arc(ctx, ax, pu.y, ax + (w12Hash(i + Math.floor(t * 12)) - 0.5) * 16, pu.y - 14 - w12Hash(i * 3 + Math.floor(t * 14)) * 16, i + 40, t, '#E0F7FF', 1.5, 4);
    }
  }
  w11Text(ctx, 'WATER PUDDLE', pu.x + pu.w / 2, pu.y + 28, 'rgba(147,197,253,0.8)', 9, 'center');

  // Coil
  const c = SYS_COIL;
  ctx.fillStyle = '#26262E';
  ctx.fillRect(c.x - 6, c.y + c.h - 14, c.w + 12, 14);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2;
  ctx.strokeRect(c.x - 6, c.y + c.h - 14, c.w + 12, 14);
  ctx.fillStyle = '#3B3B46';
  ctx.fillRect(c.x + 15, c.y + 18, 10, c.h - 30);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#F59E0B' : '#B45309';
    ctx.fillRect(c.x + 6 - i * 0.0, c.y + 22 + i * 10, c.w - 12, 6);
  }
  const pulse = 0.65 + 0.35 * Math.sin(t * 14);
  ctx.fillStyle = `rgba(253,230,138,${0.35 + 0.35 * pulse})`;
  ctx.fillRect(c.x + 10, c.y + 4, c.w - 20, 14);
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(c.x + 14, c.y + 8, c.w - 28, 6);
  ctx.strokeStyle = '#050507';
  ctx.strokeRect(c.x + 10, c.y + 4, c.w - 20, 14);
  // idle sparks (the coil is "on" in both modes — OFF just has nowhere to send it)
  for (let i = 0; i < 3; i++) {
    const a = w12Hash(i * 5 + Math.floor(t * 16)) * Math.PI * 2;
    w12Arc(ctx, c.x + c.w / 2, c.y + 10, c.x + c.w / 2 + Math.cos(a) * 18, c.y + 10 + Math.sin(a) * 14, i + 1, t, '#FDE68A', 1.5, 3);
  }
  w11Text(ctx, 'ELECTRIC COIL', c.x + c.w / 2, c.y - 8, '#FDE68A', 9, 'center');

  // Receiver
  const r = SYS_RECEIVER;
  const rp = on && sy.powered.receiver;
  ctx.fillStyle = '#26262E';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = rp ? '#34D399' : '#7F1D1D';
  ctx.fillRect(r.x + 5, r.y + 6, r.w - 10, 12);
  if (rp) {
    ctx.fillStyle = 'rgba(52,211,153,0.35)';
    ctx.fillRect(r.x - 4, r.y + 2, r.w + 8, 20);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 4; i++) ctx.fillRect(r.x + 5, r.y + 26 + i * 8, r.w - 10, 3);
  w11Text(ctx, 'RECEIVER', r.x + r.w / 2, r.y - 8, rp ? '#34D399' : 'rgba(255,255,255,0.55)', 9, 'center');

  // Powered gate (slides up as the receiver charges)
  const gt = SYS_GATE_HOME;
  const lift = sy.gateAmt * (gt.h - 14);
  ctx.save();
  ctx.beginPath();
  ctx.rect(gt.x - 12, 0, gt.w + 24, SYS_FLOOR_Y);
  ctx.clip();
  ctx.fillStyle = '#1B1B22';
  ctx.fillRect(gt.x, gt.y - lift, gt.w, gt.h);
  ctx.fillStyle = sy.gateAmt > 0.5 ? '#34D399' : '#F59E0B';
  for (let y = gt.y - lift + 14; y < gt.y - lift + gt.h; y += 30) ctx.fillRect(gt.x + 5, y, gt.w - 10, 6);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(gt.x, gt.y - lift, gt.w, gt.h);
  ctx.restore();
  ctx.fillStyle = '#26262E';
  ctx.fillRect(gt.x - 8, SYS_FLOOR_Y - 14, gt.w + 16, 14);
  ctx.strokeStyle = '#050507';
  ctx.strokeRect(gt.x - 8, SYS_FLOOR_Y - 14, gt.w + 16, 14);
  ctx.fillStyle = sy.gateOpen ? '#34D399' : '#FF3366';
  ctx.fillRect(gt.x + gt.w / 2 - 4, SYS_FLOOR_Y - 10, 8, 6);
  w11Text(ctx, 'POWERED GATE', gt.x + gt.w / 2, 120, sy.gateOpen ? '#34D399' : 'rgba(255,255,255,0.55)', 9, 'center');

  // Propagation arcs (ON only — OFF has no rules to draw)
  if (on) {
    sy.edges.forEach((e, i) => {
      const live = sy.powered[e.a] && sy.powered[e.b];
      const p = sysEdgePoints(boxes, e);
      if (live) {
        ctx.globalAlpha = 0.35;
        w12Arc(ctx, p.x0, p.y0, p.x1, p.y1, i + 3, t + 0.02, '#7DD3FC', 5, 12);
        ctx.globalAlpha = 1;
        w12Arc(ctx, p.x0, p.y0, p.x1, p.y1, i + 3, t, '#E0F7FF', 2, 10);
        w12Arc(ctx, p.x0, p.y0, p.x1, p.y1, i + 9, t, '#FDE68A', 1.2, 6);
      }
    });
  }

  // Metal crate
  const cb = boxes.crate;
  const charged = on && sy.powered.crate;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(cb.x + 4, cb.y + 4, cb.w, cb.h);
  ctx.fillStyle = sy.crateFlash > 0 ? '#FFFFFF' : '#7B8794';
  ctx.fillRect(cb.x, cb.y, cb.w, cb.h);
  ctx.fillStyle = sy.crateFlash > 0 ? '#FFFFFF' : '#52606D';
  ctx.fillRect(cb.x + 5, cb.y + 5, cb.w - 10, cb.h - 10);
  ctx.fillStyle = '#CBD2D9';
  for (const [rx, ry] of [[3, 3], [cb.w - 7, 3], [3, cb.h - 7], [cb.w - 7, cb.h - 7]]) ctx.fillRect(cb.x + rx, cb.y + ry, 4, 4);
  ctx.strokeStyle = '#9AA5B1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cb.x + 6, cb.y + 6);
  ctx.lineTo(cb.x + cb.w - 6, cb.y + cb.h - 6);
  ctx.stroke();
  ctx.strokeStyle = charged ? '#FDE68A' : '#070914';
  ctx.lineWidth = charged ? 3 : 2.5;
  ctx.strokeRect(cb.x, cb.y, cb.w, cb.h);
  if (charged) {
    ctx.fillStyle = 'rgba(253,230,138,0.18)';
    ctx.fillRect(cb.x - 4, cb.y - 4, cb.w + 8, cb.h + 8);
    for (let i = 0; i < 2; i++) {
      const a = w12Hash(i * 9 + Math.floor(t * 18)) * Math.PI * 2;
      w12Arc(ctx, cb.x + cb.w / 2, cb.y + cb.h / 2, cb.x + cb.w / 2 + Math.cos(a) * 30, cb.y + cb.h / 2 + Math.sin(a) * 26, i + 20, t, '#FDE68A', 1.5, 3);
    }
  }
  if (sy.zapFlash > 0) {
    ctx.fillStyle = `rgba(224,247,255,${sy.zapFlash * 0.5})`;
    ctx.fillRect(SYS_PUDDLE.x - 20, SYS_PUDDLE.y - 60, SYS_PUDDLE.w + 40, 80);
  }
}

function drawSystemicXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const sy = world.systemic;
  if (!sy) return;
  const boxes = sysBoxes(sy);
  // Range ring around the crate — "how far can charge jump from here"
  const cb = boxes.crate;
  ctx.strokeStyle = sy.on ? 'rgba(125,211,252,0.55)' : 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 6]);
  ctx.strokeRect(cb.x - sy.range, cb.y - sy.range, cb.w + sy.range * 2, cb.h + sy.range * 2);
  ctx.setLineDash([]);
  w11Text(ctx, `R = ${Math.round(sy.range)} px`, cb.x + cb.w / 2, cb.y - sy.range - 6, sy.on ? '#7DD3FC' : 'rgba(255,255,255,0.4)', 9, 'center');

  // Graph edges
  if (sy.on) {
    for (const e of sy.edges) {
      const A = boxes[e.a];
      const B = boxes[e.b];
      const ax = A.x + A.w / 2;
      const ay = A.y + A.h / 2;
      const bx = B.x + B.w / 2;
      const by = B.y + B.h / 2;
      const live = sy.powered[e.a] && sy.powered[e.b];
      ctx.save();
      ctx.shadowColor = live ? '#34D399' : '#94A3B8';
      ctx.shadowBlur = live ? 12 : 0;
      ctx.strokeStyle = live ? '#34D399' : 'rgba(148,163,184,0.7)';
      ctx.lineWidth = live ? 3 : 1.5;
      if (!live) ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(ax, ay - 14);
      ctx.lineTo(bx, by - 14);
      ctx.stroke();
      ctx.restore();
      w11Text(ctx, `${Math.round(boxGap(A, B))}px`, (ax + bx) / 2, (ay + by) / 2 - 22, live ? '#A7F3D0' : '#CBD5E1', 9, 'center');
    }
  } else {
    w11Text(ctx, 'NO PROPAGATION RULES — OBJECTS ARE ISOLATED PROPS', SYS_WORLD_W / 2 - 60, 200, 'rgba(255,255,255,0.55)', 11, 'center');
  }
  // Node tags
  const tagsFor = (id: SysNode): { text: string; color: string }[] => {
    const tags: { text: string; color: string }[] = [];
    const live = sy.on && sy.powered[id];
    if (id === 'coil') tags.push({ text: 'SOURCE', color: '#FDE68A' });
    if (id === 'crate') tags.push({ text: 'CONDUCTIVE', color: '#CBD2D9' });
    if (id === 'puddle') tags.push({ text: 'WET', color: '#7DD3FC' }, { text: 'CONDUCTIVE', color: '#CBD2D9' });
    if (id === 'receiver') tags.push({ text: 'CONDUCTIVE', color: '#CBD2D9' });
    if (id !== 'coil' && live) tags.unshift({ text: 'CHARGED', color: '#FDE68A' });
    return tags;
  };
  (['coil', 'crate', 'puddle', 'receiver'] as SysNode[]).forEach((id) => {
    const b = boxes[id];
    const tags = tagsFor(id);
    tags.forEach((tg, i) => w12Chip(ctx, tg.text, b.x + b.w / 2, b.y - 40 - i * 17 - (id === 'puddle' ? 18 : 0), tg.color));
    w11Text(ctx, SYS_LABELS[id], b.x + b.w / 2, b.y + b.h + 40, 'rgba(255,255,255,0.35)', 8, 'center');
  });
}

// ── Sandbox Toybox ──

const TOY_COLORS = ['#F87171', '#FBBF24', '#34D399', '#60A5FA', '#C084FC', '#F472B6', '#FB923C', '#2DD4BF'];

function drawToyboxBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const tb = world.toybox;
  if (!tb || !tb.on) return;
  const t = world.time;
  // Trampoline
  const tr = TOY_TRAMP;
  const sag = tb.trampSquash * 9;
  ctx.fillStyle = '#26262E';
  ctx.fillRect(tr.x - 4, tr.y - 8, 8, 18);
  ctx.fillRect(tr.x + tr.w - 4, tr.y - 8, 8, 18);
  ctx.strokeStyle = '#9CA3AF';
  ctx.lineWidth = 2;
  for (let x = tr.x + 12; x < tr.x + tr.w - 6; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, tr.y + 10);
    ctx.lineTo(x + 3, tr.y + 5 + sag * 0.3);
    ctx.lineTo(x - 3, tr.y + 1 + sag * 0.6);
    ctx.lineTo(x, tr.y - 2 + sag);
    ctx.stroke();
  }
  ctx.fillStyle = '#34D399';
  ctx.fillRect(tr.x, tr.y - 4 + sag, tr.w, 6);
  ctx.fillStyle = '#A7F3D0';
  ctx.fillRect(tr.x + 3, tr.y - 4 + sag, tr.w - 6, 2);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2;
  ctx.strokeRect(tr.x, tr.y - 4 + sag, tr.w, 6);
  w11Text(ctx, 'BOUNCE', tr.x + tr.w / 2, tr.y - 18, '#A7F3D0', 9, 'center');

  // Spring bumper (fires up and to the right)
  const bu = TOY_BUMPER;
  const comp = 1 - tb.bumperSquash * 0.45;
  ctx.fillStyle = '#26262E';
  ctx.fillRect(bu.x, bu.y + 14, bu.w, 10);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2;
  ctx.strokeRect(bu.x, bu.y + 14, bu.w, 10);
  ctx.save();
  ctx.translate(bu.x + bu.w / 2, bu.y + 14);
  ctx.rotate(-0.9);
  ctx.strokeStyle = '#9CA3AF';
  ctx.lineWidth = 3;
  ctx.beginPath();
  const L = 34 * comp;
  for (let i = 0; i <= 8; i++) {
    const yy = -(L * i) / 8;
    const xx = (i % 2 === 0 ? -9 : 9);
    if (i === 0) ctx.moveTo(0, 0);
    else ctx.lineTo(xx, yy);
  }
  ctx.stroke();
  ctx.fillStyle = '#FF6B4A';
  ctx.fillRect(-18, -L - 8, 36, 9);
  ctx.fillStyle = '#FFB3A1';
  ctx.fillRect(-18, -L - 8, 36, 3);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2;
  ctx.strokeRect(-18, -L - 8, 36, 9);
  ctx.restore();
  w11Text(ctx, 'LAUNCH', bu.x + bu.w / 2, bu.y - 24, '#FFB3A1', 9, 'center');

  // Chime bell (floating)
  const ch = TOY_CHIME;
  const bob = Math.sin(t * 1.6) * 4;
  const ang = tb.chimeSwing * 0.35 * Math.cos(t * 9);
  ctx.save();
  ctx.translate(ch.x, ch.y + bob - 20);
  ctx.rotate(ang);
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(-4, -8, 8, 8);
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(9, 0);
  ctx.lineTo(19, 32);
  ctx.lineTo(-19, 32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-19, 28, 38, 6);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-6, 8, 4, 16);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#B45309';
  ctx.fillRect(-4, 34, 8, 8);
  ctx.restore();
  if (tb.chimeRing > 0) {
    const rr = 26 + (1 - tb.chimeRing) * 70;
    ctx.strokeStyle = `rgba(253,230,138,${tb.chimeRing * 0.8})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(ch.x - rr, ch.y - rr, rr * 2, rr * 2);
  }
  w11Text(ctx, 'CHIME', ch.x, ch.y + 52, '#FDE68A', 9, 'center');

  // Toy crates
  for (const b of tb.bodies) {
    const col = TOY_COLORS[b.id % TOY_COLORS.length];
    const sq = b.squash * 0.28;
    const sw = b.w * (1 + sq);
    const sh = b.h * (1 - sq);
    const cx = b.x + b.w / 2;
    const by = b.y + b.h;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(cx - sw / 2 + 3, by - sh + 3, sw, sh);
    ctx.fillStyle = b.flash > 0 ? '#FFFFFF' : col;
    ctx.fillRect(cx - sw / 2, by - sh, sw, sh);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(cx - sw / 2 + 4, by - sh + 4, sw - 8, 4);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(cx - sw / 2 + 6, by - sh + 12, sw - 12, sh - 18);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - sw / 2, by - sh, sw, sh);
  }
}

function drawToyboxXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const tb = world.toybox;
  if (!tb) return;
  if (!tb.on) {
    w11Text(ctx, 'NO TOYS — 0 INTERACTION ZONES', world.camera.x + world.viewW / 2, 250, 'rgba(255,255,255,0.55)', 12, 'center');
    return;
  }
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = '#34D399';
  ctx.strokeRect(TOY_TRAMP.x - 4, TOY_TRAMP.y - 24, TOY_TRAMP.w + 8, 40);
  ctx.strokeStyle = '#FF6B4A';
  ctx.strokeRect(TOY_BUMPER.x - 4, TOY_BUMPER.y - 40, TOY_BUMPER.w + 8, 66);
  ctx.strokeStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(TOY_CHIME.x, TOY_CHIME.y, TOY_CHIME.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  w12Arrow(ctx, TOY_TRAMP.x + TOY_TRAMP.w / 2, TOY_TRAMP.y - 30, TOY_TRAMP.x + TOY_TRAMP.w / 2, TOY_TRAMP.y - 30 - TOY_TRAMP_V * tb.k * 0.07, '#34D399', 2);
  w12Arrow(ctx, TOY_BUMPER.x + TOY_BUMPER.w / 2, TOY_BUMPER.y - 44, TOY_BUMPER.x + TOY_BUMPER.w / 2 + TOY_BUMP_VX * tb.k * 0.07, TOY_BUMPER.y - 44 - TOY_BUMP_VY * tb.k * 0.07, '#FF6B4A', 2);
  for (const b of tb.bodies) {
    ctx.strokeStyle = toyMoving(b) ? '#38D9E8' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 20) w12Arrow(ctx, b.x + b.w / 2, b.y + b.h / 2, b.x + b.w / 2 + b.vx * 0.12, b.y + b.h / 2 + b.vy * 0.12, '#38D9E8', 2);
  }
  w12Chip(ctx, `${tb.triggered} TOY INTERACTIONS${tb.eventFlash > 0.1 ? ` · ${tb.lastEvent}` : ''}`, world.camera.x + world.viewW / 2, 282, tb.eventFlash > 0.1 ? '#FDE68A' : 'rgba(255,255,255,0.6)');
}

// ── Environmental Storytelling ──

const STONE_DARK = '#4A4038';
const STONE_LIGHT = '#6B5E52';

function drawStoryPlatform(ctx: CanvasRenderingContext2D, plat: { x: number; y: number; w: number; h: number; kind: string }, st: StoryState) {
  const grey = plat.kind === 'ledge' ? '#4A4A52' : '#3A3A42';
  ctx.fillStyle = grey;
  ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
  const d = st.on ? st.detail : 0;
  if (d > 0) {
    ctx.globalAlpha = d;
    ctx.fillStyle = plat.kind === 'ledge' ? STONE_LIGHT : STONE_DARK;
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
    // brick courses + cracks
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    for (let y = plat.y + 14; y < plat.y + plat.h; y += 14) {
      ctx.beginPath();
      ctx.moveTo(plat.x, y);
      ctx.lineTo(plat.x + plat.w, y);
      ctx.stroke();
      const off = ((y - plat.y) / 14) % 2 === 0 ? 0 : 20;
      for (let x = plat.x + off + 40; x < plat.x + plat.w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, y - 14);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < Math.floor(plat.w / 260) + 1; i++) {
      const cx = plat.x + 90 + i * 260 + w12Hash(plat.x + i) * 60;
      if (cx > plat.x + plat.w - 10) continue;
      ctx.beginPath();
      ctx.moveTo(cx, plat.y + 4);
      ctx.lineTo(cx + 5, plat.y + 14);
      ctx.lineTo(cx - 3, plat.y + 24);
      ctx.lineTo(cx + 4, plat.y + Math.min(plat.h - 2, 36));
      ctx.stroke();
    }
    // moss cap
    ctx.fillStyle = '#3B5B3A';
    ctx.fillRect(plat.x, plat.y, plat.w, 4);
    ctx.fillStyle = '#5E8F4F';
    for (let x = plat.x + 6; x < plat.x + plat.w - 6; x += 22 + w12Hash(x) * 20) ctx.fillRect(x, plat.y, 8, 6);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = d > 0 ? '#050507' : '#6A6A72';
  ctx.lineWidth = d > 0 ? 2.5 : 1;
  ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
}

/** Background layer: columns, the cracked entrance arch and hanging vines (drawn before platforms). */
function drawStoryBackdrop(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const st = world.story;
  if (!st || !st.on) return;
  const d = st.detail;
  // distant colonnade (fades with detail)
  ctx.globalAlpha = 0.5 * d;
  for (let x = 120; x < STORY_WORLD_W; x += 230) {
    if (x + 40 < world.camera.x - 40 || x > world.camera.x + viewW + 40) continue;
    const h = 150 + w12Hash(x) * 70;
    const broken = w12Hash(x * 3) > 0.55;
    ctx.fillStyle = '#25211E';
    ctx.fillRect(x, STORY_FLOOR_Y - (broken ? h * 0.6 : h), 34, broken ? h * 0.6 : h);
    ctx.fillStyle = '#322C27';
    ctx.fillRect(x - 5, STORY_FLOOR_Y - (broken ? h * 0.6 : h), 44, 8);
  }
  ctx.globalAlpha = 1;
  // Beat 1 — cracked entrance archway
  const a1 = storyAlpha(d, 0);
  if (a1 > 0) {
    ctx.globalAlpha = a1;
    const b = STORY_BEATS[0];
    ctx.fillStyle = '#5B5148';
    ctx.fillRect(b.x - 88, STORY_FLOOR_Y - 190, 30, 190);
    ctx.fillRect(b.x + 58, STORY_FLOOR_Y - 150, 30, 150);
    ctx.fillStyle = '#6F6256';
    ctx.fillRect(b.x - 94, STORY_FLOOR_Y - 200, 42, 12);
    ctx.fillRect(b.x + 52, STORY_FLOOR_Y - 160, 42, 12);
    ctx.strokeStyle = '#5B5148';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(b.x, STORY_FLOOR_Y - 200, 58, Math.PI, Math.PI * 1.62);
    ctx.stroke();
    // broken-off right half: rubble
    ctx.fillStyle = '#4A4038';
    for (const [rx, ry, rw] of [[b.x + 64, 406, 22], [b.x + 92, 410, 14], [b.x + 36, 412, 12], [b.x - 40, 410, 16]]) ctx.fillRect(rx, ry, rw, 14 - (rw > 18 ? 0 : 3));
    // crack
    ctx.strokeStyle = '#0B0A09';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x - 18, STORY_FLOOR_Y - 258);
    ctx.lineTo(b.x - 10, STORY_FLOOR_Y - 236);
    ctx.lineTo(b.x - 22, STORY_FLOOR_Y - 216);
    ctx.lineTo(b.x - 14, STORY_FLOOR_Y - 196);
    ctx.stroke();
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(b.x - 88, STORY_FLOOR_Y - 190, 30, 190);
    ctx.strokeRect(b.x + 58, STORY_FLOOR_Y - 150, 30, 150);
    ctx.globalAlpha = 1;
  }
}

function drawStoryBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const st = world.story;
  if (!st || !st.on) return;
  const t = world.time;
  const d = st.detail;
  const F = STORY_FLOOR_Y;
  // Beat 2 — scorch trails and a fallen shield
  const a2 = storyAlpha(d, 1);
  if (a2 > 0) {
    ctx.globalAlpha = a2;
    for (let i = 0; i < 3; i++) {
      const sx = 560 + i * 24;
      ctx.fillStyle = 'rgba(8,6,5,0.75)';
      ctx.fillRect(sx, F - 4 + i, 160 + i * 30 - i * 20, 4);
      ctx.fillStyle = 'rgba(8,6,5,0.45)';
      ctx.fillRect(sx + 20, F - 7 + i, 110, 3);
      ctx.fillStyle = `rgba(255,120,40,${0.25 + 0.25 * Math.sin(t * 3 + i)})`;
      for (let k = 0; k < 4; k++) ctx.fillRect(sx + 30 + k * 34, F - 5 + i, 3, 2);
    }
    // Scorch burst on the wall
    ctx.fillStyle = 'rgba(8,6,5,0.35)';
    ctx.beginPath();
    ctx.arc(760, F - 40, 34, 0, Math.PI * 2);
    ctx.fill();
    // Fallen shield
    ctx.save();
    ctx.translate(700, F - 8);
    ctx.rotate(-0.25);
    ctx.fillStyle = '#3F5E8A';
    ctx.beginPath();
    ctx.moveTo(-22, -4);
    ctx.lineTo(22, -4);
    ctx.lineTo(22, 6);
    ctx.lineTo(0, 22);
    ctx.lineTo(-22, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#D6B25E';
    ctx.fillRect(-3, -2, 6, 22);
    ctx.fillRect(-14, 4, 28, 5);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = '#0B0A09';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, -4);
    ctx.lineTo(4, 8);
    ctx.lineTo(12, 14);
    ctx.stroke();
    ctx.restore();
    // Snapped spear
    ctx.fillStyle = '#8A6A3C';
    ctx.fillRect(630, F - 6, 44, 3);
    ctx.fillStyle = '#9CA3AF';
    ctx.fillRect(742, F - 12, 16, 4);
    ctx.globalAlpha = 1;
  }
  // Beat 3 — toppled guardian statue (body rests on the collision block)
  const a3 = storyAlpha(d, 2);
  if (a3 > 0) {
    ctx.globalAlpha = a3;
    // empty plinth behind
    ctx.fillStyle = '#3A322C';
    ctx.fillRect(1090, F - 56, 62, 56);
    ctx.fillStyle = '#4A4038';
    ctx.fillRect(1084, F - 64, 74, 10);
    ctx.fillStyle = '#17120F';
    ctx.fillRect(1100, F - 66, 14, 4);
    ctx.fillRect(1128, F - 66, 14, 4);
    // torso and legs lying on the block
    ctx.fillStyle = '#7A7468';
    ctx.fillRect(1196, 360, 120, 28);
    ctx.fillRect(1316, 366, 90, 22);
    ctx.fillStyle = '#5B564D';
    for (let x = 1204; x < 1396; x += 26) ctx.fillRect(x, 364, 3, 22);
    ctx.fillStyle = '#948D7E';
    ctx.fillRect(1196, 360, 120, 5);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(1196, 360, 120, 28);
    ctx.strokeRect(1316, 366, 90, 22);
    // helmet rolled off the end
    ctx.fillStyle = '#7A7468';
    ctx.beginPath();
    ctx.arc(1442, F - 15, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0B0A09';
    ctx.fillRect(1436, F - 20, 14, 4);
    ctx.stroke();
    // snapped sword across the body
    ctx.fillStyle = '#B8C0CC';
    ctx.fillRect(1230, 354, 110, 4);
    ctx.fillStyle = '#6B5E52';
    ctx.fillRect(1224, 351, 8, 10);
    // chipped debris
    ctx.fillStyle = '#6B645A';
    for (const [dx, dy] of [[1410, 410], [1470, 412], [1160, 414], [1498, 414]]) ctx.fillRect(dx, dy, 9, 6);
    ctx.globalAlpha = 1;
  }
  // Beat 4 — shattered crystal core with flickering embers
  const a4 = storyAlpha(d, 3);
  if (a4 > 0) {
    ctx.globalAlpha = a4;
    const cx = 1850;
    const flick = 0.35 + 0.25 * w12Hash(Math.floor(t * 9) + 4);
    ctx.fillStyle = `rgba(167,139,250,${flick * 0.35})`;
    ctx.beginPath();
    ctx.arc(cx, 372, 58, 0, Math.PI * 2);
    ctx.fill();
    const shards: [number, number, number, number][] = [[-30, 0, 14, 40], [-12, 0, 18, 66], [8, 0, 12, 34], [24, 0, 16, 52], [38, 0, 10, 22]];
    for (const [dx, , w, h] of shards) {
      ctx.fillStyle = flick > 0.5 ? '#8B7CF0' : '#5B4FB0';
      ctx.beginPath();
      ctx.moveTo(cx + dx, 396);
      ctx.lineTo(cx + dx + w / 2, 396 - h);
      ctx.lineTo(cx + dx + w, 396);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(cx + dx + w / 2 - 1, 396 - h + 6, 2, h * 0.4);
    }
    ctx.fillStyle = '#6D61C9';
    for (const [dx, dy] of [[-70, 414], [-52, 417], [64, 413], [86, 416], [110, 415]]) {
      ctx.fillRect(cx + dx, dy, 8, 5);
    }
    // embers
    for (let i = 0; i < 12; i++) {
      const life = ((t * 0.55 + i * 0.173) % 1);
      const ex = cx - 40 + w12Hash(i * 5) * 90 + Math.sin(t * 2 + i) * 8;
      const ey = 392 - life * 130;
      ctx.fillStyle = `rgba(255,${120 + Math.floor(life * 100)},50,${(1 - life) * (0.55 + 0.45 * w12Hash(Math.floor(t * 14) + i))})`;
      ctx.fillRect(ex, ey, 3, 3);
    }
    ctx.globalAlpha = 1;
  }
  // Beat 5 — one intact banner fluttering at the altar
  const a5 = storyAlpha(d, 4);
  if (a5 > 0) {
    ctx.globalAlpha = a5;
    const bx = 2420;
    // warm glow
    ctx.fillStyle = `rgba(253,186,116,${0.10 + 0.04 * Math.sin(t * 2)})`;
    ctx.beginPath();
    ctx.arc(bx + 18, 320, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6B5E52';
    ctx.fillRect(bx - 3, 232, 6, 136);
    ctx.fillStyle = '#D6B25E';
    ctx.fillRect(bx - 6, 228, 12, 6);
    ctx.fillRect(bx - 4, 238, 56, 4);
    const cw = 44;
    for (let i = 0; i < cw; i += 4) {
      const f = i / cw;
      const wave = Math.sin(t * 3.2 - f * 5) * (2 + f * 9);
      ctx.fillStyle = i % 8 === 0 ? '#B91C3C' : '#A3162F';
      ctx.fillRect(bx + 2 + i, 242 + wave * 0.35, 4, 74 + wave * 0.6);
    }
    ctx.fillStyle = '#D6B25E';
    ctx.fillRect(bx + 14, 266 + Math.sin(t * 3.2 - 0.6) * 2, 16, 16);
    ctx.fillStyle = '#7A1228';
    ctx.fillRect(bx + 19, 271 + Math.sin(t * 3.2 - 0.6) * 2, 6, 6);
    // altar candles
    for (const cx of [2330, 2520]) {
      ctx.fillStyle = '#E8DFC8';
      ctx.fillRect(cx, 352, 6, 16);
      ctx.fillStyle = `rgba(253,200,90,${0.7 + 0.3 * w12Hash(Math.floor(t * 12) + cx)})`;
      ctx.fillRect(cx + 1, 344 - w12Hash(Math.floor(t * 10) + cx) * 3, 4, 8);
    }
    ctx.globalAlpha = 1;
  }
  // Discovery pulses (light, no text)
  STORY_BEATS.forEach((b, i) => {
    const pl = st.pulse[i];
    if (pl <= 0) return;
    const r = 20 + (1 - pl) * 90;
    ctx.strokeStyle = `rgba(253,230,138,${pl * 0.8})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(b.x - r, b.y - r * 0.6, r * 2, r * 1.2);
  });
}

function drawStoryXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const st = world.story;
  if (!st) return;
  const pts = STORY_BEATS.map((b) => ({ x: b.x, y: b.y - 90 }));
  // Sightline arrows from beat to beat
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const col = st.on ? '#38D9E8' : 'rgba(255,255,255,0.25)';
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x + 26, a.y + 8);
    ctx.quadraticCurveTo((a.x + b.x) / 2, Math.min(a.y, b.y) - 40, b.x - 30, b.y + 4);
    ctx.stroke();
    ctx.setLineDash([]);
    w12Arrow(ctx, b.x - 44, b.y - 12, b.x - 26, b.y + 3, col, 2);
  }
  STORY_BEATS.forEach((b, i) => {
    const seen = st.seen[i];
    const alpha = storyAlpha(st.detail, i);
    const col = !st.on ? 'rgba(255,255,255,0.35)' : seen ? '#34D399' : alpha > 0 ? '#F59E0B' : 'rgba(255,255,255,0.3)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 5]);
    ctx.strokeRect(b.x - b.reach, 250, b.reach * 2, STORY_FLOOR_Y - 250);
    ctx.setLineDash([]);
    w12Chip(ctx, `BEAT ${b.id}`, b.x, pts[i].y, col);
    w11Text(ctx, b.name, b.x, pts[i].y + 28, col, 8, 'center');
    if (seen) w11Text(ctx, '✓', b.x + 30, pts[i].y + 12, '#34D399', 10, 'center');
  });
  w12Chip(ctx, st.on ? `BEATS ${st.seenCount}/5 · EYE PATH →` : 'GREYBOX — NO NARRATIVE LAYER', world.camera.x + world.viewW / 2, 282, st.on ? '#38D9E8' : 'rgba(255,255,255,0.55)');
}

// ── Ambient Life ──

const BIRD_COLORS = ['#F5C26B', '#9CC5E8', '#E8A0A0', '#C9B8F0'];

function drawAmbientBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const am = world.ambient;
  if (!am) return;
  const t = world.time;
  const camX = world.camera.x;
  // Moon + drifting distant birds (parallax)
  {
    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    const mx = camX * 0.88 + 700;
    ctx.beginPath();
    ctx.arc(mx, 92, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0E0E14';
    ctx.beginPath();
    ctx.arc(mx + 9, 86, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  if (am.on) {
    ctx.strokeStyle = 'rgba(203,213,225,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < am.nFar; i++) {
      const f = ambFarBird(i, t);
      const x = camX * 0.7 + f.lane * (viewW + 160) - 80;
      const w = 7 + f.flap * 3;
      ctx.beginPath();
      ctx.moveTo(x - 9, f.y - w * 0.5);
      ctx.lineTo(x, f.y);
      ctx.lineTo(x + 9, f.y - w * 0.5);
      ctx.stroke();
    }
  }
  // Lantern gallows + lanterns
  for (const l of am.lanterns) {
    const base = l.ay + 28 + AMB_LANTERN_L;
    ctx.fillStyle = '#2B2B33';
    ctx.fillRect(l.ax - 38, base - (base - l.ay) - 0, 5, base - l.ay);
    ctx.fillRect(l.ax - 38, l.ay - 3, 40, 5);
    ctx.fillRect(l.ax - 44, base - 6, 17, 6);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(l.ax - 38, l.ay - 3, 40, 5);
    const bob = lanternBob(l);
    ctx.strokeStyle = '#8B7355';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(l.ax, l.ay);
    ctx.lineTo(bob.x, bob.y - 10);
    ctx.stroke();
    if (am.on) {
      const flick = 0.85 + 0.15 * Math.sin(t * 11 + l.id * 2.3);
      const grad = ctx.createRadialGradient(bob.x, bob.y, 2, bob.x, bob.y, 60);
      grad.addColorStop(0, `rgba(253,186,116,${0.38 * flick})`);
      grad.addColorStop(1, 'rgba(253,186,116,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(bob.x - 60, bob.y - 60, 120, 120);
    }
    ctx.save();
    ctx.translate(bob.x, bob.y);
    ctx.rotate(l.theta);
    ctx.fillStyle = am.on ? '#FDBA74' : '#4B4B55';
    ctx.fillRect(-7, -9, 14, 18);
    ctx.fillStyle = am.on ? '#FFF3C4' : '#33333B';
    ctx.fillRect(-3, -5, 6, 10);
    ctx.fillStyle = '#26262E';
    ctx.fillRect(-9, -12, 18, 4);
    ctx.fillRect(-9, 8, 18, 4);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2;
    ctx.strokeRect(-7, -9, 14, 18);
    ctx.restore();
  }
  if (!am.on) return;
  // Birds
  for (const b of am.birds) {
    if (b.id >= am.nBirds) continue;
    const col = BIRD_COLORS[b.id % BIRD_COLORS.length];
    const face = b.mode === 'perched' ? (b.id % 2 === 0 ? 1 : -1) : b.vx >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(face, 1);
    if (b.mode === 'perched') {
      const peck = Math.sin(t * 2.4 + b.id * 3.1) > 0.92 ? 2 : 0;
      ctx.fillStyle = col;
      ctx.fillRect(-5, -9, 10, 7);
      ctx.fillRect(3, -12 + peck, 5, 5);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(8, -10 + peck, 3, 2);
      ctx.fillStyle = '#050507';
      ctx.fillRect(5, -11 + peck, 2, 2);
      ctx.fillStyle = '#6B5E52';
      ctx.fillRect(-9, -8, 5, 3);
      ctx.fillRect(-2, -2, 1, 2);
      ctx.fillRect(1, -2, 1, 2);
    } else {
      const flap = Math.sin(b.flap * 1.0);
      ctx.fillStyle = col;
      ctx.fillRect(-5, -4, 10, 6);
      ctx.fillRect(3, -7, 5, 5);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(8, -5, 3, 2);
      ctx.fillStyle = '#6B5E52';
      ctx.fillRect(-9, -3, 5, 3);
      ctx.fillStyle = col;
      ctx.fillRect(-4, -4 - flap * 9 - 3, 8, 3);
      ctx.fillRect(-2, -4 - flap * 9 - 8, 5, 3);
    }
    ctx.restore();
  }
  // Fireflies
  for (const f of am.flies) {
    if (f.id >= am.nFlies) continue;
    const g = 0.45 + 0.55 * Math.max(0, Math.sin(t * 2.2 + f.phase * 3));
    ctx.fillStyle = `rgba(253,230,138,${0.16 * g})`;
    ctx.fillRect(f.x - 5, f.y - 5, 10, 10);
    ctx.fillStyle = `rgba(254,243,199,${0.35 + 0.65 * g})`;
    ctx.fillRect(f.x - 1, f.y - 1, 3, 3);
  }
}

function drawAmbientXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const am = world.ambient;
  if (!am) return;
  const p = world.player;
  const pcx = p.x + p.w / 2;
  const pcy = p.y + p.h / 2;
  // Perch slots + startle radii
  for (const b of am.birds) {
    const active = am.on && b.id < am.nBirds;
    const hot = active && Math.hypot(pcx - b.px, pcy - (b.py - 8)) < AMB_STARTLE_R;
    ctx.strokeStyle = active ? (hot ? '#FF3366' : b.mode === 'perched' ? '#38D9E8' : '#F59E0B') : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash(active ? [5, 5] : [2, 4]);
    ctx.beginPath();
    ctx.arc(b.px, b.py - 8, active ? AMB_STARTLE_R : 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (active && b.mode !== 'perched') {
      ctx.strokeStyle = 'rgba(245,158,11,0.6)';
      ctx.beginPath();
      ctx.moveTo(b.px, b.py - 8);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  // Lantern pendulum vectors
  for (const l of am.lanterns) {
    const bob = lanternBob(l);
    ctx.strokeStyle = '#38D9E8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(l.ax, l.ay);
    ctx.lineTo(bob.x, bob.y);
    ctx.stroke();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.moveTo(l.ax, l.ay);
    ctx.lineTo(l.ax, l.ay + AMB_LANTERN_L);
    ctx.stroke();
    ctx.setLineDash([]);
    const tx = Math.cos(l.theta);
    const ty = -Math.sin(l.theta);
    const v = l.omega * AMB_LANTERN_L * 0.22;
    if (Math.abs(v) > 3) w12Arrow(ctx, bob.x, bob.y, bob.x + tx * v, bob.y + ty * v, '#F59E0B', 2);
    w11Text(ctx, `θ ${(l.theta * 57.2958).toFixed(0)}°`, bob.x, l.ay - 10, Math.abs(l.theta) > 0.02 ? '#F59E0B' : 'rgba(255,255,255,0.45)', 8, 'center');
  }
  w12Chip(ctx, `AMBIENT AGENTS ${am.nBirds + am.nFlies + am.nFar}${am.on ? '' : ' · DEAD WORLD'}`, world.camera.x + world.viewW / 2, 282, am.on ? '#38D9E8' : 'rgba(255,255,255,0.55)');
}

// ── Wave 12 HUD ──

function drawWave12Hud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const w = 190;
  const x = world.camera.x + world.viewW - w - 14;
  const y = world.camera.y + 14;
  const row = (yy: number, label: string, value: string, vx: number, border: string, valueCol: string) => {
    hudPanel(ctx, x, yy, w, 26, border);
    ctx.textAlign = 'left';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText(label, x + 10, yy + 17);
    ctx.fillStyle = valueCol;
    ctx.fillText(value, x + vx, yy + 17);
  };
  const dim = 'rgba(255,255,255,0.22)';
  const sy = world.systemic;
  if (sy) {
    const complete = sy.on && sy.powered.receiver;
    const n = SYS_NODES.filter((id) => sy.powered[id]).length;
    row(y, 'CIRCUIT', complete ? 'COMPLETE' : 'OPEN', 70, complete ? '#34D399' : dim, complete ? '#34D399' : '#FF6B8A');
    row(y + 34, 'GATE', sy.gateOpen ? 'OPEN' : sy.gateAmt > 0.02 ? 'MOVING' : 'LOCKED', 50, sy.gateOpen ? '#34D399' : dim, sy.gateOpen ? '#34D399' : 'rgba(255,255,255,0.85)');
    row(y + 68, 'POWERED', `${n} / ${SYS_NODES.length} NODES`, 80, sy.on ? '#F59E0B' : dim, '#FDE68A');
  }
  const tb = world.toybox;
  if (tb) {
    const moving = tb.bodies.filter(toyMoving).length;
    row(y, 'TOYS', tb.on ? `${tb.triggered} triggered` : 'NONE', 52, tb.on ? '#F59E0B' : dim, tb.on ? '#FDE68A' : 'rgba(255,255,255,0.6)');
    row(y + 34, 'PROPS', `${moving} / ${tb.bodies.length} active`, 62, dim, 'rgba(255,255,255,0.85)');
  }
  const st = world.story;
  if (st) {
    hudPanel(ctx, x, y, w, 26, st.on ? '#F59E0B' : dim);
    ctx.textAlign = 'left';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('STORY', x + 10, y + 17);
    for (let i = 0; i < STORY_BEATS.length; i++) {
      ctx.fillStyle = st.seen[i] ? '#FDE68A' : 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + 66 + i * 22, y + 7, 14, 12);
    }
    row(y + 34, 'BEATS', `${st.seenCount}/${STORY_BEATS.length}  ·  TEXT 0`, 56, dim, 'rgba(255,255,255,0.85)');
  }
  const am = world.ambient;
  if (am) {
    row(y, 'AGENTS', String(am.nBirds + am.nFlies + am.nFar), 68, am.on ? '#F59E0B' : dim, am.on ? '#FDE68A' : 'rgba(255,255,255,0.6)');
    row(y + 34, 'STARTLED', `${am.startled} birds`, 80, am.startled > 0 ? '#38D9E8' : dim, 'rgba(255,255,255,0.85)');
    row(y + 68, 'SWAYING', `${am.swaying} props`, 74, am.swaying > 0 ? '#38D9E8' : dim, 'rgba(255,255,255,0.85)');
  }
}

// ───────────────────────── Wave 13 study scenes ─────────────────────────

const GOLD = '#F59E0B';
const GOLD_HI = '#FDE68A';
const GOLD_FLOOR_RUNS: [number, number][] = [
  [20, 470],
  [1345, 1870],
  [2190, 2790],
];

function w13Wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

function w13Check(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, s = 7) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - s, y);
  ctx.lineTo(x - s * 0.3, y + s * 0.8);
  ctx.lineTo(x + s, y - s * 0.8);
  ctx.stroke();
}

// ── Golden Path ──

const isGoldMain = (p: { x: number; y: number }) => GOLD_MAIN_LEDGES.some((m) => m.x === p.x && m.y === p.y);

function drawGoldenPlatform(ctx: CanvasRenderingContext2D, plat: { x: number; y: number; w: number; h: number; kind: string }, g: GoldenState) {
  // OFF look: every surface shares one flat grey treatment
  ctx.fillStyle = '#34343C';
  ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
  ctx.strokeStyle = '#5C5C66';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
  const c = g.on ? g.contrast : 0;
  if (c <= 0) return;
  if (isGoldMain(plat)) {
    ctx.globalAlpha = c;
    ctx.fillStyle = '#4A3718';
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
    ctx.shadowColor = GOLD;
    ctx.shadowBlur = 16 * c;
    ctx.fillStyle = GOLD;
    ctx.fillRect(plat.x, plat.y, plat.w, 5);
    ctx.shadowBlur = 0;
    ctx.fillStyle = GOLD_HI;
    ctx.fillRect(plat.x + 2, plat.y + 1, plat.w - 4, 2);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
    ctx.globalAlpha = 1;
  } else if (plat.y === GOLD_FLOOR_Y && plat.w === GOLD_WORLD_W) {
    ctx.globalAlpha = c;
    for (const [a, b] of GOLD_FLOOR_RUNS) {
      ctx.fillStyle = GOLD;
      ctx.fillRect(a, plat.y, b - a, 4);
      ctx.fillStyle = GOLD_HI;
      ctx.fillRect(a, plat.y, b - a, 1.5);
    }
    ctx.globalAlpha = 1;
  }
}

function drawGoldenBackdrop(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const camX = world.camera.x;
  // cave ceiling stalactites (identical in both modes)
  ctx.fillStyle = '#17171C';
  ctx.fillRect(camX - 20, -300, viewW + 40, 330);
  for (let x = Math.floor((camX - 40) / 60) * 60; x < camX + viewW + 60; x += 60) {
    const h = 30 + w12Hash(x * 0.37) * 64;
    ctx.beginPath();
    ctx.moveTo(x, 30);
    ctx.lineTo(x + 30, 30 + h);
    ctx.lineTo(x + 60, 30);
    ctx.closePath();
    ctx.fill();
  }
  // back wall rock courses
  ctx.fillStyle = '#0F0F13';
  ctx.fillRect(camX - 20, 70, viewW + 40, 360);
  ctx.fillStyle = '#1A1A20';
  for (let x = Math.floor((camX - 60) / 140) * 140; x < camX + viewW + 60; x += 140) {
    ctx.fillRect(x + 8, 130 + w12Hash(x) * 160, 90, 22);
    ctx.fillRect(x + 50, 250 + w12Hash(x + 5) * 100, 70, 18);
  }
}

function drawGoldenBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const g = world.golden;
  if (!g) return;
  const t = world.time;
  const c = g.on ? g.contrast : 0;
  const A = GOLD_ALCOVE_A;
  // Dead-end alcove A: the low tunnel stops at rubble against wall A
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(A.x, A.y, A.w, A.h);
  ctx.fillStyle = '#45454E';
  for (const [rx, rw, rh] of [[1010, 26, 14], [1030, 20, 22], [990, 18, 9], [1018, 14, 32]]) ctx.fillRect(rx, GOLD_FLOOR_Y - rh, rw, rh);
  // Alcove B: the high nook with its back wall + cap (grey pocket)
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.fillRect(GOLD_NOOK.x, GOLD_NOOK_CAP.y + GOLD_NOOK_CAP.h, GOLD_NOOK.w, GOLD_NOOK.y - GOLD_NOOK_CAP.y - GOLD_NOOK_CAP.h);
  // Exit door (a stone frame; ON adds the golden aura)
  const e = GOLD_EXIT;
  if (c > 0) {
    ctx.globalCompositeOperation = 'lighter';
    const beam = ctx.createLinearGradient(0, e.y - 260, 0, e.y + e.h);
    beam.addColorStop(0, 'rgba(245,158,11,0)');
    beam.addColorStop(1, `rgba(245,158,11,${0.32 * c})`);
    ctx.fillStyle = beam;
    ctx.fillRect(e.x + 10, e.y - 260, e.w - 20, 260 + e.h);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.fillStyle = '#0B0B0F';
  ctx.fillRect(e.x + 12, e.y + 10, e.w - 24, e.h - 10);
  ctx.strokeStyle = c > 0 ? GOLD : '#6A6A72';
  ctx.lineWidth = 4;
  ctx.strokeRect(e.x + 12, e.y + 10, e.w - 24, e.h - 10);
  ctx.beginPath();
  ctx.arc(e.x + e.w / 2, e.y + 10, e.w / 2 - 12, Math.PI, 0);
  ctx.stroke();
  if (c > 0) {
    ctx.fillStyle = `rgba(253,230,138,${(0.35 + 0.2 * Math.sin(t * 3)) * c})`;
    ctx.fillRect(e.x + 18, e.y + 16, e.w - 36, e.h - 16);
  }
  w11Text(ctx, 'EXIT', e.x + e.w / 2, e.y - 6, c > 0 ? GOLD_HI : 'rgba(255,255,255,0.4)', 11, 'center');
  if (c > 0) {
    // Warm key lights over the main ledges + along the floor route
    ctx.globalCompositeOperation = 'lighter';
    const pools: { x: number; y: number; r: number }[] = GOLD_MAIN_LEDGES.map((m) => ({ x: m.x + m.w / 2, y: m.y - 24, r: 120 }));
    for (const [a, b] of GOLD_FLOOR_RUNS) for (let x = a + 80; x < b - 40; x += 230) pools.push({ x, y: GOLD_FLOOR_Y - 26, r: 105 });
    for (const pl of pools) {
      const rg = ctx.createRadialGradient(pl.x, pl.y, 4, pl.x, pl.y, pl.r);
      rg.addColorStop(0, `rgba(245,158,11,${0.3 * c})`);
      rg.addColorStop(1, 'rgba(245,158,11,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(pl.x - pl.r, pl.y - pl.r, pl.r * 2, pl.r * 2);
    }
    // Leading sightlines: faint light shafts from ledge to ledge
    for (let i = 0; i < GOLD_PATH.length - 1; i++) {
      const a = GOLD_PATH[i];
      const b = GOLD_PATH[i + 1];
      if (Math.hypot(b.x - a.x, b.y - a.y) < 70) continue;
      const lg = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      lg.addColorStop(0, `rgba(253,230,138,${0.2 * c})`);
      lg.addColorStop(1, 'rgba(253,230,138,0)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 22);
      ctx.lineTo(b.x, b.y - 22);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    // Painted chevrons marching toward the exit along each main stretch
    ctx.fillStyle = `rgba(253,230,138,${0.75 * c})`;
    for (let i = 0; i < GOLD_PATH.length - 1; i++) {
      const a = GOLD_PATH[i];
      const b = GOLD_PATH[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 70 || Math.abs(b.y - a.y) > 140) continue;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      for (let d = 40 + ((t * 38) % 64); d < len - 24; d += 64) {
        const px = a.x + Math.cos(ang) * d;
        const py = a.y + Math.sin(ang) * d - 7;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-3, -5);
        ctx.lineTo(-1, 0);
        ctx.lineTo(-3, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    // Side alcoves are visibly secondary: cool, dim, and darker the stronger the contrast
    ctx.fillStyle = `rgba(6,10,26,${0.42 * c})`;
    ctx.fillRect(A.x, A.y, A.w, A.h);
    ctx.fillRect(GOLD_NOOK.x - 10, GOLD_NOOK_CAP.y - 6, GOLD_NOOK.w + 50, GOLD_NOOK.y + GOLD_NOOK.h - GOLD_NOOK_CAP.y + 6);
  }
  if (g.goalFlash > 0) {
    ctx.fillStyle = `rgba(253,230,138,${0.2 * g.goalFlash})`;
    ctx.fillRect(world.camera.x, world.camera.y, world.viewW, WORLD_HEIGHT);
  }
}

function drawGoldenXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const g = world.golden;
  if (!g) return;
  const p = world.player;
  const pts = GOLD_PATH;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([9, 6]);
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y - 22);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y - 22, mx, my - 22);
  }
  ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y - 22);
  ctx.stroke();
  ctx.setLineDash([]);
  w12Chip(ctx, 'MAIN', 765, 232, GOLD);
  w12Chip(ctx, 'MAIN', 1190, 196, GOLD);
  w12Chip(ctx, 'MAIN', 1560, 372, GOLD);
  w12Chip(ctx, 'MAIN', 2085, 236, GOLD);
  w12Chip(ctx, 'OPTIONAL', 850, 322, '#38D9E8');
  w12Chip(ctx, 'OPTIONAL', 1675, 96, '#38D9E8');
  // player alignment
  const pcx = p.x + p.w / 2;
  const al = Math.round(g.alignment * 100);
  const col = al > 70 ? '#34D399' : al > 35 ? GOLD : '#FF3366';
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(pcx, p.y + p.h);
  ctx.lineTo(g.nearX, g.nearY - 22);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = col;
  ctx.fillRect(g.nearX - 3, g.nearY - 25, 6, 6);
  w12Chip(ctx, `ALIGN ${al}% · ${g.branch}`, pcx, p.y - 26, col);
}

// ── Breadcrumbing ──

function drawCrumbsBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const cr = world.crumbs;
  if (!cr) return;
  const t = world.time;
  // Abyss mist under the chasm
  const mist = ctx.createLinearGradient(0, 470, 0, 640);
  mist.addColorStop(0, 'rgba(255,51,102,0)');
  mist.addColorStop(1, 'rgba(255,51,102,0.28)');
  ctx.fillStyle = mist;
  ctx.fillRect(330, 470, CRUMB_WORLD_W - 330, 190);
  // Summit marker
  const last = CRUMB_PLATS[CRUMB_PLATS.length - 1];
  ctx.fillStyle = '#E5E7EB';
  ctx.fillRect(last.x + last.w - 40, last.y - 58, 3, 58);
  ctx.fillStyle = cr.summit ? '#34D399' : GOLD;
  ctx.fillRect(last.x + last.w - 37, last.y - 58, 26, 16);
  w11Text(ctx, 'SUMMIT', last.x + last.w - 28, last.y - 66, 'rgba(255,255,255,0.7)', 9, 'center');
  // The breadcrumb sparks
  for (let i = 0; i < CRUMB_POINTS.length; i++) {
    const c = CRUMB_POINTS[i];
    if (cr.pop[i] > 0) {
      ctx.strokeStyle = `rgba(253,230,138,${cr.pop[i]})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 8 + (1 - cr.pop[i]) * 22, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (!cr.active[i] || cr.got[i]) continue;
    const pulse = 0.55 + 0.45 * Math.sin(t * 6 - c.k * 0.8);
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, 15);
    rg.addColorStop(0, `rgba(253,230,138,${0.55 * pulse})`);
    rg.addColorStop(1, 'rgba(245,158,11,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(c.x - 15, c.y - 15, 30, 30);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#FDE68A';
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(Math.PI / 4);
    const s = 3.5 + pulse * 1.5;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.strokeStyle = '#7C4A03';
    ctx.lineWidth = 1;
    ctx.strokeRect(-s, -s, s * 2, s * 2);
    ctx.restore();
  }
}

function drawCrumbsXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const cr = world.crumbs;
  if (!cr) return;
  const p = world.player;
  const col = cr.on ? '#FBBF24' : 'rgba(255,255,255,0.35)';
  CRUMB_JUMPS.forEach((j, idx) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    const x1 = j.x0 + j.dir * CRUMB_VX * j.T;
    const step = 6 * j.dir;
    let started = false;
    for (let x = j.x0; (x - x1) * j.dir <= 0; x += step) {
      const y = crumbArcY(j, x);
      if (y === null) continue;
      if (!started) {
        ctx.moveTo(x, y - 22);
        started = true;
      } else ctx.lineTo(x, y - 22);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    // apex + takeoff / landing markers
    ctx.fillStyle = '#FF6B4A';
    ctx.fillRect(j.apexX - 3, j.apexY - 25, 6, 6);
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 2;
    ctx.strokeRect(j.x0 - 4, j.y0 - 26, 8, 8);
    ctx.strokeStyle = '#38D9E8';
    ctx.strokeRect(x1 - 4, j.y0 - j.rise - 26, 8, 8);
    if (idx === 0) {
      w11Text(ctx, 'y = y₀ − v₀·t + ½·g·t²', j.apexX, j.apexY - 52, col, 10, 'center');
      w11Text(ctx, `v₀ ${Math.round(CRUMB_V0)} · g ${CRUMB_G} · vx ${CRUMB_VX} px/s`, j.apexX, j.apexY - 38, 'rgba(255,255,255,0.55)', 9, 'center');
    }
    w11Text(ctx, `J${idx + 1}`, j.apexX, j.apexY - 28, '#FF8A6B', 8, 'center');
  });
  // live deviation from the ideal arc
  if (!p.grounded && cr.jump >= 0) {
    const j = CRUMB_JUMPS[cr.jump];
    const pcx = p.x + p.w / 2;
    const yi = crumbArcY(j, pcx);
    if (yi !== null) {
      ctx.strokeStyle = '#FF3366';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pcx, p.y + p.h);
      ctx.lineTo(pcx, yi);
      ctx.stroke();
    }
  }
  const conf = cr.confidence < 0 ? '—' : `${Math.round(cr.confidence * 100)}%`;
  w12Chip(ctx, `CRUMBS ${cr.collected}/${cr.total} · ARC ${conf}${cr.on ? '' : ' · NO BREADCRUMBS'}`, world.camera.x + world.viewW / 2, world.camera.y + 282, cr.on ? '#FBBF24' : 'rgba(255,255,255,0.55)');
}

// ── Landmarks / Weenies ──

function drawSpire(ctx: CanvasRenderingContext2D, sx: number, baseY: number, H: number, t: number, alpha: number) {
  const body = Math.max(20, H - 12);
  const hw0 = 0.085 * body + 10;
  ctx.globalAlpha = alpha;
  const glow = ctx.createRadialGradient(sx, baseY - H * 0.55, 6, sx, baseY - H * 0.55, H * 0.95);
  glow.addColorStop(0, 'rgba(245,158,11,0.30)');
  glow.addColorStop(1, 'rgba(245,158,11,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - H, baseY - H * 1.6, H * 2, H * 1.7);
  const tiers = [
    { a: 0, b: 0.46, w0: 1, w1: 0.62 },
    { a: 0.46, b: 0.78, w0: 0.62, w1: 0.34 },
    { a: 0.78, b: 1, w0: 0.34, w1: 0.08 },
  ];
  for (const ti of tiers) {
    const y0 = baseY - body * ti.a;
    const y1 = baseY - body * ti.b;
    ctx.fillStyle = '#17121D';
    ctx.beginPath();
    ctx.moveTo(sx - hw0 * ti.w0, y0);
    ctx.lineTo(sx + hw0 * ti.w0, y0);
    ctx.lineTo(sx + hw0 * ti.w1, y1);
    ctx.lineTo(sx - hw0 * ti.w1, y1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,158,11,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // lit windows
    const rows = Math.max(2, Math.round((ti.b - ti.a) * 9));
    for (let r = 1; r <= rows; r++) {
      const f = r / (rows + 1);
      const yy = y0 + (y1 - y0) * f;
      const hw = hw0 * (ti.w0 + (ti.w1 - ti.w0) * f);
      for (const k of [-0.5, 0, 0.5]) {
        if (ti.w1 < 0.2 && k !== 0) continue;
        if (w12Hash(r * 7 + k * 3 + ti.a * 40) > 0.78) continue;
        ctx.fillStyle = 'rgba(253,230,138,0.85)';
        ctx.fillRect(sx + hw * k * 0.9 - 2, yy - 3, 4, 7);
      }
    }
  }
  // crown + beacon
  const topY = baseY - body;
  ctx.fillStyle = '#17121D';
  ctx.fillRect(sx - 1.5, topY - 12, 3, 14);
  const pulse = 0.65 + 0.35 * Math.sin(t * 2.4);
  ctx.globalCompositeOperation = 'lighter';
  const bg = ctx.createRadialGradient(sx, topY - 12, 1, sx, topY - 12, 46 + H * 0.06);
  bg.addColorStop(0, `rgba(255,236,160,${0.9 * pulse})`);
  bg.addColorStop(1, 'rgba(245,158,11,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(sx - 90, topY - 100, 180, 180);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#FFF3C4';
  ctx.beginPath();
  ctx.arc(sx, topY - 12, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawLandmarkBackdrop(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const lm = world.landmark;
  if (!lm) return;
  const camX = world.camera.x;
  const t = world.time;
  const x0 = camX - 40;
  const w = viewW + 80;
  if (!lm.on) {
    // Flat featureless horizon: one uniform band, no depth cues, nothing to aim at
    ctx.fillStyle = '#1B1B20';
    ctx.fillRect(x0, LM_HORIZON_Y - 70, w, 70 + 200);
    ctx.fillStyle = '#26262C';
    ctx.fillRect(x0, LM_HORIZON_Y - 1, w, 2);
  } else {
    const sky = ctx.createLinearGradient(0, LM_HORIZON_Y - 260, 0, LM_HORIZON_Y);
    sky.addColorStop(0, 'rgba(245,158,11,0)');
    sky.addColorStop(1, 'rgba(245,158,11,0.20)');
    ctx.fillStyle = sky;
    ctx.fillRect(x0, LM_HORIZON_Y - 260, w, 260);
    // two ridge layers (slow parallax)
    for (const [k, col, amp, par] of [[0, '#191521', 38, 0.06], [1, '#120F18', 26, 0.1]] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x0, LM_HORIZON_Y + 4);
      for (let x = x0; x <= x0 + w; x += 20) {
        const wx = x + camX * (par - 0.0);
        ctx.lineTo(x, LM_HORIZON_Y - amp * (0.5 + 0.5 * Math.sin(wx * 0.011 + k * 2.3)) - 8 * Math.sin(wx * 0.037 + k));
      }
      ctx.lineTo(x0 + w, LM_HORIZON_Y + 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#0E0B13';
    ctx.fillRect(x0, LM_HORIZON_Y, w, 200);
    drawSpire(ctx, lm.spireX, LM_HORIZON_Y + 2, lm.spireH, t, 0.78 + 0.22 * Math.min(1, lm.spireH / 320));
  }
  // Architecture walls: solid stone with a window + a doorway (these are what the sightline threads through)
  for (const wl of LM_WALLS) {
    if (wl.x + wl.w < camX - 60 || wl.x > camX + viewW + 60) continue;
    const floor = lmFloorAt(wl.x);
    ctx.fillStyle = lm.on ? '#2D2823' : '#25252B';
    ctx.fillRect(wl.x, -60, wl.w, wl.winY0 + 60);
    ctx.fillRect(wl.x, wl.winY1, wl.w, floor - LM_DOOR_H - wl.winY1);
    ctx.strokeStyle = lm.on ? 'rgba(245,158,11,0.75)' : '#3A3A42';
    ctx.lineWidth = lm.on ? 2.5 : 1.5;
    ctx.strokeRect(wl.x, -60, wl.w, wl.winY0 + 60);
    ctx.strokeRect(wl.x, wl.winY1, wl.w, floor - LM_DOOR_H - wl.winY1);
    if (lm.on) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(245,158,11,0.10)';
      ctx.fillRect(wl.x - 6, wl.winY0, wl.w + 12, wl.winY1 - wl.winY0);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
}

function drawLandmarkXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const lm = world.landmark;
  if (!lm) return;
  const p = world.player;
  const camX = world.camera.x;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(camX, LM_HORIZON_Y);
  ctx.lineTo(camX + world.viewW, LM_HORIZON_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  if (!lm.on) {
    w12Chip(ctx, 'NO LANDMARK · NOTHING TO STEER BY', camX + world.viewW / 2, world.camera.y + 282, 'rgba(255,255,255,0.55)');
    return;
  }
  const ex = p.x + p.w / 2;
  const ey = p.y + 8;
  const tx = lm.spireX;
  const ty = lm.spireTopY;
  let hx = tx;
  let hy = ty;
  if (lm.blocker >= 0) {
    const wl = LM_WALLS[lm.blocker];
    hx = Math.max(wl.x, ex);
    hy = ey + ((ty - ey) / (tx - ex || 1)) * (hx - ex);
  }
  const col = lm.clear ? '#34D399' : '#FF3366';
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  if (!lm.clear) {
    ctx.strokeStyle = 'rgba(255,51,102,0.4)';
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#FF3366';
    ctx.fillRect(hx - 5, hy - 5, 10, 10);
  }
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(lm.spireX - lm.spireH * 0.1 - 6, ty - 14, lm.spireH * 0.2 + 12, lm.spireH + 6);
  // angular prominence wedge at the eye
  ctx.strokeStyle = 'rgba(253,230,138,0.6)';
  ctx.beginPath();
  ctx.arc(ex, ey, 46, -Math.atan2(ey - ty, tx - ex) - 0.0, 0.0);
  ctx.stroke();
  w11Text(ctx, `${lm.angDeg.toFixed(1)}° PROMINENCE`, ex + 52, ey - 14, GOLD_HI, 10);
  w12Chip(ctx, `${lm.clear ? 'SIGHTLINE CLEAR' : 'SIGHTLINE BLOCKED'} · ${lm.distM.toFixed(0)} m`, (ex + hx) / 2, Math.min(ey, hy) - 30, col);
}

// ── Teach by Doing ──

const CRYSTAL = '#7DD3FC';

function drawCrystalBlock(ctx: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number; hp?: number; maxHp?: number; hitFlash?: number; homeX?: number }, t: number) {
  const x = b.x >= 0 ? b.x : (b.homeX ?? 0);
  if (b.x < 0) {
    ctx.strokeStyle = 'rgba(125,211,252,0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(x + 1, b.y + 1, b.w - 2, b.h - 2);
    ctx.setLineDash([]);
    return;
  }
  const flash = b.hitFlash && b.hitFlash > 0;
  ctx.fillStyle = flash ? '#FFFFFF' : '#1E4D6B';
  ctx.fillRect(x, b.y, b.w, b.h);
  ctx.fillStyle = flash ? '#E0F7FF' : CRYSTAL;
  ctx.beginPath();
  ctx.moveTo(x + b.w / 2, b.y);
  ctx.lineTo(x + b.w, b.y + 24);
  ctx.lineTo(x + b.w, b.y + b.h);
  ctx.lineTo(x, b.y + b.h);
  ctx.lineTo(x, b.y + 24);
  ctx.closePath();
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.5;
  for (const f of [0.28, 0.5, 0.74]) {
    ctx.beginPath();
    ctx.moveTo(x + 4, b.y + b.h * f);
    ctx.lineTo(x + b.w - 4, b.y + b.h * (f - 0.1));
    ctx.stroke();
  }
  if ((b.hp ?? 1) < (b.maxHp ?? 1)) {
    ctx.strokeStyle = '#0B2233';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, b.y + 20);
    ctx.lineTo(x + 24, b.y + 52);
    ctx.lineTo(x + 12, b.y + 80);
    ctx.lineTo(x + 28, b.y + 110);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(125,211,252,${0.14 + 0.08 * Math.sin(t * 3)})`;
  ctx.fillRect(x - 6, b.y - 6, b.w + 12, b.h + 6);
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, b.y, b.w, b.h);
}

function drawTeachBase(ctx: CanvasRenderingContext2D, scene: SceneDef, world: WorldSnapshot) {
  const tc = world.teach;
  if (!tc) return;
  const t = world.time;
  const F = TEACH_FLOOR_Y;
  // Pit: a cushioned safe dip (ON) or a bottomless chasm (OFF)
  const lethal = tc.scaffold < 0.3;
  ctx.fillStyle = '#07070A';
  ctx.fillRect(TEACH_PIT.x, F, TEACH_PIT.w, 140);
  if (lethal) {
    ctx.fillStyle = '#FF3366';
    ctx.fillRect(TEACH_PIT.x, F + 4, TEACH_PIT.w, 3);
    w11Text(ctx, 'BOTTOMLESS', TEACH_PIT.x + TEACH_PIT.w / 2, F + 34, 'rgba(255,107,138,0.8)', 9, 'center');
  } else {
    const pit = scene.platforms.find((pl) => pl.w === TEACH_PIT.w && pl.x === TEACH_PIT.x);
    if (pit) {
      ctx.fillStyle = 'rgba(52,211,153,0.22)';
      ctx.fillRect(pit.x, pit.y, pit.w, 14);
      ctx.fillStyle = '#34D399';
      ctx.fillRect(pit.x, pit.y, pit.w, 4);
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(pit.x, pit.y, pit.w, pit.h);
    }
  }
  // Goal banner
  ctx.fillStyle = '#E5E7EB';
  ctx.fillRect(1850, F - 96, 4, 96);
  ctx.fillStyle = tc.mastered.every(Boolean) ? '#34D399' : GOLD;
  ctx.fillRect(1854, F - 96, 36, 22);
  // Crystal blocks
  for (const pl of scene.platforms) if (pl.role === 'barrier') drawCrystalBlock(ctx, pl, t);
  // Spike hazard before crystal 3
  const hx = tc.hazX0;
  for (let x = hx; x < hx + tc.hazW - 4; x += 12) {
    ctx.fillStyle = '#FF3366';
    ctx.beginPath();
    ctx.moveTo(x, F);
    ctx.lineTo(x + 6, F - 20);
    ctx.lineTo(x + 12, F);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(hx, F - 20, tc.hazW, 20);
  if (tc.on) {
    // Zero-text signposting: glowing chevrons + numbered pedestals pull you from beat to beat
    ctx.globalCompositeOperation = 'lighter';
    for (const [bx, n] of [[420, 1], [800, 2], [1220, 3]] as const) {
      const g = ctx.createRadialGradient(bx, F - 6, 2, bx, F - 6, 52);
      g.addColorStop(0, 'rgba(245,158,11,0.32)');
      g.addColorStop(1, 'rgba(245,158,11,0)');
      ctx.fillStyle = g;
      ctx.fillRect(bx - 52, F - 58, 104, 64);
      void n;
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const [bx, n] of [[420, 1], [800, 2], [1220, 3]] as const) {
      ctx.fillStyle = tc.mastered[n - 1] ? '#34D399' : GOLD_HI;
      for (let i = 0; i < n; i++) ctx.fillRect(bx - ((n - 1) * 9) / 2 + i * 9 - 3, F - 70, 6, 6);
    }
    ctx.fillStyle = 'rgba(253,230,138,0.7)';
    for (let x = 120 + ((t * 44) % 56); x < 540; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x + 7, F - 6);
      ctx.lineTo(x - 2, F - 12);
      ctx.lineTo(x, F - 6);
      ctx.lineTo(x - 2, F);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (tc.flash > 0) {
    ctx.fillStyle = `rgba(255,51,102,${0.18 * tc.flash})`;
    ctx.fillRect(world.camera.x, world.camera.y, world.viewW, WORLD_HEIGHT);
  }
}

function drawTeachXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const tc = world.teach;
  if (!tc) return;
  const cols = ['#34D399', '#38D9E8', GOLD];
  TEACH_ZONES.forEach((z, i) => {
    const done = tc.mastered[i];
    ctx.fillStyle = done ? 'rgba(52,211,153,0.10)' : `${cols[i]}14`;
    ctx.fillRect(z.x0, 150, z.x1 - z.x0, 270);
    ctx.strokeStyle = done ? '#34D399' : cols[i];
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(z.x0, 150, z.x1 - z.x0, 270);
    ctx.setLineDash([]);
    w12Chip(ctx, z.name, (z.x0 + z.x1) / 2, 158, done ? '#34D399' : cols[i]);
    if (done) w13Check(ctx, (z.x0 + z.x1) / 2, 196, '#34D399', 12);
    else {
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 2;
      ctx.strokeRect((z.x0 + z.x1) / 2 - 11, 184, 22, 22);
    }
  });
  ctx.strokeStyle = '#38D9E8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tc.checkpoint, 230);
  ctx.lineTo(tc.checkpoint, 420);
  ctx.stroke();
  w11Text(ctx, 'CHECKPOINT', tc.checkpoint + 5, 242, '#38D9E8', 8);
  w12Chip(ctx, `${tc.mastered.filter(Boolean).length}/3 BEATS · ${tc.on ? 'SAFE SANDBOX' : 'WALL OF TEXT'}`, world.camera.x + world.viewW / 2, world.camera.y + 282, tc.on ? '#34D399' : '#FF6B8A');
}

function drawTeachModal(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const x = world.camera.x + 26;
  const y = world.camera.y + 20;
  const w = world.viewW - 52;
  const h = WORLD_HEIGHT - 40;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(world.camera.x, world.camera.y, world.viewW, WORLD_HEIGHT);
  ctx.fillStyle = 'rgba(8,8,12,0.97)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = '700 15px "Chakra Petch", sans-serif';
  ctx.fillStyle = GOLD_HI;
  ctx.fillText('TUTORIAL — PLEASE READ ALL INSTRUCTIONS', x + 20, y + 30);
  ctx.font = '500 11px "Space Grotesk", sans-serif';
  ctx.fillStyle = 'rgba(226,232,240,0.88)';
  let yy = y + 56;
  TEACH_WALL_TEXT.forEach((para, i) => {
    const lines = w13Wrap(ctx, `${i + 1}.  ${para}`, w - 44);
    for (const ln of lines) {
      ctx.fillText(ln, x + 22, yy);
      yy += 15;
    }
    yy += 8;
  });
  const blink = Math.floor(world.time * 2) % 2 === 0;
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillStyle = blink ? GOLD : 'rgba(245,158,11,0.4)';
  ctx.fillText('[ PRESS SPACE / J TO DISMISS ]', x + 22, y + h - 16);
}

// ── Diegetic UI ──

const CYAN = '#38D9E8';

function drawDiegeticHero(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const dg = world.diegetic;
  if (!dg || !dg.on) return;
  const p = world.player;
  const t = world.time;
  const g = dg.glow;
  const f = p.facing;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  // Spine / backpack energy pips (the RIG): 4 pips down the back, opposite the facing
  const bx = cx - f * (p.w / 2 + 2);
  ctx.fillStyle = '#0B0B0F';
  ctx.fillRect(bx - 4, p.y + 4, 8, 34);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bx - 4, p.y + 4, 8, 34);
  const full = Math.floor(dg.pips);
  for (let i = 0; i < DIEG_MAX_PIPS; i++) {
    const py = p.y + 32 - i * 8;
    const amt = i < full ? 1 : i === full ? dg.pips - full : 0;
    if (amt > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      const rg = ctx.createRadialGradient(bx, py, 1, bx, py, 12 * g);
      rg.addColorStop(0, `rgba(56,217,232,${0.55 * amt * Math.min(1, g)})`);
      rg.addColorStop(1, 'rgba(56,217,232,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(bx - 14 * g, py - 14 * g, 28 * g, 28 * g);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = amt >= 1 ? '#C8FBFF' : amt > 0 ? `rgba(56,217,232,${0.35 + 0.5 * amt})` : '#1A1A22';
    ctx.fillRect(bx - 2.5, py - 2.5, 5, 5);
  }
  if (dg.regenFlash > 0) {
    ctx.strokeStyle = `rgba(200,251,255,${dg.regenFlash})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx - 6, p.y + 2, 12, 38);
  }
  // Blade charge glow (front hand)
  const hx = cx + f * (p.w / 2 + 4);
  const hy = cy + 2;
  const oc = dg.overcharge;
  const bladeCol = oc >= 1 ? '#FDE68A' : CYAN;
  ctx.globalCompositeOperation = 'lighter';
  const bgl = ctx.createRadialGradient(hx + f * 12, hy - 10, 2, hx + f * 12, hy - 10, (16 + 34 * oc) * g);
  bgl.addColorStop(0, `${bladeCol}${oc >= 1 ? 'CC' : '88'}`);
  bgl.addColorStop(1, 'rgba(56,217,232,0)');
  ctx.fillStyle = bgl;
  ctx.fillRect(hx - 60, hy - 70, 120, 120);
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + f * 24, hy - 22);
  ctx.stroke();
  ctx.strokeStyle = oc > 0.05 ? bladeCol : '#9FB4C4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + f * 24, hy - 22);
  ctx.stroke();
  // World-anchored shield rings (one orbiting arc per quarter of overcharge)
  const segs = Math.ceil(oc * 4 - 1e-6);
  for (let i = 0; i < segs; i++) {
    const a0 = t * 2.2 + (i * Math.PI) / 2;
    ctx.strokeStyle = `rgba(56,217,232,${(oc >= 1 ? 0.95 : 0.65) * Math.min(1, g)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, a0, a0 + 1.1);
    ctx.stroke();
  }
  if (oc >= 1) w11Text(ctx, 'SHOCK READY', cx, p.y - 18, '#FDE68A', 9, 'center');
  if (dg.shockT > 0) {
    ctx.strokeStyle = `rgba(253,230,138,${dg.shockT})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 34 + (1 - dg.shockT) * 150, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawDiegeticHud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const dg = world.diegetic;
  if (!dg || dg.on) return;
  // Detached corner HUD: tiny bars far from the action
  const x = world.camera.x + 18;
  const y = world.camera.y + 92;
  hudPanel(ctx, x, y, 156, 52, 'rgba(255,255,255,0.22)');
  ctx.font = '700 8px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText('ENERGY', x + 6, y + 14);
  for (let i = 0; i < DIEG_MAX_PIPS; i++) {
    ctx.fillStyle = i < Math.floor(dg.pips) ? '#9FB4C4' : '#26262E';
    ctx.fillRect(x + 50 + i * 24, y + 7, 20, 8);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText('CHARGE', x + 6, y + 31);
  ctx.fillStyle = '#26262E';
  ctx.fillRect(x + 50, y + 24, 96, 8);
  ctx.fillStyle = '#9FB4C4';
  ctx.fillRect(x + 50, y + 24, 96 * dg.overcharge, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText('STAMINA', x + 6, y + 47);
  ctx.fillStyle = '#26262E';
  ctx.fillRect(x + 50, y + 40, 96, 8);
  ctx.fillStyle = '#9FB4C4';
  ctx.fillRect(x + 50, y + 40, 96 * (dg.pips / DIEG_MAX_PIPS), 8);
}

function drawDiegeticXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const dg = world.diegetic;
  if (!dg) return;
  const p = world.player;
  const hx = p.x + p.w / 2;
  const hy = p.y + p.h / 2;
  const cx = world.camera.x + DIEG_CORNER.x;
  const cy = world.camera.y + DIEG_CORNER.y;
  const d = Math.round(Math.hypot(hx - cx, hy - cy));
  if (dg.on) {
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hx, hy, 52, 0, Math.PI * 2);
    ctx.stroke();
    w12Chip(ctx, 'EYE SHIFT 0 px · CENTER OF ACTION', hx, p.y - 40, CYAN);
    ctx.strokeStyle = 'rgba(255,107,138,0.4)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,107,138,0.4)';
    ctx.strokeRect(cx - 78, cy - 26, 156, 52);
    w11Text(ctx, `A CORNER HUD WOULD COST ~${d} px`, cx - 74, cy + 40, 'rgba(255,138,160,0.75)', 9);
  } else {
    w12Arrow(ctx, hx, hy, cx + 10, cy + 6, '#FF3366', 2.5);
    ctx.strokeStyle = '#FF3366';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 78, cy - 26, 156, 52);
    w12Chip(ctx, `EYE SHIFT ${d} px`, (hx + cx) / 2, (hy + cy) / 2 - 18, '#FF3366');
    ctx.strokeStyle = 'rgba(56,217,232,0.5)';
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(hx, hy, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    w11Text(ctx, 'DIEGETIC: 0 px', hx, p.y - 40, 'rgba(56,217,232,0.7)', 9, 'center');
  }
}

// ── Wave 13 HUD ──

function drawWave13Hud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const w = 190;
  const x = world.camera.x + world.viewW - w - 14;
  const y = world.camera.y + 14;
  const row = (yy: number, label: string, value: string, vx: number, border: string, valueCol: string) => {
    hudPanel(ctx, x, yy, w, 26, border);
    ctx.textAlign = 'left';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText(label, x + 10, yy + 17);
    ctx.fillStyle = valueCol;
    ctx.fillText(value, x + vx, yy + 17);
  };
  const dim = 'rgba(255,255,255,0.22)';
  const gd = world.golden;
  if (gd) {
    const pct = gd.totalT > 0.2 ? Math.round((gd.onPathT / gd.totalT) * 100) : 0;
    row(y, 'ON PATH', `${pct}%`, 76, gd.on ? GOLD : dim, gd.on ? GOLD_HI : 'rgba(255,255,255,0.85)');
    row(y + 34, 'BRANCH', gd.branch, 70, gd.branch === 'MAIN' ? '#34D399' : dim, gd.branch === 'MAIN' ? '#34D399' : 'rgba(255,255,255,0.85)');
    row(y + 68, 'EXIT', gd.reached ? 'REACHED' : gd.goals > 0 ? `${gd.goals}× before` : 'NOT YET', 50, gd.reached ? '#34D399' : dim, gd.reached ? '#34D399' : 'rgba(255,255,255,0.85)');
  }
  const cr = world.crumbs;
  if (cr) {
    row(y, 'CRUMBS', `${cr.collected}/${cr.total}`, 68, cr.on ? GOLD : dim, cr.on ? GOLD_HI : 'rgba(255,255,255,0.6)');
    row(y + 34, 'ARC', cr.confidence < 0 ? '— —' : `${Math.round(cr.confidence * 100)}%`, 46, dim, 'rgba(255,255,255,0.85)');
    row(y + 68, 'FALLS', String(cr.falls), 60, cr.falls > 0 ? '#FF3366' : dim, cr.falls > 0 ? '#FF6B8A' : 'rgba(255,255,255,0.85)');
  }
  const lm = world.landmark;
  if (lm) {
    row(y, 'SPIRE', lm.on ? `${lm.distM.toFixed(0)} m` : 'NONE', 56, lm.on ? GOLD : dim, lm.on ? GOLD_HI : 'rgba(255,255,255,0.6)');
    row(y + 34, 'SIGHT', lm.on ? (lm.clear ? 'CLEAR' : 'BLOCKED') : '— —', 56, lm.on ? (lm.clear ? '#34D399' : '#FF3366') : dim, lm.on ? (lm.clear ? '#34D399' : '#FF6B8A') : 'rgba(255,255,255,0.6)');
  }
  const tc = world.teach;
  if (tc) {
    const n = tc.mastered.filter(Boolean).length;
    row(y, 'BEATS', `${n}/3 MASTERED`, 58, n === 3 ? '#34D399' : tc.on ? GOLD : dim, n === 3 ? '#34D399' : 'rgba(255,255,255,0.88)');
    row(y + 34, 'POPUPS', tc.on ? '0' : '1 WALL', 66, tc.on ? '#34D399' : '#FF3366', tc.on ? '#34D399' : '#FF6B8A');
    if (tc.modalOpen) drawTeachModal(ctx, world);
  }
}

// ───────────────────────── Wave 14 study scenes ─────────────────────────

const W14_DIM = 'rgba(255,255,255,0.22)';
const W14_TXT = 'rgba(255,255,255,0.88)';

function w14Hex(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function w14Mix(colors: string[], w: number[]): string {
  let r = 0;
  let g = 0;
  let b = 0;
  let s = 0;
  colors.forEach((c, i) => {
    const [cr, cg, cb] = w14Hex(c);
    r += cr * w[i];
    g += cg * w[i];
    b += cb * w[i];
    s += w[i];
  });
  s = s || 1;
  return `rgb(${Math.round(r / s)},${Math.round(g / s)},${Math.round(b / s)})`;
}
function w14Lerp(a: string, b: string, t: number): string {
  return w14Mix([a, b], [1 - t, t]);
}

function w14Row(ctx: CanvasRenderingContext2D, world: WorldSnapshot, idx: number, label: string, value: string, vx: number, border: string, valueCol: string, w = 190) {
  const x = world.camera.x + world.viewW - w - 14;
  const yy = world.camera.y + 14 + idx * 34;
  hudPanel(ctx, x, yy, w, 26, border);
  ctx.textAlign = 'left';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText(label, x + 10, yy + 17);
  ctx.fillStyle = valueCol;
  ctx.fillText(value, x + vx, yy + 17);
}

function w14Pad(ctx: CanvasRenderingContext2D, pl: { x: number; y: number; w: number; h: number; squash?: number }, t: number) {
  const sq = pl.squash ?? 0;
  const h = Math.max(4, pl.h - sq * 4);
  ctx.fillStyle = '#25252E';
  ctx.fillRect(pl.x, pl.y + (pl.h - h), pl.w, h);
  ctx.fillStyle = GOLD;
  ctx.fillRect(pl.x + 4, pl.y + (pl.h - h) - 4, pl.w - 8, 5);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2;
  ctx.strokeRect(pl.x + 4, pl.y + (pl.h - h) - 4, pl.w - 8, 5);
  // pulsing launch chevrons
  const a = 0.45 + 0.3 * Math.sin(t * 5 + pl.x);
  ctx.fillStyle = `rgba(253,230,138,${a})`;
  const cx = pl.x + pl.w / 2;
  for (let k = 0; k < 2; k++) {
    const y = pl.y - 12 - k * 9 - ((t * 14) % 9);
    ctx.beginPath();
    ctx.moveTo(cx, y - 5);
    ctx.lineTo(cx + 7, y + 2);
    ctx.lineTo(cx - 7, y + 2);
    ctx.closePath();
    ctx.fill();
  }
}

function w14Diamond(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string, stroke: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s * 0.8, y);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x - s * 0.8, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function w14Glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a: number) {
  if (a <= 0) return;
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = 'source-over';
}

function w14Lock(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(cx - 7, cy - 2, 14, 11);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy - 2, 5, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#050507';
  ctx.fillRect(cx - 1.5, cy + 2, 3, 4);
}

// ── Player Agency ──

const AG_COL: Record<'HIGH' | 'MID' | 'LOW', string> = { HIGH: '#38D9E8', MID: '#F59E0B', LOW: '#34D399' };

function drawAgencyBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot, scene: SceneDef) {
  const ag = world.agency;
  if (!ag) return;
  const t = world.time;
  const X = AGENCY_WALL_X;
  const W = AGENCY_WALL_W;
  // trench shadow + tunnel under the wall
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.fillRect(AGENCY_TRENCH_X, AGENCY_FLOOR_Y, AGENCY_SHAFT_X1 - AGENCY_TRENCH_X, AGENCY_TRENCH_Y - AGENCY_FLOOR_Y);
  // fortress wall body
  const body = (y0: number, y1: number) => {
    ctx.fillStyle = '#1F1F27';
    ctx.fillRect(X, y0, W, y1 - y0);
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    for (let y = y0 + 22; y < y1; y += 22) {
      ctx.beginPath();
      ctx.moveTo(X, y);
      ctx.lineTo(X + W, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(X, y0, W, y1 - y0);
  };
  body(AGENCY_WALL_TOP, AGENCY_DOOR_Y0);
  body(AGENCY_DOOR_Y1, AGENCY_LOW_Y0);
  // crenellated cap on the wall top
  ctx.fillStyle = '#34343C';
  for (let i = 0; i < 3; i++) ctx.fillRect(X + 2 + i * 20, AGENCY_WALL_TOP - 8, 14, 8);
  // mid door: smashable barrier, or the open doorway
  const door = scene.platforms.find((pl) => pl.tag === 'ag-door');
  const doorIntact = !!door && door.x >= 0;
  if (doorIntact && door) {
    const flash = (door.hitFlash ?? 0) > 0;
    ctx.fillStyle = flash ? '#FFFFFF' : '#6B4A24';
    ctx.fillRect(X, AGENCY_DOOR_Y0, W, AGENCY_DOOR_Y1 - AGENCY_DOOR_Y0);
    ctx.strokeStyle = '#2B1C0B';
    ctx.lineWidth = 2;
    for (let y = AGENCY_DOOR_Y0 + 16; y < AGENCY_DOOR_Y1; y += 16) {
      ctx.beginPath();
      ctx.moveTo(X, y);
      ctx.lineTo(X + W, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(X, AGENCY_DOOR_Y0, W, AGENCY_DOOR_Y1 - AGENCY_DOOR_Y0);
    ctx.fillStyle = '#FF3366';
    const hp = door.hp ?? 2;
    ctx.fillRect(X + 8, AGENCY_DOOR_Y0 + 8, 6 + 8 * hp, 4);
    w11Text(ctx, 'STRIKE', X + W / 2, AGENCY_DOOR_Y1 + 22, 'rgba(255,255,255,0.45)', 8, 'center');
  } else {
    ctx.fillStyle = '#0B0B0F';
    ctx.fillRect(X, AGENCY_DOOR_Y0, W, AGENCY_DOOR_Y1 - AGENCY_DOOR_Y0);
    ctx.strokeStyle = 'rgba(245,158,11,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(X, AGENCY_DOOR_Y0, W, AGENCY_DOOR_Y1 - AGENCY_DOOR_Y0);
  }
  // lower doorway: locked plug, partial shutter, or open tunnel
  const plug = scene.platforms.find((pl) => pl.tag === 'ag-lower');
  const plugH = plug && plug.x >= 0 ? plug.h : 0;
  ctx.fillStyle = '#0B0B0F';
  ctx.fillRect(X, AGENCY_LOW_Y0, W, AGENCY_LOW_Y1 - AGENCY_LOW_Y0);
  if (plugH > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(X, AGENCY_LOW_Y0, W, plugH);
    ctx.clip();
    ctx.fillStyle = '#3A1620';
    ctx.fillRect(X, AGENCY_LOW_Y0, W, plugH);
    ctx.fillStyle = '#FF3366';
    for (let x = X - 40; x < X + W + 40; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, AGENCY_LOW_Y0 + plugH);
      ctx.lineTo(x + 9, AGENCY_LOW_Y0 + plugH);
      ctx.lineTo(x + 49, AGENCY_LOW_Y0);
      ctx.lineTo(x + 40, AGENCY_LOW_Y0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#FF3366';
    ctx.lineWidth = 2;
    ctx.strokeRect(X, AGENCY_LOW_Y0, W, plugH);
    if (plugH > 36) w14Lock(ctx, X + W / 2, AGENCY_LOW_Y0 + plugH / 2 - 2, '#FF6B8A');
  }
  // upper seal: a force-field shutter hanging above the wall top
  const seal = scene.platforms.find((pl) => pl.tag === 'ag-upper');
  if (seal) {
    const bottom = seal.y + seal.h;
    if (bottom > 0) {
      const g = ctx.createLinearGradient(0, 0, 0, bottom);
      g.addColorStop(0, 'rgba(255,51,102,0.05)');
      g.addColorStop(1, 'rgba(255,51,102,0.32)');
      ctx.fillStyle = g;
      ctx.fillRect(X, 0, W, bottom);
      ctx.strokeStyle = `rgba(255,107,138,${0.5 + 0.25 * Math.sin(t * 4)})`;
      ctx.lineWidth = 2;
      for (let y = 20 + ((t * 20) % 20); y < bottom; y += 20) {
        ctx.beginPath();
        ctx.moveTo(X, y);
        ctx.lineTo(X + W, y);
        ctx.stroke();
      }
      ctx.strokeRect(X, 0, W, bottom);
      if (bottom > 50) w14Lock(ctx, X + W / 2, bottom - 30, '#FF6B8A');
    }
  }
  // catwalk beyond the door + spring pad
  w14Pad(ctx, { ...AGENCY_SPRING, squash: scene.platforms.find((pl) => pl.kind === 'bounce')?.squash ?? 0 }, t);
  // vault
  const v = AGENCY_VAULT;
  const open = ag.cleared;
  w14Glow(ctx, v.x + v.w / 2, v.y + 14, 90, '253,230,138', open ? 0.5 : 0.22 + 0.08 * Math.sin(t * 3));
  ctx.fillStyle = open ? '#1F3B2C' : '#2A2112';
  ctx.fillRect(v.x, v.y, v.w, v.h);
  ctx.strokeStyle = open ? '#34D399' : GOLD;
  ctx.lineWidth = 3;
  ctx.strokeRect(v.x, v.y, v.w, v.h);
  ctx.fillStyle = open ? '#34D399' : GOLD_HI;
  ctx.fillRect(v.x + v.w / 2 - 5, v.y + 12, 10, 14);
  w11Text(ctx, open ? 'CLEARED' : 'VAULT', v.x + v.w / 2, v.y - 8, open ? '#34D399' : GOLD_HI, 11, 'center');
  if (ag.flash > 0) {
    ctx.fillStyle = `rgba(253,230,138,${0.18 * ag.flash})`;
    ctx.fillRect(world.camera.x, world.camera.y, world.viewW, WORLD_HEIGHT);
  }
}

function drawAgencyXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const ag = world.agency;
  if (!ag) return;
  const taking = ag.chosen !== 'NONE' ? ag.chosen : ag.live;
  const start = { x: 80, y: 398 };
  const end = { x: AGENCY_VAULT.x + AGENCY_VAULT.w / 2, y: 396 };
  const high = [start, { x: 430, y: 398 }, ...AGENCY_RAFTS.map((r) => ({ x: r.x + r.w / 2, y: r.y - 24 })), { x: 1030, y: AGENCY_WALL_TOP - 24 }, { x: 1110, y: 306 }, { x: 1230, y: 398 }, end];
  const mid = [start, { x: 760, y: 398 }, { x: 820, y: 351 }, { x: 930, y: 306 }, { x: 1030, y: 306 }, { x: 1110, y: 306 }, { x: 1230, y: 398 }, end];
  const low = [start, { x: 770, y: 398 }, { x: 830, y: 476 }, { x: 1040, y: 476 }, { x: 1110, y: 470 }, { x: 1118, y: 268 }, { x: 1180, y: 360 }, { x: 1240, y: 398 }, end];
  const draw = (pts: { x: number; y: number }[], key: 'HIGH' | 'MID' | 'LOW', open: boolean) => {
    const live = taking === key;
    ctx.strokeStyle = open ? AG_COL[key] : 'rgba(255,51,102,0.55)';
    ctx.globalAlpha = live ? 1 : 0.5;
    ctx.lineWidth = live ? 4 : 2;
    ctx.setLineDash(live ? [] : [8, 6]);
    if (live) {
      ctx.shadowColor = AG_COL[key];
      ctx.shadowBlur = 12;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  };
  const upOpen = ag.upperGap >= AGENCY_FIT_GAP;
  const loOpen = ag.lowerGap >= AGENCY_FIT_GAP;
  draw(high, 'HIGH', upOpen);
  draw(mid, 'MID', true);
  draw(low, 'LOW', loOpen);
  w12Chip(ctx, upOpen ? (taking === 'HIGH' ? 'HIGH · RAFTS ◀ YOU' : 'HIGH · RAFTS') : 'HIGH · SEALED', 700, 120, upOpen ? AG_COL.HIGH : '#FF3366');
  w12Chip(ctx, taking === 'MID' ? 'MID · SMASH ◀ YOU' : 'MID · SMASH', 880, 288, AG_COL.MID);
  w12Chip(ctx, loOpen ? (taking === 'LOW' ? 'LOW · SPRING ◀ YOU' : 'LOW · SPRING') : 'LOW · SEALED', 920, 510, loOpen ? AG_COL.LOW : '#FF3366');
  w12Chip(ctx, `ROUTES ${ag.routes}/3 · OPENNESS ${Math.round(ag.openness * 100)}%`, world.camera.x + world.viewW / 2, world.camera.y + 282, ag.routes >= 3 ? '#34D399' : ag.routes === 2 ? GOLD : '#FF3366');
}

// ── Player Expression ──

const EXPR_RANK_COL = ['#7C7C88', '#38D9E8', '#34D399', '#FBBF24', '#FF6B4A', '#F472B6'];
const EXPR_SHORT: Record<string, string> = { 'JUMP-STRIKE': 'JS', 'AIR-BOUNCE': 'AB', 'SPIN-SLASH': 'SS', 'RAPID-DASH': 'RD' };

function drawExpressionBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const ex = world.expression;
  if (!ex) return;
  const t = world.time;
  // neon floor stripe
  ctx.fillStyle = ex.on ? 'rgba(244,114,182,0.5)' : 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, EXPR_FLOOR_Y, EXPR_WORLD_W, 2);
  for (const pad of EXPR_PADS) w14Pad(ctx, { ...pad, squash: world.platforms.find((pl) => pl.kind === 'bounce' && pl.x === pad.x)?.squash ?? 0 }, t);
  // targets
  EXPR_TARGETS.forEach((tg, i) => {
    const cd = ex.targetCd[i];
    const alive = cd <= 0;
    ctx.globalAlpha = alive ? 1 : 0.25;
    ctx.strokeStyle = alive ? '#FF6B4A' : '#777';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tg.x, tg.y, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = alive ? '#FF3366' : '#444';
    ctx.beginPath();
    ctx.arc(tg.x, tg.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(tg.x, tg.y, 15 + 3 * Math.sin(t * 4 + i), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  // airborne rings
  EXPR_RINGS.forEach((r, i) => {
    const alive = ex.ringCd[i] <= 0;
    ctx.globalAlpha = alive ? 1 : 0.25;
    ctx.strokeStyle = alive ? '#FDE68A' : '#777';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 11, 26, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (alive) w14Glow(ctx, r.x, r.y, 36, '253,230,138', 0.14 + 0.06 * Math.sin(t * 4 + i));
    ctx.globalAlpha = 1;
  });
  // style trail
  for (const tr of ex.trail) {
    const a = Math.max(0, 1 - tr.age / 0.7);
    ctx.globalAlpha = a * 0.8;
    ctx.fillStyle = tr.color;
    const s = 4 + 8 * a;
    ctx.fillRect(tr.x - s / 2, tr.y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
}

function drawExprHeroFx(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const ex = world.expression;
  if (!ex) return;
  const p = world.player;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  if (ex.spinT > 0) {
    const k = 1 - ex.spinT / 0.32;
    ctx.strokeStyle = ex.on ? EXPR_MOVE_COLOR['SPIN-SLASH'] : 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 1 - k * 0.7;
    ctx.beginPath();
    ctx.arc(cx, cy, 30 + k * 14, k * 7, k * 7 + Math.PI * 1.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (ex.on && ex.rank !== 'D') {
    const ri = EXPR_RANKS.indexOf(ex.rank);
    w14Glow(ctx, cx, cy, 40 + ri * 6, w14Hex(EXPR_RANK_COL[ri]).join(','), 0.1 + ri * 0.04);
  }
}

function drawExprHud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const ex = world.expression;
  if (!ex) return;
  const ri = EXPR_RANKS.indexOf(ex.rank);
  w14Row(ctx, world, 0, 'STYLE', ex.on ? `RANK ${ex.rank}` : 'FLAT SCORE', 62, ex.on ? EXPR_RANK_COL[ri] : W14_DIM, ex.on ? EXPR_RANK_COL[ri] : W14_TXT);
  w14Row(ctx, world, 1, 'VARIETY', `${ex.unique} moves · ×${ex.mult.toFixed(1)}`, 74, ex.on ? GOLD : W14_DIM, W14_TXT);
  w14Row(ctx, world, 2, 'SCORE', String(ex.score), 62, W14_DIM, W14_TXT);
  const rx = world.camera.x + world.viewW - 204;
  const ry = world.camera.y + 118;
  if (ex.on) {
    // Devil-May-Cry style rank letter + live move popup
    ctx.font = '900 54px "Chakra Petch", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(5,5,8,0.85)';
    ctx.fillText(ex.rank, rx + 190 + 3, ry + 46 + 3);
    ctx.fillStyle = EXPR_RANK_COL[ri];
    ctx.fillText(ex.rank, rx + 190, ry + 46);
    ctx.textAlign = 'left';
  }
  if (ex.popup) {
    const a = Math.max(0, 1 - ex.popup.age / 1.1);
    ctx.globalAlpha = a;
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(5,5,8,0.85)';
    ctx.fillText(ex.popup.text, rx + 191, ry + 71 - ex.popup.age * 10);
    ctx.fillStyle = ex.popup.color;
    ctx.fillText(ex.popup.text, rx + 190, ry + 70 - ex.popup.age * 10);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

function drawExprXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const ex = world.expression;
  if (!ex) return;
  const cx = world.camera.x + world.viewW / 2;
  const y0 = world.camera.y + 252;
  // ring buffer
  const sw = 30;
  const x0 = cx - (EXPR_BUFFER * (sw + 4)) / 2;
  for (let i = 0; i < EXPR_BUFFER; i++) {
    const m = ex.buffer[ex.buffer.length - EXPR_BUFFER + i];
    const x = x0 + i * (sw + 4);
    ctx.fillStyle = 'rgba(5,5,8,0.88)';
    ctx.fillRect(x, y0, sw, 22);
    ctx.strokeStyle = m ? EXPR_MOVE_COLOR[m] : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y0, sw, 22);
    if (m) w11Text(ctx, EXPR_SHORT[m], x + sw / 2, y0 + 15, EXPR_MOVE_COLOR[m], 10, 'center');
  }
  w11Text(ctx, 'RECENT MOVES (ring buffer of 6)', cx, y0 - 5, 'rgba(255,255,255,0.55)', 9, 'center');
  // style meter with rank ticks
  const mw = EXPR_BUFFER * (sw + 4) - 4;
  const my = y0 + 32;
  ctx.fillStyle = 'rgba(5,5,8,0.88)';
  ctx.fillRect(x0, my, mw, 12);
  const ri = EXPR_RANKS.indexOf(ex.rank);
  ctx.fillStyle = ex.on ? EXPR_RANK_COL[ri] : '#444';
  ctx.fillRect(x0, my, (mw * ex.meter) / 100, 12);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x0, my, mw, 12);
  EXPR_RANK_AT.forEach((at, i) => {
    if (i === 0) return;
    ctx.beginPath();
    ctx.moveTo(x0 + (mw * at) / 100, my);
    ctx.lineTo(x0 + (mw * at) / 100, my + 12);
    ctx.stroke();
    w11Text(ctx, EXPR_RANKS[i], x0 + (mw * at) / 100 + 2, my + 24, EXPR_RANK_COL[i], 8);
  });
  const stale = ex.on && ex.repeat >= 1 && ex.idle < 1.6;
  w12Chip(ctx, ex.on ? (stale ? `STALE MOVE ×${Math.max(0.25, 1 - 0.3 * Math.min(3, ex.repeat)).toFixed(1)}` : 'FRESH') : 'NO STYLE SYSTEM · SPAM = SAME', cx, my + 30, stale ? '#FF3366' : ex.on ? '#34D399' : 'rgba(255,255,255,0.55)');
  w12Chip(ctx, `METER ${Math.round(ex.meter)} · UNIQUE ${ex.unique}/4`, cx, my + 50, ex.on ? GOLD : 'rgba(255,255,255,0.55)');
}

// ── POI Density ──

function drawPoiBackdrop(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const camX = world.camera.x;
  const sky = ctx.createLinearGradient(0, -300, 0, 440);
  sky.addColorStop(0, '#120C16');
  sky.addColorStop(0.7, '#3A2216');
  sky.addColorStop(1, '#8A5424');
  ctx.fillStyle = sky;
  ctx.fillRect(camX - 20, -300, viewW + 40, 760);
  // low desert sun
  ctx.fillStyle = 'rgba(253,230,138,0.85)';
  ctx.beginPath();
  ctx.arc(camX + viewW * 0.78, 300, 34, 0, Math.PI * 2);
  ctx.fill();
  // parallax dune bands
  const bands: [number, number, number, string][] = [
    [0.18, 330, 46, '#3A2519'],
    [0.38, 365, 38, '#4A2E1B'],
    [0.62, 395, 28, '#5A3820'],
  ];
  for (const [par, base, amp, col] of bands) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(camX - 20, 460);
    for (let x = camX - 20; x <= camX + viewW + 40; x += 20) {
      const wx = x + camX * (par - 1) * -1;
      ctx.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(wx * 0.006 + par * 9)) - amp * 0.3 * Math.sin(wx * 0.017));
    }
    ctx.lineTo(camX + viewW + 40, 460);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPoiBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const po = world.poi;
  if (!po) return;
  const t = world.time;
  const F = POI_FLOOR_Y;
  ctx.fillStyle = '#B8863E';
  ctx.fillRect(0, F, POI_WORLD_W, 3);
  // distance posts (both modes): the only furniture of the empty desert
  for (let x = 200; x < POI_WORLD_W; x += 200) {
    if (x < world.camera.x - 30 || x > world.camera.x + viewW + 30) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x - 1, F - 14, 2, 14);
    w11Text(ctx, `${x}`, x, F - 18, 'rgba(255,255,255,0.3)', 8, 'center');
  }
  // goal flag
  const gx = POI_GOAL_X;
  ctx.fillStyle = '#E5E7EB';
  ctx.fillRect(gx, F - 80, 3, 80);
  ctx.fillStyle = po.finished ? '#34D399' : GOLD;
  ctx.fillRect(gx + 3, F - 80, 30, 18);
  w11Text(ctx, 'END', gx + 18, F - 86, 'rgba(255,255,255,0.65)', 9, 'center');
  for (const poi of po.pois) {
    if (poi.x < world.camera.x - 80 || poi.x > world.camera.x + viewW + 80) continue;
    const col = POI_KIND_COLOR[poi.kind];
    const rgb = w14Hex(col).join(',');
    const x = poi.x;
    const dim = poi.found ? 0.5 : 1;
    // beacon shaft so the POI is spotted from afar
    if (!poi.found) {
      const g = ctx.createLinearGradient(0, F - 240, 0, F);
      g.addColorStop(0, `rgba(${rgb},0)`);
      g.addColorStop(1, `rgba(${rgb},0.2)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - 10, F - 240, 20, 240);
    }
    switch (poi.kind) {
      case 'SHRINE': {
        ctx.fillStyle = '#2A2A33';
        ctx.fillRect(x - 16, F - 20, 32, 20);
        ctx.fillRect(x - 9, F - 70, 18, 52);
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 9, F - 70, 18, 52);
        const r = 7 + 2 * Math.sin(t * 3);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x, F - 82, r, 0, Math.PI * 2);
        ctx.fill();
        w14Glow(ctx, x, F - 82, 56, rgb, 0.4 * dim);
        break;
      }
      case 'RELIC': {
        if (poi.broken) {
          ctx.fillStyle = col;
          for (let k = 0; k < 5; k++) ctx.fillRect(x - 18 + k * 8, F - 5 - (k % 2) * 4, 6, 5);
        } else {
          const bob = Math.sin(t * 2.4) * 4;
          w14Diamond(ctx, x, F - 40 + bob, 18, col, '#050507');
          w14Glow(ctx, x, F - 40 + bob, 50, rgb, 0.3 * dim);
          ctx.fillStyle = '#2A2A33';
          ctx.fillRect(x - 14, F - 14, 28, 14);
        }
        break;
      }
      case 'VISTA': {
        // pad is a real platform (drawn below); a flag marks the lookout
        ctx.fillStyle = col;
        ctx.fillRect(x + 80, 240, 3, 22);
        ctx.fillRect(x + 83, 240, 16, 10);
        w14Glow(ctx, x - 22, F - 14, 50, rgb, 0.25 * dim);
        break;
      }
      case 'CHEST': {
        // half-buried in a dune
        ctx.fillStyle = '#4A2E1B';
        ctx.beginPath();
        ctx.ellipse(x, F, 44, 16, 0, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#7A4F1D';
        ctx.fillRect(x - 17, F - 24, 34, 18);
        ctx.fillStyle = poi.found ? '#FDE68A' : '#9A6A26';
        ctx.fillRect(x - 17, F - 30, 34, poi.found ? 4 : 8);
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 17, F - 24, 34, 18);
        ctx.fillStyle = col;
        ctx.fillRect(x - 3, F - 18, 6, 6);
        if (!poi.found) w14Glow(ctx, x, F - 30, 36 + 8 * Math.sin(t * 5), rgb, 0.32);
        break;
      }
      case 'BELL': {
        ctx.fillStyle = '#2A2A33';
        ctx.fillRect(x - 15, F - 190, 30, 190);
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 15, F - 190, 30, 190);
        ctx.fillStyle = '#3A3A45';
        ctx.beginPath();
        ctx.moveTo(x - 22, F - 190);
        ctx.lineTo(x, F - 222);
        ctx.lineTo(x + 22, F - 190);
        ctx.closePath();
        ctx.fill();
        const sw = Math.sin(t * 2.2) * 0.25 * (poi.found ? 1.8 : 1);
        ctx.save();
        ctx.translate(x, F - 176);
        ctx.rotate(sw);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-9, 18);
        ctx.quadraticCurveTo(-9, 0, 0, -2);
        ctx.quadraticCurveTo(9, 0, 9, 18);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        w14Glow(ctx, x, F - 170, 50, rgb, 0.25 * dim);
        break;
      }
    }
    if (poi.pulse > 0) {
      ctx.strokeStyle = `rgba(${rgb},${poi.pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, F - 40, 20 + (1 - poi.pulse) * 70, 0, Math.PI * 2);
      ctx.stroke();
      w11Text(ctx, POI_NAMES[poi.kind], x, F - 100 - (1 - poi.pulse) * 20, `rgba(${rgb},${Math.min(1, poi.pulse * 1.6)})`, 11, 'center');
    }
  }
}

function drawPoiXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const po = world.poi;
  if (!po) return;
  const p = world.player;
  const cx = p.x + p.w / 2;
  const ey = p.y + 8;
  const right = world.camera.x + world.viewW;
  // horizon sightline cone (the visible window ahead of the hero)
  const next = po.pois.find((q) => !q.found && q.x >= cx - 105);
  const tx = next ? next.x : right;
  const ty = next ? POI_FLOOR_Y - 60 : ey - 40;
  const len = Math.max(60, Math.min(right + 40, tx) - cx);
  const half = 0.28;
  const inView = po.nextVisible;
  const col = !po.on ? '#FF3366' : inView ? '#34D399' : GOLD;
  ctx.fillStyle = col;
  ctx.globalAlpha = 0.1;
  ctx.beginPath();
  ctx.moveTo(cx, ey);
  ctx.lineTo(cx + len, ey - len * Math.tan(half) * 1.6);
  ctx.lineTo(cx + len, ey + len * Math.tan(half) * 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(cx, ey);
  ctx.lineTo(next ? tx : cx + len, next ? ty : ey);
  ctx.stroke();
  ctx.setLineDash([]);
  // all POI ticks + spacing bracket
  for (const q of po.pois) {
    ctx.fillStyle = q.found ? 'rgba(255,255,255,0.3)' : POI_KIND_COLOR[q.kind];
    ctx.fillRect(q.x - 2, POI_FLOOR_Y + 6, 4, 14);
  }
  if (po.pois.length >= 2) {
    const a = po.pois[0].x;
    const b = po.pois[1].x;
    w12Arrow(ctx, a, POI_FLOOR_Y + 34, b, POI_FLOOR_Y + 34, GOLD, 1.5);
    w12Arrow(ctx, b, POI_FLOOR_Y + 34, a, POI_FLOOR_Y + 34, GOLD, 1.5);
    w12Chip(ctx, `SPACING ${Math.round(po.spacing)} px ≈ ${po.secPerPoi.toFixed(1)} s`, (a + b) / 2, POI_FLOOR_Y + 40, GOLD);
  }
  const mean = po.gaps.length > 0 ? po.gaps.reduce((s, g) => s + g, 0) / po.gaps.length : 0;
  const lbl = !po.on
    ? 'NOTHING ON THE HORIZON'
    : next
      ? `NEXT ${POI_NAMES[next.kind]} · ${Math.round(po.nextDx)} px · ${inView ? 'IN SIGHT' : 'OVER THE HORIZON'}`
      : 'NO MORE POIs AHEAD';
  w12Chip(ctx, lbl, world.camera.x + world.viewW / 2, world.camera.y + 282, col);
  w12Chip(ctx, po.gaps.length > 0 ? `AVG ${mean.toFixed(1)} s BETWEEN DISCOVERIES (${po.gaps.length})` : 'AVG — s BETWEEN DISCOVERIES', world.camera.x + world.viewW / 2, world.camera.y + 302, 'rgba(255,255,255,0.7)');
}

// ── Collections / Completionism ──

function drawCollectBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const cl = world.collect;
  if (!cl) return;
  const t = world.time;
  const p = world.player;
  // gallery back-wall niches
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let x = 120; x < COL_WORLD_W - 100; x += 240) {
    ctx.fillRect(x, 110, 110, 290);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x + 10, 120, 90, 270);
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
  }
  for (let i = 0; i < COL_RELICS.length; i++) {
    const r = COL_RELICS[i];
    if (cl.got[i]) {
      if (cl.on && cl.pop[i] > 0) {
        ctx.strokeStyle = `rgba(253,230,138,${cl.pop[i]})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 12 + (1 - cl.pop[i]) * 40, 0, Math.PI * 2);
        ctx.stroke();
      }
      continue;
    }
    const bob = Math.sin(t * 2.4 + i) * 3;
    if (cl.on) {
      const near = i === cl.nearest;
      w14Glow(ctx, r.x, r.y + bob, 34 + 10 * Math.sin(t * 4 + i), '253,230,138', 0.22 + (near ? 0.18 * cl.hint : 0));
      w14Diamond(ctx, r.x, r.y + bob, 13, GOLD_HI, '#7C4A03');
      w11Text(ctx, String(i + 1).padStart(2, '0'), r.x, r.y + bob + 28, GOLD_HI, 10, 'center');
      // Hint Glint: a periodic sparkle star on every missing relic, strongest on the nearest
      const ph = (cl.glintT * 0.7 + i * 0.37) % 1;
      if (ph < 0.35 && cl.hint > 0) {
        const k = Math.sin((ph / 0.35) * Math.PI);
        const sz = (6 + 14 * k) * (0.4 + 0.6 * cl.hint);
        ctx.fillStyle = `rgba(255,255,255,${k * cl.hint})`;
        ctx.fillRect(r.x - 1, r.y + bob - sz, 2, sz * 2);
        ctx.fillRect(r.x - sz, r.y + bob - 1, sz * 2, 2);
      }
    } else {
      w14Diamond(ctx, r.x, r.y + bob, 12, '#B8B8C4', '#44444C');
    }
  }
  // directional glint toward the nearest missing relic
  if (cl.on && cl.hint > 0 && cl.nearest >= 0) {
    const r = COL_RELICS[cl.nearest];
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const ang = Math.atan2(r.y - cy, r.x - cx);
    const d = Math.hypot(r.x - cx, r.y - cy);
    if (d > 70) {
      const ax = cx + Math.cos(ang) * 46;
      const ay = cy + Math.sin(ang) * 46;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.globalAlpha = (0.35 + 0.25 * Math.sin(t * 6)) * cl.hint;
      ctx.fillStyle = GOLD_HI;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-5, -6);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }
}

function drawCollectXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const cl = world.collect;
  if (!cl) return;
  const p = world.player;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, 64, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < COL_RELICS.length; i++) {
    if (cl.got[i]) continue;
    const r = COL_RELICS[i];
    const ang = Math.atan2(r.y - cy, r.x - cx);
    const d = Math.hypot(r.x - cx, r.y - cy);
    const len = 8 + Math.max(0, 14 - d / 40);
    const col = i === cl.nearest ? '#34D399' : GOLD;
    ctx.strokeStyle = col;
    ctx.lineWidth = i === cl.nearest ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * 64, cy + Math.sin(ang) * 64);
    ctx.lineTo(cx + Math.cos(ang) * (64 + len), cy + Math.sin(ang) * (64 + len));
    ctx.stroke();
    w11Text(ctx, String(i + 1).padStart(2, '0'), cx + Math.cos(ang) * (64 + len + 12), cy + Math.sin(ang) * (64 + len + 12) + 3, col, 9, 'center');
  }
  w12Chip(ctx, cl.collected >= COL_COUNT ? 'SET COMPLETE' : `MISSING ${COL_COUNT - cl.collected} · NEAREST #${String(cl.nearest + 1).padStart(2, '0')}`, world.camera.x + world.viewW / 2, world.camera.y + 282, cl.collected >= COL_COUNT ? '#34D399' : GOLD);
}

function drawCollectHud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const cl = world.collect;
  if (!cl) return;
  if (!cl.on) {
    w14Row(ctx, world, 0, 'COUNTER', 'NONE', 78, W14_DIM, 'rgba(255,255,255,0.6)');
    w14Row(ctx, world, 1, 'SET TRACKER', 'NONE', 98, W14_DIM, 'rgba(255,255,255,0.6)');
    return;
  }
  const pct = Math.round((cl.collected / COL_COUNT) * 100);
  w14Row(ctx, world, 0, 'COLLECTED', `${cl.collected}/${COL_COUNT}`, 96, GOLD, GOLD_HI);
  w14Row(ctx, world, 1, 'COMPLETE', `${pct}%`, 96, cl.completed ? '#34D399' : W14_DIM, cl.completed ? '#34D399' : W14_TXT);
  // 8-slot tray, pinned top-centre
  const sw = 26;
  const gap = 6;
  const tw = COL_COUNT * sw + (COL_COUNT - 1) * gap;
  const x0 = world.camera.x + world.viewW / 2 - tw / 2;
  const y0 = world.camera.y + 14;
  hudPanel(ctx, x0 - 8, y0 - 6, tw + 16, sw + 32, cl.completed ? '#34D399' : GOLD);
  for (let i = 0; i < COL_COUNT; i++) {
    const x = x0 + i * (sw + gap);
    const filled = cl.got[i];
    ctx.fillStyle = filled ? GOLD : '#16161C';
    ctx.fillRect(x, y0, sw, sw);
    ctx.strokeStyle = filled ? GOLD_HI : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y0, sw, sw);
    if (filled) {
      w11Text(ctx, String(i + 1).padStart(2, '0'), x + sw / 2, y0 + 17, '#1A1000', 11, 'center');
      if (i === cl.lastSlot && cl.slotFlash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${0.7 * cl.slotFlash})`;
        ctx.fillRect(x, y0, sw, sw);
      }
    } else w11Text(ctx, '○', x + sw / 2, y0 + 18, 'rgba(255,255,255,0.3)', 13, 'center');
  }
  const dots = Array.from({ length: COL_COUNT }, (_, i) => (cl.got[i] ? '●' : '○')).join(' ');
  w11Text(ctx, dots, world.camera.x + world.viewW / 2, y0 + sw + 15, GOLD_HI, 10, 'center');
  if (cl.completeT > 0 || cl.completed) {
    const k = cl.completeT > 0 ? Math.min(1, cl.completeT / 1.2) : 0;
    const cxm = world.camera.x + world.viewW / 2;
    const cym = world.camera.y + 130;
    if (cl.completeT > 0) {
      ctx.globalCompositeOperation = 'lighter';
      for (let r = 0; r < 12; r++) {
        const a = (r / 12) * Math.PI * 2 + world.time * 0.6;
        ctx.strokeStyle = `rgba(253,230,138,${0.35 * k})`;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(cxm + Math.cos(a) * 60, cym + Math.sin(a) * 30);
        ctx.lineTo(cxm + Math.cos(a) * (150 + (1 - k) * 80), cym + Math.sin(a) * (80 + (1 - k) * 40));
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.font = '900 34px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(5,5,8,0.85)';
      ctx.fillText('100% COMPLETE!', cxm + 3, cym + 3);
      ctx.fillStyle = GOLD_HI;
      ctx.fillText('100% COMPLETE!', cxm, cym);
      ctx.textAlign = 'left';
    }
  }
  if (cl.completed) w14Row(ctx, world, 2, 'SET BONUS', '+1000', 96, '#34D399', '#34D399');
  else w14Row(ctx, world, 2, 'SET BONUS', 'LOCKED', 96, W14_DIM, 'rgba(255,255,255,0.6)');
}

// ── Day / Night Rhythm ──

const RHY_SKY_TOP = ['#2A2350', '#1E5FA8', '#2B1A4A', '#050816'];
const RHY_SKY_BOT = ['#F59E6B', '#7CC4EE', '#EF6B3F', '#0F1B3D'];

function drawRhythmBackdrop(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const rh = world.rhythm;
  if (!rh) return;
  const camX = world.camera.x;
  const t = world.time;
  const w = [rh.w.DAWN, rh.w.DAY, rh.w.DUSK, rh.w.NIGHT];
  const sky = ctx.createLinearGradient(0, -300, 0, 440);
  sky.addColorStop(0, w14Mix(RHY_SKY_TOP, w));
  sky.addColorStop(1, w14Mix(RHY_SKY_BOT, w));
  ctx.fillStyle = sky;
  ctx.fillRect(camX - 20, -300, viewW + 40, 760);
  // stars
  if (rh.night > 0.05) {
    ctx.fillStyle = `rgba(255,255,255,${0.8 * rh.night})`;
    for (let i = 0; i < 46; i++) {
      const sx = camX + ((i * 163) % Math.floor(viewW));
      const sy = 20 + ((i * 71) % 230);
      const tw = 0.6 + 0.4 * Math.sin(t * 2 + i);
      ctx.globalAlpha = rh.night * tw;
      ctx.fillRect(sx, sy, i % 4 === 0 ? 3 : 2, i % 4 === 0 ? 3 : 2);
    }
    ctx.globalAlpha = 1;
  }
  // sun + moon on their arcs (6→18 sun above the horizon, 18→30 moon)
  const hor = 372;
  const ccx = camX + viewW / 2;
  const rx = viewW * 0.42;
  const ry = 250;
  const arc = (h: number) => {
    const th = ((h - 6) / 12) * Math.PI;
    return { x: ccx - rx * Math.cos(th), y: hor - ry * Math.sin(th) };
  };
  const sun = rh.on ? arc(rh.hour) : { x: ccx, y: hor - ry };
  const moon = arc(rh.hour + 12);
  w14Glow(ctx, sun.x, sun.y, 110, '253,230,138', 0.35 * (1 - rh.night));
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(sun.x - 14, sun.y - 14, 28, 28);
  if (rh.on) {
    ctx.fillStyle = '#E5E7EB';
    ctx.beginPath();
    ctx.arc(moon.x, moon.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = w14Mix(RHY_SKY_TOP, w);
    ctx.beginPath();
    ctx.arc(moon.x + 7, moon.y - 3, 12, 0, Math.PI * 2);
    ctx.fill();
    w14Glow(ctx, moon.x, moon.y, 90, '165,180,252', 0.25 * rh.night);
  }
  // clouds (drift only while the clock runs)
  const drift = rh.on ? t * 8 : 0;
  ctx.fillStyle = w14Mix(['#6A4C7A', '#EAF4FB', '#8A4A5A', '#1A2448'], w);
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 5; i++) {
    const cx = camX + ((i * 330 + drift * (0.6 + i * 0.1)) % (viewW + 200)) - 100;
    const cy = 70 + i * 34;
    ctx.fillRect(cx, cy, 90, 12);
    ctx.fillRect(cx + 18, cy - 9, 54, 12);
  }
  ctx.globalAlpha = 1;
  // distant hills hide the below-horizon bodies
  const hillCol = w14Mix(['#3A2E4A', '#3F6B5A', '#3A2440', '#0B1226'], w);
  ctx.fillStyle = hillCol;
  ctx.beginPath();
  ctx.moveTo(camX - 20, 460);
  for (let x = camX - 20; x <= camX + viewW + 40; x += 20) {
    const wx = x + camX * 0.3;
    ctx.lineTo(x, 380 - 34 * (0.5 + 0.5 * Math.sin(wx * 0.007)) - 14 * Math.sin(wx * 0.019));
  }
  ctx.lineTo(camX + viewW + 40, 460);
  ctx.closePath();
  ctx.fill();
  const lit = rh.lantern;
  const wallCol = w14Mix(['#4A3F5C', '#C9B79C', '#5A3A4A', '#161B33'], w);
  // houses + windows + rooftop birds
  RHY_HOUSES.forEach((h, hi) => {
    if (h.x + h.w < camX - 40 || h.x > camX + viewW + 40) return;
    const top = RHY_FLOOR_Y - h.h;
    ctx.fillStyle = wallCol;
    ctx.fillRect(h.x, top, h.w, h.h);
    ctx.fillStyle = w14Mix(['#2A2036', '#7A3F2B', '#3A1F2A', '#0B0E1E'], w);
    ctx.beginPath();
    ctx.moveTo(h.x - 10, top);
    ctx.lineTo(h.x + h.w / 2, top - 40);
    ctx.lineTo(h.x + h.w + 10, top);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(h.x, top, h.w, h.h);
    for (let wy = top + 28; wy < RHY_FLOOR_Y - 50; wy += 54) {
      for (let wx = h.x + 20; wx < h.x + h.w - 30; wx += 52) {
        ctx.fillStyle = lit > 0.02 ? w14Lerp('#1A1A22', '#FDBA4C', lit) : '#1A1A22';
        ctx.fillRect(wx, wy, 26, 30);
        ctx.strokeStyle = '#050507';
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, wy, 26, 30);
        w14Glow(ctx, wx + 13, wy + 15, 46, '253,186,76', 0.32 * lit);
      }
    }
    ctx.fillStyle = '#2B1C10';
    ctx.fillRect(h.x + h.w / 2 - 12, RHY_FLOOR_Y - 42, 24, 42);
    // perched birds (static, resting) when not foraging
    if (rh.birds < 0.5) {
      ctx.fillStyle = '#9CA3AF';
      ctx.fillRect(h.x + 14 + (hi % 2) * 20, top - 10 + 4, 9, 7);
      ctx.fillRect(h.x + h.w - 34, top - 6, 9, 7);
    }
  });
  // string lanterns between houses
  if (lit > 0.02) {
    for (let i = 0; i < RHY_HOUSES.length - 1; i++) {
      const a = RHY_HOUSES[i];
      const b = RHY_HOUSES[i + 1];
      const x0 = a.x + a.w;
      const x1 = b.x;
      if (x1 < camX - 40 || x0 > camX + viewW + 40) continue;
      const y0 = RHY_FLOOR_Y - 130;
      for (let k = 0; k <= 6; k++) {
        const u = k / 6;
        const lx = x0 + (x1 - x0) * u;
        const ly = y0 + 30 * Math.sin(u * Math.PI) + (k === 0 || k === 6 ? 0 : 0);
        ctx.fillStyle = '#FDBA4C';
        ctx.globalAlpha = lit;
        ctx.fillRect(lx - 4, ly, 8, 11);
        w14Glow(ctx, lx, ly + 5, 36, '253,186,76', 0.35 * lit);
        ctx.globalAlpha = 1;
      }
    }
  }
  // market stalls
  RHY_STALLS.forEach((s, si) => {
    if (s.x + s.w < camX - 40 || s.x > camX + viewW + 40) return;
    const m = rh.market;
    const base = RHY_FLOOR_Y;
    ctx.fillStyle = '#3A2A1A';
    ctx.fillRect(s.x, base - 52, s.w, 52);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(s.x, base - 52, s.w, 52);
    // shutter (closed) vs awning (open)
    const shut = 1 - m;
    ctx.fillStyle = '#4A4A55';
    ctx.fillRect(s.x + 3, base - 50, s.w - 6, 46 * shut);
    const awH = 10 + 24 * m;
    ctx.fillStyle = si % 2 === 0 ? '#EF4444' : '#38BDF8';
    ctx.fillRect(s.x - 6, base - 52 - awH * 0.2, s.w + 12, 12);
    ctx.fillStyle = '#F4F4F5';
    for (let k = 0; k < 6; k++) ctx.fillRect(s.x - 6 + k * ((s.w + 12) / 6) + 4, base - 52 - awH * 0.2, (s.w + 12) / 12, 12);
    // goods + banners when open
    if (m > 0.05) {
      ctx.globalAlpha = m;
      ctx.fillStyle = '#F59E0B';
      for (let k = 0; k < 4; k++) ctx.fillRect(s.x + 10 + k * 28, base - 28, 18, 14);
      for (let k = 0; k < 3; k++) {
        const bx = s.x + 8 + k * (s.w / 3);
        const fl = Math.sin(t * 4 + k + si) * 5;
        ctx.fillStyle = ['#F472B6', '#FBBF24', '#34D399'][k];
        ctx.beginPath();
        ctx.moveTo(bx, base - 98);
        ctx.lineTo(bx + 22 + fl, base - 92);
        ctx.lineTo(bx + 4, base - 80);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#E5E7EB';
        ctx.fillRect(bx - 1, base - 100, 2, 48);
      }
      ctx.globalAlpha = 1;
      w14Glow(ctx, s.x + s.w / 2, base - 40, 90, '253,230,138', 0.22 * m);
    }
  });
  // night tint over the whole backdrop layer
  if (rh.night > 0.02) {
    ctx.fillStyle = `rgba(4,8,30,${0.28 * rh.night})`;
    ctx.fillRect(camX - 20, -300, viewW + 40, 760);
  }
}

function drawRhythmPlatform(ctx: CanvasRenderingContext2D, plat: { x: number; y: number; w: number; h: number; kind: string; tag?: string }, rh: NonNullable<WorldSnapshot['rhythm']>) {
  if (plat.tag === 'rh-moon') {
    ctx.fillStyle = 'rgba(99,102,241,0.55)';
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
    ctx.fillStyle = '#C7D2FE';
    ctx.fillRect(plat.x, plat.y, plat.w, 4);
    ctx.strokeStyle = '#818CF8';
    ctx.lineWidth = 2;
    ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
    return;
  }
  const n = rh.night;
  ctx.fillStyle = w14Lerp('#4A4F5C', '#12152A', n);
  ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
  ctx.fillStyle = w14Lerp('#6FB36A', '#244A5A', n);
  ctx.fillRect(plat.x, plat.y, plat.w, 6);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
}

function drawRhythmBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const rh = world.rhythm;
  if (!rh) return;
  const t = world.time;
  const camX = world.camera.x;
  // dawn: birds foraging on the cobbles
  if (rh.birds > 0.05) {
    ctx.globalAlpha = Math.min(1, rh.birds * 1.3);
    RHY_BIRDS.forEach((bx, i) => {
      if (bx < camX - 30 || bx > camX + viewW + 30) return;
      const ph = t * 3 + i * 1.7;
      const peck = Math.max(0, Math.sin(ph)) * 6;
      const hop = Math.max(0, Math.sin(ph * 0.5)) > 0.96 ? 10 : 0;
      const x = bx + Math.sin(t * 0.6 + i) * 24;
      const y = RHY_FLOOR_Y - 9 - hop;
      ctx.fillStyle = i % 2 ? '#F59E0B' : '#E5E7EB';
      ctx.fillRect(x - 6, y - 4, 12, 9);
      ctx.fillRect(x + 4, y - 8 + peck * 0.4, 6, 6 + peck * 0.2);
      ctx.fillStyle = '#FB923C';
      ctx.fillRect(x + 10, y - 5 + peck * 0.5, 4, 2);
      ctx.fillStyle = '#050507';
      ctx.fillRect(x + 7, y - 6 + peck * 0.4, 2, 2);
      ctx.fillRect(x - 3, y + 5, 2, 4);
      ctx.fillRect(x + 2, y + 5, 2, 4);
    });
    ctx.globalAlpha = 1;
  }
  // night: moon-crystals + fireflies
  if (rh.night > 0.05) {
    RHY_LEDGES.forEach((_, i) => {
      if (rh.crystalGot[i]) {
        if (rh.crystalPop[i] > 0) {
          const c = rhyCrystalPos(i);
          ctx.strokeStyle = `rgba(165,180,252,${rh.crystalPop[i]})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(c.x, c.y, 10 + (1 - rh.crystalPop[i]) * 36, 0, Math.PI * 2);
          ctx.stroke();
        }
        return;
      }
      const c = rhyCrystalPos(i);
      ctx.globalAlpha = Math.min(1, rh.night * 1.4);
      const bob = Math.sin(t * 2 + i) * 4;
      w14Glow(ctx, c.x, c.y + bob, 46, '165,180,252', 0.4);
      w14Diamond(ctx, c.x, c.y + bob, 14, '#C7D2FE', '#4F46E5');
      ctx.globalAlpha = 1;
    });
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 20; i++) {
      const fx = camX + ((i * 197 + Math.sin(t * 0.5 + i) * 60 + t * 6) % (viewW + 40));
      const fy = 250 + ((i * 53) % 150) + Math.sin(t * 1.3 + i * 2) * 18;
      const a = rh.night * (0.4 + 0.6 * Math.max(0, Math.sin(t * 2.5 + i * 1.3)));
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 9);
      g.addColorStop(0, `rgba(190,242,100,${a})`);
      g.addColorStop(1, 'rgba(190,242,100,0)');
      ctx.fillStyle = g;
      ctx.fillRect(fx - 9, fy - 9, 18, 18);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}

function drawRhythmHud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const rh = world.rhythm;
  if (!rh) return;
  const col = RHY_WINDOWS.find((w) => w.phase === rh.phase)?.color ?? GOLD;
  w14Row(ctx, world, 0, 'TIME', rhyClock(rh.hour), 60, rh.on ? col : W14_DIM, rh.on ? col : W14_TXT, 210);
  w14Row(ctx, world, 1, 'PHASE', rh.on ? rh.phase : 'FROZEN', 66, rh.on ? col : W14_DIM, rh.on ? col : 'rgba(255,255,255,0.6)', 210);
  const short: Record<string, string> = { DAWN: 'BIRDS FORAGE', DAY: 'MARKET OPEN', DUSK: 'LANTERNS LIT', NIGHT: 'MOON-CRYSTALS' };
  w14Row(ctx, world, 2, 'ROUTINE', rh.on ? short[rh.phase] : 'NONE', 82, rh.on ? col : W14_DIM, rh.on ? W14_TXT : 'rgba(255,255,255,0.6)', 210);
  if (rh.on) w14Row(ctx, world, 3, 'CRYSTALS', String(rh.crystals), 82, rh.crystals > 0 ? '#818CF8' : W14_DIM, rh.crystals > 0 ? '#C7D2FE' : 'rgba(255,255,255,0.6)', 210);
}

function drawRhythmXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const rh = world.rhythm;
  if (!rh) return;
  const cx = world.camera.x + world.viewW - 120;
  const cy = world.camera.y + 212;
  const R = 62;
  const ang = (h: number) => Math.PI / 2 + (h / 24) * Math.PI * 2;
  ctx.fillStyle = 'rgba(5,5,8,0.82)';
  ctx.beginPath();
  ctx.arc(cx, cy, R + 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (const win of RHY_WINDOWS) {
    const active = rh.on && rh.phase === win.phase;
    ctx.strokeStyle = win.color;
    ctx.globalAlpha = active ? 1 : 0.5;
    ctx.lineWidth = active ? 11 : 8;
    ctx.beginPath();
    ctx.arc(cx, cy, R, ang(win.from), ang(win.to));
    ctx.stroke();
    ctx.globalAlpha = 1;
    const mid = ang((win.from + win.to) / 2);
    w11Text(ctx, win.phase, cx + Math.cos(mid) * (R + 22), cy + Math.sin(mid) * (R + 22) + 3, win.color, 8, 'center');
  }
  // 6-hour ticks
  for (let h = 0; h < 24; h += 6) {
    const a = ang(h);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8));
    ctx.lineTo(cx + Math.cos(a) * (R - 15), cy + Math.sin(a) * (R - 15));
    ctx.stroke();
    w11Text(ctx, String(h).padStart(2, '0'), cx + Math.cos(a) * (R - 25), cy + Math.sin(a) * (R - 25) + 3, 'rgba(255,255,255,0.45)', 8, 'center');
  }
  // sun + moon orbit markers, hour hand
  const sa = ang(rh.hour);
  const ma = ang(rh.hour + 12);
  ctx.strokeStyle = rh.on ? GOLD : W14_DIM;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(sa) * R, cy + Math.sin(sa) * R);
  ctx.stroke();
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(cx + Math.cos(sa) * R - 6, cy + Math.sin(sa) * R - 6, 12, 12);
  ctx.fillStyle = '#E5E7EB';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(ma) * R, cy + Math.sin(ma) * R, 5, 0, Math.PI * 2);
  ctx.fill();
  w11Text(ctx, rhyClock(rh.hour), cx, cy + 4, rh.on ? W14_TXT : 'rgba(255,255,255,0.5)', 11, 'center');
  w12Chip(ctx, rh.on ? `${rh.phase} · ${RHY_ROUTINES[rh.phase]}` : 'FROZEN AT 12:00 · NO ROUTINES', cx, cy + R + 40, rh.on ? (RHY_WINDOWS.find((w) => w.phase === rh.phase)?.color ?? GOLD) : '#FF3366');
}

// ───────────────────────── Wave 15 · World 01 finale ─────────────────────────

function w15Sky(ctx: CanvasRenderingContext2D, camX: number, viewW: number, top: string, bot: string) {
  const g = ctx.createLinearGradient(0, -300, 0, 440);
  g.addColorStop(0, top);
  g.addColorStop(1, bot);
  ctx.fillStyle = g;
  ctx.fillRect(camX - 20, -300, viewW + 40, 760);
}

/** Square keycap prompt (diegetic UI). */
function w15Key(ctx: CanvasRenderingContext2D, label: string, cx: number, cy: number, alpha: number, color = '#FDE68A') {
  if (alpha <= 0.01) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.font = '700 12px "JetBrains Mono", monospace';
  const w = Math.max(26, ctx.measureText(label).width + 16);
  ctx.fillStyle = 'rgba(5,5,8,0.88)';
  ctx.fillRect(cx - w / 2, cy - 13, w, 26);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - w / 2, cy - 13, w, 26);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + 4);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

function w15Bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, v: number, color: string) {
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, v)), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function w15Spikes(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, color = '#FF3366') {
  ctx.fillStyle = color;
  for (let x = x0; x < x1 - 4; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 8, y - 20);
    ctx.lineTo(x + 16, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 1.5;
  for (let x = x0; x < x1 - 4; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 8, y - 20);
    ctx.lineTo(x + 16, y);
    ctx.stroke();
  }
}

// ── Intrinsic vs Extrinsic Motivation ──

function drawMotiveBackdrop(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const m = world.motive;
  if (!m) return;
  const camX = world.camera.x;
  const t = world.time;
  const k = m.on ? Math.max(0.15, m.richness) : 0;
  w15Sky(ctx, camX, viewW, w14Lerp('#101014', '#3A1F5C', k), w14Lerp('#18181D', '#F59E6B', k));
  if (k > 0.02) {
    w14Glow(ctx, camX + viewW * 0.74, 300, 170, '253,186,116', 0.4 * k);
    ctx.fillStyle = '#FDE68A';
    ctx.globalAlpha = k;
    ctx.fillRect(camX + viewW * 0.74 - 18, 282, 36, 36);
    const cols = ['#FDE68A', '#F472B6', '#38D9E8', '#34D399'];
    for (let i = 0; i < 26; i++) {
      const x = camX + ((i * 131 + t * 16 * (1 + (i % 3))) % (viewW + 40));
      const y = 50 + ((i * 47) % 280) + Math.sin(t * 1.4 + i) * 10;
      ctx.globalAlpha = 0.5 * k;
      ctx.fillStyle = cols[i % 4];
      ctx.fillRect(x, y, 4, 4);
    }
    ctx.globalAlpha = 1;
  } else {
    // monotone grind: a flat grey horizon line
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(camX - 20, 360, viewW + 40, 2);
  }
}

function drawMotiveBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot, scene: SceneDef) {
  const m = world.motive;
  if (!m) return;
  const t = world.time;
  for (const pl of scene.platforms) {
    if (pl.x < 0 || !pl.tag || !pl.tag.startsWith('im-pad-')) continue;
    w14Pad(ctx, pl, t);
  }
  if (!m.on) {
    // the checklist's floor markers: dull numbered flags
    IM_MARKERS.forEach((x, i) => {
      const got = m.markerGot[i];
      ctx.fillStyle = got ? '#34D399' : '#FF3366';
      ctx.fillRect(x - 1.5, IM_FLOOR_Y - 34, 3, 34);
      ctx.fillRect(x + 1.5, IM_FLOOR_Y - 34, 18, 12);
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1.5, IM_FLOOR_Y - 34, 18, 12);
      w11Text(ctx, got ? '✓' : String(i + 1), x + 10, IM_FLOOR_Y - 25, '#050507', 9, 'center');
    });
    return;
  }
  for (let i = 0; i < IM_RINGS.length; i++) {
    const rg = IM_RINGS[i];
    if (m.ringGot[i]) {
      if (m.ringPop[i] > 0) {
        ctx.strokeStyle = `rgba(253,230,138,${m.ringPop[i]})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, 14 + (1 - m.ringPop[i]) * 40, 0, Math.PI * 2);
        ctx.stroke();
      }
      continue;
    }
    if (!imRingAlive(m, i)) continue;
    const bob = Math.sin(t * 2.4 + i) * 4;
    w14Glow(ctx, rg.x, rg.y + bob, 40, '253,230,138', 0.35);
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(rg.x, rg.y + bob, 15, 21, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = i % 2 ? '#F472B6' : '#FDE68A';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(rg.x, rg.y + bob, 15, 21, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawMotiveHud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const m = world.motive;
  if (!m) return;
  if (m.on) {
    const driver = m.richness > 0.05 ? 'INTRINSIC' : 'EXTRINSIC GRIND';
    w14Row(ctx, world, 0, 'TRICKS', String(m.tricks), 80, GOLD, GOLD_HI, 210);
    w14Row(ctx, world, 1, 'CHAIN', m.chain > 1 ? `×${m.chain}` : '— —', 80, m.chain > 1 ? '#F472B6' : W14_DIM, m.chain > 1 ? '#F9A8D4' : W14_TXT, 210);
    w14Row(ctx, world, 2, 'DRIVER', driver, 80, m.richness > 0.05 ? '#34D399' : '#FF3366', m.richness > 0.05 ? '#34D399' : '#FF6B8A', 210);
    if (m.chain >= 2) {
      const p = world.player;
      ctx.globalAlpha = Math.min(1, m.chainT);
      w11Text(ctx, `×${m.chain} CHAIN`, p.x + p.w / 2, p.y - 18, '#F9A8D4', 13, 'center');
      ctx.globalAlpha = 1;
    }
    return;
  }
  w14Row(ctx, world, 0, 'JUMPS', `${m.jumps}/${IM_TASK_JUMPS}`, 80, '#FF3366', '#FF6B8A', 210);
  w14Row(ctx, world, 1, 'MARKERS', `${m.markers}/${IM_TASK_MARKERS}`, 80, '#FF3366', '#FF6B8A', 210);
  w14Row(ctx, world, 2, 'XP', `+${m.xp}`, 80, m.taskFlash > 0 ? '#34D399' : W14_DIM, m.taskFlash > 0 ? '#34D399' : W14_TXT, 210);
  const bw = Math.min(520, world.viewW - 40);
  const x = world.camera.x + world.viewW / 2 - bw / 2;
  const y = world.camera.y + 446;
  hudPanel(ctx, x, y, bw, 62, m.taskFlash > 0 ? '#34D399' : '#FF3366');
  w11Text(ctx, 'TASK: CLICK/JUMP 10× FOR +5 XP', x + 12, y + 19, '#FF6B8A', 11);
  w11Text(ctx, `+${m.xp} XP`, x + bw - 12, y + 19, m.taskFlash > 0 ? '#34D399' : 'rgba(255,255,255,0.6)', 11, 'right');
  w11Text(ctx, 'JUMP 10×', x + 12, y + 37, 'rgba(255,255,255,0.55)', 9);
  w15Bar(ctx, x + 84, y + 30, bw - 100, 8, m.jumps / IM_TASK_JUMPS, '#FF3366');
  w11Text(ctx, 'TOUCH MARKER 5×', x + 12, y + 54, 'rgba(255,255,255,0.55)', 9);
  w15Bar(ctx, x + 124, y + 47, bw - 140, 8, m.markers / IM_TASK_MARKERS, '#FF3366');
}

function drawMotiveXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const m = world.motive;
  if (!m) return;
  const x = world.camera.x + world.viewW - 224;
  const y = world.camera.y + 128;
  hudPanel(ctx, x, y, 210, 112, GOLD);
  w11Text(ctx, 'INTRINSIC PLAYTIME', x + 10, y + 18, '#FDE68A', 9);
  w15Bar(ctx, x + 10, y + 24, 190, 9, m.intrinsic, '#34D399');
  w11Text(ctx, 'EXTRINSIC CHECKLIST', x + 10, y + 52, '#FF6B8A', 9);
  w15Bar(ctx, x + 10, y + 58, 190, 9, m.extrinsic, '#FF3366');
  const ec = m.engagement >= 60 ? '#34D399' : m.engagement >= 30 ? GOLD : '#FF3366';
  w11Text(ctx, 'ENGAGEMENT', x + 10, y + 92, 'rgba(255,255,255,0.6)', 9);
  w11Text(ctx, `${m.engagement}`, x + 200, y + 100, ec, 24, 'right');
  w11Text(ctx, `play ${m.playT.toFixed(0)}s · grind ${m.taskT.toFixed(0)}s`, x + 10, y + 105, 'rgba(255,255,255,0.45)', 8);
}

// ── Onboarding / FTUE ──

function drawFtueBackdrop(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const f = world.ftue;
  if (!f) return;
  const camX = world.camera.x;
  const k = f.on ? 0.35 + 0.65 * f.polish : 0;
  w15Sky(ctx, camX, viewW, w14Lerp('#101014', '#2B3A7A', k), w14Lerp('#18181D', '#FFB36B', k));
  if (k > 0.05) {
    w14Glow(ctx, camX + viewW * 0.78, 290, 180, '253,186,116', 0.5 * k);
    ctx.fillStyle = '#FFE9B0';
    ctx.globalAlpha = k;
    ctx.beginPath();
    ctx.arc(camX + viewW * 0.78, 300, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = w14Lerp(layer ? '#17171D' : '#13131A', layer ? '#B4573F' : '#7A4A6A', k);
    ctx.beginPath();
    ctx.moveTo(camX - 20, 460);
    for (let x = camX - 20; x <= camX + viewW + 20; x += 16) {
      const sx = x + camX * (0.25 + layer * 0.2);
      ctx.lineTo(x, 345 + layer * 26 + Math.sin(sx * 0.006 + layer * 2) * (26 - layer * 8));
    }
    ctx.lineTo(camX + viewW + 20, 460);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFtueBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const f = world.ftue;
  if (!f) return;
  const t = world.time;
  const p = world.player;
  // the strip right after spawn: spikes (OFF) vs a harmless flower bed (ON)
  if (!f.on) {
    w15Spikes(ctx, FT_PIT.x, FT_PIT.x + FT_PIT.w, FT_FLOOR_Y);
  } else {
    for (let x = FT_PIT.x; x < FT_PIT.x + FT_PIT.w; x += 14) {
      ctx.fillStyle = ['#F9A8D4', '#FDE68A', '#FFFFFF'][Math.floor(x / 14) % 3];
      ctx.fillRect(x + 3, FT_FLOOR_Y - 8 - ((x * 7) % 6), 5, 5);
      ctx.fillStyle = '#34D399';
      ctx.fillRect(x + 5, FT_FLOOR_Y - 4, 1.5, 4);
    }
  }
  FT_CRYSTALS.forEach((c, i) => {
    if (f.crystalGot[i]) {
      if (f.crystalPop[i] > 0) {
        ctx.strokeStyle = `rgba(165,243,252,${f.crystalPop[i]})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 10 + (1 - f.crystalPop[i]) * 42, 0, Math.PI * 2);
        ctx.stroke();
      }
      return;
    }
    const bob = Math.sin(t * 2 + i) * 3;
    w14Glow(ctx, c.x, c.y + bob, 44, '165,243,252', f.on ? 0.4 : 0.15);
    w14Diamond(ctx, c.x, c.y + bob, 17, '#A5F3FC', '#0891B2');
  });
  // goal flag
  const gx = FT_GOAL_X;
  ctx.fillStyle = '#E5E7EB';
  ctx.fillRect(gx - 2, FT_FLOOR_Y - 96, 4, 96);
  ctx.fillStyle = f.goal ? '#34D399' : GOLD;
  ctx.beginPath();
  ctx.moveTo(gx + 2, FT_FLOOR_Y - 94);
  ctx.lineTo(gx + 46 + Math.sin(t * 4) * 4, FT_FLOOR_Y - 80);
  ctx.lineTo(gx + 2, FT_FLOOR_Y - 64);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2;
  ctx.stroke();
  w11Text(ctx, 'GOAL', gx, FT_FLOOR_Y - 106, f.goal ? '#34D399' : GOLD_HI, 10, 'center');
  if (f.on) {
    // diegetic micro-prompts: each lives where its verb is needed and fades once learned
    const bob = Math.sin(t * 3) * 3;
    if (f.pMove > 0.02) {
      w15Key(ctx, 'A', p.x + p.w / 2 - 22, p.y - 34 + bob, f.pMove);
      w15Key(ctx, 'D', p.x + p.w / 2 + 22, p.y - 34 + bob, f.pMove);
    }
    if (f.pJump > 0.02) w15Key(ctx, 'SPACE', FT_LEDGE.x + FT_LEDGE.w / 2, FT_LEDGE.y - 54 + bob, f.pJump);
    if (f.pStrike > 0.02) {
      const ci = f.crystalGot.findIndex((g) => !g);
      if (ci >= 0) w15Key(ctx, 'J', FT_CRYSTALS[ci].x, FT_CRYSTALS[ci].y - 56 + bob, f.pStrike);
    }
  }
  if (f.flash > 0) {
    ctx.fillStyle = `rgba(253,230,138,${0.25 * f.flash})`;
    ctx.fillRect(world.camera.x, world.camera.y, world.viewW, 540);
  }
}

function drawFtueHud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const f = world.ftue;
  if (!f) return;
  const step = ftStep(f);
  const pending = f.funAt < 0;
  w14Row(ctx, world, 0, 'FTUE STEP', `${step}/4${f.goal ? ' ✓' : ''}`, 100, f.goal ? '#34D399' : GOLD, f.goal ? '#34D399' : GOLD_HI, 210);
  w14Row(ctx, world, 1, 'FRICTION', String(f.friction), 100, f.friction > 0 ? '#FF3366' : '#34D399', f.friction > 0 ? '#FF6B8A' : '#34D399', 210);
  w14Row(ctx, world, 2, 'TIME-TO-FUN', `${ftFunSeconds(f, world.time).toFixed(1)}s${pending ? '…' : ''}`, 110, pending ? W14_DIM : '#34D399', pending ? W14_TXT : '#34D399', 210);
  const cx = world.camera.x + world.viewW / 2;
  const cy = world.camera.y + 270;
  if (f.on && f.introLeft > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.92)';
    ctx.fillRect(world.camera.x, world.camera.y, world.viewW, 540);
    w11Text(ctx, 'STUDIO LOGO', cx, cy, 'rgba(255,255,255,0.7)', 22, 'center');
    w11Text(ctx, 'LOW POLISH · UNSKIPPABLE SPLASH', cx, cy + 24, '#FF6B8A', 10, 'center');
    w15Bar(ctx, cx - 100, cy + 40, 200, 6, 1 - f.introLeft / Math.max(0.01, (1 - f.polish) * 3.5), '#FF3366');
    return;
  }
  if (!f.on && f.popup < 3) {
    const x0 = world.camera.x;
    const y0 = world.camera.y;
    ctx.fillStyle = 'rgba(5,5,8,0.82)';
    ctx.fillRect(x0, y0, world.viewW, 540);
    const pw = Math.min(520, world.viewW - 60);
    const ph = 250;
    for (let k = 2; k >= f.popup; k--) {
      const off = (k - f.popup) * 12;
      const px = cx - pw / 2 + off;
      const py = cy - ph / 2 + off;
      ctx.fillStyle = '#16161C';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = k === f.popup ? '#FF3366' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, pw, ph);
      if (k !== f.popup) continue;
      ctx.fillStyle = '#FF3366';
      ctx.fillRect(px, py, pw, 30);
      w11Text(ctx, `${k + 1}/3 · ${FT_POPUPS[k]}`, px + 12, py + 20, '#050507', 12);
      for (let l = 0; l < 7; l++) {
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(px + 14, py + 46 + l * 18, pw - 28 - ((l * 53) % 120), 7);
      }
      if (k === 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.strokeRect(px + 14, py + 182, 12, 12);
        w11Text(ctx, 'I HAVE READ ALL 41 PAGES', px + 34, py + 192, 'rgba(255,255,255,0.7)', 9);
      } else if (k === 1) {
        w11Text(ctx, 'A/D · W/↑ · SPACE · J/Z · ENTER · X · TAB · R · 1 2 3 Q · MOUSE', px + 14, py + 192, '#FBBF24', 9);
      } else {
        w11Text(ctx, '① HEALTH   ② ENERGY   ③ MAP   ④ QUESTS   ⑤ SHOP   ⑥ MAIL', px + 14, py + 192, '#38D9E8', 9);
      }
      w11Text(ctx, 'PRESS SPACE / J TO CONTINUE', cx, py + ph - 18, 'rgba(255,255,255,0.85)', 11, 'center');
    }
  }
}

function drawFtueXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const f = world.ftue;
  if (!f) return;
  const x = world.camera.x + world.viewW - 224;
  const y = world.camera.y + 128;
  hudPanel(ctx, x, y, 210, 140, GOLD);
  w11Text(ctx, 'FTUE FUNNEL', x + 10, y + 17, GOLD_HI, 9);
  const steps: [string, boolean][] = [
    ['1 MOVE', f.moved],
    ['2 JUMP', f.jumped],
    ['3 STRIKE', f.struck],
    ['4 GOAL', f.goal],
  ];
  steps.forEach(([name, done], i) => {
    const yy = y + 26 + i * 16;
    w11Text(ctx, name, x + 10, yy + 8, done ? '#34D399' : 'rgba(255,255,255,0.6)', 9);
    w15Bar(ctx, x + 80, yy, 120, 8, done ? 1 : 0, '#34D399');
  });
  const pending = f.funAt < 0;
  w11Text(ctx, 'TIME-TO-FIRST-FUN', x + 10, y + 108, 'rgba(255,255,255,0.6)', 9);
  w11Text(ctx, `${ftFunSeconds(f, world.time).toFixed(1)}s`, x + 200, y + 112, pending ? GOLD : ftFunSeconds(f, world.time) < 10 ? '#34D399' : '#FF3366', 20, 'right');
  w11Text(ctx, `friction ${f.friction} · deaths ${f.deaths}`, x + 10, y + 130, 'rgba(255,255,255,0.45)', 8);
}

// ── Social Presence ──

const SP_COLORS = ['#A5F3FC', '#FBCFE8', '#FDE68A', '#C4B5FD', '#BBF7D0', '#FDBA74'];

function drawSocialBackdrop(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const s = world.social;
  if (!s) return;
  const camX = world.camera.x;
  const t = world.time;
  const k = s.on ? 0.4 + 0.6 * s.presence : 0;
  w15Sky(ctx, camX, viewW, w14Lerp('#06060A', '#1B1440', k), w14Lerp('#0A0A10', '#4A2A55', k));
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 40; i++) {
    ctx.globalAlpha = (0.3 + 0.4 * Math.sin(t * 1.5 + i)) * (0.5 + k * 0.5);
    ctx.fillRect(camX + ((i * 173 - camX * 0.1) % viewW + viewW) % viewW, 20 + ((i * 59) % 220), 2, 2);
  }
  ctx.globalAlpha = 1;
  // distant shrine gates
  for (let gx = -200; gx < SP_WORLD_W + 200; gx += 420) {
    const x = gx + 100;
    ctx.fillStyle = w14Lerp('#0E0E14', '#2A1B3F', k);
    ctx.fillRect(x, 190, 14, 240);
    ctx.fillRect(x + 110, 190, 14, 240);
    ctx.fillRect(x - 16, 178, 156, 14);
    ctx.fillRect(x - 6, 204, 136, 8);
    if (k > 0.05) w14Glow(ctx, x + 62, 200, 90, '251,146,60', 0.18 * k);
  }
  if (!s.on) {
    ctx.globalAlpha = 0.5;
    w11Text(ctx, '· · ·  S I L E N C E  · · ·', camX + viewW / 2, 130, 'rgba(255,255,255,0.35)', 13, 'center');
    ctx.globalAlpha = 1;
  }
}

function drawSocialBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const s = world.social;
  if (!s || !s.on) return;
  const t = world.time;
  for (let i = 0; i < s.cairnsOn; i++) {
    const c = SP_CAIRNS[i];
    const lit = s.cairnGot[i];
    w14Glow(ctx, c.x, c.y - 14, lit ? 56 : 34, '253,186,116', lit ? 0.5 + 0.1 * Math.sin(t * 3 + i) : 0.2);
    const stones: [number, number, number][] = [
      [26, 10, 0],
      [18, 9, -10],
      [10, 8, -19],
    ];
    for (const [w, h, dy] of stones) {
      ctx.fillStyle = lit ? '#FDBA74' : '#8B6A55';
      ctx.fillRect(c.x - w / 2, c.y + dy - h, w, h);
      ctx.strokeStyle = '#050507';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(c.x - w / 2, c.y + dy - h, w, h);
    }
    if (s.cairnPop[i] > 0) {
      ctx.strokeStyle = `rgba(253,186,116,${s.cairnPop[i]})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, c.y - 14, 12 + (1 - s.cairnPop[i]) * 50, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  s.ghosts.forEach((g, i) => {
    if (!g.vis) return;
    const col = SP_COLORS[i % SP_COLORS.length];
    w14Glow(ctx, g.x, g.y, 48 + g.ping * 24, '255,255,255', 0.12 + g.ping * 0.25);
    ctx.globalAlpha = 0.5 + g.ping * 0.35;
    ctx.fillStyle = col;
    ctx.fillRect(g.x - 11, g.y - 16, 22, 30);
    ctx.fillRect(g.x - 7, g.y - 27, 14, 12);
    ctx.fillStyle = '#050507';
    ctx.fillRect(g.x - 4, g.y - 23, 3, 3);
    ctx.fillRect(g.x + 2, g.y - 23, 3, 3);
    // trailing wisp
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const wx = g.x - 14 - k * 5;
      const wy = g.y - 2 + Math.sin(t * 5 + k + i) * 3;
      if (k === 0) ctx.moveTo(wx, wy);
      else ctx.lineTo(wx, wy);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  for (const rp of s.ripples) {
    ctx.strokeStyle = `rgba(253,230,138,${1 - rp.t})`;
    ctx.lineWidth = 3 - rp.t * 2;
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, 10 + rp.t * 110, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(165,243,252,${0.6 * (1 - rp.t)})`;
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, 6 + rp.t * 70, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawSocialHud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const s = world.social;
  if (!s) return;
  w14Row(ctx, world, 0, 'ACTIVE GHOSTS', String(s.ghostsOn), 128, s.on ? '#C4B5FD' : '#FF3366', s.on ? '#DDD6FE' : '#FF6B8A', 210);
  w14Row(ctx, world, 1, 'RESONANCES', String(s.resonances), 128, s.resonances > 0 ? GOLD : W14_DIM, s.resonances > 0 ? GOLD_HI : W14_TXT, 210);
  w14Row(ctx, world, 2, 'CAIRNS FOUND', `${s.found}/${s.cairnsOn}`, 128, s.found > 0 ? '#FDBA74' : W14_DIM, s.found > 0 ? '#FDBA74' : W14_TXT, 210);
  if (!s.on) w12Chip(ctx, 'ISOLATED · NO ONE ELSE HERE', world.camera.x + world.viewW / 2, world.camera.y + 150, '#FF3366');
}

function drawSocialXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const s = world.social;
  if (!s) return;
  const p = world.player;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  ctx.setLineDash([5, 6]);
  ctx.strokeStyle = 'rgba(253,230,138,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 300, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(165,243,252,0.6)';
  ctx.beginPath();
  ctx.arc(cx, cy, 90, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  w11Text(ctx, 'CHIME 300', cx + 212, cy - 212, 'rgba(253,230,138,0.7)', 8);
  w11Text(ctx, 'NEAR 90', cx + 64, cy - 64, 'rgba(165,243,252,0.8)', 8);
  s.ghosts.forEach((g, i) => {
    if (!g.vis) return;
    const d = Math.hypot(g.x - cx, g.y - cy);
    if (d > 300) return;
    const a = 1 - d / 300;
    ctx.strokeStyle = `rgba(253,230,138,${0.2 + 0.7 * a})`;
    ctx.lineWidth = 1 + 2 * a;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(g.x, g.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(g.x, g.y, 22 + 8 * Math.sin(world.time * 4 + i), 0, Math.PI * 2);
    ctx.stroke();
    w11Text(ctx, `${Math.round(d)} px`, (cx + g.x) / 2, (cy + g.y) / 2 - 6, GOLD_HI, 9, 'center');
  });
  w12Chip(ctx, `ACTIVE CAIRNS ${s.cairnsOn - s.found}/${s.cairnsOn} · GHOSTS ${s.ghostsOn}`, world.camera.x + world.viewW - 119, world.camera.y + 130, GOLD);
}

// ── Photo Mode ──

const PH_ARCHES = [
  { x: 560, w: 340 },
  { x: 1170, w: 380 },
];

function photoPivot(world: WorldSnapshot, viewW: number): { tx: number; ty: number; z: number; rot: number } | null {
  const ph = world.photo;
  if (!ph || !ph.frozen) return null;
  const p = world.player;
  const fx = p.x + p.w / 2 - world.camera.x;
  const fy = p.y + p.h / 2 - world.camera.y;
  const k = Math.min(1, (ph.zoom - 1) / 0.6);
  return { tx: fx + (viewW / 2 - fx) * k, ty: fy + (WORLD_HEIGHT / 2 - fy) * k, z: ph.zoom, rot: ((ph.frame - 0.5) * 10 * Math.PI) / 180 };
}

function drawPhotoBackdrop(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const camX = world.camera.x;
  const t = world.time;
  w15Sky(ctx, camX, viewW, '#0B1230', '#F08A5D');
  w14Glow(ctx, camX + viewW * 0.7 - camX * 0.04, 250, 230, '255,214,160', 0.5);
  ctx.fillStyle = '#FFE9C4';
  ctx.beginPath();
  ctx.arc(camX + viewW * 0.7 - camX * 0.04, 250, 44, 0, Math.PI * 2);
  ctx.fill();
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = ['#3A2A55', '#2A1F42', '#171229'][layer];
    ctx.beginPath();
    ctx.moveTo(camX - 20, 460);
    for (let x = camX - 20; x <= camX + viewW + 20; x += 14) {
      const sx = x + camX * (0.15 + layer * 0.15);
      ctx.lineTo(x, 330 + layer * 28 - Math.abs(Math.sin(sx * 0.005 + layer * 1.7)) * (90 - layer * 22));
    }
    ctx.lineTo(camX + viewW + 20, 460);
    ctx.closePath();
    ctx.fill();
  }
  // glowing ruin arches
  for (const a of PH_ARCHES) {
    const top = PH_FLOOR_Y - 190;
    ctx.fillStyle = '#1B1630';
    ctx.fillRect(a.x, top + 40, 36, 190);
    ctx.fillRect(a.x + a.w - 36, top + 40, 36, 190);
    ctx.beginPath();
    ctx.moveTo(a.x, top + 50);
    ctx.quadraticCurveTo(a.x + a.w / 2, top - 70, a.x + a.w, top + 50);
    ctx.lineTo(a.x + a.w - 36, top + 50);
    ctx.quadraticCurveTo(a.x + a.w / 2, top - 22, a.x + 36, top + 50);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#38D9E8';
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.6 + 0.25 * Math.sin(t * 1.6 + a.x);
    ctx.strokeRect(a.x + 8, top + 70, 4, 150);
    ctx.strokeRect(a.x + a.w - 12, top + 70, 4, 150);
    ctx.beginPath();
    ctx.moveTo(a.x + 36, top + 52);
    ctx.quadraticCurveTo(a.x + a.w / 2, top - 22, a.x + a.w - 36, top + 52);
    ctx.stroke();
    ctx.globalAlpha = 1;
    w14Glow(ctx, a.x + a.w / 2, top + 100, 150, '56,217,232', 0.16);
  }
  // god-rays + floating motes
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const rx = camX + ((i * 320 + 90) % viewW);
    ctx.fillStyle = 'rgba(255,214,160,0.05)';
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx + 60, 0);
    ctx.lineTo(rx - 90, 430);
    ctx.lineTo(rx - 170, 430);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < 42; i++) {
    const x = ((i * 97 + t * 10 * (1 + (i % 3))) % (PH_WORLD_W + 40)) - 20;
    const y = 80 + ((i * 53) % 320) + Math.sin(t * 0.9 + i) * 14;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(56,217,232,0.8)' : 'rgba(253,230,138,0.8)';
    ctx.globalAlpha = 0.25 + 0.4 * Math.max(0, Math.sin(t * 1.7 + i * 1.3));
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function drawPhotoPlatform(ctx: CanvasRenderingContext2D, plat: { x: number; y: number; w: number; h: number; tag?: string }) {
  if (plat.tag !== 'ph-ledge') return false;
  ctx.fillStyle = '#2A2347';
  ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
  ctx.fillStyle = '#38D9E8';
  ctx.fillRect(plat.x, plat.y, plat.w, 4);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
  return true;
}

function drawPhotoBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot, scene: SceneDef) {
  for (const pl of scene.platforms) {
    if (pl.tag === 'ph-pad' && pl.x >= 0) w14Pad(ctx, pl, world.time);
  }
}

function drawPhotoHud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const ph = world.photo;
  if (!ph || ph.frozen) return;
  w14Row(ctx, world, 0, 'MODE', 'LIVE', 78, ph.on ? GOLD : '#FF3366', ph.on ? GOLD_HI : '#FF6B8A', 190);
  w14Row(ctx, world, 1, 'ZOOM', `${ph.zoom.toFixed(1)}×`, 78, W14_DIM, W14_TXT, 190);
  w14Row(ctx, world, 2, 'SHOTS', String(ph.shots), 78, ph.shots > 0 ? '#34D399' : W14_DIM, ph.shots > 0 ? '#34D399' : W14_TXT, 190);
}

/** Screen-space Photo Mode chrome: letterbox, flash, composition grid, and the on-canvas buttons. */
function drawPhotoChrome(ctx: CanvasRenderingContext2D, world: WorldSnapshot, width: number, height: number, scaleY: number, xray: boolean) {
  const ph = world.photo;
  if (!ph) return;
  const btn = photoButtons(world.viewW);
  const R = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x * scaleY, y: r.y * scaleY, w: r.w * scaleY, h: r.h * scaleY });
  const ptr = world.pointer;
  const hover = (r: { x: number; y: number; w: number; h: number }) => {
    const rx = ptr.x - world.camera.x;
    const ry = ptr.y - world.camera.y;
    return ptr.active && rx >= r.x && rx <= r.x + r.w && ry >= r.y && ry <= r.y + r.h;
  };
  const button = (rect: { x: number; y: number; w: number; h: number }, label: string, color: string, hot: boolean) => {
    const b = R(rect);
    ctx.fillStyle = hot ? color : 'rgba(5,5,8,0.88)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.font = `700 ${Math.max(9, 11 * scaleY)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = hot ? '#050507' : color;
    ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 4 * scaleY);
    ctx.textAlign = 'left';
  };
  ctx.save();
  if (!ph.frozen) {
    button(btn.enter, ph.on ? 'PHOTO MODE [P]' : 'PHOTO MODE · LOCKED', ph.on ? GOLD : 'rgba(255,255,255,0.35)', ph.on && hover(btn.enter));
  } else {
    const bar = ph.frame * 0.12 * height;
    const inner0 = bar;
    const inner1 = height - bar;
    const vg = ctx.createRadialGradient(width / 2, height / 2, height * 0.35, width / 2, height / 2, height * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(0,0,0,${0.25 + 0.4 * ph.frame})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, bar);
    ctx.fillRect(0, height - bar, width, bar);
    if (xray) {
      const gw = width;
      const gh = inner1 - inner0;
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      for (let i = 1; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo((gw * i) / 3, inner0);
        ctx.lineTo((gw * i) / 3, inner1);
        ctx.moveTo(0, inner0 + (gh * i) / 3);
        ctx.lineTo(gw, inner0 + (gh * i) / 3);
        ctx.stroke();
      }
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(253,230,138,0.75)';
      for (const f of [0.382, 0.618]) {
        ctx.beginPath();
        ctx.moveTo(gw * f, inner0);
        ctx.lineTo(gw * f, inner1);
        ctx.moveTo(0, inner0 + gh * f);
        ctx.lineTo(gw, inner0 + gh * f);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      const piv = photoPivot(world, world.viewW);
      if (piv) {
        const hx = (piv.tx - ph.panX * piv.z) * scaleY;
        const hy = (piv.ty - ph.panY * piv.z) * scaleY;
        const bw = 52 * piv.z * scaleY;
        const bh = 74 * piv.z * scaleY;
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 2;
        ctx.strokeRect(hx - bw / 2, hy - bh / 2 + 6 * scaleY, bw, bh);
        ctx.font = `700 ${Math.max(8, 9 * scaleY)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = '#34D399';
        ctx.fillText('FOCAL SUBJECT', hx - bw / 2, hy - bh / 2);
        ctx.fillStyle = 'rgba(253,230,138,0.9)';
        ctx.fillText('RULE OF THIRDS · φ 0.382 / 0.618', 12 * scaleY, inner1 - 10 * scaleY);
      }
    }
    ctx.font = `700 ${Math.max(9, 10 * scaleY)}px "Silkscreen", monospace`;
    ctx.fillStyle = GOLD;
    ctx.fillText('PHOTO MODE · FROZEN', 14 * scaleY, inner0 + 22 * scaleY);
    ctx.font = `500 ${Math.max(9, 12 * scaleY)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(`${ph.zoom.toFixed(1)}× zoom · A/D/W/S pan · J / click capture · P resume · SHOTS ${ph.shots}`, 14 * scaleY, inner0 + 40 * scaleY);
    button(btn.capture, 'CAPTURE SNAPSHOT', '#34D399', ph.modeT < 0.4 ? false : ph.flash > 0.3);
    button(btn.exit, 'EXIT [P]', '#FF3366', hover(btn.exit));
  }
  if (ph.flash > 0.01) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.9, ph.flash * 0.9)})`;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

// ── Replayability ──

function drawReplayBackdrop(ctx: CanvasRenderingContext2D, world: WorldSnapshot, viewW: number) {
  const r = world.replay;
  if (!r) return;
  const camX = world.camera.x;
  const hue = r.on ? r.seed % 360 : 215;
  w15Sky(ctx, camX, viewW, `hsl(${hue},40%,9%)`, `hsl(${(hue + 40) % 360},48%,${r.on ? 22 : 15}%)`);
  ctx.strokeStyle = `hsla(${hue},70%,60%,0.1)`;
  ctx.lineWidth = 1;
  for (let x = Math.floor(camX / 60) * 60; x < camX + viewW + 60; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 430);
    ctx.stroke();
  }
  if (r.on && r.mutator === 'LOW GRAVITY') {
    ctx.fillStyle = 'rgba(56,217,232,0.4)';
    for (let i = 0; i < 24; i++) {
      const y = 430 - ((i * 61 + world.time * 28) % 400);
      ctx.fillRect(camX + ((i * 137) % viewW), y, 4, 4);
    }
  }
  if (r.on && r.mutator === 'TURBO SPEED') {
    ctx.strokeStyle = 'rgba(255,51,102,0.3)';
    for (let i = 0; i < 12; i++) {
      const y = 80 + i * 28;
      const x = camX + ((i * 211 - world.time * 600) % viewW + viewW) % viewW;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 60, y);
      ctx.stroke();
    }
  }
}

function drawReplayBase(ctx: CanvasRenderingContext2D, world: WorldSnapshot, scene: SceneDef) {
  const r = world.replay;
  if (!r) return;
  const t = world.time;
  for (const pl of scene.platforms) {
    if (pl.tag === 'rp-pad' && pl.x >= 0) w14Pad(ctx, pl, t);
  }
  for (const sx of r.layout.spikes) w15Spikes(ctx, sx - 24, sx + 24, RP_FLOOR_Y);
  rpShardPos(r.layout).forEach((s, i) => {
    if (r.shardGot[i]) {
      if (r.shardPop[i] > 0) {
        ctx.strokeStyle = `rgba(253,230,138,${r.shardPop[i]})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 10 + (1 - r.shardPop[i]) * 36, 0, Math.PI * 2);
        ctx.stroke();
      }
      return;
    }
    const bob = Math.sin(t * 2.6 + i) * 4;
    w14Glow(ctx, s.x, s.y + bob, 34, r.mutator === 'DOUBLE SHARDS' ? '253,186,116' : '253,230,138', 0.4);
    w14Diamond(ctx, s.x, s.y + bob, 12, r.mutator === 'DOUBLE SHARDS' ? '#FB923C' : '#FDE68A', '#B45309');
  });
  // portal
  const px = RP_PORTAL_X;
  w14Glow(ctx, px, RP_FLOOR_Y - 60, 110, '56,217,232', 0.35);
  ctx.strokeStyle = '#050507';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(px, RP_FLOOR_Y - 60, 26, 58, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#38D9E8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(px, RP_FLOOR_Y - 60, 26, 58, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(165,243,252,${0.5 + 0.3 * Math.sin(t * 4)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(px, RP_FLOOR_Y - 60, 14 + Math.sin(t * 3) * 3, 40, 0, 0, Math.PI * 2);
  ctx.stroke();
  w11Text(ctx, 'NEXT RUN', px, RP_FLOOR_Y - 128, '#A5F3FC', 10, 'center');
  if (r.flash > 0) {
    ctx.fillStyle = `rgba(165,243,252,${0.35 * r.flash})`;
    ctx.fillRect(world.camera.x, world.camera.y, world.viewW, 540);
  }
}

function drawReplayHud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const r = world.replay;
  if (!r) return;
  const mc = RP_MUT_COLOR[r.mutator];
  w14Row(ctx, world, 0, 'RUN #', String(r.run), 84, GOLD, GOLD_HI, 210);
  w14Row(ctx, world, 1, 'MUTATOR', r.mutator === 'NONE' ? '— —' : r.mutator, 84, r.mutator === 'NONE' ? W14_DIM : mc, r.mutator === 'NONE' ? W14_TXT : mc, 210);
  w14Row(ctx, world, 2, 'VARIETY', `${r.diff}%`, 84, r.diff > 0 ? '#34D399' : '#FF3366', r.diff > 0 ? '#34D399' : '#FF6B8A', 210);
  w14Row(ctx, world, 3, 'SHARDS', `${r.shards}/${RP_SHARD_N} · ${r.score}`, 84, W14_DIM, W14_TXT, 210);
  // NEW RUN button (pointer-aware)
  const ptr = world.pointer;
  const b = RP_BTN_NEW;
  const bx = world.camera.x + b.x;
  const by = world.camera.y + b.y;
  const hot = ptr.active && ptr.x >= bx && ptr.x <= bx + b.w && ptr.y >= by && ptr.y <= by + b.h;
  ctx.fillStyle = hot ? '#38D9E8' : 'rgba(5,5,8,0.88)';
  ctx.fillRect(bx, by, b.w, b.h);
  ctx.strokeStyle = '#38D9E8';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, b.w, b.h);
  w11Text(ctx, 'NEW RUN [R]', bx + b.w / 2, by + 19, hot ? '#050507' : '#38D9E8', 11, 'center');
  if (r.on && r.mutator !== 'NONE') w12Chip(ctx, `MUTATOR · ${r.mutator}`, world.camera.x + world.viewW / 2, world.camera.y + 150, mc);
}

function drawReplayXray(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const r = world.replay;
  if (!r) return;
  // Run 1 baseline outline vs the current layout
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.5;
  RP_BASE.ledges.forEach((l) => ctx.strokeRect(l.x, l.y, RP_LEDGE_W, 14));
  RP_BASE.spikes.forEach((x) => ctx.strokeRect(x - 24, RP_FLOOR_Y - 22, 48, 22));
  RP_BASE.pads.forEach((x) => ctx.strokeRect(x, RP_FLOOR_Y - 10, 64, 10));
  ctx.setLineDash([]);
  w11Text(ctx, 'RUN 1 BASELINE', RP_BASE.ledges[0].x, RP_BASE.ledges[0].y - 8, 'rgba(255,255,255,0.6)', 8);
  const x = world.camera.x + world.viewW - 224;
  const y = world.camera.y + 160;
  const mc = RP_MUT_COLOR[r.mutator];
  hudPanel(ctx, x, y, 210, 118, GOLD);
  w11Text(ctx, 'RUN SEED', x + 10, y + 18, 'rgba(255,255,255,0.6)', 9);
  w11Text(ctx, rpSeedLabel(r.seed), x + 200, y + 22, GOLD_HI, 20, 'right');
  ctx.fillStyle = 'rgba(5,5,8,0.9)';
  ctx.fillRect(x + 10, y + 32, 190, 30);
  ctx.strokeStyle = mc;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 10, y + 32, 190, 30);
  w11Text(ctx, 'MUTATOR CARD', x + 18, y + 44, 'rgba(255,255,255,0.5)', 8);
  w11Text(ctx, r.mutator, x + 18, y + 57, mc, 11);
  w11Text(ctx, 'LAYOUT DIFF vs RUN 1', x + 10, y + 82, 'rgba(255,255,255,0.6)', 9);
  w15Bar(ctx, x + 10, y + 88, 190, 9, r.diff / 100, r.diff > 0 ? '#34D399' : '#FF3366');
  w11Text(ctx, `${r.diff}% · deaths ${r.deaths} · ${r.runT.toFixed(0)}s`, x + 10, y + 112, 'rgba(255,255,255,0.5)', 8);
}

// ── Wave 15 HUD dispatch ──

function drawWave15Hud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  drawMotiveHud(ctx, world);
  drawSocialHud(ctx, world);
  drawPhotoHud(ctx, world);
  drawReplayHud(ctx, world);
  drawFtueHud(ctx, world);
}

// ── Wave 14 HUD dispatch ──

function drawWave14Hud(ctx: CanvasRenderingContext2D, world: WorldSnapshot) {
  const ag = world.agency;
  if (ag) {
    w14Row(ctx, world, 0, 'ACTIVE ROUTES', String(ag.routes), 128, ag.routes >= 3 ? '#34D399' : ag.routes === 1 ? '#FF3366' : GOLD, ag.routes >= 3 ? '#34D399' : ag.routes === 1 ? '#FF6B8A' : GOLD_HI);
    w14Row(ctx, world, 1, 'ROUTE CHOSEN', ag.chosen === 'NONE' ? '— —' : ag.chosen, 118, ag.chosen === 'NONE' ? W14_DIM : AG_COL[ag.chosen], ag.chosen === 'NONE' ? 'rgba(255,255,255,0.6)' : AG_COL[ag.chosen]);
    w14Row(ctx, world, 2, 'VAULT', ag.cleared ? 'CLEARED' : ag.clears > 0 ? `${ag.clears}× before` : 'LOCKED', 56, ag.cleared ? '#34D399' : W14_DIM, ag.cleared ? '#34D399' : W14_TXT);
  }
  drawExprHud(ctx, world);
  const po = world.poi;
  if (po) {
    w14Row(ctx, world, 0, 'DISCOVERED', String(po.discovered), 98, po.on ? GOLD : W14_DIM, po.on ? GOLD_HI : 'rgba(255,255,255,0.6)');
    w14Row(ctx, world, 1, 'NEXT POI', po.nextDx >= 0 ? `${Math.round(po.nextDx)} px` : '— —', 88, W14_DIM, W14_TXT);
    const pc = po.pacing === 'IDEAL' ? '#34D399' : po.pacing === 'CROWDED' ? '#FF3366' : GOLD;
    w14Row(ctx, world, 2, 'PACING', po.on ? po.pacing : 'EMPTY', 68, po.on ? pc : '#FF3366', po.on ? pc : '#FF6B8A');
  }
  drawCollectHud(ctx, world);
  drawRhythmHud(ctx, world);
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

  // Cursor → world space (Aim Assist reads it on the next sim tick)
  if ((scene.aim || scene.analogStick || scene.triggerRange || scene.turretGallery || scene.photoVista || scene.runChamber) && ctx.canvas) {
    const ptr = trackPointer(ctx.canvas);
    world.pointer.active = ptr.inside;
    world.pointer.down = ptr.down;
    world.pointer.x = camX + ptr.cx / scaleY;
    world.pointer.y = camY + ptr.cy / scaleY;
  }

  // Photo Mode (frozen): zoom about the hero, pan, and tilt the whole scene as an independent camera transform
  const photoCam = photoPivot(world, viewWorldW);
  if (photoCam && world.photo) {
    ctx.translate(photoCam.tx, photoCam.ty);
    ctx.rotate(photoCam.rot);
    ctx.scale(photoCam.z, photoCam.z);
    ctx.translate(-(world.player.x + world.player.w / 2 - camX) - world.photo.panX, -(world.player.y + world.player.h / 2 - camY) - world.photo.panY);
  }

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
  const noCity = !!(world.golden || world.landmark || world.rhythm || world.poi || world.motive || world.ftue || world.social || world.photo || world.replay);
  for (let i = startBldg; !noCity && i <= endBldg; i++) {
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
  if (world.story) drawStoryBackdrop(ctx, world, viewWorldW);
  if (world.golden) drawGoldenBackdrop(ctx, world, viewWorldW);
  if (world.landmark) drawLandmarkBackdrop(ctx, world, viewWorldW);
  if (world.rhythm) drawRhythmBackdrop(ctx, world, viewWorldW);
  if (world.poi) drawPoiBackdrop(ctx, world, viewWorldW);
  if (world.motive) drawMotiveBackdrop(ctx, world, viewWorldW);
  if (world.ftue) drawFtueBackdrop(ctx, world, viewWorldW);
  if (world.social) drawSocialBackdrop(ctx, world, viewWorldW);
  if (world.photo) drawPhotoBackdrop(ctx, world, viewWorldW);
  if (world.replay) drawReplayBackdrop(ctx, world, viewWorldW);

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
    if (world.story) {
      drawStoryPlatform(ctx, plat, world.story);
      continue;
    }
    if (world.golden) {
      drawGoldenPlatform(ctx, plat, world.golden);
      continue;
    }
    if (world.rhythm) {
      drawRhythmPlatform(ctx, plat, world.rhythm);
      continue;
    }
    if (world.agency && plat.tag && plat.tag.startsWith('ag-')) continue; // drawn by the Agency base pass
    if (plat.kind === 'bounce' && (world.agency || world.expression || world.poi || world.motive || world.photo || world.replay)) continue; // pads drawn by their scene
    if (world.photo && drawPhotoPlatform(ctx, plat)) continue;
    if (scene.secret) {
      const m = scene.secret.mass;
      if (plat.x >= m.x && plat.x + plat.w <= m.x + m.w && plat.y >= m.y) continue; // drawn as one stone mass
    }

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
  if (scene.id === PROC_ID) drawProcTrack(ctx, scene, world);
  if (scene.id === CORE_ID) drawCoreLoopArena(ctx, scene, world, !!sim.runtimes.get(CORE_ID)?.enabled);
  if (scene.id === SECRET_ID) {
    drawSecretRock(ctx, scene, world, xray && !!sim.runtimes.get(SECRET_ID)?.enabled);
  }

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

  if (world.ragdoll) drawRagdoll(ctx, world);
  if (world.sentinel) drawSentinelBase(ctx, world);
  if (world.heft) drawHeftBase(ctx, world);
  if (world.vault) drawVaultBase(ctx, scene, world);
  if (world.race) drawRaceTrack(ctx, world);
  if (world.momentum) drawMomentumBase(ctx, world, Math.max(1.4, Math.min(2.4, sim.runtimes.get('momentum-preservation')?.params.boost ?? 1.85)));
  if (world.dojo) drawDojoBase(ctx, world);
  if (world.emerge) drawEmergenceBase(ctx, scene, world);
  if (world.choice) drawChoiceBase(ctx, scene, world);
  if (world.rootMotion) drawRootMotionBase(ctx, world, viewWorldW);
  if (world.haptics) drawHapticsBase(ctx, world);
  if (world.mastery) drawMasteryBase(ctx, world);
  if (world.meta) drawMetaBase(ctx, world);
  if (world.motion) drawMotionBase(ctx, world, viewWorldW);
  if (world.trigger) drawTriggerBase(ctx, world);
  if (world.turn) drawTurnBase(ctx, world);
  if (world.pacing) drawPacingBase(ctx, world);
  if (world.systemic) drawSystemicBase(ctx, world);
  if (world.toybox) drawToyboxBase(ctx, world);
  if (world.story) drawStoryBase(ctx, world);
  if (world.ambient) drawAmbientBase(ctx, world, viewWorldW);
  if (world.golden) drawGoldenBase(ctx, world);
  if (world.crumbs) drawCrumbsBase(ctx, world);
  if (world.agency) drawAgencyBase(ctx, world, scene);
  if (world.expression) drawExpressionBase(ctx, world);
  if (world.poi) drawPoiBase(ctx, world, viewWorldW);
  if (world.collect) drawCollectBase(ctx, world);
  if (world.rhythm) drawRhythmBase(ctx, world, viewWorldW);
  if (world.motive) drawMotiveBase(ctx, world, scene);
  if (world.ftue) drawFtueBase(ctx, world);
  if (world.social) drawSocialBase(ctx, world);
  if (world.photo) drawPhotoBase(ctx, world, scene);
  if (world.replay) drawReplayBase(ctx, world, scene);
  if (world.teach) drawTeachBase(ctx, scene, world);
  if (world.coins.length > 0) drawCoins(ctx, world, sterile);
  if (world.flow) drawFlowBase(ctx, world);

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
  if (!heroDone && world.rootMotion) {
    ctx.save();
    drawRootMotionHero(ctx, world);
    ctx.restore();
    heroDone = true;
  }
  if (!heroDone && world.motion) {
    ctx.save();
    drawMotionHero(ctx, world);
    ctx.restore();
    heroDone = true;
  }
  if (!heroDone && world.turn) {
    ctx.save();
    drawTurret(ctx, world);
    ctx.restore();
    heroDone = true;
  }
  if (!heroDone && scene.id === PROC_ID) {
    // Procedural Animation OFF: a rigid, un-animated multi-part rig (zero tilt / stride / head-look / spring)
    ctx.save();
    drawProcRig(ctx, staticRigPose(p.x + p.w / 2, p.y + p.h + p.stepVisualY, p.facing));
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

  if (world.trigger) drawTriggerWeapon(ctx, world);
  if (world.diegetic) drawDiegeticHero(ctx, world);
  if (world.expression) drawExprHeroFx(ctx, world);
  if (scene.aim) drawAimRange(ctx, scene, world);
  if (world.choice) drawChoiceHeroTint(ctx, world);

  // Wave 7 base overlays (ON + OFF): analog stick, loot popups & shard HUD
  if (world.stick) drawStickBase(ctx, world, !!sim.runtimes.get(scene.id)?.enabled);
  if (world.loot) drawLootBase(ctx, world);
  drawWave8Hud(ctx, world);
  drawWave9Hud(ctx, world);
  drawWave10Hud(ctx, world);
  drawWave11Hud(ctx, world);
  drawWave12Hud(ctx, world);
  drawWave13Hud(ctx, world);
  drawWave14Hud(ctx, world);
  drawWave15Hud(ctx, world);
  drawDiegeticHud(ctx, world);
  if (world.trigger) drawTriggerGauge(ctx, world);
  if (world.turn) drawTurnStickGauge(ctx, world);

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
    // Wave 10 scenes draw their X-Ray from the shared world state so the OFF baseline is inspectable too
    if (world.rootMotion) drawRootMotionXray(ctx, world);
    if (world.haptics) drawHapticsXray(ctx, world);
    if (world.mastery) drawMasteryXray(ctx, world);
    if (world.meta) drawMetaXray(ctx, world);
    if (world.motion) drawMotionXray(ctx, world);
    if (world.trigger) drawTriggerXray(ctx, world);
    if (world.turn) drawTurnXray(ctx, world);
    if (world.pacing) drawPacingXray(ctx, world);
    if (world.systemic) drawSystemicXray(ctx, world);
    if (world.toybox) drawToyboxXray(ctx, world);
    if (world.story) drawStoryXray(ctx, world);
    if (world.ambient) drawAmbientXray(ctx, world);
    if (world.golden) drawGoldenXray(ctx, world);
    if (world.crumbs) drawCrumbsXray(ctx, world);
    if (world.landmark) drawLandmarkXray(ctx, world);
    if (world.teach) drawTeachXray(ctx, world);
    if (world.diegetic) drawDiegeticXray(ctx, world);
    if (world.agency) drawAgencyXray(ctx, world);
    if (world.expression) drawExprXray(ctx, world);
    if (world.poi) drawPoiXray(ctx, world);
    if (world.collect) drawCollectXray(ctx, world);
    if (world.rhythm) drawRhythmXray(ctx, world);
    if (world.motive) drawMotiveXray(ctx, world);
    if (world.ftue) drawFtueXray(ctx, world);
    if (world.social) drawSocialXray(ctx, world);
    if (world.replay) drawReplayXray(ctx, world);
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

  // Photo Mode chrome (screen space): letterbox, flash, composition grid and the on-canvas buttons
  if (world.photo) drawPhotoChrome(ctx, world, width, height, scaleY, xray);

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
  if (scene.id !== 'sandbox' && scene.labels.length > 0 && !world.photo?.frozen) {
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
