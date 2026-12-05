import { STICK, definePlatformerConcept } from '../stages/platformer/api';
import { STICK_DRIFT, stickResponse } from '../stages/platformer/studies';

const ORANGE = '#E85D3F';
const GREEN = '#34D399';
const RED = '#FF3366';

interface DeadZoneState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const inputDeadZonesConcept = definePlatformerConcept<DeadZoneState>({
  id: 'input-dead-zones-response-curves',
  shortName: 'Dead Zones',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'deadzone',
      label: 'Dead Zone',
      min: 0,
      max: 30,
      step: 1,
      defaultValue: 16,
      unit: '%',
      detents: [0, 16, 30],
      format: (v) => `${Math.round(v)}%`,
    },
    {
      id: 'exponent',
      label: 'Curve Exponent',
      min: 1,
      max: 3.5,
      step: 0.1,
      defaultValue: 2.2,
      unit: '',
      detents: [1, 2.2, 3.5],
      format: (v) => `x^${v.toFixed(1)}`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, you let go of the stick and the hero still creeps — a worn analog stick never rests at exactly zero, so it reports a wobbling ±12% and you slowly slide off the narrow plank. A small nudge is also twitchy: 10% tilt is 10% speed, and your thumb cannot hold that steady. ON, the same drift is swallowed whole: you stand dead still, and the first real push eases in smoothly from a gentle micro-step to a full sprint at the rim, so lining up a landing on a 46px plank feels precise instead of nervous.',
    whyItWorks:
      'Every analog stick has noise, so engines apply a dead zone: ignore any deflection with magnitude below a threshold. Cutting the input off naively makes a jump at the edge (0 → 16% speed), so the live magnitude is rescaled — (|v| − dz) / (1 − dz) — which maps the usable range back onto 0..1 with no step. A radial dead zone uses the magnitude of the 2D stick vector (a square axial one would eat diagonals). Then a response curve, out = in^exponent, puts most of the stick travel near centre into slow, fine movement and saves full speed for the outer rim. The two knobs trade filtering against sensitivity.',
    tryThis:
      'Play OFF first: stop on the first plank and let go of A / D — watch the hero creep and the raw dot wobble. Then try to nudge a few pixels with a tap. Switch ON and the creep vanishes. Drag Dead Zone down toward 0% and the drift starts leaking through again (below ~12% it beats the filter); push it to 30% and the stick feels numb. Raise Curve Exponent for fine control near centre, drop it to 1.0 for linear. Drag the on-screen stick with the mouse for full 2D input, and turn on X-Ray to see the dead-zone circle, raw vs filtered dots and the Input → Output curve.',
    examples: ['Celeste', 'Halo (aim response)', 'Dark Souls', 'Doom Eternal', 'Super Meat Boy'],
    promptTip:
      'Add an analog-stick input pipeline to a platformer: simulate hardware drift (±12%, low-frequency noise) on a virtual stick driven by keys (ramped tilt) or mouse drag, apply a radial dead zone with rescale `out = clamp((|v| - dz) / (1 - dz))`, then a power response curve `out = out ** exponent`, keeping the original direction. Expose Dead Zone (0–30%, default 16%) and Curve Exponent (1.0–3.5, default 2.2) sliders. With the feature OFF feed the raw clamped vector straight into movement so the hero creeps off narrow ledges at rest. Add an X-Ray that draws the stick with its dead-zone circle, raw vs filtered dots, and a live Input → Output graph.',
  },
  createState: () => ({ _: 0 }),
  renderXray(g, { params, world }) {
    const st = world.stick;
    if (!st) return;
    const dz = Math.max(0, params.deadzone ?? 16) / 100;
    const ex = Math.max(1, params.exponent ?? 2.2);
    const cx = world.camera.x + STICK.cx;
    const cy = world.camera.y + STICK.cy;
    const R = STICK.r;
    g.font = '700 9px "JetBrains Mono", monospace';

    // Dead-zone disc + drift envelope
    g.fillStyle = 'rgba(255, 51, 102, 0.2)';
    g.beginPath();
    g.arc(cx, cy, dz * R, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = RED;
    g.lineWidth = 1.5;
    g.setLineDash([4, 3]);
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = 'rgba(253, 230, 138, 0.55)';
    g.lineWidth = 1;
    g.strokeRect(cx - STICK_DRIFT * R, cy - STICK_DRIFT * R, STICK_DRIFT * R * 2, STICK_DRIFT * R * 2);

    // Raw trail (noisy) + dots
    for (let i = 0; i < st.trail.length; i++) {
      const q = st.trail[i];
      g.globalAlpha = (i / st.trail.length) * 0.5;
      g.fillStyle = ORANGE;
      g.fillRect(cx + q.x * R - 1.5, cy + q.y * R - 1.5, 3, 3);
    }
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(cx + st.rawX * R, cy + st.rawY * R);
    g.lineTo(cx + st.outX * R, cy + st.outY * R);
    g.stroke();
    g.fillStyle = GREEN;
    g.fillRect(cx + st.outX * R - 5, cy + st.outY * R - 5, 10, 10);
    g.strokeStyle = '#050507';
    g.lineWidth = 1.5;
    g.strokeRect(cx + st.outX * R - 5, cy + st.outY * R - 5, 10, 10);
    g.fillStyle = RED;
    g.fillText(`DZ ${Math.round(dz * 100)}%`, cx + dz * R + 4, cy - 3);
    g.fillStyle = ORANGE;
    g.fillText('RAW', cx - R - 8, cy + R + 14);
    g.fillStyle = GREEN;
    g.fillText('FILTERED', cx - R + 22, cy + R + 14);

    // Input → Output response curve panel
    const gx = cx + R + 28;
    const gy = cy - R - 14;
    const gw = 112;
    const gh = 100;
    g.fillStyle = 'rgba(5, 5, 8, 0.85)';
    g.fillRect(gx - 6, gy - 16, gw + 14, gh + 38);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1.5;
    g.strokeRect(gx - 6, gy - 16, gw + 14, gh + 38);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillText('INPUT → OUTPUT', gx, gy - 4);
    g.strokeStyle = 'rgba(255,255,255,0.3)';
    g.lineWidth = 1;
    g.strokeRect(gx, gy, gw, gh);
    // Linear (OFF) diagonal
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.setLineDash([3, 3]);
    g.beginPath();
    g.moveTo(gx, gy + gh);
    g.lineTo(gx + gw, gy);
    g.stroke();
    g.setLineDash([]);
    // Dead-zone shaded band
    g.fillStyle = 'rgba(255, 51, 102, 0.18)';
    g.fillRect(gx, gy, dz * gw, gh);
    // Live curve
    g.strokeStyle = GREEN;
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i <= 48; i++) {
      const u = i / 48;
      const o = stickResponse(u, dz, ex);
      const px = gx + u * gw;
      const py = gy + gh - o * gh;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();
    // Live marker
    const mag = Math.min(1, Math.hypot(st.rawX, st.rawY));
    const out = Math.min(1, Math.hypot(st.outX, st.outY));
    g.fillStyle = ORANGE;
    g.fillRect(gx + mag * gw - 4, gy + gh - out * gh - 4, 8, 8);
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 1.2;
    g.strokeRect(gx + mag * gw - 4, gy + gh - out * gh - 4, 8, 8);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fillText('IN', gx + gw - 10, gy + gh + 12);
    g.fillText('OUT', gx - 2, gy + gh + 12);
    g.fillStyle = GREEN;
    g.fillText(`x^${ex.toFixed(1)}`, gx + gw - 32, gy + 12);
  },
  getReadout({ params, world, enabled }) {
    const st = world.stick;
    if (!st) return '';
    const raw = Math.min(1, Math.hypot(st.rawX, st.rawY));
    const out = Math.abs(st.outX);
    const drift = Math.hypot(st.driftX, st.driftY);
    const dz = Math.max(0, params.deadzone ?? 16) / 100;
    const blocked = enabled !== false && drift < dz ? 'YES' : 'DRIFTING';
    return `RAW TILT ${Math.round(raw * 100)}% · FILTERED OUTPUT ${Math.round(out * 100)}% · DRIFT BLOCKED ${blocked}`;
  },
});
