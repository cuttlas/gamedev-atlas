import { EMG_BRAZIER, EMG_FAN, EMG_FLOOR_Y, EMG_GATE_HOME, definePlatformerConcept } from '../stages/platformer/api';
import { emergeWind } from '../stages/platformer/studies';

const AMBER = '#F59E0B';
const DIM = 'rgba(255,255,255,0.32)';

interface EmergenceConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

function arrow(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, w = 2) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - Math.cos(a - 0.45) * 9, y1 - Math.sin(a - 0.45) * 9);
  g.lineTo(x1 - Math.cos(a + 0.45) * 9, y1 - Math.sin(a + 0.45) * 9);
  g.closePath();
  g.fill();
}

/** A labelled rule chip: bright amber when its rule fired in the last moments, dim otherwise. */
function chip(g: CanvasRenderingContext2D, cx: number, cy: number, text: string, lit: number) {
  g.font = '700 9px "JetBrains Mono", monospace';
  const w = g.measureText(text).width + 16;
  const on = Math.min(1, lit);
  g.fillStyle = on > 0.02 ? `rgba(245, 158, 11, ${0.2 + 0.55 * on})` : 'rgba(5, 5, 8, 0.88)';
  g.fillRect(cx - w / 2, cy - 11, w, 22);
  g.strokeStyle = on > 0.02 ? AMBER : 'rgba(255,255,255,0.22)';
  g.lineWidth = on > 0.02 ? 2 : 1.5;
  g.strokeRect(cx - w / 2, cy - 11, w, 22);
  g.fillStyle = on > 0.02 ? '#FFF7E0' : DIM;
  g.fillText(text, cx - w / 2 + 8, cy + 3);
  return w;
}

