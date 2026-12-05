import { definePlatformerConcept, type WorldSnapshot } from '../stages/platformer/api';
import { SIGNIFIERS_FLOOR_Y, SIGNIFIERS_GATE, SIGNIFIERS_GOAL, SIGNIFIERS_PLATE } from '../stages/platformer/level';

interface SignifierState {
  /** 1 → 0 flash when the gate opens. */
  openFlash: number;
  /** 1 → 0 flash when the plate is pressed. */
  pressFlash: number;
}

const RED = '#FF3366';
const GREEN = '#34D399';
const AMBER = '#F59E0B';
const PLATE_CX = SIGNIFIERS_PLATE.x + SIGNIFIERS_PLATE.w / 2;
const GATE_CX = SIGNIFIERS_GATE.x + SIGNIFIERS_GATE.w / 2;
const GOAL_CX = SIGNIFIERS_GOAL.x + SIGNIFIERS_GOAL.w / 2;
const CONDUIT_Y = SIGNIFIERS_FLOOR_Y + 22;
/** Distance (px) from the plate at which the action prompt starts to appear. */
const PROMPT_RANGE = 230;

const conduitPath: [number, number][] = [
  [PLATE_CX, SIGNIFIERS_FLOOR_Y],
  [PLATE_CX, CONDUIT_Y],
  [GATE_CX, CONDUIT_Y],
  [GATE_CX, SIGNIFIERS_FLOOR_Y],
  [GATE_CX, SIGNIFIERS_GATE.y + 10],
];

/** How many of the three causal links (SWITCH→CONDUIT, CONDUIT→GATE, GATE→GOAL) are readable at this strength. */
const sightlinesFor = (s: number) => Math.min(3, Math.floor(s * 3 + 0.0001));

function cueCount(world: WorldSnapshot, s: number): number {
  const st = world.puzzle;
  if (!st || s < 0.05) return 0;
  const px = world.player.x + world.player.w / 2;
  let n = 1 /* conduit */ + 3 /* state lights */ + 1 /* gate field */ + 1; /* goal beacon */
  if (!st.open && Math.abs(px - PLATE_CX) < PROMPT_RANGE && !st.plateDown) n += 1; // keycap prompt
  if (st.open ? px < GOAL_CX - 60 : Math.abs(px - PLATE_CX) > 120) n += 1; // chevron breadcrumbs
  return n;
}

function keycap(g: CanvasRenderingContext2D, cx: number, cy: number, label: string, pulse: number, alpha: number) {
  const w = 44 + label.length * 4;
  const h = 26;
  const k = 1 + pulse * 0.08;
  g.save();
  g.globalAlpha = alpha;
  g.translate(cx, cy);
  g.scale(k, k);
  // Key base + top face (square, hard-edged)
  g.fillStyle = '#050507';
  g.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 7);
  g.fillStyle = '#7C5A12';
  g.fillRect(-w / 2, -h / 2 + 4, w, h);
  g.fillStyle = AMBER;
  g.fillRect(-w / 2, -h / 2, w, h);
  g.fillStyle = '#FDE68A';
  g.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, 3);
  g.fillStyle = '#050507';
  g.font = '700 12px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.fillText(label, 0, 5);
  g.textAlign = 'left';
  // Pointer toward the plate
  g.fillStyle = AMBER;
  g.beginPath();
  g.moveTo(-6, h / 2 + 8);
  g.lineTo(6, h / 2 + 8);
  g.lineTo(0, h / 2 + 15);
  g.closePath();
  g.fill();
  g.restore();
}

