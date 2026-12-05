import { definePlatformerConcept, PLATFORMER_PHYSICS } from '../stages/platformer/api';

interface VariableJumpState {
  active: boolean;
  startFeetY: number;
  peakRise: number;
  lastRise: number;
  lastWasCut: boolean;
  cutThisJump: boolean;
  cutFlash: number;
  cutX: number;
  cutY: number;
  vyBefore: number;
  vyAfter: number;
}

// Apex height of an uncut jump for the sim's 60Hz semi-implicit Euler step: v²/2g − |v|·dt/2
const FULL_JUMP_PX =
  (PLATFORMER_PHYSICS.jumpVelocity * PLATFORMER_PHYSICS.jumpVelocity) / (2 * PLATFORMER_PHYSICS.gravity) -
  (Math.abs(PLATFORMER_PHYSICS.jumpVelocity) * (1 / 60)) / 2;

export const variableJumpHeightConcept = definePlatformerConcept<VariableJumpState>({
  id: 'variable-jump-height',
  shortName: 'Variable Jump',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'cut',
      label: 'Cut Multiplier',
      min: 0.1,
      max: 1,
      step: 0.05,
      defaultValue: 0.4,
      unit: '×',
      detents: [0.3, 0.4, 0.6],
      format: (v) => `${v.toFixed(2)}×`,
    },
  ],
  explainer: {
    whatYouFeel:
      'Tapping Space gives a quick low hop; holding it gives the full-height jump. Jump height lives under your thumb instead of being a fixed number.',
    whyItWorks:
      'Every jump launches at the same speed, but releasing the button while still rising multiplies upward velocity by a cut factor (vy *= 0.4). Gravity then finishes a much shorter arc — one button, a continuous range of heights, zero extra controls.',
    tryThis:
      'Tap Space to short-hop the three hurdles under the spike ceiling, then hold Space for the full jump up to the high ledge. Flip the switch OFF (or hold Tab): every jump is full height, so the spikes get you.',
    examples: ['Super Mario Bros.', 'Celeste', 'Super Meat Boy', 'Hollow Knight'],
    promptTip:
      'Add variable jump height: when the jump button is released while the player is still moving upward, multiply vertical velocity by ~0.4 exactly once, so quick taps make short hops and held jumps reach full height.',
  },
  createState: () => ({
    active: false,
    startFeetY: 0,
    peakRise: 0,
    lastRise: 0,
    lastWasCut: false,
    cutThisJump: false,
    cutFlash: 0,
    cutX: 0,
    cutY: 0,
    vyBefore: 0,
    vyAfter: 0,
  }),
  onTick(dt, { state, world }) {
    if (state.cutFlash > 0) state.cutFlash = Math.max(0, state.cutFlash - dt);
    if (state.active) {
      const rise = state.startFeetY - (world.player.y + world.player.h);
      if (rise > state.peakRise) state.peakRise = rise;
    }
  },
  onEvent(event, payload, { state }) {
    if (event === 'jumped') {
      const p = payload as { y: number };
      state.active = true;
      state.startFeetY = p.y;
      state.peakRise = 0;
      state.cutThisJump = false;
    } else if (event === 'jumpReleased') {
      const p = payload as { vyBefore: number; vyAfter: number; x: number; y: number };
      state.cutThisJump = true;
      state.cutFlash = 0.9;
      state.cutX = p.x;
      state.cutY = p.y;
      state.vyBefore = p.vyBefore;
      state.vyAfter = p.vyAfter;
    } else if (event === 'landed' && state.active) {
      state.active = false;
      state.lastRise = state.peakRise;
      state.lastWasCut = state.cutThisJump;
    }
  },
  pipelines: {
    jumpCutMult(mult, { params }) {
      return mult * params.cut;
    },
  },
  renderXray(g, { state, world }) {
    const p = world.player;
    const cx = p.x + p.w / 2;

    if (state.active) {
      const fullY = state.startFeetY - FULL_JUMP_PX;
      const peakY = state.startFeetY - state.peakRise;

      // Full-jump ceiling (what holding Space would reach)
      g.strokeStyle = 'rgba(245, 158, 11, 0.85)';
      g.lineWidth = 1.5;
      g.setLineDash([6, 5]);
      g.beginPath();
      g.moveTo(cx - 70, fullY);
      g.lineTo(cx + 70, fullY);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = '#F59E0B';
      g.font = '700 10px "JetBrains Mono", monospace';
      g.fillText(`FULL ${Math.round(FULL_JUMP_PX)}px`, cx + 76, fullY + 4);

      // Actual peak so far
      g.strokeStyle = '#38D9E8';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx - 50, peakY);
      g.lineTo(cx + 50, peakY);
      g.stroke();
      g.fillStyle = '#38D9E8';
      g.fillText(`PEAK ${Math.round(state.peakRise)}px`, cx + 56, peakY + 4);

      // Vertical velocity gauge beside the player
      const gaugeX = p.x - 16;
      const gaugeBase = p.y + p.h;
      const upSpeed = Math.max(0, -p.vy) / Math.abs(PLATFORMER_PHYSICS.jumpVelocity);
      g.fillStyle = 'rgba(22, 19, 15, 0.8)';
      g.fillRect(gaugeX - 3, gaugeBase - 60, 6, 60);
      g.fillStyle = state.cutThisJump ? '#E85D3F' : '#34D399';
      g.fillRect(gaugeX - 3, gaugeBase - 60 * upSpeed, 6, 60 * upSpeed);
    }

    // Jump key state chip
    g.font = '700 10px "JetBrains Mono", monospace';
    g.fillStyle = world.jumpHeld ? '#34D399' : 'rgba(218, 228, 255, 0.55)';
    g.fillText(world.jumpHeld ? 'JUMP HELD' : 'JUMP UP', p.x - 8, p.y - 10);

    if (state.cutFlash > 0) {
      g.globalAlpha = Math.min(1, state.cutFlash * 1.6);
      g.fillStyle = '#E85D3F';
      g.font = '700 11px "JetBrains Mono", monospace';
      g.fillText('CUT!', state.cutX - 12, state.cutY - 58);
      g.fillText(
        `vy ${Math.round(state.vyBefore)} → ${Math.round(state.vyAfter)}`,
        state.cutX - 44,
        state.cutY - 44
      );
      g.globalAlpha = 1;
    }
  },
  getReadout({ state, params }) {
    if (state.active) {
      const cut = state.cutThisJump ? ` · CUT ×${params.cut.toFixed(2)}` : ' · HOLDING';
      return `RISE ${Math.round(state.peakRise)}/${Math.round(FULL_JUMP_PX)}px${cut}`;
    }
    if (state.lastRise > 0) {
      return `LAST ${Math.round(state.lastRise)}px ${state.lastWasCut ? 'SHORT HOP' : 'FULL JUMP'}`;
    }
    return 'TAP OR HOLD';
  },
});
