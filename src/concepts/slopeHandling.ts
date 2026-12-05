import { definePlatformerConcept } from '../stages/platformer/api';

interface SlopeState {
  hops: number;
  hopFlash: number;
  hopX: number;
  hopY: number;
}

const SNAP_MAX = 24; // keep in sync with the sim's ground-stick probe at 100%
const RAD = 180 / Math.PI;

export const slopeHandlingConcept = definePlatformerConcept<SlopeState>({
  id: 'slope-handling',
  shortName: 'Slope Handling',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'snap',
      label: 'Slope Snap Strength',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: 100,
      unit: '%',
      detents: [0, 50, 100],
      format: (v) => `${Math.round(v)}% · ${(0.75 + (v / 100) * SNAP_MAX).toFixed(0)}px probe`,
    },
    {
      id: 'comp',
      label: 'Ramp Speed Compensation',
      min: 0.6,
      max: 1.2,
      step: 0.05,
      defaultValue: 1,
      unit: '×',
      detents: [0.8, 1, 1.2],
      format: (v) => `${v.toFixed(2)}×`,
    },
  ],
  explainer: {
    whatYouFeel:
      'You run straight up and down the hillside as if the ramps were part of the floor: feet glued to the surface, speed steady, and when you let go of the keys mid-slope you simply stop and stand there. OFF, running downhill turns into a skipping, bouncing hop-hop-hop, and letting go on a ramp sends you sliding helplessly backwards.',
    whyItWorks:
      'Axis-aligned stepping moves you sideways first and then lets gravity fix the height — so when the ground falls away faster than gravity pulls, you leave it for several frames (the micro-hop), and nothing opposes gravity\'s pull along the incline. Proper slope handling treats the ground as a surface: project velocity onto the surface tangent (so speed follows the ramp), cast a short probe under the feet and snap back onto the surface while descending, and apply static friction so a character that wants to stand still, does.',
    tryThis:
      'Sprint right across the whole course with the switch OFF — feel the bounding on the 32° descent. Stop on any ramp and let go: you slide. Toggle ON and repeat; it should be glassy. Then drag Slope Snap Strength to 0% to bring back the hops at the crests, and Ramp Speed Compensation to 0.6× / 1.2× to change how fast the hill feels. X-Ray shows the surface normal, tangent velocity and the stick probe.',
    examples: ['Sonic the Hedgehog', 'Celeste', 'Super Mario World', 'Hollow Knight', 'Unreal CharacterMovement'],
    promptTip:
      'Add slope handling: sample the ground normal under the feet; while grounded, project the move velocity onto the slope tangent (v = tangent × speed) instead of using raw X velocity; when descending and the ground was within snapDistance px a frame ago, snap the feet back onto the surface and keep the tangent velocity instead of entering a fall; when there is no input and slope angle < maxStaticAngle, zero tangential velocity (static friction) so the character stays put. Expose a speed-compensation multiplier for ramps.',
  },
  createState: () => ({ hops: 0, hopFlash: 0, hopX: 0, hopY: 0 }),
  onTick(_dt, { state }) {
    if (state.hopFlash > 0) state.hopFlash -= 1;
  },
  onEvent(event, payload, { state, world }) {
    if (event !== 'leftGround') return;
    // A "downhill hop": the feet left a sloped surface without a jump while moving down it
    const p = world.player;
    if (!world.terrain || Math.abs(p.slopeTy) < 0.02) return;
    if (p.vx * p.slopeTy <= 0) return;
    const e = payload as { x: number; y: number };
    state.hops += 1;
    state.hopFlash = 24;
    state.hopX = e.x;
    state.hopY = e.y;
  },
  pipelines: {
    slopeSolver(_base, { params }) {
      return { snap: params.snap / 100, speedMult: params.comp };
    },
  },
  renderXray(g, { params, state, world }) {
    const p = world.player;
    const terrain = world.terrain;
    g.font = '700 10px "JetBrains Mono", monospace';

    // Angle tags on every ramp segment
    if (terrain) {
      for (let i = 0; i < terrain.length - 1; i++) {
        const a = terrain[i];
        const b = terrain[i + 1];
        if (a.y === b.y) continue;
        const deg = Math.abs(Math.atan2(b.y - a.y, b.x - a.x)) * RAD;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        g.fillStyle = 'rgba(5, 5, 8, 0.8)';
        g.fillRect(mx - 18, my - 30, 36, 14);
        g.strokeStyle = '#38D9E8';
        g.lineWidth = 1;
        g.strokeRect(mx - 18, my - 30, 36, 14);
        g.fillStyle = '#38D9E8';
        g.fillText(`${deg.toFixed(0)}°`, mx - 10, my - 20);
      }
    }

    const fx = p.x + p.w / 2;
    const fy = p.y + p.h;
    const probeLen = 0.75 + (params.snap / 100) * SNAP_MAX;
    const sticking = p.onTerrain;

    // Ground-stick probe ray straight down from the feet
    g.strokeStyle = sticking ? '#34D399' : p.groundGap <= probeLen ? '#F5C518' : '#FF3366';
    g.lineWidth = 2;
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(fx, fy);
    g.lineTo(fx, fy + probeLen);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = g.strokeStyle;
    g.fillRect(fx - 5, fy + probeLen - 1, 10, 2);
    // Surface point under the feet
    g.beginPath();
    g.arc(fx, fy + p.groundGap, 3.5, 0, Math.PI * 2);
    g.fill();
    g.fillText(sticking ? 'STUCK' : p.groundGap <= probeLen ? 'PROBE HIT' : `AIR ${p.groundGap.toFixed(0)}px`, fx + 10, fy + probeLen + 12);

    // Surface normal (green)
    const nLen = 38;
    g.strokeStyle = '#34D399';
    g.fillStyle = '#34D399';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(fx, fy);
    g.lineTo(fx + p.groundNx * nLen, fy + p.groundNy * nLen);
    g.stroke();
    const nax = fx + p.groundNx * nLen;
    const nay = fy + p.groundNy * nLen;
    g.beginPath();
    g.moveTo(nax, nay);
    g.lineTo(nax - p.groundNx * 7 - p.groundNy * 4, nay - p.groundNy * 7 + p.groundNx * 4);
    g.lineTo(nax - p.groundNx * 7 + p.groundNy * 4, nay - p.groundNy * 7 - p.groundNx * 4);
    g.closePath();
    g.fill();
    g.fillText('N', nax + 6, nay - 2);

    // Tangent velocity arrow (cyan): the real velocity vector, drawn along the surface
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 8) {
      const k = Math.min(70, speed * 0.16) / speed;
      const tx = fx + p.vx * k;
      const ty = fy - 6 + p.vy * k;
      g.strokeStyle = '#38D9E8';
      g.fillStyle = '#38D9E8';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(fx, fy - 6);
      g.lineTo(tx, ty);
      g.stroke();
      const ang = Math.atan2(p.vy, p.vx);
      g.beginPath();
      g.moveTo(tx, ty);
      g.lineTo(tx - Math.cos(ang - 0.45) * 9, ty - Math.sin(ang - 0.45) * 9);
      g.lineTo(tx - Math.cos(ang + 0.45) * 9, ty - Math.sin(ang + 0.45) * 9);
      g.closePath();
      g.fill();
      g.fillText(`T ${Math.round(p.tanSpeed)}px/s`, tx + 6, ty - 6);
    } else if (sticking && Math.abs(p.slopeTy) > 0.02) {
      g.fillStyle = '#34D399';
      g.fillText('STATIC FRICTION · HOLD', fx - 54, fy - p.h - 14);
    }

    if (state.hopFlash > 0) {
      g.globalAlpha = Math.min(1, state.hopFlash / 10);
      g.fillStyle = '#FF3366';
      g.fillText('HOP!', state.hopX - 12, state.hopY + 20 + (24 - state.hopFlash) * 0.6);
      g.globalAlpha = 1;
    }
  },
  getReadout({ state, world }) {
    const p = world.player;
    const deg = Math.abs(p.slopeAngle) * RAD;
    return `SLOPE ${deg.toFixed(0)}° · ${p.grounded ? 'GROUNDED' : 'AIRBORNE'} · DOWNHILL HOPS ${state.hops}`;
  },
});
