import { CHOICE_BUILDS, CHOICE_SHRINES, PLATFORMER_PHYSICS, definePlatformerConcept, type ChoiceRoute } from '../stages/platformer/api';

const AMBER = '#F59E0B';

interface ChoiceConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

/** Which routes a build can actually clear, from its effective stats (same numbers the sim uses). */
function routesFor(speed: number, jump: number, smash: number): ChoiceRoute[] {
  const apex = Math.pow(-PLATFORMER_PHYSICS.jumpVelocity * jump, 2) / (2 * PLATFORMER_PHYSICS.gravity);
  const out: ChoiceRoute[] = [];
  if (smash > 0.01) out.push('GROUND');
  const mid = apex >= 96;
  if (mid) out.push('MID');
  // Each sky gap is 270 px: air distance ≈ MOVE_SPEED × speed × (2·v/g)
  const air = PLATFORMER_PHYSICS.moveSpeed * speed * ((2 * -PLATFORMER_PHYSICS.jumpVelocity * jump) / PLATFORMER_PHYSICS.gravity);
  if (mid && air >= 245) out.push('SKY');
  return out;
}

function bar(g: CanvasRenderingContext2D, x: number, y: number, w: number, label: string, value: number, lo: number, hi: number, neutral: number, color: string, text: string) {
  g.font = '700 9px "JetBrains Mono", monospace';
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.fillText(label, x, y + 9);
  const bx = x + 50;
  const bw = w - 50 - 44;
  const u = (v: number) => Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  g.fillStyle = '#1B1B22';
  g.fillRect(bx, y, bw, 12);
  g.fillStyle = color;
  g.fillRect(bx, y, bw * u(value), 12);
  g.strokeStyle = '#FFFFFF';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(bx + bw * u(neutral), y - 2);
  g.lineTo(bx + bw * u(neutral), y + 14);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillText(text, bx + bw + 6, y + 9);
}

