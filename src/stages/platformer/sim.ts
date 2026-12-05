import { soundEngine } from '../../engine/audio';
import type { PedalConfig, SimInput } from '../../engine/types';
import {
  AIM,
  AIM_DRONE_COUNT,
  ATTACK_IDLE_AGE,
  CORE_BOOST_PER_TIER,
  CORE_MAX_TIER,
  CORE_SHARDS_PER_TIER,
  FOOT_DX,
  LOOT_COLORS,
  LOOT_VALUE,
  PLATFORMER_PHYSICS,
  STICK,
  flowPace,
  flowStaticChallenge,
  flowZone,
  attackPhaseOf,
  droneAt,
  platformPhase,
  segmentHitsCircle,
  steerBolt,
  terrainSample,
  type CorePhase,
  type ConceptRuntimeContext,
  type HorizontalMove,
  type Platform,
  type PlatformerConceptModule,
  type PlatformerEventMap,
  type SfxMod,
  type SlopeSolver,
  type Vec2,
  type WorldSnapshot,
} from './api';
import {
  FLOW_ORB_HIGH_Y,
  FLOW_ORB_LOW_Y,
  FLOW_ORB_R,
  getScene,
  type SceneDef,
} from './level';
import {
  FLOW_PATTERN,
  RAG_STUN,
  createFlow,
  createLoot,
  createRagdoll,
  FLOW_ELO_K,
  createStick,
  filterStick,
  flowExpected,
  ragdollKick,
  ragdollTorsoUpright,
  rollLoot,
  standRagdoll,
  stepRagdoll,
  stickDrift,
} from './studies';

export const FIXED_DT = 1 / 60;
const GRAVITY = PLATFORMER_PHYSICS.gravity;
const MOVE_SPEED = PLATFORMER_PHYSICS.moveSpeed;
const GROUND_ACCEL = PLATFORMER_PHYSICS.groundAccel;
const AIR_ACCEL = PLATFORMER_PHYSICS.airAccel;
const JUMP_VELOCITY = PLATFORMER_PHYSICS.jumpVelocity;
const MAX_FALL_SPEED = PLATFORMER_PHYSICS.maxFallSpeed;

type NumberPipeline =
  | 'jumpCutMult'
  | 'gravityMult'
  | 'airSpeedMult'
  | 'cornerMargin'
  | 'ledgeMargin'
  | 'stepHeight'
  | 'platformRate'
  | 'attackRecovery';

/** Mantle only while rising slower than this (px/s) — i.e. falling or near the jump apex. */
const LEDGE_MAX_RISE_VY = 150;
/** Visual glide rate (1/s) for step-up / ledge-mantle offsets. */
const STEP_VISUAL_DECAY = 20;
/** Spring pad launch speed (px/s, upward) — ~3× the height of a normal jump. */
const SPRING_VELOCITY = 920;
/** Maximum ground-stick probe length (px) at 100% Slope Snap Strength. */
const SLOPE_SNAP_MAX = 24;
/** Naive (no-friction) slide speed cap on slopes (px/s). */
const SLOPE_SLIDE_MAX = 640;

/**
 * Scenes with scripted moving platforms mutate their platform rects every tick, so each sim
 * (main + A/B raw twin) needs its own copy. Static scenes keep sharing the module-level arrays.
 */
function instantiateScene(sceneId: string): SceneDef {
  const base = getScene(sceneId);
  if (!base.platforms.some((p) => p.motion || p.role)) return base;
  return { ...base, platforms: base.platforms.map((p) => ({ ...p })) };
}

// Deterministic Mulberry32 PRNG so A/B Twin simulations stay 100% in lockstep
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ActivePedalRuntime {
  module: PlatformerConceptModule<any>;
  enabled: boolean;
  params: Record<string, number>;
  state: Record<string, unknown>;
}

export class PlatformerSim {
  public scene: SceneDef;
  public world: WorldSnapshot;
  public runtimes: Map<string, ActivePedalRuntime> = new Map();
  public playAudio: boolean;
  private rng: () => number;
  private modules: PlatformerConceptModule<any>[];

  constructor(modules: PlatformerConceptModule<any>[], sceneId = 'sandbox', playAudio = true) {
    this.modules = modules;
    this.scene = instantiateScene(sceneId);
    this.playAudio = playAudio;
    this.rng = createRng(1337);
    this.world = this.createInitialWorld();
    this.updateMovingPlatforms(false);
    this.initRuntimes();
  }

  public setScene(sceneId: string) {
    this.scene = instantiateScene(sceneId);
    this.reset();
  }

  private createInitialWorld(): WorldSnapshot {
    return {
      tick: 0,
      time: 0,
      seed: 1337,
      frozen: false,
      jumpHeld: false,
      moveDir: 0,
      platforms: this.scene.platforms,
      platformClock: 0,
      player: {
        x: this.scene.spawnX,
        y: this.scene.spawnY,
        w: 28,
        h: 40,
        vx: 0,
        vy: 0,
        facing: 1,
        grounded: false,
        wasGrounded: false,
        attackTimer: 0,
        attackCooldown: 0,
        attackHitIds: new Set<number>(),
        lastLedgeX: this.scene.spawnX,
        lastLedgeY: this.scene.spawnY,
        jumpCutArmed: false,
        stepVisualY: 0,
        attackAge: ATTACK_IDLE_AGE,
        attackStartupF: 0,
        attackActiveF: 0,
        attackRecoveryF: 0,
        tanSpeed: 0,
        onTerrain: false,
        slopeTx: 1,
        slopeTy: 0,
        groundNx: 0,
        groundNy: -1,
        slopeAngle: 0,
        groundGap: 0,
      },
      terrain: this.scene.terrain ?? null,
      dangerZones: this.scene.dangerZones ?? [],
      pulse: null,
      interactions: { spring: 0, barrier: 0, spikes: 0 },
      coins: this.scene.createCoins?.() ?? [],
      coinsCollected: 0,
      footProbe: null,
      puzzle: this.scene.puzzle
        ? { plateDown: false, open: false, openTimer: 0, presses: 0, goals: 0, inGoal: false }
        : null,
      pointer: { x: 0, y: 0, active: false, down: false },
      aim: this.scene.aim
        ? {
            bolts: [],
            drones: Array.from({ length: AIM_DRONE_COUNT }, (_, i) => ({ ...droneAt(i, 0), hitFlash: 0 })),
            shots: 0,
            hits: 0,
            cooldown: 0,
            muzzleFlash: 0,
            aimAngle: 0,
            aimSource: 'keys' as const,
            mx: this.scene.spawnX,
            my: this.scene.spawnY,
          }
        : null,
      core: this.scene.coreLoop
        ? {
            shards: this.scene.coreLoop.shards.map((d, i) => ({
              ...d,
              collected: false,
              respawn: 0,
              age: i * 0.37,
            })),
            carried: 0,
            tier: 0,
            loops: 0,
            collectedTotal: 0,
            banked: 0,
            upgradeFlash: 0,
            deadEndFlash: 0,
            escalatePending: false,
            atAltar: false,
            phase: 'ACT' as CorePhase,
          }
        : null,
      secret: this.scene.secret
        ? { found: false, chestOpen: false, inside: false, reveal: 0, chestFlash: 0 }
        : null,
      ragdoll: this.scene.ragdoll ? createRagdoll(this.scene.ragdoll.home) : null,
      stick: this.scene.analogStick ? createStick() : null,
      loot: this.scene.lootCrates ? createLoot() : null,
      flow: this.scene.flowArena ? createFlow(100) : null,
      viewW: 960,
      camera: {
        x: 0,
        y: 0,
        baseX: 0,
        baseY: 0,
        shakeX: 0,
        shakeY: 0,
        shakeAngle: 0,
      },
      crates: this.scene.createCrates(),
      dummy: this.scene.createDummy(),
      particles: [],
    };
  }

  private initRuntimes() {
    this.runtimes.clear();
    for (const mod of this.modules) {
      const defaults: Record<string, number> = {};
      for (const p of mod.params) defaults[p.id] = p.defaultValue;
      this.runtimes.set(mod.id, {
        module: mod,
        enabled: false,
        params: defaults,
        state: mod.createState(),
      });
    }
  }

  public reset() {
    // Re-copy scenes with mutable props (moving platforms / breakable barriers) back to pristine state
    this.scene = instantiateScene(this.scene.id);
    this.rng = createRng(1337);
    this.world = this.createInitialWorld();
    this.updateMovingPlatforms(false);
    for (const rt of this.runtimes.values()) {
      rt.state = rt.module.createState();
    }
  }

  public syncPedals(
    pedals: Record<string, PedalConfig>,
    soloId: string | null,
    bypassAll: boolean
  ) {
    for (const [id, rt] of this.runtimes.entries()) {
      const cfg = pedals[id];
      const isEnabled =
        !bypassAll &&
        (soloId !== null ? id === soloId : Boolean(cfg?.enabled));
      rt.enabled = isEnabled;
      if (cfg) {
        rt.params = cfg.params;
      }
    }
  }

