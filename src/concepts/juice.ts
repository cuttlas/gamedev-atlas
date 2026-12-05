import { soundEngine } from '../engine/audio';
import { definePlatformerConcept, type Particle } from '../stages/platformer/api';

type Layer = 'MOTION' | 'PARTICLES' | 'CAMERA' | 'FLASH' | 'AUDIO';
const LAYERS: Layer[] = ['MOTION', 'PARTICLES', 'CAMERA', 'FLASH', 'AUDIO'];
const LAYER_COLORS: Record<Layer, string> = {
  MOTION: '#34D399',
  PARTICLES: '#F5C518',
  CAMERA: '#38D9E8',
  FLASH: '#FFFFFF',
  AUDIO: '#FF6B4A',
};
/** Seconds a layer stays lit on the X-Ray meter after it last fired. */
const LAYER_HOLD = 0.9;
/** Combo window (s) — collect/strike again inside it to keep the chain. */
const COMBO_WINDOW = 2.4;
/** Major-pentatonic semitone ladder: each combo step climbs the scale. */
const CHIME_STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

interface Popup {
  x: number;
  y: number;
  age: number;
  text: string;
  combo: number;
}

interface Ring {
  x: number;
  y: number;
  age: number;
  color: string;
}

interface JuiceState {
  combo: number;
  comboTimer: number;
  best: number;
  /** Vertical squash spring (+ = compressed, − = stretched). */
  sq: number;
  sqVel: number;
  /** Forward "punch" scale on strikes (decays to 0). */
  punch: number;
  /** Camera kick spring (world px). */
  kx: number;
  ky: number;
  kvx: number;
  kvy: number;
  /** Impact-flash intensity (0..1). */
  flash: number;
  /** Per-layer "last fired" strength 0..1 (decays over LAYER_HOLD). */
  layers: Record<Layer, number>;
  lastAction: string;
  popups: Popup[];
  rings: Ring[];
}

const freshLayers = (): Record<Layer, number> => ({ MOTION: 0, PARTICLES: 0, CAMERA: 0, FLASH: 0, AUDIO: 0 });

// ── WebAudio: a pitch-rising chime that climbs the pentatonic scale with the combo ──
let audioCtx: AudioContext | null = null;
function playChime(combo: number, intensity: number, heavy: boolean) {
  if (soundEngine.muted || typeof window === 'undefined') return;
  try {
    if (!audioCtx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const ac = audioCtx;
    const now = ac.currentTime;
    const step = CHIME_STEPS[Math.min(Math.max(combo, 1) - 1, CHIME_STEPS.length - 1)];
    const f0 = 523.25 * Math.pow(2, step / 12);
    const vol = Math.min(0.22, 0.085 * intensity);
    const voices: [OscillatorType, number, number][] = [
      ['sine', f0, 1],
      ['triangle', f0 * 2, 0.45],
      ['sine', f0 * 3, 0.18],
    ];
    for (const [type, freq, amp] of voices) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol * amp, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (heavy ? 0.34 : 0.24));
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  } catch {
    /* audio is best-effort */
  }
}

const sparkle = (x: number, y: number, vx: number, vy: number, size: number, life: number, color: string): Particle => ({
  x,
  y,
  vx,
  vy,
  size,
  life,
  maxLife: life,
  color,
});

