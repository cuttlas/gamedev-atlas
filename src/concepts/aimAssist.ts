import { AIM, definePlatformerConcept, droneAt, predictBolt, type Vec2, type WorldSnapshot } from '../stages/platformer/api';
import { AIM_FLOOR_Y } from '../stages/platformer/level';

const ACCENT = '#E85D3F';
const GOLD = '#FDE68A';
const DEG = Math.PI / 180;

interface AimAssistState {
  /** Unused today — kept so the concept owns an (empty) state bag like every other module. */
  _: number;
}

function assistFrom(params: Record<string, number>) {
  return { cone: (params.cone ?? 12) * DEG, pull: Math.max(0, Math.min(1, (params.pull ?? 75) / 100)) };
}

/** True when a live bolt is magnetized, or a bolt fired this instant would lock onto a drone. */
function isLocked(world: WorldSnapshot, params: Record<string, number>): boolean {
  const a = world.aim;
  if (!a) return false;
  if (a.bolts.some((b) => b.lock >= 0)) return true;
  return predictBolt(a.mx, a.my, a.aimAngle, world.time, assistFrom(params), AIM_FLOOR_Y).lock >= 0;
}

function polyline(g: CanvasRenderingContext2D, pts: Vec2[]) {
  g.beginPath();
  pts.forEach((q, i) => (i === 0 ? g.moveTo(q.x, q.y) : g.lineTo(q.x, q.y)));
  g.stroke();
}

function reticle(g: CanvasRenderingContext2D, x: number, y: number, t: number) {
  const r = 24 - 3 * Math.sin(t * 8);
  g.save();
  g.translate(x, y);
  g.rotate(t * 1.6);
  g.strokeStyle = GOLD;
  g.lineWidth = 2.5;
  for (let k = 0; k < 4; k++) {
    g.rotate(Math.PI / 2);
    g.beginPath();
    g.moveTo(r, -r + 8);
    g.lineTo(r, -r);
    g.lineTo(r - 8, -r);
    g.stroke();
  }
  g.restore();
}

