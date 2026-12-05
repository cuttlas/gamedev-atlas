import { definePlatformerConcept } from '../stages/platformer/api';
import { FIXED_DT } from '../stages/platformer/sim';

interface DampState {
  init: boolean;
  lastTick: number;
  smX: number;
  smY: number;
  prevCamY: number;
  /** Peak vertical camera speed (px/s) over a short window — the "jolt". */
  jolt: number;
  histRigid: { x: number; y: number }[];
  histSmooth: { x: number; y: number }[];
}

const HIST = 110;

export const cameraDampingConcept = definePlatformerConcept<DampState>({
  id: 'camera-damping-smoothing',
  shortName: 'Camera Damping',
  category: 'game-feel',
  color: '#6366F1',
  stage: 'platformer',
  params: [
    {
      id: 'k',
      label: 'Follow Speed',
      min: 1,
      max: 20,
      step: 0.5,
      defaultValue: 5,
      unit: '/s',
      detents: [2, 5, 10, 16],
      format: (v) => `${v.toFixed(1)}/s`,
    },
    {
      id: 'vertical',
      label: 'Vertical Follow',
      min: 0.2,
      max: 1.5,
      step: 0.05,
      defaultValue: 0.6,
      unit: '×',
      detents: [0.3, 0.6, 1],
      format: (v) => `${v.toFixed(2)}×`,
    },
  ],
  explainer: {
    whatYouFeel:
      'The view glides after you: hops barely move it, runs settle into a steady trailing offset, and landings never snap the screen. OFF, the camera is welded to your body — every tiny hop yanks the whole world up and down.',
    whyItWorks:
      'A rigid 1:1 camera copies every bit of player motion, including the high-frequency bumps players don\'t consciously track. Exponential smoothing cam += (target − cam) · (1 − e^(−k·dt)) is frame-rate independent, low-passes the jitter, and leaves a steady lag of v/k at speed. Slower vertical follow keeps the horizon calm while jumping.',
    tryThis:
      'Hop up the staircase and run the cobbles. Flip OFF (or hold Tab): each hop slams the screen. Turn Follow Speed up to 20/s and the glide melts back into rigid; down to 1/s and the camera drags far behind.',
    examples: ['Super Mario World', 'Ori and the Blind Forest', 'Celeste', 'Hollow Knight'],
    promptTip:
      'Smooth the camera toward its target each fixed tick with alpha = 1 − exp(−k · dt) separately in X and Y (use a lower k for Y), instead of snapping camera = player.',
  },
  createState: () => ({
    init: false,
    lastTick: -1,
    smX: 0,
    smY: 0,
    prevCamY: 0,
    jolt: 0,
    histRigid: [],
    histSmooth: [],
  }),
  onTick(dt, { state, world }) {
    // Jolt meter: how hard the screen is moving vertically (peak with gentle decay)
    const camVy = Math.abs(world.camera.y - state.prevCamY) / dt;
    state.jolt = Math.max(camVy, state.jolt * Math.pow(0.35, dt));
    state.prevCamY = world.camera.y;
  },
  pipelines: {
    cameraOffset(offset, { params, state, world }) {
      const baseX = world.camera.baseX + offset.x;
      const baseY = world.camera.baseY + offset.y;
      // First tick, or re-enabled after being bypassed: snap to the rigid camera instead of gliding from a stale pose
      if (!state.init || world.tick - state.lastTick > 1) {
        state.init = true;
        state.smX = baseX;
        state.smY = baseY;
        state.prevCamY = baseY;
        state.histRigid = [];
        state.histSmooth = [];
      }
      state.lastTick = world.tick;
      const ax = 1 - Math.exp(-params.k * FIXED_DT);
      const ay = 1 - Math.exp(-params.k * params.vertical * FIXED_DT);
      state.smX += (baseX - state.smX) * ax;
      state.smY += (baseY - state.smY) * ay;

      const p = world.player;
      state.histRigid.push({ x: p.x + p.w / 2, y: baseY });
      state.histSmooth.push({ x: p.x + p.w / 2, y: state.smY });
      if (state.histRigid.length > HIST) {
        state.histRigid.shift();
        state.histSmooth.shift();
      }

      return {
        x: state.smX - world.camera.baseX,
        y: state.smY - world.camera.baseY,
        angle: offset.angle,
      };
    },
  },
  renderXray(g, { params, state, world }) {
    const p = world.player;
    const cx = p.x + p.w / 2;
    // The Y of the camera's vertical centre line is camera.y + half the 540px world height
    const half = 270;

    // Path of the rigid (1:1) camera centre vs the smoothed one
    g.lineWidth = 2;
    g.setLineDash([3, 4]);
    g.strokeStyle = 'rgba(218, 228, 255, 0.55)';
    g.beginPath();
    state.histRigid.forEach((pt, i) => {
      if (i === 0) g.moveTo(pt.x, pt.y + half);
      else g.lineTo(pt.x, pt.y + half);
    });
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = '#6366F1';
    g.lineWidth = 2.5;
    g.beginPath();
    state.histSmooth.forEach((pt, i) => {
      if (i === 0) g.moveTo(pt.x, pt.y + half);
      else g.lineTo(pt.x, pt.y + half);
    });
    g.stroke();

    const lagX = world.camera.x - world.camera.baseX;
    const lagY = world.camera.y - world.camera.baseY;
    const rigidX = cx;
    const rigidY = world.camera.baseY + half;
    const smoothX = cx + lagX;
    const smoothY = world.camera.y + half;

    // Rigid target reticle (square) vs actual smoothed camera centre (circle)
    g.strokeStyle = 'rgba(218, 228, 255, 0.85)';
    g.lineWidth = 1.5;
    g.strokeRect(rigidX - 7, rigidY - 7, 14, 14);
    g.strokeStyle = '#818CF8';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(smoothX, smoothY, 9, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(smoothX - 14, smoothY);
    g.lineTo(smoothX + 14, smoothY);
    g.moveTo(smoothX, smoothY - 14);
    g.lineTo(smoothX, smoothY + 14);
    g.stroke();

    // Lag line between them
    g.strokeStyle = '#6366F1';
    g.setLineDash([4, 4]);
    g.beginPath();
    g.moveTo(rigidX, rigidY);
    g.lineTo(smoothX, smoothY);
    g.stroke();
    g.setLineDash([]);

    g.fillStyle = '#818CF8';
    g.font = '700 10px "JetBrains Mono", monospace';
    g.fillText(
      `LAG ${Math.round(lagX)}px, ${Math.round(lagY)}px · k=${params.k.toFixed(1)}`,
      smoothX + 14,
      smoothY - 12
    );
    g.fillStyle = 'rgba(218, 228, 255, 0.8)';
    g.fillText('LOCKED TARGET', rigidX + 12, rigidY + 18);
  },
  getReadout({ state, world, params }) {
    const lagX = world.camera.x - world.camera.baseX;
    const lagY = world.camera.y - world.camera.baseY;
    const k = params.k ?? 6.5;
    return `LAG ${Math.round(lagX)}px · ${Math.round(lagY)}px · jolt ${Math.round(state.jolt)}px/s · k=${k.toFixed(1)}`;
  },
});
