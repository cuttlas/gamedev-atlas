import { definePlatformerConcept } from '../stages/platformer/api';
import { SECRET_LAYOUT } from '../stages/platformer/level';

const GOLD = '#FDE68A';
const AMBER = '#F59E0B';

interface SecretsState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

/** Visibility thresholds at which each breadcrumb becomes perceptible (a subtler setting hides the later cues first). */
const CUE_MIN = { crack: 0.15, dust: 0.3, glow: 0.45 } as const;

const activeClues = (v: number) => (v >= CUE_MIN.crack ? 1 : 0) + (v >= CUE_MIN.dust ? 1 : 0) + (v >= CUE_MIN.glow ? 1 : 0);
const seed = (i: number) => (i * 0.6180339887) % 1;

/** Deterministic jagged polyline along a (mostly vertical) seam. */
function crackPath(x: number, y0: number, y1: number, amp: number, steps: number, salt: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const jitter = (seed(i * 7 + salt) - 0.5) * 2 * amp;
    pts.push([x + jitter, y0 + (y1 - y0) * t]);
  }
  return pts;
}

function strokePts(g: CanvasRenderingContext2D, pts: [number, number][]) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  g.stroke();
}

export const discoverabilitySecretsConcept = definePlatformerConcept<SecretsState>({
  id: 'discoverability-secrets',
  shortName: 'Secrets & Clues',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'clue',
      label: 'Clue Visibility',
      min: 10,
      max: 100,
      step: 5,
      defaultValue: 65,
      unit: '%',
      detents: [10, 65, 100],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'You wander the stone chamber and something nags at you: a hairline crack running down the rock face, a few golden specks drifting out of the seam, a faint warm glow leaking at the edge. You walk up, push into the stone — and it gives way, revealing a hidden alcove with a treasure chest. It feels like you found it, not like the game told you. OFF, that same wall is perfectly identical to solid rock; there is nothing to notice, so almost everyone walks right past a room that is full of loot.',
    whyItWorks:
      'A secret only rewards curiosity if curiosity has something to grab. Good discoverability plants breadcrumbs — small, diegetic, layered cues that are individually deniable but collectively suggestive: a structural cue (a seam crack that breaks the masonry pattern), a motion cue (dust motes drifting out of a gap that the eye catches in peripheral vision) and a light cue (a warm shimmer that contrasts with the cold stone). Each cue alone is easy to miss; together they raise the probability that an observant player says "huh, that\'s odd" and tests it. The strength is a tuning dial: too faint and nobody finds it, too bright and it stops feeling like a secret.',
    tryThis:
      'Walk the chamber OFF and try to guess where the secret is — there is no way to know. Switch ON at the default 65% and look at the big rock on the right: spot the crack, the dust and the glow, then walk into the lower face to pass through the false wall and open the chest. Drag Clue Visibility down to 10% (only the crack survives) and see how hard it gets; push to 100% and it becomes an obvious marker. Turn on X-Ray to see the false wall go see-through with every cue labelled and the discovered / hidden status.',
    examples: ['Super Mario World', 'Dark Souls (illusory walls)', 'The Legend of Zelda: A Link to the Past', 'Metroid', 'Hollow Knight'],
    promptTip:
      'Add a hidden alcove behind a traversable false wall that is drawn identically to the surrounding stone when clues are off. When clues are on, layer three diegetic breadcrumbs driven by one 0–1 visibility multiplier: (1) a hairline crack that breaks the masonry along the false seam, (2) faint golden dust motes drifting out of the gap on a looping deterministic path, (3) a soft warm additive shimmer peeking through the seam. Gate cues by visibility thresholds so lower settings drop the weakest cue first, make the wall fade when the player walks into it, and track secretFound for telemetry.',
  },
  createState: () => ({ _: 0 }),
  renderWorld(g, { params, world }) {
    const v = params.clue / 100;
    const { wall } = SECRET_LAYOUT;
    const t = world.time;
    const sx = wall.x;
    const top = wall.y;
    const bot = wall.y + wall.h;

    g.save();
    // ── Seam crack: hairline masonry break running down the left edge, branching onto the face ──
    if (v >= CUE_MIN.crack) {
      const a = 0.35 + 0.65 * v;
      const main = crackPath(sx + 3, top - 6, bot - 2, 2.2, 9, 3);
      g.lineJoin = 'round';
      g.globalAlpha = a;
      g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
      g.lineWidth = 1.6;
      strokePts(g, main);
      g.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      g.lineWidth = 1;
      strokePts(g, main.map(([x, y]) => [x + 1.4, y] as [number, number]));
      // Branches off the main crack
      const b1 = [main[3], [main[3][0] + 9, main[3][1] + 4], [main[3][0] + 17, main[3][1] + 3]] as [number, number][];
      const b2 = [main[6], [main[6][0] + 8, main[6][1] - 3], [main[6][0] + 14, main[6][1] - 9], [main[6][0] + 22, main[6][1] - 8]] as [number, number][];
      g.strokeStyle = 'rgba(0, 0, 0, 0.8)';
      g.lineWidth = 1.2;
      strokePts(g, b1);
      strokePts(g, b2);
      // Horizontal seam along the top edge of the false wall
      strokePts(g, crackPath(sx + 4, top, top, 1.6, 1, 1).concat([[sx + 28, top + 1.5], [sx + 52, top - 0.5]]));
    }

    // ── Warm shimmer peeking through the seam (additive) ──
    if (v >= CUE_MIN.glow) {
      const pulse = 0.72 + 0.28 * Math.sin(t * 2.1);
      g.globalCompositeOperation = 'lighter';
      const grad = g.createLinearGradient(sx - 20, 0, sx + 6, 0);
      grad.addColorStop(0, 'rgba(255, 190, 80, 0)');
      grad.addColorStop(1, `rgba(255, 190, 80, ${0.5 * v * pulse})`);
      g.fillStyle = grad;
      g.fillRect(sx - 20, top + 6, 26, wall.h - 8);
      g.fillStyle = `rgba(255, 224, 140, ${0.5 * v * pulse})`;
      g.fillRect(sx + 1, top + 10, 2, wall.h - 16);
      // Light spill on the floor outside the seam
      const spill = g.createRadialGradient(sx - 8, bot, 2, sx - 8, bot, 46);
      spill.addColorStop(0, `rgba(255, 190, 80, ${0.35 * v * pulse})`);
      spill.addColorStop(1, 'rgba(255, 190, 80, 0)');
      g.fillStyle = spill;
      g.fillRect(sx - 56, bot - 24, 96, 26);
      g.globalCompositeOperation = 'source-over';
    }

    // ── Golden dust motes drifting out of the gap ──
    if (v >= CUE_MIN.dust) {
      const n = Math.round(6 + 10 * v);
      g.fillStyle = GOLD;
      for (let i = 0; i < n; i++) {
        const u = (t * (0.12 + 0.08 * seed(i + 2)) + seed(i + 1)) % 1;
        const x0 = sx - 1;
        const y0 = bot - 14 - seed(i * 3 + 5) * (wall.h - 30);
        const x = x0 - u * (46 + seed(i + 9) * 40) + Math.sin(t * 1.4 + i * 2.7) * 4;
        const y = y0 - u * (22 + seed(i + 4) * 30) + Math.cos(t * 1.1 + i) * 3;
        g.globalAlpha = Math.sin(Math.PI * u) * (0.35 + 0.6 * v);
        const s = 1.6 + seed(i + 6) * 1.6;
        g.fillRect(x, y, s, s);
      }
    }
    g.restore();
  },
  renderXray(g, { params, world }) {
    const v = params.clue / 100;
    const { wall, chest } = SECRET_LAYOUT;
    const st = world.secret;
    const t = world.time;
    g.font = '700 10px "JetBrains Mono", monospace';

    // False-wall volume + hidden chest
    g.strokeStyle = AMBER;
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    g.strokeRect(wall.x, wall.y, wall.w, wall.h);
    g.setLineDash([]);
    g.strokeStyle = GOLD;
    g.lineWidth = 1.5;
    g.strokeRect(chest.x - 4, chest.y - 4, chest.w + 8, chest.h + 4);
    g.fillStyle = AMBER;
    g.fillText('FALSE WALL · TRAVERSABLE', wall.x + 6, wall.y - 10);
    g.fillStyle = GOLD;
    g.fillText('TREASURE', chest.x - 8, chest.y - 12);

    // Cue call-outs with leader lines
    const cues: { label: string; min: number; fx: number; fy: number; ty: number }[] = [
      { label: 'SEAM CRACK', min: CUE_MIN.crack, fx: wall.x + 2, fy: wall.y + 26, ty: wall.y - 6 },
      { label: 'DUST MOTES', min: CUE_MIN.dust, fx: wall.x - 34, fy: wall.y + 52, ty: wall.y + 34 },
      { label: 'TREASURE GLOW', min: CUE_MIN.glow, fx: wall.x - 8, fy: wall.y + 74, ty: wall.y + 62 },
    ];
    cues.forEach((c, i) => {
      const on = v >= c.min;
      const w = c.label.length * 6.4 + 22;
      const bx = wall.x - 150 - (i === 0 ? 0 : 0);
      const by = c.ty - 11;
      g.strokeStyle = on ? GOLD : 'rgba(255,255,255,0.28)';
      g.lineWidth = on ? 1.8 : 1.2;
      g.setLineDash(on ? [] : [3, 4]);
      g.beginPath();
      g.moveTo(bx + w, by + 11);
      g.lineTo(c.fx, c.fy);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = 'rgba(5, 5, 8, 0.92)';
      g.fillRect(bx, by, w, 22);
      g.strokeStyle = on ? GOLD : 'rgba(255,255,255,0.3)';
      g.strokeRect(bx, by, w, 22);
      g.fillStyle = on ? GOLD : 'rgba(255,255,255,0.4)';
      g.fillText(`${on ? '●' : '○'} ${c.label}`, bx + 8, by + 15);
      if (on) {
        g.fillStyle = GOLD;
        g.fillRect(c.fx - 2.5, c.fy - 2.5, 5, 5);
      }
    });

    // Discovery status banner
    const found = !!st?.found;
    const w = 168;
    const bx = wall.x + wall.w / 2 - w / 2 + 20;
    const by = wall.y - 42 - Math.sin(t * 3) * 1.5;
    g.fillStyle = 'rgba(5, 5, 8, 0.92)';
    g.fillRect(bx, by, w, 22);
    g.strokeStyle = found ? '#34D399' : AMBER;
    g.lineWidth = 2;
    g.strokeRect(bx, by, w, 22);
    g.fillStyle = found ? '#34D399' : AMBER;
    g.fillText(found ? (st?.chestOpen ? 'SECRET FOUND · LOOT TAKEN' : 'SECRET FOUND ✓') : 'SECRET HIDDEN — NOT FOUND', bx + 8, by + 15);
  },
  getReadout({ world, params, enabled }) {
    const found = world.secret?.found ? 'YES' : 'HIDDEN';
    if (enabled === false) return `SECRET FOUND ${found} · ACTIVE CLUES 0/3 · VISIBILITY 0% · NO CLUES`;
    const v = params.clue / 100;
    return `SECRET FOUND ${found} · ACTIVE CLUES ${activeClues(v)}/3 · VISIBILITY ${Math.round(params.clue)}%`;
  },
});
