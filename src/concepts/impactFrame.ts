import { definePlatformerConcept } from '../stages/platformer/api';

interface ImpactState {
  /** Flash frames still to show (0 = idle). */
  flashLeft: number;
  /** Flash frames requested by the most recent hit. */
  flashTotal: number;
  /** Sim ticks of impact pause still to burn (frozen while > 0). */
  pauseLeft: number;
  /** Ticks elapsed since the last hit (drives the X-Ray timeline playhead). */
  sinceHit: number;
  hasHit: boolean;
  hits: number;
  lastHitTick: number;
  lastHitX: number;
  lastHitY: number;
  lastHeavy: boolean;
  /** Intensity (0–1) latched at the moment of impact. */
  intensity: number;
}

const FRAME_MS = 1000 / 60;
const TIMELINE_CELLS = 12;

export const impactFrameConcept = definePlatformerConcept<ImpactState>({
  id: 'impact-frame',
  shortName: 'Impact Frame',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'frames',
      label: 'Flash Frames',
      min: 1,
      max: 4,
      step: 1,
      defaultValue: 2,
      unit: 'f',
      detents: [1, 2, 3],
      format: (v) => `${Math.round(v)}f · ${Math.round(v * FRAME_MS)}ms`,
    },
    {
      id: 'contrast',
      label: 'Flash Contrast',
      min: 30,
      max: 100,
      step: 5,
      defaultValue: 100,
      unit: '%',
      detents: [50, 100],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'The instant a strike lands, the whole screen snaps to a stark inverted black-and-white frame for a heartbeat — hero, target and backdrop collapse into silhouettes — then the world snaps back. It reads as a hit that is too violent to render in colour. OFF, the same strike is just a sprite touching a sprite.',
    whyItWorks:
      'Perception latches onto sudden full-field luminance change. One to three frames (17–50ms) of extreme contrast, locked to the exact impact tick and paired with a matching pause, creates a visual "exclamation mark" that the brain registers as force without ever needing the hit to be slower or bigger. Anime fight scenes and fighting games both use it to punctuate their biggest connects.',
    tryThis:
      'Walk up and strike the crystal pillar (J / Z / Click). Flip the switch OFF (or hold Tab) and strike again. Then drag Flash Frames from 1 to 4 — 1–2 frames feels like a camera flash, 4 starts to feel like a stutter. Turn on X-Ray to see the frame-by-frame timeline strip.',
    examples: ['Street Fighter 6', 'Dragon Ball FighterZ', 'Hades', 'Hollow Knight', 'Persona 5'],
    promptTip:
      'Add an impact frame: on a heavy hit, for N=1–3 frames render the whole scene as a high-contrast inverted black/white (or crisp silhouette) pass, locked to the exact tick of contact, and pause gameplay updates for the same N+1 frames. Scale the flash intensity with a contrast parameter and keep it short — never longer than ~50ms.',
  },
  createState: () => ({
    flashLeft: 0,
    flashTotal: 0,
    pauseLeft: 0,
    sinceHit: 99,
    hasHit: false,
    hits: 0,
    lastHitTick: 0,
    lastHitX: 0,
    lastHitY: 0,
    lastHeavy: false,
    intensity: 1,
  }),
  onTick(_dt, { state }) {
    state.sinceHit += 1;
    if (state.flashLeft > 0) state.flashLeft -= 1;
    if (state.pauseLeft > 0) state.pauseLeft -= 1;
  },
  onEvent(event, payload, { params, state, world }) {
    if (event !== 'hit') return;
    const p = payload as { heavy: boolean; x: number; y: number };
    const n = Math.max(1, Math.round(params.frames));
    state.flashTotal = n;
    state.flashLeft = n;
    // Frozen ticks = n + 1 (flash frames + one settle tick), counted from the tick after the hit
    state.pauseLeft = n + 2;
    state.sinceHit = 0;
    state.hasHit = true;
    state.hits += 1;
    state.lastHitTick = world.tick;
    state.lastHitX = p.x;
    state.lastHitY = p.y;
    state.lastHeavy = p.heavy;
    state.intensity = Math.max(0, Math.min(1, params.contrast / 100));
  },
  pipelines: {
    isFrozen(frozen, { state }) {
      return frozen || state.pauseLeft > 0;
    },
  },
  renderOverlay(g, { state }, frame) {
    if (state.flashLeft <= 0) return;
    const { width, height, scale, camX, camY } = frame;
    const k = state.intensity;
    // Alternate polarity per frame in a multi-frame flash: inverted → positive → inverted…
    const frameIdx = state.flashTotal - state.flashLeft;
    const inverted = frameIdx % 2 === 0;

    // 1) Invert the finished scene (difference against white)…
    g.globalCompositeOperation = 'difference';
    g.globalAlpha = k;
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, width, height);
    // 2) …strip all colour so hero, target and backdrop read as pure silhouettes…
    g.globalCompositeOperation = 'saturation';
    g.globalAlpha = k;
    g.fillStyle = '#000000';
    g.fillRect(0, 0, width, height);
    // 3) …and crush the mid-tones to stark black / white by overlaying the frame onto itself.
    g.globalCompositeOperation = 'overlay';
    g.globalAlpha = k;
    try {
      for (let i = 0; i < 2; i++) {
        g.drawImage(g.canvas, 0, 0, g.canvas.width, g.canvas.height, 0, 0, width, height);
      }
    } catch {
      /* canvas self-draw unavailable — the inverted B/W pass above still reads clearly */
    }
    g.globalCompositeOperation = 'source-over';

    // Manga speed lines radiating from the point of contact
    const cx = (state.lastHitX - camX) * scale;
    const cy = (state.lastHitY - camY) * scale;
    const reach = Math.hypot(width, height);
    g.globalAlpha = Math.min(1, 0.35 + 0.65 * k);
    g.fillStyle = inverted ? '#FFFFFF' : '#000000';
    const rays = 22;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 + 0.11 * state.hits;
      const half = 0.016 + 0.012 * ((i * 7) % 5);
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 34 * scale, cy + Math.sin(a) * 34 * scale);
      g.lineTo(cx + Math.cos(a - half) * reach, cy + Math.sin(a - half) * reach);
      g.lineTo(cx + Math.cos(a + half) * reach, cy + Math.sin(a + half) * reach);
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
  },
  renderXray(g, { params, state, world }) {
    const n = Math.max(1, Math.round(params.frames));
    const pauseFrozen = n + 1;
    const x0 = world.camera.x + 18;
    const y0 = world.camera.y + 92;
    const cw = 22;
    const gap = 3;

    g.save();
    g.font = '700 10px "JetBrains Mono", monospace';
    g.fillStyle = '#E85D3F';
    g.fillText('IMPACT TIMELINE · 1 cell = 1 tick (16.7ms)', x0, y0 - 6);

    const rows: { label: string; on: (i: number) => boolean; color: string }[] = [
      { label: 'FLASH', on: (i) => i < n, color: '#FFFFFF' },
      { label: 'PAUSE', on: (i) => i >= 1 && i <= pauseFrozen, color: '#38D9E8' },
    ];
    const labelW = 44;
    rows.forEach((row, r) => {
      const ry = y0 + r * (cw + 6);
      g.fillStyle = 'rgba(218, 228, 255, 0.7)';
      g.fillText(row.label, x0, ry + cw / 2 + 3);
      for (let i = 0; i < TIMELINE_CELLS; i++) {
        const cx = x0 + labelW + i * (cw + gap);
        const active = row.on(i);
        g.fillStyle = active ? row.color : 'rgba(255,255,255,0.07)';
        g.fillRect(cx, ry, cw, cw);
        g.strokeStyle = active ? '#050507' : 'rgba(255,255,255,0.18)';
        g.lineWidth = 1.5;
        g.strokeRect(cx, ry, cw, cw);
      }
    });

    // Hit-window row: the strike's active hitbox frames before contact (attackTimer counts down 0.14s)
    const hy = y0 + rows.length * (cw + 6);
    g.fillStyle = 'rgba(218, 228, 255, 0.7)';
    g.fillText('HIT', x0, hy + cw / 2 + 3);
    const p = world.player;
    const windowTicks = Math.round(0.14 * 60);
    const winLeft = Math.round(p.attackTimer * 60);
    for (let i = 0; i < TIMELINE_CELLS; i++) {
      const cx = x0 + labelW + i * (cw + gap);
      const isContact = i === 0;
      g.fillStyle = isContact ? '#E85D3F' : 'rgba(232, 93, 63, 0.18)';
      g.fillRect(cx, hy, cw, cw);
      g.strokeStyle = isContact ? '#050507' : 'rgba(255,255,255,0.18)';
      g.strokeRect(cx, hy, cw, cw);
      if (isContact) {
        g.fillStyle = '#050507';
        g.fillText('X', cx + 7, hy + cw / 2 + 3);
      }
    }
    g.fillStyle = 'rgba(218, 228, 255, 0.6)';
    g.fillText(
      winLeft > 0 ? `STRIKE WINDOW ${winLeft}/${windowTicks}f live` : `STRIKE WINDOW ${windowTicks}f (J / Z / Click)`,
      x0 + labelW,
      hy + cw + 14
    );

    // Playhead
    if (state.hasHit && state.sinceHit < TIMELINE_CELLS) {
      const px = x0 + labelW + state.sinceHit * (cw + gap) - 1.5;
      g.strokeStyle = '#FFD426';
      g.lineWidth = 3;
      g.strokeRect(px, y0 - 2, cw + 3, (cw + 6) * (rows.length + 1) - 2);
    }

    // Contact marker at the world impact point
    if (state.hasHit && state.sinceHit < 30) {
      g.globalAlpha = Math.max(0, 1 - state.sinceHit / 30);
      g.strokeStyle = '#FFD426';
      g.lineWidth = 2;
      g.strokeRect(state.lastHitX - 10, state.lastHitY - 10, 20, 20);
      g.globalAlpha = 1;
    }
    g.restore();
  },
  getReadout({ state, params }) {
    const n = Math.max(1, Math.round(params.frames));
    const ms = Math.round(n * FRAME_MS);
    if (state.flashLeft > 0) {
      return `IMPACT FLASH ● frame ${state.flashTotal - state.flashLeft + 1}/${state.flashTotal} · ${ms}ms · contrast ${Math.round(state.intensity * 100)}%`;
    }
    if (state.hasHit) {
      return `IDLE · flash ${n}f (${ms}ms) · last hit @ tick ${state.lastHitTick} · hits ${state.hits}`;
    }
    return `ARMED · flash ${n}f (${ms}ms) · strike something (J / Z / Click)`;
  },
});
