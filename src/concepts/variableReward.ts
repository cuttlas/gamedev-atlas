import {
  LOOT_COLORS,
  LOOT_TIER_NAMES,
  definePlatformerConcept,
} from '../stages/platformer/api';
import { lootOdds } from '../stages/platformer/studies';

const GOLD = '#FDE68A';

interface VariableRewardState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const variableRewardConcept = definePlatformerConcept<VariableRewardState>({
  id: 'variable-reward',
  shortName: 'Variable Reward',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'variance',
      label: 'Reward Variance / Excitement',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: 85,
      unit: '%',
      detents: [0, 85, 100],
      format: (v) => (v <= 0 ? '0% · FLAT' : `${Math.round(v)}%`),
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, every crate coughs up the same grey +10 shard with the same dull pop — after five crates you are bored and the crates are chores. ON, each crate is a tiny slot-machine pull: usually a plain +10, sometimes a blue Rare, now and then a purple Epic where the game pauses for half a heartbeat before the reveal, and once in a blue moon a gold JACKPOT that sprays a fountain of sparks with a rising chime. You catch yourself hitting the next crate just to see what falls out — even though the average payout barely changed.',
    whyItWorks:
      'A variable-ratio schedule pays out after an unpredictable number of actions, and it is the most persistent reinforcement schedule Skinner measured: because any crate might be the big one, the anticipation (dopamine tracks reward prediction error, not the reward itself) keeps the player pulling. Here a weighted loot table — Common 58%, Rare 26%, Epic 12%, Jackpot 4% — is rolled per crate and the feedback is scaled with rarity: bigger bursts, brighter pitch, and a deliberate anticipation beat on the rare tiers so the reveal is felt. The Variance slider scales the non-common odds; at 0% the table collapses back to a fixed reward.',
    tryThis:
      'Smash five crates OFF and notice how fast the loop goes flat. Switch ON and keep striking (J / Z / Click) — jump to the two ledge crates too. Listen for the pitch climbing with rarity and watch the beat before an Epic / Jackpot. Drag Reward Variance to 0% (every crate Common, no surprise) and to 100% (jackpots roughly one in twenty). Turn on X-Ray to compare the expected odds bars against the rolls you have actually hit — small samples are lumpy, which is the point.',
    examples: ['Diablo III / Borderlands loot drops', 'Hades boons', 'Slay the Spire card rewards', 'Overwatch loot boxes', 'Vampire Survivors chests'],
    promptTip:
      'Add a variable-ratio loot system to breakable crates: on break roll a weighted table (Common 58%, Rare 26%, Epic 12%, Jackpot 4%) where a Reward Variance slider scales the non-common weights (nominal at 85%, 0% = always Common). Scale feedback with rarity — particle fountain size, popup size/colour, chime pitch and a 0.5–0.8s anticipation beat before Epic/Jackpot reveals. With the feature OFF every crate must drop the identical flat +10 grey shard with muted feedback. Track rolls per tier and draw an X-Ray bar chart of expected odds vs. actual rolls, plus crates opened and jackpots hit.',
  },
  createState: () => ({ _: 0 }),
  renderWorld(g, { world }) {
    const L = world.loot;
    if (!L) return;
    const t = world.time;
    for (const r of L.reveals) {
      const col = LOOT_COLORS[r.tier];
      if (!r.revealed) {
        // Anticipation beat: pulsing halo + gathering sparks around the cracked crate
        const total = r.tier === 3 ? 0.8 : 0.5;
        const u = Math.max(0, Math.min(1, 1 - r.delay / total));
        const cy = r.y + 19;
        const rad = 14 + u * 30 + Math.sin(t * 40) * 2;
        const glow = g.createRadialGradient(r.x, cy, 2, r.x, cy, rad * 1.8);
        glow.addColorStop(0, `${col}CC`);
        glow.addColorStop(1, `${col}00`);
        g.fillStyle = glow;
        g.fillRect(r.x - rad * 1.8, cy - rad * 1.8, rad * 3.6, rad * 3.6);
        g.strokeStyle = col;
        g.lineWidth = 2.5;
        g.strokeRect(r.x - rad, cy - rad, rad * 2, rad * 2);
        g.fillStyle = col;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + t * 6;
          const d = rad * (1.6 - u * 0.9);
          g.fillRect(r.x + Math.cos(a) * d - 2, cy + Math.sin(a) * d - 2, 4, 4);
        }
        continue;
      }
      if (!r.fancy) continue;
      const fade = Math.max(0, 1 - r.shown / 1.4);
      if (r.tier >= 1) {
        // Expanding shock rings
        for (let k = 0; k < r.tier; k++) {
          const rr = r.shown * (170 + r.tier * 50) - k * 22;
          if (rr <= 0) continue;
          g.strokeStyle = col;
          g.globalAlpha = Math.max(0, fade * (1 - k * 0.3));
          g.lineWidth = 3 - k * 0.6;
          g.beginPath();
          g.arc(r.x, r.y + 19, rr, 0, Math.PI * 2);
          g.stroke();
        }
        g.globalAlpha = 1;
      }
      if (r.tier >= 2) {
        // Light beam
        const bw = r.tier === 3 ? 44 : 26;
        const beam = g.createLinearGradient(0, r.y - 260, 0, r.y + 20);
        beam.addColorStop(0, `${col}00`);
        beam.addColorStop(1, `${col}${r.tier === 3 ? 'AA' : '77'}`);
        g.globalAlpha = fade;
        g.fillStyle = beam;
        g.fillRect(r.x - bw / 2, r.y - 260, bw, 280);
        g.globalAlpha = 1;
      }
      if (r.tier === 3 && r.shown < 1.6) {
        const a = Math.min(1, (1.6 - r.shown) / 1.6);
        g.globalAlpha = a;
        g.fillStyle = '#050507';
        g.fillRect(r.x - 70, r.y - 118, 140, 30);
        g.strokeStyle = GOLD;
        g.lineWidth = 2;
        g.strokeRect(r.x - 70, r.y - 118, 140, 30);
        g.fillStyle = GOLD;
        g.font = '700 15px "Chakra Petch", sans-serif';
        g.fillText('★ JACKPOT ★', r.x - 52, r.y - 97);
        g.globalAlpha = 1;
      }
    }
    if (L.flash > 0) {
      g.fillStyle = `rgba(253, 230, 138, ${L.flash * 0.18})`;
      g.fillRect(world.camera.x, world.camera.y, world.viewW, 540);
    }
  },
  renderXray(g, { params, world }) {
    const L = world.loot;
    if (!L) return;
    const odds = lootOdds(params.variance ?? 85);
    const w = 214;
    const h = 128;
    const x = world.camera.x + world.viewW - w - 14;
    const y = world.camera.y + 50;
    g.font = '700 9px "JetBrains Mono", monospace';
    g.fillStyle = 'rgba(5, 5, 8, 0.86)';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillText('LOOT DISTRIBUTION · EXPECTED vs ACTUAL', x + 8, y + 14);

    const total = Math.max(1, L.opened);
    const base = y + h - 22;
    const barMax = 70;
    const slot = (w - 16) / 4;
    for (let i = 0; i < 4; i++) {
      const bx = x + 8 + i * slot;
      const exp = odds[i];
      const act = L.opened > 0 ? L.counts[i] / total : 0;
      const col = LOOT_COLORS[i];
      // expected (outline)
      g.strokeStyle = col;
      g.lineWidth = 1.5;
      g.setLineDash([3, 3]);
      g.strokeRect(bx + 4, base - exp * barMax, 18, exp * barMax);
      g.setLineDash([]);
      // actual (filled)
      g.fillStyle = col;
      g.fillRect(bx + 26, base - act * barMax, 18, act * barMax);
      g.strokeStyle = '#050507';
      g.strokeRect(bx + 26, base - act * barMax, 18, act * barMax);
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.fillText(`${Math.round(exp * 100)}%`, bx + 4, base - exp * barMax - 4);
      g.fillStyle = col;
      g.fillText(`${Math.round(act * 100)}%`, bx + 26, base - act * barMax - 4 - (Math.abs(exp - act) < 0.06 ? 9 : 0));
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.fillText(LOOT_TIER_NAMES[i].slice(0, 6), bx + 4, base + 11);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillText(`n${L.counts[i]}`, bx + 34, base + 11);
    }
    g.strokeStyle = 'rgba(255,255,255,0.25)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x + 8, base + 1);
    g.lineTo(x + w - 8, base + 1);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.4)';
    g.fillText('┄ expected  ■ yours', x + w - 106, y + 14 + 0);
  },
  getReadout({ world, enabled }) {
    const L = world.loot;
    if (!L) return '';
    const last = L.last < 0 ? '—' : `${enabled === false ? 'FLAT' : LOOT_TIER_NAMES[L.last]} +${L.lastValue}`;
    const jackpots = enabled === false ? 'n/a (flat)' : String(L.jackpots);
    return `LAST ROLL ${last} · TOTAL CRATES OPENED ${L.opened} · JACKPOTS HIT ${jackpots}`;
  },
});
