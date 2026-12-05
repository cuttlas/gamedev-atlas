import { VAULT_FLOOR_Y, VAULT_RELIC_COUNT, VAULT_SAFE_COUNT, VAULT_SAFE_VALUE, definePlatformerConcept } from '../stages/platformer/api';

const GOLD = '#FDE68A';
const AMBER = '#F59E0B';
const SAFE = '#38D9E8';

interface RiskConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

const mult = (p: Record<string, number>) => Math.max(2, Math.min(8, Math.round(p.multiplier ?? 5)));

export const riskRewardConcept = definePlatformerConcept<RiskConceptState>({
  id: 'risk-vs-reward',
  shortName: 'Risk vs Reward',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'multiplier',
      label: 'Risk Multiplier',
      min: 2,
      max: 8,
      step: 1,
      defaultValue: 5,
      unit: '×',
      detents: [2, 5, 8],
      format: (v) => `${Math.round(v)}×`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, the vault is a solved problem: the wide floor and the knife-edge high wire both pay the same flat +10, so nobody with a brain climbs over the spikes — you just jog along the floor and the upper route might as well not exist. ON, the relics on the high wire pulse gold, the payout jumps to +50 (or whatever you set), a fanfare and a gold spray crown every pickup, and suddenly you are standing at the stairs asking yourself whether you trust your jumps. Fall and you lose the run; land it and you out-score the floor in a single pass.',
    whyItWorks:
      'A choice is only a choice when the options trade off. Risk-versus-reward design pairs a safe option with a guaranteed, modest return against a hazardous option with a larger, uncertain one — the expected value of the risky route is p × reward, so it is worth taking when p × (10 × multiplier) beats the safe payout. The multiplier slider moves the break-even point: at 2× only a flawless player profits from the risk, at 8× even a clumsy player should gamble. The fanfare, aura and size of the popup are not decoration: they make the reward legible before you commit, and they make success feel earned.',
    tryThis:
      'OFF first: grab a few coins from both routes and notice the flat +10 gives the high wire no reason to exist. Switch ON at 5× and decide for yourself — the safe floor still pays a steady +10 per coin, the upper route pays +50 per relic but a slip on the spikes sends you back to the start. Drag Risk Multiplier to 2× (barely worth it) and 8× (obviously worth it). Turn on X-Ray to see the route labels (SAFE ROUTE: 1× vs HIGH RISK: N×), the expected-value bars computed from your own clear rate, and how your score splits between the routes.',
    examples: ['Super Mario Bros. (high coin lines over pits)', 'Sonic the Hedgehog (upper vs. lower paths)', 'Celeste (strawberries off the critical path)', 'Hades (Pom of Power vs. Boon gambles)', 'Dark Souls (bonfire vs. unexplored shortcut)'],
    promptTip:
      'Build a dual-route platforming vault: a wide safe lower floor with steady +10 coins and an upper high-wire route of tiny platforms above a lethal spike slab holding golden relics. A Risk Multiplier slider (2–8×, default 5) makes each relic worth 10 × multiplier when the feature is ON; when OFF every pickup on both routes awards a flat +10. Give risky pickups a pulsing golden aura, a particle fountain, a rising WebAudio fanfare arpeggio and a large popup, and respawn the player on spike contact. X-Ray overlays route labels (SAFE ROUTE: 1× / HIGH RISK: N×) and a live expected-value breakdown: EV(safe) = Σ coin values, EV(risk) = potential × estimated clear rate p̂ = (risky+1)/(risky+falls+2), plus a stacked score bar split by route. Track total score, risky pickups, safe pickups and the multiplier.',
  },
  createState: () => ({ _: 0 }),
  renderWorld(g, { world, params }) {
    const v = world.vault;
    if (!v) return;
    const n = mult(params);
    const t = world.time;
    for (const c of world.coins) {
      if (!c.relic || c.collected) continue;
      const pulse = 0.5 + 0.5 * Math.sin(t * 5 + c.id);
      const rad = c.r * (2.6 + pulse * 0.9);
      const glow = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, rad * 1.5);
      glow.addColorStop(0, `rgba(253, 230, 138, ${0.55 + pulse * 0.25})`);
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      g.fillStyle = glow;
      g.fillRect(c.x - rad * 1.5, c.y - rad * 1.5, rad * 3, rad * 3);
      // Rotating diamond outline
      g.save();
      g.translate(c.x, c.y);
      g.rotate(Math.PI / 4 + Math.sin(t * 2 + c.id) * 0.2);
      g.strokeStyle = GOLD;
      g.lineWidth = 2;
      g.strokeRect(-c.r - 3, -c.r - 3, (c.r + 3) * 2, (c.r + 3) * 2);
      g.restore();
      g.font = '700 10px "Silkscreen", monospace';
      g.fillStyle = '#050507';
      g.fillText(`×${n}`, c.x - 8 + 1, c.y - c.r - 9 + 1);
      g.fillStyle = GOLD;
      g.fillText(`×${n}`, c.x - 8, c.y - c.r - 9);
    }
  },
  renderXray(g, { world, params }) {
    const v = world.vault;
    if (!v) return;
    const n = mult(params);
    // Route labels in the world
    g.font = '700 11px "Silkscreen", monospace';
    g.fillStyle = 'rgba(56, 217, 232, 0.9)';
    g.fillText('SAFE ROUTE: 1×', 600, VAULT_FLOOR_Y - 52);
    g.strokeStyle = 'rgba(56, 217, 232, 0.5)';
    g.lineWidth = 1.5;
    g.setLineDash([6, 5]);
    g.beginPath();
    g.moveTo(210, 402);
    g.lineTo(1250, 402);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = `rgba(253, 230, 138, 0.95)`;
    g.fillText(`HIGH RISK: ${n}×`, 700, 108);
    g.strokeStyle = 'rgba(253, 230, 138, 0.55)';
    g.setLineDash([6, 5]);
    g.beginPath();
    let first = true;
    for (const c of world.coins) {
      if (!c.relic) continue;
      if (first) g.moveTo(c.x, c.y);
      else g.lineTo(c.x, c.y);
      first = false;
    }
    g.stroke();
    g.setLineDash([]);

    // Expected-value panel
    const w = 214;
    const h = 178;
    const x = world.camera.x + world.viewW - w - 14;
    const y = world.camera.y + 50;
    g.font = '700 9px "JetBrains Mono", monospace';
    g.fillStyle = 'rgba(5, 5, 8, 0.9)';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillText('EXPECTED VALUE PER LAP', x + 8, y + 14);

    const safePot = VAULT_SAFE_COUNT * VAULT_SAFE_VALUE;
    const riskPot = VAULT_RELIC_COUNT * 10 * n;
    const p = (v.risky + 1) / (v.risky + v.falls + 2);
    const evSafe = safePot;
    const evRisk = riskPot * p;
    const maxV = Math.max(evSafe, riskPot, 1);
    const bw = w - 20;
    const bar = (label: string, pot: number, ev: number, yy: number, col: string) => {
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.fillText(label, x + 10, yy);
      g.fillStyle = '#1B1B22';
      g.fillRect(x + 10, yy + 4, bw, 12);
      g.fillStyle = col;
      g.fillRect(x + 10, yy + 4, (ev / maxV) * bw, 12);
      g.strokeStyle = `${col}AA`;
      g.lineWidth = 1;
      g.strokeRect(x + 10, yy + 4, (pot / maxV) * bw, 12);
      g.fillStyle = '#050507';
      g.fillText(`EV ${Math.round(ev)}`, x + 14, yy + 14);
    };
    bar(`SAFE · ${safePot} pts · 100% sure`, safePot, evSafe, y + 32, SAFE);
    bar(`RISK · ${riskPot} pts · p̂ ${Math.round(p * 100)}%`, riskPot, evRisk, y + 60, AMBER);
    const breakEven = Math.min(1, safePot / riskPot);
    g.fillStyle = evRisk >= evSafe ? '#34D399' : '#FF3366';
    g.fillText(evRisk >= evSafe ? 'RISK WINS at your clear rate' : 'SAFE WINS at your clear rate', x + 10, y + 96);
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.fillText(`break-even p* = ${Math.round(breakEven * 100)}%  (EV = p × value)`, x + 10, y + 109);

    // Score breakdown
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillText(`SCORE ${v.score}  ·  falls ${v.falls}`, x + 10, y + 130);
    g.fillStyle = '#1B1B22';
    g.fillRect(x + 10, y + 136, bw, 12);
    const tot = Math.max(1, v.score);
    g.fillStyle = SAFE;
    g.fillRect(x + 10, y + 136, (v.safePts / tot) * bw, 12);
    g.fillStyle = AMBER;
    g.fillRect(x + 10 + (v.safePts / tot) * bw, y + 136, (v.riskPts / tot) * bw, 12);
    g.strokeStyle = '#050507';
    g.strokeRect(x + 10, y + 136, bw, 12);
    g.fillStyle = SAFE;
    g.fillText(`SAFE ${v.safePts}`, x + 10, y + 163);
    g.fillStyle = AMBER;
    g.fillText(`RISK ${v.riskPts}`, x + 112, y + 163);
  },
  getReadout({ world, params, enabled }) {
    const v = world.vault;
    if (!v) return '';
    const m = enabled ? `${mult(params)}×` : '1× (FLAT)';
    return `TOTAL SCORE ${v.score} · RISKY PICKUPS ${v.risky} · SAFE PICKUPS ${v.safe} · RISK MULT ${m}`;
  },
});
