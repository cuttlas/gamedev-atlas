import { DOJO_GONG, definePlatformerConcept } from '../stages/platformer/api';

const CORAL = '#E85D3F';
const YELLOW = '#FACC15';
const SKY = '#38BDF8';

interface FeedbackConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

const intensityOf = (p: Record<string, number>) => Math.max(0, Math.min(2, (p.intensity ?? 100) / 100));

/** Scope window: the trace starts this long before the trigger (latest impact) and shows `SPAN` seconds. */
const PRE = 0.04;
const SPAN = 0.34;

export const feedbackLayeringConcept = definePlatformerConcept<FeedbackConceptState>({
  id: 'feedback-layering-sound-visual-haptic',
  shortName: 'Feedback Layer',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'intensity',
      label: 'Layer Intensity',
      min: 0,
      max: 200,
      step: 5,
      defaultValue: 100,
      unit: '%',
      detents: [0, 50, 100, 150, 200],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, you swing a sword at an armoured gong and a faint grey tint ghosts across it for a fraction of a second. No sparks, no sound, no rumble, no shake — the hit technically landed, and it feels like it did not. ON, the same strike detonates three layers on the very same frame: a spray of sparks, a white rim flash and the gong swinging on its cords (visual), a low thud under a metallic crack (audio), and a controller-style rumble with a small physical shake of the whole screen (haptic). Chain hits and the sparks grow. Nothing about the hit changed — only how many senses were told about it.',
    whyItWorks:
      'Players do not perceive an impact from one channel, they perceive it from the agreement between channels. Sight, sound and touch each carry a different time signature — a flash is instant, a thud has body, a rumble lasts — and when they begin together inside one frame (≈16 ms) the brain fuses them into one solid event. Skew them by even 50–100 ms and they separate into "a flash, then a noise". Layering is also redundancy: a player who is looking away still hears it, a player on mute still sees and feels it. Layer Intensity scales every channel together so the impact keeps its proportions; at 0% the three layers are present but silent, at 200% the event shouts.',
    tryThis:
      'OFF first: walk right and strike the gong a few times with J / Z / Click — notice how little the game tells you. Switch ON and repeat; do a quick four-hit chain and watch the sparks, flash, swing, thud-and-crack, controller buzz and screen jolt all arrive together. Drag Layer Intensity to 0% (everything present, nothing felt), then 200% (overpowering). Turn on X-Ray: the three-track scope (VISUAL / AUDIO / HAPTIC) triggers on every impact and shows all three waveforms starting on the same vertical line.',
    examples: ['Hades (hit-stop, flash, grunt and rumble on every strike)', 'Super Smash Bros. (screen shake, sparks and crunch on heavy hits)', 'Doom Eternal (glory kills: audio, gore, pause and haptics together)', 'Astro Bot (every surface has a distinct rumble + sound + particle)', 'Vampire Survivors (stacked pickup sounds, flashes and numbers)'],
    promptTip:
      'Build a combo dojo with an armoured gong hanging from a frame that the hero strikes with J/Z/Click. A Layer Intensity slider (0–200%, default 100%) scales three feedback layers that must all fire on the SAME simulation tick the hit is detected: Visual (spark particles that grow with combo count, a white rim flash, the gong swinging as a damped pendulum), Audio via WebAudio (a sine thud dropping to ~28 Hz plus a metallic crack made from a high-passed noise burst and inharmonic triangle partials at ratios 1 : 2.76 : 5.4), and Haptic (a simulated controller icon that buzzes plus a decaying camera micro-jolt, rumble × sin(150t)). OFF fires only a faint flat grey tint on the gong: zero sparks, zero audio, zero rumble. X-Ray draws a trigger-aligned 3-track oscilloscope (VISUAL, AUDIO, HAPTIC) built from the recorded impact timestamps so all three waveforms begin on one vertical line. Telemetry: Active Channels (3/3 vs 1/3), Sync Offset (0 ms), Combo Hits.',
  },
  createState: () => ({ _: 0 }),
  pipelines: {
    // Haptic layer, screen half: a small high-frequency camera jolt that decays with the rumble envelope
    cameraOffset(offset, ctx) {
      const d = ctx.world.dojo;
      if (!d || d.rumble < 0.01) return offset;
      const k = d.rumble;
      return {
        x: offset.x + Math.sin(ctx.world.time * 150) * 2.1 * k,
        y: offset.y + Math.cos(ctx.world.time * 173) * 1.6 * k,
        angle: offset.angle + Math.sin(ctx.world.time * 131) * 0.0035 * k,
      };
    },
  },
  renderWorld(g, { world }) {
    const d = world.dojo;
    if (!d || d.flash < 0.03) return;
    // Visual layer: expanding shock ring off the gong
    const u = 1 - d.flash;
    g.strokeStyle = `rgba(255, 233, 168, ${d.flash * 0.7})`;
    g.lineWidth = 4 * d.flash + 1;
    g.beginPath();
    g.arc(DOJO_GONG.x, DOJO_GONG.cy, DOJO_GONG.r + 10 + u * 70 * Math.min(1.3, d.intensity + 0.3), 0, Math.PI * 2);
    g.stroke();
  },
  renderXray(g, { world, params }) {
    const d = world.dojo;
    if (!d) return;
    const w = 304;
    const h = 156;
    const x = world.camera.x + world.viewW - w - 14;
    const y = world.camera.y + 122;
    g.fillStyle = 'rgba(5, 5, 8, 0.92)';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);
    g.font = '700 9px "JetBrains Mono", monospace';
    g.fillStyle = 'rgba(255,255,255,0.65)';
    g.fillText('3-LAYER SCOPE', x + 8, y + 14);
    g.fillStyle = '#34D399';
    g.fillText('SYNC Δ 0 ms', x + w - 76, y + 14);

    const last = d.impacts[d.impacts.length - 1];
    const t0 = last ? last.t - PRE : 0;
    const plotX = x + 58;
    const plotW = w - 68;
    const rowH = 38;
    const tracks = [
      { name: 'VISUAL', color: YELLOW, on: (i: { visual: boolean }) => i.visual },
      { name: 'AUDIO', color: CORAL, on: (i: { audio: boolean }) => i.audio },
      { name: 'HAPTIC', color: SKY, on: (i: { haptic: boolean }) => i.haptic },
    ];
    // Synthetic impulse responses (audio carriers are scaled down so they stay legible at ~1 ms / px)
    const sample = (kind: number, tau: number, amp: number) => {
      if (tau < 0) return 0;
      if (kind === 0) return amp * (tau < 0.012 ? tau / 0.012 : Math.exp(-(tau - 0.012) / 0.07));
      if (kind === 1) return amp * Math.exp(-tau / 0.11) * (0.65 * Math.sin(2 * Math.PI * 28 * tau) + 0.45 * Math.sin(2 * Math.PI * 95 * tau + 0.6));
      return amp * Math.exp(-tau / 0.16) * Math.sin(2 * Math.PI * 17 * tau);
    };
    for (let k = 0; k < 3; k++) {
      const ty = y + 24 + k * rowH;
      const mid = ty + rowH / 2 - 2;
      const tr = tracks[k];
      g.fillStyle = '#12121A';
      g.fillRect(plotX, ty, plotW, rowH - 4);
      g.strokeStyle = 'rgba(255,255,255,0.1)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(plotX, mid);
      g.lineTo(plotX + plotW, mid);
      g.stroke();
      const live = last ? tr.on(last) : false;
      g.fillStyle = live ? tr.color : 'rgba(255,255,255,0.35)';
      g.fillText(tr.name, x + 8, mid + 3);
      if (!last) continue;
      g.strokeStyle = live ? tr.color : 'rgba(255,255,255,0.22)';
      g.lineWidth = 1.6;
      g.beginPath();
      const recent = d.impacts.slice(-3);
      for (let px = 0; px <= plotW; px += 1) {
        const t = t0 + (px / plotW) * SPAN;
        let v = 0;
        for (const im of recent) if (tr.on(im)) v += sample(k, t - im.t, Math.min(1.4, im.amp));
        const yy = mid - Math.max(-1.5, Math.min(1.5, v)) * ((rowH - 8) / 2) * 0.72;
        if (px === 0) g.moveTo(plotX + px, yy);
        else g.lineTo(plotX + px, yy);
      }
      g.stroke();
      if (!live) {
        g.fillStyle = 'rgba(255,255,255,0.3)';
        g.fillText(k === 0 ? 'faint tint' : 'MUTED', plotX + plotW - 54, mid - 6);
      }
    }
    // Trigger line (all three channels start here) + sweeping "now" cursor
    if (last) {
      const trig = plotX + (PRE / SPAN) * plotW;
      g.strokeStyle = '#FFFFFF';
      g.lineWidth = 1.5;
      g.setLineDash([3, 3]);
      g.beginPath();
      g.moveTo(trig, y + 22);
      g.lineTo(trig, y + 24 + rowH * 3 - 4);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.fillText('T0', trig - 6, y + 20);
      const now = ((world.time - t0) / SPAN) * plotW;
      if (now >= 0 && now <= plotW) {
        g.strokeStyle = 'rgba(52, 211, 153, 0.8)';
        g.beginPath();
        g.moveTo(plotX + now, y + 22);
        g.lineTo(plotX + now, y + 24 + rowH * 3 - 4);
        g.stroke();
      }
    } else {
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.fillText('strike the gong to trigger the scope', plotX + 6, y + 24 + rowH * 1.5 + 3);
    }
    g.fillStyle = 'rgba(255,255,255,0.4)';
    g.fillText(`intensity ${Math.round(intensityOf(params) * 100)}%  ·  window ${Math.round(SPAN * 1000)} ms`, x + 8, y + h - 8);
  },
  getReadout({ world, enabled }) {
    const d = world.dojo;
    if (!d) return '';
    const ch = enabled ? (d.intensity > 0.02 ? '3/3' : '0/3') : '1/3';
    const sync = enabled ? '0 ms' : '—';
    return `ACTIVE CHANNELS ${ch} · SYNC OFFSET ${sync} · COMBO HITS ${d.combo} (BEST ${d.bestCombo})`;
  },
});