  private makeCtx(rt: ActivePedalRuntime): ConceptRuntimeContext<any> {
    return {
      enabled: rt.enabled,
      params: rt.params,
      state: rt.state,
      world: this.world,
      rng: this.rng,
    };
  }

  private emit<K extends keyof PlatformerEventMap>(
    event: K,
    payload: PlatformerEventMap[K]
  ) {
    for (const rt of this.runtimes.values()) {
      if (!rt.enabled || !rt.module.onEvent) continue;
      rt.module.onEvent(event, payload, this.makeCtx(rt));
    }
  }

  private runSfxMod(eventName: string): SfxMod {
    let mod: SfxMod = { pitch: 1, volume: 1 };
    for (const rt of this.runtimes.values()) {
      if (!rt.enabled || !rt.module.pipelines?.sfxMod) continue;
      mod = rt.module.pipelines.sfxMod(mod, eventName, this.makeCtx(rt));
    }
    return mod;
  }

  /** Folds a numeric pipeline (jumpCutMult / gravityMult / ...) across every enabled concept. */
  private runNumberPipeline(name: NumberPipeline, base: number): number {
    let value = base;
    for (const rt of this.runtimes.values()) {
      const fn = rt.enabled ? rt.module.pipelines?.[name] : undefined;
      if (!fn) continue;
      value = fn(value, this.makeCtx(rt));
    }
    return value;
  }

  private runWantAttack(base: boolean): boolean {
    let value = base;
    for (const rt of this.runtimes.values()) {
      const fn = rt.enabled ? rt.module.pipelines?.wantAttack : undefined;
      if (!fn) continue;
      value = fn(value, this.makeCtx(rt));
    }
    return value;
  }

  private runAttackCancel(): boolean {
    let value = false;
    for (const rt of this.runtimes.values()) {
      const fn = rt.enabled ? rt.module.pipelines?.attackCancel : undefined;
      if (!fn) continue;
      value = fn(value, this.makeCtx(rt));
    }
    return value;
  }

  /** Folds the slopeSolver pipeline (null = naive axis-aligned stepping with no friction on slopes). */
  private runSlopeSolver(): SlopeSolver | null {
    let value: SlopeSolver | null = null;
    for (const rt of this.runtimes.values()) {
      const fn = rt.enabled ? rt.module.pipelines?.slopeSolver : undefined;
      if (!fn) continue;
      value = fn(value, this.makeCtx(rt));
    }
    return value;
  }

  /** Lets enabled concepts re-integrate horizontal velocity (acceleration curves, friction, air control). */
  private runHorizontalVelocity(base: number, move: HorizontalMove): number {
    let value = base;
    for (const rt of this.runtimes.values()) {
      const fn = rt.enabled ? rt.module.pipelines?.horizontalVelocity : undefined;
      if (!fn) continue;
      value = fn(value, this.makeCtx(rt), move);
    }
    return value;
  }

  /** Folds the platformEase pipeline over a linear ping-pong phase (identity when no concept is enabled). */
  private runPlatformEase(t: number): number {
    let value = t;
    for (const rt of this.runtimes.values()) {
      const fn = rt.enabled ? rt.module.pipelines?.platformEase : undefined;
      if (!fn) continue;
      value = fn(value, this.makeCtx(rt));
    }
    return value;
  }

  /** Positions every scripted platform for the current clock and carries a rider standing on it. */
  private updateMovingPlatforms(carryRider: boolean) {
    const p = this.world.player;
    for (const plat of this.scene.platforms) {
      const m = plat.motion;
      if (!m) continue;
      const eased = this.runPlatformEase(platformPhase(m, this.world.platformClock));
      const pos = m.from + (m.to - m.from) * eased;
      const ox = plat.x;
      const oy = plat.y;
      const riding =
        carryRider &&
        p.grounded &&
        Math.abs(p.y + p.h - oy) <= 2 &&
        p.x + p.w > ox &&
        p.x < ox + plat.w;
      if (m.axis === 'x') plat.x = pos;
      else plat.y = pos;
      if (riding) {
        p.x += plat.x - ox;
        p.y += plat.y - oy;
      }
    }
  }

  /** True when a player-sized box at (x, y) touches no solid platform (other than `ignore`). */
  private isBoxFree(x: number, y: number, ignore?: Platform): boolean {
    const p = this.world.player;
    for (const o of this.scene.platforms) {
      if (o === ignore || o.kind === 'ledge' || o.kind === 'bounce') continue;
      if (this.overlaps(x, y, p.w, p.h, o.x, o.y, o.w, o.h)) return false;
    }
    return true;
  }

  private respawnPlayer(burst: boolean) {
    const p = this.world.player;
    if (burst) this.spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#FF3366', 12, 220);
    p.x = this.scene.spawnX;
    p.y = this.scene.spawnY;
    p.vx = 0;
    p.vy = 0;
    p.grounded = false;
    p.jumpCutArmed = false;
    p.stepVisualY = 0;
    p.attackAge = ATTACK_IDLE_AGE;
    p.tanSpeed = 0;
    p.onTerrain = false;
  }

  /** Params of this scene's own concept when it is switched ON, else null (scene-owned OFF baselines gate on this). */
  private sceneConceptParams(id: string): Record<string, number> | null {
    const rt = this.runtimes.get(id);
    return rt && rt.enabled ? rt.params : null;
  }

  /** Slider values of a concept even while it is OFF (some scene-owned baselines still read them). */
  private paramOf(id: string, key: string, fallback: number): number {
    return this.runtimes.get(id)?.params[key] ?? fallback;
  }

  /** Core Loop: +15% jump & run per upgrade tier (scaled by the Boost Scale slider) — 1 outside the scene / when OFF. */
  private coreBoost(): number {
    const c = this.world.core;
    const params = this.sceneConceptParams('core-loop');
    if (!c || !params) return 1;
    return 1 + CORE_BOOST_PER_TIER * c.tier * ((params.tempo ?? 100) / 100);
  }

  public getSpriteScale(): Vec2 {
    let scale: Vec2 = { x: 1, y: 1 };
    for (const rt of this.runtimes.values()) {
      if (!rt.enabled || !rt.module.pipelines?.spriteScale) continue;
      scale = rt.module.pipelines.spriteScale(scale, this.makeCtx(rt));
    }
    return scale;
  }

  public getReadout(conceptId: string): string | null {
    const rt = this.runtimes.get(conceptId);
    if (!rt || !rt.module.getReadout) return null;
    return rt.module.getReadout(this.makeCtx(rt));
  }

