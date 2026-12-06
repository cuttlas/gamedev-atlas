import { soundEngine } from '../../engine/audio';
import type { PedalConfig, SimInput } from '../../engine/types';
import {
  COL_RELICS,
  DIEG_MAX_PIPS,
  EXPR_MOVE_COLOR,
  EXPR_RINGS,
  EXPR_TARGETS,
  GOLD_EXIT,
  TEACH_PIT,
  RP_BTN_NEW,
  SP_CAIRNS,
  IM_RINGS,
  photoButtons,
  type ExprMove,
} from './api';
import {
  DIEG_REGEN_S,
  createCrumbs,
  createAgency,
  createCollect,
  createDiegetic,
  createExpression,
  createGolden,
  createPoi,
  createRhythm,
  createMotive,
  createFtue,
  createSocial,
  createPhoto,
  createReplay,
  stepMotive,
  stepFtue,
  stepSocial,
  stepReplay,
  rpNewRun,
  exprBonusPoints,
  exprRegister,
  exprTick,
  rhyCrystalPos,
  stepAgency,
  stepCollect,
  stepPoi,
  stepRhythm,
  createLandmark,
  createTeach,
  dieEyeShift,
  stepCrumbs,
  stepGolden,
  stepLandmark,
  stepTeach,
} from './studies';
import {
  AIM,
  AIM_DRONE_COUNT,
  ATTACK_IDLE_AGE,
  CHOICE_BUILDS,
  CHOICE_EXIT_X,
  CHOICE_SHRINES,
  CORE_BOOST_PER_TIER,
  CORE_MAX_TIER,
  CORE_SHARDS_PER_TIER,
  DOJO_GONG,
  HAP_SPRING,
  MC_BOOST_TAU,
  MC_FINISH_X,
  MC_FLOOR_Y,
  MC_MUD,
  MC_MUD_MULT,
  MC_PADS,
  MC_START_X,
  MC_CHECKPOINT_PX,
  META_EXTRACT_BONUS,
  META_GATE,
  META_MAGNET_R,
  META_RUN_SECONDS,
  PACE_FINISH_X,
  STORY_BEATS,
  SYS_FLOOR_Y,
  SYS_GATE_HOME,
  PACE_FLOOR_Y,
  PACE_START_X,
  PACE_STAGES,
  TRIG_WEAPONS,
  TURN_PIVOT,
  metaTierFor,
  RM_FLOOR_Y,
  EMG_BRAZIER,
  EMG_SWITCH,
  FOOT_DX,
  HEFT_FLOOR_Y,
  HEFT_KG,
  HEFT_PX_PER_M,
  LOOT_COLORS,
  LOOT_VALUE,
  MOM_CHASMS,
  MOM_LAND_GRACE,
  MOM_PAD,
  PLATFORMER_PHYSICS,
  RACE_FINISH_X,
  RACE_HURDLES,
  RACE_RIVAL_BASE,
  RACE_START_X,
  SENT_ACTIVE_LASER,
  SENT_CX,
  SENT_FLOOR_Y,
  SENT_PATTERN,
  SENT_RECOVERY,
  SENT_WAVE_SPEED,
  SENT_WORLD_W,
  STICK,
  flowPace,
  flowStaticChallenge,
  flowZone,
  attackPhaseOf,
  choiceStat,
  droneAt,
  rubberBandMult,
  sentinelBeam,
  platformPhase,
  segmentHitsCircle,
  steerBolt,
  terrainSample,
  type ChoiceBuild,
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
  createChoice,
  createDojo,
  createHaptics,
  createMastery,
  createMeta,
  createMotionMatch,
  createPacing,
  createSystemic,
  createToybox,
  createStory,
  createAmbient,
  stepSystemic,
  stepToybox,
  stepStory,
  stepAmbient,
  createTrigger,
  createTurn,
  PACE_DRONE_R,
  paceDroneY,
  stepMotionMatch,
  stepPaceHazards,
  stepTrigger,
  stepTurn,
  createRootMotion,
  hapFire,
  hapStep,
  hapSurfaceAt,
  masteryMedalFor,
  masteryParTime,
  metaShardLayout,
  playHapticBuzz,
  rmPost,
  rmPre,
  vibrateDevice,
  createEmerge,
  createHeft,
  createMomentum,
  createRace,
  createSentinel,
  createVault,
  launchEmber,
  playBlast,
  playChargeTone,
  playFanfare,
  playIgnite,
  playMetalCrack,
  stepEmerge,
  playThump,
  rivalHop,
  stepAnvil,
  createAnvil,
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

// Meaningful Choice: number keys 1 / 2 / 3 equip a shrine. SimInput carries no digits, so a tiny lazy
// window listener (installed only when a choice scene is created) bumps a shared sequence number that
// every sim instance (main + raw twin) compares against its own last-seen value.
let choiceKeySeq = 0;
let choiceKeyLast = 0;
let choiceKeysInstalled = false;
function ensureChoiceKeys() {
  if (choiceKeysInstalled || typeof window === 'undefined') return;
  choiceKeysInstalled = true;
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && (el as HTMLInputElement).type !== 'range'))) return;
    const k = e.code === 'Digit1' || e.code === 'Numpad1' ? 1 : e.code === 'Digit2' || e.code === 'Numpad2' ? 2 : e.code === 'Digit3' || e.code === 'Numpad3' ? 3 : 0;
    if (k) {
      choiceKeyLast = k;
      choiceKeySeq += 1;
    }
  });
}
// Adaptive Triggers / Turn Curves need *held* keys (SimInput only carries presses) and weapon-swap digits.
const heldKeys = new Set<string>();
let weaponSeq = 0;
let weaponLast = 0;
let heldKeysInstalled = false;
function ensureHeldKeys() {
  if (heldKeysInstalled || typeof window === 'undefined') return;
  heldKeysInstalled = true;
  const typing = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement | null;
    return !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && (el as HTMLInputElement).type !== 'range'));
  };
  window.addEventListener('keydown', (e) => {
    if (typing(e)) return;
    heldKeys.add(e.code);
    if (e.repeat) return;
    const n = e.code === 'Digit1' || e.code === 'Numpad1' ? 1 : e.code === 'Digit2' || e.code === 'Numpad2' ? 2 : e.code === 'Digit3' || e.code === 'Numpad3' ? 3 : e.code === 'KeyQ' ? -1 : 0;
    if (n) {
      weaponLast = n;
      weaponSeq += 1;
    }
  });
  window.addEventListener('keyup', (e) => heldKeys.delete(e.code));
  window.addEventListener('blur', () => heldKeys.clear());
}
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
  if (!base.platforms.some((p) => p.motion || p.role || p.tag)) return base;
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
  private toyCarry: { vx: number; t: number } | null = null;
  private rng: () => number;
  private modules: PlatformerConceptModule<any>[];
  private seenChoiceSeq = choiceKeySeq;
  private momOnPad = false;
  private hapLandVy = 0;
  private hapSpring = false;
  private hapStruck = false;
  private mastWasOn: boolean | null = null;
  private seenWeaponSeq = weaponSeq;

  constructor(modules: PlatformerConceptModule<any>[], sceneId = 'sandbox', playAudio = true) {
    this.modules = modules;
    this.scene = instantiateScene(sceneId);
    if (this.scene.choiceChamber) ensureChoiceKeys();
    if (this.scene.triggerRange || this.scene.turretGallery || this.scene.photoVista) ensureHeldKeys();
    this.playAudio = playAudio;
    this.rng = createRng(1337);
    this.toyCarry = null;
    this.world = this.createInitialWorld();
    this.updateMovingPlatforms(false);
    this.initRuntimes();
  }

  public setScene(sceneId: string) {
    this.scene = instantiateScene(sceneId);
    if (this.scene.choiceChamber) ensureChoiceKeys();
    if (this.scene.triggerRange || this.scene.turretGallery || this.scene.photoVista) ensureHeldKeys();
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
      sentinel: this.scene.sentinelArena ? createSentinel() : null,
      heft: this.scene.heftArena ? createHeft() : null,
      vault: this.scene.riskVault ? createVault() : null,
      race: this.scene.raceTrack ? createRace() : null,
      momentum: this.scene.momentumRun ? createMomentum() : null,
      dojo: this.scene.feedbackDojo ? createDojo() : null,
      emerge: this.scene.emergenceChamber ? createEmerge() : null,
      choice: this.scene.choiceChamber ? createChoice() : null,
      rootMotion: this.scene.rootMotionRun ? createRootMotion() : null,
      haptics: this.scene.hapticsArena ? createHaptics() : null,
      mastery: this.scene.masteryCourse ? createMastery() : null,
      meta: this.scene.metaChamber ? createMeta() : null,
      motion: this.scene.motionArena ? createMotionMatch() : null,
      trigger: this.scene.triggerRange ? createTrigger() : null,
      turn: this.scene.turretGallery ? createTurn() : null,
      pacing: this.scene.pacingGauntlet ? createPacing() : null,
      systemic: this.scene.systemicRoom ? createSystemic() : null,
      toybox: this.scene.toyboxArena ? createToybox() : null,
      story: this.scene.storyChamber ? createStory() : null,
      ambient: this.scene.ambientCourtyard ? createAmbient() : null,
      golden: this.scene.goldenCavern ? createGolden() : null,
      crumbs: this.scene.crumbChasm ? createCrumbs() : null,
      landmark: this.scene.landmarkVista ? createLandmark() : null,
      teach: this.scene.teachRoom ? createTeach() : null,
      diegetic: this.scene.diegeticArena ? createDiegetic() : null,
      agency: this.scene.agencyVault ? createAgency() : null,
      expression: this.scene.styleArena ? createExpression() : null,
      poi: this.scene.poiStretch ? createPoi() : null,
      collect: this.scene.relicGallery ? createCollect() : null,
      rhythm: this.scene.villageTerrace ? createRhythm() : null,
      motive: this.scene.trickPark ? createMotive() : null,
      ftue: this.scene.ftueVista ? createFtue() : null,
      social: this.scene.ghostShrine ? createSocial() : null,
      photo: this.scene.photoVista ? createPhoto() : null,
      replay: this.scene.runChamber ? createReplay() : null,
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
    if (this.world.crumbs && !burst) this.world.crumbs.falls += 1;
    const mom = this.world.momentum;
    if (mom) {
      mom.falls += 1;
      mom.ghosts = [];
      mom.inGap = -1;
    }
    const ch = this.world.choice;
    if (ch) ch.visited = { GROUND: false, MID: false, SKY: false };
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
    // Replayability: R rolls the NEXT run (new seed) instead of wiping the run counter — the Reset button still restarts at Run 1
    if (input.resetJustPressed && this.world.replay) {
      this.startNextRun();
      return;
    }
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
    // Photo Mode: P / on-canvas buttons toggle the freeze before the frozen pipeline is evaluated
    this.updatePhoto(input, dt);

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

    // Teach by Doing OFF: the wall-of-text modal blocks the whole sim until it is dismissed
    const tch = this.world.teach;
    if (tch) {
      const tOn = this.sceneConceptParams('teach-by-doing') !== null;
      tch.on = tOn;
      tch.modalOpen = !tOn && !tch.modalDismissed;
      if (tch.modalOpen) {
        if (input.jumpJustPressed || input.attackJustPressed) {
          tch.modalDismissed = true;
          tch.modalOpen = false;
        }
        this.updateCamera(viewportWidth);
        return;
      }
    }

    // FTUE: OFF gates the start behind three popups, ON (low polish) holds a logo splash first
    const ftu = this.world.ftue;
    if (ftu) {
      const ftOn = this.sceneConceptParams('onboarding-first-time-user-experience-ftue') !== null;
      const wasOn = ftu.on;
      ftu.on = ftOn;
      ftu.polish = Math.max(0, Math.min(1, this.paramOf('onboarding-first-time-user-experience-ftue', 'polish', 100) / 100));
      if (!ftOn && wasOn) ftu.popup = 0;
      if (ftOn && !wasOn) ftu.introLeft = -1;
      if (ftOn) {
        ftu.popup = 3;
        if (ftu.introLeft < 0) {
          ftu.introLeft = (1 - ftu.polish) * 3.5;
          if (ftu.introLeft > 0.2) ftu.friction += 1;
        }
        if (ftu.introLeft > 0) {
          ftu.introLeft = Math.max(0, ftu.introLeft - dt);
          this.updateCamera(viewportWidth);
          return;
        }
      } else if (ftu.popup < 3) {
        if (input.jumpJustPressed || input.attackJustPressed) {
          ftu.popup += 1;
          ftu.friction += 1;
        }
        this.updateCamera(viewportWidth);
        return;
      }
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
    // Rubber-Banding: a tripped hero is rooted for the stumble
    if (this.world.race && this.world.race.trip > 0) locked = true;
    // Turret gallery: the hero is the fixed turret — A / D drive the stick instead of walking
    if (this.scene.turretGallery) locked = true;
    const moveDir = (locked ? 0 : dir) as -1 | 0 | 1;

    if (moveDir !== 0) {
      p.facing = moveDir;
    }
    const airSpeedMult = p.grounded ? 1 : this.runNumberPipeline('airSpeedMult', 1);
    const boost = this.coreBoost();
    this.refreshChoice();
    const choiceSpeed = this.world.choice ? this.world.choice.speed : 1;
    const choiceJump = this.world.choice ? this.world.choice.jump : 1;
    // Momentum scene: the turbo pad boosts a grounded hero standing on it (OFF and ON alike; the slider sets the strength)
    let onMomPad = false;
    if (this.world.momentum && p.grounded) {
      const cx0 = p.x + p.w / 2;
      onMomPad = cx0 >= MOM_PAD.x && cx0 <= MOM_PAD.x + MOM_PAD.w && Math.abs(p.y + p.h - (MOM_PAD.y + MOM_PAD.h)) < 4;
    }
    this.momOnPad = onMomPad;
    const momBoost = onMomPad ? Math.max(1.4, Math.min(2.4, this.paramOf('momentum-preservation', 'boost', 1.85))) : 1;
    let padMult = 1;
    if (this.scene.speedPads && p.grounded) {
      const cx = p.x + p.w / 2;
      for (const pad of this.scene.speedPads) {
        if (cx >= pad.x && cx <= pad.x + pad.w && Math.abs(p.y + p.h - (pad.y + pad.h)) < 4) padMult = 1.55;
      }
    }
    const mastMult = this.masteryMult(dt);
    this.refreshMeta();
    const metaF = this.metaFactors();
    const drive = analogOut !== null && !locked ? analogOut : moveDir;
    const targetVx = drive * MOVE_SPEED * airSpeedMult * boost * padMult * momBoost * choiceSpeed * mastMult * metaF.speed;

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
    // Root Motion: the gait always advances; ON hands the capsule the animation's own root displacement, OFF keeps the uniform glide
    if (this.world.rootMotion) {
      p.vx = rmPre(this.world.rootMotion, {
        dt,
        grounded: p.grounded,
        facing: p.facing,
        moveDir,
        attack: p.attackTimer,
        on: this.sceneConceptParams('root-motion') !== null,
        scale: Math.max(0.6, Math.min(1.6, this.paramOf('root-motion', 'stride', 1))),
        baseVx: p.vx,
      });
    }
    // Momentum OFF baseline: the instant the hero leaves the pad or the ground, speed is hard-clamped back to MOVE_SPEED
    const momState = this.world.momentum;
    if (momState && !onMomPad && !this.sceneConceptParams('momentum-preservation') && Math.abs(p.vx) > MOVE_SPEED) {
      momState.clampLost = Math.abs(p.vx) - MOVE_SPEED;
      momState.clampFlash = 1;
      p.vx = Math.sign(p.vx) * MOVE_SPEED;
    }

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
      p.vy = JUMP_VELOCITY * boost * choiceJump * metaF.jump;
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

    const gravityMult = Math.max(0, this.runNumberPipeline('gravityMult', this.scene.gravityBase ?? 1));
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
          this.hapSpring = true;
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
      this.hapLandVy = preImpactVy;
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
      if (input.attackJustPressed && p.attackCooldown <= 0 && !this.scene.analogStick && !this.scene.triggerRange && !this.scene.turretGallery) {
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
    this.updateSentinel(dt);
    this.updateHeft(dt);
    this.updateVault(dt);
    this.updateRace(dt);
    this.updateMomentum(dt);
    this.updateDojo(dt);
    this.updateEmergence(dt);
    this.updateChoice(dt);
    this.updateRootMotion(dt);
    this.updateHaptics(dt);
    this.updateMastery(dt);
    this.updateMeta(dt);
    this.updateMotionMatch(dt);
    this.updateTrigger(dt);
    this.updateTurn(dt, input);
    this.updatePacing(dt);
    this.updateSystemic(dt);
    this.updateToybox(dt);
    this.updateStory(dt);
    this.updateAmbient(dt);
    this.updateGolden(dt);
    this.updateCrumbs(dt);
    this.updateLandmark();
    this.updateTeach(dt);
    this.updateDiegetic(dt, input);
    this.updateAgency(dt);
    this.updateExpression(dt, input);
    this.updatePoi(dt);
    this.updateCollect(dt);
    this.updateRhythm(dt);
    this.updateMotive(dt, input);
    this.updateFtue(dt);
    this.updateSocial(dt, input);
    this.updateReplay(dt);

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

  // ───────────────────────── Wave 8 study scenes ─────────────────────────

  /** Sentinel boss: IDLE → (TELEGRAPH when ON) → ACTIVE → RECOVERY. OFF skips the telegraph so every attack fires with zero warning. */
  private updateSentinel(dt: number) {
    const s = this.world.sentinel;
    if (!s) return;
    const params = this.sceneConceptParams('readability-telegraphing');
    const win = params ? Math.max(0.15, Math.min(0.8, (params.window ?? 450) / 1000)) : 0;
    const p = this.world.player;
    s.invuln = Math.max(0, s.invuln - dt);
    s.hitFlash = Math.max(0, s.hitFlash - dt);
    s.fire = Math.max(0, s.fire - dt * 3.2);
    s.t += dt;

    const fire = () => {
      s.phase = 'ACTIVE';
      s.t = 0;
      s.tele = 1;
      s.fire = 1;
      if (s.kind === 'SLAM') {
        s.waves = [
          { x: SENT_CX, dir: -1 },
          { x: SENT_CX, dir: 1 },
        ];
        s.dur = SENT_WORLD_W / 2 / SENT_WAVE_SPEED + 0.15;
        this.spawnParticles(SENT_CX, SENT_FLOOR_Y, '#FF3366', 14, 220);
        if (this.playAudio) {
          soundEngine.playLand(0.5, 1.3);
          playThump(90, 0.5);
        }
      } else {
        s.dur = SENT_ACTIVE_LASER;
        if (this.playAudio) soundEngine.playHit(1.6, 0.55, true);
      }
    };

    if (s.phase === 'IDLE') {
      if (s.t >= s.dur) {
        s.kind = SENT_PATTERN[s.index % SENT_PATTERN.length];
        s.hitThis = false;
        s.window = win;
        s.waves = [];
        if (win > 0) {
          s.phase = 'TELEGRAPH';
          s.t = 0;
          s.dur = win;
          s.tele = 0;
          if (this.playAudio) playChargeTone(win);
        } else {
          fire();
        }
      }
    } else if (s.phase === 'TELEGRAPH') {
      s.tele = Math.min(1, s.t / s.dur);
      if (s.t >= s.dur) fire();
    } else if (s.phase === 'ACTIVE') {
      const hit = (pushDir: number, x: number, y: number) => {
        if (s.invuln > 0) return;
        s.hits += 1;
        s.hitThis = true;
        s.invuln = 0.9;
        s.hitFlash = 0.5;
        p.vx = pushDir * 250;
        p.vy = -300;
        p.grounded = false;
        this.spawnParticles(x, y, '#FF3366', 14, 240);
        if (this.playAudio) soundEngine.playHit(0.8, 0.8, true);
      };
      const beam = sentinelBeam(s.kind);
      if (beam) {
        if (this.overlaps(p.x, p.y, p.w, p.h, beam.x, beam.y, beam.w, beam.h)) hit(p.x + p.w / 2 < SENT_CX ? -1 : 1, p.x + p.w / 2, p.y + p.h / 2);
      } else {
        for (const w of s.waves) {
          w.x += w.dir * SENT_WAVE_SPEED * dt;
          if (this.overlaps(p.x, p.y, p.w, p.h, w.x - 15, SENT_FLOOR_Y - 36, 30, 36)) hit(w.dir, w.x, SENT_FLOOR_Y - 18);
        }
      }
      if (s.t >= s.dur) {
        if (!s.hitThis) s.dodged += 1;
        s.index += 1;
        s.phase = 'RECOVERY';
        s.t = 0;
        s.dur = SENT_RECOVERY;
        s.waves = [];
      }
    } else if (s.t >= s.dur) {
      s.phase = 'IDLE';
      s.t = 0;
      s.dur = 1.2 + ((s.index * 37) % 7) / 10;
    }
  }

  /** Weight & Heft: momentum bookkeeping, landing craters / thump / crouch (ON), and the anvil target (blasted by a heavy strike, only tapped when OFF). */
  private updateHeft(dt: number) {
    const h = this.world.heft;
    if (!h) return;
    const params = this.sceneConceptParams('weight-heft');
    const on = params !== null;
    const m = on ? Math.max(0.6, Math.min(2.4, params.mass ?? 1.5)) : 1;
    h.mass = m;
    const p = this.world.player;
    const kgPerPx = (HEFT_KG * m) / HEFT_PX_PER_M;
    h.px = kgPerPx * p.vx;
    h.py = kgPerPx * p.vy;
    h.inertia = Math.min(1, Math.abs(p.vx) / MOVE_SPEED);

    if (!p.wasGrounded && p.grounded && h.prevVy > 120) {
      const vy = h.prevVy;
      h.lastImpulse = kgPerPx * vy;
      h.landings += 1;
      if (on && vy > 300) {
        const sev = Math.min(1, vy / 900) * (0.45 + 0.55 * (m / 2.4));
        h.crouch = Math.max(h.crouch, 0.35 + 0.65 * sev);
        h.thud = Math.max(h.thud, sev);
        const cx = p.x + p.w / 2;
        h.craters.push({ x: cx, age: 0, size: 22 + 42 * sev });
        if (h.craters.length > 5) h.craters.shift();
        const n = 8 + Math.round(24 * sev);
        for (let i = 0; i < n; i++) {
          const dir = i % 2 === 0 ? 1 : -1;
          this.world.particles.push({
            x: cx + dir * (4 + this.rng() * 10),
            y: p.y + p.h - 2,
            vx: dir * (40 + this.rng() * 280 * (0.45 + sev)),
            vy: -(12 + this.rng() * 150 * (0.4 + sev)),
            size: 3 + this.rng() * (3 + sev * 6),
            life: 0.45 + this.rng() * 0.45,
            maxLife: 0.9,
            color: i % 3 === 0 ? '#6B6256' : '#A89A86',
          });
        }
        if (this.playAudio) {
          playThump(135 / (0.55 + 0.45 * m), 0.35 + 0.5 * sev);
          soundEngine.playLand(0.6, 0.6 + sev);
        }
      }
    }
    h.prevVy = p.vy;
    h.crouch *= Math.exp(-9 * dt);
    h.thud *= Math.exp(-12 * dt);
    for (let i = h.craters.length - 1; i >= 0; i--) {
      h.craters[i].age += dt;
      if (h.craters[i].age > 2.6) h.craters.splice(i, 1);
    }

    const a = h.anvil;
    if (p.attackTimer > 0 && !p.attackHitIds.has(4000)) {
      const hx = p.facing === 1 ? p.x + p.w - 2 : p.x - 44;
      if (this.overlaps(hx, p.y - 2, 46, p.h + 4, a.x, a.y, a.w, a.h)) {
        p.attackHitIds.add(4000);
        a.hits += 1;
        a.hitFlash = 0.18;
        h.strikes += 1;
        const P = m * (Math.abs(p.vx) + 0.45 * Math.max(0, p.vy) + 90);
        h.lastStrike = (HEFT_KG / HEFT_PX_PER_M) * P;
        if (on) {
          a.vx = p.facing * Math.min(1500, P * 1.6);
          a.vy = -Math.min(760, 160 + P * 0.45);
          a.y -= 3;
          a.wobble = p.facing * 6;
          h.thud = Math.max(h.thud, Math.min(1, P / 650));
          this.spawnParticles(a.x + a.w / 2, a.y + a.h / 2, '#F2EADB', 10 + Math.round(P / 60), 160 + P * 0.4);
          if (this.playAudio) {
            soundEngine.playHit(0.55, 1, true);
            playThump(100, 0.55);
          }
        } else {
          // Weightless tap: a flash and a faint tick — no recoil, no knock-back
          a.wobble = p.facing * 3;
          if (this.playAudio) soundEngine.playSwing(2.4, 0.2);
        }
      }
    }
    const impact = stepAnvil(a, dt, HEFT_FLOOR_Y, this.scene.worldWidth);
    if (impact > 0 && on) {
      const sev = Math.min(1, impact / 900);
      h.thud = Math.max(h.thud, sev * 0.7);
      h.craters.push({ x: a.x + a.w / 2, age: 0, size: 18 + 30 * sev });
      if (h.craters.length > 5) h.craters.shift();
      this.spawnParticles(a.x + a.w / 2, a.y + a.h, '#A89A86', 8 + Math.round(10 * sev), 150);
      if (this.playAudio) playThump(80, 0.3 + 0.4 * sev, 0.26);
    }
    const resting = a.vx === 0 && a.vy === 0;
    a.rest = resting && Math.abs(a.x - a.homeX) > 12 ? a.rest + dt : 0;
    if (a.rest > 2) {
      this.spawnParticles(a.x + a.w / 2, a.y + a.h / 2, '#84CC16', 8, 110);
      h.anvil = { ...createAnvil(), hits: a.hits };
    }
  }

  /** Risk vs Reward: score the coin that was just picked up (relics pay 10×mult when ON, a flat 10 when OFF). */
  private updateVault(dt: number) {
    const v = this.world.vault;
    if (!v) return;
    const params = this.sceneConceptParams('risk-vs-reward');
    const mult = params ? Math.max(2, Math.min(8, params.multiplier ?? 5)) : 1;
    v.flash = Math.max(0, v.flash - dt * 1.8);
    for (let i = v.popups.length - 1; i >= 0; i--) {
      v.popups[i].age += dt;
      if (v.popups[i].age > 1.6) v.popups.splice(i, 1);
    }
    const spikes = this.world.interactions.spikes;
    if (spikes > v.prevSpikes) {
      v.falls += spikes - v.prevSpikes;
      v.prevSpikes = spikes;
    }
    for (const c of this.world.coins) {
      if (!c.collected || c.respawn < 2.8 - 1e-6) continue;
      const risky = !!c.relic;
      const value = risky ? Math.round(10 * mult) : 10;
      v.score += value;
      if (risky) {
        v.risky += 1;
        v.riskPts += value;
      } else {
        v.safe += 1;
        v.safePts += value;
      }
      v.popups.push({ x: c.x, y: c.y, value, risky, age: 0 });
      if (risky && params) {
        v.flash = 1;
        this.fountain(c.x, c.y, '#FDE68A', 14 + Math.round(mult * 3), 0.7 + mult * 0.07);
        this.fountain(c.x, c.y, '#FFFFFF', 4, 0.8);
        if (this.playAudio) playFanfare(2 + Math.floor(mult / 2));
      } else if (this.playAudio) {
        soundEngine.playJump(risky ? 1.5 : 2.2, 0.14);
      }
    }
  }


  // ───────────────────────── Wave 9 study scenes ─────────────────────────

  /** Momentum Preservation: peak-speed tracking, over-cap afterimages, landing timer and chasm-clear counting. */
  private updateMomentum(dt: number) {
    const m = this.world.momentum;
    if (!m) return;
    const p = this.world.player;
    const spd = Math.abs(p.vx);
    const cx = p.x + p.w / 2;
    m.onPad = this.momOnPad;
    m.clampFlash = Math.max(0, m.clampFlash - dt * 2.6);
    if (spd > m.peak) {
      m.peak = spd;
      m.peakX = cx;
      m.peakY = p.y + p.h / 2;
    }
    m.sinceLand = p.grounded ? (p.wasGrounded ? m.sinceLand + dt : 0) : 0;
    for (let i = m.ghosts.length - 1; i >= 0; i--) {
      m.ghosts[i].age += dt;
      if (m.ghosts[i].age > 0.42) m.ghosts.splice(i, 1);
    }
    if (spd > MOVE_SPEED * 1.06) {
      m.ghostTimer -= dt;
      if (m.ghostTimer <= 0) {
        m.ghostTimer = 0.04;
        m.ghosts.push({ x: p.x, y: p.y, age: 0, facing: p.facing, speed: spd });
        if (m.ghosts.length > 16) m.ghosts.shift();
      }
    }
    for (let i = 0; i < MOM_CHASMS.length; i++) {
      const c = MOM_CHASMS[i];
      if (!p.grounded && cx > c.x0 - 30 && cx < c.x1) m.inGap = i;
    }
    if (p.grounded && m.inGap >= 0) {
      if (cx >= MOM_CHASMS[m.inGap].x1) m.clears += 1;
      m.inGap = -1;
    }
  }

  /** Feedback Layering: gong strike → (ON) visual + audio + haptic all fire on this very tick; (OFF) a faint tint only. */
  private updateDojo(dt: number) {
    const d = this.world.dojo;
    if (!d) return;
    const params = this.sceneConceptParams('feedback-layering-sound-visual-haptic');
    d.on = params !== null;
    d.intensity = params ? Math.max(0, Math.min(2, (params.intensity ?? 100) / 100)) : 0;
    const p = this.world.player;
    d.flash = Math.max(0, d.flash - dt * 5.5);
    d.rumble = Math.max(0, d.rumble - dt * 4.5);
    d.tint = Math.max(0, d.tint - dt * 7);
    d.padBuzz = Math.max(0, d.padBuzz - dt);
    d.comboTimer = Math.max(0, d.comboTimer - dt);
    if (d.comboTimer === 0) d.combo = 0;
    // Gong pendulum (ω ≈ 9.7 rad/s, lightly damped)
    d.swingVel += (-95 * d.swing - 3.2 * d.swingVel) * dt;
    d.swing += d.swingVel * dt;
    while (d.impacts.length > 6) d.impacts.shift();

    if (p.attackTimer > 0 && !p.attackHitIds.has(4100)) {
      const hx = p.facing === 1 ? p.x + p.w - 2 : p.x - 44;
      if (this.overlaps(hx, p.y - 2, 46, p.h + 4, DOJO_GONG.x - DOJO_GONG.r, DOJO_GONG.cy - DOJO_GONG.r, DOJO_GONG.r * 2, DOJO_GONG.r * 2)) {
        p.attackHitIds.add(4100);
        d.hits += 1;
        d.combo = d.comboTimer > 0 ? d.combo + 1 : 1;
        d.comboTimer = 1.25;
        d.bestCombo = Math.max(d.bestCombo, d.combo);
        const sx = DOJO_GONG.x - p.facing * (DOJO_GONG.r - 4);
        const sy = DOJO_GONG.cy + (this.rng() - 0.5) * 20;
        const I = d.intensity;
        this.emit('hit', { target: 'dummy', heavy: true, x: DOJO_GONG.x, y: DOJO_GONG.cy });
        if (d.on && I > 0.001) {
          d.flash = 1;
          d.rumble = Math.min(1.4, I);
          d.padBuzz = 0.32;
          d.swingVel += p.facing * (4 + 7 * I);
          const n = Math.round((9 + Math.min(d.combo, 8) * 1.6) * I);
          this.spawnParticles(sx, sy, '#FFE9A8', n, 220 + 140 * I);
          this.spawnParticles(sx, sy, '#FF9F43', Math.round(n * 0.6), 180 + 100 * I);
          this.spawnParticles(sx, sy, '#FFFFFF', Math.round(n * 0.3), 300);
          if (this.playAudio) {
            playThump(118 - Math.min(d.combo, 6) * 4, Math.min(0.9, 0.55 * I));
            playMetalCrack(0.75 * I);
          }
          d.impacts.push({ t: this.world.time, amp: I, visual: true, audio: true, haptic: true });
        } else if (!d.on) {
          // Single weak isolated channel: a faint flat tint — no sparks, no sound, no rumble
          d.tint = 1;
          d.swingVel += p.facing * 0.8;
          d.impacts.push({ t: this.world.time, amp: 0.3, visual: true, audio: false, haptic: false });
        } else {
          d.impacts.push({ t: this.world.time, amp: 0, visual: false, audio: false, haptic: false });
        }
      }
    }
  }

  /** Emergence: player toggles the fan / strikes the brazier; everything else is the three rules in `stepEmerge`. */
  private updateEmergence(dt: number) {
    const e = this.world.emerge;
    if (!e) return;
    const params = this.sceneConceptParams('emergence');
    e.on = params !== null;
    e.spread = Math.max(0.5, Math.min(2, this.paramOf('emergence', 'spread', 110) / 100));
    const p = this.world.player;

    if (p.attackTimer > 0) {
      const hx = p.facing === 1 ? p.x + p.w - 2 : p.x - 44;
      if (!p.attackHitIds.has(6002) && e.switchCool <= 0 && this.overlaps(hx, p.y - 2, 46, p.h + 4, EMG_SWITCH.x, EMG_SWITCH.y, EMG_SWITCH.w, EMG_SWITCH.h)) {
        p.attackHitIds.add(6002);
        e.fanOn = !e.fanOn;
        e.switchFlash = 1;
        e.switchCool = 0.35;
        this.spawnParticles(EMG_SWITCH.x + EMG_SWITCH.w / 2, EMG_SWITCH.y + 6, e.fanOn ? '#34D399' : '#9CA3AF', 8, 130);
        if (this.playAudio) soundEngine.playJump(e.fanOn ? 2.2 : 1.1, 0.18);
      }
      if (!p.attackHitIds.has(6001) && this.overlaps(hx, p.y - 2, 46, p.h + 4, EMG_BRAZIER.x, EMG_BRAZIER.y, EMG_BRAZIER.w, EMG_BRAZIER.h)) {
        p.attackHitIds.add(6001);
        e.brazierFlash = 1;
        const bx = EMG_BRAZIER.x + EMG_BRAZIER.w / 2;
        if (e.on) {
          // The strike flings a burst of hot sparks up into the airstream
          for (let i = 0; i < 18; i++) launchEmber(e, bx + (this.rng() - 0.5) * 16, EMG_BRAZIER.y, this.rng, 70 + this.rng() * 170);
          this.spawnParticles(bx, EMG_BRAZIER.y, '#FFB347', 14, 240);
        } else {
          this.spawnParticles(bx, EMG_BRAZIER.y, '#FFB347', 4, 90);
        }
        if (this.playAudio) soundEngine.playHit(1.6, 0.3, false);
      }
    }

    const ev = stepEmerge(e, dt, this.rng);
    for (const q of ev.ignited) {
      this.spawnParticles(q.x + q.w / 2, q.y + q.h / 2, '#FF9F43', 8, 140);
      if (this.playAudio) playIgnite();
    }
    for (const q of ev.blasted) {
      const cx = q.x + q.w / 2;
      const cy = q.y + q.h / 2;
      this.spawnParticles(cx, cy, '#FFB347', 36, 440);
      this.spawnParticles(cx, cy, '#FF3366', 18, 300);
      this.spawnParticles(cx, cy, '#FFFFFF', 8, 520);
      if (this.playAudio) playBlast(0.8);
      const gate = this.scene.platforms.find((pl) => pl.role === 'gate');
      if (gate && gate.x >= 0) {
        const nx = Math.max(gate.x, Math.min(cx, gate.x + gate.w));
        const ny = Math.max(gate.y, Math.min(cy, gate.y + gate.h));
        if (Math.hypot(nx - cx, ny - cy) <= 170) {
          this.spawnParticles(gate.x + gate.w / 2, gate.y + gate.h / 2, '#C9B79C', 26, 300);
          gate.homeX = gate.x;
          gate.x = -5000; // parked off-world: collisions skip it
          e.gateOpen = true;
        }
      }
      const dx = p.x + p.w / 2 - cx;
      const dy = p.y + p.h / 2 - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < 150) {
        p.vx += Math.sign(dx || 1) * 520 * (1 - dist / 150);
        p.vy = Math.min(p.vy, -280 * (1 - dist / 150));
        p.grounded = false;
      }
    }
  }

  /** Meaningful Choice: refreshes the effective stats (and number-key equips) at the top of the tick. */
  private refreshChoice() {
    const c = this.world.choice;
    if (!c) return;
    const params = this.sceneConceptParams('meaningful-choice');
    c.on = params !== null;
    c.contrast = params ? Math.max(0, Math.min(1, (params.contrast ?? 100) / 100)) : 0;
    if (choiceKeySeq !== this.seenChoiceSeq) {
      this.seenChoiceSeq = choiceKeySeq;
      const sh = CHOICE_SHRINES.find((s) => s.key === choiceKeyLast);
      if (sh) this.equipShrine(sh.id);
    }
    const raw = c.build ? CHOICE_BUILDS[c.build] : null;
    c.speed = raw ? choiceStat(raw.speed, c.contrast) : 1;
    c.jump = raw ? choiceStat(raw.jump, c.contrast) : 1;
    c.smash = raw ? choiceStat(raw.smash, c.contrast) : 1;
  }

  private equipShrine(id: ChoiceBuild) {
    const c = this.world.choice;
    if (!c || c.build === id) return;
    c.build = id;
    c.equips += 1;
    c.flash = 1;
    const sh = CHOICE_SHRINES.find((s) => s.id === id);
    if (sh) {
      this.fountain(sh.x, 392, sh.color, 16, 0.8);
      if (this.playAudio) soundEngine.playJump(1 + sh.key * 0.28, 0.22);
    }
    this.refreshChoice();
  }

  private updateChoice(dt: number) {
    const c = this.world.choice;
    if (!c) return;
    const p = this.world.player;
    const cx = p.x + p.w / 2;
    c.flash = Math.max(0, c.flash - dt * 2.4);
    c.toastTimer = Math.max(0, c.toastTimer - dt);

    // Shrines: strike = instant equip, a slow walk-over (≥ 0.3 s) = equip
    let dwellIdx = -1;
    for (let i = 0; i < CHOICE_SHRINES.length; i++) {
      const sh = CHOICE_SHRINES[i];
      if (p.attackTimer > 0 && !p.attackHitIds.has(7000 + i)) {
        const hx = p.facing === 1 ? p.x + p.w - 2 : p.x - 44;
        if (this.overlaps(hx, p.y - 2, 46, p.h + 4, sh.x - 26, 370, 52, 50)) {
          p.attackHitIds.add(7000 + i);
          this.equipShrine(sh.id);
        }
      }
      if (p.grounded && Math.abs(cx - sh.x) < 24 && Math.abs(p.vx) < 70) dwellIdx = i;
    }
    if (dwellIdx >= 0 && dwellIdx === c.dwellIdx) {
      c.dwell += dt;
      if (c.dwell >= 0.3) this.equipShrine(CHOICE_SHRINES[dwellIdx].id);
    } else {
      c.dwell = 0;
    }
    c.dwellIdx = dwellIdx;

    // Stone wall: damage per strike is the Smash stat. 0 smash = a dead clank.
    const plats = this.scene.platforms;
    if (p.attackTimer > 0) {
      const hx = p.facing === 1 ? p.x + p.w - 2 : p.x - 44;
      for (let i = 0; i < plats.length; i++) {
        const b = plats[i];
        if (b.role !== 'stone' || b.x < 0 || p.attackHitIds.has(7100 + i)) continue;
        if (!this.overlaps(hx, p.y - 2, 46, p.h + 4, b.x, b.y, b.w, b.h)) continue;
        p.attackHitIds.add(7100 + i);
        b.hitFlash = 0.16;
        const bx = b.x + (p.facing === 1 ? 0 : b.w);
        if (c.smash <= 0.01) {
          c.clanks += 1;
          this.spawnParticles(bx, p.y + 14, '#FFE9A8', 5, 130);
          p.vx = -p.facing * 140;
          if (this.playAudio) soundEngine.playHit(2.6, 0.22, false);
          continue;
        }
        b.hp = (b.hp ?? 3) - c.smash;
        c.smashes += 1;
        const broke = (b.hp ?? 0) <= 0.001;
        this.spawnParticles(b.x + b.w / 2, b.y + b.h / 2, broke ? '#A89A86' : '#C9B79C', broke ? 26 : 6 + Math.round(c.smash * 4), broke ? 320 : 170 + c.smash * 30);
        if (this.playAudio) {
          soundEngine.playHit(broke ? 0.6 : 0.9, 0.5, broke);
          if (c.smash > 1.5) playThump(105, 0.5);
        }
        if (broke) {
          b.homeX = b.x;
          b.x = -5000;
          b.respawn = 9;
        }
      }
    }
    for (const b of plats) {
      if (b.role === 'stone' && b.x < 0 && b.homeX !== undefined) {
        b.respawn = (b.respawn ?? 0) - dt;
        if (b.respawn <= 0 && !this.overlaps(p.x, p.y, p.w, p.h, b.homeX, b.y, b.w, b.h)) {
          b.x = b.homeX;
          b.hp = b.maxHp;
        }
      }
    }

    // Which route are we riding? (highest lane stood on this attempt)
    if (p.grounded) {
      const feet = p.y + p.h;
      if (Math.abs(feet - 330) < 3 && cx > 560 && cx < 1700) c.visited.MID = true;
      if (Math.abs(feet - 194) < 3 || Math.abs(feet - 262) < 3) c.visited.SKY = true;
    }
    if (c.resetTimer > 0) {
      c.resetTimer -= dt;
      if (c.resetTimer <= 0) {
        this.respawnPlayer(false);
        for (const b of plats) {
          if (b.role === 'stone') {
            if (b.x < 0 && b.homeX !== undefined) b.x = b.homeX;
            b.hp = b.maxHp;
          }
        }
      }
    } else if (p.grounded && cx >= CHOICE_EXIT_X) {
      const route = c.visited.SKY ? 'SKY' : c.visited.MID ? 'MID' : 'GROUND';
      c.clears[route] += 1;
      c.toast = `ROUTE CLEARED · ${route}`;
      c.toastTimer = 1.8;
      c.resetTimer = 1.8;
      this.fountain(cx, p.y, '#FDE68A', 22, 0.9);
      if (this.playAudio) playFanfare(5);
    }
  }

  // ───────────────────────── Wave 10 study scenes ─────────────────────────

  /** Root Motion: foot poses, ground-anchor pins and foot-slip measurement after the capsule has moved. */
  private updateRootMotion(dt: number) {
    const rm = this.world.rootMotion;
    if (!rm) return;
    const p = this.world.player;
    rmPost(rm, { dt, cx: p.x + p.w / 2, facing: p.facing, grounded: p.grounded, vx: p.vx });
  }

  /** Haptics & Rumble: footsteps, landings, strikes and the spring each fire a surface-specific dual-motor envelope (ON) or one flat buzz (OFF). */
  private updateHaptics(dt: number) {
    const h = this.world.haptics;
    if (!h) return;
    const params = this.sceneConceptParams('haptics-rumble');
    h.on = params !== null;
    h.gain = params ? Math.max(0, Math.min(2, (params.gain ?? 100) / 100)) : 1;
    const p = this.world.player;
    const cx = p.x + p.w / 2;
    const now = this.world.time;
    h.surface = hapSurfaceAt(cx, !p.grounded);
    const groundSurface = hapSurfaceAt(cx, false);
    const fire = (kind: 'step' | 'land' | 'strike' | 'whiff' | 'spring', strength: number, surface = groundSurface) => {
      const r = hapFire(h, kind, surface, strength, now, this.rng);
      if (this.playAudio && h.on && h.gain > 0.02) {
        playHapticBuzz(r.low, r.high, 0.1 + 0.2 * Math.max(r.low, r.high));
        if (now - h.lastVibrate > 0.07) {
          h.lastVibrate = now;
          vibrateDevice(20 + 60 * r.low + 30 * r.high);
        }
      }
    };

    if (this.hapLandVy > 0) {
      if (this.hapLandVy > 220) fire('land', (this.hapLandVy - 220) / 700);
      this.hapLandVy = 0;
      h.stepDist = 0;
    }
    if (this.hapSpring) {
      this.hapSpring = false;
      fire('spring', 1, 'SPRING');
    }
    if (p.grounded && Math.abs(p.vx) > 40) {
      h.stepDist += Math.abs(p.vx) * dt;
      if (h.stepDist >= 40) {
        h.stepDist -= 40;
        h.stepFoot = h.stepFoot === 0 ? 1 : 0;
        fire('step', 0.5);
      }
    } else if (p.grounded) {
      h.stepDist = 0;
    }
    if (p.attackTimer > 0 && h.prevAtk <= 0) {
      this.hapStruck = p.attackHitIds.has(999);
      if (this.hapStruck) fire('strike', 1);
      else fire('whiff', 0.3);
    } else if (p.attackTimer > 0 && !this.hapStruck && p.attackHitIds.has(999)) {
      this.hapStruck = true;
      fire('strike', 1);
    }
    h.prevAtk = p.attackTimer;
    hapStep(h, now, dt);
  }

  /** Pad boost (lingering) × sticky-ground slowdown for the Mastery Curve course. 1 elsewhere. */
  private masteryMult(dt: number): number {
    const m = this.world.mastery;
    if (!m) return 1;
    const params = this.sceneConceptParams('mastery-curve');
    m.on = params !== null;
    m.reward = Math.max(0.5, Math.min(1.5, this.paramOf('mastery-curve', 'reward', 100) / 100));
    const p = this.world.player;
    const cx = p.x + p.w / 2;
    const feet = p.y + p.h;
    let onPad = false;
    if (p.grounded) {
      for (const pad of MC_PADS) {
        if (cx >= pad.x && cx <= pad.x + pad.w && Math.abs(feet - (pad.y + pad.h)) < 4) onPad = true;
      }
    }
    m.onPad = onPad && m.on;
    if (!m.on) m.boost = 1;
    else if (m.onPad) m.boost = Math.max(m.boost, 1 + 0.8 * m.reward);
    else m.boost = 1 + (m.boost - 1) * Math.exp(-dt / MC_BOOST_TAU);
    m.inMud = p.grounded && Math.abs(feet - MC_FLOOR_Y) < 4 && MC_MUD.some((z) => cx >= z.x0 && cx <= z.x1);
    return m.boost * (m.inMud ? MC_MUD_MULT : 1);
  }

  /** Mastery Curve: seals / opens the upper decks, runs the split timer, medals and the best-split pace reference. */
  private updateMastery(dt: number) {
    const m = this.world.mastery;
    if (!m) return;
    const p = this.world.player;
    const cx = p.x + p.w / 2;
    const feet = p.y + p.h;
    m.flash = Math.max(0, m.flash - dt * 1.8);
    // Switching the ceiling open/closed invalidates old splits (different course)
    if (this.mastWasOn !== null && this.mastWasOn !== m.on) {
      m.best = null;
      m.bestPath = null;
      m.bestMedal = 'NONE';
      m.phase = 'ready';
      m.t = 0;
      m.pace = null;
      m.resetTimer = 0;
    }
    this.mastWasOn = m.on;
    for (const b of this.scene.platforms) {
      if (b.role !== 'shortcut') continue;
      if (!m.on && b.x >= 0) {
        b.homeX = b.x;
        b.x = -5000;
      } else if (m.on && b.x < 0 && b.homeX !== undefined) {
        b.x = b.homeX;
      }
    }
    const reward = m.on ? m.reward : 1;
    if (p.grounded && m.on) {
      for (const b of this.scene.platforms) {
        if (b.role === 'shortcut' && b.x >= 0 && Math.abs(feet - b.y) < 3 && cx > b.x && cx < b.x + b.w) m.usedDeck = true;
      }
    }
    if (m.phase === 'ready' && cx >= MC_START_X) {
      m.phase = 'running';
      m.t = 0;
      m.path = [];
      m.pace = null;
      m.usedDeck = false;
      m.medal = 'NONE';
    } else if (m.phase === 'running') {
      m.t += dt;
      if (cx < MC_START_X - 70) {
        m.phase = 'ready';
        m.t = 0;
        m.pace = null;
      } else {
        const idx = Math.max(0, Math.floor((cx - MC_START_X) / MC_CHECKPOINT_PX));
        while (m.path.length <= idx) m.path.push(m.t);
        const ref = m.bestPath ? m.bestPath[Math.min(idx, m.bestPath.length - 1)] : masteryParTime(cx, reward);
        m.pace = m.t - ref;
        m.paceVsBest = !!m.bestPath;
        if (cx >= MC_FINISH_X) {
          m.phase = 'finished';
          m.last = m.t;
          m.medal = masteryMedalFor(m.t, reward);
          m.runs += 1;
          m.flash = 1;
          m.resetTimer = 2.8;
          if (m.best === null || m.t < m.best) {
            m.best = m.t;
            m.bestPath = m.path.slice();
            m.bestMedal = m.medal;
          }
          this.fountain(cx, p.y, m.medal === 'GOLD' ? '#FDE68A' : m.medal === 'SILVER' ? '#E5E7EB' : '#D6894F', 24, 0.9);
          if (this.playAudio) playFanfare(m.medal === 'GOLD' ? 5 : m.medal === 'SILVER' ? 4 : m.medal === 'BRONZE' ? 3 : 1);
        }
      }
    } else if (m.phase === 'finished') {
      m.resetTimer -= dt;
      if (m.resetTimer <= 0) {
        m.phase = 'ready';
        m.t = 0;
        m.pace = null;
        this.respawnPlayer(false);
      }
    }
  }


  // ───────────────────────── Wave 11 study scenes ─────────────────────────

  /** Motion Matching: pose search + inertialization (ON) or the canned state machine (OFF). */
  private updateMotionMatch(dt: number) {
    const mm = this.world.motion;
    if (!mm) return;
    const p = this.world.player;
    stepMotionMatch(mm, {
      dt,
      time: this.world.time,
      vx: p.vx,
      dir: this.world.moveDir,
      grounded: p.grounded,
      on: this.sceneConceptParams('motion-matching') !== null,
      weight: Math.max(0, Math.min(2, this.paramOf('motion-matching', 'weight', 100) / 100)),
    });
  }

  /** Adaptive Triggers: held-pull trigger physics, recoil, bolts and the three targets. */
  private updateTrigger(dt: number) {
    const tr = this.world.trigger;
    if (!tr) return;
    const p = this.world.player;
    if (weaponSeq !== this.seenWeaponSeq) {
      this.seenWeaponSeq = weaponSeq;
      const idx = weaponLast === -1 ? (TRIG_WEAPONS.indexOf(tr.weapon) + 1) % TRIG_WEAPONS.length : weaponLast - 1;
      tr.weapon = TRIG_WEAPONS[Math.max(0, Math.min(TRIG_WEAPONS.length - 1, idx))];
      tr.armed = tr.travel < 0.15;
    }
    const held = heldKeys.has('KeyJ') || heldKeys.has('KeyZ') || heldKeys.has('Enter') || this.world.pointer.down;
    const on = this.sceneConceptParams('adaptive-triggers') !== null;
    const r = stepTrigger(tr, {
      dt,
      held,
      on,
      wall: Math.max(0.2, Math.min(1, this.paramOf('adaptive-triggers', 'wall', 75) / 100)),
      mx: p.x + p.w / 2 + p.facing * 22,
      my: p.y + 14,
      facing: p.facing,
    });
    if (r.fired) {
      const heavy = tr.weapon === 'RIFLE';
      if (r.dry) {
        if (this.playAudio) soundEngine.playHit(0.6, 0.2, false);
      } else {
        if (on) p.vx -= p.facing * (heavy ? 260 : 120);
        this.spawnParticles(p.x + p.w / 2 + p.facing * 24, p.y + 14, heavy ? '#38D9E8' : '#FDE68A', heavy ? 10 : 5, heavy ? 260 : 150);
        if (this.playAudio) {
          if (on) playThump(heavy ? 62 : 110, heavy ? 0.5 : 0.32, heavy ? 0.34 : 0.22);
          soundEngine.playSwing(heavy ? 0.7 : 1.5, on ? 0.55 : 0.3);
        }
      }
    }
    for (const h of r.hits) {
      this.fountain(h.x, h.y, '#FF3366', 12, 0.7);
      if (this.playAudio) soundEngine.playHit(1.3, 0.55, true);
    }
  }

  /** Turn Curves: stick → angular velocity through the sensitivity curve, then the beam / target tests. */
  private updateTurn(dt: number, input: SimInput) {
    const tn = this.world.turn;
    if (!tn) return;
    const ptr = this.world.pointer;
    const r = stepTurn(tn, {
      dt,
      time: this.world.time,
      on: this.sceneConceptParams('turn-rate-sensitivity-curves') !== null,
      base: Math.max(0.4, Math.min(1.6, this.paramOf('turn-rate-sensitivity-curves', 'base', 100) / 100)),
      exp: Math.max(1, Math.min(3.5, this.paramOf('turn-rate-sensitivity-curves', 'exp', 2.3))),
      keyL: input.left,
      keyR: input.right,
      fast: input.jumpHeld,
      slow: heldKeys.has('KeyS') || heldKeys.has('ArrowDown'),
      pointerActive: ptr.active,
      pointerX: ptr.x,
      fire: input.attackJustPressed,
      rng: this.rng,
    });
    if (r.fired && this.playAudio) soundEngine.playSwing(r.hit ? 1.9 : 1.1, 0.35);
    if (r.hit) {
      for (const t of tn.targets) {
        if (t.flash > 0.99) {
          this.fountain(TURN_PIVOT.x + Math.cos(t.ang) * t.R, TURN_PIVOT.y + Math.sin(t.ang) * t.R, '#FDE68A', 10, 0.6);
        }
      }
      if (this.playAudio) soundEngine.playHit(1.5, 0.5, true);
    }
  }

  /** Difficulty Pacing: hazard thinning by intensity, spike / drone collisions, stage checkpoints and the finish flag. */
  private updatePacing(dt: number) {
    const pc = this.world.pacing;
    if (!pc) return;
    const p = this.world.player;
    const cx = p.x + p.w / 2;
    const on = this.sceneConceptParams('difficulty-curve-pacing') !== null;
    const contrast = Math.max(0, Math.min(1, this.paramOf('difficulty-curve-pacing', 'contrast', 100) / 100));
    stepPaceHazards(pc, { dt, time: this.world.time, cx, on, contrast });
    pc.flash = Math.max(0, pc.flash - dt * 1.8);
    pc.deathFlash = Math.max(0, pc.deathFlash - dt * 2.2);
    if (pc.phase === 'cleared') {
      pc.resetTimer -= dt;
      if (pc.resetTimer <= 0) {
        pc.phase = 'run';
        pc.checkpoint = PACE_START_X;
        pc.streak = 0;
        pc.stageDeaths = 0;
        p.x = this.scene.spawnX;
        p.y = this.scene.spawnY;
        p.vx = 0;
        p.vy = 0;
        p.grounded = false;
      }
      return;
    }
    pc.streak += dt;
    const st = PACE_STAGES[pc.stage];
    if (cx >= st.x0 + 40 && st.x0 > pc.checkpoint) {
      pc.checkpoint = st.x0;
      pc.stageDeaths = 0;
      pc.flash = 0.7;
      if (this.playAudio) soundEngine.playJump(1.6, 0.12);
    }
    const hx0 = p.x + 4;
    const hx1 = p.x + p.w - 4;
    const hy0 = p.y + 4;
    const hy1 = p.y + p.h;
    let dead = false;
    for (const h of pc.hazards) {
      if (h.alpha < 0.7) continue;
      if (h.x > hx1 + 40 || h.x + h.w < hx0 - 40) continue;
      if (h.kind === 'spike') {
        if (hx1 > h.x + 4 && hx0 < h.x + h.w - 4 && hy1 > PACE_FLOOR_Y - 22) dead = true;
      } else {
        const dx = h.x + 11;
        const dy = paceDroneY(h, this.world.time);
        const nx = Math.max(hx0, Math.min(dx, hx1));
        const ny = Math.max(hy0, Math.min(dy, hy1));
        if (Math.hypot(nx - dx, ny - dy) < PACE_DRONE_R) dead = true;
      }
      if (dead) break;
    }
    if (dead) {
      pc.deaths += 1;
      pc.stageDeaths += 1;
      pc.deathFlash = 1;
      pc.streak = 0;
      this.spawnParticles(cx, p.y + p.h / 2, '#FF3366', 14, 240);
      if (this.playAudio) soundEngine.playHit(0.7, 0.5, true);
      p.x = pc.checkpoint <= PACE_START_X ? this.scene.spawnX : pc.checkpoint + 20;
      p.y = this.scene.spawnY;
      p.vx = 0;
      p.vy = 0;
      p.grounded = false;
      return;
    }
    if (cx >= PACE_FINISH_X) {
      pc.clears += 1;
      pc.phase = 'cleared';
      pc.resetTimer = 2.4;
      pc.flash = 1;
      pc.best = Math.max(pc.best, pc.clears);
      this.fountain(cx, p.y, on ? '#FDE68A' : '#9CA3AF', 26, 0.9);
      if (this.playAudio) playFanfare(on ? 5 : 3);
    }
  }

  /** Systemic Design: crate push / strike, conductivity propagation (coil → crate → puddle → receiver), the powered gate and puddle zaps. */
  private updateSystemic(dt: number) {
    const sy = this.world.systemic;
    if (!sy) return;
    const p = this.world.player;
    const on = this.sceneConceptParams('systemic-design') !== null;
    const range = this.paramOf('systemic-design', 'range', 85);
    const gate = this.scene.platforms.find((pl) => pl.role === 'gate');
    const ev = stepSystemic(sy, { dt, on, range, p, gate });
    if (ev.struck) {
      this.spawnParticles(sy.crateX + 19, SYS_FLOOR_Y - 19, '#C9D1DA', 9, 190);
      if (this.playAudio) soundEngine.playHit(1.3, 0.5, false);
    }
    if (ev.newlyCharged) {
      this.spawnParticles(sy.crateX + 19, SYS_FLOOR_Y - 19, '#FDE68A', 12, 220);
      if (this.playAudio) soundEngine.playJump(2.2, 0.1);
    }
    if (ev.zapped) {
      this.spawnParticles(p.x + p.w / 2, p.y + p.h, '#7DD3FC', 18, 280);
      if (this.playAudio) soundEngine.playHit(1.9, 0.5, true);
    }
    if (ev.opened) {
      this.spawnParticles(SYS_GATE_HOME.x + SYS_GATE_HOME.w / 2, 330, '#34D399', 18, 220);
      this.emit('gateOpened', { x: SYS_GATE_HOME.x + SYS_GATE_HOME.w / 2, y: 330 });
      if (this.playAudio) playFanfare(3);
    }
    if (ev.goal) {
      this.fountain(p.x + p.w / 2, p.y, '#FDE68A', 22, 0.9);
      if (this.playAudio) playFanfare(on ? 5 : 3);
    }
  }

  /** Sandbox Toybox: crates, trampoline, spring bumper and chime bell (zero fail states). */
  private updateToybox(dt: number) {
    const tb = this.world.toybox;
    if (!tb) return;
    const p = this.world.player;
    const on = this.sceneConceptParams('sandbox-toybox') !== null;
    const k = Math.max(0.5, Math.min(1.8, this.paramOf('sandbox-toybox', 'elasticity', 110) / 100));
    const prevCarry = this.toyCarry;
    const r = stepToybox(tb, { dt, on, k, p, time: this.world.time });
    if (r.carryVx !== null) this.toyCarry = { vx: r.carryVx, t: 1.1 };
    else if (prevCarry) this.toyCarry = prevCarry;
    // The cannon-style launch keeps its horizontal speed while airborne (the hero's own air drag would otherwise eat it)
    if (this.toyCarry) {
      this.toyCarry.t -= dt;
      if (this.toyCarry.t <= 0 || p.grounded) this.toyCarry = null;
      else p.vx = this.toyCarry.vx;
    }
    for (const e of r.events) {
      const col = e.kind === 'chime' ? '#FDE68A' : e.kind === 'tramp' ? '#34D399' : e.kind === 'bumper' ? '#FF6B4A' : '#E8C492';
      this.spawnParticles(e.x, e.y, col, e.kind === 'clack' ? 4 : e.kind === 'chime' ? 18 : 10, 150 + 90 * e.power);
      if (!this.playAudio) continue;
      if (e.kind === 'chime') soundEngine.playJump(2.6 + this.rng() * 0.8, 0.14);
      else if (e.kind === 'tramp' || e.kind === 'bumper') soundEngine.playJump(1.2 + 0.4 * e.power, 0.14);
      else if (e.kind === 'clack') soundEngine.playHit(1.5, 0.22 * Math.min(1, e.power), false);
      else soundEngine.playHit(1.1, 0.4, false);
    }
  }

  /** Environmental Storytelling: walking past a vignette registers it as discovered. */
  private updateStory(dt: number) {
    const st = this.world.story;
    if (!st) return;
    const p = this.world.player;
    const on = this.sceneConceptParams('environmental-storytelling') !== null;
    const detail = Math.max(0, Math.min(1, this.paramOf('environmental-storytelling', 'detail', 100) / 100));
    const found = stepStory(st, { dt, on, detail, cx: p.x + p.w / 2 });
    for (const id of found) {
      const b = STORY_BEATS[id - 1];
      this.spawnParticles(b.x, b.y, '#FDE68A', 8, 110);
      if (this.playAudio) soundEngine.playJump(1.5 + id * 0.12, 0.07);
    }
  }

  /** Ambient Life: startled birds, drifting fireflies and swaying lanterns. */
  private updateAmbient(dt: number) {
    const am = this.world.ambient;
    if (!am) return;
    const on = this.sceneConceptParams('ambient-life') !== null;
    const density = Math.max(0, Math.min(2, this.paramOf('ambient-life', 'density', 100) / 100));
    const r = stepAmbient(am, { dt, time: this.world.time, on, density, p: this.world.player });
    if (r.startles.length > 0 && this.playAudio) soundEngine.playJump(3.2, 0.05);
  }

  /** Golden Path: route alignment, branch tracking and the exit (the cavern resets a moment after you reach it). */
  private updateGolden(dt: number) {
    const g = this.world.golden;
    if (!g) return;
    const p = this.world.player;
    const on = this.sceneConceptParams('golden-path') !== null;
    const contrast = Math.max(0, Math.min(1, this.paramOf('golden-path', 'contrast', 100) / 100));
    const r = stepGolden(g, { dt, on, contrast, p });
    if (r.goal) {
      this.fountain(GOLD_EXIT.x + GOLD_EXIT.w / 2, GOLD_EXIT.y + 20, '#FDE68A', 26, 1);
      if (this.playAudio) playFanfare(on ? 5 : 3);
    }
    if (g.reached) {
      g.resetTimer -= dt;
      if (g.resetTimer <= 0) {
        g.reached = false;
        g.onPathT = 0;
        g.totalT = 0;
        p.x = this.scene.spawnX;
        p.y = this.scene.spawnY;
        p.vx = 0;
        p.vy = 0;
        p.grounded = false;
      }
    }
  }

  /** Breadcrumbing: spark pickups along the ideal jump arcs + arc-match scoring. */
  private updateCrumbs(dt: number) {
    const cr = this.world.crumbs;
    if (!cr) return;
    const p = this.world.player;
    const on = this.sceneConceptParams('breadcrumbing') !== null;
    const density = Math.max(0, Math.min(1, this.paramOf('breadcrumbing', 'density', 100) / 100));
    const r = stepCrumbs(cr, { dt, time: this.world.time, on, density, p });
    for (const g of r.grabbed) {
      this.spawnParticles(g.x, g.y, '#FDE68A', 5, 110);
      if (this.playAudio) soundEngine.playJump(1.5 + 0.12 * Math.min(8, g.combo), 0.05);
    }
    if (r.summit) {
      this.fountain(p.x + p.w / 2, p.y, '#FDE68A', 22, 0.9);
      if (this.playAudio) playFanfare(on ? 5 : 3);
    }
  }

  /** Landmarks: spire size from true distance + the live eye → beacon sightline test. */
  private updateLandmark() {
    const lm = this.world.landmark;
    if (!lm) return;
    const on = this.sceneConceptParams('weenies-landmarks-navigation-magnets') !== null;
    const scale = Math.max(0.4, Math.min(1.6, this.paramOf('weenies-landmarks-navigation-magnets', 'scale', 110) / 100));
    stepLandmark(lm, { on, scale, p: this.world.player, camX: this.world.camera.x, viewW: this.world.viewW });
  }

  /** Teach by Doing: pit depth / hazard width follow Scaffolding Pacing, crystals stay shattered, checkpoints, beat mastery. */
  private updateTeach(dt: number) {
    const tc = this.world.teach;
    if (!tc) return;
    const p = this.world.player;
    const on = this.sceneConceptParams('teach-by-doing') !== null;
    const sc = Math.max(0, Math.min(1, this.paramOf('teach-by-doing', 'pacing', 100) / 100));
    const eff = on ? sc : 0;
    const plats = this.scene.platforms;
    const pit = plats.find((pl) => pl.w === TEACH_PIT.w && pl.kind === 'solid' && (pl.x === TEACH_PIT.x || pl.homeX === TEACH_PIT.x));
    if (pit) {
      if (eff < 0.3) {
        if (pit.x >= 0) {
          pit.homeX = pit.x;
          pit.x = -5000;
        }
      } else {
        pit.x = TEACH_PIT.x;
        pit.homeX = TEACH_PIT.x;
        pit.y = 420 + Math.round(100 - 56 * ((eff - 0.3) / 0.7));
      }
    }
    const crystals = plats.filter((pl) => pl.role === 'barrier');
    const cx = p.x + p.w / 2;
    const feet = p.y + p.h;
    const broken = crystals.map((b) => b.x < 0);
    crystals.forEach((b, i) => {
      if (b.x >= 0) return;
      b.respawn = cx > (i === 0 ? 740 : 1160) ? 999 : Math.min(b.respawn ?? 0, 0.05);
    });
    const r = stepTeach(tc, {
      dt,
      on,
      scaffoldParam: sc,
      cx,
      feet,
      grounded: p.grounded,
      crystal2Broken: broken[0] ?? false,
      crystal3Broken: broken[1] ?? false,
    });
    if (r.mastered > 0) {
      this.fountain(cx, feet, '#34D399', 16, 0.8);
      if (this.playAudio) playFanfare(2 + r.mastered);
    }
    // Hazard + fall → back to the beat's own checkpoint (never the very start)
    const hit =
      cx > tc.hazX0 - 10 &&
      cx < tc.hazX0 + tc.hazW + 10 &&
      feet > 400 &&
      p.x + 6 < tc.hazX0 + tc.hazW &&
      p.x + p.w - 6 > tc.hazX0;
    if (hit || p.y > 520) {
      this.spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#FF3366', 12, 220);
      p.x = tc.checkpoint - p.w / 2;
      p.y = 330;
      p.vx = 0;
      p.vy = 0;
      p.grounded = false;
      tc.deaths += 1;
      tc.flash = 1;
      if (this.playAudio) soundEngine.playHit(0.9, 0.35, false);
    }
  }

  /** Diegetic UI: stamina pips (strike / air-dash cost), overcharge meter + shock, eye-travel measurement. */
  private updateDiegetic(dt: number, input: SimInput) {
    const dg = this.world.diegetic;
    if (!dg) return;
    const p = this.world.player;
    const on = this.sceneConceptParams('diegetic-ui') !== null;
    dg.on = on;
    dg.glow = Math.max(0.2, Math.min(1.5, this.paramOf('diegetic-ui', 'glow', 100) / 100));
    dg.dashCd = Math.max(0, dg.dashCd - dt);
    dg.shockT = Math.max(0, dg.shockT - dt * 1.6);
    dg.regenFlash = Math.max(0, dg.regenFlash - dt * 2.5);
    if (dg.pips < DIEG_MAX_PIPS) {
      const before = Math.floor(dg.pips);
      dg.pips = Math.min(DIEG_MAX_PIPS, dg.pips + dt / DIEG_REGEN_S);
      if (Math.floor(dg.pips) > before) dg.regenFlash = 1;
    }
    // Strike: costs one pip, or unleashes the shock when the overcharge is full
    if (p.attackTimer > 0 && dg.prevAtk <= 0) {
      dg.strikes += 1;
      if (dg.overcharge >= 1) {
        dg.overcharge = 0;
        dg.shocks += 1;
        dg.shockT = 1;
        dg.pips = Math.min(DIEG_MAX_PIPS, dg.pips + 2);
        this.spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#38D9E8', 22, 320);
        const d = this.world.dummy;
        if (d && Math.abs(d.x + d.w / 2 - (p.x + p.w / 2)) < 190) {
          d.hitFlash = 0.2;
          d.tiltVel = p.facing * 16;
          d.hitCount += 1;
        }
        if (this.playAudio) soundEngine.playHit(1.7, 0.5, true);
      } else if (dg.pips >= 1) dg.pips -= 1;
      else dg.dry += 1;
    }
    dg.prevAtk = p.attackTimer;
    const hc = this.world.dummy?.hitCount ?? 0;
    if (hc > dg.dummyHits) {
      dg.overcharge = Math.min(1, dg.overcharge + 0.34 * (hc - dg.dummyHits));
      dg.dummyHits = hc;
    }
    // Air-dash: a second Jump press while airborne spends a pip
    if (input.jumpJustPressed && !p.grounded && !p.wasGrounded && dg.pips >= 1 && dg.dashCd <= 0 && dg.dashT <= 0) {
      dg.pips -= 1;
      dg.dashT = 0.2;
      dg.dashVx = p.facing * 540;
      dg.dashCd = 0.35;
      dg.dashes += 1;
      p.vy = -40;
      this.spawnParticles(p.x + p.w / 2 - p.facing * 10, p.y + p.h / 2, '#38D9E8', 10, 180);
      if (this.playAudio) soundEngine.playSwing(1.6, 0.3);
    }
    if (dg.dashT > 0) {
      dg.dashT -= dt;
      if (p.grounded) dg.dashT = 0;
      else p.vx = dg.dashVx;
    }
    dg.eyeTravel = on ? 0 : dieEyeShift(p, this.world.camera.x, this.world.camera.y);
  }


  /** Player Agency: seals scale with Route Openness, route choice is read off the wall crossing, the vault resets after a clear. */
  private updateAgency(dt: number) {
    const ag = this.world.agency;
    if (!ag) return;
    const p = this.world.player;
    const on = this.sceneConceptParams('player-agency') !== null;
    const open = this.paramOf('player-agency', 'openness', 100) / 100;
    const r = stepAgency(ag, { dt, on, openness: open, p, plats: this.scene.platforms });
    if (r.cleared) {
      this.fountain(p.x + p.w / 2, p.y, '#FDE68A', 26, 1);
      if (this.playAudio) playFanfare(on ? 5 : 3);
    }
    if (ag.cleared) {
      ag.resetTimer -= dt;
      if (ag.resetTimer <= 0) {
        ag.cleared = false;
        ag.chosen = 'NONE';
        ag.prevCx = 0;
        p.x = this.scene.spawnX;
        p.y = this.scene.spawnY;
        p.vx = 0;
        p.vy = 0;
        p.grounded = false;
      }
    }
  }

  /** Player Expression: classifies each performed move, feeds the variety ring buffer, targets / rings / trail. */
  private updateExpression(dt: number, input: SimInput) {
    const ex = this.world.expression;
    if (!ex) return;
    const p = this.world.player;
    const on = this.sceneConceptParams('player-expression') !== null;
    const bonus = Math.max(0, Math.min(2, this.paramOf('player-expression', 'variety', 100) / 100));
    exprTick(ex, dt, on, bonus);
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const perform = (move: ExprMove, connected: boolean) => {
      exprRegister(ex, move, connected);
      if (this.playAudio) soundEngine.playJump(on ? 1.2 + 0.1 * ex.unique + 0.05 * Math.min(6, ex.moves % 7) : 1.1, 0.05);
    };
    // Strike: grounded = Spin-Slash, airborne = Jump-Strike (+ target hit-test)
    const atkStart = p.attackTimer > 0 && ex.prevAtk <= 0;
    if (atkStart) {
      let connected = false;
      const hitX = p.facing === 1 ? p.x + p.w - 2 : p.x - 44;
      EXPR_TARGETS.forEach((t, i) => {
        if (ex.targetCd[i] > 0) return;
        if (this.overlaps(hitX - 14, p.y - 14, 74, p.h + 28, t.x - 16, t.y - 16, 32, 32)) {
          ex.targetCd[i] = 2.4;
          connected = true;
          this.spawnParticles(t.x, t.y, '#FF6B4A', 10, 220);
        }
      });
      if (p.grounded) ex.spinT = 0.32;
      perform(p.grounded ? 'SPIN-SLASH' : 'JUMP-STRIKE', connected);
      if (connected) {
        const pts = exprBonusPoints(ex, 50);
        if (ex.popup) ex.popup.text += ` · HIT +${pts}`;
      }
    }
    ex.prevAtk = p.attackTimer;
    // Air-Bounce: a spring-pad launch
    const sp = this.world.interactions.spring;
    if (sp > ex.prevSpring) perform('AIR-BOUNCE', false);
    ex.prevSpring = sp;
    // Rapid-Dash: a second Jump press in mid-air
    if (input.jumpJustPressed && !p.grounded && !p.wasGrounded && ex.dashCd <= 0 && ex.dashT <= 0) {
      ex.dashT = 0.18;
      ex.dashVx = p.facing * 560;
      ex.dashCd = 0.3;
      p.vy = -40;
      this.spawnParticles(cx - p.facing * 10, cy, EXPR_MOVE_COLOR['RAPID-DASH'], 10, 190);
      perform('RAPID-DASH', false);
    }
    if (ex.dashT > 0) {
      ex.dashT -= dt;
      if (p.grounded) ex.dashT = 0;
      else p.vx = ex.dashVx;
    }
    // Airborne rings
    EXPR_RINGS.forEach((r, i) => {
      if (ex.ringCd[i] > 0) return;
      if (Math.hypot(cx - r.x, cy - r.y) < 28) {
        ex.ringCd[i] = 1.8;
        const pts = exprBonusPoints(ex, 40);
        ex.popup = { text: `RING +${pts}`, color: '#FDE68A', age: 0 };
        this.spawnParticles(r.x, r.y, '#FDE68A', 8, 150);
        if (this.playAudio) soundEngine.playJump(1.8, 0.04);
      }
    });
    // Style trail: coloured squares behind the hero, brighter with rank
    if (on && ex.lastMove && ex.idle < 1.2 && (Math.abs(p.vx) > 60 || !p.grounded)) {
      ex.trail.push({ x: cx, y: cy, age: 0, color: EXPR_MOVE_COLOR[ex.lastMove] });
      if (ex.trail.length > 90) ex.trail.shift();
    }
  }

  /** POI Density: layout follows the POI Spacing slider; discovery by proximity (relics also shatter on strike). */
  private updatePoi(dt: number) {
    const po = this.world.poi;
    if (!po) return;
    const p = this.world.player;
    const on = this.sceneConceptParams('points-of-interest-density') !== null;
    const spacing = Math.max(250, Math.min(900, this.paramOf('points-of-interest-density', 'spacing', 420)));
    const atkStart = p.attackTimer > 0 && po.prevAtk <= 0;
    po.prevAtk = p.attackTimer;
    const r = stepPoi(po, { dt, on, spacing, p, camX: this.world.camera.x, viewW: this.world.viewW, atkStart, plats: this.scene.platforms });
    for (const f of r.found) {
      this.fountain(f.x, 380, '#FDE68A', 12, 0.7);
      if (this.playAudio) soundEngine.playJump(1.4 + 0.1 * (po.discovered % 5), 0.05);
    }
    for (const b of r.broke) {
      this.spawnParticles(b.x, 396, '#F472B6', 16, 260);
      if (this.playAudio) soundEngine.playHit(1.3, 0.35, true);
    }
    if (r.goal) {
      this.fountain(p.x + p.w / 2, p.y, '#FDE68A', 22, 0.9);
      if (this.playAudio) playFanfare(4);
    }
  }

  /** Collections: relic pickups, tray slots, escalating chimes, completion burst. OFF: relics vanish silently. */
  private updateCollect(dt: number) {
    const cl = this.world.collect;
    if (!cl) return;
    const p = this.world.player;
    const on = this.sceneConceptParams('collections-completionism') !== null;
    const hint = Math.max(0, Math.min(1, this.paramOf('collections-completionism', 'hint', 75) / 100));
    const r = stepCollect(cl, { dt, on, hint, p });
    if (on) {
      for (const i of r.grabbed) {
        const semis = [0, 2, 4, 5, 7, 9, 11, 12][Math.min(7, cl.collected - 1)];
        this.spawnParticles(COL_RELICS[i].x, COL_RELICS[i].y, '#FDE68A', 10, 200);
        if (this.playAudio) soundEngine.playJump(1.2 * Math.pow(2, semis / 12), 0.06);
      }
      if (r.complete) {
        this.fountain(p.x + p.w / 2, p.y, '#FDE68A', 40, 1.3);
        if (this.playAudio) playFanfare(6);
      }
    }
  }

  /** Day/Night Rhythm: clock, phase weights, night-only bridges + moon-crystals. */
  private updateRhythm(dt: number) {
    const rh = this.world.rhythm;
    if (!rh) return;
    const p = this.world.player;
    const params = this.sceneConceptParams('daily-rhythm-day-night-routines');
    const speed = Math.max(0.2, Math.min(3, this.paramOf('daily-rhythm-day-night-routines', 'speed', 100) / 100));
    const r = stepRhythm(rh, { dt, on: params !== null, speed, p, plats: this.scene.platforms });
    for (const i of r.grabbed) {
      const c = rhyCrystalPos(i);
      this.spawnParticles(c.x, c.y, '#A5B4FC', 12, 200);
      if (this.playAudio) soundEngine.playJump(1.5 + 0.12 * i, 0.05);
    }
  }

  private justJumped(input: SimInput): boolean {
    const p = this.world.player;
    return input.jumpJustPressed && p.wasGrounded && p.vy < -200;
  }

  /** Pointer position relative to the camera (world px), for on-canvas buttons. */
  private pointerRel(): { x: number; y: number; down: boolean } {
    const ptr = this.world.pointer;
    return { x: ptr.x - this.world.camera.x, y: ptr.y - this.world.camera.y, down: ptr.active && ptr.down };
  }

  /** Intrinsic vs Extrinsic Motivation: trick park (ON) vs. the grind checklist (OFF). */
  private updateMotive(dt: number, input: SimInput) {
    const m = this.world.motive;
    if (!m) return;
    const p = this.world.player;
    const id = 'intrinsic-vs-extrinsic-motivation';
    const on = this.sceneConceptParams(id) !== null;
    const richness = Math.max(0, Math.min(1, this.paramOf(id, 'richness', 100) / 100));
    const spring = this.world.interactions.spring;
    const bounced = spring > m.prevSpring;
    const r = stepMotive(m, { dt, on, richness, p, plats: this.scene.platforms, spring, jumped: this.justJumped(input) && !bounced, struck: input.attackJustPressed });
    if (r.landed) {
      this.spawnParticles(p.x + p.w / 2, p.y + p.h, '#FDE68A', 10, 180);
      if (this.playAudio) soundEngine.playJump(1.3 + Math.min(8, m.chain) * 0.08, 0.05);
    }
    for (const i of r.rings) {
      this.spawnParticles(IM_RINGS[i].x, IM_RINGS[i].y, '#FDE68A', 12, 200);
      if (this.playAudio) soundEngine.playJump(1.5 + 0.1 * (m.chain % 6), 0.05);
    }
    if (r.task && this.playAudio) soundEngine.playJump(0.9, 0.04);
  }

  /** Onboarding / FTUE: step funnel, crystals, goal and the OFF spike-pit baseline. */
  private updateFtue(dt: number) {
    const f = this.world.ftue;
    if (!f) return;
    const p = this.world.player;
    const id = 'onboarding-first-time-user-experience-ftue';
    const on = this.sceneConceptParams(id) !== null;
    const polish = Math.max(0, Math.min(1, this.paramOf(id, 'polish', 100) / 100));
    const r = stepFtue(f, { dt, time: this.world.time, on, polish, p });
    for (const i of r.shattered) {
      this.fountain(p.x + p.w / 2 + p.facing * 40, p.y + 10, '#A5F3FC', 14, 1);
      if (this.playAudio) soundEngine.playJump(1.6 + 0.15 * i, 0.06);
    }
    if (r.goal) {
      this.fountain(p.x + p.w / 2, p.y, '#FDE68A', 36, 1.2);
      if (this.playAudio) playFanfare(5);
    }
    if (r.died) {
      this.respawnPlayer(true);
    }
  }

  /** Social Presence: asynchronous ghosts, cairns and resonance pings. */
  private updateSocial(dt: number, input: SimInput) {
    const s = this.world.social;
    if (!s) return;
    const id = 'social-presence';
    const on = this.sceneConceptParams(id) !== null;
    const presence = Math.max(0, Math.min(1, this.paramOf(id, 'presence', 100) / 100));
    const r = stepSocial(s, { dt, time: this.world.time, on, presence, p: this.world.player, jumped: this.justJumped(input), chime: input.attackJustPressed });
    if (r.pings > 0 && this.playAudio) soundEngine.playJump(1.7 + 0.08 * (s.resonances % 5), 0.05);
    for (const i of r.cairns) {
      this.spawnParticles(SP_CAIRNS[i].x, SP_CAIRNS[i].y - 14, '#FDBA74', 12, 160);
      if (this.playAudio) soundEngine.playJump(1.2 + 0.12 * i, 0.05);
    }
  }

  /**
   * Photo Mode: P (or the on-canvas buttons) freezes the simulation mid-frame; while frozen the zoom / frame
   * sliders, pan keys and CAPTURE (J / Z / Enter / click) work. OFF: nothing happens.
   */
  private updatePhoto(input: SimInput, dt: number): boolean {
    const ph = this.world.photo;
    if (!ph) return false;
    const id = 'photo-mode';
    ph.on = this.sceneConceptParams(id) !== null;
    ph.zoom = Math.max(1, Math.min(2.5, this.paramOf(id, 'zoom', 140) / 100));
    ph.frame = Math.max(0, Math.min(1, this.paramOf(id, 'frame', 50) / 100));
    ph.flash = Math.max(0, ph.flash - dt * 3);
    ph.modeT += dt;
    const pKey = heldKeys.has('KeyP');
    const pEdge = pKey && !ph.prevP;
    ph.prevP = pKey;
    const ptr = this.pointerRel();
    const downEdge = ptr.down && !ph.prevDown;
    ph.prevDown = ptr.down;
    if (!ph.on) {
      ph.frozen = false;
      return false;
    }
    const btn = photoButtons(this.world.viewW);
    const inR = (r: { x: number; y: number; w: number; h: number }) => ptr.x >= r.x && ptr.x <= r.x + r.w && ptr.y >= r.y && ptr.y <= r.y + r.h;
    if (!ph.frozen) {
      if (pEdge || (downEdge && inR(btn.enter))) {
        ph.frozen = true;
        ph.panX = 0;
        ph.panY = 0;
        ph.modeT = 0;
        ph.flash = 0.6;
        if (this.playAudio) soundEngine.playJump(0.8, 0.05);
      }
      return false;
    }
    if (pEdge || (downEdge && inR(btn.exit))) {
      ph.frozen = false;
      ph.modeT = 0;
      return false;
    }
    const pan = 260 / ph.zoom;
    const lim = 170;
    ph.panX = Math.max(-lim, Math.min(lim, ph.panX + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * pan * dt));
    ph.panY = Math.max(-lim * 0.6, Math.min(lim * 0.6, ph.panY + ((heldKeys.has('KeyS') || heldKeys.has('ArrowDown') ? 1 : 0) - (input.jumpHeld ? 1 : 0)) * pan * dt));
    if (input.attackJustPressed && ph.modeT > 0.3 && !inR(btn.exit)) {
      ph.shots += 1;
      ph.flash = 1;
      if (this.playAudio) soundEngine.playLand(1.8, 0.08);
      return true;
    }
    return false;
  }

  /** Replayability: seeded layout + mutator, shards, spikes and the portal / NEW RUN button. */
  private updateReplay(dt: number) {
    const rp = this.world.replay;
    if (!rp) return;
    const p = this.world.player;
    const id = 'replayability';
    const on = this.sceneConceptParams(id) !== null;
    const variety = Math.max(0, Math.min(1, this.paramOf(id, 'variety', 100) / 100));
    const spring = this.world.interactions.spring;
    const r = stepReplay(rp, { dt, on, variety, p, plats: this.scene.platforms });
    if (spring > rp.prevSpring && rp.mutator === 'HIGH BOUNCE' && p.vy < 0) p.vy *= 1.32;
    rp.prevSpring = spring;
    for (const i of r.shards) {
      this.spawnParticles(p.x + p.w / 2, p.y, '#FDE68A', 8, 170);
      if (this.playAudio) soundEngine.playJump(1.4 + 0.1 * i, 0.05);
    }
    if (r.died) {
      this.respawnPlayer(true);
      return;
    }
    const ptr = this.pointerRel();
    const edge = ptr.down && !rp.prevDown;
    rp.prevDown = ptr.down;
    const inBtn = ptr.x >= RP_BTN_NEW.x && ptr.x <= RP_BTN_NEW.x + RP_BTN_NEW.w && ptr.y >= RP_BTN_NEW.y && ptr.y <= RP_BTN_NEW.y + RP_BTN_NEW.h;
    if (r.portal || (edge && inBtn)) this.startNextRun();
  }

  private startNextRun() {
    const rp = this.world.replay;
    if (!rp) return;
    const p = this.world.player;
    this.fountain(p.x + p.w / 2, p.y + p.h / 2, '#38D9E8', 24, 1);
    rpNewRun(rp);
    this.respawnPlayer(false);
    if (this.playAudio) soundEngine.playJump(1.8, 0.06);
  }

  /** Applies the Meta Loop on/gain slider and wipes persistence when OFF (called at the top of the movement step). */
  private refreshMeta() {
    const m = this.world.meta;
    if (!m) return;
    const params = this.sceneConceptParams('meta-loop');
    m.on = params !== null;
    m.gain = Math.max(0.5, Math.min(2, this.paramOf('meta-loop', 'gain', 100) / 100));
    if (!m.on) {
      m.meta = 0;
      m.tier = 0;
      m.activeTier = 0;
    } else if (m.phase === 'ready') {
      m.activeTier = m.tier;
    }
  }

  private metaFactors(): { speed: number; jump: number } {
    const m = this.world.meta;
    if (!m) return { speed: 1, jump: 1 };
    const t = m.activeTier;
    return { speed: t >= 2 ? 1.25 : 1, jump: (t >= 1 ? 1.2 : 1) * (t >= 3 ? 1.15 : 1) };
  }

  /** Meta Loop: 10 s run clock, shard pickups (+ magnet at tier 2), extraction gate, banking and the next-run reset. */
  private updateMeta(dt: number) {
    const m = this.world.meta;
    if (!m) return;
    const p = this.world.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    m.flash = Math.max(0, m.flash - dt * 2.4);

    if (m.phase === 'ready') {
      m.timer = META_RUN_SECONDS;
      if (this.world.moveDir !== 0 || this.world.jumpHeld) m.phase = 'running';
    }
    if (m.phase === 'running') {
      m.timer = Math.max(0, m.timer - dt);
      for (const sh of m.shards) {
        if (sh.taken) continue;
        // The vault stash is magnet-proof: only the stacked jump reaches it
        if (m.activeTier >= 2 && sh.kind !== 'vault') {
          const dx = cx - sh.x;
          const dy = cy - sh.y;
          const d = Math.hypot(dx, dy);
          if (d < META_MAGNET_R && d > 1) {
            const pull = Math.min(d, 520 * dt);
            sh.x += (dx / d) * pull;
            sh.y += (dy / d) * pull;
          }
        }
        const nx = Math.max(p.x, Math.min(sh.x, p.x + p.w));
        const ny = Math.max(p.y, Math.min(sh.y, p.y + p.h));
        if (Math.hypot(nx - sh.x, ny - sh.y) < 14) {
          sh.taken = true;
          m.runShards += 1;
          m.flash = 1;
          this.spawnParticles(sh.x, sh.y, sh.kind === 'vault' ? '#FDE68A' : sh.kind === 'jump' ? '#38D9E8' : '#F59E0B', 6, 150);
          if (this.playAudio) soundEngine.playJump(1.5 + Math.min(1, m.runShards / 16), 0.1);
        }
      }
      const gate = META_GATE;
      const extracted = this.overlaps(p.x, p.y, p.w, p.h, gate.x, gate.y, gate.w, gate.h);
      if (extracted || m.timer <= 0) {
        const bank = Math.round((m.runShards + (extracted ? META_EXTRACT_BONUS : 0)) * m.gain);
        m.phase = 'banking';
        m.bankTimer = 2.6;
        m.lastExtracted = extracted;
        m.newTier = 0;
        if (m.on) {
          m.lastBank = bank;
          m.meta += bank;
          const nt = metaTierFor(m.meta);
          if (nt > m.tier) m.newTier = nt;
          m.tier = nt;
        } else {
          m.lastBank = 0;
          m.meta = 0;
          m.tier = 0;
        }
        m.ledger.push(m.on ? bank : 0);
        while (m.ledger.length > 8) m.ledger.shift();
        this.fountain(gate.x + gate.w / 2, gate.y + 30, m.on ? '#FDE68A' : '#9CA3AF', m.on ? 26 : 8, 0.9);
        if (this.playAudio) {
          if (m.on) playFanfare(m.newTier ? 5 : extracted ? 3 : 2);
          else playThump(70, 0.4, 0.4);
        }
      }
    } else if (m.phase === 'banking') {
      m.bankTimer -= dt;
      if (m.bankTimer <= 0) {
        m.run += 1;
        m.shards = metaShardLayout();
        m.runShards = 0;
        m.timer = META_RUN_SECONDS;
        m.phase = 'ready';
        m.newTier = 0;
        m.activeTier = m.on ? m.tier : 0;
        this.respawnPlayer(false);
      }
    }
  }

  /** Rubber-Banding: rival pacing (constant OFF, rubber-banded ON), hurdle stumbles, and the looping finish line. */
  private updateRace(dt: number) {
    const r = this.world.race;
    if (!r) return;
    const params = this.sceneConceptParams('rubber-banding-difficulty');
    const strength = params ? Math.max(0, Math.min(1, (params.catchup ?? 75) / 100)) : 0;
    const p = this.world.player;
    const cx = p.x + p.w / 2;
    r.resultTimer = Math.max(0, r.resultTimer - dt);
    r.fade = Math.max(0, r.fade - dt * 2.4);
    r.grace = Math.max(0, r.grace - dt);

    if (r.trip > 0) {
      r.trip = Math.max(0, r.trip - dt);
    } else if (r.grace <= 0) {
      for (const hd of RACE_HURDLES) {
        if (this.overlaps(p.x, p.y, p.w, p.h, hd.x, hd.y, hd.w, hd.h)) {
          r.trip = 0.9;
          r.grace = 1.5;
          r.trips += 1;
          p.vx = -140;
          p.vy = -210;
          p.grounded = false;
          this.spawnParticles(hd.x + hd.w / 2, hd.y, '#FF3366', 12, 220);
          if (this.playAudio) soundEngine.playHit(0.8, 0.8, true);
          break;
        }
      }
    }

    if (Math.abs(p.vx) > 15) r.started = true;
    const rv = r.rival;
    const lead = cx - rv.x;
    const target = params ? rubberBandMult(lead, strength) : 1;
    rv.mult += (target - rv.mult) * (1 - Math.exp(-3 * dt));
    const speed = MOVE_SPEED * RACE_RIVAL_BASE * rv.mult;
    if (r.started && rv.x < RACE_FINISH_X) {
      rv.x = Math.min(RACE_FINISH_X, rv.x + speed * dt);
      rv.stride += speed * dt;
      if (rv.x >= RACE_FINISH_X) r.shortBy = Math.max(0, RACE_FINISH_X - cx);
    }
    rv.hop = rivalHop(rv.x, RACE_HURDLES.map((hd) => hd.x));
    r.gap = rv.x - cx;
    r.maxGap = Math.max(r.maxGap, Math.abs(r.gap));

    if (r.loop > 0) {
      r.loop -= dt;
      r.fade = Math.max(r.fade, 1 - Math.max(0, r.loop) / 0.35);
      if (r.loop <= 0) {
        // Smooth lap loop: both runners return to the start line while the screen is faded
        p.x = this.scene.spawnX;
        p.y = this.scene.spawnY;
        p.vx = 0;
        p.vy = 0;
        p.grounded = false;
        r.rival = { x: RACE_START_X, mult: 1, hop: 0, phase: 0, stride: 0 };
        r.started = false;
        r.shortBy = 0;
        r.trip = 0;
        r.grace = 0;
        r.maxGap = 0;
        r.fade = 1;
      }
    } else if (cx >= RACE_FINISH_X) {
      r.laps += 1;
      const rivalFirst = rv.x >= RACE_FINISH_X - 0.5;
      r.lastResult = rivalFirst ? 'LOSS' : 'WIN';
      r.lastMargin = rivalFirst ? r.shortBy : RACE_FINISH_X - rv.x;
      if (rivalFirst) r.losses += 1;
      else r.wins += 1;
      r.resultTimer = 3.2;
      r.loop = 0.35;
      this.spawnParticles(RACE_FINISH_X, p.y + p.h / 2, '#FDE68A', 16, 240);
      if (this.playAudio) soundEngine.playJump(rivalFirst ? 0.8 : 1.8, 0.4);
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
    // Adaptive Triggers: the ON break fires a recoil kick (camera shoves back, then settles)
    const kick = this.world.trigger?.kick ?? 0;
    if (kick > 0) {
      const k = kick * kick;
      this.world.camera.x -= p.facing * 16 * k;
      this.world.camera.y += Math.sin(this.world.time * 95) * 3 * k;
    }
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
