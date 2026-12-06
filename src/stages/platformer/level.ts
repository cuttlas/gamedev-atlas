import {
  AGENCY_FLOOR_Y,
  AGENCY_WORLD_W,
  AGENCY_WALL_X,
  AGENCY_WALL_W,
  AGENCY_WALL_TOP,
  AGENCY_TRENCH_Y,
  AGENCY_TRENCH_X,
  AGENCY_SHAFT_X1,
  AGENCY_DOOR_Y0,
  AGENCY_DOOR_Y1,
  AGENCY_LOW_Y0,
  AGENCY_LOW_Y1,
  AGENCY_RAFTS,
  AGENCY_STEPS,
  AGENCY_SPRING,
  EXPR_FLOOR_Y,
  EXPR_WORLD_W,
  EXPR_PADS,
  EXPR_LEDGES,
  POI_WORLD_W,
  POI_FLOOR_Y,
  POI_MAX,
  COL_FLOOR_Y,
  COL_WORLD_W,
  COL_LEDGES,
  COL_STEP,
  RHY_FLOOR_Y,
  RHY_WORLD_W,
  RHY_LEDGES,
  IM_FLOOR_Y,
  IM_WORLD_W,
  IM_PADS,
  IM_LEDGES,
  FT_FLOOR_Y,
  FT_WORLD_W,
  FT_LEDGE,
  SP_FLOOR_Y,
  SP_WORLD_W,
  SP_LEDGES,
  PH_FLOOR_Y,
  PH_WORLD_W,
  PH_PADS,
  PH_LEDGES,
  RP_FLOOR_Y,
  RP_WORLD_W,
  RP_BASE,
  RP_LEDGE_W,
  RP_LEDGE_N,
  RP_PAD_N,
  GOLD_FLOOR_Y,
  GOLD_WORLD_W,
  GOLD_MAIN_LEDGES,
  GOLD_ALCOVE_LEDGES,
  GOLD_NOOK,
  GOLD_NOOK_WALL,
  GOLD_NOOK_CAP,
  GOLD_WALL_A,
  GOLD_WALL_B,
  CRUMB_PLATS,
  CRUMB_WORLD_W,
  LM_WORLD_W,
  LM_TERRACES,
  TEACH_FLOOR_Y,
  TEACH_WORLD_W,
  TEACH_PIT,
  TEACH_CRYSTAL2,
  TEACH_CRYSTAL3,
  DIEG_FLOOR_Y,
  DIEG_WORLD_W,
  SYS_FLOOR_Y,
  SYS_GATE_HOME,
  SYS_WORLD_W,
  TOY_FLOOR_Y,
  TOY_WORLD_W,
  STORY_FLOOR_Y,
  STORY_WORLD_W,
  AMB_FLOOR_Y,
  AMB_WORLD_W,
  MM_FLOOR_Y,
  MM_WORLD_W,
  PACE_FLOOR_Y,
  PACE_WORLD_W,
  TRIG_FLOOR_Y,
  TRIG_WORLD_W,
  TURN_FLOOR_Y,
  TURN_PIVOT,
  TURN_WORLD_W,
  HAP_DUMMY_X,
  HAP_FLOOR_Y,
  HAP_LEDGE,
  HAP_SPRING,
  HAP_WORLD_W,
  MC_DECKS,
  MC_FLOOR_Y,
  MC_WORLD_W,
  META_BLOCK,
  META_FLOOR_Y,
  META_MID_LEDGE,
  META_VAULT,
  META_WORLD_W,
  RM_FLOOR_Y,
  RM_WORLD_W,
  CHOICE_FLOOR_Y,
  CHOICE_WORLD_W,
  DOJO_FLOOR_Y,
  DOJO_WORLD_W,
  EMG_FLOOR_Y,
  EMG_GATE_HOME,
  EMG_PIT,
  EMG_WORLD_W,
  HEFT_FLOOR_Y,
  MOM_CHASMS,
  MOM_FLOOR_Y,
  MOM_WORLD_W,
  RACE_FLOOR_Y,
  RACE_PADS,
  RACE_START_X,
  RACE_WORLD_W,
  SENT_FLOOR_Y,
  SENT_WORLD_W,
  VAULT_FLOOR_Y,
} from './api';
import type { AttackAnim, Coin, CoreLoopDef, CounterPulseDef, Crate, Dummy, Platform, Rect, SecretDef, SlopeSolver, Vec2 } from './api';

export interface ZoneLabel {
  x: number;
  y: number;
  code: string;
  title: string;
  hint: string;
}

export interface DangerZone {
  x: number;
  y: number;
  w: number;
  h: number;
  /** `spikes` zones are counted as a discovered hazard (Affordance scene). */
  role?: 'spikes';
}

/** Locked-gate puzzle wiring (Signifiers scene): stand on `plate` → the `role: 'gate'` platform opens. */
export interface PuzzleDef {
  plate: Rect;
  goal: Rect;
  /** Seconds the gate stays open after the plate was last pressed. */
  openSeconds: number;
}

export interface SceneDef {
  id: string;
  worldWidth: number;
  worldHeight: number;
  spawnX: number;
  spawnY: number;
  platforms: Platform[];
  labels: ZoneLabel[];
  dangerZones?: DangerZone[];
  /** When true, touching a danger zone respawns the player (hazard strips / pits). */
  lethalDanger?: boolean;
  /**
   * Scene-specific OFF baseline for horizontal movement (px/s²). `Infinity` = instant snap, `0` = no change.
   * Omitted fields fall back to the shared sim defaults, so existing scenes are unaffected.
   */
  moveBaseline?: {
    groundAccel?: number;
    groundDecel?: number;
    airAccel?: number;
    airDecel?: number;
  };
  /** Vertical camera follow (baseline = rigid 1:1). `anchorY` is the world Y held at screen-center-ish; clamped to [min, max]. */
  followY?: { anchorY: number; min: number; max: number };
  /** Frame-based attack timeline (startup → active → recovery). Omitted = the legacy 0.14s/0.24s swing. */
  attackAnim?: AttackAnim;
  /** Counter-wave hazard armed whenever the dummy is struck. */
  counterPulse?: CounterPulseDef;
  /** Piecewise-linear ground replacing a flat floor (slope scenes). Sorted by x. */
  terrain?: Vec2[];
  createCrates: () => Crate[];
  createDummy: () => Dummy | null;
  /** Collectable coins (Juice scene). */
  createCoins?: () => Coin[];
  /** Locked-gate puzzle (Signifiers scene). */
  puzzle?: PuzzleDef;
  /** Baseline auto step-up height in px (OFF behaviour of the scene; concepts can only raise it). */
  autoStep?: number;
  /** Baseline slope solver for scenes that need stable footing on ramps regardless of any concept. */
  baseSlopeSolver?: SlopeSolver;
  /** Compute downward ground probes under each foot every tick (Foot IK scene). */
  footProbe?: boolean;
  /**
   * Id of a concept whose absence makes the scene "sterile": no particles, no default SFX and no
   * hit-flash / wobble / squash (Juice scene — the dry OFF baseline).
   */
  sterileUnless?: string;
  /** Target-range scene: Attack fires a mouse-aimed energy bolt instead of a melee swing (Aim Assist). */
  aim?: boolean;
  /** Sprint pads (px rects on the floor): grounded hero runs 1.5× faster while over one (Procedural Animation). */
  speedPads?: Rect[];
  /** Floating orbs the procedural head tracks (centres; they bob in the renderer). */
  orbs?: Vec2[];
  /** Altar + shard layout (Core Loop). */
  coreLoop?: CoreLoopDef;
  /** Hidden treasure alcove behind a traversable false wall (Discoverability). */
  secret?: SecretDef;
  /** Verlet ragdoll test dummy; `home` is where its feet stand (Ragdoll). */
  ragdoll?: { home: Vec2 };
  /** Movement is driven by a virtual analog stick (keys ramp tilt, mouse drags it) with hardware drift (Dead Zones). */
  analogStick?: boolean;
  /** Crates roll a loot reward when they break and respawn after `respawn` seconds (Variable Reward). */
  lootCrates?: { respawn: number };
  /** Dodge-and-collect gauntlet driven by the Flow Director (Flow). */
  flowArena?: boolean;
  /** Sentinel boss arena: a gantry turret fires lasers and ground shockwaves on a timer (Telegraphing). */
  sentinelArena?: boolean;
  /** Smash arena with an armoured anvil target; OFF is weightless, ON is heavy (Weight & Heft). */
  heftArena?: boolean;
  /** Dual-route vault: steady safe coins below, high-risk relics above the spikes (Risk vs Reward). */
  riskVault?: boolean;
  /** Looping sprint-and-hurdle race against an AI rival (Rubber-Banding). */
  raceTrack?: boolean;
  /** Boost-pad runway into a wide chasm (Momentum Preservation). */
  momentumRun?: boolean;
  /** Combo dojo with an armoured gong (Feedback Layering). */
  feedbackDojo?: boolean;
  /** Fire brazier + wind fan + crate/barrel chain blocking a treasure gate (Emergence). */
  emergenceChamber?: boolean;
  /** Three loadout shrines and a split three-route chamber (Meaningful Choice). */
  choiceChamber?: boolean;
  /** Stride-and-lunge runway with floor rulers (Root Motion). */
  rootMotionRun?: boolean;
  /** Multi-surface tactile arena (Haptics & Rumble). */
  hapticsArena?: boolean;
  /** Timed low-floor / high-ceiling speedrun course (Mastery Curve). */
  masteryCourse?: boolean;
  /** 10-second roguelite sprint & extraction chamber (Meta Loop). */
  metaChamber?: boolean;
  /** Rapid direction-change agility arena (Motion Matching). */
  motionArena?: boolean;
  /** Charge-bow / railgun firing range with a trigger gauge (Adaptive Triggers). */
  triggerRange?: boolean;
  /** Fixed aim-turret gallery with a stick-driven turn rate (Turn Rate / Sensitivity Curves). */
  turretGallery?: boolean;
  /** Four-stage hazard gauntlet (Difficulty Curve / Pacing). */
  pacingGauntlet?: boolean;
  /** Elemental conductivity chemistry room (Systemic Design). */
  systemicRoom?: boolean;
  /** Joyful physics playpen (Sandbox Toybox). */
  toyboxArena?: boolean;
  /** Ruined sanctuary chamber with five narrative vignettes (Environmental Storytelling). */
  storyChamber?: boolean;
  /** Terraced courtyard with birds, fireflies and lanterns (Ambient Life). */
  ambientCourtyard?: boolean;
  /** Multi-layer cavern with a golden main route and two dead-end alcoves (Golden Path). */
  goldenCavern?: boolean;
  /** Leaping chasm & vertical ascent with ideal-arc breadcrumbs (Breadcrumbing). */
  crumbChasm?: boolean;
  /** Terrace vista toward a towering distant landmark (Landmarks / Weenies). */
  landmarkVista?: boolean;
  /** Three-beat tutorial room (Teach by Doing). */
  teachRoom?: boolean;
  /** Energy-dash & strike arena with a pip / overcharge UI (Diegetic UI). */
  diegeticArena?: boolean;
  /** Fortress vault with three distinct approaches (Player Agency). */
  agencyVault?: boolean;
  /** Acrobatic style-combo arena (Player Expression). */
  styleArena?: boolean;
  /** Long open traversal stretch with Points of Interest (POI Density). */
  poiStretch?: boolean;
  /** Multi-tier relic gallery (Collections / Completionism). */
  relicGallery?: boolean;
  /** Village terrace with a 24-hour day/night cycle (Day/Night Rhythm). */
  villageTerrace?: boolean;
  /** Joyful trick park + grind checklist (Intrinsic vs Extrinsic Motivation). */
  trickPark?: boolean;
  /** Opening vista with popups / spike pit baseline (FTUE). */
  ftueVista?: boolean;
  /** Shared-world climbing shrine (Social Presence). */
  ghostShrine?: boolean;
  /** Scenic action vista (Photo Mode). */
  photoVista?: boolean;
  /** Roguelite micro-run chamber (Replayability). */
  runChamber?: boolean;
  /** Baseline gravity multiplier for the scene's OFF state (1 = normal; concepts' gravityMult pipelines run on top of it). */
  gravityBase?: number;
}

