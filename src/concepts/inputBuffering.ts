import { definePlatformerConcept } from '../stages/platformer/api';

interface BufferState {
  /** An Attack press is waiting for the swing to become legal again. */
  queued: boolean;
  /** Ticks since the queued Attack press. */
  age: number;
  /** Attack-timeline frame the press landed on (for the X-Ray tick mark). */
  pressAt: number;
  jumpQueued: boolean;
  jumpAge: number;
  buffered: number;
  dropped: number;
  /** Frames left on the "frame-1 execution" flash and how early that press was. */
  execFlash: number;
  execEarly: number;
  /** Frames left on the red "DROPPED" mark and the timeline cell it sits on. */
  dropFlash: number;
  dropAt: number;
}

const FRAME_MS = 1000 / 60;
/** Mirrors the scene's `attackAnim.active` so the idle ghost timeline matches the real swing. */
const ACTIVE_F = 6;
const CELL = 6;

export const inputBufferingConcept = definePlatformerConcept<BufferState>({
  id: 'input-buffering',
  shortName: 'Input Buffer',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'window',
      label: 'Buffer Window',
      min: 2,
      max: 14,
      step: 1,
      defaultValue: 8,
      unit: 'f',
      detents: [4, 8, 12],
      format: (v) => `${Math.round(v)}f · ${Math.round(v * FRAME_MS)}ms`,
    },
    {
      id: 'recovery',
      label: 'Swing Recovery',
      min: 12,
      max: 28,
      step: 1,
      defaultValue: 20,
      unit: 'f',
      detents: [16, 20, 24],
      format: (v) => `${Math.round(v)}f · ${Math.round(v * FRAME_MS)}ms`,
    },
  ],
  explainer: {
    whatYouFeel:
      'Mash Attack and the strikes chain back-to-back in a steady, confident rhythm — even when you press a hair too early, the next swing simply fires the instant the previous one lets go. OFF, every press that lands a few frames before recovery ends is silently swallowed, so you stutter: swing… nothing… swing… and feel like the controls are ignoring you.',
    whyItWorks:
      'Human timing jitters by tens of milliseconds, but a swing\'s recovery is rigid. Input buffering remembers an Attack press made inside a short window (typically 4–12 frames, ~70–200ms) before the character is allowed to act, and replays it on the exact first legal frame. The player\'s intent is honoured with zero added latency — the move still happens at frame 1 of availability, never earlier — and only presses older than the window are discarded.',
    tryThis:
      'Stand at the dummy and hold-mash J / Z / Click as fast as you can. Toggle OFF (or hold Tab) and compare how many swings land per second. Then drag Buffer Window down to 2 frames — it starts dropping presses again — and push Swing Recovery to 28 to see how a longer lockout makes buffering matter even more. Turn on X-Ray to watch the amber press tick slide into the window and fire on frame 1.',
    examples: ['Street Fighter 6', 'Devil May Cry 5', 'Hollow Knight', 'Celeste', 'Dark Souls'],
    promptTip:
      'Add input buffering: when an Attack (or Jump) press arrives while the character cannot act yet, store the press with a timestamp. Each tick, if a stored press is younger than bufferWindow frames (default 8 @ 60Hz) and the action just became legal, execute it on that exact frame and clear the buffer; otherwise discard it. Never fire early — only replay on the first legal frame.',
  },
  createState: () => ({
    queued: false,
    age: 0,
    pressAt: 0,
    jumpQueued: false,
    jumpAge: 0,
    buffered: 0,
    dropped: 0,
    execFlash: 0,
    execEarly: 0,
    dropFlash: 0,
    dropAt: 0,
  }),
  onTick(_dt, { params, state }) {
    if (state.queued) {
      state.age += 1;
      if (state.age > params.window) {
        // Pressed too early: the window expired before the swing became legal
        state.queued = false;
        state.dropped += 1;
        state.dropFlash = 40;
        state.dropAt = state.pressAt;
      }
    }
    if (state.jumpQueued) {
      state.jumpAge += 1;
      if (state.jumpAge > params.window) state.jumpQueued = false;
    }
    if (state.execFlash > 0) state.execFlash -= 1;
    if (state.dropFlash > 0) state.dropFlash -= 1;
  },
  onEvent(event, payload, { state, world }) {
    if (event === 'attackPressed') {
      const e = payload as { ready: boolean };
      if (!e.ready) {
        // Latest press wins; it will be replayed on the first legal frame
        state.queued = true;
        state.age = 0;
        state.pressAt = world.player.attackAge;
      }
    } else if (event === 'swing') {
      if (state.queued) {
        state.buffered += 1;
        state.execFlash = 28;
        state.execEarly = state.age;
        state.queued = false;
      }
    } else if (event === 'jumpPressed') {
      const e = payload as { grounded: boolean };
      if (!e.grounded) {
        state.jumpQueued = true;
        state.jumpAge = 0;
      }
    } else if (event === 'jumped') {
      state.jumpQueued = false;
    }
  },
  pipelines: {
    attackRecovery(_frames, { params }) {
      return params.recovery;
    },
    wantAttack(want, { state }) {
      return want || state.queued;
    },
    wantJump(want, { state }) {
      return want || state.jumpQueued;
    },
  },
  renderXray(g, { params, state, world }) {
    const p = world.player;
    const inProgress = p.attackAge < p.attackStartupF + p.attackActiveF + p.attackRecoveryF;
    const A = inProgress ? p.attackActiveF : ACTIVE_F;
    const R = inProgress ? p.attackRecoveryF : Math.round(params.recovery);
    const total = A + R;
    const W = Math.min(Math.round(params.window), total);
    const w = total * CELL;
    const cx = p.x + p.w / 2;
    const x0 = Math.round(cx - w / 2);
    const y0 = Math.round(p.y - 58);
    const h = 12;

    g.font = '700 9px "JetBrains Mono", monospace';

    // Panel
    g.fillStyle = 'rgba(5, 5, 8, 0.82)';
    g.fillRect(x0 - 6, y0 - 16, w + 12, h + 44);
    g.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    g.lineWidth = 1;
    g.strokeRect(x0 - 6, y0 - 16, w + 12, h + 44);

    // Timeline cells: ACTIVE (red) then RECOVERY (cyan); spent cells dim, upcoming cells bright
    for (let i = 0; i < total; i++) {
      const spent = inProgress && i < p.attackAge;
      g.globalAlpha = !inProgress ? 0.32 : spent ? 0.3 : 1;
      g.fillStyle = i < A ? '#FF3366' : '#38D9E8';
      g.fillRect(x0 + i * CELL, y0, CELL - 1, h);
    }
    g.globalAlpha = 1;

    // Playhead
    if (inProgress && p.attackAge < total) {
      g.fillStyle = '#FFFFFF';
      g.fillRect(x0 + p.attackAge * CELL - 1, y0 - 4, 2, h + 8);
    }

    // Phase labels
    g.fillStyle = '#FF3366';
    g.fillText('ACTIVE', x0, y0 - 5);
    g.fillStyle = '#38D9E8';
    g.fillText('RECOVERY', x0 + A * CELL + 4, y0 - 5);

    // Buffer window bracket: the last W frames before the swing is legal again
    const bx = x0 + (total - W) * CELL;
    g.fillStyle = 'rgba(245, 158, 11, 0.9)';
    g.fillRect(bx, y0 + h + 3, W * CELL - 1, 3);
    g.fillRect(bx, y0 + h + 3, 1.5, 7);
    g.fillRect(bx + W * CELL - 2.5, y0 + h + 3, 1.5, 7);
    g.fillStyle = '#F59E0B';
    g.fillText(`BUFFER ${W}f`, bx, y0 + h + 19);

    // Queued press tick (amber)
    if (state.queued) {
      const tx = x0 + Math.min(total - 1, Math.max(0, state.pressAt)) * CELL + CELL / 2 - 1;
      const inWindow = state.pressAt >= total - W;
      g.fillStyle = inWindow ? '#F59E0B' : '#FFB86B';
      g.fillRect(tx, y0 - 10, 2, h + 20);
      g.fillStyle = '#F59E0B';
      g.fillText('J', tx - 3, y0 + h + 19);
      g.fillStyle = 'rgba(245, 158, 11, 0.95)';
      g.fillText(`QUEUED ${Math.round((params.window - state.age) * FRAME_MS)}ms`, x0, y0 + h + 31);
    }

    // Dropped press mark (red ✗)
    if (state.dropFlash > 0) {
      g.globalAlpha = Math.min(1, state.dropFlash / 14);
      const dx = x0 + Math.min(total - 1, Math.max(0, state.dropAt)) * CELL;
      g.fillStyle = '#FF3366';
      g.fillRect(dx, y0 - 10, 2, h + 20);
      g.fillText('✗ DROPPED', dx - 6, y0 + h + 31);
      g.globalAlpha = 1;
    }

    // Exact frame-1 execution flash
    if (state.execFlash > 0) {
      const t = state.execFlash / 28;
      g.globalAlpha = Math.min(1, t * 1.6);
      g.fillStyle = '#FFFFFF';
      g.fillRect(x0 - 3, y0 - 3, CELL + 5, h + 6);
      g.fillStyle = '#34D399';
      g.fillText(
        `FRAME 1 ✓  (pressed ${state.execEarly}f early)`,
        x0,
        y0 - 22 - (1 - t) * 8
      );
      g.globalAlpha = 1;
    }
  },
  getReadout({ state, params }) {
    const queueMs = state.queued ? Math.max(0, (params.window - state.age) * FRAME_MS) : 0;
    return `BUFFERED ${state.buffered} · DROPPED ${state.dropped} · QUEUE ${Math.round(queueMs)}ms`;
  },
});
