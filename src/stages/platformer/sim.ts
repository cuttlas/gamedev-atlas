import { soundEngine } from '../../engine/audio';
import type { PedalConfig, SimInput } from '../../engine/types';
import {
  PLATFORMER_PHYSICS,
  platformPhase,
  type ConceptRuntimeContext,
  type HorizontalMove,
  type Platform,
  type PlatformerConceptModule,
  type PlatformerEventMap,
  type SfxMod,
  type Vec2,
  type WorldSnapshot,
} from './api';
import { getScene, type SceneDef } from './level';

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
  | 'platformRate';

/** Mantle only while rising slower than this (px/s) — i.e. falling or near the jump apex. */
const LEDGE_MAX_RISE_VY = 150;
/** Visual glide rate (1/s) for step-up / ledge-mantle offsets. */
const STEP_VISUAL_DECAY = 20;

/**
 * Scenes with scripted moving platforms mutate their platform rects every tick, so each sim
 * (main + A/B raw twin) needs its own copy. Static scenes keep sharing the module-level arrays.
 */
function instantiateScene(sceneId: string): SceneDef {
  const base = getScene(sceneId);
  if (!base.platforms.some((p) => p.motion)) return base;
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
      },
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
      if (o === ignore || o.kind === 'ledge') continue;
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

  private spawnParticles(x: number, y: number, color: string, count: number, speed = 180) {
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
    const dir = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) as -1 | 0 | 1;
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

    if (input.jumpJustPressed) {
      this.emit('jumpPressed', { grounded: p.grounded });
    }

    if (dir !== 0) {
      p.facing = dir;
    }
    const airSpeedMult = p.grounded ? 1 : this.runNumberPipeline('airSpeedMult', 1);
    const targetVx = dir * MOVE_SPEED * airSpeedMult;

    // Baseline accel/decel (px/s²). Scenes may override these to define a sharper OFF state;
    // `Infinity` snaps straight to the target.
    const mb = this.scene.moveBaseline;
    const accelRate = p.grounded ? (mb?.groundAccel ?? GROUND_ACCEL) : (mb?.airAccel ?? AIR_ACCEL);
    const decelRate = p.grounded ? (mb?.groundDecel ?? accelRate) : (mb?.airDecel ?? accelRate);
    // Speeding up = moving toward a faster target in the same direction; anything else is braking / turning.
    const speedingUp = dir !== 0 && p.vx * dir >= 0 && Math.abs(targetVx) > Math.abs(p.vx);
    const rate = speedingUp ? accelRate : decelRate;
    const prevVx = p.vx;
    if (p.vx < targetVx) {
      p.vx = rate === Infinity ? targetVx : Math.min(targetVx, p.vx + rate * dt);
    } else if (p.vx > targetVx) {
      p.vx = rate === Infinity ? targetVx : Math.max(targetVx, p.vx - rate * dt);
    }
    p.vx = this.runHorizontalVelocity(p.vx, { dir, prevVx, targetVx, grounded: p.grounded, dt });

    let canJump = p.grounded;
    for (const rt of this.runtimes.values()) {
      if (!rt.enabled || !rt.module.pipelines?.canJump) continue;
      canJump = rt.module.pipelines.canJump(canJump, this.makeCtx(rt));
    }

    let wantJump = input.jumpJustPressed;
    for (const rt of this.runtimes.values()) {
      if (!rt.enabled || !rt.module.pipelines?.wantJump) continue;
      wantJump = rt.module.pipelines.wantJump(wantJump, this.makeCtx(rt));
    }

    if (canJump && wantJump) {
      const fromCoyote = !p.grounded;
      const fromBuffer = !input.jumpJustPressed;
      p.vy = JUMP_VELOCITY;
      p.grounded = false;
      p.jumpCutArmed = true;
      this.emit('jumped', {
        fromCoyote,
        fromBuffer,
        x: p.x + p.w / 2,
        y: p.y + p.h,
      });
      this.spawnParticles(p.x + p.w / 2, p.y + p.h, '#D6C7B2', 5, 95);
      if (this.playAudio) {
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
    p.vy = Math.min(MAX_FALL_SPEED, p.vy + GRAVITY * gravityMult * dt);

    // Move & collide X
    const ledgeMargin = Math.max(0, this.runNumberPipeline('ledgeMargin', 0));
    const stepHeight = Math.max(0, this.runNumberPipeline('stepHeight', 0));
    p.x += p.vx * dt;
    for (const plat of this.scene.platforms) {
      if (plat.kind === 'ledge') continue;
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

    // Move & collide Y
    const prevBottom = p.y + p.h;
    const prevTop = p.y;
    const preImpactVy = p.vy;
    const cornerMargin = Math.max(0, this.runNumberPipeline('cornerMargin', 0));
    p.y += p.vy * dt;
    p.grounded = false;

    for (const plat of this.scene.platforms) {
      if (plat.kind === 'ledge') {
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
      if (this.playAudio) {
        const sfx = this.runSfxMod('land');
        soundEngine.playLand(sfx.pitch, sfx.volume);
      }
    }

    if (this.scene.lethalDanger && this.scene.dangerZones) {
      for (const dz of this.scene.dangerZones) {
        if (this.overlaps(p.x, p.y, p.w, p.h, dz.x, dz.y, dz.w, dz.h)) {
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

    // Attack / Strike
    if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    if (p.attackTimer > 0) p.attackTimer = Math.max(0, p.attackTimer - dt);

    if (input.attackJustPressed && p.attackCooldown <= 0) {
      p.attackTimer = 0.14;
      p.attackCooldown = 0.24;
      p.attackHitIds.clear();
      this.emit('swing', { x: p.x + p.w / 2, y: p.y + p.h / 2, facing: p.facing });
      if (this.playAudio) {
        const sfx = this.runSfxMod('swing');
        soundEngine.playSwing(sfx.pitch, sfx.volume);
      }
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
            crate.respawnTimer = 3.2;
            this.spawnParticles(crate.x + crate.w / 2, crate.y + crate.h / 2, '#D99B52', 14, 240);
            this.emit('crateBroken', { x: crate.x + crate.w / 2, y: crate.y + crate.h / 2 });
          } else {
            this.spawnParticles(crate.x + crate.w / 2, crate.y + crate.h / 2, '#E8C492', 7, 150);
          }
          this.emit('hit', {
            target: 'crate',
            heavy: broke,
            x: crate.x + crate.w / 2,
            y: crate.y + crate.h / 2,
          });
          if (this.playAudio) {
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
        this.spawnParticles(d.x + d.w / 2, d.y + 22, '#F2EADB', 10, 210);
        this.emit('hit', {
          target: 'dummy',
          heavy: true,
          x: d.x + d.w / 2,
          y: d.y + 24,
        });
        if (this.playAudio) {
          const sfx = this.runSfxMod('hit');
          soundEngine.playHit(sfx.pitch, sfx.volume, true);
        }
      }
    }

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

    this.updateCamera(viewportWidth);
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
      if (other.kind === 'ledge') continue;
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
