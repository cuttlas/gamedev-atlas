import { CORE_BOOST_PER_TIER, CORE_MAX_TIER, CORE_SHARDS_PER_TIER, definePlatformerConcept, type CorePhase } from '../stages/platformer/api';
import { CORE_ALTAR } from '../stages/platformer/level';

const AMBER = '#F59E0B';
const GOLD = '#FDE68A';
const GREEN = '#34D399';
const UPGRADE_FLASH = 1.4;

interface CoreLoopState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

const PHASES: { name: Exclude<CorePhase, 'DEAD END'>; dx: number; dy: number; w: number }[] = [
  { name: 'ACT', dx: 0, dy: -52, w: 46 },
  { name: 'REWARD', dx: 82, dy: 0, w: 66 },
  { name: 'UPGRADE', dx: 0, dy: 52, w: 72 },
  { name: 'ESCALATE', dx: -82, dy: 0, w: 76 },
];

function arrow(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, lit: boolean) {
  g.strokeStyle = lit ? AMBER : 'rgba(255,255,255,0.28)';
  g.fillStyle = g.strokeStyle;
  g.lineWidth = lit ? 2.5 : 1.5;
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  const ang = Math.atan2(y1 - y0, x1 - x0);
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - Math.cos(ang - 0.45) * 8, y1 - Math.sin(ang - 0.45) * 8);
  g.lineTo(x1 - Math.cos(ang + 0.45) * 8, y1 - Math.sin(ang + 0.45) * 8);
  g.closePath();
  g.fill();
}

