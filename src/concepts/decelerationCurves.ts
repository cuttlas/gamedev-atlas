import { definePlatformerConcept, PLATFORMER_PHYSICS } from '../stages/platformer/api';

const MAX_SPEED = PLATFORMER_PHYSICS.moveSpeed;

interface FrictionState {
  braking: boolean;
  brakeStartX: number;
  brakeStartVx: number;
  brakeStartTime: number;
  /** Last completed brake: where you let go, where you stopped. */
  lastFromX: number;
  lastToX: number;
  lastDist: number;
  lastMs: number;
  hasLast: boolean;
}

/** Constant deceleration (px/s²) that stops from full speed in exactly `dist` px: a = v² / 2d. */
function frictionFor(dist: number): number {
  return (MAX_SPEED * MAX_SPEED) / (2 * Math.max(1, dist));
}

export const decelerationFrictionConcept = definePlatformerConcept<FrictionState>({
  id: 'deceleration-friction-curves',
  shortName: 'Friction Curves',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'stopDist',
      label: 'Stop Distance',
      min: 6,
      max: 260,
      step: 2,
      defaultValue: 40,
      unit: 'px',
      detents: [12, 40, 120, 220],
      format: (v) => `${Math.round(v)}px`,
    },
  ],
  explainer: {
    whatYouFeel:
      'Letting go of the stick brakes you over a short, readable skid. Turn it up and you ice-skate off the pad; turn it down and you stop on a dime. OFF, the character halts the instant you release — precise but robotic, with no weight.',
    whyItWorks:
      'Stopping is the other half of movement. Constant friction a = v² / 2d turns "how far do I slide?" into one number: d is the distance to stop from top speed (and it scales with v², so slow steps stop almost instantly). Tight values make platforming crisp and legible, loose values make ice levels and heavy characters.',
    tryThis:
      'Jump the pits and release → right after landing on a pad. With X-Ray ON the brake line shows where you will stop before you get there. Drag Stop Distance past 150px to ice-skate into the pit, then flip OFF (or hold Tab) for the dead-stop version.',
    examples: ['Super Mario Bros.', 'Celeste', 'Super Meat Boy', 'Ice Climber'],
    promptTip:
      'When no horizontal input (or input opposes velocity) and the player is grounded, decelerate toward 0 with constant friction a = maxSpeed² / (2 · stopDistance) instead of zeroing velocity; keep normal acceleration when input matches velocity.',
  },
  createState: () => ({
    braking: false,
    brakeStartX: 0,
    brakeStartVx: 0,
    brakeStartTime: 0,
    lastFromX: 0,
    lastToX: 0,
    lastDist: 0,
    lastMs: 0,
    hasLast: false,
  }),
  onTick(_dt, { state, world }) {
    const p = world.player;
    const cx = p.x + p.w / 2;
    const speed = Math.abs(p.vx);
    const releasing = world.moveDir === 0 || p.vx * world.moveDir < 0;

    if (!state.braking && p.grounded && releasing && speed > 40) {
      state.braking = true;
      state.brakeStartX = cx;
      state.brakeStartVx = p.vx;
      state.brakeStartTime = world.time;
    } else if (state.braking && (!p.grounded || !releasing)) {
      state.braking = false; // jumped / re-accelerated: brake cancelled
    } else if (state.braking && speed < 1) {
      state.braking = false;
      state.hasLast = true;
      state.lastFromX = state.brakeStartX;
      state.lastToX = cx;
      state.lastDist = Math.abs(cx - state.brakeStartX);
      state.lastMs = (world.time - state.brakeStartTime) * 1000;
    }
  },
  pipelines: {
    horizontalVelocity(base, { params }, move) {
      if (!move.grounded) return base;
      // Braking = no input, or input opposing velocity (skid first, then accelerate the other way)
      const braking = move.dir === 0 || move.prevVx * move.dir < 0;
      if (!braking || move.prevVx === 0) return base;
      const a = frictionFor(params.stopDist);
      const speed = Math.max(0, Math.abs(move.prevVx) - a * move.dt);
      return Math.sign(move.prevVx) * speed;
    },
  },
  renderXray(g, { params, state, world }) {
    const p = world.player;
    const cx = p.x + p.w / 2;
    const footY = p.y + p.h;
    const a = frictionFor(params.stopDist);

    // Last completed brake: release point → rest point, measured on the floor
    if (state.hasLast) {
      g.strokeStyle = 'rgba(255, 215, 204, 0.6)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(state.lastFromX, footY + 8);
      g.lineTo(state.lastToX, footY + 8);
      g.moveTo(state.lastFromX, footY + 3);
      g.lineTo(state.lastFromX, footY + 13);
      g.moveTo(state.lastToX, footY + 3);
      g.lineTo(state.lastToX, footY + 13);
      g.stroke();
      g.fillStyle = '#FFD7CC';
      g.font = '700 10px "JetBrains Mono", monospace';
      g.fillText(
        `${Math.round(state.lastDist)}px · ${Math.round(state.lastMs)}ms`,
        Math.min(state.lastFromX, state.lastToX),
        footY + 26
      );
    }

    // Predicted braking distance from the CURRENT speed: d = v² / 2a — where you would stop if you let go now
    const predicted = (p.vx * p.vx) / (2 * a);
    const stopX = cx + Math.sign(p.vx) * predicted;
    if (Math.abs(p.vx) > 8) {
      g.strokeStyle = '#E85D3F';
      g.lineWidth = 2;
      g.setLineDash([5, 4]);
      g.beginPath();
      g.moveTo(cx, footY - 3);
      g.lineTo(stopX, footY - 3);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#E85D3F';
      g.fillRect(stopX - 1.5, footY - 14, 3, 22);
      g.font = '700 10px "JetBrains Mono", monospace';
      g.fillText(`STOP +${Math.round(predicted)}px`, stopX - 28, footY - 20);
    }

    // Velocity vector (arrow scaled 0.25 px per px/s)
    const vy0 = p.y - 12;
    const len = p.vx * 0.25;
    g.strokeStyle = '#38D9E8';
    g.fillStyle = '#38D9E8';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(cx, vy0);
    g.lineTo(cx + len, vy0);
    g.stroke();
    if (Math.abs(len) > 5) {
      const d = Math.sign(len);
      g.beginPath();
      g.moveTo(cx + len, vy0);
      g.lineTo(cx + len - d * 7, vy0 - 4);
      g.lineTo(cx + len - d * 7, vy0 + 4);
      g.closePath();
      g.fill();
    }
  },
  getReadout({ state, world, params }) {
    const p = world.player;
    const a = frictionFor(params.stopDist);
    if (state.braking) {
      const dist = Math.abs(p.x + p.w / 2 - state.brakeStartX);
      return `BRAKING ${Math.round(p.vx)}px/s · ${Math.round(dist)}px so far · friction ${Math.round(a)}px/s²`;
    }
    if (state.hasLast) {
      return `LAST STOP ${Math.round(state.lastDist)}px in ${Math.round(state.lastMs)}ms (set ${Math.round(params.stopDist)}px)`;
    }
    return `RUN → RELEASE · friction ${Math.round(a)}px/s² (${Math.round(params.stopDist)}px)`;
  },
});