function chevrons(
  g: CanvasRenderingContext2D,
  fromX: number,
  toX: number,
  y: number,
  color: string,
  time: number,
  alpha: number
) {
  const dir = toX >= fromX ? 1 : -1;
  const step = 46;
  const len = Math.abs(toX - fromX);
  const shift = (time * 46) % step;
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.lineJoin = 'miter';
  for (let d = shift; d < len; d += step) {
    const x = fromX + dir * d;
    const fade = Math.min(1, d / 40) * Math.min(1, (len - d) / 40);
    g.globalAlpha = alpha * fade * 0.9;
    g.beginPath();
    g.moveTo(x - dir * 5, y - 7);
    g.lineTo(x + dir * 3, y);
    g.lineTo(x - dir * 5, y + 7);
    g.stroke();
  }
  g.globalAlpha = 1;
}

function lamp(g: CanvasRenderingContext2D, x: number, y: number, color: string, pulse: number, alpha: number) {
  g.save();
  g.globalAlpha = alpha;
  const glow = g.createRadialGradient(x, y, 1, x, y, 16 + pulse * 5);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = alpha * (0.45 + pulse * 0.25);
  g.fillStyle = glow;
  g.fillRect(x - 24, y - 24, 48, 48);
  g.globalAlpha = alpha;
  g.fillStyle = '#050507';
  g.fillRect(x - 5, y - 5, 10, 10);
  g.fillStyle = color;
  g.fillRect(x - 3.5, y - 3.5, 7, 7);
  g.fillStyle = '#FFFFFF';
  g.fillRect(x - 2, y - 2.5, 2, 2);
  g.restore();
}