export const juiceConcept = definePlatformerConcept<JuiceState>({
  id: 'juice',
  shortName: 'Juice',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'intensity',
      label: 'Juice Intensity',
      min: 0,
      max: 200,
      step: 10,
      defaultValue: 100,
      unit: '%',
      detents: [0, 100, 200],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'The arena sings. Every landing puffs dust and squashes you into the floor, every strike throws sparks, flashes white and kicks the camera, coins pop toward you with a "+100" and a chime that climbs the scale as your combo grows — you chase the next note. OFF, the exact same game is a dry spreadsheet: grey boxes blink out of existence in total silence and you feel nothing happened at all.',
    whyItWorks:
      'Juice is not one effect, it is layered redundancy: motion (squash, stretch, punch), particles, camera, a one-frame flash and sound all fire from the same event, so the brain reads "that was real, that was big" through several channels at once. Each layer scales with the size of the event (impact speed, combo count) and each is cheap and short — a few frames of overshoot, a handful of sparks, a 5px kick. Stack them and a trivial action becomes a reward; remove any one and the feedback gets thinner, remove all of them and the player cannot tell their input had consequences.',
    tryThis:
      'Play a few seconds with the switch OFF (or hold Tab): collect coins and punch the dummy, and notice how little feedback there is. Toggle ON and repeat — drop from the ledges, chain coins and strikes inside the 2.4s window and listen to the pitch climb. Then drag Juice Intensity to 200% (cartoon overload) and to 20% (barely there) to find the sweet spot. Turn on X-Ray to see which feedback layers fired for your last action.',
    examples: ['Vlambeer games (Nuclear Throne)', 'Super Meat Boy', 'Celeste', 'Peggle', 'Doom Eternal'],
    promptTip:
      'Add a juice layer system driven by gameplay events (land, hit, coin): motion — spring-damped squash/stretch and a forward punch scaled by impact; particles — dust on landing and radial sparks on hit; camera — a short decaying micro-kick opposite the strike; flash — a 2–3 frame white overlay on heavy hits; audio — a WebAudio chime whose pitch steps up a pentatonic scale per combo hit and resets after a 2.4s window; UI — floating "+N" popups. Scale every layer by one global intensity multiplier and keep each effect under ~300ms.',
  },
  createState: () => ({
    combo: 0,
    comboTimer: 0,
    best: 0,
    sq: 0,
    sqVel: 0,
    punch: 0,
    kx: 0,
    ky: 0,
    kvx: 0,
    kvy: 0,
    flash: 0,
    layers: freshLayers(),
    lastAction: '—',
    popups: [],
    rings: [],
  }),
  onTick(dt, { state }) {
    // Squash spring (ω≈21 rad/s, ζ≈0.3 — a lively overshoot)
    state.sqVel += (-440 * state.sq - 12.6 * state.sqVel) * dt;
    state.sq += state.sqVel * dt;
    // Camera kick spring (critically damped-ish)
    state.kvx += (-520 * state.kx - 26 * state.kvx) * dt;
    state.kx += state.kvx * dt;
    state.kvy += (-520 * state.ky - 26 * state.kvy) * dt;
    state.ky += state.kvy * dt;
    state.punch = Math.max(0, state.punch - dt * 7);
    state.flash = Math.max(0, state.flash - dt * 9);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    for (const l of LAYERS) state.layers[l] = Math.max(0, state.layers[l] - dt / LAYER_HOLD);
    for (const pop of state.popups) pop.age += dt;
    state.popups = state.popups.filter((p) => p.age < 0.95);
    for (const r of state.rings) r.age += dt;
    state.rings = state.rings.filter((r) => r.age < 0.45);
  },
  onEvent(event, payload, { state, params, world, rng }) {
    const I = params.intensity / 100;
    if (I <= 0.001) return;
    const p = world.player;
    const fire = (...ls: Layer[]) => {
      for (const l of ls) state.layers[l] = 1;
    };
    const bumpCombo = () => {
      state.combo += 1;
      state.comboTimer = COMBO_WINDOW;
      state.best = Math.max(state.best, state.combo);
    };

    if (event === 'landed') {
      const e = payload as { impactVy: number; x: number; y: number };
      const amount = Math.min(1.25, Math.max(0.15, e.impactVy / 900));
      state.sqVel += 15 * amount * I;
      const n = Math.ceil((5 + amount * 7) * I);
      for (let i = 0; i < n; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        world.particles.push(
          sparkle(
            e.x + dir * 6,
            e.y - 2,
            dir * (60 + rng() * 120 * amount),
            -(20 + rng() * 80 * amount),
            3 + rng() * 4 * I,
            0.3 + rng() * 0.22,
            '#D6C7B2'
          )
        );
      }
      fire('MOTION', 'PARTICLES');
      if (amount * I > 0.4) {
        state.kvy += 70 * amount * I;
        fire('CAMERA');
      }
      state.lastAction = 'LANDING';
    } else if (event === 'jumped') {
      state.sqVel -= 9 * I;
      const e = payload as { x: number; y: number };
      for (let i = 0; i < Math.ceil(4 * I); i++) {
        world.particles.push(
          sparkle(e.x + (rng() - 0.5) * 14, e.y - 1, (rng() - 0.5) * 120, -10 - rng() * 30, 3 + rng() * 3, 0.26, '#D6C7B2')
        );
      }
      fire('MOTION', 'PARTICLES');
      state.lastAction = 'JUMP';
    } else if (event === 'hit') {
      const e = payload as { target: 'crate' | 'dummy'; heavy: boolean; x: number; y: number };
      bumpCombo();
      state.punch = 1;
      state.flash = Math.min(1, state.flash + (e.heavy ? 0.85 : 0.5) * I);
      state.kvx += -p.facing * (e.heavy ? 330 : 210) * I;
      state.kvy += -(e.heavy ? 110 : 60) * I;
      const n = Math.ceil((8 + state.combo * 1.5) * I);
      for (let i = 0; i < n; i++) {
        const a = rng() * Math.PI * 2;
        const m = 120 + rng() * 260;
        world.particles.push(
          sparkle(e.x, e.y, Math.cos(a) * m, Math.sin(a) * m - 40, 2 + rng() * 4, 0.3 + rng() * 0.25, i % 3 === 0 ? '#FFFFFF' : '#FFD426')
        );
      }
      const pts = e.heavy ? 150 : 100;
      state.popups.push({ x: e.x, y: e.y - 20, age: 0, text: `+${pts}`, combo: state.combo });
      state.rings.push({ x: e.x, y: e.y, age: 0, color: '#FFD426' });
      playChime(state.combo, I, true);
      fire('MOTION', 'PARTICLES', 'CAMERA', 'FLASH', 'AUDIO');
      state.lastAction = `HIT ×${state.combo}`;
    } else if (event === 'coinCollected') {
      const e = payload as { x: number; y: number };
      bumpCombo();
      state.sqVel += 4 * I;
      const n = Math.ceil(9 * I);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rng() * 0.4;
        const m = 90 + rng() * 120;
        world.particles.push(sparkle(e.x, e.y, Math.cos(a) * m, Math.sin(a) * m - 30, 2 + rng() * 3, 0.32, i % 2 === 0 ? '#FFD426' : '#FFF1B8'));
      }
      state.popups.push({ x: e.x, y: e.y - 12, age: 0, text: '+100', combo: state.combo });
      state.rings.push({ x: e.x, y: e.y, age: 0, color: '#FFE066' });
      playChime(state.combo, I, false);
      fire('MOTION', 'PARTICLES', 'AUDIO');
      state.lastAction = `COIN ×${state.combo}`;
    }
  },
  pipelines: {
    spriteScale(base, { state, params, world }) {
      const I = params.intensity / 100;
      const p = world.player;
      let sx = 1;
      let sy = 1;
      // Landing / jump spring: volume-preserving squash
      const sq = Math.max(-0.5, Math.min(0.5, state.sq));
      sy -= sq * 0.55 * Math.min(1.5, I);
      sx += sq * 0.45 * Math.min(1.5, I);
      // Airborne speed stretch
      if (!p.grounded) {
        const st = Math.min(1, Math.abs(p.vy) / 900) * 0.16 * I;
        sy += st;
        sx -= st * 0.6;
      }
      // Strike punch: lean the volume into the blow
      sx += state.punch * 0.14 * I;
      sy -= state.punch * 0.05 * I;
      return { x: base.x * Math.max(0.5, sx), y: base.y * Math.max(0.5, sy) };
    },
    cameraOffset(base, { state, params }) {
      if (params.intensity < 1) return base;
      return { x: base.x + state.kx * 0.04, y: base.y + state.ky * 0.04, angle: base.angle };
    },
  },
  renderOverlay(g, { state, params }, { width, height }) {
    if (state.flash < 0.02) return;
    const I = Math.min(1.5, params.intensity / 100);
    g.fillStyle = `rgba(255, 255, 255, ${Math.min(0.42, state.flash * 0.3 * I)})`;
    g.fillRect(0, 0, width, height);
    // Hot-white vignette edges for punch
    const grad = g.createRadialGradient(width / 2, height / 2, height * 0.3, width / 2, height / 2, height * 0.95);
    grad.addColorStop(0, 'rgba(255,240,200,0)');
    grad.addColorStop(1, `rgba(255,214,38,${Math.min(0.3, state.flash * 0.25 * I)})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, width, height);
  },
  renderWorld(g, { state, params }) {
    const I = params.intensity / 100;
    if (I <= 0.001) return;
    for (const r of state.rings) {
      const t = r.age / 0.45;
      g.globalAlpha = (1 - t) * 0.9;
      g.strokeStyle = r.color;
      g.lineWidth = 3 * (1 - t) + 1;
      g.strokeRect(r.x - (6 + t * 26 * I), r.y - (6 + t * 26 * I), (6 + t * 26 * I) * 2, (6 + t * 26 * I) * 2);
    }
    g.globalAlpha = 1;
    g.textBaseline = 'alphabetic';
    for (const pop of state.popups) {
      const t = pop.age / 0.95;
      // Overshooting pop-in, then drift up and fade
      const popIn = t < 0.18 ? 0.6 + (t / 0.18) * 0.75 : 1.35 - Math.min(0.35, (t - 0.18) * 0.9);
      const size = Math.round((14 + Math.min(10, pop.combo * 1.2)) * popIn * Math.min(1.3, 0.6 + I * 0.5));
      const rise = 46 * (1 - Math.pow(1 - t, 2)) * (0.6 + I * 0.4);
      g.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      g.font = `700 ${size}px "Chakra Petch", sans-serif`;
      const label = pop.combo >= 2 ? `${pop.text}  ×${pop.combo}` : pop.text;
      const w = g.measureText(label).width;
      const hue = pop.combo >= 6 ? '#FF6B4A' : pop.combo >= 3 ? '#FFD426' : '#FFFFFF';
      g.fillStyle = 'rgba(5,5,8,0.85)';
      g.fillText(label, pop.x - w / 2 + 2, pop.y - rise + 2);
      g.fillStyle = hue;
      g.fillText(label, pop.x - w / 2, pop.y - rise);
    }
    g.globalAlpha = 1;
  },
  renderXray(g, { state, params, world }) {
    const I = params.intensity / 100;
    const x = world.camera.x + 18;
    const y = world.camera.y + 124;
    const rowH = 20;
    const w = 214;
    const h = 38 + LAYERS.length * rowH;
    g.font = '700 10px "JetBrains Mono", monospace';
    g.fillStyle = 'rgba(5, 5, 8, 0.88)';
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#E85D3F';
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);
    g.fillStyle = '#E85D3F';
    g.fillText('FEEDBACK LAYERS · LAST ACTION', x + 8, y + 14);
    g.fillStyle = '#FFFFFF';
    g.fillText(state.lastAction, x + 8, y + 28);
    LAYERS.forEach((l, i) => {
      const ry = y + 38 + i * rowH;
      const v = state.layers[l];
      g.fillStyle = v > 0.05 ? LAYER_COLORS[l] : 'rgba(255,255,255,0.35)';
      g.fillText(l, x + 8, ry + 11);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(x + 84, ry + 2, 120, 10);
      g.fillStyle = LAYER_COLORS[l];
      g.globalAlpha = 0.35 + 0.65 * v;
      g.fillRect(x + 84, ry + 2, 120 * v, 10);
      g.globalAlpha = 1;
      g.strokeStyle = 'rgba(255,255,255,0.25)';
      g.lineWidth = 1;
      g.strokeRect(x + 84, ry + 2, 120, 10);
    });
    // Combo window drain bar under the panel
    const cx = x;
    const cy = y + h + 6;
    g.fillStyle = 'rgba(5, 5, 8, 0.88)';
    g.fillRect(cx, cy, w, 22);
    g.strokeStyle = '#FFD426';
    g.strokeRect(cx, cy, w, 22);
    g.fillStyle = '#FFD426';
    g.fillText(`COMBO ×${state.combo}`, cx + 8, cy + 14);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(cx + 84, cy + 6, 120, 10);
    g.fillStyle = '#FFD426';
    g.fillRect(cx + 84, cy + 6, (120 * Math.max(0, state.comboTimer)) / COMBO_WINDOW, 10);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fillText(`${Math.round(I * 100)}%`, cx + w - 34, cy - 4);
  },
  getReadout({ state, params, enabled }) {
    if (enabled === false) return 'JUICE OFF · 0/5 LAYERS · COMBO ×0 · DRY & STERILE';
    const active = LAYERS.filter((l) => state.layers[l] > 0.05).length;
    return `ACTIVE LAYERS ${active}/5 · COMBO ×${state.combo} (BEST ${state.best}) · JUICE ${Math.round(params.intensity)}%`;
  },
});