export const emergenceConcept = definePlatformerConcept<EmergenceConceptState>({
  id: 'emergence',
  shortName: 'Emergence',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'spread',
      label: 'Spread Rate / Wind Push',
      min: 50,
      max: 200,
      step: 5,
      defaultValue: 110,
      unit: '%',
      detents: [50, 110, 200],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, the chamber is a diorama: the fan spins when you hit its switch, the brazier burns forever, the crates and the barrel sit there as inert props. Strike the brazier, run the fan — nothing connects, the vault stays sealed, and the only way "through" would be a script somebody forgot to write. ON, the very same props start talking to each other. The fan\'s airstream grabs the brazier\'s embers and throws them across the pit, an ember lands on a dry crate, the crate catches, its own embers ride the wind to the next crate, the flames creep to the oil barrel — and the barrel goes up and blows the gate off the vault. You never pressed a "solve" button. You just let three simple rules meet.',
    whyItWorks:
      'Emergence is what you get when a few simple, local, consistent rules act on shared objects: complex behaviour appears that no one authored. Here there are exactly three — Wind × Fire → Ember (airflow advects hot particles), Ember × Wood → Ignite (heat accumulates until a flammable catches), Fire × Barrel → Blast (oil needs more heat, then a short fuse, then an explosion). Each rule is trivial; the chain is not. That is why systemic games (Breath of the Wild, Noita, Dwarf Fortress) generate stories players retell: the solution space is the product of the rules, not a list of puzzle answers. The slider scales wind speed and heat transfer together, so you can watch the system fall below its critical threshold (embers die before the crates) and tip over it.',
    tryThis:
      'OFF first: strike the switch to start the fan, strike the brazier a few times, and notice nothing interacts. Switch ON, then strike the fan switch and the brazier — watch the embers ride the airstream over the pit, ignite the crates, and chain to the barrel. Drag Spread / Wind Push to 50% (embers never reach the crates) and 200% (ignition in seconds). Reset (R) and try it with the fan off. Turn on X-Ray to see the three rule chips — WIND × FIRE → EMBER, EMBER × WOOD → IGNITE, FIRE × BARREL → BLAST — light up one at a time as each emergent step happens, plus per-prop heat bars and the wind field.',
    examples: ['The Legend of Zelda: Breath of the Wild (fire, wind, metal and ice chemistry)', 'Noita (every pixel simulated by a handful of material rules)', 'Dwarf Fortress (systemic cascades of fluids, fire and mood)', 'Deus Ex: Human Revolution / Dishonored (systemic problem-solving)', 'Divinity: Original Sin 2 (surface and element combinations)'],
    promptTip:
      'Build a systemic mini-puzzle chamber with three interacting physical rules and zero scripted triggers: a lit fire brazier that constantly emits embers, a wind fan that blows rightward (toggled by striking its switch), and a chain of dry wooden crates next to an oil barrel blocking a distant treasure gate across a pit. A Spread Rate / Wind Push slider (50–200%, default 110%) scales airstream speed and heat transfer. ON: Rule 1 — wind speed W(x) = 640 × fanPower × push × e^(−dx/900) advects embers (ember.vx relaxes toward W at 3/s); Rule 2 — an ember touching dry wood adds 0.55 × spread heat (crate ignites at 1.0), and burning props heat neighbours within 70 px at 1.5 × spread × (1 − gap/70) per second and shed new embers; Rule 3 — an oil barrel ignites at heat 1.6, fuses 0.55 s, then blasts (radius 150) knocking the gate open. Striking the brazier launches extra sparks into the airstream. OFF: embers are decorative, never carried, and no heat transfers. X-Ray lights three rule chips as each step occurs and draws heat bars and wind vectors. Telemetry: Active Rules (3 vs 0), Chain Reactions, Vault State.',
  },
  createState: () => ({ _: 0 }),
  renderWorld(g, { world }) {
    const e = world.emerge;
    if (!e) return;
    // Heat glow around anything that is on fire
    for (const q of e.props) {
      if (q.status !== 'burning' && q.status !== 'fuse') continue;
      const cx = q.x + q.w / 2;
      const cy = q.y + q.h / 2;
      const grad = g.createRadialGradient(cx, cy, 4, cx, cy, 76);
      grad.addColorStop(0, `rgba(255, 150, 50, ${q.status === 'fuse' ? 0.4 : 0.26})`);
      grad.addColorStop(1, 'rgba(255, 150, 50, 0)');
      g.fillStyle = grad;
      g.fillRect(cx - 76, cy - 76, 152, 152);
    }
  },
  renderXray(g, { world }) {
    const e = world.emerge;
    if (!e) return;
    // Wind field vectors along the airstream
    for (let x = EMG_FAN.x + EMG_FAN.w + 30; x < 860; x += 80) {
      const w = emergeWind(e, x, EMG_FLOOR_Y - 60);
      if (w < 8) continue;
      arrow(g, x, EMG_FLOOR_Y - 60, x + Math.min(60, w * 0.1), EMG_FLOOR_Y - 60, 'rgba(147, 197, 253, 0.8)', 1.5);
    }
    // Heat bars above each prop
    for (const q of e.props) {
      if (q.status === 'ash' || q.status === 'blasted') continue;
      const th = q.kind === 'barrel' ? 1.6 : 1;
      const u = q.status === 'burning' || q.status === 'fuse' ? 1 : Math.min(1, q.heat / th);
      g.fillStyle = '#1B1B22';
      g.fillRect(q.x, q.y - 14, q.w, 5);
      g.fillStyle = u >= 1 ? '#FF3366' : AMBER;
      g.fillRect(q.x, q.y - 14, q.w * u, 5);
      g.strokeStyle = '#050507';
      g.lineWidth = 1;
      g.strokeRect(q.x, q.y - 14, q.w, 5);
    }
    // Rule chips + arrows between the three emergent steps
    const a = { x: 430, y: 300 };
    const b = { x: 668, y: 258 };
    const c = { x: 800, y: 214 };
    const wA = chip(g, a.x, a.y, 'WIND × FIRE → EMBER', e.ruleWind);
    const wB = chip(g, b.x, b.y, 'EMBER × WOOD → IGNITE', e.ruleIgnite);
    const wC = chip(g, c.x, c.y, 'FIRE × BARREL → BLAST', e.ruleBlast);
    arrow(g, EMG_FAN.x + EMG_FAN.w + 4, EMG_FAN.y + 28, a.x - wA / 2 - 3, a.y, e.ruleWind > 0 ? AMBER : 'rgba(255,255,255,0.2)');
    arrow(g, EMG_BRAZIER.x + EMG_BRAZIER.w / 2, EMG_BRAZIER.y - 18, a.x - wA / 2 - 3, a.y - 6, e.ruleWind > 0 ? AMBER : 'rgba(255,255,255,0.2)');
    arrow(g, a.x + wA / 2 + 3, a.y - 4, b.x - wB / 2 - 3, b.y + 2, e.ruleIgnite > 0 ? AMBER : 'rgba(255,255,255,0.2)');
    arrow(g, b.x + wB / 2 + 3, b.y - 4, c.x - wC / 2 - 3, c.y + 2, e.ruleBlast > 0 || e.ruleIgnite > 0 ? AMBER : 'rgba(255,255,255,0.2)');
    arrow(g, c.x + 30, c.y + 12, EMG_GATE_HOME.x + 8, EMG_GATE_HOME.y + 22, e.ruleBlast > 0 ? '#FF3366' : 'rgba(255,255,255,0.2)');
    g.font = '700 9px "JetBrains Mono", monospace';
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fillText(`${e.ignitions} ignitions · ${e.blasts} blast · chain ${e.chain}`, 560, 150);
  },
  getReadout({ world, enabled }) {
    const e = world.emerge;
    if (!e) return '';
    return `ACTIVE RULES ${enabled ? 3 : 0} · CHAIN REACTIONS ${e.chain} · VAULT STATE ${e.gateOpen ? 'OPEN' : 'SEALED'}`;
  },
});