  /** Juice scene OFF baseline: no particles, no default SFX, no flash/wobble (the dry, sterile feel). */
  private sterile(): boolean {
    const gate = this.scene.sterileUnless;
    return !!gate && !this.runtimes.get(gate)?.enabled;
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed = 180) {
    if (this.sterile()) return;
    for (let i = 0; i < count; i++) {
      const angle = this.rng() * Math.PI * 2;
      const mag = (0.35 + this.rng() * 0.75) * speed;
      this.world.particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - 70,
        size: 3 + this.rng() * 4,
        life: 0.28 + this.rng() * 0.25,
        maxLife: 0.53,
        color,
      });
    }
  }

  public step(input: SimInput, viewportWidth: number) {
    if (input.resetJustPressed) {
      this.reset();
      return;
    }

    const dt = FIXED_DT;
    this.world.tick += 1;
    this.world.time += dt;
    this.world.jumpHeld = input.jumpHeld;
    this.world.viewW = viewportWidth;
    let dir = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) as -1 | 0 | 1;
    // Dead Zones: movement comes from the virtual analog stick (hardware drift → optional dead zone / curve)
    let analogOut: number | null = null;
    if (this.scene.analogStick && this.world.stick) {
      analogOut = this.updateStick(dt, input);
      dir = analogOut > 0.0005 ? 1 : analogOut < -0.0005 ? -1 : 0;
    }
    this.world.moveDir = dir;

    for (const rt of this.runtimes.values()) {
      if (!rt.enabled || !rt.module.onTick) continue;
      rt.module.onTick(dt, this.makeCtx(rt));
    }

    let frozen = false;
    for (const rt of this.runtimes.values()) {
      if (!rt.enabled || !rt.module.pipelines?.isFrozen) continue;
      frozen = rt.module.pipelines.isFrozen(frozen, this.makeCtx(rt));
    }
    this.world.frozen = frozen;

    if (frozen) {
      this.updateCamera(viewportWidth);
      return;
    }

    // Scripted platforms advance only while the sim is running (hitstop freezes them too)
    if (this.scene.platforms.some((pl) => pl.motion)) {
      const rate = Math.max(0, this.runNumberPipeline('platformRate', 1));
      this.world.platformClock += dt * rate;
      this.updateMovingPlatforms(true);
    }

    const p = this.world.player;
    p.wasGrounded = p.grounded;

    const anim = this.scene.attackAnim;
    if (anim) p.attackAge = Math.min(ATTACK_IDLE_AGE, p.attackAge + 1);

    if (input.jumpJustPressed) {
      this.emit('jumpPressed', { grounded: p.grounded });
    }
    if (input.attackJustPressed) {
      this.emit('attackPressed', {
        ready: anim
          ? p.attackAge >= p.attackStartupF + p.attackActiveF + p.attackRecoveryF
          : p.attackCooldown <= 0,
      });
    }

    // Attack commitment: scenes with an attackAnim can root the player until the swing ends,
    // unless an enabled concept (Animation Cancelling) breaks out of recovery.
    let locked = false;
    if (anim) {
      if (attackPhaseOf(p) === 'recovery' && this.runAttackCancel()) {
        const total = p.attackStartupF + p.attackActiveF + p.attackRecoveryF;
        const framesSaved = total - p.attackAge;
        p.attackAge = total;
        this.emit('attackCancelled', { framesSaved, x: p.x + p.w / 2, y: p.y + p.h / 2 });
      }
      locked = anim.lockMovement && attackPhaseOf(p) !== 'idle';
    }
    const moveDir = (locked ? 0 : dir) as -1 | 0 | 1;

    if (moveDir !== 0) {
      p.facing = moveDir;
    }
    const airSpeedMult = p.grounded ? 1 : this.runNumberPipeline('airSpeedMult', 1);
    const boost = this.coreBoost();
    let padMult = 1;
    if (this.scene.speedPads && p.grounded) {
      const cx = p.x + p.w / 2;
      for (const pad of this.scene.speedPads) {
        if (cx >= pad.x && cx <= pad.x + pad.w && Math.abs(p.y + p.h - (pad.y + pad.h)) < 4) padMult = 1.55;
      }
    }
    const drive = analogOut !== null && !locked ? analogOut : moveDir;
    const targetVx = drive * MOVE_SPEED * airSpeedMult * boost * padMult;

    // Baseline accel/decel (px/s²). Scenes may override these to define a sharper OFF state;
    // `Infinity` snaps straight to the target.
    const mb = this.scene.moveBaseline;
    const accelRate = p.grounded ? (mb?.groundAccel ?? GROUND_ACCEL) : (mb?.airAccel ?? AIR_ACCEL);
    const decelRate = p.grounded ? (mb?.groundDecel ?? accelRate) : (mb?.airDecel ?? accelRate);
    // Speeding up = moving toward a faster target in the same direction; anything else is braking / turning.
    const speedingUp = moveDir !== 0 && p.vx * moveDir >= 0 && Math.abs(targetVx) > Math.abs(p.vx);
    const rate = speedingUp ? accelRate : decelRate;
    const prevVx = p.vx;
    if (p.vx < targetVx) {
      p.vx = rate === Infinity ? targetVx : Math.min(targetVx, p.vx + rate * dt);
    } else if (p.vx > targetVx) {
      p.vx = rate === Infinity ? targetVx : Math.max(targetVx, p.vx - rate * dt);
    }
    p.vx = this.runHorizontalVelocity(p.vx, { dir: moveDir, prevVx, targetVx, grounded: p.grounded, dt });

    // Slope scenes: the solver (when a concept enables it) integrates speed along the surface tangent;
    // otherwise the naive path runs — plain axis-aligned stepping with no friction on slopes.
    const terrain = this.scene.terrain;
    const solver = terrain ? (this.runSlopeSolver() ?? this.scene.baseSlopeSolver ?? null) : null;
    let tangentLocked = false;
    if (terrain && p.grounded && p.onTerrain) {
      if (solver) {
        tangentLocked = true;
        const targetS = moveDir * MOVE_SPEED * solver.speedMult;
        const upS = moveDir !== 0 && p.tanSpeed * moveDir >= 0 && Math.abs(targetS) > Math.abs(p.tanSpeed);
        const r = upS ? accelRate : decelRate;
        if (p.tanSpeed < targetS) {
          p.tanSpeed = r === Infinity ? targetS : Math.min(targetS, p.tanSpeed + r * dt);
        } else if (p.tanSpeed > targetS) {
          p.tanSpeed = r === Infinity ? targetS : Math.max(targetS, p.tanSpeed - r * dt);
        }
        p.vx = p.tanSpeed * p.slopeTx;
        p.vy = p.tanSpeed * p.slopeTy;
      } else if (moveDir === 0 && Math.abs(p.slopeTy) > 0.02) {
        // Naive: no static friction on a slope, so gravity's tangential pull wins and you slide
        const slid = prevVx + GRAVITY * p.slopeTy * p.slopeTx * dt;
        p.vx = Math.max(-SLOPE_SLIDE_MAX, Math.min(SLOPE_SLIDE_MAX, slid));
      }
    }

    let canJump = p.grounded && !locked;
    for (const rt of this.runtimes.values()) {
      if (!rt.enabled || !rt.module.pipelines?.canJump) continue;
      canJump = rt.module.pipelines.canJump(canJump, this.makeCtx(rt));
    }

    let wantJump = input.jumpJustPressed && !locked;
    for (const rt of this.runtimes.values()) {
      if (!rt.enabled || !rt.module.pipelines?.wantJump) continue;
      wantJump = rt.module.pipelines.wantJump(wantJump, this.makeCtx(rt));
    }

    if (canJump && wantJump) {
      const fromCoyote = !p.grounded;
      const fromBuffer = !input.jumpJustPressed;
      p.vy = JUMP_VELOCITY * boost;
      p.grounded = false;
      p.jumpCutArmed = true;
      tangentLocked = false;
      this.emit('jumped', {
        fromCoyote,
        fromBuffer,
        x: p.x + p.w / 2,
        y: p.y + p.h,
      });
      this.spawnParticles(p.x + p.w / 2, p.y + p.h, '#D6C7B2', 5, 95);
      if (this.playAudio && !this.sterile()) {
        const sfx = this.runSfxMod('jump');
        soundEngine.playJump(sfx.pitch, sfx.volume);
      }
    }

    // Variable jump height: releasing Jump while rising scales upward velocity exactly once per jump.
    if (p.jumpCutArmed) {
      if (p.vy >= 0) {
        p.jumpCutArmed = false;
      } else if (!input.jumpHeld) {
        p.jumpCutArmed = false;
        const cut = Math.min(1, Math.max(0, this.runNumberPipeline('jumpCutMult', 1)));
        if (cut < 1) {
          const vyBefore = p.vy;
          p.vy *= cut;
          this.emit('jumpReleased', { vyBefore, vyAfter: p.vy, x: p.x + p.w / 2, y: p.y + p.h });
        }
      }
    }

    const gravityMult = Math.max(0, this.runNumberPipeline('gravityMult', 1));
    if (!tangentLocked) p.vy = Math.min(MAX_FALL_SPEED, p.vy + GRAVITY * gravityMult * dt);

    // Move & collide X
    const ledgeMargin = Math.max(0, this.runNumberPipeline('ledgeMargin', 0));
    const stepHeight = Math.max(this.scene.autoStep ?? 0, this.runNumberPipeline('stepHeight', 0));
    p.x += p.vx * dt;
    for (const plat of this.scene.platforms) {
      if (plat.kind === 'ledge' || plat.kind === 'bounce') continue;
      if (this.overlaps(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.w, plat.h)) {
        // How far the feet sit below this platform's top surface (px)
        const rise = p.y + p.h - plat.y;
        if (rise > 0 && p.vx !== 0 && this.isBoxFree(p.x, plat.y - p.h, plat)) {
          if (stepHeight > 0 && p.grounded && rise <= stepHeight) {
            // Step-up: lift over the low obstacle, keep full horizontal speed
            p.y = plat.y - p.h;
            p.stepVisualY += rise;
            this.emit('steppedUp', { rise, vx: p.vx, x: p.x + p.w / 2, y: p.y + p.h });
            continue;
          }
          if (
            ledgeMargin > 0 &&
            !p.grounded &&
            rise <= ledgeMargin &&
            p.vy > -LEDGE_MAX_RISE_VY
          ) {
            // Ledge forgiveness: feet grazed the top corner — mantle up, keep horizontal momentum
            p.y = plat.y - p.h;
            p.vy = 0;
            p.stepVisualY += rise;
            this.emit('ledgeSaved', { dy: rise, vx: p.vx, x: p.x + p.w / 2, y: p.y + p.h });
            continue;
          }
        }
        if (p.vx > 0) p.x = plat.x - p.w;
        else if (p.vx < 0) p.x = plat.x + plat.w;
        p.vx = 0;
      }
    }
    if (tangentLocked) p.tanSpeed = p.vx / (p.slopeTx || 1);

    // Move & collide Y
    const prevBottom = p.y + p.h;
    const prevTop = p.y;
    const preImpactVy = p.vy;
    const cornerMargin = Math.max(0, this.runNumberPipeline('cornerMargin', 0));
    p.y += p.vy * dt;
    p.grounded = false;

    for (const plat of this.scene.platforms) {
      if (plat.kind === 'bounce') {
        if (
          p.vy >= 0 &&
          prevBottom <= plat.y + plat.h + 2 &&
          p.y + p.h >= plat.y &&
          p.x + p.w > plat.x &&
          p.x < plat.x + plat.w
        ) {
          // Triggers on landing from above or on simply walking onto the pad (pad is only a few px tall)
          p.y = plat.y - p.h;
          p.vy = -SPRING_VELOCITY;
          p.grounded = false;
          p.jumpCutArmed = false;
          plat.squash = 1;
          this.world.interactions.spring += 1;
          this.spawnParticles(p.x + p.w / 2, plat.y, '#F59E0B', 9, 150);
          this.emit('springBounced', { x: p.x + p.w / 2, y: plat.y });
        }
      } else if (plat.kind === 'ledge') {
        if (
          p.vy >= 0 &&
          prevBottom <= plat.y + 4 &&
          p.y + p.h >= plat.y &&
          p.x + p.w > plat.x &&
          p.x < plat.x + plat.w
        ) {
          p.y = plat.y - p.h;
          p.vy = 0;
          p.grounded = true;
        }
      } else if (this.overlaps(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.w, plat.h)) {
        if (p.vy > 0) {
          p.y = plat.y - p.h;
          p.vy = 0;
          p.grounded = true;
        } else if (p.vy < 0) {
          const nudgeX =
            cornerMargin > 0 && prevTop >= plat.y + plat.h - 1
              ? this.findCornerNudge(plat, cornerMargin)
              : null;
          if (nudgeX !== null) {
            // Corner correction: slide around the edge and keep all upward momentum (no bonk).
            const dx = nudgeX - p.x;
            p.x = nudgeX;
            this.emit('cornerNudged', { dx, x: p.x + p.w / 2, y: p.y });
          } else {
            p.y = plat.y + plat.h;
            this.emit('bonked', { x: p.x + p.w / 2, y: p.y, vy: p.vy });
            p.vy = 0;
          }
        }
      }
    }

    if (terrain) this.collideTerrain(terrain, solver, tangentLocked);

    if (p.wasGrounded && !p.grounded && p.vy >= 0) {
      p.lastLedgeX = p.x;
      p.lastLedgeY = p.y;
      this.emit('leftGround', { x: p.x + p.w / 2, y: p.y + p.h, vx: p.vx });
    }

    if (!p.wasGrounded && p.grounded && preImpactVy > 120) {
      this.emit('landed', {
        impactVy: preImpactVy,
        x: p.x + p.w / 2,
        y: p.y + p.h,
      });
      this.spawnParticles(p.x + p.w / 2, p.y + p.h, '#B8AA96', 6, 110);
      if (this.playAudio && !this.sterile()) {
        const sfx = this.runSfxMod('land');
        soundEngine.playLand(sfx.pitch, sfx.volume);
      }
    }

    if (this.scene.lethalDanger && this.scene.dangerZones) {
      for (const dz of this.scene.dangerZones) {
        if (this.overlaps(p.x, p.y, p.w, p.h, dz.x, dz.y, dz.w, dz.h)) {
          if (dz.role === 'spikes') this.world.interactions.spikes += 1;
          this.respawnPlayer(true);
          break;
        }
      }
    }

    if (p.y > this.scene.worldHeight + 80) {
      this.respawnPlayer(false);
    }

    // Glide the visual step-up / mantle offset back to zero
    if (p.stepVisualY !== 0) {
      p.stepVisualY *= Math.exp(-STEP_VISUAL_DECAY * dt);
      if (Math.abs(p.stepVisualY) < 0.05) p.stepVisualY = 0;
    }

    // Attack / Strike (the Aim Assist range replaces the melee swing with a mouse-aimed energy bolt)
    if (this.scene.aim) {
      this.updateAim(dt, input);
    } else if (!anim) {
      if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);
      if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);

      // (Dead Zones: mouse clicks drag the stick, so there is no melee in that scene)
      if (input.attackJustPressed && p.attackCooldown <= 0 && !this.scene.analogStick) {
        p.attackTimer = 0.14;
        p.attackCooldown = 0.24;
        p.attackHitIds.clear();
        this.emit('swing', { x: p.x + p.w / 2, y: p.y + p.h / 2, facing: p.facing });
        if (this.playAudio && !this.sterile()) {
          const sfx = this.runSfxMod('swing');
          soundEngine.playSwing(sfx.pitch, sfx.volume);
        }
      }
    } else {
      // Frame-exact timeline: age 0 = press tick. A new swing may start on the first tick where age ≥ total.
      let wantAttack = input.attackJustPressed;
      wantAttack = this.runWantAttack(wantAttack);
      const prevTotal = p.attackStartupF + p.attackActiveF + p.attackRecoveryF;
      if (wantAttack && p.attackAge >= prevTotal) {
        p.attackStartupF = anim.startup;
        p.attackActiveF = anim.active;
        p.attackRecoveryF = Math.max(0, Math.round(this.runNumberPipeline('attackRecovery', anim.recovery)));
        p.attackAge = 0;
        p.attackHitIds.clear();
      }
      const total = p.attackStartupF + p.attackActiveF + p.attackRecoveryF;
      if (p.attackAge < total && p.attackAge === p.attackStartupF) {
        this.emit('swing', { x: p.x + p.w / 2, y: p.y + p.h / 2, facing: p.facing });
        if (this.playAudio && !this.sterile()) {
          const sfx = this.runSfxMod('swing');
          soundEngine.playSwing(sfx.pitch, sfx.volume);
        }
      }
      // Hitbox + slash visual are live only during the active phase (timer maps to the 0.14s slash arc)
      p.attackTimer =
        attackPhaseOf(p) === 'active'
          ? (0.14 * (p.attackStartupF + p.attackActiveF - p.attackAge)) / Math.max(1, p.attackActiveF)
          : 0;
    }

    if (p.attackTimer > 0) {
      const hitX = p.facing === 1 ? p.x + p.w - 2 : p.x - 44;
      const hitY = p.y - 2;
      const hitW = 46;
      const hitH = p.h + 4;

      for (const crate of this.world.crates) {
        if (crate.broken || p.attackHitIds.has(crate.id)) continue;
        if (this.overlaps(hitX, hitY, hitW, hitH, crate.x, crate.y, crate.w, crate.h)) {
          p.attackHitIds.add(crate.id);
          crate.hp -= 1;
          crate.hitFlash = 0.14;
          crate.wobble = p.facing * 6;
          const broke = crate.hp <= 0;
          if (broke) {
            crate.broken = true;
            crate.respawnTimer = this.scene.lootCrates?.respawn ?? 3.2;
            this.spawnParticles(crate.x + crate.w / 2, crate.y + crate.h / 2, '#D99B52', 14, 240);
            this.emit('crateBroken', { x: crate.x + crate.w / 2, y: crate.y + crate.h / 2 });
            if (this.world.loot) this.openLootCrate(crate.x + crate.w / 2, crate.y);
          } else {
            this.spawnParticles(crate.x + crate.w / 2, crate.y + crate.h / 2, '#E8C492', 7, 150);
          }
          this.emit('hit', {
            target: 'crate',
            heavy: broke,
            x: crate.x + crate.w / 2,
            y: crate.y + crate.h / 2,
          });
          if (this.playAudio && !this.sterile()) {
            const sfx = this.runSfxMod('hit');
            soundEngine.playHit(sfx.pitch, sfx.volume, broke);
          }
        }
      }

      const d = this.world.dummy;
      if (
        d &&
        !p.attackHitIds.has(999) &&
        this.overlaps(hitX, hitY, hitW, hitH, d.x, d.y, d.w, d.h)
      ) {
        p.attackHitIds.add(999);
        d.hitFlash = 0.16;
        d.tiltVel = p.facing * 12;
        d.hitCount += 1;
        if (this.scene.counterPulse) this.world.pulse = { age: 0, x: d.x + d.w / 2, hit: false };
        this.spawnParticles(d.x + d.w / 2, d.y + 22, '#F2EADB', 10, 210);
        this.emit('hit', {
          target: 'dummy',
          heavy: true,
          x: d.x + d.w / 2,
          y: d.y + 24,
        });
        if (this.playAudio && !this.sterile()) {
          const sfx = this.runSfxMod('hit');
          soundEngine.playHit(sfx.pitch, sfx.volume, true);
        }
      }
    }

    this.updateBarriersAndPulse(dt);
    this.updateCoins(dt);
    this.updatePuzzle(dt);
    this.updateCoreLoop(dt);
    this.updateSecret(dt);
    this.updateRagdoll(dt);
    this.updateLoot(dt);
    this.updateFlow(dt);

    for (const crate of this.world.crates) {
      if (crate.hitFlash > 0) crate.hitFlash = Math.max(0, crate.hitFlash - dt);
      crate.wobble *= Math.pow(0.001, dt);
      if (crate.broken) {
        crate.respawnTimer -= dt;
        if (crate.respawnTimer <= 0) {
          crate.broken = false;
          crate.hp = crate.maxHp;
          this.spawnParticles(crate.x + crate.w / 2, crate.y + crate.h / 2, '#84CC16', 6, 90);
        }
      }
    }

    const d = this.world.dummy;
    if (d) {
      if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt);
      const springForce = -140 * d.tilt - 10 * d.tiltVel;
      d.tiltVel += springForce * dt;
      d.tilt += d.tiltVel * dt;
    }

    for (let i = this.world.particles.length - 1; i >= 0; i--) {
      const pt = this.world.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.world.particles.splice(i, 1);
        continue;
      }
      pt.vy += 680 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }

    this.updateFootProbe();
    this.updateCamera(viewportWidth);
  }


  // ───────────────────────── Wave 7 study scenes ─────────────────────────

  /** Dead Zones: ramps A/D into a tilt, applies mouse-drag, adds ±12% hardware drift, then (ON) filters it. Returns horizontal output −1..1. */
  private updateStick(dt: number, input: SimInput): number {
    const st = this.world.stick;
    if (!st) return 0;
    const params = this.sceneConceptParams('input-dead-zones-response-curves');
    const ptr = this.world.pointer;
    const cx = this.world.camera.x + STICK.cx;
    const cy = this.world.camera.y + STICK.cy;
    if (ptr.down && !st.prevDown && ptr.active && Math.hypot(ptr.x - cx, ptr.y - cy) <= STICK.r * 1.7) st.dragging = true;
    if (!ptr.down) st.dragging = false;
    st.prevDown = ptr.down;

    if (st.dragging) {
      let tx = (ptr.x - cx) / STICK.r;
      let ty = (ptr.y - cy) / STICK.r;
      const m = Math.hypot(tx, ty);
      if (m > 1) {
        tx /= m;
        ty /= m;
      }
      st.tiltX = tx;
      st.tiltY = ty;
    } else {
      const k = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (k !== 0) {
        const rate = st.tiltX * k < 0 ? 7 : 2.4;
        st.tiltX = Math.max(-1, Math.min(1, st.tiltX + k * rate * dt));
      } else {
        st.tiltX *= Math.exp(-9 * dt);
        if (Math.abs(st.tiltX) < 0.002) st.tiltX = 0;
      }
      st.tiltY *= Math.exp(-9 * dt);
      if (Math.abs(st.tiltY) < 0.002) st.tiltY = 0;
    }

    const d = stickDrift(this.world.time);
    st.driftX = d.x;
    st.driftY = d.y;
    let rx = st.tiltX + d.x;
    let ry = st.tiltY + d.y;
    const rm = Math.hypot(rx, ry);
    if (rm > 1) {
      rx /= rm;
      ry /= rm;
    }
    st.rawX = rx;
    st.rawY = ry;
    if (params) {
      const o = filterStick(rx, ry, Math.max(0, params.deadzone ?? 16) / 100, Math.max(1, params.exponent ?? 2.2));
      st.outX = o.x;
      st.outY = o.y;
    } else {
      // OFF: raw, unfiltered, linear 1:1 — drift and all
      st.outX = rx;
      st.outY = ry;
    }
    if (this.world.tick % 2 === 0) {
      st.trail.push({ x: rx, y: ry });
      if (st.trail.length > 36) st.trail.shift();
    }
    return st.outX;
  }

  /** Ragdoll: strikes kick the Verlet dummy; ON = articulated skeleton + muscles, OFF = one rigid plank. */
  private updateRagdoll(dt: number) {
    const rd = this.world.ragdoll;
    if (!rd) return;
    const params = this.sceneConceptParams('ragdoll-active-ragdoll');
    const articulated = params !== null;
    const stiffness = Math.max(0, Math.min(1, (params?.stiffness ?? 0) / 100));
    const power = Math.max(0.5, Math.min(2, this.paramOf('ragdoll-active-ragdoll', 'impulse', 120) / 100));
    const p = this.world.player;

    // Switching skeleton model re-stands the dummy (rigid plank ↔ articulated limbs)
    if (rd.articulated !== articulated) standRagdoll(rd, rd.home.x, rd.home.y);

    if (p.attackTimer > 0 && !p.attackHitIds.has(3000)) {
      const hx0 = p.facing === 1 ? p.x + p.w - 2 : p.x - 44;
      const hx1 = hx0 + 46;
      const hy0 = p.y - 40;
      const hy1 = p.y + p.h + 4;
      let hit = false;
      let footY = -Infinity;
      for (const pt of rd.pts) {
        footY = Math.max(footY, pt.y);
        if (pt.x + pt.r > hx0 && pt.x - pt.r < hx1 && pt.y + pt.r > hy0 && pt.y - pt.r < hy1) hit = true;
      }
      if (hit) {
        p.attackHitIds.add(3000);
        for (let i = 0; i < rd.pts.length; i++) {
          const height = Math.max(0, Math.min(1, (footY - rd.pts[i].y) / 70));
          const f = 0.55 + 0.45 * height;
          ragdollKick(rd, i, p.facing * 560 * power * f, -300 * power * (0.5 + 0.5 * height), dt);
        }
        rd.stun = RAG_STUN;
        rd.hitFlash = 0.16;
        rd.hits += 1;
        rd.restTimer = 0;
        rd.disturbed = true;
        const c = rd.pts[1];
        this.spawnParticles(c.x, c.y, '#F2EADB', 10, 210);
        this.emit('hit', { target: 'dummy', heavy: true, x: c.x, y: c.y });
        if (this.playAudio) soundEngine.playHit(0.85 + 0.2 * power, 0.85, true);
      }
    }

    stepRagdoll(rd, this.scene.platforms, articulated, stiffness, dt);

    // Reset the dummy once it has come to rest away from its post (or fallen out of the world)
    const pel = rd.pts[2];
    const lost = pel.y > this.scene.worldHeight + 120 || pel.x < -40 || pel.x > this.scene.worldWidth + 40;
    if (lost || (rd.disturbed && rd.restTimer > 3.5 && (Math.abs(pel.x - rd.home.x) > 40 || !ragdollTorsoUpright(rd)))) {
      this.spawnParticles(pel.x, pel.y, '#84CC16', 8, 110);
      standRagdoll(rd, rd.home.x, rd.home.y);
    }
  }

  /** Fountain burst: particles arc upward then fall (used by loot reveals). */
  private fountain(x: number, y: number, color: string, count: number, power: number) {
    for (let i = 0; i < count; i++) {
      this.world.particles.push({
        x,
        y,
        vx: (this.rng() - 0.5) * 150 * power,
        vy: -(240 + this.rng() * 230) * power,
        size: 3 + this.rng() * 3.5,
        life: 0.7 + this.rng() * 0.5,
        maxLife: 1.2,
        color,
      });
    }
  }

  /** Variable Reward: roll the crate's loot (flat +10 when OFF, weighted variable-ratio table when ON). */
  private openLootCrate(x: number, y: number) {
    const L = this.world.loot;
    if (!L) return;
    const lp = this.sceneConceptParams('variable-reward');
    const fancy = lp !== null;
    const tier = fancy ? rollLoot(this.rng(), lp.variance ?? 85) : 0;
    const delay = fancy ? (tier === 3 ? 0.8 : tier === 2 ? 0.5 : 0) : 0;
    const reveal = { x, y, tier, value: fancy ? LOOT_VALUE[tier] : 10, age: 0, delay, revealed: false, shown: 0, fancy };
    L.reveals.push(reveal);
    if (delay > 0 && this.playAudio) soundEngine.playLand(0.55, 0.7);
    if (delay === 0) this.revealLoot(reveal);
  }

  private revealLoot(r: NonNullable<WorldSnapshot['loot']>['reveals'][number]) {
    const L = this.world.loot;
    if (!L) return;
    r.revealed = true;
    r.shown = 0;
    L.counts[r.tier] += 1;
    L.opened += 1;
    L.shards += r.value;
    L.last = r.tier;
    L.lastValue = r.value;
    if (r.tier === 3) L.jackpots += 1;
    if (!r.fancy) {
      this.fountain(r.x, r.y, '#6B7280', 3, 0.4);
      return;
    }
    L.flash = r.tier >= 2 ? 1 : 0;
    const counts = [7, 16, 30, 56];
    this.fountain(r.x, r.y, LOOT_COLORS[r.tier], counts[r.tier], 0.8 + r.tier * 0.28);
    if (r.tier >= 1) this.fountain(r.x, r.y, '#FFFFFF', 3 + r.tier * 3, 0.7 + r.tier * 0.25);
    if (!this.playAudio) return;
    const notes = [[1.25], [1.6, 2.0], [2.0, 2.5, 3.0], [2.2, 2.8, 3.5, 4.4]][r.tier];
    notes.forEach((pitch, i) => {
      const fire = () => soundEngine.playJump(pitch, 0.34 + r.tier * 0.1);
      if (i === 0) fire();
      else setTimeout(fire, i * 85);
    });
    if (r.tier === 3) soundEngine.playHit(2.4, 0.6, true);
  }

  private updateLoot(dt: number) {
    const L = this.world.loot;
    if (!L) return;
    L.flash = Math.max(0, L.flash - dt * 1.6);
    for (let i = L.reveals.length - 1; i >= 0; i--) {
      const r = L.reveals[i];
      r.age += dt;
      if (!r.revealed) {
        r.delay -= dt;
        if (r.delay <= 0) this.revealLoot(r);
      } else {
        r.shown += dt;
        if (r.shown > 2.4) L.reveals.splice(i, 1);
      }
    }
  }

  /** Flow: rhythmic orbs, coin pickups, the skill estimate, and (ON) the Dynamic Flow Director. */
  private updateFlow(dt: number) {
    const f = this.world.flow;
    if (!f) return;
    const params = this.sceneConceptParams('flow');
    const on = params !== null;
    const adapt = Math.max(0.1, (params?.adapt ?? 100) / 100);
    const tempo = this.paramOf('flow', 'tempo', 100);
    const p = this.world.player;
    const clamp01 = (v: number) => Math.max(0.02, Math.min(0.98, v));
    /** Elo update: outcome 1 = cleared, 0 = hit. */
    const learn = (outcome: number) => {
      f.skill = clamp01(f.skill + FLOW_ELO_K * (outcome - flowExpected(f.skill, f.challenge)));
    };

    const dc = this.world.coinsCollected - f.lastCoins;
    f.lastCoins = this.world.coinsCollected;
    if (dc > 0) {
      f.pickups += dc;
      f.streak += dc;
      for (let k = 0; k < dc; k++) learn(1);
    }

    if (on) {
      // Director: pull the challenge toward the measured skill (+ a small stretch so it stays engaging)
      const target = Math.max(0.05, Math.min(0.98, f.skill + 0.05));
      f.challenge += (target - f.challenge) * (1 - Math.exp(-0.55 * adapt * dt));
    } else {
      f.challenge = flowStaticChallenge(tempo);
    }
    const pace = flowPace(f.challenge);

    f.spawnTimer -= dt;
    if (f.spawnTimer <= 0) {
      f.spawnTimer += pace.interval;
      let kind: string = FLOW_PATTERN[f.spawnIndex % FLOW_PATTERN.length];
      f.spawnIndex += 1;
      if (kind === 'D' && f.challenge < 0.4) kind = 'L';
      const sx = this.scene.worldWidth + 24;
      const mk = (x: number, high: boolean) => ({
        x,
        y: high ? FLOW_ORB_HIGH_Y : FLOW_ORB_LOW_Y,
        vx: -pace.speed,
        r: FLOW_ORB_R,
        high,
        hit: false,
        done: false,
      });
      if (kind === 'H') f.orbs.push(mk(sx, true));
      else f.orbs.push(mk(sx, false));
      if (kind === 'D') f.orbs.push(mk(sx + pace.speed * 0.42, true));
    }

    f.invuln = Math.max(0, f.invuln - dt);
    f.hitFlash = Math.max(0, f.hitFlash - dt);
    for (let i = f.orbs.length - 1; i >= 0; i--) {
      const o = f.orbs[i];
      o.x += o.vx * dt;
      if (!o.done) {
        if (f.invuln <= 0) {
          const bx = Math.max(p.x + 3, Math.min(o.x, p.x + p.w - 3));
          const by = Math.max(p.y + 3, Math.min(o.y, p.y + p.h));
          if (Math.hypot(o.x - bx, o.y - by) <= o.r * 0.9) {
            o.hit = true;
            o.done = true;
            f.hits += 1;
            f.streak = 0;
            learn(0);
            f.invuln = 0.7;
            f.hitFlash = 0.4;
            p.vx = -280;
            p.vy = -300;
            p.grounded = false;
            this.spawnParticles(o.x, o.y, '#FF3366', 12, 230);
            if (this.playAudio) soundEngine.playHit(0.8, 0.7, true);
            f.orbs.splice(i, 1);
            continue;
          }
        }
        if (o.x + o.r < p.x) {
          o.done = true;
          if (f.invuln <= 0) {
            f.dodges += 1;
            f.streak += 1;
            learn(1);
            if (this.playAudio && !o.high && f.streak % 5 === 0) soundEngine.playJump(1.9, 0.25);
          }
        }
      }
      if (o.x < -40) f.orbs.splice(i, 1);
    }
    f.bestStreak = Math.max(f.bestStreak, f.streak);
    f.zone = flowZone(f.skill, f.challenge);
    f.trailTimer -= dt;
    if (f.trailTimer <= 0) {
      f.trailTimer = 0.12;
      f.trail.push({ x: f.skill, y: f.challenge });
      if (f.trail.length > 90) f.trail.shift();
    }
  }

  /** Aim Assist range: drones, the mouse/keyboard aim vector, bolt firing, magnetism steering and hit tests. */
  private updateAim(dt: number, input: SimInput) {
    const a = this.world.aim;
    if (!a) return;
    const w = this.world;
    const p = w.player;
    const mx = p.x + p.w / 2;
    const my = p.y + p.h / 2 + AIM.muzzleDy;
    a.mx = mx;
    a.my = my;

    const targets: Vec2[] = [];
    for (let i = 0; i < a.drones.length; i++) {
      const pos = droneAt(i, w.time);
      a.drones[i].x = pos.x;
      a.drones[i].y = pos.y;
      if (a.drones[i].hitFlash > 0) a.drones[i].hitFlash = Math.max(0, a.drones[i].hitFlash - dt);
      targets.push(pos);
    }

    // Aim vector: cursor in canvas space when the mouse is over the stage, else forward + a slight upward angle
    if (w.pointer.active) {
      a.aimAngle = Math.atan2(w.pointer.y - my, w.pointer.x - mx);
      a.aimSource = 'mouse';
    } else {
      const elev = input.jumpHeld ? -0.4 : -0.12;
      a.aimAngle = Math.atan2(Math.sin(elev), p.facing * Math.cos(elev));
      a.aimSource = 'keys';
    }
    p.facing = Math.cos(a.aimAngle) >= 0 ? 1 : -1;

    a.cooldown = Math.max(0, a.cooldown - dt);
    a.muzzleFlash = Math.max(0, a.muzzleFlash - dt * 6);
    if (input.attackJustPressed && a.cooldown <= 0) {
      a.cooldown = AIM.fireCooldown;
      a.muzzleFlash = 1;
      a.shots += 1;
      a.bolts.push({
        x: mx + Math.cos(a.aimAngle) * 16,
        y: my + Math.sin(a.aimAngle) * 16,
        heading: a.aimAngle,
        age: 0,
        lock: -1,
        trail: [],
      });
      if (this.playAudio) soundEngine.playSwing(1.7, 0.55);
    }

    const params = this.sceneConceptParams('aim-assist-magnetism');
    const cone = ((params?.cone ?? 12) * Math.PI) / 180;
    const pull = Math.max(0, Math.min(1, (params?.pull ?? 75) / 100));
    for (let i = a.bolts.length - 1; i >= 0; i--) {
      const b = a.bolts[i];
      b.age += dt;
      if (params) {
        const r = steerBolt(b.heading, b.x, b.y, b.lock, targets, cone, pull, dt);
        b.heading = r.heading;
        b.lock = r.lock;
      }
      const nx = b.x + Math.cos(b.heading) * AIM.boltSpeed * dt;
      const ny = b.y + Math.sin(b.heading) * AIM.boltSpeed * dt;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 12) b.trail.shift();

      let done = b.age >= AIM.boltLife || nx < -40 || nx > this.scene.worldWidth + 40 || ny < -60;
      for (let d = 0; d < a.drones.length && !done; d++) {
        const dr = a.drones[d];
        if (segmentHitsCircle(b.x, b.y, nx, ny, dr.x, dr.y, AIM.droneR + AIM.boltR)) {
          a.hits += 1;
          dr.hitFlash = 0.3;
          this.spawnParticles(dr.x, dr.y, '#FFD426', 10, 230);
          this.spawnParticles(dr.x, dr.y, '#E85D3F', 6, 170);
          if (this.playAudio) soundEngine.playHit(1.35, 0.8, false);
          done = true;
        }
      }
      if (!done) {
        for (const pl of this.scene.platforms) {
          if (pl.kind !== 'solid' || pl.x < 0) continue;
          if (nx > pl.x && nx < pl.x + pl.w && ny > pl.y && ny < pl.y + pl.h) {
            this.spawnParticles(nx, ny, '#B8AA96', 4, 100);
            done = true;
            break;
          }
        }
      }
      if (done) a.bolts.splice(i, 1);
      else {
        b.x = nx;
        b.y = ny;
      }
    }
  }

  /** Core Loop: shard pickup, altar banking, tier upgrades and the live loop phase. */
  private updateCoreLoop(dt: number) {
    const c = this.world.core;
    const def = this.scene.coreLoop;
    if (!c || !def) return;
    const params = this.sceneConceptParams('core-loop');
    const on = params !== null;
    const scale = Math.max(0.5, Math.min(2, (params?.tempo ?? 100) / 100));
    const p = this.world.player;
    c.upgradeFlash = Math.max(0, c.upgradeFlash - dt);
    c.deadEndFlash = Math.max(0, c.deadEndFlash - dt);

    const striking = p.attackTimer > 0;
    const hitX = p.facing === 1 ? p.x + p.w - 2 : p.x - 44;
    for (const sh of c.shards) {
      if (sh.collected) {
        sh.respawn -= dt;
        if (sh.respawn <= 0) {
          sh.collected = false;
          sh.age = 0;
          this.spawnParticles(sh.x, sh.y, '#F59E0B', 5, 70);
        }
        continue;
      }
      sh.age += dt;
      const r = sh.high ? 17 : 12;
      const touched =
        this.overlaps(p.x, p.y, p.w, p.h, sh.x - r, sh.y - r, r * 2, r * 2) ||
        (striking && this.overlaps(hitX, p.y - 2, 46, p.h + 4, sh.x - r, sh.y - r, r * 2, r * 2));
      if (!touched) continue;
      sh.collected = true;
      sh.respawn = (sh.high ? 14 : 5) / scale;
      c.carried += sh.value;
      c.collectedTotal += sh.value;
      if (sh.high) c.escalatePending = false;
      this.spawnParticles(sh.x, sh.y, '#FDE68A', sh.high ? 14 : 8, sh.high ? 240 : 170);
      if (this.playAudio) soundEngine.playJump(sh.high ? 2.1 : 1.8, 0.45);
    }

    const altar = def.altar;
    const atAltar =
      p.grounded && this.overlaps(p.x, p.y, p.w, p.h, altar.x, altar.y - 30, altar.w, altar.h + 30);
    c.atAltar = atAltar;
    if (atAltar && c.carried > 0) {
      const ax = altar.x + altar.w / 2;
      if (!on) {
        // OFF: the altar is a dead end — shards vanish and nothing feeds back into the hero
        c.carried = 0;
        c.deadEndFlash = 1.2;
        this.spawnParticles(ax, altar.y, '#6B7280', 8, 90);
      } else if (c.tier < CORE_MAX_TIER && c.carried >= CORE_SHARDS_PER_TIER) {
        c.carried -= CORE_SHARDS_PER_TIER;
        c.banked += CORE_SHARDS_PER_TIER;
        c.tier += 1;
        c.loops += 1;
        c.upgradeFlash = 1.4;
        c.escalatePending = c.tier < CORE_MAX_TIER;
        this.spawnParticles(ax, altar.y - 10, '#F59E0B', 26, 330);
        this.spawnParticles(ax, altar.y - 10, '#FFFFFF', 10, 220);
        if (this.playAudio) {
          soundEngine.playJump(1.5, 0.7);
          soundEngine.playHit(1.9, 0.7, true);
        }
      } else if (c.tier >= CORE_MAX_TIER) {
        c.banked += c.carried;
        c.carried = 0;
        this.spawnParticles(ax, altar.y - 10, '#FDE68A', 10, 200);
      }
    }

    let phase: CorePhase = 'ACT';
    if (!on) {
      if (c.deadEndFlash > 0) phase = 'DEAD END';
    } else if (c.upgradeFlash > 0) phase = 'UPGRADE';
    else if (c.tier < CORE_MAX_TIER && c.carried >= CORE_SHARDS_PER_TIER) phase = 'REWARD';
    else if (c.escalatePending) phase = 'ESCALATE';
    c.phase = phase;
  }

  /** Discoverability: walking into the false wall reveals the alcove; touching the chest opens it. */
  private updateSecret(dt: number) {
    const st = this.world.secret;
    const def = this.scene.secret;
    if (!st || !def) return;
    const p = this.world.player;
    const w = def.wall;
    const inside = this.overlaps(p.x, p.y, p.w, p.h, w.x, w.y, w.w, w.h);
    st.inside = inside;
    if (inside && !st.found) {
      st.found = true;
      this.spawnParticles(w.x + 30, p.y + p.h / 2, '#FDE68A', 14, 160);
      if (this.playAudio) soundEngine.playJump(1.6, 0.4);
    }
    const target = inside ? 1 : st.found ? 0.55 : 0;
    st.reveal += (target - st.reveal) * (1 - Math.exp(-6 * dt));
    st.chestFlash = Math.max(0, st.chestFlash - dt * 1.4);
    const c = def.chest;
    if (!st.chestOpen && this.overlaps(p.x, p.y, p.w, p.h, c.x, c.y, c.w, c.h)) {
      st.chestOpen = true;
      st.chestFlash = 1;
      this.spawnParticles(c.x + c.w / 2, c.y, '#FDE68A', 24, 280);
      this.spawnParticles(c.x + c.w / 2, c.y, '#F59E0B', 12, 200);
      if (this.playAudio) {
        soundEngine.playJump(1.8, 0.6);
        soundEngine.playHit(2.0, 0.6, true);
      }
    }
  }

  /** Coin pickup + respawn (Juice scene). Concepts may move live coins (magnet) — pickup uses their current position. */
  private updateCoins(dt: number) {
    const coins = this.world.coins;
    if (coins.length === 0) return;
    const p = this.world.player;
    for (const c of coins) {
      if (c.collected) {
        c.respawn -= dt;
        if (c.respawn <= 0) {
          c.collected = false;
          c.x = c.homeX;
          c.y = c.homeY;
          c.age = 0;
        }
        continue;
      }
      c.age += dt;
      if (this.overlaps(p.x, p.y, p.w, p.h, c.x - c.r, c.y - c.r, c.r * 2, c.r * 2)) {
        c.collected = true;
        c.respawn = 2.8;
        this.world.coinsCollected += 1;
        this.emit('coinCollected', { x: c.x, y: c.y });
      }
    }
  }

  /** Pressure plate → energy gate → goal (Signifiers scene). */
  private updatePuzzle(dt: number) {
    const pz = this.scene.puzzle;
    const st = this.world.puzzle;
    if (!pz || !st) return;
    const p = this.world.player;
    const gate = this.scene.platforms.find((pl) => pl.role === 'gate');

    const onPlate =
      p.grounded &&
      this.overlaps(p.x, p.y + p.h - 4, p.w, 6, pz.plate.x, pz.plate.y - 2, pz.plate.w, pz.plate.h + 4);
    if (onPlate) {
      if (!st.plateDown) {
        st.presses += 1;
        this.emit('plateStepped', { x: pz.plate.x + pz.plate.w / 2, y: pz.plate.y });
      }
      st.openTimer = pz.openSeconds;
    }
    st.plateDown = onPlate;

    if (gate) {
      if (st.openTimer > 0) {
        st.openTimer = Math.max(0, st.openTimer - dt);
        if (gate.x >= 0) {
          gate.homeX = gate.x;
          gate.x = -5000;
          this.spawnParticles((gate.homeX ?? 0) + gate.w / 2, gate.y + gate.h / 2, '#34D399', 14, 200);
          this.emit('gateOpened', { x: (gate.homeX ?? 0) + gate.w / 2, y: gate.y + gate.h / 2 });
        }
      } else if (gate.x < 0 && gate.homeX !== undefined) {
        // Re-lock only once the doorway is clear
        if (!this.overlaps(p.x, p.y, p.w, p.h, gate.homeX, gate.y, gate.w, gate.h)) gate.x = gate.homeX;
      }
      st.open = gate.x < 0;
    }

    const inGoal = this.overlaps(p.x, p.y, p.w, p.h, pz.goal.x, pz.goal.y, pz.goal.w, pz.goal.h) && p.grounded;
    if (inGoal && !st.inGoal) {
      st.goals += 1;
      this.spawnParticles(p.x + p.w / 2, p.y, '#F59E0B', 16, 230);
      this.emit('goalReached', { x: p.x + p.w / 2, y: p.y + p.h });
    }
    st.inGoal = inGoal;
  }

  /** Highest surface top at x at or below `fromY` (platforms + terrain), or null if nothing within `maxDepth`. */
  private groundTopAt(x: number, fromY: number, maxDepth: number): number | null {
    let best = Infinity;
    for (const pl of this.scene.platforms) {
      if (pl.x < 0 || pl.kind === 'bounce') continue;
      if (x < pl.x || x > pl.x + pl.w) continue;
      if (pl.y >= fromY && pl.y < best) best = pl.y;
    }
    const terrain = this.scene.terrain;
    if (terrain) {
      const ty = terrainSample(terrain, x).y;
      if (ty >= fromY && ty < best) best = ty;
    }
    return best <= fromY + maxDepth ? best : null;
  }

  /** Foot IK scene: cast one vertical probe under each foot to find the exact ground height there. */
  private updateFootProbe() {
    if (!this.scene.footProbe) return;
    const p = this.world.player;
    const cx = p.x + p.w / 2;
    const bottom = p.y + p.h;
    const lx = cx - FOOT_DX;
    const rx = cx + FOOT_DX;
    const from = bottom - 16;
    const depth = 16 + 40;
    const l = this.groundTopAt(lx, from, depth);
    const r = this.groundTopAt(rx, from, depth);
    this.world.footProbe = {
      leftX: lx,
      rightX: rx,
      leftY: l ?? bottom + 40,
      rightY: r ?? bottom + 40,
      leftHit: l !== null,
      rightHit: r !== null,
    };
  }

  /** Breakable barrier hit-testing + respawn, spring squash decay, and the counter-wave burst. */
  private updateBarriersAndPulse(dt: number) {
    const p = this.world.player;
    const plats = this.scene.platforms;

    if (p.attackTimer > 0) {
      const hitX = p.facing === 1 ? p.x + p.w - 2 : p.x - 44;
      const hitY = p.y - 2;
      for (let i = 0; i < plats.length; i++) {
        const b = plats[i];
        if (b.role !== 'barrier' || b.x < 0 || p.attackHitIds.has(2000 + i)) continue;
        if (this.overlaps(hitX, hitY, 46, p.h + 4, b.x, b.y, b.w, b.h)) {
          p.attackHitIds.add(2000 + i);
          b.hp = (b.hp ?? 1) - 1;
          b.hitFlash = 0.16;
          const broke = (b.hp ?? 0) <= 0;
          const cx = b.x + b.w / 2;
          const cy = b.y + b.h / 2;
          this.world.interactions.barrier += 1;
          this.spawnParticles(cx, cy, broke ? '#C9B79C' : '#E8D9BD', broke ? 18 : 7, broke ? 260 : 160);
          if (broke) {
            b.homeX = b.x;
            b.x = -5000; // parked off-world: every collision loop skips it
            b.respawn = 4;
          }
          this.emit('barrierHit', { broke, x: cx, y: cy });
          if (this.playAudio && !this.sterile()) {
            const sfx = this.runSfxMod('hit');
            soundEngine.playHit(sfx.pitch, sfx.volume, broke);
          }
        }
      }
    }
    for (const b of plats) {
      if (b.hitFlash && b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (b.squash && b.squash > 0) b.squash = Math.max(0, b.squash - dt * 4);
      if (b.role === 'barrier' && b.x < 0 && b.homeX !== undefined) {
        b.respawn = (b.respawn ?? 0) - dt;
        if (b.respawn <= 0 && !this.overlaps(p.x, p.y, p.w, p.h, b.homeX, b.y, b.w, b.h)) {
          b.x = b.homeX;
          b.hp = b.maxHp;
          this.spawnParticles(b.x + b.w / 2, b.y + b.h / 2, '#84CC16', 6, 90);
        }
      }
    }

    const cp = this.scene.counterPulse;
    const pulse = this.world.pulse;
    if (cp && pulse) {
      pulse.age += 1;
      const burstEnd = cp.delayFrames + cp.activeFrames;
      if (pulse.age >= cp.delayFrames && pulse.age < burstEnd && !pulse.hit) {
        if (
          this.overlaps(p.x, p.y, p.w, p.h, pulse.x - cp.halfWidth, cp.floorY - cp.height, cp.halfWidth * 2, cp.height)
        ) {
          pulse.hit = true;
          p.vy = -430;
          p.vx = (p.x + p.w / 2 < pulse.x ? -1 : 1) * 260;
          p.grounded = false;
          p.attackAge = ATTACK_IDLE_AGE; // the blast breaks any swing you were stuck in
          p.attackStartupF = 0;
          p.attackActiveF = 0;
          p.attackRecoveryF = 0;
          this.spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#FF3366', 14, 240);
          this.emit('pulseHit', { x: p.x + p.w / 2, y: p.y + p.h / 2 });
        }
      }
      if (pulse.age >= burstEnd + 10) this.world.pulse = null;
    }
  }

  /**
   * Slope scenes: resolves the player's feet against the piecewise-linear terrain.
   * Naive path (no solver): pop the feet up to the surface and zero vy — downhill running leaves the ground
   * for several ticks each step (micro-hops). Solver path: velocity is projected along the tangent, and a
   * ground-stick probe of `snap × 24px` pulls the feet back onto the surface instead of letting them fly off.
   */
  private collideTerrain(terrain: Vec2[], solver: SlopeSolver | null, tangentLocked: boolean) {
    const p = this.world.player;
    const xc = p.x + p.w / 2;
    const s = terrainSample(terrain, xc);
    const feet = p.y + p.h;
    const gap = s.y - feet;
    const probe = solver ? 0.75 + solver.snap * SLOPE_SNAP_MAX : 0;
    const contact = gap <= 0 || (tangentLocked && solver !== null && gap <= probe);

    if (contact) {
      p.y = s.y - p.h;
      p.grounded = true;
      if (solver) {
        const vt = p.vx * s.tx + p.vy * s.ty;
        p.tanSpeed = vt;
        p.vx = vt * s.tx;
        p.vy = vt * s.ty;
      } else if (p.vy > 0) {
        p.vy = 0;
      }
    }
    p.onTerrain = contact;
    p.slopeTx = s.tx;
    p.slopeTy = s.ty;
    p.groundNx = s.nx;
    p.groundNy = s.ny;
    p.slopeAngle = s.angle;
    p.groundGap = contact ? 0 : Math.max(0, s.y - (p.y + p.h));
  }

  /**
   * If the player's head clips only the outer `margin` px of an overhead platform's corner,
   * returns the X that slides the player fully around that corner (or null if blocked / too deep).
   */
  private findCornerNudge(plat: Platform, margin: number): number | null {
    const p = this.world.player;
    const clipLeft = p.x + p.w - plat.x; // right edge of player inside platform's left corner
    const clipRight = plat.x + plat.w - p.x; // left edge of player inside platform's right corner
    let targetX: number | null = null;
    if (clipLeft > 0 && clipLeft <= margin && clipLeft <= clipRight) targetX = plat.x - p.w;
    else if (clipRight > 0 && clipRight <= margin) targetX = plat.x + plat.w;
    if (targetX === null) return null;
    for (const other of this.scene.platforms) {
      if (other.kind === 'ledge' || other.kind === 'bounce') continue;
      if (this.overlaps(targetX, p.y, p.w, p.h, other.x, other.y, other.w, other.h)) return null;
    }
    return targetX;
  }

  private updateCamera(viewportWidth: number) {
    const p = this.world.player;
    const maxCamX = Math.max(0, this.scene.worldWidth - viewportWidth);
    const centeredX =
      this.scene.worldWidth <= viewportWidth
        ? (this.scene.worldWidth - viewportWidth) / 2
        : p.x + p.w / 2 - viewportWidth / 2;

    this.world.camera.baseX =
      this.scene.worldWidth <= viewportWidth
        ? centeredX
        : Math.max(0, Math.min(maxCamX, centeredX));
    const fy = this.scene.followY;
    this.world.camera.baseY = fy
      ? Math.max(fy.min, Math.min(fy.max, p.y + p.h / 2 - fy.anchorY))
      : 0;

    let offset = { x: 0, y: 0, angle: 0 };
    for (const rt of this.runtimes.values()) {
      if (!rt.enabled || !rt.module.pipelines?.cameraOffset) continue;
      offset = rt.module.pipelines.cameraOffset(offset, this.makeCtx(rt));
    }

    if (this.scene.worldWidth <= viewportWidth) {
      this.world.camera.x = centeredX + offset.x;
    } else {
      // Apply look-ahead/offset BEFORE clamping to world bounds so edges never stick or overshoot
      this.world.camera.x = Math.max(0, Math.min(maxCamX, centeredX + offset.x));
    }
    this.world.camera.y = this.world.camera.baseY + offset.y;
    this.world.camera.shakeX = offset.x;
    this.world.camera.shakeY = offset.y;
    this.world.camera.shakeAngle = offset.angle;
  }

  private overlaps(
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }
}