export const aimAssistConcept = definePlatformerConcept<AimAssistState>({
  id: 'aim-assist-magnetism',
  shortName: 'Aim Assist',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'cone',
      label: 'Cone Angle',
      min: 4,
      max: 22,
      step: 1,
      defaultValue: 12,
      unit: '°',
      detents: [4, 12, 22],
      format: (v) => `${Math.round(v)}°`,
    },
    {
      id: 'pull',
      label: 'Pull Strength',
      min: 20,
      max: 100,
      step: 5,
      defaultValue: 75,
      unit: '%',
      detents: [20, 75, 100],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'You aim at a drone and fire — and the shot connects even though your crosshair was a hair behind a fast target. The bolt visibly curls in the last stretch toward the drone it was "almost" aimed at, so near-misses turn into hits and the range feels generous instead of fiddly. OFF, every bolt flies dead straight along your raw aim: graze the edge of a quick oscillating drone and the shot sails clean past, and you start doubting your own hands.',
    whyItWorks:
      'Aim assist ("bullet magnetism") is a small, bounded correction layered on top of the player\'s intent: each tick the projectile looks for the nearest target whose bearing lies inside a narrow cone around its current heading, locks it (with hysteresis so the lock does not flicker), and rotates its heading toward the target with an exponential pull, heading += Δθ · (1 − e^(−k·dt)). Because the cone is small and the pull is smooth, the player still feels in control — the assist only rescues shots that were already nearly right. Pull Strength sets how aggressively it steers; Cone Angle sets how wrong your aim is allowed to be before the assist ignores you.',
    tryThis:
      'Move the mouse over the range and fire with Click (or J / Z with the keyboard) at the fast patrolling drone on the right, aiming slightly behind it. Compare OFF vs ON: count Hits / Shots and watch the accuracy %. Then drag Cone Angle down to 4° (only near-perfect aim is rescued) and Pull Strength to 20% (a weak nudge), and up to 22° / 100% for an obviously over-sticky "aimbot" feel. Turn on X-Ray to see the cone, the raw dashed aim ray, the bent magnetized trajectory and the lock reticle.',
    examples: ['Halo', 'Call of Duty', 'Gears of War', 'Fortnite (controller)', 'Super Mario Odyssey (Cappy throw)'],
    promptTip:
      'Add bullet magnetism to a projectile weapon: when a bolt is fired, each tick find the nearest target whose bearing is within a configurable cone (default ±12°) of the bolt\'s current heading, lock it with hysteresis (release if the bearing exceeds 2.4× the cone), and rotate the heading toward it with heading += wrapAngle(bearing − heading) · (1 − exp(−14·pull·dt)). Keep the cone small and the pull smooth so it rescues near-misses without taking control away, and expose cone angle and pull strength as tuning knobs (higher for gamepad, lower for mouse).',
  },
  createState: () => ({ _: 0 }),
  renderXray(g, { params, world }) {
    const a = world.aim;
    if (!a) return;
    const assist = assistFrom(params);
    const t = world.time;
    g.font = '700 10px "JetBrains Mono", monospace';

    // Drone hitboxes + captured-target reticles
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = 1.5;
    g.setLineDash([3, 4]);
    for (const d of a.drones) {
      g.beginPath();
      g.arc(d.x, d.y, AIM.droneR + AIM.boltR, 0, Math.PI * 2);
      g.stroke();
    }
    g.setLineDash([]);

    // Magnetism cone from the muzzle toward the aim point
    const R = 520;
    g.fillStyle = 'rgba(232, 93, 63, 0.10)';
    g.strokeStyle = 'rgba(232, 93, 63, 0.55)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(a.mx, a.my);
    g.arc(a.mx, a.my, R, a.aimAngle - assist.cone, a.aimAngle + assist.cone);
    g.closePath();
    g.fill();
    g.stroke();

    // Raw aim ray (dashed) vs the bent, magnetized trajectory (solid accent)
    const raw = predictBolt(a.mx, a.my, a.aimAngle, t, null, AIM_FLOOR_Y);
    const bent = predictBolt(a.mx, a.my, a.aimAngle, t, assist, AIM_FLOOR_Y);
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 1.5;
    g.setLineDash([6, 6]);
    polyline(g, raw.path);
    g.setLineDash([]);
    g.strokeStyle = ACCENT;
    g.lineWidth = 3;
    g.lineJoin = 'round';
    polyline(g, bent.path);
    const end = bent.path[bent.path.length - 1];
    g.fillStyle = bent.hit >= 0 ? GOLD : ACCENT;
    g.fillRect(end.x - 3, end.y - 3, 6, 6);

    // Lock reticle on the captured drone (predicted lock, or any live magnetized bolt's target)
    const locks = new Set<number>();
    if (bent.lock >= 0) locks.add(bent.lock);
    for (const b of a.bolts) if (b.lock >= 0) locks.add(b.lock);
    for (const i of locks) {
      const d = droneAt(i, t);
      reticle(g, d.x, d.y, t);
      g.fillStyle = GOLD;
      g.fillText('LOCK', d.x + 26, d.y - 18);
    }

    // Labels
    g.fillStyle = 'rgba(255,255,255,0.8)';
    const rawEnd = raw.path[Math.min(raw.path.length - 1, 18)];
    g.fillText('RAW AIM', rawEnd.x + 6, rawEnd.y - 8);
    g.fillStyle = ACCENT;
    const bentMid = bent.path[Math.min(bent.path.length - 1, 30)];
    g.fillText('MAGNETIZED', bentMid.x + 6, bentMid.y + 16);
    g.fillText(`CONE ±${Math.round(params.cone)}° · PULL ${Math.round(params.pull)}%`, a.mx - 40, a.my - 42);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillText(a.aimSource === 'mouse' ? 'AIM: CURSOR' : 'AIM: KEYS (HOLD SPACE = STEEPER)', a.mx - 40, a.my - 56);
  },
  getReadout({ world, params, enabled }) {
    const a = world.aim;
    if (!a) return '';
    const acc = a.shots > 0 ? Math.round((a.hits / a.shots) * 100) : 0;
    const base = `HITS ${a.hits} / SHOTS ${a.shots} · ACCURACY ${acc}%`;
    if (enabled === false) return `${base} · LOCK FREE · NO ASSIST (RAW AIM)`;
    return `${base} · LOCK ${isLocked(world, params) ? 'LOCKED' : 'FREE'}`;
  },
});
