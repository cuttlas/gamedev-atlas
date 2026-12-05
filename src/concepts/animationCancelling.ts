import { attackPhaseOf, definePlatformerConcept } from '../stages/platformer/api';

interface CancelState {
  cancels: number;
  framesSaved: number;
  lastSaved: number;
  /** Frames left on the CANCELED! badge. */
  badge: number;
  /** Snapshot of the swing's phase lengths + cancel point for the badge bar. */
  barS: number;
  barA: number;
  barR: number;
  cancelAge: number;
  barX: number;
  barY: number;
  /** Sim tick on which Jump was last pressed (cancel trigger). */
  jumpTick: number;
  pulseHits: number;
}

const FRAME_MS = 1000 / 60;
const CELL = 6;
// Mirrors the scene's attackAnim so the idle ghost bar matches the real swing
const GHOST_S = 3;
const GHOST_A = 5;

export const animationCancellingConcept = definePlatformerConcept<CancelState>({
  id: 'animation-cancelling',
  shortName: 'Anim Cancel',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'recovery',
      label: 'Cancelable Recovery Window',
      min: 8,
      max: 28,
      step: 1,
      defaultValue: 20,
      unit: 'f',
      detents: [12, 20, 28],
      format: (v) => `${Math.round(v)}f · ${Math.round(v * FRAME_MS)}ms`,
    },
  ],
  explainer: {
    whatYouFeel:
      'You land the strike and — the moment the blade has done its damage — you can already be somewhere else: tap Jump or reverse direction and the sluggish follow-through melts away, launching you clear of the counter-wave. OFF, you are bolted to the floor for the entire swing animation and watch the blast roll over you, helpless.',
    whyItWorks:
      'Attacks are authored as startup → active → recovery. Startup and active frames define the move\'s risk and reward; recovery exists to punish whiffs and pace the combat, but once the hit has connected most of it is pure dead time. Animation cancelling lets a chosen input (jump, dodge, direction change) interrupt recovery the instant the active frames end. Commitment is preserved where it matters (you still pay startup + active), while responsiveness returns exactly when the player\'s next decision is ready.',
    tryThis:
      'Walk up to the dummy and strike (J / Z / Click). A ground burst erupts 22 frames later — with the switch OFF you cannot dodge it. Turn ON, strike, then tap Space right as the red ACTIVE segment ends and hop clear. Jumping too late is still a hit. Try reversing direction instead, then drag the Recovery Window up to 28 to see how many frames you save per cancel. X-Ray shows the 3-phase bar and the CANCELED! badge.',
    examples: ['Devil May Cry 5', 'Diablo IV', 'Monster Hunter Rise', 'Smash Bros. Ultimate', 'Dark Souls 3'],
    promptTip:
      'Add animation cancelling: model each attack as startup, active and recovery frames. While in recovery (never during startup or active), allow Jump or a direction reversal to cancel the remaining frames immediately: set the attack state to idle, hand control back to the movement code on that same tick, and record how many recovery frames were skipped. Keep the recovery locked when no cancel input is given.',
  },
  createState: () => ({
    cancels: 0,
    framesSaved: 0,
    lastSaved: 0,
    badge: 0,
    barS: GHOST_S,
    barA: GHOST_A,
    barR: 20,
    cancelAge: 0,
    barX: 0,
    barY: 0,
    jumpTick: -1,
    pulseHits: 0,
  }),
  onTick(_dt, { state }) {
    if (state.badge > 0) state.badge -= 1;
  },
  onEvent(event, payload, { state, world }) {
    if (event === 'jumpPressed') {
      state.jumpTick = world.tick;
    } else if (event === 'attackCancelled') {
      const e = payload as { framesSaved: number; x: number; y: number };
      const p = world.player;
      state.cancels += 1;
      state.framesSaved += e.framesSaved;
      state.lastSaved = e.framesSaved;
      state.badge = 50;
      state.barS = p.attackStartupF;
      state.barA = p.attackActiveF;
      state.barR = p.attackRecoveryF;
      // The sim already advanced attackAge to `total`; the cancel point is total - saved
      state.cancelAge = p.attackStartupF + p.attackActiveF + p.attackRecoveryF - e.framesSaved;
      state.barX = e.x;
      state.barY = e.y;
    } else if (event === 'pulseHit') {
      state.pulseHits += 1;
    }
  },
  pipelines: {
    attackRecovery(_frames, { params }) {
      return params.recovery;
    },
    attackCancel(_can, { state, world }) {
      // Sim only asks during RECOVERY — jump pressed this tick, or steer the other way
      const reversed = world.moveDir !== 0 && world.moveDir !== world.player.facing;
      return state.jumpTick === world.tick || reversed;
    },
  },
  renderXray(g, { params, state, world }) {
    const p = world.player;
    const total0 = p.attackStartupF + p.attackActiveF + p.attackRecoveryF;
    const inProgress = p.attackAge < total0;
    const showBadge = state.badge > 0;

    // Which bar to draw: live swing, the just-cancelled swing, or the idle ghost
    let S = GHOST_S;
    let A = GHOST_A;
    let R = Math.round(params.recovery);
    let age = -1;
    let cancelAt = -1;
    if (inProgress) {
      S = p.attackStartupF;
      A = p.attackActiveF;
      R = p.attackRecoveryF;
      age = p.attackAge;
    } else if (showBadge) {
      S = state.barS;
      A = state.barA;
      R = state.barR;
      cancelAt = state.cancelAge;
    }
    const total = S + A + R;
    const w = total * CELL;
    const cx = p.x + p.w / 2;
    const x0 = Math.round(cx - w / 2);
    const y0 = Math.round(p.y - 54);
    const h = 12;
    const ghost = !inProgress && !showBadge;

    g.font = '700 9px "JetBrains Mono", monospace';
    g.fillStyle = 'rgba(5, 5, 8, 0.82)';
    g.fillRect(x0 - 6, y0 - 18, w + 12, h + 38);
    g.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    g.lineWidth = 1;
    g.strokeRect(x0 - 6, y0 - 18, w + 12, h + 38);

    for (let i = 0; i < total; i++) {
      const phaseColor = i < S ? '#F5C518' : i < S + A ? '#FF3366' : '#38D9E8';
      const skipped = cancelAt >= 0 && i >= cancelAt;
      const spent = age >= 0 && i < age;
      g.globalAlpha = ghost ? 0.3 : skipped ? 0.22 : spent ? 0.3 : 1;
      g.fillStyle = phaseColor;
      g.fillRect(x0 + i * CELL, y0, CELL - 1, h);
      if (skipped) {
        // Hatch the frames that were skipped
        g.globalAlpha = 0.7;
        g.strokeStyle = '#05080A';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x0 + i * CELL, y0 + h);
        g.lineTo(x0 + i * CELL + CELL - 1, y0);
        g.stroke();
      }
    }
    g.globalAlpha = 1;

    if (age >= 0 && age < total) {
      g.fillStyle = '#FFFFFF';
      g.fillRect(x0 + age * CELL - 1, y0 - 4, 2, h + 8);
    }

    // Phase labels
    g.fillStyle = '#F5C518';
    g.fillText('STARTUP', x0, y0 + h + 11);
    g.fillStyle = '#FF3366';
    g.fillText('ACTIVE', x0 + S * CELL + 2, y0 - 6);
    g.fillStyle = '#38D9E8';
    g.fillText('RECOVERY / CANCELABLE', x0 + (S + A) * CELL + 4, y0 + h + 11);

    // Live cancel hint: recovery is cancelable right now
    if (age >= S + A && age < total) {
      g.fillStyle = '#34D399';
      g.fillText('JUMP / REVERSE = CANCEL', x0, y0 - 7);
    }

    if (showBadge) {
      const t = state.badge / 50;
      g.globalAlpha = Math.min(1, t * 2.2);
      const label = `CANCELED! −${state.lastSaved}f`;
      const bw = label.length * 6 + 12;
      const bx = Math.round(cx - bw / 2);
      const by = y0 - 36 - (1 - t) * 10;
      g.fillStyle = '#34D399';
      g.fillRect(bx, by, bw, 15);
      g.fillStyle = '#05080A';
      g.font = '700 10px "JetBrains Mono", monospace';
      g.fillText(label, bx + 6, by + 11);
      g.globalAlpha = 1;
    }
  },
  getReadout({ state, world }) {
    const phase = attackPhaseOf(world.player).toUpperCase();
    return `CANCELS ${state.cancels} · SAVED ${state.framesSaved}f (${Math.round(state.framesSaved * FRAME_MS)}ms) · PHASE ${phase} · HIT ${state.pulseHits}×`;
  },
});
