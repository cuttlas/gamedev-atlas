import { FLOW_BAND, definePlatformerConcept, type FlowZone } from '../stages/platformer/api';

const AMBER = '#F59E0B';
const ZONE_COLOR: Record<FlowZone, string> = {
  FLOW: '#34D399',
  ANXIETY: '#FF3366',
  BOREDOM: '#60A5FA',
};

interface FlowConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const flowChannelConcept = definePlatformerConcept<FlowConceptState>({
  id: 'flow',
  shortName: 'Flow Channel',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'adapt',
      label: 'Adaptation Rate',
      min: 20,
      max: 150,
      step: 10,
      defaultValue: 100,
      unit: '%',
      detents: [20, 100, 150],
      format: (v) => `${Math.round(v)}%`,
    },
    {
      id: 'tempo',
      label: 'Base Tempo',
      min: 50,
      max: 150,
      step: 10,
      defaultValue: 100,
      unit: '%',
      detents: [50, 100, 150],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, the gauntlet never listens to you: set Base Tempo low and the orbs crawl past while you yawn through free coins; set it high and the orbs come at you faster than you can read, every run ends in a pile-up of hits. ON, the game watches how you play and quietly retunes the orb speed and spacing — start sloppy and it eases off, start nailing every hop and it tightens the screws — until you are hovering on the edge of your ability: busy, focused, never quite safe, never quite stuck. The timer disappears; you just keep going.',
    whyItWorks:
      'Mihaly Csikszentmihalyi\'s flow channel plots Challenge against Skill: when the challenge far exceeds your skill you feel ANXIETY, when your skill far exceeds the challenge you feel BOREDOM, and in the diagonal band between them — challenge ≈ skill — you get FLOW. Dynamic difficulty adjustment keeps you there with a feedback loop: an Elo-style skill estimate rises with successes (coins, clean dodges) and drops with failures (hits), weighted by how surprising each outcome was, and the challenge rating chases that estimate with an exponential approach, which in turn sets hazard speed and spacing. Adaptation Rate is the loop gain — too slow and you stay mismatched, too fast and it chases your every mistake.',
    tryThis:
      'Play OFF at the default Base Tempo (100%) and notice the orbs are too much; drop Base Tempo to 50% and it turns into a boring stroll. Switch ON at 100% — the first seconds are hard, then the tempo settles toward you. Try playing badly on purpose and watch it back off, then play cleanly and watch it ramp. Drag Adaptation Rate to 150% for a jumpy director and 20% for a sluggish one. Turn on X-Ray to watch your live dot travel across the Skill vs Challenge graph and the FLOW band follow it.',
    examples: ['Resident Evil 4 (adaptive difficulty)', 'Left 4 Dead (AI Director)', 'Celeste (Assist Mode)', 'Super Mario Bros. Wonder', 'Tetris Effect'],
    promptTip:
      'Build a dodge-and-collect gauntlet with a Dynamic Flow Director. Track an Elo-style skill estimate (`skill += k * (outcome - expected)` on coin pickups and clean dodges vs. hits) and a challenge rating in [0,1] that moves toward `skill + 0.05` with an exponential approach scaled by an Adaptation Rate slider (20–150%). Map challenge to orb speed (≈120–400 px/s) and spawn interval (≈3.4–0.5s) on a rhythmic low/high/pair pattern. Expose Base Tempo (50–150%) as the starting/static challenge. With the feature OFF challenge is a fixed value from Base Tempo and never adapts. Classify the zone as ANXIETY / FLOW / BOREDOM from challenge − skill, and add an X-Ray that draws the Skill-vs-Challenge flow-channel graph with a live dot.',
  },
  createState: () => ({ _: 0 }),
  renderWorld(g, { world }) {
    const f = world.flow;
    if (!f) return;
    const p = world.player;
    const t = world.time;
    const col = ZONE_COLOR[f.zone];
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const pulse = 0.6 + 0.4 * Math.sin(t * (f.zone === 'ANXIETY' ? 12 : f.zone === 'FLOW' ? 3 : 1.2));
    const glow = g.createRadialGradient(cx, cy, 4, cx, cy, 52);
    glow.addColorStop(0, `${col}${f.zone === 'FLOW' ? '55' : '33'}`);
    glow.addColorStop(1, `${col}00`);
    g.fillStyle = glow;
    g.fillRect(cx - 54, cy - 54, 108, 108);
    if (f.zone === 'FLOW') {
      g.strokeStyle = `${col}${Math.round(120 + pulse * 100).toString(16).padStart(2, '0')}`;
      g.lineWidth = 2;
      g.strokeRect(p.x - 5, p.y - 5, p.w + 10, p.h + 10);
    }
    g.font = '700 9px "Silkscreen", monospace';
    const label = f.zone;
    g.fillStyle = '#050507';
    g.fillRect(cx - 28, p.y - 30, 56, 15);
    g.strokeStyle = col;
    g.lineWidth = 1.5;
    g.strokeRect(cx - 28, p.y - 30, 56, 15);
    g.fillStyle = col;
    g.fillText(label, cx - label.length * 2.7, p.y - 19);
  },
  renderXray(g, { world }) {
    const f = world.flow;
    if (!f) return;
    const w = 176;
    const h = 196;
    const x = world.camera.x + world.viewW - w - 14;
    const y = world.camera.y + 50;
    const px = x + 30;
    const py = y + 22;
    const S = 130;
    g.font = '700 9px "JetBrains Mono", monospace';
    g.fillStyle = 'rgba(5, 5, 8, 0.88)';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillText('FLOW CHANNEL · SKILL vs CHALLENGE', x + 8, y + 14);

    const sx = (v: number) => px + v * S;
    const sy = (v: number) => py + S - v * S;
    // Plot field
    g.fillStyle = 'rgba(255, 51, 102, 0.1)';
    g.fillRect(px, py, S, S);
    // Flow band polygon: |challenge − skill| ≤ band, clipped to the unit square
    g.beginPath();
    g.moveTo(sx(0), sy(FLOW_BAND));
    g.lineTo(sx(1 - FLOW_BAND), sy(1));
    g.lineTo(sx(1), sy(1));
    g.lineTo(sx(1), sy(1 - FLOW_BAND));
    g.lineTo(sx(FLOW_BAND), sy(0));
    g.lineTo(sx(0), sy(0));
    g.closePath();
    g.fillStyle = 'rgba(52, 211, 153, 0.22)';
    g.fill();
    g.fillStyle = 'rgba(96, 165, 250, 0.1)';
    g.beginPath();
    g.moveTo(sx(FLOW_BAND), sy(0));
    g.lineTo(sx(1), sy(1 - FLOW_BAND));
    g.lineTo(sx(1), sy(0));
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(52, 211, 153, 0.8)';
    g.lineWidth = 1.2;
    g.setLineDash([4, 3]);
    g.beginPath();
    g.moveTo(sx(0), sy(0));
    g.lineTo(sx(1), sy(1));
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 1;
    g.strokeRect(px, py, S, S);

    // Zone labels
    g.fillStyle = ZONE_COLOR.ANXIETY;
    g.fillText('ANXIETY', px + 4, py + 12);
    g.fillStyle = ZONE_COLOR.BOREDOM;
    g.fillText('BOREDOM', px + S - 52, py + S - 6);
    g.fillStyle = ZONE_COLOR.FLOW;
    g.save();
    g.translate(px + S * 0.5, py + S * 0.5);
    g.rotate(-Math.PI / 4);
    g.fillText('FLOW', -10, -6);
    g.restore();

    // Axis captions
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fillText('SKILL →', px + S - 38, py + S + 13);
    g.save();
    g.translate(px - 8, py + S - 4);
    g.rotate(-Math.PI / 2);
    g.fillText('CHALLENGE →', 0, 0);
    g.restore();

    // Trail + live dot
    g.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    g.lineWidth = 1.5;
    g.beginPath();
    f.trail.forEach((q, i) => (i === 0 ? g.moveTo(sx(q.x), sy(q.y)) : g.lineTo(sx(q.x), sy(q.y))));
    g.lineTo(sx(f.skill), sy(f.challenge));
    g.stroke();
    const col = ZONE_COLOR[f.zone];
    g.fillStyle = '#050507';
    g.fillRect(sx(f.skill) - 7, sy(f.challenge) - 7, 14, 14);
    g.fillStyle = col;
    g.fillRect(sx(f.skill) - 5, sy(f.challenge) - 5, 10, 10);
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 1.2;
    g.strokeRect(sx(f.skill) - 5, sy(f.challenge) - 5, 10, 10);

    g.fillStyle = col;
    g.fillText(`${f.zone} · Δ ${(f.challenge - f.skill >= 0 ? '+' : '') + (f.challenge - f.skill).toFixed(2)}`, x + 8, y + h - 8);
    g.fillStyle = AMBER;
    g.fillText(`S ${f.skill.toFixed(2)}  C ${f.challenge.toFixed(2)}`, x + 100, y + h - 8 - 0);
  },
  getReadout({ world }) {
    const f = world.flow;
    if (!f) return '';
    return `FLOW ZONE ${f.zone} · CHALLENGE RATING ${(f.challenge * 10).toFixed(1)}/10 · STREAK ${f.streak} (BEST ${f.bestStreak}) · HITS ${f.hits}`;
  },
});
