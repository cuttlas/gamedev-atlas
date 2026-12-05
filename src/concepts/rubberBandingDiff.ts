import {
  PLATFORMER_PHYSICS,
  RACE_BAND_FULL,
  RACE_MULT_MAX,
  RACE_MULT_MIN,
  RACE_RIVAL_BASE,
  definePlatformerConcept,
} from '../stages/platformer/api';

const VIOLET = '#C084FC';
const AMBER = '#F59E0B';

interface RubberConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const rubberBandingDifficultyConcept = definePlatformerConcept<RubberConceptState>({
  id: 'rubber-banding-difficulty',
  shortName: 'Rubber-Banding',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'catchup',
      label: 'Catch-Up Strength',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: 75,
      unit: '%',
      detents: [0, 75, 100],
      format: (v) => (v <= 0 ? '0% · FIXED' : `${Math.round(v)}%`),
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, the rival runs at one fixed speed. Trip on a hurdle once and they vanish over the horizon — the rest of the lap is a lonely jog you can no longer win; nail every hurdle and boost pad and you cruise ahead with nobody behind you, the race decided in the first ten seconds. ON, the rival breathes with you: sprint ahead and they dig in and close the gap, stumble and they ease off and let you catch up. Every lap ends within a few body-lengths of each other, and every hurdle matters because the other runner is always just over your shoulder.',
    whyItWorks:
      'Rubber-banding is a feedback controller on the distance between competitors: it measures the lead d = x_you − x_rival and scales the rival speed by a multiplier that grows with |d| — above 1× when you are far ahead, below 1× when they are far ahead — saturating at a bounded range (here 0.75×–1.35×) so the rival never teleports and never stops. Easing the curve with a smoothstep and a short exponential approach avoids visible jerks. Catch-Up Strength is the controller gain: 0% is an open loop (OFF), 100% reaches the full range at ±300 px. Done well the player never sees the strings; done too aggressively it feels like cheating, because skill stops mattering — which is exactly why it is a slider.',
    tryThis:
      'OFF: run a lap without tripping and notice the finish is a foregone conclusion — then deliberately hit a hurdle and watch the rival run away for good. Switch ON at 75% and repeat: the gap stays small whether you play well or badly. Drag Catch-Up Strength to 0% (no help) and to 100% (every lap is a photo finish). Turn on X-Ray to see the elastic tether stretch between you and the rival, the live Rival Speed Multiplier gauge (0.75×–1.35×) and the lead/lag distance bar.',
    examples: ['Mario Kart (item rubber-banding)', 'Need for Speed: Underground', 'Crash Team Racing', 'Left 4 Dead (AI Director pacing)', 'F-Zero GX AI racers'],
    promptTip:
      'Build a looping sprint-and-hurdle race track with a rival runner. Compute lead d = heroX − rivalX each tick. With the feature OFF the rival speed is a constant 0.97 × the hero top speed. With it ON the rival multiplier target is 1 + 0.35·s·smoothstep(|d|/300) when the hero is ahead and 1 − 0.25·s·smoothstep(|d|/300) when the rival is ahead, where s = Catch-Up Strength (0–100%, default 75%), approached with 1−exp(−3·dt) smoothing so the speed never snaps. Hurdles stumble the hero, boost pads reward skill, and crossing the finish line loops the lap through a short fade. X-Ray draws an elastic tether between the hero and the rival, the live rival speed multiplier (0.75×–1.35×) and a signed lead/lag bar. Track Gap (px), Rival Speed (×) and Laps Raced.',
  },
  createState: () => ({ _: 0 }),
  renderWorld(g, { world }) {
    const r = world.race;
    if (!r) return;
    const rv = r.rival;
    const t = world.time;
    const fy = 420 - rv.hop;
    if (rv.mult > 1.04) {
      // Rival digging in: cyan speed lines + BOOST chip
      g.fillStyle = `rgba(56, 217, 232, ${Math.min(0.6, (rv.mult - 1) * 2.2)})`;
      for (let i = 0; i < 4; i++) {
        const dx = 20 + i * 14 + ((t * 120) % 14);
        g.fillRect(rv.x - dx, fy - 36 + i * 8, 14, 2);
      }
    } else if (rv.mult < 0.96) {
      g.fillStyle = 'rgba(96, 165, 250, 0.5)';
      for (let i = 0; i < 3; i++) g.fillRect(rv.x - 6 + i * 6, fy - 55, 3, 5 + i * 2);
    }
    const label = rv.mult > 1.04 ? 'CATCHING UP' : rv.mult < 0.96 ? 'EASING OFF' : 'RIVAL';
    g.font = '700 9px "Silkscreen", monospace';
    const col = rv.mult > 1.04 ? '#38D9E8' : rv.mult < 0.96 ? '#60A5FA' : VIOLET;
    g.fillStyle = '#050507';
    g.fillRect(rv.x - 4, fy - 74, g.measureText(label).width + 10, 15);
    g.strokeStyle = col;
    g.lineWidth = 1.5;
    g.strokeRect(rv.x - 4, fy - 74, g.measureText(label).width + 10, 15);
    g.fillStyle = col;
    g.fillText(label, rv.x + 1, fy - 63);
  },
  renderXray(g, { world }) {
    const r = world.race;
    if (!r) return;
    const p = world.player;
    const rv = r.rival;
    const px = p.x + p.w / 2;
    const py = p.y + p.h * 0.45;
    const rx = rv.x;
    const ry = 420 - rv.hop - 22;
    // Elastic tether: a damped sine whose amplitude falls as the band stretches
    const dist = Math.hypot(rx - px, ry - py);
    const stretch = Math.min(1, Math.abs(r.gap) / RACE_BAND_FULL);
    const col = r.gap > 0 ? '#FF6B4A' : '#34D399';
    g.save();
    g.strokeStyle = '#050507';
    g.lineWidth = 5 + stretch * 2;
    const draw = (stroke: string, lw: number) => {
      g.strokeStyle = stroke;
      g.lineWidth = lw;
      g.beginPath();
      const n = 36;
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const amp = (1 - stretch) * 12 * Math.sin(u * Math.PI);
        const wob = Math.sin(u * Math.PI * (6 + (1 - stretch) * 6) + world.time * 10) * amp;
        const x = px + (rx - px) * u;
        const y = py + (ry - py) * u + wob - Math.sin(u * Math.PI) * Math.max(0, 22 * (1 - stretch));
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    };
    draw('#050507', 5 + stretch * 2);
    draw(col, 2 + stretch * 2);
    g.restore();
    g.fillStyle = col;
    g.fillRect(px - 4, py - 4, 8, 8);
    g.fillRect(rx - 4, ry - 4, 8, 8);
    g.font = '700 9px "JetBrains Mono", monospace';
    g.fillStyle = '#FFFFFF';
    g.fillText(`${Math.round(Math.abs(r.gap))} px`, (px + rx) / 2 - 12, Math.min(py, ry) - 20);
    void dist;

    // Panel
    const w = 236;
    const h = 126;
    const x = world.camera.x + world.viewW - w - 14;
    const y = world.camera.y + 96;
    g.fillStyle = 'rgba(5, 5, 8, 0.9)';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillText('RUBBER BAND · RIVAL SPEED', x + 8, y + 14);

    // Multiplier gauge 0.75× … 1.35×
    const gx = x + 12;
    const gw = w - 24;
    const gy = y + 34;
    const at = (m: number) => gx + ((m - RACE_MULT_MIN) / (RACE_MULT_MAX - RACE_MULT_MIN)) * gw;
    g.fillStyle = '#1B1B22';
    g.fillRect(gx, gy, gw, 12);
    g.fillStyle = 'rgba(96, 165, 250, 0.35)';
    g.fillRect(gx, gy, at(1) - gx, 12);
    g.fillStyle = 'rgba(56, 217, 232, 0.35)';
    g.fillRect(at(1), gy, gx + gw - at(1), 12);
    g.strokeStyle = '#050507';
    g.lineWidth = 1.5;
    g.strokeRect(gx, gy, gw, 12);
    g.fillStyle = '#FFFFFF';
    g.fillRect(at(1) - 1, gy - 3, 2, 18);
    const mx = at(Math.max(RACE_MULT_MIN, Math.min(RACE_MULT_MAX, rv.mult)));
    g.fillStyle = '#050507';
    g.fillRect(mx - 5, gy - 4, 10, 20);
    g.fillStyle = AMBER;
    g.fillRect(mx - 3, gy - 2, 6, 16);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fillText(`${RACE_MULT_MIN.toFixed(2)}×`, gx, gy + 28);
    g.fillText('1.00×', at(1) - 12, gy + 28);
    g.fillText(`${RACE_MULT_MAX.toFixed(2)}×`, gx + gw - 28, gy + 28);
    g.fillStyle = AMBER;
    g.fillText(`RIVAL ${rv.mult.toFixed(2)}×  ≈ ${Math.round(PLATFORMER_PHYSICS.moveSpeed * RACE_RIVAL_BASE * rv.mult)} px/s`, x + 12, gy - 8);

    // Lead / lag bar (centre = level, ±300 px = full band)
    const ly = y + 88;
    g.fillStyle = '#1B1B22';
    g.fillRect(gx, ly, gw, 12);
    const half = gw / 2;
    const f = Math.max(-1, Math.min(1, -r.gap / RACE_BAND_FULL));
    g.fillStyle = f >= 0 ? '#34D399' : '#FF3366';
    if (f >= 0) g.fillRect(gx + half, ly, half * f, 12);
    else g.fillRect(gx + half + half * f, ly, -half * f, 12);
    g.strokeStyle = '#050507';
    g.strokeRect(gx, ly, gw, 12);
    g.fillStyle = '#FFFFFF';
    g.fillRect(gx + half - 1, ly - 3, 2, 18);
    g.fillStyle = r.gap > 0 ? '#FF3366' : '#34D399';
    g.fillText(r.gap > 0 ? `RIVAL +${Math.round(r.gap)} px AHEAD` : `YOU +${Math.round(-r.gap)} px AHEAD`, x + 12, ly + 28);
  },
  getReadout({ world, enabled }) {
    const r = world.race;
    if (!r) return '';
    const lead = -r.gap;
    const gap = `${lead >= 0 ? '+' : '−'}${Math.round(Math.abs(lead))} px ${lead >= 0 ? '(YOU LEAD)' : '(RIVAL LEADS)'}`;
    return `GAP ${gap} · RIVAL SPEED ${r.rival.mult.toFixed(2)}×${enabled ? '' : ' (FIXED)'} · LAPS RACED ${r.laps} (W${r.wins} / L${r.losses})`;
  },
});
