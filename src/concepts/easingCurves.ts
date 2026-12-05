import { definePlatformerConcept, platformPhase } from '../stages/platformer/api';

interface EasingState {
  t: number;
  eased: number;
  speed: number;
}

/** Symmetric power ease-in-out: f(t) = ½(2t)^p on the first half, mirrored on the second. p = 1 is linear. */
export function easeInOutPow(t: number, p: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 0.5 * Math.pow(2 * x, p) : 1 - 0.5 * Math.pow(2 * (1 - x), p);
}

/** Analytic derivative f'(t) of `easeInOutPow` (peaks at p when t = ½). */
export function easeInOutPowDeriv(t: number, p: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? p * Math.pow(2 * x, p - 1) : p * Math.pow(2 * (1 - x), p - 1);
}

export const easingCurvesConcept = definePlatformerConcept<EasingState>({
  id: 'easing-curves',
  shortName: 'Easing Curves',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'power',
      label: 'Curve Power',
      min: 1,
      max: 4,
      step: 0.1,
      defaultValue: 2.5,
      unit: '',
      detents: [1, 2, 2.5, 3, 4],
      format: (v) => `${v.toFixed(1)}`,
    },
    {
      id: 'speed',
      label: 'Cycle Speed',
      min: 0.5,
      max: 2,
      step: 0.1,
      defaultValue: 1,
      unit: '×',
      detents: [0.5, 1, 1.5, 2],
      format: (v) => `${v.toFixed(1)}×`,
    },
  ],
  explainer: {
    whatYouFeel:
      'Ride the shuttles and the elevator and the motion feels organic: they ease out of each stop, glide through the middle, and settle softly at the far end — a natural, generous moment to hop on or off. OFF, every platform is a robot: instant full speed, instant reversal, jarring to ride and brutal to time.',
    whyItWorks:
      'Linear interpolation moves at constant velocity and flips direction in a single frame — infinite acceleration, which nothing in the physical world does. An easing function f(t) reshapes the same ping-pong phase so velocity f′(t) ramps up and down smoothly. Raising the power concentrates the motion in the middle and lengthens the slow "dwell" at each end, which is exactly where the player needs to board and leave.',
    tryThis:
      'Take the shuttle across the first pit, then the elevator, then the high shuttle to the goal. Toggle OFF (or hold Tab) and notice how abruptly each one turns around and how little time you have at the ends. Drag Curve Power to 1.0 (= linear) and up to 4.0 (long soft dwells, fast middle). X-Ray draws the live f(t) and f′(t) curves with a dot tracking the first platform.',
    examples: ['Celeste (moving blocks)', 'Super Mario World lifts', 'Sonic the Hedgehog', 'Material Design / UI motion'],
    promptTip:
      'Drive moving platforms with an easing function instead of linear interpolation: keep a phase t ∈ [0,1] ping-ponging at a fixed cycle speed, then position = lerp(a, b, easeInOut(t)) with easeInOut(t) = t<½ ? ½(2t)^p : 1 − ½(2(1−t))^p. Use p ≈ 2–3 so platforms dwell softly at each end.',
  },
  createState: () => ({ t: 0, eased: 0, speed: 0 }),
  onTick(_dt, { params, state, world }) {
    const m = world.platforms.find((pl) => pl.motion)?.motion;
    if (!m) return;
    state.t = platformPhase(m, world.platformClock);
    state.eased = easeInOutPow(state.t, params.power);
    // Analytic speed of the tracked platform (px/s): span · f′(t) · (2 / period) · cycle-speed
    const span = Math.abs(m.to - m.from);
    state.speed = ((span * easeInOutPowDeriv(state.t, params.power) * 2) / m.period) * params.speed;
  },
  pipelines: {
    platformRate(_mult, { params }) {
      return params.speed;
    },
    platformEase(t, { params }) {
      return easeInOutPow(t, params.power);
    },
  },
  renderXray(g, { params, state, world }) {
    const m = world.platforms.find((pl) => pl.motion)?.motion;
    const x0 = world.camera.x + 18;
    const y0 = world.camera.y + 104;
    const w = 150;
    const h = 90;

    g.save();
    g.fillStyle = 'rgba(5, 5, 7, 0.82)';
    g.fillRect(x0 - 6, y0 - 22, w + 12 + 44, h + 36);
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 1.5;
    g.strokeRect(x0 - 6, y0 - 22, w + 12 + 44, h + 36);
    g.font = '700 10px "JetBrains Mono", monospace';
    g.fillStyle = '#E85D3F';
    g.fillText(`f(t) · f′(t) · power ${params.power.toFixed(1)}`, x0, y0 - 8);

    // Axes
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x0, y0 + h);
    g.lineTo(x0 + w, y0 + h);
    g.stroke();

    const dMax = Math.max(1, params.power); // f′ peaks at p
    // Linear reference (what OFF does)
    g.strokeStyle = 'rgba(218,228,255,0.35)';
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(x0, y0 + h);
    g.lineTo(x0 + w, y0);
    g.stroke();
    g.setLineDash([]);

    // f(t) — position
    g.strokeStyle = '#38D9E8';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const px = x0 + t * w;
      const py = y0 + h - easeInOutPow(t, params.power) * h;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();

    // f′(t) — velocity (normalised to its peak)
    g.strokeStyle = '#E85D3F';
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const px = x0 + t * w;
      const py = y0 + h - (easeInOutPowDeriv(t, params.power) / dMax) * h * 0.9;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();

    // Live dots tracking the platform's current phase
    if (m) {
      const dx = x0 + state.t * w;
      g.fillStyle = '#38D9E8';
      g.fillRect(dx - 4, y0 + h - state.eased * h - 4, 8, 8);
      const v = easeInOutPowDeriv(state.t, params.power) / dMax;
      g.fillStyle = '#E85D3F';
      g.fillRect(dx - 4, y0 + h - v * h * 0.9 - 4, 8, 8);
      g.strokeStyle = 'rgba(255, 244, 214, 0.45)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(dx, y0);
      g.lineTo(dx, y0 + h);
      g.stroke();
    }

    g.fillStyle = '#38D9E8';
    g.fillText('f', x0 + w + 6, y0 + 10);
    g.fillStyle = '#E85D3F';
    g.fillText('f′', x0 + w + 6, y0 + 24);
    g.fillStyle = 'rgba(218,228,255,0.55)';
    g.fillText('t →', x0 + w - 18, y0 + h + 12);
    g.restore();

    // Platform rails + per-platform motion trails in the world
    g.save();
    g.strokeStyle = 'rgba(56, 217, 232, 0.28)';
    g.lineWidth = 2;
    g.setLineDash([5, 5]);
    for (const pl of world.platforms) {
      const mo = pl.motion;
      if (!mo) continue;
      g.beginPath();
      if (mo.axis === 'x') {
        g.moveTo(mo.from, pl.y + pl.h + 6);
        g.lineTo(mo.to + pl.w, pl.y + pl.h + 6);
      } else {
        g.moveTo(pl.x + pl.w / 2, mo.from + pl.h);
        g.lineTo(pl.x + pl.w / 2, mo.to);
      }
      g.stroke();
    }
    g.restore();
  },
  getReadout({ state, params }) {
    return `t ${state.t.toFixed(2)} · f(t) ${state.eased.toFixed(2)} · speed ${Math.round(state.speed)}px/s · power ${params.power.toFixed(1)}`;
  },
});
