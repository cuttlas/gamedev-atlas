import {
  DEFAULT_LEG_REACH,
  definePlatformerConcept,
  solveFootRig,
  type LegSolution,
} from '../stages/platformer/api';

interface FootIkState {
  /** Smoothed ground offset under each foot (px, + = ground is lower than the bbox bottom). */
  dyL: number;
  dyR: number;
  /** Smoothed pelvis drop (px, + = down). */
  pelvis: number;
  lastTick: number;
}

const RAD = 180 / Math.PI;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const fmt = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`;

export const footIkConcept = definePlatformerConcept<FootIkState>({
  id: 'inverse-kinematics-ik-foot-planting',
  shortName: 'Foot IK',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'blend',
      label: 'IK Blend Weight',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: 100,
      unit: '%',
      detents: [0, 50, 100],
      format: (v) => `${Math.round(v)}%`,
    },
    {
      id: 'reach',
      label: 'Leg Reach',
      min: 14,
      max: 28,
      step: 1,
      defaultValue: DEFAULT_LEG_REACH,
      unit: 'px',
      detents: [14, 20, 28],
      format: (v) => `${Math.round(v)}px`,
    },
  ],
  explainer: {
    whatYouFeel:
      'The hero\'s feet stick to the world. Stop with one foot over a step edge and the pelvis sinks, one knee folds and the other leg reaches down to land flat; walk a ramp and both feet tilt onto the slope. OFF, the legs are rigid sticks glued to the bottom of the collision box — one foot hovers in mid-air over the lower step while the other pokes into the higher ground.',
    whyItWorks:
      'The collider is one flat box, but the ground under two feet is rarely at the same height. Foot IK casts a short vertical probe from each hip to find the exact surface under each foot, then solves a two-bone chain analytically: with thigh a, shin b and hip→foot distance d, the Law of Cosines gives the hip angle cos A = (a²+d²−b²)/(2ad) and the knee angle cos K = (a²+b²−d²)/(2ab) — no iteration, so it is cheap enough for every character. The pelvis is lowered toward the lower foot so neither leg over-stretches. Leg reach limits what it can do: too short and the foot simply cannot touch down.',
    tryThis:
      'With the switch OFF walk up the ramp, then onto the stair block and stop with the hero straddling a step edge — see the floating and clipping feet. Toggle ON and do it again; the pelvis drops and both feet plant. Drag IK Blend Weight to 50% to see the half-corrected pose, and drop Leg Reach to 14px so the lower foot can no longer reach the ground (X-Ray flags OUT OF REACH). X-Ray draws the two foot probes, the ground hit markers, the solved hip-knee-ankle bones and the pelvis offset.',
    examples: ['The Last of Us', 'Assassin\'s Creed', 'Shadow of the Colossus', 'Unity Animation Rigging', 'Unreal Control Rig'],
    promptTip:
      'Add two-bone foot IK: every tick, raycast straight down from each hip (± a few px from centre) to find the ground height under each foot; set pelvisOffset = smooth(min over feet of (groundY − colliderBottom)) so the pelvis drops toward the lower foot; for each leg solve the analytic 2-bone chain with the Law of Cosines (hip angle from cos A = (a²+d²−b²)/(2ad), knee interior angle from cos K = (a²+b²−d²)/(2ab)), bending the knee forward; clamp d to a+b when the target is out of reach. Smooth the per-foot targets with an exponential filter and expose an IK blend weight to cross-fade from the animated pose.',
  },
  createState: () => ({ dyL: 0, dyR: 0, pelvis: 0, lastTick: -99 }),
  onTick(dt, { state, params, world }) {
    const p = world.player;
    const probe = world.footProbe;
    const blend = params.blend / 100;
    const reach = params.reach;
    const bottom = p.y + p.h;
    let tl = 0;
    let tr = 0;
    if (probe && p.grounded) {
      tl = clamp(probe.leftY - bottom, -14, 30);
      tr = clamp(probe.rightY - bottom, -14, 30);
    }
    // Pelvis sinks toward the LOWER foot so that leg stays near its rest length; the higher leg folds.
    const pelvisTarget = Math.min(reach * 0.6, Math.max(tl, tr, 0)) * blend;
    const fresh = world.tick - state.lastTick > 3;
    const kFoot = fresh ? 1 : 1 - Math.exp(-30 * dt);
    const kPelvis = fresh ? 1 : 1 - Math.exp(-16 * dt);
    state.dyL += (tl - state.dyL) * kFoot;
    state.dyR += (tr - state.dyR) * kFoot;
    state.pelvis += (pelvisTarget - state.pelvis) * kPelvis;
    state.lastTick = world.tick;
  },
  renderXray(g, { state, params, world }) {
    const p = world.player;
    const probe = world.footProbe;
    if (!probe) return;
    g.font = '700 10px "JetBrains Mono", monospace';
    const blend = params.blend / 100;
    const bottom = p.y + p.h;
    const flatY = bottom + p.stepVisualY;
    const rig = solveFootRig(p, params.reach, blend, state.pelvis, state.dyL, state.dyR);

    // Vertical probes: from hip height straight down through the hit
    const drawProbe = (x: number, hitY: number, hit: boolean, label: string) => {
      const top = rig.pelvisY - 6;
      g.strokeStyle = hit ? '#38D9E8' : '#FF3366';
      g.lineWidth = 1.5;
      g.setLineDash([3, 3]);
      g.beginPath();
      g.moveTo(x, top);
      g.lineTo(x, hitY);
      g.stroke();
      g.setLineDash([]);
      // Ground hit marker
      g.fillStyle = hit ? '#FFD426' : '#FF3366';
      g.fillRect(x - 6, hitY - 1, 12, 2);
      g.beginPath();
      g.arc(x, hitY, 3, 0, Math.PI * 2);
      g.fill();
      // Flat-bottom reference tick (where the OFF foot would be)
      g.strokeStyle = 'rgba(255,255,255,0.5)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x - 8, flatY);
      g.lineTo(x + 8, flatY);
      g.stroke();
      g.fillStyle = '#FFFFFF';
      g.fillText(label, x - 10, hitY + 14);
    };
    drawProbe(probe.leftX, probe.leftY, probe.leftHit, `ΔY ${fmt(probe.leftY - bottom)}`);
    drawProbe(probe.rightX, probe.rightY, probe.rightHit, `ΔY ${fmt(probe.rightY - bottom)}`);

    // Solved skeleton: hip → knee → ankle
    const bones = (leg: LegSolution, color: string) => {
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(leg.hip.x, leg.hip.y);
      g.lineTo(leg.knee.x, leg.knee.y);
      g.lineTo(leg.foot.x, leg.foot.y);
      g.stroke();
      g.fillStyle = '#FFFFFF';
      g.fillRect(leg.hip.x - 2.5, leg.hip.y - 2.5, 5, 5);
      g.fillStyle = '#F5C518';
      g.beginPath();
      g.arc(leg.knee.x, leg.knee.y, 3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = leg.reached ? '#34D399' : '#FF3366';
      g.beginPath();
      g.arc(leg.foot.x, leg.foot.y, 3, 0, Math.PI * 2);
      g.fill();
    };
    bones(rig.left, '#38D9E8');
    bones(rig.right, '#34D399');

    // Joint angle tags
    g.fillStyle = '#F5C518';
    g.fillText(`K ${(rig.left.kneeAngle * RAD).toFixed(0)}°`, rig.left.knee.x - 34, rig.left.knee.y + 3);
    g.fillText(`K ${(rig.right.kneeAngle * RAD).toFixed(0)}°`, rig.right.knee.x + 8, rig.right.knee.y + 3);

    // Pelvis offset delta bracket beside the hero
    const bx = p.x + p.w + 12;
    const restY = flatY - rig.restHeight;
    g.strokeStyle = '#FF8A3D';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(bx - 4, restY);
    g.lineTo(bx + 6, restY);
    g.moveTo(bx - 4, rig.pelvisY);
    g.lineTo(bx + 6, rig.pelvisY);
    g.moveTo(bx + 1, restY);
    g.lineTo(bx + 1, rig.pelvisY);
    g.stroke();
    g.fillStyle = '#FF8A3D';
    g.fillText(`PELVIS ${fmt(state.pelvis)}px`, bx + 10, (restY + rig.pelvisY) / 2 + 3);
  },
  getReadout({ state, params, world, enabled }) {
    const p = world.player;
    const probe = world.footProbe;
    const bottom = p.y + p.h;
    const dL = probe && p.grounded ? probe.leftY - bottom : 0;
    const dR = probe && p.grounded ? probe.rightY - bottom : 0;
    if (enabled === false) {
      return `L ΔY ${fmt(dL)}px · R ΔY ${fmt(dR)}px · PELVIS DROP 0.0px · IK OFF (FEET LOCKED TO BOX)`;
    }
    const blend = params.blend / 100;
    const rig = solveFootRig(p, params.reach, blend, state.pelvis, state.dyL, state.dyR);
    const solved =
      blend < 0.01 ? 'BLEND 0%' : rig.left.reached && rig.right.reached ? 'SOLVED' : 'OUT OF REACH';
    return `L ΔY ${fmt(dL)}px · R ΔY ${fmt(dR)}px · PELVIS DROP ${state.pelvis.toFixed(1)}px · IK ${solved}`;
  },
});
