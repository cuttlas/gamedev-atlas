import {
  SENT_CX,
  SENT_EYE_Y,
  SENT_FLOOR_Y,
  SENT_REACTION_MS,
  SENT_WORLD_W,
  definePlatformerConcept,
  sentinelBeam,
  type SentinelAttack,
} from '../stages/platformer/api';

const CORAL = '#E85D3F';
const DANGER = '#FF3366';

interface TelegraphState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

const HINT: Record<SentinelAttack, string> = {
  LASER_LOW: 'JUMP',
  LASER_HIGH: 'STAY LOW · DON\'T JUMP',
  SLAM: 'HOP THE WAVE',
};

/** Area the attack will cover, as a world-space rect. */
function dangerRect(kind: SentinelAttack) {
  return sentinelBeam(kind) ?? { x: 0, y: SENT_FLOOR_Y - 36, w: SENT_WORLD_W, h: 36 };
}

export const telegraphingConcept = definePlatformerConcept<TelegraphState>({
  id: 'readability-telegraphing',
  shortName: 'Telegraphing',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'window',
      label: 'Telegraph Window',
      min: 150,
      max: 800,
      step: 10,
      defaultValue: 450,
      unit: 'ms',
      detents: [150, 220, 450, 800],
      format: (v) => `${Math.round(v)} ms`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, the sentinel is a cheat: a laser simply appears across the arena, or a shockwave erupts from the floor, with no warning at all. You get hit, you have no idea what you did wrong, and after three of them you stop trusting the game. ON, every attack announces itself: a thin red aim-line locks onto the lane, a pulsing red silhouette fills the exact area that is about to hurt, a charging tone climbs in pitch, and a hard white flash frame lands right before the shot. Suddenly the same attacks are readable, dodgeable and fair — and dodging them feels like skill, not luck.',
    whyItWorks:
      'Human visual reaction time is roughly 200–250 ms for a simple stimulus, and that is before you have decided what to do and pressed a button. A fair attack therefore needs a telegraph (anticipation) window comfortably longer than that: the first ~220 ms are spent just noticing, the rest is the time you actually have to act. Good telegraphs also encode information in stages — WHERE (aim-line), WHAT AREA (danger silhouette), WHEN (rising pitch and the final flash) — and use different shapes per attack (a low beam asks for a jump, a high beam asks you NOT to jump, a ground wave asks for a hop). The slider is the whole difficulty knob: at 150 ms you are below reaction time and attacks feel unfair again; at 800 ms they are trivial.',
    tryThis:
      'Stand in the middle and play OFF for twenty seconds — count how many hits you take and notice you can only survive by guessing. Switch ON at 450 ms and dodge ten attacks in a row. Then drag Telegraph Window down toward 150 ms: the warning is still there but you can no longer act on it. Drag it up to 800 ms and the fight becomes a metronome. Turn on X-Ray to see the IDLE → TELEGRAPH → ACTIVE → RECOVERY timeline and where the ~220 ms human reaction threshold falls inside your current window.',
    examples: ['Dark Souls boss wind-ups', 'Hollow Knight', 'Cuphead (flash & tell frames)', 'Super Smash Bros. smash-attack charge', 'Zelda: Breath of the Wild guardians (red laser lock-on)'],
    promptTip:
      'Build a sentinel boss arena with a repeating attack state machine IDLE → TELEGRAPH → ACTIVE → RECOVERY firing a low horizontal laser (jump it), a high laser (stay grounded) and a ground-slam shockwave (hop it). A Telegraph Window slider (150–800 ms, default 450) sets how long TELEGRAPH lasts; with the feature OFF the window is 0 ms and attacks fire instantly. During TELEGRAPH draw three stages: a thin red aim-line that locks, a pulsing danger-zone silhouette whose pulse rate rises with progress, and a crisp white flash frame in the last ~70 ms, and play a charge tone whose pitch rises exponentially over the window. X-Ray draws the phase timeline bar and marks the ~220 ms human reaction threshold inside the telegraph segment. Track Attacks Dodged and Hits Taken.',
  },
  createState: () => ({ _: 0 }),
  renderWorld(g, { world }) {
    const s = world.sentinel;
    if (!s || s.phase !== 'TELEGRAPH') return;
    const t = world.time;
    const u = s.tele;
    const rect = dangerRect(s.kind);
    const slam = s.kind === 'SLAM';
    const remaining = s.dur - s.t;
    const flash = remaining <= Math.max(0.07, s.dur * 0.14);

    // Stage 1 — aim-line: sweeps in dashed, then locks solid
    g.save();
    const locked = u >= 0.3;
    g.strokeStyle = `rgba(255, 51, 102, ${locked ? 0.95 : 0.35 + u * 1.5})`;
    g.lineWidth = locked ? 2 : 1;
    if (!locked) g.setLineDash([8, 6]);
    g.beginPath();
    if (slam) {
      g.moveTo(SENT_CX, SENT_EYE_Y + 17);
      g.lineTo(SENT_CX, SENT_FLOOR_Y);
    } else {
      const y = rect.y + rect.h / 2;
      g.moveTo(0, y);
      g.lineTo(SENT_WORLD_W, y);
    }
    g.stroke();
    g.setLineDash([]);
    if (locked) {
      // Lock-on ticks at both ends of the line
      g.fillStyle = DANGER;
      if (slam) {
        g.fillRect(SENT_CX - 7, SENT_FLOOR_Y - 3, 14, 3);
      } else {
        const y = rect.y + rect.h / 2;
        g.fillRect(16, y - 6, 3, 12);
        g.fillRect(SENT_WORLD_W - 19, y - 6, 3, 12);
      }
    }
    g.restore();

    // Stage 2 — pulsing danger-zone silhouette (pulse rate climbs as the shot gets closer)
    if (u >= 0.3) {
      const pulse = 0.5 + 0.5 * Math.sin(t * (9 + u * 34));
      g.fillStyle = `rgba(255, 51, 102, ${0.1 + 0.18 * pulse + (u - 0.3) * 0.2})`;
      g.fillRect(rect.x, rect.y, rect.w, rect.h);
      g.save();
      g.beginPath();
      g.rect(rect.x, rect.y, rect.w, rect.h);
      g.clip();
      g.strokeStyle = `rgba(255, 51, 102, ${0.3 + 0.3 * pulse})`;
      g.lineWidth = 2;
      for (let x = rect.x - rect.h - ((t * 60) % 28); x < rect.x + rect.w; x += 28) {
        g.beginPath();
        g.moveTo(x, rect.y + rect.h);
        g.lineTo(x + rect.h, rect.y);
        g.stroke();
      }
      g.restore();
      g.strokeStyle = `rgba(255, 51, 102, ${0.55 + 0.4 * pulse})`;
      g.lineWidth = 2;
      g.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
    }

    // Stage 3 — crisp flash frame right before the shot
    if (flash) {
      g.fillStyle = 'rgba(255, 255, 255, 0.55)';
      g.fillRect(rect.x, rect.y, rect.w, rect.h);
      g.strokeStyle = '#FFFFFF';
      g.lineWidth = 3;
      g.strokeRect(rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3);
      g.fillStyle = 'rgba(255, 255, 255, 0.4)';
      g.fillRect(SENT_CX - 22, SENT_EYE_Y - 22, 44, 44);
    }

    // Action chip: what the player should do
    g.font = '700 10px "Silkscreen", monospace';
    const label = HINT[s.kind];
    const lw = g.measureText(label).width + 16;
    const lx = slam ? SENT_CX - lw / 2 : 28;
    const ly = slam ? SENT_FLOOR_Y - 64 : rect.y - 24;
    g.fillStyle = '#050507';
    g.fillRect(lx, ly, lw, 17);
    g.strokeStyle = flash ? '#FFFFFF' : DANGER;
    g.lineWidth = 1.5;
    g.strokeRect(lx, ly, lw, 17);
    g.fillStyle = flash ? '#FFFFFF' : DANGER;
    g.fillText(label, lx + 8, ly + 12);
  },
  renderXray(g, { world, params }) {
    const s = world.sentinel;
    if (!s) return;
    const win = Math.round(params.window ?? 450);
    const w = 286;
    const h = 150;
    const x = world.camera.x + world.viewW - w - 14;
    const y = world.camera.y + 50;
    g.font = '700 9px "JetBrains Mono", monospace';
    g.fillStyle = 'rgba(5, 5, 8, 0.9)';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.fillText('ATTACK PHASE TIMELINE', x + 8, y + 14);

    // Timeline: idle is compressed to a fixed 400 ms stub so the telegraph stays legible
    const activeMs = s.kind === 'SLAM' ? Math.round(((SENT_WORLD_W / 2) / 520 + 0.15) * 1000) : 400;
    const segs = [
      { name: 'IDLE', ms: 400, col: '#6B7280' },
      { name: 'TELEGRAPH', ms: win, col: '#F59E0B' },
      { name: 'ACTIVE', ms: activeMs, col: DANGER },
      { name: 'RECOVERY', ms: 550, col: '#60A5FA' },
    ];
    const total = segs.reduce((a, b) => a + b.ms, 0);
    const bx = x + 10;
    const bw = w - 20;
    const by = y + 42;
    const bh = 20;
    const scale = bw / total;
    let cursor = bx;
    const starts: number[] = [];
    segs.forEach((sg, i) => {
      starts[i] = cursor;
      const sw = sg.ms * scale;
      const cur = (i === 0 && s.phase === 'IDLE') || (i === 1 && s.phase === 'TELEGRAPH') || (i === 2 && s.phase === 'ACTIVE') || (i === 3 && s.phase === 'RECOVERY');
      g.fillStyle = cur ? sg.col : `${sg.col}55`;
      g.fillRect(cursor, by, sw - 1, bh);
      g.strokeStyle = '#050507';
      g.lineWidth = 1;
      g.strokeRect(cursor, by, sw - 1, bh);
      if (sw > 40) {
        g.fillStyle = cur ? '#050507' : 'rgba(255,255,255,0.65)';
        g.fillText(sg.name, cursor + 4, by + 13);
      } else {
        g.fillStyle = cur ? sg.col : 'rgba(255,255,255,0.45)';
        g.fillText(sg.name.slice(0, 3), cursor + 2, by - 4);
      }
      cursor += sw;
    });
    // Playhead
    const idx = ({ IDLE: 0, TELEGRAPH: 1, ACTIVE: 2, RECOVERY: 3 } as const)[s.phase];
    const dur = Math.max(1e-3, s.dur);
    // OFF skips TELEGRAPH, so the live playhead jumps IDLE → ACTIVE
    const within = Math.min(1, s.t / dur);
    const phaseMs = idx === 0 ? 400 : idx === 1 ? win : idx === 2 ? activeMs : 550;
    const px = starts[idx] + within * phaseMs * scale;
    g.fillStyle = '#FFFFFF';
    g.fillRect(px - 1, by - 6, 2, bh + 12);

    // Reaction threshold inside (or beyond) the telegraph segment
    const tStart = starts[1];
    const rx = tStart + SENT_REACTION_MS * scale;
    const tEnd = tStart + win * scale;
    g.fillStyle = 'rgba(255, 51, 102, 0.35)';
    g.fillRect(tStart, by + bh + 3, Math.min(rx, tEnd) - tStart, 6);
    if (win > SENT_REACTION_MS) {
      g.fillStyle = 'rgba(52, 211, 153, 0.7)';
      g.fillRect(rx, by + bh + 3, tEnd - rx, 6);
    }
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 1.5;
    g.setLineDash([3, 2]);
    g.beginPath();
    g.moveTo(rx, by - 8);
    g.lineTo(rx, by + bh + 12);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#FFFFFF';
    g.fillText(`~${SENT_REACTION_MS} ms HUMAN REACTION`, Math.min(rx - 40, x + w - 150), by + bh + 24);

    const margin = win - SENT_REACTION_MS;
    const ok = margin >= 130;
    const tight = margin > 0 && !ok;
    g.fillStyle = ok ? '#34D399' : tight ? '#F59E0B' : DANGER;
    g.fillText(
      ok ? `FAIR · ${margin} ms left to act after noticing` : tight ? `TIGHT · only ${margin} ms to act` : 'UNFAIR · attack lands before you can react',
      x + 10,
      y + 112
    );
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillText(`WINDOW ${win} ms   ATTACK ${s.kind.replace('_', ' ')}`, x + 10, y + 128);
    g.fillStyle = CORAL;
    g.fillText(`DODGED ${s.dodged}  HITS ${s.hits}`, x + 10, y + 142);
  },
  getReadout({ world, params, enabled }) {
    const s = world.sentinel;
    if (!s) return '';
    const win = enabled ? `${Math.round(params.window ?? 450)} ms` : '0 ms (NO WARNING)';
    return `ATTACKS DODGED ${s.dodged} · HITS TAKEN ${s.hits} · TELEGRAPH WINDOW ${win}`;
  },
});
