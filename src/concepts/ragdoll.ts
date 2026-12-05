import { RAG_BONES, RAG_BRACE, definePlatformerConcept } from '../stages/platformer/api';

const ORANGE = '#E85D3F';
const CYAN = '#38D9E8';
const GREEN = '#34D399';

interface RagdollConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const ragdollConcept = definePlatformerConcept<RagdollConceptState>({
  id: 'ragdoll-active-ragdoll',
  shortName: 'Ragdoll',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'stiffness',
      label: 'Muscle Stiffness (Active Ragdoll)',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: 45,
      unit: '%',
      detents: [0, 45, 100],
      format: (v) => (v <= 0 ? '0% · LIMP' : `${Math.round(v)}%`),
    },
    {
      id: 'impulse',
      label: 'Hit Impulse',
      min: 50,
      max: 200,
      step: 10,
      defaultValue: 120,
      unit: '%',
      detents: [50, 120, 200],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, you smack the dummy and a stiff cardboard cut-out topples over like a plank — no elbows, no knees, nothing that reacts to the stairs underneath it. ON, the same punch sends a floppy mannequin off the ledge: the head whips, the arms flail, the legs fold over every step and the whole body settles into a pile that is different every time. Slide Muscle Stiffness up and the dummy stops being a sack — after a short stun it braces its limbs, plants its feet and tries to push itself back onto its feet; at 0% it stays limp for good, at 100% it pops up like a stubborn robot.',
    whyItWorks:
      'A ragdoll is a handful of point-masses integrated with Verlet (position += position − previous position + acceleration·dt²) and held together by distance constraints — the "bones" — that are re-projected a few times per step so lengths stay fixed while angles are free. Collisions just push points out of the stairs and bleed tangential velocity as friction. An ACTIVE ragdoll adds muscles: every point is pulled by a damped spring toward a target pose (a standing skeleton planted on the ground), and the stiffness scales that spring. Cut the skeleton\'s joints (the OFF state here welds every pair of points together) and you get one rigid body that can only tip over.',
    tryThis:
      'Play OFF first: walk to the dummy, strike it (J / Z / Click) and watch the rigid plank tip off the deck. Switch ON and strike again — look at how every limb lands on a different step. Drag Muscle Stiffness to 0% for a pure limp corpse, then to 100% and watch it fight back and stand up. Push Hit Impulse to 200% to launch it down the whole staircase. Turn on X-Ray to see the live Verlet bones, joints, velocity vectors and the ghost pose the muscles are trying to hold.',
    examples: ['Half-Life 2', 'Grand Theft Auto V', 'Gang Beasts', 'Totally Accurate Battle Simulator', 'Red Dead Redemption 2'],
    promptTip:
      'Build a 2D Verlet ragdoll test dummy: 11 point-masses (head, neck, pelvis, two elbows + hands, two knees + feet) joined by 10 distance-constraint bones plus a head↔pelvis spine brace, integrated at 3 substeps × 7 constraint iterations with ground/platform circle-vs-AABB collision and sliding friction. Add an active-ragdoll layer: each point is pulled toward a standing-pose target planted on the ground under the pelvis by a damped spring scaled by a Muscle Stiffness slider (0 = limp, 100 = stiff), stunned for ~0.9s after every hit and ramping back in. Expose a Hit Impulse slider that scales the strike kick, and with the feature OFF replace the skeleton with all-pairs constraints so the body is one rigid plank.',
  },
  createState: () => ({ _: 0 }),
  renderXray(g, { world }) {
    const rd = world.ragdoll;
    if (!rd) return;
    const P = rd.pts;
    g.font = '700 10px "JetBrains Mono", monospace';

    // Muscle target ghost pose (dashed) + spring lines
    if (rd.muscle > 0.02) {
      g.globalAlpha = 0.25 + 0.55 * rd.muscle;
      g.strokeStyle = GREEN;
      g.lineWidth = 1.5;
      g.setLineDash([3, 4]);
      for (const [a, b] of RAG_BONES) {
        g.beginPath();
        g.moveTo(rd.targets[a].x, rd.targets[a].y);
        g.lineTo(rd.targets[b].x, rd.targets[b].y);
        g.stroke();
      }
      g.setLineDash([]);
      g.lineWidth = 1;
      for (let i = 0; i < P.length; i++) {
        g.beginPath();
        g.moveTo(P[i].x, P[i].y);
        g.lineTo(rd.targets[i].x, rd.targets[i].y);
        g.stroke();
        g.strokeRect(rd.targets[i].x - 2, rd.targets[i].y - 2, 4, 4);
      }
      g.globalAlpha = 1;
    }

    // Verlet constraint bones + brace
    g.strokeStyle = ORANGE;
    g.lineWidth = 2;
    for (const [a, b] of RAG_BONES) {
      g.beginPath();
      g.moveTo(P[a].x, P[a].y);
      g.lineTo(P[b].x, P[b].y);
      g.stroke();
    }
    g.strokeStyle = 'rgba(232, 93, 63, 0.45)';
    g.setLineDash([2, 3]);
    g.beginPath();
    g.moveTo(P[RAG_BRACE[0]].x, P[RAG_BRACE[0]].y);
    g.lineTo(P[RAG_BRACE[1]].x, P[RAG_BRACE[1]].y);
    g.stroke();
    g.setLineDash([]);

    // Joint circles + velocity vectors (px/s ÷ 8)
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      g.fillStyle = '#050507';
      g.beginPath();
      g.arc(p.x, p.y, 4.2, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#FFFFFF';
      g.lineWidth = 1.5;
      g.stroke();
      const vx = (p.x - p.px) * 180;
      const vy = (p.y - p.py) * 180;
      if (Math.hypot(vx, vy) > 40) {
        g.strokeStyle = CYAN;
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x + vx / 8, p.y + vy / 8);
        g.stroke();
        g.fillStyle = CYAN;
        g.fillRect(p.x + vx / 8 - 1.5, p.y + vy / 8 - 1.5, 3, 3);
      }
    }
    g.fillStyle = ORANGE;
    g.fillText(`${rd.mode} · MUSCLE ${Math.round(rd.muscle * 100)}%`, P[0].x - 36, P[0].y - 18);
    if (rd.muscle > 0.02) {
      g.fillStyle = GREEN;
      g.fillText('TARGET POSE', rd.targets[0].x - 28, rd.targets[0].y - 28);
    }
  },
  getReadout({ world, enabled }) {
    const rd = world.ragdoll;
    if (!rd) return '';
    const ke = rd.energy >= 1000 ? `${(rd.energy / 1000).toFixed(1)}k` : `${Math.round(rd.energy)}`;
    const mode = enabled === false ? 'RIGID' : rd.mode;
    return `ACTIVE CONSTRAINTS ${rd.constraints} · RAGDOLL STATE ${mode} · KINETIC ENERGY ${ke} · HITS ${rd.hits}`;
  },
});
