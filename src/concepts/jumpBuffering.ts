import { definePlatformerConcept } from '../stages/platformer/api';

interface BufferState {
  bufferMs: number;
  triggeredFlash: number;
  triggerX: number;
  triggerY: number;
}

export const jumpBufferingConcept = definePlatformerConcept<BufferState>({
  id: 'jump-buffering',
  shortName: 'Jump Buffer',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'window',
      label: 'Buffer Window',
      min: 0,
      max: 250,
      step: 10,
      defaultValue: 130,
      unit: 'ms',
      detents: [100, 130, 180],
    },
  ],
  explainer: {
    whatYouFeel:
      'Pressing jump slightly before your feet touch the floor automatically fires the jump on the exact frame you land.',
    whyItWorks:
      'Without a buffer, pressing Space 2 frames too early gets silently dropped — making the controls feel "eaten" or unresponsive. Buffering turns eager inputs into crisp frame-1 hops.',
    tryThis:
      'Climb the floating steps and tap Space slightly *before* your feet touch down. With X-Ray ON, watch the amber ring queue your jump and fire it on the exact landing frame.',
    examples: ['Hollow Knight', 'Celeste', 'Super Meat Boy'],
    promptTip:
      'Add a 120ms jump input buffer: if the player presses jump while airborne, queue the input and immediately fire the jump if they land before the timer expires.',
  },
  createState: () => ({
    bufferMs: 0,
    triggeredFlash: 0,
    triggerX: 0,
    triggerY: 0,
  }),
  onTick(dt, { state }) {
    if (state.bufferMs > 0) {
      state.bufferMs = Math.max(0, state.bufferMs - dt * 1000);
    }
    if (state.triggeredFlash > 0) {
      state.triggeredFlash = Math.max(0, state.triggeredFlash - dt);
    }
  },
  onEvent(event, payload, { params, state }) {
    if (event === 'jumpPressed') {
      const p = payload as { grounded: boolean };
      if (!p.grounded) {
        state.bufferMs = params.window;
      }
    } else if (event === 'jumped') {
      const p = payload as { fromBuffer: boolean; x: number; y: number };
      if (p.fromBuffer) {
        state.triggeredFlash = 0.55;
        state.triggerX = p.x;
        state.triggerY = p.y;
      }
      state.bufferMs = 0;
    }
  },
  pipelines: {
    wantJump(want, { state }) {
      return want || state.bufferMs > 0;
    },
  },
  renderXray(g, { params, state, world }) {
    const p = world.player;
    if (state.bufferMs > 0 && params.window > 0) {
      const ratio = state.bufferMs / params.window;
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h + 12;

      // Pulsing ring under feet showing queued jump
      g.strokeStyle = '#F59E0B';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, 6 + (1 - ratio) * 10, 0, Math.PI * 2);
      g.stroke();

      g.fillStyle = '#F59E0B';
      g.font = '700 10px "JetBrains Mono", monospace';
      g.fillText(`BUF ${Math.round(state.bufferMs)}ms`, cx - 26, cy + 20);
    }

    if (state.triggeredFlash > 0) {
      g.globalAlpha = Math.min(1, state.triggeredFlash * 2);
      g.fillStyle = '#F59E0B';
      g.font = '700 11px "JetBrains Mono", monospace';
      g.fillText('BUFFERED!', state.triggerX - 30, state.triggerY + 20);
      g.globalAlpha = 1;
    }
  },
  getReadout({ state }) {
    if (state.bufferMs > 0) return `QUEUED ${Math.round(state.bufferMs)}ms`;
    if (state.triggeredFlash > 0) return 'FIRED!';
    return 'IDLE';
  },
});
