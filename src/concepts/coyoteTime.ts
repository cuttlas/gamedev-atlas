import { definePlatformerConcept } from '../stages/platformer/api';

interface CoyoteState {
  timerMs: number;
  ledgeX: number;
  ledgeY: number;
  lastTriggeredFlash: number;
}

export const coyoteTimeConcept = definePlatformerConcept<CoyoteState>({
  id: 'coyote-time',
  shortName: 'Coyote Time',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'window',
      label: 'Grace Window',
      min: 0,
      max: 250,
      step: 10,
      defaultValue: 120,
      unit: 'ms',
      detents: [80, 120, 160],
    },
  ],
  explainer: {
    whatYouFeel:
      'Running off a ledge and pressing jump a split-second late still launches you cleanly instead of dropping you into the pit.',
    whyItWorks:
      'Human reaction time lags behind visual edges by ~80–150ms. Granting a brief post-ledge jump window makes controls feel fair and responsive without players ever noticing the cheat.',
    tryThis:
      'Run right off the ledge and deliberately press Space a split-second *after* your feet leave the edge. Flip the switch OFF (or hold Tab) to feel how unforgiving raw physics is.',
    examples: ['Celeste (~100ms)', 'Hollow Knight', 'Super Mario World'],
    promptTip:
      'Add coyote time (~100–120ms grace window) after the player walks off a ledge without jumping, so late jump presses still trigger a grounded jump.',
  },
  createState: () => ({
    timerMs: 0,
    ledgeX: 0,
    ledgeY: 0,
    lastTriggeredFlash: 0,
  }),
  onTick(dt, { state }) {
    if (state.timerMs > 0) {
      state.timerMs = Math.max(0, state.timerMs - dt * 1000);
    }
    if (state.lastTriggeredFlash > 0) {
      state.lastTriggeredFlash = Math.max(0, state.lastTriggeredFlash - dt);
    }
  },
  onEvent(event, payload, { params, state }) {
    if (event === 'leftGround') {
      const p = payload as { x: number; y: number };
      state.timerMs = params.window;
      state.ledgeX = p.x;
      state.ledgeY = p.y;
    } else if (event === 'jumped') {
      const p = payload as { fromCoyote: boolean };
      if (p.fromCoyote) {
        state.lastTriggeredFlash = 0.55;
      }
      state.timerMs = 0;
    } else if (event === 'landed') {
      state.timerMs = 0;
    }
  },
  pipelines: {
    canJump(ok, { state }) {
      return ok || state.timerMs > 0;
    },
  },
  renderXray(g, { params, state, world }) {
    const p = world.player;
    if (state.timerMs > 0 && params.window > 0) {
      const ratio = state.timerMs / params.window;
      // Ghost platform anchored at the actual ledge elevation (extending past the cliff edge)
      const ghostY = state.ledgeY || p.y + p.h;
      g.strokeStyle = `rgba(232, 93, 63, ${0.35 + ratio * 0.65})`;
      g.fillStyle = `rgba(232, 93, 63, ${ratio * 0.25})`;
      g.lineWidth = 2;
      g.fillRect(p.x - 4, ghostY, p.w + 8, 8);
      g.strokeRect(p.x - 4, ghostY, p.w + 8, 8);

      // Countdown bar above player
      const barW = 46;
      g.fillStyle = 'rgba(22, 19, 15, 0.85)';
      g.fillRect(p.x + p.w / 2 - barW / 2, p.y - 18, barW, 6);
      g.fillStyle = '#E85D3F';
      g.fillRect(p.x + p.w / 2 - barW / 2, p.y - 18, barW * ratio, 6);
    }

    if (state.lastTriggeredFlash > 0) {
      g.globalAlpha = Math.min(1, state.lastTriggeredFlash * 2);
      g.fillStyle = '#E85D3F';
      g.font = '700 11px "JetBrains Mono", monospace';
      g.fillText('COYOTE SAVE!', state.ledgeX - 36, state.ledgeY - 48);
      g.globalAlpha = 1;
    }
  },
  getReadout({ state }) {
    if (state.timerMs > 0) return `WINDOW ${Math.round(state.timerMs)}ms`;
    if (state.lastTriggeredFlash > 0) return 'SAVED!';
    return 'READY';
  },
});