export const meaningfulChoiceConcept = definePlatformerConcept<ChoiceConceptState>({
  id: 'meaningful-choice',
  shortName: 'Meaningful Choice',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'contrast',
      label: 'Trade-Off Contrast',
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
      'OFF, you are offered a loadout of three shrines — TITAN, ZEPHYR, SENTINEL — and picking any of them recolours your hero and does absolutely nothing else. The same jump, the same speed, the same three-swing grind through the stone wall. The choice screen was theatre: whatever you press, you run the same course the same way. ON, each shrine pays you and bills you. TITAN shatters the thick stone wall in one blow but is slow and barely hops. ZEPHYR sprints and leaps high enough to ride the sky bridge across huge gaps, but its blows bounce off stone. SENTINEL is the steady middle. Now the first thing you do at the shrines changes every second of what follows — and you start looking at the three routes ahead as a puzzle that your build already half-solved.',
    whyItWorks:
      'A choice is meaningful only when options are different and none dominates: each build must be better at something and worse at something else, and the world must contain challenges that reward each specialty. If one option is strictly better, the choice is a trap (a "false choice" the player solves once and never revisits); if every option is identical, it is decoration. Trade-offs also make a decision readable — you can state the cost out loud ("I give up jump height for smashing power") — which is what makes it feel like yours. The Trade-Off Contrast slider lerps each stat between neutral and its full value: stat = 1 + (build − 1) × contrast. At 0% the choice evaporates even with the feature ON; at 100% the three builds are unmistakably different.',
    tryThis:
      'OFF first: equip each shrine (walk onto it and pause, strike it, or press 1 / 2 / 3) and try the stone wall in the low tunnel — three swings for every build, same jump, same speed. Switch ON at 100% contrast and try again: TITAN breaks the wall in one hit but cannot climb to the mid lane; ZEPHYR bounces off the wall but can cross the sky gaps; SENTINEL handles ground and mid. Drag Trade-Off Contrast to 50% and 0% to watch the builds converge. Turn on X-Ray to see the live SPEED / JUMP / SMASH bars for your stance, a ✓ / ✗ for each route, and the route that matches your build highlighted in the world.',
    examples: ['Diablo / Path of Exile (build-defining class and skill trade-offs)', 'Hades (boons that trade defence for offence)', 'Slay the Spire (every card pick shapes the deck)', 'Overwatch / Apex Legends (heroes with different strengths and holes)', 'Dark Souls (heavy armour vs agile rolling)'],
    promptTip:
      'Build a split-route obstacle chamber with three loadout shrines at the start (1: TITAN, 2: ZEPHYR, 3: SENTINEL) equipped by walking onto and pausing on a shrine, striking it, or pressing 1/2/3. Three routes lead to one exit vault: a low tunnel blocked by a thick stone wall (hp 3, damage per strike = Smash), a mid lane on top of the tunnel roof with hurdles (needs jump apex ≥ ~96 px), and a sky lane of high decks with 270 px gaps (needs speed × jump ≥ ~1.18 for the air distance). OFF (false choice): every shrine only tints the hero — identical speed, jump and smash. ON: TITAN = speed 0.78×, jump 0.74×, smash 3 (one-hit stone, cannot climb to mid); ZEPHYR = speed 1.45×, jump 1.32×, smash 0 (bounces off stone, owns the sky lane); SENTINEL = 1× / 1× / 1 (ground + mid). A Trade-Off Contrast slider (0–100%, default 100%) applies stat = 1 + (build − 1) × contrast. X-Ray draws a live SPEED / JUMP / SMASH bar comparison vs neutral, route ✓/✗ chips, and highlights the route that matches the active build. Telemetry: Active Build, Route Unlocked, Trade-Off Contrast %.',
  },
  createState: () => ({ _: 0 }),
  renderWorld(g, { world }) {
    const c = world.choice;
    if (!c || !c.build || c.contrast < 0.05) return;
    const p = world.player;
    const k = c.contrast;
    const sh = CHOICE_SHRINES.find((s) => s.id === c.build);
    if (!sh) return;
    g.save();
    g.translate(p.x + p.w / 2, p.y + p.h + p.stepVisualY);
    g.strokeStyle = '#070914';
    g.lineWidth = 2;
    g.fillStyle = sh.color;
    if (c.build === 'TITAN') {
      // Shoulder plates + heavy base: mass you can see
      const sw = 6 + 6 * k;
      g.fillRect(-p.w / 2 - sw + 2, -p.h + 16, sw, 14);
      g.strokeRect(-p.w / 2 - sw + 2, -p.h + 16, sw, 14);
      g.fillRect(p.w / 2 - 2, -p.h + 16, sw, 14);
      g.strokeRect(p.w / 2 - 2, -p.h + 16, sw, 14);
      g.fillRect(-p.w / 2 - 2, -6, p.w + 4, 6);
    } else if (c.build === 'ZEPHYR') {
      // Wing blades + speed streaks
      const spd = Math.abs(p.vx);
      g.globalAlpha = 0.85;
      for (const sgn of [-1, 1]) {
        g.beginPath();
        g.moveTo(-sgn * (p.w / 2 - 2) * -1 * -1, -p.h + 18);
        g.lineTo(-p.facing * (p.w / 2 + 6), -p.h + 6 - 8 * k);
        g.lineTo(-p.facing * (p.w / 2 + 16 + 12 * k), -p.h + 22);
        g.closePath();
        if (sgn === 1) {
          g.fill();
          g.stroke();
        }
      }
      g.globalAlpha = 1;
      if (spd > 60) {
        g.strokeStyle = 'rgba(56, 217, 232, 0.6)';
        g.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          g.beginPath();
          g.moveTo(-p.facing * (p.w / 2 + 8), -p.h + 10 + i * 10);
          g.lineTo(-p.facing * (p.w / 2 + 8 + 18 + (spd / 428) * 20), -p.h + 10 + i * 10);
          g.stroke();
        }
      }
    } else {
      // Sentinel: a front-facing shield
      g.fillRect(p.facing === 1 ? p.w / 2 - 1 : -p.w / 2 - 7, -p.h + 12, 8, 22);
      g.strokeRect(p.facing === 1 ? p.w / 2 - 1 : -p.w / 2 - 7, -p.h + 12, 8, 22);
    }
    g.restore();
  },
  renderXray(g, { world }) {
    const c = world.choice;
    if (!c) return;
    const build = c.build;
    const match: ChoiceRoute | null = build && c.contrast > 0.3 ? CHOICE_BUILDS[build].route : null;
    const able = routesFor(c.speed, c.jump, c.smash);

    // Route overlays in the world
    const lines: { r: ChoiceRoute; pts: [number, number][]; label: string; lx: number; ly: number }[] = [
      { r: 'GROUND', pts: [[560, 395], [1700, 395]], label: 'LOW', lx: 640, ly: 386 },
      { r: 'MID', pts: [[560, 320], [1700, 320]], label: 'MID', lx: 640, ly: 311 },
      { r: 'SKY', pts: [[600, 250], [700, 180], [770, 180], [1040, 180], [1180, 180], [1450, 180], [1590, 180], [1860, 180], [2000, 180]], label: 'SKY', lx: 1100, ly: 166 },
    ];
    for (const ln of lines) {
      const ok = able.includes(ln.r);
      const hot = match === ln.r;
      const color = hot ? '#FDE68A' : ok ? 'rgba(52, 211, 153, 0.7)' : 'rgba(255, 51, 102, 0.55)';
      g.strokeStyle = color;
      g.lineWidth = hot ? 4 : 2;
      g.setLineDash(hot ? [] : [7, 6]);
      g.beginPath();
      g.moveTo(ln.pts[0][0], ln.pts[0][1]);
      for (let i = 1; i < ln.pts.length; i++) g.lineTo(ln.pts[i][0], ln.pts[i][1]);
      g.stroke();
      g.setLineDash([]);
      g.font = '700 10px "Silkscreen", monospace';
      g.fillStyle = color;
      g.fillText(`${ln.label} ${ok ? '✓' : '✗'}${hot ? '  ◀ YOUR BUILD' : ''}`, ln.lx, ln.ly);
    }

    // Stat panel (screen-pinned)
    const w = 232;
    const h = 142;
    const x = world.camera.x + world.viewW - w - 14;
    const y = world.camera.y + 50;
    g.fillStyle = 'rgba(5, 5, 8, 0.9)';
    g.fillRect(x, y, w, h);
    const sh = CHOICE_SHRINES.find((s) => s.id === build);
    g.strokeStyle = sh ? sh.color : 'rgba(255,255,255,0.22)';
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);
    g.font = '700 9px "JetBrains Mono", monospace';
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillText(`STANCE · ${build ?? 'NONE (neutral)'}`, x + 8, y + 14);
    const col = sh ? sh.color : AMBER;
    bar(g, x + 8, y + 24, w - 16, 'SPEED', c.speed, 0.6, 1.6, 1, col, `${c.speed.toFixed(2)}×`);
    bar(g, x + 8, y + 44, w - 16, 'JUMP', c.jump, 0.6, 1.5, 1, col, `${c.jump.toFixed(2)}×`);
    bar(g, x + 8, y + 64, w - 16, 'SMASH', c.smash, 0, 3, 1, col, c.smash.toFixed(1));
    g.fillStyle = 'rgba(255,255,255,0.4)';
    g.fillText('white tick = neutral (a false choice)', x + 8, y + 90);
    let cx = x + 8;
    for (const r of ['GROUND', 'MID', 'SKY'] as ChoiceRoute[]) {
      const ok = able.includes(r);
      g.fillStyle = ok ? 'rgba(52, 211, 153, 0.18)' : 'rgba(255, 51, 102, 0.14)';
      g.fillRect(cx, y + 100, 68, 18);
      g.strokeStyle = match === r ? '#FDE68A' : ok ? '#34D399' : '#FF3366';
      g.lineWidth = match === r ? 2 : 1;
      g.strokeRect(cx, y + 100, 68, 18);
      g.fillStyle = ok ? '#34D399' : '#FF3366';
      g.fillText(`${r} ${ok ? '✓' : '✗'}`, cx + 6, y + 112);
      cx += 74;
    }
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fillText(match ? `${build} ▸ ${match} route` : `contrast ${Math.round(c.contrast * 100)}% — builds converge`, x + 8, y + 134);
  },
  getReadout({ world, enabled }) {
    const c = world.choice;
    if (!c) return '';
    const able = routesFor(c.speed, c.jump, c.smash);
    const routes = able.length > 0 ? able.join('+') : 'NONE';
    const note = !enabled ? ' (SAME FOR EVERY BUILD)' : '';
    return `ACTIVE BUILD ${c.build ?? 'NONE'} · ROUTE UNLOCKED ${routes}${note} · TRADE-OFF CONTRAST ${Math.round(c.contrast * 100)}%`;
  },
});