export const WORLD_HEIGHT = 540;

/** X positions of the speed-gate beams on the Acceleration Curves runway (shared with the concept's X-Ray). */
export const ACCEL_GATE_XS = [420, 720, 1020, 1320, 1620, 1920] as const;

const makeCrate = (id: number, x: number, y: number, hp = 2): Crate => ({
  id,
  x,
  y,
  w: 38,
  h: 38,
  hp,
  maxHp: hp,
  broken: false,
  respawnTimer: 0,
  hitFlash: 0,
  wobble: 0,
});

const makeDummy = (x: number, y: number): Dummy => ({
  x,
  y,
  w: 36,
  h: 64,
  hitFlash: 0,
  tilt: 0,
  tiltVel: 0,
  hitCount: 0,
});

export const SCENES: Record<string, SceneDef> = {
  'coyote-time': {
    id: 'coyote-time',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 140,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 360, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      // 165px gap — feels punishing without Coyote Time, effortless with it!
      { x: 525, y: 420, w: 435, h: 120, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    dangerZones: [{ x: 360, y: 420, w: 165, h: 120 }],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · COYOTE TIME',
        title: 'THE LEDGE GAP',
        hint: 'Run right off the edge and press SPACE a split-second late',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'jump-buffering': {
    id: 'jump-buffering',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 120,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
      // Ascending rhythm platforms designed for rapid bunny-hopping
      { x: 260, y: 342, w: 120, h: 18, kind: 'ledge' },
      { x: 430, y: 268, w: 120, h: 18, kind: 'ledge' },
      { x: 600, y: 194, w: 140, h: 18, kind: 'ledge' },
    ],
    labels: [
      {
        x: 80,
        y: 120,
        code: 'SCENE · JUMP BUFFERING',
        title: 'RHYTHM STEPS',
        hint: 'Tap SPACE slightly before your feet touch down to chain jumps cleanly',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'squash-and-stretch': {
    id: 'squash-and-stretch',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 300,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
      // Drop ledges to test light vs heavy landing squash
      { x: 140, y: 310, w: 120, h: 18, kind: 'ledge' },
      { x: 560, y: 240, w: 150, h: 18, kind: 'ledge' },
      { x: 370, y: 325, w: 110, h: 18, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 120,
        code: 'SCENE · SQUASH & STRETCH',
        title: 'ELASTIC DROP ARENA',
        hint: 'Jump, drop from the high ledge, or press J to watch volume-preserving deformation',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  hitstop: {
    id: 'hitstop',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 250,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · HITSTOP',
        title: 'IMPACT DOJO',
        hint: 'Walk up and press J / Z / Click to strike the crates & training dummy',
      },
    ],
    createCrates: () => [
      makeCrate(1, 380, 382, 2),
      makeCrate(2, 424, 382, 2),
      makeCrate(3, 402, 344, 1),
      makeCrate(4, 640, 382, 2),
    ],
    createDummy: () => makeDummy(535, 356),
  },

  'screen-shake-trauma': {
    id: 'screen-shake-trauma',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 240,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
      // High drop ledge for heavy landing trauma
      { x: 110, y: 235, w: 140, h: 18, kind: 'ledge' },
      { x: 260, y: 325, w: 90, h: 18, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 120,
        code: 'SCENE · SCREEN SHAKE',
        title: 'DEMOLITION YARD',
        hint: 'Smash crates (J / Click) or drop from the top ledge to trigger trauma² shake',
      },
    ],
    createCrates: () => [
      makeCrate(1, 410, 382, 2),
      makeCrate(2, 454, 382, 2),
      makeCrate(3, 498, 382, 2),
      makeCrate(4, 432, 344, 1),
      makeCrate(5, 476, 344, 1),
    ],
    createDummy: () => makeDummy(620, 356),
  },

  'camera-lead-look-ahead': {
    id: 'camera-lead-look-ahead',
    worldWidth: 2000,
    worldHeight: WORLD_HEIGHT,
    spawnX: 300,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 2000, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 2000, y: 0, w: 40, h: 540, kind: 'solid' },
      // Hurdles spaced down the track so seeing ahead matters
      { x: 640, y: 368, w: 54, h: 52, kind: 'solid' },
      { x: 960, y: 346, w: 58, h: 74, kind: 'solid' },
      { x: 1320, y: 368, w: 54, h: 52, kind: 'solid' },
      { x: 1640, y: 340, w: 62, h: 80, kind: 'solid' },
    ],
    labels: [
      {
        x: 160,
        y: 150,
        code: 'SCENE · CAMERA LOOK-AHEAD',
        title: 'SPRINT CORRIDOR',
        hint: 'Sprint right & turn around — watch how early you spot upcoming hurdles',
      },
      {
        x: 920,
        y: 150,
        code: 'HALFWAY MARK',
        title: 'TURN AROUND',
        hint: 'Flip direction to feel damped camera lead vs. locked center',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'randomized-variation-pitch-volume': {
    id: 'randomized-variation-pitch-volume',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 280,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · SFX VARIATION',
        title: 'FOLEY BOOTH',
        hint: 'Jump repeatedly (SPACE) or punch the dummy (J / Click) 5× in a row and listen!',
      },
    ],
    createCrates: () => [
      makeCrate(1, 560, 382, 2),
      makeCrate(2, 604, 382, 2),
    ],
    createDummy: () => makeDummy(450, 356),
  },

  'variable-jump-height': {
    id: 'variable-jump-height',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 120,
    spawnY: 340,
    lethalDanger: true,
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
      // Low ceiling: lethal spike strip hangs 92px above the floor — a full-height jump clips it
      { x: 280, y: 200, w: 360, h: 60, kind: 'solid' },
      // Three floor hurdles: must be cleared with a SHORT hop (over 36px, under 92px)
      { x: 360, y: 384, w: 44, h: 36, kind: 'solid' },
      { x: 450, y: 384, w: 44, h: 36, kind: 'solid' },
      { x: 540, y: 384, w: 44, h: 36, kind: 'solid' },
      // High platform: only a FULL, held jump reaches it (needs 90px of rise)
      { x: 700, y: 330, w: 170, h: 18, kind: 'ledge' },
    ],
    dangerZones: [{ x: 280, y: 260, w: 360, h: 28 }],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · VARIABLE JUMP',
        title: 'SPIKE-CEILING TUNNEL',
        hint: 'TAP Space to short-hop the hurdles · HOLD Space to reach the high ledge',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'apex-hang-gravity-modulation': {
    id: 'apex-hang-gravity-modulation',
    worldWidth: 1040,
    worldHeight: WORLD_HEIGHT,
    spawnX: 140,
    spawnY: 340,
    lethalDanger: true,
    platforms: [
      { x: 0, y: 420, w: 300, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      // Floating target island across a wide precision gap
      { x: 560, y: 360, w: 130, h: 18, kind: 'ledge' },
      { x: 790, y: 420, w: 250, h: 120, kind: 'solid' },
      { x: 1040, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    dangerZones: [{ x: 300, y: 420, w: 490, h: 120 }],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · APEX HANG',
        title: 'THE WIDE GAP',
        hint: 'Run off the edge, jump, and float onto the target island',
      },
    ],
    createCrates: () => [makeCrate(1, 610, 322, 1)],
    createDummy: () => null,
  },

  'fast-fall': {
    id: 'fast-fall',
    worldWidth: 1400,
    worldHeight: WORLD_HEIGHT,
    spawnX: 100,
    spawnY: 120,
    lethalDanger: true,
    platforms: [
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1400, y: 0, w: 40, h: 540, kind: 'solid' },
      // High drop tower
      { x: 40, y: 190, w: 170, h: 18, kind: 'ledge' },
      { x: 0, y: 420, w: 180, h: 120, kind: 'solid' },
      // Narrow landing pad
      { x: 285, y: 420, w: 50, h: 120, kind: 'solid' },
      // Quick-hop pillars (narrow, short gaps)
      { x: 470, y: 380, w: 50, h: 160, kind: 'solid' },
      { x: 645, y: 380, w: 50, h: 160, kind: 'solid' },
      { x: 820, y: 380, w: 50, h: 160, kind: 'solid' },
      { x: 995, y: 380, w: 50, h: 160, kind: 'solid' },
      { x: 1170, y: 420, w: 230, h: 120, kind: 'solid' },
    ],
    dangerZones: [
      { x: 180, y: 420, w: 105, h: 120 },
      { x: 335, y: 420, w: 135, h: 120 },
      { x: 520, y: 420, w: 125, h: 120 },
      { x: 695, y: 420, w: 125, h: 120 },
      { x: 870, y: 420, w: 125, h: 120 },
      { x: 1045, y: 420, w: 125, h: 120 },
    ],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · FAST FALL',
        title: 'DROP & HOP COURSE',
        hint: 'Walk off the tower onto the pad, then chain-hop the pillars',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'corner-correction': {
    id: 'corner-correction',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 120,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
      // Floor 1: wall-to-wall slab with a 36px chimney (player is 28px wide)
      { x: 0, y: 330, w: 400, h: 24, kind: 'solid' },
      { x: 436, y: 330, w: 524, h: 24, kind: 'solid' },
      // Floor 2: another chimney, offset to the right
      { x: 0, y: 240, w: 560, h: 24, kind: 'solid' },
      { x: 596, y: 240, w: 364, h: 24, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · CORNER CORRECTION',
        title: 'THE NEEDLE CHIMNEYS',
        hint: 'Jump up through the 36px gaps — climb both floors without bonking',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  sandbox: {
    id: 'sandbox',
    worldWidth: 2100,
    worldHeight: WORLD_HEIGHT,
    spawnX: 110,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 360, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 515, y: 420, w: 360, h: 120, kind: 'solid' },
      { x: 590, y: 332, w: 96, h: 18, kind: 'ledge' },
      { x: 730, y: 266, w: 96, h: 18, kind: 'ledge' },
      { x: 875, y: 420, w: 540, h: 120, kind: 'solid' },
      { x: 1020, y: 318, w: 150, h: 18, kind: 'ledge' },
      { x: 1415, y: 420, w: 685, h: 120, kind: 'solid' },
      { x: 1620, y: 368, w: 56, h: 52, kind: 'solid' },
      { x: 1840, y: 342, w: 64, h: 78, kind: 'solid' },
      { x: 2100, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    dangerZones: [{ x: 360, y: 420, w: 155, h: 120 }],
    labels: [
      { x: 70, y: 165, code: 'ZONE 01', title: 'COYOTE GAP', hint: 'Coyote Time' },
      { x: 565, y: 165, code: 'ZONE 02', title: 'BUFFER STEPS', hint: 'Jump Buffering' },
      { x: 945, y: 165, code: 'ZONE 03', title: 'IMPACT YARD', hint: 'Hitstop · Shake · SFX' },
      { x: 1510, y: 165, code: 'ZONE 04', title: 'SPRINT CORRIDOR', hint: 'Camera Look-Ahead' },
    ],
    createCrates: () => [
      makeCrate(1, 960, 382, 2),
      makeCrate(2, 1004, 382, 2),
      makeCrate(3, 982, 344, 1),
      makeCrate(4, 1076, 280, 2),
      makeCrate(5, 1320, 382, 2),
    ],
    createDummy: () => makeDummy(1210, 356),
  },
};

const STEP_H = 34;
const stairBlock = (x: number, w: number, topY: number): Platform => ({
  x,
  y: topY,
  w,
  h: WORLD_HEIGHT - topY + 260,
  kind: 'solid',
});

export const SCENES_EXTRA: Record<string, SceneDef> = {
  'acceleration-curves': {
    id: 'acceleration-curves',
    worldWidth: 2200,
    worldHeight: WORLD_HEIGHT,
    spawnX: 90,
    spawnY: 340,
    // OFF baseline: ground speed snaps instantly to target (and to 0) — a pure on/off digital sprint
    moveBaseline: { groundAccel: Infinity, groundDecel: Infinity },
    platforms: [
      { x: 0, y: 420, w: 2200, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 2200, y: 0, w: 40, h: 540, kind: 'solid' },
      // Speed-gate beams (too high to land on) — X-Ray stamps your speed + time at each one
      ...ACCEL_GATE_XS.map((gx): Platform => ({ x: gx - 22, y: 246, w: 44, h: 8, kind: 'ledge' })),
    ],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · ACCELERATION CURVES',
        title: 'THE SPRINT RUNWAY',
        hint: 'Hold → from a standstill and feel the first 200ms — reset (R) and run it again',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'deceleration-friction-curves': {
    id: 'deceleration-friction-curves',
    worldWidth: 1500,
    worldHeight: WORLD_HEIGHT,
    spawnX: 90,
    spawnY: 340,
    lethalDanger: true,
    // OFF baseline: letting go of the stick = dead stop (zero friction curve, instant halt)
    moveBaseline: { groundDecel: Infinity },
    platforms: [
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1500, y: 0, w: 40, h: 540, kind: 'solid' },
      { x: 0, y: 420, w: 260, h: 120, kind: 'solid' },
      // Narrow precision landing pads (each one smaller than the last)
      { x: 370, y: 420, w: 110, h: 120, kind: 'solid' },
      { x: 590, y: 420, w: 84, h: 120, kind: 'solid' },
      { x: 784, y: 420, w: 66, h: 120, kind: 'solid' },
      { x: 960, y: 420, w: 58, h: 120, kind: 'solid' },
      { x: 1130, y: 420, w: 370, h: 120, kind: 'solid' },
    ],
    dangerZones: [
      { x: 260, y: 420, w: 110, h: 120 },
      { x: 480, y: 420, w: 110, h: 120 },
      { x: 674, y: 420, w: 110, h: 120 },
      { x: 850, y: 420, w: 110, h: 120 },
      { x: 1018, y: 420, w: 112, h: 120 },
    ],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · FRICTION CURVES',
        title: 'THE LANDING PADS',
        hint: 'Jump each pit, then let go of → to brake on the pad — don\'t slide off the far edge',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'air-control': {
    id: 'air-control',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 120,
    spawnY: 340,
    // OFF baseline: zero mid-air steering — horizontal velocity is locked at takeoff (Mario 1 / Castlevania)
    moveBaseline: { airAccel: 0 },
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
      // Staggered zig-zag ledges, each ~80px higher than the last
      { x: 250, y: 340, w: 90, h: 16, kind: 'ledge' },
      { x: 70, y: 260, w: 90, h: 16, kind: 'ledge' },
      { x: 250, y: 180, w: 90, h: 16, kind: 'ledge' },
      { x: 440, y: 112, w: 120, h: 16, kind: 'ledge' },
      // Hanging mid-air pillars: a straight ballistic arc bonks them — you must rise above, then steer around
      { x: 186, y: 270, w: 40, h: 44, kind: 'solid' },
      { x: 372, y: 100, w: 40, h: 100, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · AIR CONTROL',
        title: 'THE ZIG-ZAG TOWER',
        hint: 'Jump, rise past the pillar, then steer back over the ledge — climb to the top platform',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'camera-damping-smoothing': {
    id: 'camera-damping-smoothing',
    worldWidth: 2800,
    worldHeight: WORLD_HEIGHT,
    spawnX: 110,
    spawnY: 340,
    followY: { anchorY: 400, min: -250, max: 40 },
    platforms: [
      { x: -30, y: 0, w: 30, h: 900, kind: 'solid' },
      { x: 2800, y: 0, w: 40, h: 900, kind: 'solid' },
      stairBlock(0, 300, 420),
      // Staircase up: each riser (34px) is too tall to walk — hop every step
      ...[0, 1, 2, 3, 4].map((i) => stairBlock(300 + i * 150, 150, 420 - STEP_H * (i + 1))),
      stairBlock(1050, 300, 250),
      // Staircase back down
      ...[0, 1, 2, 3].map((i) => stairBlock(1350 + i * 150, 150, 250 + STEP_H * (i + 1))),
      stairBlock(1950, 850, 420),
      // Bumpy cobble run
      ...[2050, 2200, 2350, 2500, 2650].map((bx): Platform => ({ x: bx, y: 394, w: 80, h: 26, kind: 'solid' })),
    ],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · CAMERA DAMPING',
        title: 'THE BUMPY STAIRCASE',
        hint: 'Hop up the steps and run the cobbles — watch how the view reacts to every hop',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },
};

Object.assign(SCENES, SCENES_EXTRA);

/** Floor y of the Step-Up course (shared with the concept's X-Ray). */
export const STEP_COURSE_FLOOR_Y = 420;

/** Solid block of height `h` standing on the Step-Up course floor. */
const stepBlock = (x: number, w: number, h: number): Platform => ({
  x,
  y: STEP_COURSE_FLOOR_Y - h,
  w,
  h: h + 120,
  kind: 'solid',
});

/**
 * Ledge Forgiveness climb: tops sit 98–100px above the previous surface (the jump apex is ~110px)
 * with 100px gaps, so ~⅔ of jump timings graze the top corner instead of clearing it.
 */
const LEDGE_PILLARS: Platform[] = [
  { x: 260, y: 322, w: 110, h: 218, kind: 'solid' },
  { x: 470, y: 222, w: 110, h: 318, kind: 'solid' },
  { x: 680, y: 122, w: 200, h: 418, kind: 'solid' },
];

export const SCENES_WAVE3: Record<string, SceneDef> = {
  'impact-frame': {
    id: 'impact-frame',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 250,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · IMPACT FRAME',
        title: 'THE CRYSTAL PILLAR',
        hint: 'Strike the pillar & dummy (J / Z / Click) — toggle ON and watch the exact frame of contact',
      },
    ],
    createCrates: () => [
      // Three-block "crystal pillar" — breaks from the top, then respawns after ~3s
      makeCrate(1, 560, 382, 2),
      makeCrate(2, 560, 344, 2),
      makeCrate(3, 560, 306, 1),
      makeCrate(4, 650, 382, 1),
    ],
    createDummy: () => makeDummy(740, 356),
  },

  'ledge-forgiveness': {
    id: 'ledge-forgiveness',
    worldWidth: 1100,
    worldHeight: WORLD_HEIGHT,
    spawnX: 100,
    spawnY: 340,
    platforms: [
      { x: 0, y: 420, w: 1100, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1100, y: 0, w: 40, h: 540, kind: 'solid' },
      ...LEDGE_PILLARS,
    ],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · LEDGE FORGIVENESS',
        title: 'THE KNIFE-EDGE CLIMB',
        hint: 'Run & jump up each pillar — clip the top corner and see if you slip off or get caught',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'step-up-step-offset': {
    id: 'step-up-step-offset',
    worldWidth: 2600,
    worldHeight: WORLD_HEIGHT,
    spawnX: 90,
    spawnY: 340,
    platforms: [
      { x: 0, y: STEP_COURSE_FLOOR_Y, w: 2600, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 2600, y: 0, w: 40, h: 540, kind: 'solid' },
      // Curbs of increasing height: 4 → 14px
      ...[4, 6, 8, 10, 12, 14].map((h, i) => stepBlock(340 + i * 170, 52, h)),
      // Staircase up (5 × 9px) and a gentler way back down (4 × 9px)
      ...[1, 2, 3, 4, 5].map((n, i) => stepBlock(1420 + i * 70, 70, 9 * n)),
      stepBlock(1770, 110, 45),
      ...[3, 2, 1].map((n, i) => stepBlock(1880 + i * 70, 70, 9 * n)),
      // 18px lip (steppable only once Max Step ≥ 18) and a 44px wall that must always be jumped
      stepBlock(2130, 60, 18),
      stepBlock(2330, 40, 44),
    ],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · STEP-UP',
        title: 'CURBS, STAIRS & THE WALL',
        hint: 'Hold → and run the whole course without jumping — green steps glide, red ones stop you',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'easing-curves': {
    id: 'easing-curves',
    worldWidth: 1700,
    worldHeight: WORLD_HEIGHT,
    spawnX: 100,
    spawnY: 340,
    lethalDanger: true,
    platforms: [
      { x: 0, y: 420, w: 260, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      // Shuttle 1: carries you across the first pit
      {
        x: 290,
        y: 396,
        w: 110,
        h: 16,
        kind: 'ledge',
        motion: { axis: 'x', from: 290, to: 580, period: 5, phase: 0 },
      },
      { x: 700, y: 380, w: 140, h: 160, kind: 'solid' },
      // Elevator: lifts you ~210px to the high island
      {
        x: 900,
        y: 400,
        w: 110,
        h: 16,
        kind: 'ledge',
        motion: { axis: 'y', from: 400, to: 190, period: 6, phase: 0 },
      },
      { x: 1100, y: 190, w: 140, h: 350, kind: 'solid' },
      // Shuttle 2: high-altitude crossing to the goal
      {
        x: 1260,
        y: 190,
        w: 110,
        h: 16,
        kind: 'ledge',
        motion: { axis: 'x', from: 1260, to: 1480, period: 4, phase: 0.25 },
      },
      { x: 1590, y: 190, w: 110, h: 350, kind: 'solid' },
      { x: 1700, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    dangerZones: [
      { x: 260, y: 420, w: 440, h: 120 },
      { x: 840, y: 420, w: 260, h: 120 },
      { x: 1240, y: 420, w: 350, h: 120 },
    ],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · EASING CURVES',
        title: 'THE SHUTTLE RUN',
        hint: 'Ride the shuttle, the elevator, then the high shuttle to the goal — feel how each one starts, stops & turns',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },
};

Object.assign(SCENES, SCENES_WAVE3);

/** Hillside run course for Slope Handling: flat → 18° up → landing → 26.6° up → plateau → 32° down → landing → 18° down. */
export const SLOPE_TERRAIN: Vec2[] = [
  { x: 0, y: 420 },
  { x: 320, y: 420 },
  { x: 560, y: 342 },
  { x: 700, y: 342 },
  { x: 900, y: 242 },
  { x: 1040, y: 242 },
  { x: 1200, y: 342 },
  { x: 1340, y: 342 },
  { x: 1580, y: 420 },
  { x: 2200, y: 420 },
];

/** Floor y of the Animation Cancelling arena (shared with the burst hazard). */
export const CANCEL_ARENA_FLOOR_Y = 420;

export const SCENES_WAVE4: Record<string, SceneDef> = {
  'input-buffering': {
    id: 'input-buffering',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 462,
    spawnY: 340,
    // 6 active frames, then 20 frames of recovery where fresh presses are ignored
    attackAnim: { startup: 0, active: 6, recovery: 20, lockMovement: false },
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
      { x: 250, y: 330, w: 130, h: 18, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · INPUT BUFFERING',
        title: 'THE COMBO DUMMY',
        hint: 'Mash J / Z / Click — mash a little EARLY and see if the next swing still fires',
      },
    ],
    createCrates: () => [],
    createDummy: () => makeDummy(520, 356),
  },

  'animation-cancelling': {
    id: 'animation-cancelling',
    worldWidth: 960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 505,
    spawnY: 340,
    // 3f startup, 5f active, 20f recovery — and you are rooted for all of it
    attackAnim: { startup: 3, active: 5, recovery: 20, lockMovement: true },
    // Hitting the dummy arms a ground burst that goes live 22 frames later (before the 28-frame swing ends)
    counterPulse: { delayFrames: 22, activeFrames: 18, halfWidth: 150, height: 62, floorY: CANCEL_ARENA_FLOOR_Y },
    platforms: [
      { x: 0, y: 420, w: 960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 960, y: 0, w: 40, h: 540, kind: 'solid' },
      // Safe refuge beyond the burst's reach
      { x: 250, y: 332, w: 120, h: 18, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · ANIMATION CANCELLING',
        title: 'THE COUNTER-WAVE PIT',
        hint: 'Strike the dummy (J / Z / Click) — a ground burst erupts 22 frames later. Jump out of it!',
      },
    ],
    createCrates: () => [],
    createDummy: () => makeDummy(560, 356),
  },

  'slope-handling': {
    id: 'slope-handling',
    worldWidth: 2200,
    worldHeight: WORLD_HEIGHT,
    spawnX: 90,
    spawnY: 340,
    terrain: SLOPE_TERRAIN,
    platforms: [
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 2200, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · SLOPE HANDLING',
        title: 'THE HILLSIDE RUN',
        hint: 'Run up & down the ramps, then let go of the keys mid-slope and see if you stay put',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  affordance: {
    id: 'affordance',
    worldWidth: 1500,
    worldHeight: WORLD_HEIGHT,
    spawnX: 90,
    spawnY: 340,
    lethalDanger: true,
    platforms: [
      { x: 0, y: 420, w: 1500, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1500, y: 0, w: 40, h: 540, kind: 'solid' },
      // (a) Spring pad — the only way over the tall pillar behind it
      { x: 250, y: 406, w: 60, h: 14, kind: 'bounce', role: 'spring', squash: 0 },
      { x: 400, y: 240, w: 130, h: 180, kind: 'solid' },
      // (b) Cracked barrier — blocks the corridor until it is struck open
      { x: 700, y: 300, w: 36, h: 120, kind: 'solid', role: 'barrier', hp: 3, maxHp: 3, homeX: 700, respawn: 0, hitFlash: 0 },
    ],
    // (c) Spike strip — touching it resets you
    dangerZones: [{ x: 920, y: 398, w: 130, h: 22, role: 'spikes' }],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · AFFORDANCE',
        title: 'THE MYSTERY ROOM',
        hint: 'Spring pad, cracked wall, spikes — which block does what? Reach the far end.',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },
};

Object.assign(SCENES, SCENES_WAVE4);

/** Signifiers room geometry (shared with the concept's overlay + X-Ray). */
export const SIGNIFIERS_FLOOR_Y = 420;
export const SIGNIFIERS_PLATE: Rect = { x: 250, y: 414, w: 64, h: 6 };
export const SIGNIFIERS_GATE: Rect = { x: 640, y: 130, w: 22, h: 290 };
export const SIGNIFIERS_GOAL: Rect = { x: 800, y: 282, w: 200, h: 58 };

const makeCoin = (id: number, x: number, y: number): Coin => ({
  id,
  x,
  y,
  r: 9,
  homeX: x,
  homeY: y,
  collected: false,
  respawn: 0,
  age: id * 0.37,
});

/** Stepped & sloped course for Foot IK: ramps (~24°), low steps (12–16px) and a kerb. */
export const FOOT_IK_TERRAIN: Vec2[] = [
  { x: 0, y: 420 },
  { x: 240, y: 420 },
  { x: 380, y: 358 },
  { x: 500, y: 358 },
  { x: 640, y: 420 },
  { x: 1380, y: 420 },
  { x: 1500, y: 362 },
  { x: 1640, y: 362 },
  { x: 1780, y: 420 },
  { x: 1900, y: 420 },
];

export const SCENES_WAVE5: Record<string, SceneDef> = {
  juice: {
    id: 'juice',
    worldWidth: 1100,
    worldHeight: WORLD_HEIGHT,
    spawnX: 110,
    spawnY: 340,
    sterileUnless: 'juice',
    platforms: [
      { x: 0, y: 420, w: 1100, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1100, y: 0, w: 40, h: 540, kind: 'solid' },
      { x: 190, y: 336, w: 120, h: 16, kind: 'ledge' },
      { x: 400, y: 278, w: 130, h: 16, kind: 'ledge' },
      { x: 880, y: 300, w: 140, h: 16, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · JUICE',
        title: 'THE COIN & COMBO ARCADE',
        hint: 'Jump, grab the coins & strike the targets (J / Z / Click) — keep the combo alive',
      },
    ],
    createCrates: () => [
      makeCrate(1, 760, 382, 2),
      makeCrate(2, 804, 382, 2),
      makeCrate(3, 782, 344, 1),
    ],
    createDummy: () => makeDummy(600, 356),
    createCoins: () => [
      makeCoin(1, 170, 392),
      makeCoin(2, 215, 392),
      makeCoin(3, 260, 392),
      makeCoin(4, 220, 306),
      makeCoin(5, 250, 306),
      makeCoin(6, 280, 306),
      makeCoin(7, 440, 248),
      makeCoin(8, 470, 248),
      makeCoin(9, 500, 248),
      makeCoin(10, 690, 392),
      makeCoin(11, 700, 340),
      makeCoin(12, 930, 270),
      makeCoin(13, 960, 270),
      makeCoin(14, 990, 270),
    ],
  },

  'animation-principles-anticipation-follow-through-overshoot': {
    id: 'animation-principles-anticipation-follow-through-overshoot',
    worldWidth: 1500,
    worldHeight: WORLD_HEIGHT,
    spawnX: 110,
    spawnY: 340,
    // Strike timeline: instant (0f startup) so OFF is a rigid snap; ON adds a real wind-up before the press fires.
    attackAnim: { startup: 0, active: 6, recovery: 12, lockMovement: false },
    platforms: [
      { x: 0, y: 420, w: 1500, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1500, y: 0, w: 40, h: 540, kind: 'solid' },
      // Elevated target plinth (90px up — a full jump) with the dummy at its far end
      { x: 760, y: 330, w: 140, h: 210, kind: 'solid' },
      // Landing pad
      { x: 1010, y: 374, w: 300, h: 16, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · ANIMATION PRINCIPLES',
        title: 'THE JUMP & STRIKE COURSE',
        hint: 'Sprint the runway, stop dead, leap onto the plinth & strike the target (J) — then land on the pad',
      },
    ],
    createCrates: () => [],
    createDummy: () => makeDummy(850, 266),
  },

  'inverse-kinematics-ik-foot-planting': {
    id: 'inverse-kinematics-ik-foot-planting',
    worldWidth: 1900,
    worldHeight: WORLD_HEIGHT,
    spawnX: 90,
    spawnY: 340,
    terrain: FOOT_IK_TERRAIN,
    footProbe: true,
    autoStep: 18,
    baseSlopeSolver: { snap: 0.2, speedMult: 1 },
    platforms: [
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1900, y: 0, w: 40, h: 540, kind: 'solid' },
      // Low stairs up and back down (12px risers), then a 16px kerb
      stairBlock(920, 60, 408),
      stairBlock(980, 60, 396),
      stairBlock(1040, 80, 384),
      stairBlock(1120, 60, 396),
      stairBlock(1180, 60, 408),
      stairBlock(1262, 30, 404),
    ],
    labels: [
      {
        x: 90,
        y: 160,
        code: 'SCENE · FOOT IK',
        title: 'THE RAMP & STAIR COURSE',
        hint: 'Walk the ramps and steps — stop with one foot on an edge and watch both feet',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  signifiers: {
    id: 'signifiers',
    worldWidth: 1100,
    worldHeight: WORLD_HEIGHT,
    spawnX: 90,
    spawnY: 340,
    puzzle: { plate: SIGNIFIERS_PLATE, goal: SIGNIFIERS_GOAL, openSeconds: 14 },
    platforms: [
      { x: 0, y: SIGNIFIERS_FLOOR_Y, w: 1100, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1100, y: 0, w: 40, h: 540, kind: 'solid' },
      // The energy gate: tall enough that no jump clears it; parked off-world while open
      {
        x: SIGNIFIERS_GATE.x,
        y: SIGNIFIERS_GATE.y,
        w: SIGNIFIERS_GATE.w,
        h: SIGNIFIERS_GATE.h,
        kind: 'solid',
        role: 'gate',
        homeX: SIGNIFIERS_GATE.x,
      },
      // Goal platform beyond the gate
      { x: 790, y: 340, w: 220, h: 18, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · SIGNIFIERS',
        title: 'THE LOCKED GATE ROOM',
        hint: 'Reach the goal platform beyond the gate — can you tell what opens it?',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },
};

Object.assign(SCENES, SCENES_WAVE5);

// ───────────────────────── Wave 6 scene geometry (shared with concepts) ─────────────────────────

export const AIM_FLOOR_Y = 420;

export const PROC_FLOOR_Y = 420;
export const PROC_PADS: Rect[] = [
  { x: 330, y: 414, w: 170, h: 6 },
  { x: 1180, y: 414, w: 190, h: 6 },
];
export const PROC_ORBS: Vec2[] = [
  { x: 640, y: 300 },
  { x: 1000, y: 200 },
  { x: 1560, y: 280 },
];

/** Bobbing centre of a procedural-animation orb at world time `t` (shared by the renderer and the head-look solver). */
export function procOrbAt(i: number, t: number): Vec2 {
  const o = PROC_ORBS[i];
  return { x: o.x + Math.sin(t * 0.9 + i * 2.1) * 10, y: o.y + Math.sin(t * 2 + i * 1.7) * 7 };
}

export const CORE_FLOOR_Y = 420;
export const CORE_ALTAR: Rect = { x: 480, y: 394, w: 100, h: 26 };
/** Low platforms / floor pickups (reachable at Tier 0) and the high-value crystals gated by tier. */
export const CORE_LAYOUT: CoreLoopDef = {
  altar: CORE_ALTAR,
  shards: [
    { x: 225, y: 306, value: 1, high: false, tierReq: 0 },
    { x: 385, y: 314, value: 1, high: false, tierReq: 0 },
    { x: 755, y: 306, value: 1, high: false, tierReq: 0 },
    { x: 830, y: 262, value: 3, high: true, tierReq: 1 },
    { x: 1250, y: 222, value: 3, high: true, tierReq: 2 },
    { x: 1740, y: 180, value: 3, high: true, tierReq: 3 },
  ],
};

export const SECRET_FLOOR_Y = 420;
export const SECRET_LAYOUT: SecretDef = {
  mass: { x: 760, y: 150, w: 240, h: 270 },
  wall: { x: 760, y: 330, w: 200, h: 90 },
  chest: { x: 880, y: 392, w: 40, h: 28 },
};

export const SCENES_WAVE6: Record<string, SceneDef> = {
  'aim-assist-magnetism': {
    id: 'aim-assist-magnetism',
    worldWidth: 1100,
    worldHeight: WORLD_HEIGHT,
    spawnX: 110,
    spawnY: 340,
    aim: true,
    platforms: [
      { x: 0, y: AIM_FLOOR_Y, w: 1100, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1100, y: 0, w: 40, h: 540, kind: 'solid' },
      { x: 170, y: 330, w: 130, h: 16, kind: 'ledge' },
      { x: 360, y: 270, w: 110, h: 16, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · AIM ASSIST',
        title: 'THE TARGET RANGE',
        hint: 'Aim with the mouse, fire with Click / J / Z — graze the fast drones',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'procedural-animation': {
    id: 'procedural-animation',
    worldWidth: 1760,
    worldHeight: WORLD_HEIGHT,
    spawnX: 110,
    spawnY: 340,
    speedPads: PROC_PADS,
    orbs: PROC_ORBS,
    platforms: [
      { x: 0, y: PROC_FLOOR_Y, w: 1760, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1760, y: 0, w: 40, h: 540, kind: 'solid' },
      { x: 560, y: 340, w: 150, h: 16, kind: 'ledge' },
      { x: 900, y: 290, w: 140, h: 16, kind: 'ledge' },
      { x: 1080, y: 350, w: 110, h: 16, kind: 'ledge' },
      { x: 1480, y: 330, w: 150, h: 16, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · PROCEDURAL ANIMATION',
        title: 'THE SHOWCASE TRACK',
        hint: 'Sprint the pads, hop the decks — watch the rig react to speed, air and the orbs',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'core-loop': {
    id: 'core-loop',
    worldWidth: 1960,
    worldHeight: WORLD_HEIGHT,
    spawnX: 110,
    spawnY: 340,
    coreLoop: CORE_LAYOUT,
    platforms: [
      { x: 0, y: CORE_FLOOR_Y, w: 1960, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1960, y: 0, w: 40, h: 540, kind: 'solid' },
      // Low platforms (Tier 0 reach)
      { x: 170, y: 336, w: 110, h: 14, kind: 'ledge' },
      { x: 330, y: 344, w: 110, h: 14, kind: 'ledge' },
      { x: 700, y: 336, w: 110, h: 14, kind: 'ledge' },
      // High-value platforms — each only reachable with the jump boost of its tier
      { x: 780, y: 292, w: 100, h: 14, kind: 'ledge' },
      { x: 1200, y: 252, w: 100, h: 14, kind: 'ledge' },
      { x: 1690, y: 210, w: 100, h: 14, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · CORE LOOP',
        title: 'THE UPGRADE ALTAR',
        hint: 'Grab shards → bank 3 at the altar → jump higher → reach the big crystals',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'discoverability-secrets': {
    id: 'discoverability-secrets',
    worldWidth: 1200,
    worldHeight: WORLD_HEIGHT,
    spawnX: 110,
    spawnY: 340,
    secret: SECRET_LAYOUT,
    platforms: [
      { x: 0, y: SECRET_FLOOR_Y, w: 1200, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1200, y: 0, w: 40, h: 540, kind: 'solid' },
      // Overhead slab of the rock mass + the real right-hand pillar (the false wall sits between them)
      { x: 760, y: 150, w: 240, h: 180, kind: 'solid' },
      { x: 960, y: 330, w: 40, h: 90, kind: 'solid' },
      { x: 220, y: 330, w: 130, h: 16, kind: 'ledge' },
      { x: 420, y: 270, w: 120, h: 16, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · DISCOVERABILITY',
        title: 'THE STONE CHAMBER',
        hint: 'Something is hidden in this room — what would make you look twice?',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },
};

Object.assign(SCENES, SCENES_WAVE6);


// ───────────────────────── Wave 7 scene geometry (shared with concepts) ─────────────────────────

/** Ragdoll stairwell: deck → three 36px steps → floor. */
export const RAG_DECK_Y = 264;
export const RAG_HOME: Vec2 = { x: 306, y: RAG_DECK_Y };

/** Dead Zones bridge: start slab, six narrowing islands, goal slab (all tops at the same height). */
export const BRIDGE_Y = 330;
export const BRIDGE_ISLANDS: Rect[] = [
  { x: 330, y: BRIDGE_Y, w: 84, h: 18 },
  { x: 480, y: BRIDGE_Y, w: 84, h: 18 },
  { x: 630, y: BRIDGE_Y, w: 72, h: 18 },
  { x: 772, y: BRIDGE_Y, w: 60, h: 18 },
  { x: 900, y: BRIDGE_Y, w: 52, h: 18 },
  { x: 1020, y: BRIDGE_Y, w: 46, h: 18 },
];

/** Flow gauntlet geometry (orb lanes are shared with the sim + concept). */
export const FLOW_FLOOR_Y = 420;
export const FLOW_ORB_LOW_Y = 404;
export const FLOW_ORB_HIGH_Y = 336;
export const FLOW_ORB_R = 13;

export const SCENES_WAVE7: Record<string, SceneDef> = {
  'ragdoll-active-ragdoll': {
    id: 'ragdoll-active-ragdoll',
    worldWidth: 1100,
    worldHeight: WORLD_HEIGHT,
    spawnX: 120,
    spawnY: 200,
    ragdoll: { home: RAG_HOME },
    platforms: [
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1100, y: 0, w: 40, h: 540, kind: 'solid' },
      stairBlock(0, 360, RAG_DECK_Y),
      stairBlock(360, 100, 300),
      stairBlock(460, 100, 336),
      stairBlock(560, 100, 372),
      stairBlock(660, 440, 420),
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · RAGDOLL',
        title: 'THE STAIRWELL',
        hint: 'Strike the dummy (J / Z / Click) — knock it off the ledge and watch it tumble down the steps',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'input-dead-zones-response-curves': {
    id: 'input-dead-zones-response-curves',
    worldWidth: 1500,
    worldHeight: WORLD_HEIGHT,
    spawnX: 120,
    spawnY: 250,
    lethalDanger: true,
    analogStick: true,
    platforms: [
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1500, y: 0, w: 40, h: 540, kind: 'solid' },
      stairBlock(0, 260, BRIDGE_Y),
      ...BRIDGE_ISLANDS.map((r): Platform => ({ x: r.x, y: r.y, w: r.w, h: r.h, kind: 'solid' })),
      stairBlock(1130, 370, BRIDGE_Y),
    ],
    dangerZones: [{ x: 0, y: 500, w: 1500, h: 60 }],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · DEAD ZONES',
        title: 'THE KNIFE-EDGE BRIDGE',
        hint: 'Steer with A / D or drag the stick — stand still on a plank and see if you drift off',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'variable-reward': {
    id: 'variable-reward',
    worldWidth: 1000,
    worldHeight: WORLD_HEIGHT,
    spawnX: 300,
    spawnY: 340,
    lootCrates: { respawn: 1.6 },
    platforms: [
      { x: 0, y: 420, w: 1000, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1000, y: 0, w: 40, h: 540, kind: 'solid' },
      { x: 120, y: 322, w: 130, h: 16, kind: 'ledge' },
      { x: 750, y: 322, w: 130, h: 16, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · VARIABLE REWARD',
        title: 'THE LOOT-CRATE ARENA',
        hint: 'Jump & strike the crates (J / Z / Click) again and again — what falls out?',
      },
    ],
    createCrates: () => [makeCrate(1, 470, 382, 1), makeCrate(2, 166, 284, 1), makeCrate(3, 796, 284, 1)],
    createDummy: () => null,
  },

  flow: {
    id: 'flow',
    worldWidth: 1200,
    worldHeight: WORLD_HEIGHT,
    spawnX: 120,
    spawnY: 340,
    flowArena: true,
    platforms: [
      { x: 0, y: FLOW_FLOOR_Y, w: 1200, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1200, y: 0, w: 40, h: 540, kind: 'solid' },
      { x: 330, y: 322, w: 110, h: 14, kind: 'ledge' },
      { x: 690, y: 322, w: 110, h: 14, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · FLOW',
        title: 'THE COIN GAUNTLET',
        hint: 'Collect coins, hop the low orbs — don\'t jump into the high ones',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
    createCoins: () => [
      makeCoin(1, 230, 392),
      makeCoin(2, 270, 392),
      makeCoin(3, 350, 294),
      makeCoin(4, 385, 294),
      makeCoin(5, 420, 294),
      makeCoin(6, 520, 392),
      makeCoin(7, 560, 392),
      makeCoin(8, 710, 294),
      makeCoin(9, 745, 294),
      makeCoin(10, 780, 294),
      makeCoin(11, 900, 392),
      makeCoin(12, 940, 392),
      makeCoin(13, 1040, 330),
      makeCoin(14, 1085, 330),
    ],
  },
};

Object.assign(SCENES, SCENES_WAVE7);

// ───────────────────────── Wave 8 scene geometry ─────────────────────────

/** Risk vs Reward vault: wide safe floor below, a spiked slab in the middle, and a high-wire route of small platforms above it. */
export const VAULT_SLAB: Rect = { x: 380, y: 332, w: 760, h: 24 };
export const VAULT_SPIKES: Rect = { x: 380, y: 314, w: 760, h: 18 };
export const VAULT_UPPER: Rect[] = [
  { x: 340, y: 240, w: 70, h: 14 },
  { x: 470, y: 240, w: 56, h: 14 },
  { x: 600, y: 222, w: 48, h: 14 },
  { x: 740, y: 240, w: 48, h: 14 },
  { x: 890, y: 222, w: 48, h: 14 },
  { x: 1030, y: 240, w: 56, h: 14 },
];
export const VAULT_STAIRS: Rect[] = [
  { x: 60, y: 376, w: 80, h: 14 },
  { x: 150, y: 322, w: 80, h: 14 },
  { x: 240, y: 268, w: 80, h: 14 },
];

const makeRelic = (id: number, x: number, y: number): Coin => ({ ...makeCoin(id, x, y), r: 13, relic: true });

export const SCENES_WAVE8: Record<string, SceneDef> = {
  'readability-telegraphing': {
    id: 'readability-telegraphing',
    worldWidth: SENT_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 170,
    spawnY: 360,
    sentinelArena: true,
    platforms: [
      { x: 0, y: SENT_FLOOR_Y, w: SENT_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: SENT_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · TELEGRAPHING',
        title: 'THE SENTINEL ARENA',
        hint: 'Low beam: jump · High beam: stay grounded · Shockwave: hop it — can you read the attack in time?',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'weight-heft': {
    id: 'weight-heft',
    worldWidth: 1000,
    worldHeight: WORLD_HEIGHT,
    spawnX: 200,
    spawnY: 196,
    heftArena: true,
    gravityBase: 0.55,
    sterileUnless: 'weight-heft',
    moveBaseline: { groundAccel: Infinity, groundDecel: Infinity, airAccel: Infinity, airDecel: Infinity },
    platforms: [
      { x: 0, y: HEFT_FLOOR_Y, w: 1000, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1000, y: 0, w: 40, h: 540, kind: 'solid' },
      { x: 140, y: 252, w: 210, h: 16, kind: 'solid' },
      { x: 20, y: 372, w: 70, h: 14, kind: 'ledge' },
      { x: 70, y: 314, w: 70, h: 14, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · WEIGHT & HEFT',
        title: 'THE SMASH ARENA',
        hint: 'Step off the platform, then run in and strike (J / Z / Click) the armoured anvil',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'risk-vs-reward': {
    id: 'risk-vs-reward',
    worldWidth: 1500,
    worldHeight: WORLD_HEIGHT,
    spawnX: 120,
    spawnY: 380,
    riskVault: true,
    lethalDanger: true,
    platforms: [
      { x: 0, y: VAULT_FLOOR_Y, w: 1500, h: 110, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: 1500, y: 0, w: 40, h: 540, kind: 'solid' },
      { ...VAULT_SLAB, kind: 'solid' },
      ...VAULT_STAIRS.map((r): Platform => ({ ...r, kind: 'ledge' })),
      ...VAULT_UPPER.map((r): Platform => ({ ...r, kind: 'solid' })),
    ],
    dangerZones: [{ ...VAULT_SPIKES, role: 'spikes' }],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · RISK VS REWARD',
        title: 'THE TWO-ROUTE VAULT',
        hint: 'Walk the safe floor for steady coins — or climb the high wire over the spikes for relics',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
    createCoins: () => [
      ...Array.from({ length: 13 }, (_, i) => makeCoin(1 + i, 230 + i * 80, 402)),
      makeRelic(101, 498, 206),
      makeRelic(102, 624, 188),
      makeRelic(103, 694, 150),
      makeRelic(104, 764, 206),
      makeRelic(105, 914, 188),
      makeRelic(106, 1058, 206),
    ],
  },

  'rubber-banding-difficulty': {
    id: 'rubber-banding-difficulty',
    worldWidth: RACE_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: RACE_START_X - 14,
    spawnY: 360,
    raceTrack: true,
    speedPads: RACE_PADS,
    platforms: [
      { x: 0, y: RACE_FLOOR_Y, w: RACE_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: RACE_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · RUBBER-BANDING',
        title: 'THE HURDLE SPRINT',
        hint: 'Hold D to run, jump the hurdles, hit the boost pads — beat your rival to the finish line',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },
};

Object.assign(SCENES, SCENES_WAVE8);

// ───────────────────────── Wave 9 scene geometry ─────────────────────────

/** Meaningful Choice: tunnel roof / mid-lane floor, hurdles, sky stairs and sky decks. */
export const CHOICE_SLAB: Rect = { x: 560, y: 330, w: 1140, h: 20 };
export const CHOICE_WALL: Rect = { x: 900, y: 330, w: 44, h: 90 };
export const CHOICE_HURDLES: Rect[] = [
  { x: 820, y: 250, w: 40, h: 80 },
  { x: 1180, y: 250, w: 40, h: 80 },
];
export const CHOICE_STAIRS: Rect[] = [
  { x: 600, y: 262, w: 70, h: 14 },
  { x: 700, y: 194, w: 70, h: 14 },
];
export const CHOICE_DECKS: Rect[] = [
  { x: 1040, y: 194, w: 140, h: 14 },
  { x: 1450, y: 194, w: 140, h: 14 },
  { x: 1860, y: 194, w: 140, h: 14 },
];

const MOM_FLOORS: Rect[] = (() => {
  const out: Rect[] = [];
  let x = 0;
  for (const c of MOM_CHASMS) {
    out.push({ x, y: MOM_FLOOR_Y, w: c.x0 - x, h: 120 });
    x = c.x1;
  }
  out.push({ x, y: MOM_FLOOR_Y, w: MOM_WORLD_W - x, h: 120 });
  return out;
})();

export const SCENES_WAVE9: Record<string, SceneDef> = {
  'momentum-preservation': {
    id: 'momentum-preservation',
    worldWidth: MOM_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 140,
    spawnY: 360,
    momentumRun: true,
    platforms: [
      ...MOM_FLOORS.map((r): Platform => ({ ...r, kind: 'solid' })),
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: MOM_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    dangerZones: MOM_CHASMS.map((c) => ({ x: c.x0, y: MOM_FLOOR_Y, w: c.x1 - c.x0, h: 120 })),
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · MOMENTUM',
        title: 'THE TURBO CHASM',
        hint: 'Hit the boost pad at full speed and jump at the edge — does your speed survive the leap?',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'feedback-layering-sound-visual-haptic': {
    id: 'feedback-layering-sound-visual-haptic',
    worldWidth: DOJO_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 330,
    spawnY: 360,
    feedbackDojo: true,
    sterileUnless: 'feedback-layering-sound-visual-haptic',
    platforms: [
      { x: 0, y: DOJO_FLOOR_Y, w: DOJO_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: DOJO_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · FEEDBACK LAYERS',
        title: 'THE COMBO DOJO',
        hint: 'Strike the armoured gong (J / Z / Click) — chain hits and feel every channel land',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  emergence: {
    id: 'emergence',
    worldWidth: EMG_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 196,
    spawnY: 360,
    emergenceChamber: true,
    platforms: [
      { x: 0, y: EMG_FLOOR_Y, w: EMG_PIT.x0, h: 120, kind: 'solid' },
      { x: EMG_PIT.x1, y: EMG_FLOOR_Y, w: EMG_WORLD_W - EMG_PIT.x1, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: EMG_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
      { ...EMG_GATE_HOME, kind: 'solid', role: 'gate' },
    ],
    dangerZones: [{ x: EMG_PIT.x0, y: EMG_FLOOR_Y, w: EMG_PIT.x1 - EMG_PIT.x0, h: 120 }],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · EMERGENCE',
        title: 'THE SYSTEMIC VAULT',
        hint: 'Strike the fan switch, then the brazier — let the rules open the gate (no script!)',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'meaningful-choice': {
    id: 'meaningful-choice',
    worldWidth: CHOICE_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 44,
    spawnY: 360,
    choiceChamber: true,
    platforms: [
      { x: 0, y: CHOICE_FLOOR_Y, w: CHOICE_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: CHOICE_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
      { ...CHOICE_SLAB, kind: 'solid' },
      { ...CHOICE_WALL, kind: 'solid', role: 'stone', hp: 3, maxHp: 3 },
      ...CHOICE_HURDLES.map((r): Platform => ({ ...r, kind: 'solid' })),
      ...CHOICE_STAIRS.map((r): Platform => ({ ...r, kind: 'ledge' })),
      ...CHOICE_DECKS.map((r): Platform => ({ ...r, kind: 'ledge' })),
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · MEANINGFUL CHOICE',
        title: 'THE THREE-ROUTE CHAMBER',
        hint: 'Equip a shrine (walk onto it, strike it, or press 1 / 2 / 3), then pick a route that fits your build',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },
};

Object.assign(SCENES, SCENES_WAVE9);

// ───────────────────────── Wave 10 scene geometry ─────────────────────────

export const SCENES_WAVE10: Record<string, SceneDef> = {
  'root-motion': {
    id: 'root-motion',
    worldWidth: RM_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 160,
    spawnY: 360,
    rootMotionRun: true,
    moveBaseline: { groundAccel: Infinity, groundDecel: Infinity },
    platforms: [
      { x: 0, y: RM_FLOOR_Y, w: RM_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: RM_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · ROOT MOTION',
        title: 'THE STRIDE RUNWAY',
        hint: 'Run (A / D) and lunge (J / Z / Click) — watch the planted foot against the floor rulers',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'haptics-rumble': {
    id: 'haptics-rumble',
    worldWidth: HAP_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 120,
    spawnY: 360,
    hapticsArena: true,
    platforms: [
      { x: 0, y: HAP_FLOOR_Y, w: HAP_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: HAP_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
      { ...HAP_LEDGE, kind: 'ledge' },
      { ...HAP_SPRING, kind: 'bounce' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · HAPTICS',
        title: 'THE TACTILE ARENA',
        hint: 'Walk stone → gravel → metal, drop off the ledge, strike the dummy, ride the spring — feel each surface',
      },
    ],
    createCrates: () => [],
    createDummy: () => makeDummy(HAP_DUMMY_X, HAP_FLOOR_Y - 64),
  },

  'mastery-curve': {
    id: 'mastery-curve',
    worldWidth: MC_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 70,
    spawnY: 360,
    masteryCourse: true,
    moveBaseline: { groundAccel: Infinity, groundDecel: Infinity },
    platforms: [
      { x: 0, y: MC_FLOOR_Y, w: MC_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: MC_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
      ...MC_DECKS.map((r): Platform => ({ ...r, kind: 'ledge', role: 'shortcut' })),
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · MASTERY CURVE',
        title: 'THE LOW-FLOOR SPEEDRUN',
        hint: 'Run left to right — the ground is safe, the high decks and pads are for the skilled',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'meta-loop': {
    id: 'meta-loop',
    worldWidth: META_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 90,
    spawnY: 360,
    metaChamber: true,
    moveBaseline: { groundAccel: Infinity, groundDecel: Infinity },
    platforms: [
      { x: 0, y: META_FLOOR_Y, w: META_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: META_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
      { ...META_BLOCK, kind: 'solid' },
      { ...META_MID_LEDGE, kind: 'ledge' },
      { ...META_VAULT, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · META LOOP',
        title: 'THE 10-SECOND EXTRACTION',
        hint: 'Grab shards and reach the gate before the clock runs out — what you bank carries to the next run',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },
};

Object.assign(SCENES, SCENES_WAVE10);

// ───────────────────────── Wave 11 scene geometry ─────────────────────────

export const SCENES_WAVE11: Record<string, SceneDef> = {
  'motion-matching': {
    id: 'motion-matching',
    worldWidth: MM_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 1200,
    spawnY: 360,
    motionArena: true,
    moveBaseline: { groundAccel: 4200, groundDecel: 4200 },
    platforms: [
      { x: 0, y: MM_FLOOR_Y, w: MM_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: MM_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · MOTION MATCHING',
        title: 'THE AGILITY ARENA',
        hint: 'Sprint (A / D), cut hard left ↔ right, jump and plant — watch whether the legs keep up with your intent',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'adaptive-triggers': {
    id: 'adaptive-triggers',
    worldWidth: TRIG_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 140,
    spawnY: 360,
    triggerRange: true,
    platforms: [
      { x: 0, y: TRIG_FLOOR_Y, w: TRIG_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: TRIG_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · ADAPTIVE TRIGGERS',
        title: 'THE CHARGE RANGE',
        hint: 'Hold J / Z / Mouse to pull the trigger — 1 / 2 / 3 swaps Bow · Rifle · Jammed',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'turn-rate-sensitivity-curves': {
    id: 'turn-rate-sensitivity-curves',
    worldWidth: TURN_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: TURN_PIVOT.x - 14,
    spawnY: 420,
    turretGallery: true,
    platforms: [
      { x: 0, y: TURN_FLOOR_Y, w: TURN_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: TURN_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · TURN CURVES',
        title: 'THE TURRET GALLERY',
        hint: 'Mouse left / right of centre (or A / D) is the stick — fire with J / Z / Click',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'difficulty-curve-pacing': {
    id: 'difficulty-curve-pacing',
    worldWidth: PACE_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 150,
    spawnY: 360,
    pacingGauntlet: true,
    moveBaseline: { groundAccel: Infinity, groundDecel: Infinity },
    platforms: [
      { x: 0, y: PACE_FLOOR_Y, w: PACE_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: PACE_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · DIFFICULTY PACING',
        title: 'THE FOUR-STAGE GAUNTLET',
        hint: 'Run and jump to the finish flag — spikes and drones come in waves',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },
};

Object.assign(SCENES, SCENES_WAVE11);

export const SCENES_WAVE12: Record<string, SceneDef> = {
  'systemic-design': {
    id: 'systemic-design',
    worldWidth: SYS_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 60,
    spawnY: 360,
    systemicRoom: true,
    moveBaseline: { groundAccel: Infinity, groundDecel: Infinity },
    platforms: [
      { x: 0, y: SYS_FLOOR_Y, w: SYS_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: SYS_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
      { x: SYS_GATE_HOME.x, y: SYS_GATE_HOME.y, w: SYS_GATE_HOME.w, h: SYS_GATE_HOME.h, kind: 'solid', role: 'gate' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · SYSTEMIC DESIGN',
        title: 'THE CHEMISTRY ROOM',
        hint: 'Push (walk) or strike (J / Z) the metal crate to bridge coil → puddle → gate',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'sandbox-toybox': {
    id: 'sandbox-toybox',
    worldWidth: TOY_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 120,
    spawnY: 360,
    toyboxArena: true,
    platforms: [
      { x: 0, y: TOY_FLOOR_Y, w: TOY_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: TOY_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · SANDBOX TOYBOX',
        title: 'THE TOYBOX',
        hint: 'No goal, no timer — bounce, strike and knock things over (J / Z = swing)',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'environmental-storytelling': {
    id: 'environmental-storytelling',
    worldWidth: STORY_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 70,
    spawnY: 360,
    storyChamber: true,
    platforms: [
      { x: 0, y: STORY_FLOOR_Y, w: STORY_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: STORY_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
      // Broken balcony and the toppled guardian's body
      { x: 900, y: 342, w: 150, h: 16, kind: 'ledge' },
      { x: 1180, y: 384, w: 230, h: 36, kind: 'solid' },
      { x: 1520, y: 336, w: 160, h: 16, kind: 'ledge' },
      // Shattered crystal pedestal
      { x: 1790, y: 396, w: 120, h: 24, kind: 'solid' },
      // Altar steps + dais
      { x: 2170, y: 396, w: 100, h: 24, kind: 'solid' },
      { x: 2270, y: 368, w: 300, h: 52, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · ENV STORYTELLING',
        title: 'THE RUINED SANCTUARY',
        hint: 'No text, no dialogue — walk to the altar and read what happened here',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'ambient-life': {
    id: 'ambient-life',
    worldWidth: AMB_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 70,
    spawnY: 360,
    ambientCourtyard: true,
    platforms: [
      { x: 0, y: AMB_FLOOR_Y, w: AMB_WORLD_W, h: 120, kind: 'solid' },
      { x: -30, y: 0, w: 30, h: 540, kind: 'solid' },
      { x: AMB_WORLD_W, y: 0, w: 40, h: 540, kind: 'solid' },
      // Terraces rising and falling across the courtyard
      { x: 520, y: 366, w: 250, h: 54, kind: 'solid' },
      { x: 770, y: 312, w: 260, h: 108, kind: 'solid' },
      { x: 1030, y: 258, w: 300, h: 162, kind: 'solid' },
      { x: 1330, y: 258, w: 220, h: 162, kind: 'solid' },
      { x: 1550, y: 312, w: 260, h: 108, kind: 'solid' },
      { x: 1810, y: 366, w: 250, h: 54, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · AMBIENT LIFE',
        title: 'THE QUIET COURTYARD',
        hint: 'Stroll the terraces — approach the birds, brush the lanterns, watch the world answer',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },
};

Object.assign(SCENES, SCENES_WAVE12);

const WALLS_FOR = (w: number): Platform[] => [
  { x: -30, y: -400, w: 30, h: 940, kind: 'solid' },
  { x: w, y: -400, w: 40, h: 940, kind: 'solid' },
];

export const SCENES_WAVE13: Record<string, SceneDef> = {
  'golden-path': {
    id: 'golden-path',
    worldWidth: GOLD_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 70,
    spawnY: 360,
    goldenCavern: true,
    platforms: [
      { x: 0, y: GOLD_FLOOR_Y, w: GOLD_WORLD_W, h: 120, kind: 'solid' },
      ...WALLS_FOR(GOLD_WORLD_W),
      { ...GOLD_WALL_A, kind: 'solid' },
      { ...GOLD_WALL_B, kind: 'solid' },
      ...GOLD_MAIN_LEDGES.map((r): Platform => ({ ...r, kind: 'ledge' })),
      ...GOLD_ALCOVE_LEDGES.map((r): Platform => ({ ...r, kind: 'ledge' })),
      { ...GOLD_NOOK, kind: 'solid' },
      { ...GOLD_NOOK_WALL, kind: 'solid' },
      { ...GOLD_NOOK_CAP, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · GOLDEN PATH',
        title: 'THE FORKED CAVERN',
        hint: 'Find the way out on the far right — side alcoves are dead ends',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  breadcrumbing: {
    id: 'breadcrumbing',
    worldWidth: CRUMB_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 100,
    spawnY: 360,
    crumbChasm: true,
    followY: { anchorY: 400, min: -250, max: 40 },
    platforms: [
      ...WALLS_FOR(CRUMB_WORLD_W),
      ...CRUMB_PLATS.map((r): Platform => ({ ...r, kind: 'solid' })),
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · BREADCRUMBING',
        title: 'THE LEAPING CHASM',
        hint: 'Blind jumps over the pit, then climb — collect the sparks to learn the arc',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'weenies-landmarks-navigation-magnets': {
    id: 'weenies-landmarks-navigation-magnets',
    worldWidth: LM_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 70,
    spawnY: 360,
    landmarkVista: true,
    platforms: [...WALLS_FOR(LM_WORLD_W), ...LM_TERRACES.map((r): Platform => ({ ...r, kind: 'solid' }))],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · LANDMARKS',
        title: 'THE TERRACE VISTA',
        hint: 'Cross the terraces — head for whatever towers on the horizon',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'teach-by-doing': {
    id: 'teach-by-doing',
    worldWidth: TEACH_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 70,
    spawnY: 360,
    teachRoom: true,
    platforms: [
      { x: 0, y: TEACH_FLOOR_Y, w: TEACH_PIT.x, h: 120, kind: 'solid' },
      { x: TEACH_PIT.x, y: TEACH_FLOOR_Y + 44, w: TEACH_PIT.w, h: 80, kind: 'solid' },
      { x: TEACH_PIT.x + TEACH_PIT.w, y: TEACH_FLOOR_Y, w: TEACH_WORLD_W - TEACH_PIT.x - TEACH_PIT.w, h: 120, kind: 'solid' },
      ...WALLS_FOR(TEACH_WORLD_W),
      { x: TEACH_CRYSTAL2.x, y: TEACH_CRYSTAL2.y, w: TEACH_CRYSTAL2.w, h: TEACH_CRYSTAL2.h, kind: 'solid', role: 'barrier', hp: TEACH_CRYSTAL2.hp, maxHp: TEACH_CRYSTAL2.hp },
      { x: TEACH_CRYSTAL3.x, y: TEACH_CRYSTAL3.y, w: TEACH_CRYSTAL3.w, h: TEACH_CRYSTAL3.h, kind: 'solid', role: 'barrier', hp: TEACH_CRYSTAL3.hp, maxHp: TEACH_CRYSTAL3.hp },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · TEACH BY DOING',
        title: 'THE THREE-BEAT TEMPLE',
        hint: 'Walk right — Jump (Space) and Strike (J / Z) are learned by playing',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'diegetic-ui': {
    id: 'diegetic-ui',
    worldWidth: DIEG_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 120,
    spawnY: 360,
    diegeticArena: true,
    platforms: [
      { x: 0, y: DIEG_FLOOR_Y, w: DIEG_WORLD_W, h: 120, kind: 'solid' },
      ...WALLS_FOR(DIEG_WORLD_W),
      { x: 480, y: 330, w: 170, h: 16, kind: 'ledge' },
      { x: 1180, y: 320, w: 190, h: 16, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · DIEGETIC UI',
        title: 'THE ENERGY ARENA',
        hint: 'Strike (J / Z) costs a pip · air-dash with Jump · keep an eye on your energy',
      },
    ],
    createCrates: () => [makeCrate(1, 860, 382, 2), makeCrate(2, 904, 382, 2), makeCrate(3, 1500, 382, 2)],
    createDummy: () => makeDummy(1020, 356),
  },
};

Object.assign(SCENES, SCENES_WAVE13);

export const SCENES_WAVE14: Record<string, SceneDef> = {
  'player-agency': {
    id: 'player-agency',
    worldWidth: AGENCY_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 80,
    spawnY: 360,
    agencyVault: true,
    platforms: [
      { x: 0, y: AGENCY_FLOOR_Y, w: AGENCY_TRENCH_X, h: 120, kind: 'solid' },
      { x: AGENCY_TRENCH_X, y: AGENCY_TRENCH_Y, w: AGENCY_SHAFT_X1 - AGENCY_TRENCH_X, h: 40, kind: 'solid' },
      { x: AGENCY_SHAFT_X1, y: AGENCY_FLOOR_Y, w: AGENCY_WORLD_W - AGENCY_SHAFT_X1, h: 120, kind: 'solid' },
      ...WALLS_FOR(AGENCY_WORLD_W),
      // fortress wall: top segment, smashable door, solid base, and the lower doorway (plug when sealed)
      { x: AGENCY_WALL_X, y: AGENCY_WALL_TOP, w: AGENCY_WALL_W, h: AGENCY_DOOR_Y0 - AGENCY_WALL_TOP, kind: 'solid', tag: 'ag-wall' },
      { x: AGENCY_WALL_X, y: AGENCY_DOOR_Y0, w: AGENCY_WALL_W, h: AGENCY_DOOR_Y1 - AGENCY_DOOR_Y0, kind: 'solid', role: 'barrier', hp: 2, maxHp: 2, tag: 'ag-door' },
      { x: AGENCY_WALL_X, y: AGENCY_DOOR_Y1, w: AGENCY_WALL_W, h: AGENCY_LOW_Y0 - AGENCY_DOOR_Y1, kind: 'solid', tag: 'ag-wall' },
      { x: AGENCY_WALL_X, y: -400, w: AGENCY_WALL_W, h: AGENCY_WALL_TOP + 400, kind: 'solid', tag: 'ag-upper' },
      { x: AGENCY_WALL_X, y: AGENCY_LOW_Y0, w: AGENCY_WALL_W, h: AGENCY_LOW_Y1 - AGENCY_LOW_Y0, kind: 'solid', tag: 'ag-lower' },
      ...AGENCY_RAFTS.map((r): Platform => ({ ...r, kind: 'ledge' })),
      ...AGENCY_STEPS.map((r): Platform => ({ ...r, kind: 'ledge' })),
      { x: AGENCY_WALL_X + AGENCY_WALL_W, y: AGENCY_DOOR_Y1, w: AGENCY_SHAFT_X1 - AGENCY_WALL_X - AGENCY_WALL_W, h: 16, kind: 'ledge' },
      { ...AGENCY_SPRING, kind: 'bounce' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · PLAYER AGENCY',
        title: 'THE FORTRESS VAULT',
        hint: 'Reach the vault on the far side — choose your own way in',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'player-expression': {
    id: 'player-expression',
    worldWidth: EXPR_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 90,
    spawnY: 360,
    styleArena: true,
    platforms: [
      { x: 0, y: EXPR_FLOOR_Y, w: EXPR_WORLD_W, h: 120, kind: 'solid' },
      ...WALLS_FOR(EXPR_WORLD_W),
      ...EXPR_LEDGES.map((r): Platform => ({ ...r, kind: 'ledge' })),
      ...EXPR_PADS.map((r): Platform => ({ ...r, kind: 'bounce' })),
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · PLAYER EXPRESSION',
        title: 'THE STYLE ARENA',
        hint: 'Strike (J) · bounce off pads · air-dash with Jump · mix your moves, never spam',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'points-of-interest-density': {
    id: 'points-of-interest-density',
    worldWidth: POI_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 70,
    spawnY: 360,
    poiStretch: true,
    platforms: [
      { x: 0, y: POI_FLOOR_Y, w: POI_WORLD_W, h: 120, kind: 'solid' },
      ...WALLS_FOR(POI_WORLD_W),
      ...Array.from({ length: POI_MAX }, (): Platform => ({ x: -5000, y: POI_FLOOR_Y - 10, w: 56, h: 10, kind: 'bounce', tag: 'poi-spring' })),
      ...Array.from({ length: POI_MAX }, (): Platform => ({ x: -5000, y: 262, w: 110, h: 14, kind: 'ledge', tag: 'poi-vista' })),
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · POI DENSITY',
        title: 'THE LONG ROAD',
        hint: 'Run right across 2400 px — how long until something catches your eye?',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'collections-completionism': {
    id: 'collections-completionism',
    worldWidth: COL_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 80,
    spawnY: 360,
    relicGallery: true,
    platforms: [
      { x: 0, y: COL_FLOOR_Y, w: COL_WORLD_W, h: 120, kind: 'solid' },
      ...WALLS_FOR(COL_WORLD_W),
      ...COL_LEDGES.map((r): Platform => ({ ...r, kind: 'ledge' })),
      { ...COL_STEP, kind: 'solid' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · COLLECTIONS',
        title: 'THE RELIC GALLERY',
        hint: 'Eight numbered relics hide on the ledges — find the whole set',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'daily-rhythm-day-night-routines': {
    id: 'daily-rhythm-day-night-routines',
    worldWidth: RHY_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 70,
    spawnY: 360,
    villageTerrace: true,
    platforms: [
      { x: 0, y: RHY_FLOOR_Y, w: RHY_WORLD_W, h: 120, kind: 'solid' },
      ...WALLS_FOR(RHY_WORLD_W),
      ...RHY_LEDGES.map((r): Platform => ({ ...r, x: -5000, homeX: r.x, kind: 'ledge', tag: 'rh-moon' })),
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · DAY / NIGHT RHYTHM',
        title: 'THE VILLAGE TERRACE',
        hint: 'Wander the terrace — the village keeps its own clock',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },
};

Object.assign(SCENES, SCENES_WAVE14);

export const SCENES_WAVE15: Record<string, SceneDef> = {
  'intrinsic-vs-extrinsic-motivation': {
    id: 'intrinsic-vs-extrinsic-motivation',
    worldWidth: IM_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 80,
    spawnY: 360,
    trickPark: true,
    platforms: [
      { x: 0, y: IM_FLOOR_Y, w: IM_WORLD_W, h: 120, kind: 'solid' },
      ...WALLS_FOR(IM_WORLD_W),
      ...IM_PADS.map((r, i): Platform => ({ ...r, x: -5000, homeX: r.x, kind: 'bounce', tag: `im-pad-${i}` })),
      ...IM_LEDGES.map((r, i): Platform => ({ ...r, x: -5000, homeX: r.x, kind: 'ledge', tag: `im-ledge-${i}` })),
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · INTRINSIC vs EXTRINSIC',
        title: 'THE TRICK PARK',
        hint: 'Run the park — is it fun to play, or just a checklist to grind?',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'onboarding-first-time-user-experience-ftue': {
    id: 'onboarding-first-time-user-experience-ftue',
    worldWidth: FT_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 70,
    spawnY: 360,
    ftueVista: true,
    platforms: [
      { x: 0, y: FT_FLOOR_Y, w: FT_WORLD_W, h: 120, kind: 'solid' },
      ...WALLS_FOR(FT_WORLD_W),
      { ...FT_LEDGE, kind: 'ledge' },
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · FTUE',
        title: 'THE FIRST 30 SECONDS',
        hint: 'Move → Jump → Strike → reach the goal flag — how fast does it get fun?',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'social-presence': {
    id: 'social-presence',
    worldWidth: SP_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 60,
    spawnY: 360,
    ghostShrine: true,
    platforms: [
      { x: 0, y: SP_FLOOR_Y, w: SP_WORLD_W, h: 120, kind: 'solid' },
      ...WALLS_FOR(SP_WORLD_W),
      ...SP_LEDGES.map((r): Platform => ({ ...r, kind: 'ledge' })),
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · SOCIAL PRESENCE',
        title: 'THE SHARED SHRINE',
        hint: 'Climb the shrine — jump (Space) or chime (J / Z) near other travellers',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  'photo-mode': {
    id: 'photo-mode',
    worldWidth: PH_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 70,
    spawnY: 360,
    photoVista: true,
    platforms: [
      { x: 0, y: PH_FLOOR_Y, w: PH_WORLD_W, h: 120, kind: 'solid' },
      ...WALLS_FOR(PH_WORLD_W),
      ...PH_PADS.map((r): Platform => ({ ...r, kind: 'bounce', tag: 'ph-pad' })),
      ...PH_LEDGES.map((r): Platform => ({ ...r, kind: 'ledge', tag: 'ph-ledge' })),
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · PHOTO MODE',
        title: 'THE GLOWING RUINS',
        hint: 'Leap off a pad, strike (J) mid-air — then press P to freeze the frame',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },

  replayability: {
    id: 'replayability',
    worldWidth: RP_WORLD_W,
    worldHeight: WORLD_HEIGHT,
    spawnX: 70,
    spawnY: 360,
    runChamber: true,
    platforms: [
      { x: 0, y: RP_FLOOR_Y, w: RP_WORLD_W, h: 120, kind: 'solid' },
      ...WALLS_FOR(RP_WORLD_W),
      ...Array.from({ length: RP_LEDGE_N }, (_, i): Platform => ({ x: RP_BASE.ledges[i].x, y: RP_BASE.ledges[i].y, w: RP_LEDGE_W, h: 14, kind: 'ledge', tag: 'rp-ledge' })),
      ...Array.from({ length: RP_PAD_N }, (_, i): Platform => ({ x: RP_BASE.pads[i], y: RP_FLOOR_Y - 10, w: 64, h: 10, kind: 'bounce', tag: 'rp-pad' })),
    ],
    labels: [
      {
        x: 90,
        y: 145,
        code: 'SCENE · REPLAYABILITY',
        title: 'THE RUN CHAMBER',
        hint: 'Reach the right portal (or NEW RUN / R) — is Run 5 any different from Run 1?',
      },
    ],
    createCrates: () => [],
    createDummy: () => null,
  },
};

Object.assign(SCENES, SCENES_WAVE15);

export function getScene(sceneId: string): SceneDef {
  return SCENES[sceneId] ?? SCENES.sandbox;
}
