import { definePlatformerConcept, type Platform } from '../stages/platformer/api';

interface LedgeState {
  saves: number;
  lastDy: number;
  lastVx: number;
  flash: number;
  flashX: number;
  flashY: number;
}

/** True when nothing sits on top of the platform's corner, i.e. it is an open standing edge. */
function isOpenTopCorner(plats: Platform[], self: Platform, cornerX: number, side: -1 | 1): boolean {
  const probeX = cornerX + side * 2;
  const probeY = self.y - 2;
  for (const o of plats) {
    if (o === self || o.kind === 'ledge') continue;
    if (probeX >= o.x && probeX <= o.x + o.w && probeY >= o.y && probeY <= o.y + o.h) return false;
  }
  return true;
}

export const ledgeForgivenessConcept = definePlatformerConcept<LedgeState>({
  id: 'ledge-forgiveness',
  shortName: 'Ledge Forgive',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'forgivenessPx',
      label: 'Forgiveness Window',
      min: 2,
      max: 18,
      step: 1,
      defaultValue: 10,
      unit: 'px',
      detents: [6, 10, 14],
      format: (v) => `${Math.round(v)}px`,
    },
  ],
  explainer: {
    whatYouFeel:
      'Jumps that clip the very top corner of a platform just… work. You get gently lifted onto the ledge and keep running. OFF, grazing the top few pixels of a wall slams you to a dead stop and you slide down the face — "I was ON it!" — the single most infuriating way to miss a jump.',
    whyItWorks:
      'Player intent is "land on that platform"; collision boxes only know "overlap vs no overlap". When the feet are within a few pixels of the platform top while moving toward it and not rising fast, the intended outcome is unambiguous. Snapping the feet up to the surface and preserving horizontal velocity delivers that outcome without a visible assist — the opposite of a punishing pixel-perfect rule.',
    tryThis:
      'Run and jump up each pillar from the previous one. The tops sit ~96–100px above the previous surface — right at the edge of your ~110px jump apex — so most jumps graze the corner. Toggle OFF (or hold Tab) and watch yourself stick to the wall; ON, you mantle up. Drag the window to 2px to feel it vanish, 18px to feel it become generous.',
    examples: ['Celeste', 'Super Mario Odyssey', 'Hollow Knight', 'Ori and the Blind Forest'],
    promptTip:
      'Add ledge forgiveness: when horizontal movement collides with a platform wall, if the player\'s feet are within forgivenessPx (6–12) below the platform top, the player is falling or near the jump apex, and the space on top is clear, snap the player up onto the platform top and keep horizontal velocity instead of zeroing it.',
  },
  createState: () => ({ saves: 0, lastDy: 0, lastVx: 0, flash: 0, flashX: 0, flashY: 0 }),
  onTick(dt, { state }) {
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
  },
  onEvent(event, payload, { state }) {
    if (event !== 'ledgeSaved') return;
    const p = payload as { dy: number; vx: number; x: number; y: number };
    state.saves += 1;
    state.lastDy = p.dy;
    state.lastVx = p.vx;
    state.flash = 0.9;
    state.flashX = p.x;
    state.flashY = p.y;
  },
  pipelines: {
    ledgeMargin(px, { params }) {
      return Math.max(px, params.forgivenessPx);
    },
  },
  renderXray(g, { params, state, world }) {
    const n = params.forgivenessPx;
    const plats = world.platforms;
    const reach = 14; // visual depth of the catch zone into the approach side

    for (const plat of plats) {
      if (plat.kind !== 'solid' || plat.x < 0 || plat.y >= 400) continue;
      g.fillStyle = 'rgba(56, 217, 232, 0.38)';
      g.strokeStyle = '#38D9E8';
      g.lineWidth = 1.5;
      // Catch zone: the top `n` px of each open side wall, extended outward where the feet would be
      if (isOpenTopCorner(plats, plat, plat.x, -1)) {
        g.fillRect(plat.x - reach, plat.y, reach, n);
        g.strokeRect(plat.x - reach, plat.y, reach, n);
        g.fillRect(plat.x, plat.y, 3, n);
      }
      if (isOpenTopCorner(plats, plat, plat.x + plat.w, 1)) {
        g.fillRect(plat.x + plat.w, plat.y, reach, n);
        g.strokeRect(plat.x + plat.w, plat.y, reach, n);
        g.fillRect(plat.x + plat.w - 3, plat.y, 3, n);
      }
    }

    // Player feet gauge: depth of the feet below the nearest platform top they are heading for
    const p = world.player;
    if (!p.grounded) {
      const feet = p.y + p.h;
      for (const plat of plats) {
        if (plat.kind !== 'solid' || plat.x < 0) continue;
        const gapX =
          p.x + p.w <= plat.x ? plat.x - (p.x + p.w) : p.x >= plat.x + plat.w ? p.x - (plat.x + plat.w) : -1;
        const below = feet - plat.y;
        if (gapX >= 0 && gapX < 60 && below > -6 && below <= 40) {
          const inside = below > 0 && below <= n;
          g.fillStyle = inside ? '#34D399' : below > 0 ? '#E85D3F' : 'rgba(218,228,255,0.6)';
          g.font = '700 10px "JetBrains Mono", monospace';
          const side = p.x < plat.x ? plat.x - 56 : plat.x + plat.w + 6;
          g.fillText(`${below > 0 ? '▼' : '▲'}${Math.abs(below).toFixed(0)}px`, side, plat.y - 6);
          g.fillRect(p.x, feet - 1, p.w, 2);
        }
      }
    }

    if (state.flash > 0) {
      const a = Math.min(1, state.flash * 2);
      g.globalAlpha = a;
      g.strokeStyle = '#34D399';
      g.lineWidth = 3;
      const r = 10 + (1 - state.flash / 0.9) * 22;
      g.strokeRect(state.flashX - r, state.flashY - r, r * 2, r * 2);
      g.fillStyle = '#34D399';
      g.font = '700 11px "JetBrains Mono", monospace';
      g.fillText(`LEDGE SAVE +${state.lastDy.toFixed(1)}px`, state.flashX - 44, state.flashY - 22);
      g.globalAlpha = 1;
    }
  },
  getReadout({ state, params }) {
    const last = state.saves > 0 ? ` · last snap ${state.lastDy.toFixed(1)}px @ ${Math.round(state.lastVx)}px/s` : '';
    return `SAVES ${state.saves} · WINDOW ${Math.round(params.forgivenessPx)}px${last}`;
  },
});
