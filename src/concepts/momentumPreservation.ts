import {
  MOM_CHASMS,
  MOM_GROUND_DRAG,
  MOM_LAND_GRACE,
  PLATFORMER_PHYSICS,
  ballisticArc,
  definePlatformerConcept,
} from '../stages/platformer/api';

const CORAL = '#E85D3F';
const GOLD = '#FDE68A';
const CAP = PLATFORMER_PHYSICS.moveSpeed;

interface MomentumConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

const retention = (p: Record<string, number>) => Math.max(0.5, Math.min(1, (p.retention ?? 92) / 100));
const boostOf = (p: Record<string, number>) => Math.max(1.4, Math.min(2.4, p.boost ?? 1.85));

export const momentumPreservationConcept = definePlatformerConcept<MomentumConceptState>({
  id: 'momentum-preservation',
  shortName: 'Momentum',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'retention',
      label: 'Momentum Retention',
      min: 50,
      max: 100,
      step: 1,
      defaultValue: 92,
      unit: '%',
      detents: [50, 75, 92, 100],
      format: (v) => `${Math.round(v)}%`,
    },
    {
      id: 'boost',
      label: 'Boost Speed',
      min: 1.4,
      max: 2.4,
      step: 0.05,
      defaultValue: 1.85,
      unit: '×',
      detents: [1.4, 1.85, 2.4],
      format: (v) => `${v.toFixed(2)}×`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, the turbo pad is a lie: you sprint across it at nearly double speed, and the instant your feet leave the pad — or leave the ground — the game hard-clamps you back to the normal run speed. You jump at the lip of the chasm with all that glorious speed and drop dead short of the far side, a red CLAMPED callout flashing the speed you just lost. ON, the speed you built is yours: the afterimages stream behind you, the jump carries the full boost across the gap, a quick landing keeps you flying, and a second leap clears the next chasm. Speedrunning stops being a trick you do on one tile and becomes a flow you can hold.',
    whyItWorks:
      'Most character controllers treat horizontal speed as "approach the target speed": any velocity above it is pulled back down by the same acceleration that spins you up. That is exactly the wrong model for boosts, slopes, springs and dashes, whose entire purpose is to push you past the run cap. Preserving momentum means only the excess over the cap is treated differently — it decays slowly through the air (excess × retention^dt) and while you are briefly in contact with the ground after a landing, and bleeds faster on sustained ground friction. The retention slider is that per-second decay: at 100% speed is never lost, at 50% a boost fades inside a single jump. A chasm sized between "jump at the cap" and "jump at boost speed" makes the difference binary and instantly legible.',
    tryThis:
      'OFF first: run right, hit the turbo pad and jump at the lip of the chasm — watch the CLAMPED −NNN px/s callout and fall short. Switch ON and repeat: the same jump now clears the gap and you can chain straight into the second chasm. Drag Momentum Retention down to 50% to see the boost bleed away mid-air, and up to 100% for a lossless carry. Drag Boost Speed from 1.4× (barely enough) to 2.4× (overshoots into a rocket). Turn on X-Ray for the speed-over-cap bar, the velocity-trail ghosts, the peak-speed marker and the two predicted jump arcs: clamped vs preserved.',
    examples: ['Sonic the Hedgehog (rolling speed carries through jumps)', 'Super Mario Bros. (running jump distance)', 'Celeste (dash and wavedash momentum)', 'Titanfall 2 (slide-hop and wallrun speed)', 'Quake / Half-Life (bunny-hop air strafing)'],
    promptTip:
      'Build a high-speed runway with a turbo boost pad leading directly into a wide chasm and secondary landing platforms. The pad raises target run speed to a Boost Speed multiplier (1.4–2.4×, default 1.85×) of MOVE_SPEED while grounded on it. Baseline OFF: the instant the hero leaves the pad or the ground, hard-clamp |vx| back to MOVE_SPEED. ON: run the normal accel step, then if the player holds the direction of travel and |vx| > MOVE_SPEED, preserve the excess: excess = (|vx| − MOVE_SPEED) × retention^(dt × f) where retention is 50–100% (default 92%) per second, f = 1 airborne or within 0.25 s of a landing, and f = 6 on sustained ground friction; return max(accel-integrated vx, MOVE_SPEED + excess). X-Ray shows a live speed-over-cap bar with a cap tick and peak marker, afterimage ghosts while above MOVE_SPEED, and predicted jump arcs for clamped vs preserved speed. Telemetry: Speed (px/s), Over-Cap Bonus (+%), Peak Speed.',
  },
  createState: () => ({ _: 0 }),
  pipelines: {
    horizontalVelocity(base, ctx, move) {
      const prev = move.prevVx;
      const spd = Math.abs(prev);
      // Nothing above the cap, no held direction, or reversing: the baseline integrator is already right
      if (move.dir === 0 || spd <= CAP + 1 || Math.sign(prev) !== move.dir) return base;
      const m = ctx.world.momentum;
      const grace = !move.grounded || (m ? m.sinceLand < MOM_LAND_GRACE : false);
      const f = grace ? 1 : MOM_GROUND_DRAG;
      const excess = (spd - CAP) * Math.pow(retention(ctx.params), move.dt * f);
      const kept = move.dir * (CAP + excess);
      return Math.abs(kept) > Math.abs(base) ? kept : base;
    },
  },
  renderWorld(g, { world }) {
    const p = world.player;
    const spd = Math.abs(p.vx);
    if (spd < CAP * 1.1) return;
    // Speed lines trailing the hero
    const u = Math.min(1, (spd / CAP - 1) / 1.1);
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const y = p.y + 4 + i * 6.5;
      const len = 26 + u * 70 + ((i * 17 + Math.floor(world.time * 30)) % 5) * 7;
      const x0 = p.facing === 1 ? p.x - 6 : p.x + p.w + 6;
      g.strokeStyle = i % 2 === 0 ? `rgba(253, 230, 138, ${0.35 + u * 0.4})` : `rgba(232, 93, 63, ${0.3 + u * 0.4})`;
      g.lineWidth = i % 2 === 0 ? 2.5 : 1.5;
      g.beginPath();
      g.moveTo(x0, y);
      g.lineTo(x0 - p.facing * len, y);
      g.stroke();
    }
    g.lineCap = 'butt';
  },
  renderXray(g, { world, params }) {
    const m = world.momentum;
    if (!m) return;
    const p = world.player;
    const spd = Math.abs(p.vx);
    const boost = boostOf(params);

    // Velocity trail ghosts (only exist while above normal run speed)
    for (const gh of m.ghosts) {
      const a = Math.max(0, 1 - gh.age / 0.42);
      g.strokeStyle = `rgba(232, 93, 63, ${0.65 * a})`;
      g.fillStyle = `rgba(232, 93, 63, ${0.16 * a})`;
      g.lineWidth = 1.5;
      g.fillRect(gh.x, gh.y, p.w, p.h);
      g.strokeRect(gh.x, gh.y, p.w, p.h);
    }

    // Predicted jump arcs from the current speed: hard-clamped vs momentum-preserved
    if (p.grounded && spd > 20) {
      const sign = Math.sign(p.vx);
      const x0 = p.x + p.w / 2;
      const y0 = p.y + p.h;
      const clamped = ballisticArc(x0, y0, sign * Math.min(spd, CAP), PLATFORMER_PHYSICS.jumpVelocity, PLATFORMER_PHYSICS.gravity, y0, 90);
      const kept = ballisticArc(x0, y0, sign * Math.max(spd, CAP), PLATFORMER_PHYSICS.jumpVelocity, PLATFORMER_PHYSICS.gravity, y0, 90);
      const draw = (pts: { x: number; y: number }[], color: string) => {
        g.strokeStyle = color;
        g.lineWidth = 2;
        g.setLineDash([6, 5]);
        g.beginPath();
        g.moveTo(x0, y0);
        for (const q of pts) g.lineTo(q.x, q.y);
        g.stroke();
        g.setLineDash([]);
        const end = pts[pts.length - 1];
        if (end) {
          g.fillStyle = color;
          g.fillRect(end.x - 3, end.y - 3, 6, 6);
        }
      };
      draw(clamped, 'rgba(255, 255, 255, 0.45)');
      draw(kept, CORAL);
    }

    // Peak-speed marker
    if (m.peak > CAP + 4) {
      g.strokeStyle = GOLD;
      g.lineWidth = 1.5;
      g.setLineDash([3, 4]);
      g.beginPath();
      g.moveTo(m.peakX, m.peakY - 44);
      g.lineTo(m.peakX, m.peakY + 24);
      g.stroke();
      g.setLineDash([]);
      g.font = '700 9px "JetBrains Mono", monospace';
      g.fillStyle = GOLD;
      g.fillText(`PEAK ${Math.round(m.peak)}`, m.peakX - 22, m.peakY - 50);
    }
    // Chasm lip guides
    g.fillStyle = 'rgba(255,255,255,0.4)';
    g.font = '700 9px "JetBrains Mono", monospace';
    for (const c of MOM_CHASMS) g.fillText(`${Math.round(c.x1 - c.x0)} px`, c.x0 + 4, 400);

    // Speed-over-cap panel (screen-pinned)
    const w = 226;
    const h = 108;
    const x = world.camera.x + world.viewW - w - 14;
    const y = world.camera.y + 50;
    g.fillStyle = 'rgba(5, 5, 8, 0.9)';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);
    g.font = '700 9px "JetBrains Mono", monospace';
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillText('SPEED OVER CAP', x + 8, y + 14);
    const bw = w - 20;
    const maxV = CAP * boost * 1.08;
    const scale = (v: number) => Math.min(bw, (v / maxV) * bw);
    g.fillStyle = '#1B1B22';
    g.fillRect(x + 10, y + 22, bw, 16);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillRect(x + 10, y + 22, scale(Math.min(spd, CAP)), 16);
    if (spd > CAP) {
      g.fillStyle = CORAL;
      g.fillRect(x + 10 + scale(CAP), y + 22, scale(spd) - scale(CAP), 16);
    }
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + 10 + scale(CAP), y + 18);
    g.lineTo(x + 10 + scale(CAP), y + 42);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.65)';
    g.fillText(`CAP ${CAP}`, x + 10 + scale(CAP) - 18, y + 54);
    if (m.peak > 1) {
      g.strokeStyle = GOLD;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x + 10 + scale(m.peak), y + 20);
      g.lineTo(x + 10 + scale(m.peak), y + 40);
      g.stroke();
    }
    g.fillStyle = spd > CAP ? CORAL : 'rgba(255,255,255,0.8)';
    g.fillText(`${Math.round(spd)} px/s   +${Math.round(Math.max(0, (spd / CAP - 1) * 100))}% over cap`, x + 10, y + 72);
    g.fillStyle = GOLD;
    g.fillText(`PEAK ${Math.round(m.peak)} px/s`, x + 10, y + 86);
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.fillText(`retention ${Math.round(retention(params) * 100)}%  ·  boost ${boost.toFixed(2)}×`, x + 10, y + 100);
  },
  getReadout({ world, params, enabled }) {
    const m = world.momentum;
    if (!m) return '';
    const spd = Math.abs(world.player.vx);
    const over = Math.max(0, (spd / CAP - 1) * 100);
    const keep = enabled ? `${Math.round(retention(params ?? {}) * 100)}%` : 'CLAMPED';
    return `SPEED ${Math.round(spd)} px/s · OVER-CAP BONUS +${Math.round(over)}% · PEAK SPEED ${Math.round(m.peak)} px/s · RETENTION ${keep}`;
  },
});