export const coreLoopConcept = definePlatformerConcept<CoreLoopState>({
  id: 'core-loop',
  shortName: 'Core Loop',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'tempo',
      label: 'Loop Tempo / Boost Scale',
      min: 50,
      max: 200,
      step: 10,
      defaultValue: 100,
      unit: '%',
      detents: [50, 100, 200],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'Fifteen seconds in, you get it. Hop onto the low platforms and grab glowing shards, carry them to the altar, and the altar rewards you with a real upgrade — you now jump and run 15% better — which lets you reach the big crystal that was just out of reach a minute ago. That crystal is worth a whole tier, so you go back to the altar again. OFF, the same room is a dead end: shards vanish at the altar, nothing about you changes, and the high crystals stay forever out of reach.',
    whyItWorks:
      'A core loop is the smallest repeatable cycle that is fun on its own and feeds itself: ACT (do the verb) → REWARD (earn a resource) → UPGRADE (convert it into capability) → ESCALATE (the new capability unlocks bigger goals that raise the stakes of the next ACT). What makes it a loop rather than a chore is the feedback edge — the reward changes what the player can do, which changes what the next action can be. Cut that edge (the OFF state) and collecting is just a counter going up. Each tier here adds a stacking +15% to jump and run speed, so the escalation is physically real, not a number.',
    tryThis:
      'Play it OFF first: grab shards, bank them at the altar and notice that nothing changes — then try for the red crystals. Switch ON and bank 3 shards for Tier 1, reach the first big crystal for a full extra tier, and keep climbing to Tier 3. Drag Loop Tempo / Boost Scale: low values slow shard respawns and shrink the boost (tiers barely help), high values make each tier a huge leap. Turn on X-Ray to see the live ACT → REWARD → UPGRADE → ESCALATE loop diagram light up as you play.',
    examples: ['Super Mario 64 (stars → new areas)', 'Hades', 'Hollow Knight', 'Minecraft', 'Diablo'],
    promptTip:
      'Build a 15-second core loop arena: collectible shards on low platforms (ACT), a central altar that banks 3 shards into a permanent upgrade tier (REWARD → UPGRADE), each tier granting a stacking +15% jump height and run speed up to Tier 3, and high-value crystals placed on platforms only reachable at Tier 1/2/3 (ESCALATE). Track a loop-phase enum and loops-completed counter, fire an audio/visual burst on upgrade, and expose a single scale slider that multiplies the boost per tier and the shard respawn rate. With the feature OFF, banking must grant nothing so the contrast is obvious.',
  },
  createState: () => ({ _: 0 }),
  renderWorld(g, { params, world }) {
    const c = world.core;
    if (!c) return;
    const t = world.time;
    const p = world.player;
    const scale = params.tempo / 100;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;

    // Tier aura + stacked chevrons over the hero
    if (c.tier > 0) {
      const a = 0.12 + 0.1 * c.tier;
      const glow = g.createRadialGradient(cx, cy, 4, cx, cy, 44);
      glow.addColorStop(0, `rgba(245, 158, 11, ${a})`);
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      g.fillStyle = glow;
      g.fillRect(cx - 46, cy - 46, 92, 92);
      g.strokeStyle = AMBER;
      g.lineWidth = 2.5;
      g.lineJoin = 'miter';
      for (let k = 0; k < c.tier; k++) {
        const y = p.y - 14 - k * 8 - Math.sin(t * 4 + k) * 1.5;
        g.beginPath();
        g.moveTo(cx - 7, y + 4);
        g.lineTo(cx, y - 2);
        g.lineTo(cx + 7, y + 4);
        g.stroke();
      }
    }
    // Speed streaks at tier ≥ 1 while sprinting
    if (c.tier > 0 && Math.abs(p.vx) > 200) {
      g.fillStyle = `rgba(253, 230, 138, ${0.25 + 0.15 * c.tier})`;
      for (let k = 0; k < 3; k++) {
        const len = 18 + 10 * c.tier + k * 6;
        g.fillRect(cx - p.facing * (18 + len) - (p.facing < 0 ? -len : 0), p.y + 8 + k * 11, len, 2);
      }
    }

    // Pulse the high crystals that this tier just made reachable
    for (const sh of c.shards) {
      if (!sh.high || sh.collected || c.tier < sh.tierReq) continue;
      const r = 24 + 4 * Math.sin(t * 5);
      g.strokeStyle = GREEN;
      g.lineWidth = 2;
      g.setLineDash([5, 5]);
      g.strokeRect(sh.x - r, sh.y - r, r * 2, r * 2);
      g.setLineDash([]);
    }

    // Upgrade burst: expanding rings + rising tier popup at the altar
    if (c.upgradeFlash > 0) {
      const u = c.upgradeFlash / UPGRADE_FLASH;
      const ax = CORE_ALTAR.x + CORE_ALTAR.w / 2;
      const ay = CORE_ALTAR.y;
      for (let k = 0; k < 3; k++) {
        const r = Math.max(0, (1 - u) * 190 - k * 26);
        if (r <= 0) continue;
        g.strokeStyle = `rgba(253, 230, 138, ${u * (1 - k * 0.28)})`;
        g.lineWidth = 4 - k;
        g.beginPath();
        g.arc(ax, ay, r, Math.PI, 0);
        g.stroke();
      }
      g.globalAlpha = Math.min(1, u * 1.6);
      g.fillStyle = '#050507';
      g.fillRect(ax - 82, ay - 112 - (1 - u) * 28, 164, 32);
      g.strokeStyle = AMBER;
      g.lineWidth = 2;
      g.strokeRect(ax - 82, ay - 112 - (1 - u) * 28, 164, 32);
      g.fillStyle = GOLD;
      g.font = '700 12px "JetBrains Mono", monospace';
      g.fillText(`TIER ${c.tier}  +${Math.round(CORE_BOOST_PER_TIER * c.tier * scale * 100)}% JUMP & RUN`, ax - 76, ay - 91 - (1 - u) * 28);
      g.globalAlpha = 1;
    }
  },
  renderXray(g, { world }) {
    const c = world.core;
    if (!c) return;
    const p = world.player;
    const camX = world.camera.x;
    const camY = world.camera.y;
    g.font = '700 10px "JetBrains Mono", monospace';

    // World-space intent lines: banking route (REWARD) / next crystal (ESCALATE)
    const hx = p.x + p.w / 2;
    const hy = p.y + p.h / 2;
    g.setLineDash([6, 5]);
    g.lineWidth = 2;
    if (c.phase === 'REWARD') {
      const ax = CORE_ALTAR.x + CORE_ALTAR.w / 2;
      g.strokeStyle = GOLD;
      g.beginPath();
      g.moveTo(hx, hy);
      g.lineTo(ax, CORE_ALTAR.y - 8);
      g.stroke();
      g.fillStyle = GOLD;
      g.fillText('BANK THEM →', (hx + ax) / 2 - 28, (hy + CORE_ALTAR.y) / 2 - 10);
    } else if (c.phase === 'ESCALATE' || (c.tier < CORE_MAX_TIER && c.phase === 'ACT')) {
      const next = c.shards.find((s) => s.high && !s.collected && s.tierReq === Math.min(CORE_MAX_TIER, c.tier + 1));
      if (next) {
        g.strokeStyle = GREEN;
        g.beginPath();
        g.moveTo(hx, hy);
        g.lineTo(next.x, next.y);
        g.stroke();
        g.fillStyle = GREEN;
        g.fillText(`NEXT: T${next.tierReq} CRYSTAL`, next.x - 40, next.y - 36);
      }
    }
    g.setLineDash([]);

    // Pinned 4-node loop diagram (positioned in world space relative to the camera so it sits in the stage HUD)
    const ox = camX + 124;
    const oy = camY + 214;
    g.fillStyle = 'rgba(5, 5, 8, 0.82)';
    g.fillRect(ox - 128, oy - 84, 256, 172);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1.5;
    g.strokeRect(ox - 128, oy - 84, 256, 172);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillText('CORE LOOP', ox - 120, oy - 70);

    const idx = PHASES.findIndex((ph) => ph.name === c.phase);
    // Clockwise arrows between node edges
    const edge = (i: number) => {
      const a = PHASES[i];
      const b = PHASES[(i + 1) % 4];
      const dx = b.dx - a.dx;
      const dy = b.dy - a.dy;
      const d = Math.hypot(dx, dy);
      const ux = dx / d;
      const uy = dy / d;
      const trim = (n: { w: number }) => Math.min(Math.abs(ux) > 0.01 ? n.w / 2 / Math.abs(ux) : 99, Math.abs(uy) > 0.01 ? 10 / Math.abs(uy) : 99) + 3;
      return { x0: ox + a.dx + ux * trim(a), y0: oy + a.dy + uy * trim(a), x1: ox + b.dx - ux * trim(b), y1: oy + b.dy - uy * trim(b) };
    };
    for (let i = 0; i < 4; i++) {
      const e = edge(i);
      arrow(g, e.x0, e.y0, e.x1, e.y1, i === idx);
    }
    PHASES.forEach((ph, i) => {
      const on = i === idx;
      g.fillStyle = on ? AMBER : '#0B0B10';
      g.fillRect(ox + ph.dx - ph.w / 2, oy + ph.dy - 10, ph.w, 20);
      g.strokeStyle = on ? '#FFFFFF' : 'rgba(255,255,255,0.35)';
      g.lineWidth = on ? 2.5 : 1.5;
      g.strokeRect(ox + ph.dx - ph.w / 2, oy + ph.dy - 10, ph.w, 20);
      g.fillStyle = on ? '#050507' : 'rgba(255,255,255,0.6)';
      g.fillText(ph.name, ox + ph.dx - ph.name.length * 3.1, oy + ph.dy + 4);
    });
    g.fillStyle = GOLD;
    g.fillText(`LOOP ${c.loops}`, ox - 18, oy - 3);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillText(`T${c.tier} · ${c.carried}/${CORE_SHARDS_PER_TIER} CARRIED`, ox - 40, oy + 11);
  },
  getReadout({ world, enabled }) {
    const c = world.core;
    if (!c) return '';
    if (enabled === false) return `LOOP PHASE ${c.phase} · UPGRADE TIER 0/${CORE_MAX_TIER} · LOOPS COMPLETED 0 · NO FEEDBACK`;
    return `LOOP PHASE ${c.phase} · UPGRADE TIER ${c.tier}/${CORE_MAX_TIER} · LOOPS COMPLETED ${c.loops}`;
  },
});
