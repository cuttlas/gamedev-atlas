import { definePlatformerConcept } from '../stages/platformer/api';

interface AdaptiveTriggersConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const adaptiveTriggersConcept = definePlatformerConcept<AdaptiveTriggersConceptState>({
  id: 'adaptive-triggers',
  shortName: 'Adaptive Triggers',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'wall',
      label: 'Wall Resistance',
      min: 20,
      max: 100,
      step: 5,
      defaultValue: 75,
      unit: '%',
      detents: [20, 75, 100],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, the trigger is a plain linear spring: hold J / Z / the mouse and the gauge glides from 0 to 100 % with no wall and no click, and the shot just happens somewhere at the bottom — you can’t tell when it is primed and when it is firing, and a jammed gun gives you a silent dry click. ON, the trigger pushes back. The Bow builds firm rising tension, the Heavy Rifle has a light first stage then a hard second-stage wall, and both hit a 65 % Break Wall: you have to keep leaning into it as your finger force ramps, then it snaps through, the force collapses, the screen kicks and the shot is gone. Swap to the Jammed gun and the trigger hits an immovable wall at 35 % that never breaks — you feel it is jammed before you waste a shot.',
    whyItWorks:
      'Adaptive triggers (DualSense, Xbox Impulse Triggers) are a programmable force-vs-travel curve. The finger applies a force that ramps while held (6 N rising 14 N/s, capped at 24 N); the trigger moves with a speed proportional to finger force minus the curve’s resistance F(t). Where F rises faster than the finger, travel stalls and you must press harder — that is the wall. Past the break the curve drops off a cliff, so net force becomes large and the trigger snaps to full travel in a few frames: a crisp, readable click, i.e. the exact moment the game fires. A linear spring (F = 1.5 + 3.5·t) has no landmark, so the player has no tactile signal of “primed vs fired”. Wall Resistance sets the peak (3 + 17·W newtons), which directly sets how long the pull-through takes before the break.',
    tryThis:
      'OFF: hold J and tap through a few shots on all three weapons — smooth, featureless, and the Jammed gun just dry-clicks at the bottom. Toggle ON and hold J again: feel the stall on the wall, lean through it, and watch the recoil kick. Press 1 / 2 / 3 (or Q) to swap Bow, Rifle and Jammed and compare their profiles. Drag Wall Resistance to 20 % (a whisper-light break) and 100 % (a long grind). Jump and shoot to hit the elevated targets. Turn on X-Ray to plot the live Force vs Travel curve with your pull trace, the cursor dot and the shaded Break-Wall zone.',
    examples: ['Returnal (DualSense: Hold L2 for alt-fire)', 'Astro’s Playroom (bow and gun trigger resistance)', 'Death Stranding Director’s Cut (weapon trigger feedback)', 'Forza Motorsport (Xbox Impulse Triggers on brakes)', 'Gran Turismo 7 (ABS pulsing in the brake trigger)'],
    promptTip:
      'Build a firing range with three target boards (ground, mid-height post, high post — the bolt flies flat from the muzzle so you jump to line up the higher ones) and an on-canvas trigger gauge: weapon chips, a horizontal travel bar with the Break Wall marked at 65 %, live force (N) and a state chip FREE / WALL / BREAK. The pull is held with J / Z / Enter or mouse hold. Simulate a finger force that ramps while held (F_f = min(24, 6 + 14·hold)); integrate travel with velocity = clamp(1.4·(F_f − F_resist(travel)), −9, 22) using 4 sub-steps per tick. OFF: F = 1.5 + 3.5·t for every weapon, fire only at ≥ 98.5 % travel with no kick, and a Jammed weapon fires a silent dry click. ON: peak = 3 + 17·WallResistance; Bow F = 1.2 + (peak−1.2)·(t/0.65)^1.6; Heavy Rifle = light stage to 45 % then a (u^1.4) wall to the peak at 65 %; both break at 65 % with a force drop to 0.18·peak over 8 % of travel, then fire, push a recoil kick (camera and hero) and re-arm only when travel < 15 %; Jammed = 30 N immovable wall at 35 %. Keys 1 / 2 / 3 / Q swap weapons. Slider: Wall Resistance 20–100 % (default 75 %). X-Ray: plot Force (N) vs Travel (%) with the dashed linear baseline, the sculpted curve, the shaded Break-Wall zone and the live pull trace with a cursor dot. Telemetry: Travel (%), Force (N), Trigger State.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const tr = world.trigger;
    if (!tr) return '';
    return `TRAVEL ${Math.round(tr.travel * 100)}% · FORCE ${tr.force.toFixed(1)} N · TRIGGER ${tr.state}`;
  },
});
