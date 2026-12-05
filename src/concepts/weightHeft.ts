import { HEFT_FLOOR_Y, HEFT_KG, HEFT_PX_PER_M, PLATFORMER_PHYSICS, definePlatformerConcept } from '../stages/platformer/api';

const CORAL = '#E85D3F';

interface HeftConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

const mass = (p: Record<string, number>) => Math.max(0.6, Math.min(2.4, p.mass ?? 1.5));

function arrow(g: CanvasRenderingContext2D, x0: number, y0: number, dx: number, dy: number, color: string) {
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ux = dx / len;
  const uy = dy / len;
  g.strokeStyle = '#050507';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x0 + dx, y0 + dy);
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x0 + dx, y0 + dy);
  g.stroke();
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x0 + dx, y0 + dy);
  g.lineTo(x0 + dx - ux * 9 - uy * 5, y0 + dy - uy * 9 + ux * 5);
  g.lineTo(x0 + dx - ux * 9 + uy * 5, y0 + dy - uy * 9 - ux * 5);
  g.closePath();
  g.fill();
}

export const weightHeftConcept = definePlatformerConcept<HeftConceptState>({
  id: 'weight-heft',
  shortName: 'Weight & Heft',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'mass',
      label: 'Mass / Heft Scale',
      min: 0.6,
      max: 2.4,
      step: 0.1,
      defaultValue: 1.5,
      unit: '×',
      detents: [0.6, 1, 1.5, 2.4],
      format: (v) => `${v.toFixed(1)}×`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, the hero is a balloon: it hits full speed the instant you touch a key, drifts down under a feeble gravity, lands without a sound or a speck of dust, and its strikes are polite little taps that do not even nudge the anvil. ON, the same hero has mass. Pushing off takes a beat to build speed, stopping takes a slide, a long drop comes down fast and ends in a crouch, a low thud, a puff of dust, a cracked crater and a small camera thump — and when you run in and strike, all that momentum goes into the blow and the armoured anvil is blasted across the arena.',
    whyItWorks:
      'Weight is not a sprite — it is a handful of numbers that all point the same way. Momentum is p = m·v, so a heavier body needs a bigger impulse (J = Δp = F·Δt) to change speed: with a fixed motor force the acceleration is a = F/m, so heavy characters take longer to get going and longer to stop. A heavier feel also falls faster, lands with a larger impulse (J = m·Δv), and — crucially — the feedback scales with that impulse: crouch depth, dust, camera dip, sub-bass thump and the hit-impulse transferred to what you strike. Remove any one of them and the weight evaporates; deliver all of them together and 80 kg of pixels feels like 80 kg.',
    tryThis:
      'OFF: run and strike the anvil, then walk off the platform — nothing happens, nothing sounds. Switch ON at 1.5× and do it again: feel the ramp-up, hear the low thump on landing, then sprint in and swing to launch the anvil across the room. Drag Mass to 0.6× for a light, snappy hero and 2.4× for a lumbering tank, and compare how far the anvil flies. Turn on X-Ray to see the live momentum vectors (p = m·v), the landing impulse in N·s, and the inertia gauge filling as you build speed.',
    examples: ['Dark Souls (heavy armour weights)', 'Monster Hunter (greatsword & hammer)', 'God of War (2018)', 'Hollow Knight (Nail swings & landings)', 'Celeste vs. Ori (light vs. heavy movement)'],
    promptTip:
      'Add a Mass/Heft Scale slider (0.6–2.4×, default 1.5) that drives every channel of weight together: horizontal acceleration a ≈ F/m^1.4 (deliberate ramp-up and a braking slide), rise gravity ≈ 0.9+0.25m and fall gravity ≈ 1+0.55m, a landing response proportional to the impact impulse J = m·|vy| (crouch squash, dust particles, a ground crater, a low-frequency WebAudio sine thump falling to ~28 Hz, and a small camera dip), and a strike whose launch speed on a target is proportional to momentum m·(|vx| + swing speed). With the feature OFF use floaty low gravity, instant max-speed acceleration, no landing feedback and a zero-recoil tap. X-Ray draws momentum arrows p = m·v, the last landing impulse in N·s and an inertia build-up gauge.',
  },
  createState: () => ({ _: 0 }),
  pipelines: {
    gravityMult: (_base, { params, world }) => {
      const m = mass(params);
      return world.player.vy < 0 ? 0.9 + 0.25 * m : 1 + 0.55 * m;
    },
    horizontalVelocity: (_base, { params }, move) => {
      const m = mass(params);
      const k = 1 / Math.pow(m, 1.4);
      const accel = (move.grounded ? 1500 : 900) * k;
      const decel = (move.grounded ? 2000 : 700) * k;
      const speedingUp = move.dir !== 0 && move.prevVx * move.dir >= 0 && Math.abs(move.targetVx) > Math.abs(move.prevVx);
      const rate = speedingUp ? accel : decel;
      const v = move.prevVx;
      if (v < move.targetVx) return Math.min(move.targetVx, v + rate * move.dt);
      if (v > move.targetVx) return Math.max(move.targetVx, v - rate * move.dt);
      return v;
    },
    spriteScale: (scale, { world }) => {
      const c = world.heft?.crouch ?? 0;
      return { x: scale.x * (1 + 0.3 * c), y: scale.y * (1 - 0.34 * c) };
    },
    cameraOffset: (offset, { world }) => {
      const t = world.heft?.thud ?? 0;
      if (t < 0.01) return offset;
      return { x: offset.x, y: offset.y + t * 9 * (0.6 + 0.4 * Math.cos(world.time * 52)), angle: offset.angle };
    },
  },
  renderWorld(g, { world }) {
    const h = world.heft;
    if (!h) return;
    // Landing craters: dark dent, radial cracks and an expanding dust ring
    for (const c of h.craters) {
      const fade = Math.max(0, 1 - c.age / 2.6);
      g.save();
      g.globalAlpha = 0.85 * fade;
      g.fillStyle = '#050507';
      g.beginPath();
      g.ellipse(c.x, HEFT_FLOOR_Y + 2, c.size * 0.55, 3.5, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#050507';
      g.lineWidth = 1.6;
      for (let i = -2; i <= 2; i++) {
        g.beginPath();
        g.moveTo(c.x + i * c.size * 0.1, HEFT_FLOOR_Y + 1);
        g.lineTo(c.x + i * c.size * 0.28, HEFT_FLOOR_Y + 5 + Math.abs(i) * 1.5);
        g.stroke();
      }
      if (c.age < 0.5) {
        const u = c.age / 0.5;
        g.globalAlpha = (1 - u) * 0.55;
        g.strokeStyle = '#D6C7B2';
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(c.x, HEFT_FLOOR_Y - 2, c.size * (0.4 + u * 1.5), 4 + u * 6, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
    }
    // Inertia streaks behind a fast, heavy hero
    const p = world.player;
    if (h.inertia > 0.55 && p.grounded) {
      const dir = p.vx > 0 ? -1 : 1;
      g.fillStyle = 'rgba(232, 93, 63, 0.22)';
      for (let i = 1; i <= 3; i++) {
        g.fillRect(p.x + p.w / 2 + dir * (i * 12) - 6, p.y + p.h - 12 - i * 4, 12 + h.mass * 4, 3);
      }
    }
  },
  renderXray(g, { world }) {
    const h = world.heft;
    if (!h) return;
    const p = world.player;
    const m = h.mass;
    const kgPerPx = (HEFT_KG * m) / HEFT_PX_PER_M;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    // Momentum vectors in the world (p = m·v): px (coral), py (blue), resultant (white)
    const sc = 0.055 / m;
    const dx = Math.max(-150, Math.min(150, p.vx * m * sc * 1.6));
    const dy = Math.max(-150, Math.min(150, p.vy * m * sc * 1.6));
    arrow(g, cx, cy, dx, 0, CORAL);
    arrow(g, cx, cy, 0, dy, '#60A5FA');
    arrow(g, cx, cy, dx, dy, '#FFFFFF');
    g.font = '700 9px "JetBrains Mono", monospace';
    g.fillStyle = '#FFFFFF';
    g.fillText('p = m·v', cx + 14, cy - 26);
    // Anvil velocity
    const a = h.anvil;
    if (Math.abs(a.vx) + Math.abs(a.vy) > 20) {
      arrow(g, a.x + a.w / 2, a.y + a.h / 2, Math.max(-160, Math.min(160, a.vx * 0.12)), Math.max(-120, Math.min(120, a.vy * 0.12)), '#FDE68A');
    }

    // Panel
    const w = 214;
    const ph = 156;
    const x = world.camera.x + world.viewW - w - 14;
    const y = world.camera.y + 50;
    g.fillStyle = 'rgba(5, 5, 8, 0.9)';
    g.fillRect(x, y, w, ph);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, ph);
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillText('FORCE · MOMENTUM  p = m·v', x + 8, y + 14);
    const row = (label: string, value: string, yy: number, col = 'rgba(255,255,255,0.85)') => {
      g.fillStyle = 'rgba(255,255,255,0.5)';
      g.fillText(label, x + 10, yy);
      g.fillStyle = col;
      g.fillText(value, x + 112, yy);
    };
    row('MASS m', `${(HEFT_KG * m).toFixed(0)} kg  (${m.toFixed(1)}×)`, y + 32);
    row('VELOCITY v', `${(p.vx / HEFT_PX_PER_M).toFixed(1)} · ${(p.vy / HEFT_PX_PER_M).toFixed(1)} m/s`, y + 47);
    row('MOMENTUM |p|', `${Math.round(Math.hypot(h.px, h.py))} N·s`, y + 62, CORAL);
    row('LANDING J=Δp', `${Math.round(h.lastImpulse)} N·s`, y + 77, '#60A5FA');
    row('STRIKE IMPULSE', `${Math.round(h.lastStrike)} N·s`, y + 92, '#FDE68A');
    // Inertia gauge
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fillText('INERTIA BUILD-UP', x + 10, y + 112);
    g.fillStyle = '#1B1B22';
    g.fillRect(x + 10, y + 118, w - 20, 10);
    g.fillStyle = CORAL;
    g.fillRect(x + 10, y + 118, (w - 20) * h.inertia, 10);
    g.strokeStyle = '#050507';
    g.lineWidth = 1.5;
    g.strokeRect(x + 10, y + 118, w - 20, 10);
    const accel = (1500 / Math.pow(m, 1.4)) / PLATFORMER_PHYSICS.moveSpeed;
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.fillText(`full speed in ≈ ${(1 / accel).toFixed(2)} s`, x + 10, y + 144);
  },
  getReadout({ world, params, enabled }) {
    const h = world.heft;
    if (!h) return '';
    const scale = enabled ? `${mass(params).toFixed(1)}×` : '1.0× (WEIGHTLESS)';
    return `MASS SCALE ${scale} · LAST IMPACT ${Math.round(h.lastImpulse)} N·s · MOMENTUM ${Math.round(Math.hypot(h.px, h.py))} N·s`;
  },
});
