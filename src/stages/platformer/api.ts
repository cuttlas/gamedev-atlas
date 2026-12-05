import type { ConceptExplainer, KnobParamDef } from '../../engine/types';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Platform extends Rect {
  kind: 'solid' | 'ledge' | 'bounce';
}

export interface Crate {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  broken: boolean;
  respawnTimer: number;
  hitFlash: number;
  wobble: number;
}

export interface Dummy {
  x: number;
  y: number;
  w: number;
  h: number;
  hitFlash: number;
  tilt: number;
  tiltVel: number;
  hitCount: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  wasGrounded: boolean;
  attackTimer: number;
  attackCooldown: number;
  attackHitIds: Set<number>;
  lastLedgeX: number;
  lastLedgeY: number;
}

export interface WorldSnapshot {
  tick: number;
  time: number;
  player: PlayerState;
  camera: {
    x: number;
    y: number;
    baseX: number;
    baseY: number;
    shakeX: number;
    shakeY: number;
    shakeAngle: number;
  };
  crates: Crate[];
  dummy: Dummy | null;
  particles: Particle[];
  frozen: boolean;
  seed: number;
}

export type PlatformerEventMap = {
  leftGround: { x: number; y: number; vx: number };
  jumpPressed: { grounded: boolean };
  jumped: { fromCoyote: boolean; fromBuffer: boolean; x: number; y: number };
  landed: { impactVy: number; x: number; y: number };
  swing: { x: number; y: number; facing: 1 | -1 };
  hit: { target: 'crate' | 'dummy'; heavy: boolean; x: number; y: number };
  crateBroken: { x: number; y: number };
};

export interface SfxMod {
  pitch: number;
  volume: number;
}

export interface PlatformerPipelines {
  canJump: (base: boolean, world: WorldSnapshot) => boolean;
  wantJump: (base: boolean, world: WorldSnapshot) => boolean;
  isFrozen: (base: boolean, world: WorldSnapshot) => boolean;
  spriteScale: (base: Vec2, world: WorldSnapshot) => Vec2;
  cameraOffset: (base: { x: number; y: number; angle: number }, world: WorldSnapshot) => { x: number; y: number; angle: number };
  sfxMod: (base: SfxMod, eventName: string, rng: () => number) => SfxMod;
}

export interface ConceptRuntimeContext<S extends object = Record<string, unknown>> {
  params: Record<string, number>;
  state: S;
  world: WorldSnapshot;
  rng: () => number;
}

export interface PlatformerConceptModule<S extends object = Record<string, unknown>> {
  id: string;
  shortName: string;
  category: string;
  color: string;
  stage: 'platformer';
  params: KnobParamDef[];
  explainer: ConceptExplainer;
  createState: () => S;
  onTick?: (dt: number, ctx: ConceptRuntimeContext<S>) => void;
  onEvent?: <K extends keyof PlatformerEventMap>(
    event: K,
    payload: PlatformerEventMap[K],
    ctx: ConceptRuntimeContext<S>
  ) => void;
  pipelines?: Partial<{
    canJump: (ok: boolean, ctx: ConceptRuntimeContext<S>) => boolean;
    wantJump: (want: boolean, ctx: ConceptRuntimeContext<S>) => boolean;
    isFrozen: (frozen: boolean, ctx: ConceptRuntimeContext<S>) => boolean;
    spriteScale: (scale: Vec2, ctx: ConceptRuntimeContext<S>) => Vec2;
    cameraOffset: (
      offset: { x: number; y: number; angle: number },
      ctx: ConceptRuntimeContext<S>
    ) => { x: number; y: number; angle: number };
    sfxMod: (mod: SfxMod, eventName: string, ctx: ConceptRuntimeContext<S>) => SfxMod;
  }>;
  renderXray?: (
    g: CanvasRenderingContext2D,
    ctx: ConceptRuntimeContext<S>
  ) => void;
  getReadout?: (ctx: ConceptRuntimeContext<S>) => string;
}

export function definePlatformerConcept<S extends object>(
  mod: PlatformerConceptModule<S>
): PlatformerConceptModule<S> {
  return mod;
}