export const signifiersConcept = definePlatformerConcept<SignifierState>({
  id: 'signifiers',
  shortName: 'Signifiers',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'strength',
      label: 'Signifier Strength',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: 100,
      unit: '%',
      detents: [0, 50, 100],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'The room tells you what to do without a single word. A glowing conduit runs from the floor plate straight into the gate, a pulsing keycap asks you to step on it, the lights flip from red to green, and a trail of chevrons walks you through the open gate to the goal. OFF, there is a grey slab on the floor and a grey wall — nothing says they are connected, so you wander, jump at the wall, and give up.',
    whyItWorks:
      'A signifier is any perceivable cue that communicates where an action can happen and what it will do. This room stacks the classic ones: a visible causal link (the conduit makes the invisible switch→gate wiring physical), an action prompt that appears when the player is close enough to need it, a binary state light that gives instant feedback (red = locked, green = open), and directional breadcrumbs that point to the next goal after the state changes. Players read these in a glance and form the correct mental model before they ever fail — which is exactly the point: guidance by design, not by tutorial text.',
    tryThis:
      'Play the room OFF (or hold Tab) and try to reach the goal platform — what opens the wall? Then switch ON and notice how the same room becomes obvious: follow the conduit, step on the plate, watch the lights turn green and follow the chevrons. Drag Signifier Strength to ~35% to see the cues thin out one by one, and turn on X-Ray to see the causal sightline graph SWITCH → CONDUIT → GATE → GOAL with the order the player\'s attention should flow.',
    examples: ['Portal 2', 'The Legend of Zelda: Breath of the Wild', 'Dead Space', 'Journey', 'Half-Life 2'],
    promptTip:
      'Add signifiers to a switch-and-gate puzzle: draw an animated conduit from the switch to the gate so the causal link is visible; show a pulsing keycap/action prompt when the player is within ~230px of the switch; put red/green state lights on the switch, the conduit and the gate; once the gate opens, draw directional chevron breadcrumbs from the player toward the goal. Drive every cue from a single 0–1 strength multiplier (alpha + animation amplitude), and keep the cue vocabulary consistent (red = locked, green = open) across the whole game.',
  },
  createState: () => ({ openFlash: 0, pressFlash: 0 }),
  onTick(dt, { state }) {
    state.openFlash = Math.max(0, state.openFlash - dt * 1.6);
    state.pressFlash = Math.max(0, state.pressFlash - dt * 3);
  },
  onEvent(event, _payload, { state }) {
    if (event === 'gateOpened') state.openFlash = 1;
    if (event === 'plateStepped') state.pressFlash = 1;
  },
  renderWorld(g, { state, params, world }) {
    const s = params.strength / 100;
    const st = world.puzzle;
    if (!st || s < 0.02) return;
    const t = world.time;
    const p = world.player;
    const px = p.x + p.w / 2;
    const col = st.open ? GREEN : RED;
    const pulse = 0.5 + 0.5 * Math.sin(t * (st.open ? 3 : 5.5));
    const gate = world.platforms.find((pl) => pl.role === 'gate');
    const gateX = gate ? (gate.x >= 0 ? gate.x : (gate.homeX ?? SIGNIFIERS_GATE.x)) : SIGNIFIERS_GATE.x;

    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';

    // ── Glowing floor conduit: switch → gate (flow speeds up and turns green when powered) ──
    const drawPath = () => {
      g.beginPath();
      conduitPath.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    };
    g.globalAlpha = s;
    g.strokeStyle = '#050507';
    g.lineWidth = 9;
    drawPath();
    g.stroke();
    g.strokeStyle = st.open ? 'rgba(52, 211, 153, 0.35)' : 'rgba(255, 51, 102, 0.28)';
    g.lineWidth = 6;
    drawPath();
    g.stroke();
    g.strokeStyle = col;
    g.lineWidth = 2.5;
    g.setLineDash([9, 13]);
    g.lineDashOffset = -t * (st.open ? 150 : 38);
    g.globalAlpha = s * (st.open ? 1 : 0.65 + pulse * 0.3);
    drawPath();
    g.stroke();
    g.setLineDash([]);

    // ── Plate: coloured pad + state lamp, depresses when stood on ──
    const pl = SIGNIFIERS_PLATE;
    const down = st.plateDown ? 3 : 0;
    g.globalAlpha = s;
    g.fillStyle = '#050507';
    g.fillRect(pl.x - 3, pl.y - 3 + down, pl.w + 6, pl.h + 6);
    g.fillStyle = st.open ? GREEN : AMBER;
    g.fillRect(pl.x, pl.y - 1 + down, pl.w, pl.h);
    g.fillStyle = '#FFFFFF';
    g.globalAlpha = s * (0.25 + 0.5 * state.pressFlash);
    g.fillRect(pl.x + 2, pl.y - 1 + down, pl.w - 4, 2);
    g.globalAlpha = s;
    // Pressure-plate arrows (point down at it)
    g.strokeStyle = '#050507';
    g.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const ax = pl.x + 12 + k * 20;
      g.beginPath();
      g.moveTo(ax - 4, pl.y + 0.5 + down);
      g.lineTo(ax, pl.y + 4 + down);
      g.lineTo(ax + 4, pl.y + 0.5 + down);
      g.stroke();
    }
    lamp(g, PLATE_CX, pl.y - 12, col, pulse, s);
    // Junction lamp on the conduit midpoint
    lamp(g, (PLATE_CX + GATE_CX) / 2, CONDUIT_Y, col, pulse, s);

    // ── Energy gate (or its green doorway when open) ──
    const gh = SIGNIFIERS_GATE;
    if (!st.open) {
      const grad = g.createLinearGradient(gateX, 0, gateX + gh.w, 0);
      grad.addColorStop(0, 'rgba(255, 51, 102, 0.55)');
      grad.addColorStop(0.5, 'rgba(255, 140, 170, 0.85)');
      grad.addColorStop(1, 'rgba(255, 51, 102, 0.55)');
      g.globalAlpha = s * (0.85 + pulse * 0.15);
      g.fillStyle = grad;
      g.fillRect(gateX, gh.y, gh.w, gh.h);
      // Rising scan bars
      g.fillStyle = 'rgba(255,255,255,0.55)';
      for (let k = 0; k < 7; k++) {
        const yy = gh.y + gh.h - (((t * 90 + k * (gh.h / 7)) % gh.h) | 0);
        g.fillRect(gateX + 2, yy, gh.w - 4, 2);
      }
      g.globalAlpha = s;
      g.strokeStyle = '#050507';
      g.lineWidth = 2.5;
      g.strokeRect(gateX, gh.y, gh.w, gh.h);
    } else {
      g.globalAlpha = s * (0.5 + 0.3 * state.openFlash + 0.2 * pulse);
      g.strokeStyle = GREEN;
      g.lineWidth = 2;
      g.setLineDash([8, 6]);
      g.strokeRect(gateX, gh.y, gh.w, gh.h);
      g.setLineDash([]);
      g.fillStyle = `rgba(52, 211, 153, ${0.1 + 0.3 * state.openFlash})`;
      g.fillRect(gateX, gh.y, gh.w, gh.h);
    }
    g.globalAlpha = s;
    // Gate posts + top lamp
    g.fillStyle = '#050507';
    g.fillRect(gateX - 6, gh.y - 8, gh.w + 12, 10);
    g.fillStyle = '#3A3A44';
    g.fillRect(gateX - 4, gh.y - 6, gh.w + 8, 6);
    lamp(g, gateX + gh.w / 2, gh.y - 18, col, pulse, s);

    // ── Goal beacon above the goal platform ──
    const gz = SIGNIFIERS_GOAL;
    const beam = g.createLinearGradient(0, gz.y - 120, 0, gz.y + gz.h);
    beam.addColorStop(0, 'rgba(245, 158, 11, 0)');
    beam.addColorStop(1, st.open ? 'rgba(52, 211, 153, 0.34)' : 'rgba(245, 158, 11, 0.16)');
    g.globalAlpha = s;
    g.fillStyle = beam;
    g.fillRect(GOAL_CX - 22, gz.y - 120, 44, 120 + gz.h);
    g.fillStyle = st.open ? GREEN : AMBER;
    g.fillRect(GOAL_CX - 2, gz.y + gz.h - 34, 4, 34);
    g.beginPath();
    g.moveTo(GOAL_CX + 2, gz.y + gz.h - 34);
    g.lineTo(GOAL_CX + 22, gz.y + gz.h - 27);
    g.lineTo(GOAL_CX + 2, gz.y + gz.h - 20);
    g.closePath();
    g.fill();

    // ── Directional chevron breadcrumbs ──
    if (st.open) {
      if (px < GOAL_CX - 60) chevrons(g, px + 40, GOAL_CX - 30, SIGNIFIERS_FLOOR_Y - 12, GREEN, t, s);
    } else if (Math.abs(px - PLATE_CX) > 120) {
      const dir = PLATE_CX > px ? 1 : -1;
      chevrons(g, px + dir * 40, PLATE_CX - dir * 50, SIGNIFIERS_FLOOR_Y - 12, AMBER, t, s * 0.8);
    }

    // ── Pulsing keycap action prompt as the player approaches the switch ──
    const dist = Math.abs(px - PLATE_CX);
    if (!st.open && !st.plateDown && dist < PROMPT_RANGE) {
      const near = 1 - dist / PROMPT_RANGE;
      keycap(g, PLATE_CX, pl.y - 52 - Math.sin(t * 5) * 2, 'STEP ▼', pulse, s * (0.35 + 0.65 * near));
    }
    g.restore();
  },
  renderXray(g, { params, world }) {
    const s = params.strength / 100;
    const st = world.puzzle;
    if (!st) return;
    g.font = '700 10px "JetBrains Mono", monospace';
    const p = world.player;
    const lit = sightlinesFor(s);
    const col = st.open ? GREEN : RED;

    const nodes: { label: string; x: number; y: number }[] = [
      { label: 'SWITCH', x: PLATE_CX, y: 360 },
      { label: 'CONDUIT', x: (PLATE_CX + GATE_CX) / 2, y: CONDUIT_Y + 30 },
      { label: 'GATE', x: GATE_CX, y: SIGNIFIERS_GATE.y - 44 },
      { label: 'GOAL', x: GOAL_CX, y: SIGNIFIERS_GOAL.y - 36 },
    ];
    const edge = (a: { x: number; y: number }, b: { x: number; y: number }) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      return { x0: a.x + (dx / d) * 34, y0: a.y + (dy / d) * 12, x1: b.x - (dx / d) * 34, y1: b.y - (dy / d) * 12 };
    };

    // Player attention entry: eyes → switch
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 1.5;
    g.setLineDash([3, 4]);
    g.beginPath();
    g.moveTo(p.x + p.w / 2, p.y - 6);
    g.lineTo(nodes[0].x, nodes[0].y + 12);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillText('LOOK', (p.x + p.w / 2 + nodes[0].x) / 2 - 10, (p.y + nodes[0].y) / 2 - 4);

    // Causal links with numbered attention-flow arrows
    for (let i = 0; i < 3; i++) {
      const e = edge(nodes[i], nodes[i + 1]);
      const on = i < lit;
      g.strokeStyle = on ? col : 'rgba(255,255,255,0.22)';
      g.lineWidth = on ? 2.5 : 1.5;
      g.setLineDash(on ? [] : [3, 4]);
      g.beginPath();
      g.moveTo(e.x0, e.y0);
      g.lineTo(e.x1, e.y1);
      g.stroke();
      g.setLineDash([]);
      const ang = Math.atan2(e.y1 - e.y0, e.x1 - e.x0);
      g.fillStyle = on ? col : 'rgba(255,255,255,0.3)';
      g.beginPath();
      g.moveTo(e.x1, e.y1);
      g.lineTo(e.x1 - Math.cos(ang - 0.4) * 9, e.y1 - Math.sin(ang - 0.4) * 9);
      g.lineTo(e.x1 - Math.cos(ang + 0.4) * 9, e.y1 - Math.sin(ang + 0.4) * 9);
      g.closePath();
      g.fill();
      // Numbered badge at the midpoint
      const mx = (e.x0 + e.x1) / 2;
      const my = (e.y0 + e.y1) / 2;
      g.fillStyle = '#050507';
      g.fillRect(mx - 8, my - 8, 16, 16);
      g.strokeStyle = on ? col : 'rgba(255,255,255,0.3)';
      g.lineWidth = 1.5;
      g.strokeRect(mx - 8, my - 8, 16, 16);
      g.fillStyle = on ? '#FFFFFF' : 'rgba(255,255,255,0.4)';
      g.fillText(String(i + 1), mx - 3, my + 4);
    }

    // Node tags
    nodes.forEach((n, i) => {
      const w = n.label.length * 6.6 + 14;
      const reached = i === 0 ? true : i <= lit;
      g.fillStyle = 'rgba(5, 5, 8, 0.9)';
      g.fillRect(n.x - w / 2, n.y - 11, w, 22);
      g.strokeStyle = reached ? col : 'rgba(255,255,255,0.3)';
      g.lineWidth = 1.5;
      g.strokeRect(n.x - w / 2, n.y - 11, w, 22);
      g.fillStyle = reached ? '#FFFFFF' : 'rgba(255,255,255,0.45)';
      g.fillText(n.label, n.x - w / 2 + 7, n.y + 4);
    });
    g.fillStyle = col;
    g.fillText(
      st.open ? `GATE OPEN · ${st.openTimer.toFixed(1)}s` : 'GATE LOCKED',
      GATE_CX - 36,
      SIGNIFIERS_GATE.y + SIGNIFIERS_GATE.h / 2
    );
  },
  getReadout({ params, world, enabled }) {
    const st = world.puzzle;
    const gate = st?.open ? 'OPEN' : 'LOCKED';
    if (enabled === false) return `GATE ${gate} · ACTIVE CUES 0 · SIGHTLINES 0/3 · NO SIGNIFIERS`;
    const s = params.strength / 100;
    return `GATE ${gate} · ACTIVE CUES ${cueCount(world, s)} · SIGHTLINES ${sightlinesFor(s)}/3`;
  },
});
