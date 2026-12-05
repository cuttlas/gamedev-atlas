import { definePlatformerConcept } from '../stages/platformer/api';

interface HapticsConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const hapticsRumbleConcept = definePlatformerConcept<HapticsConceptState>({
  id: 'haptics-rumble',
  shortName: 'Haptics & Rumble',
  category: 'game-feel',
  color: '#E85D3F',
  stage: 'platformer',
  params: [
    {
      id: 'gain',
      label: 'Haptic Gain',
      min: 0,
      max: 200,
      step: 5,
      defaultValue: 100,
      unit: '%',
      detents: [0, 100, 200],
      format: (v) => `${Math.round(v)}%`,
    },
  ],
  explainer: {
    whatYouFeel:
      'OFF, the controller on screen answers every event with the same flat buzz — walking on stone, crunching over gravel, landing from a drop, clanging the metal target all feel like one identical, meaningless pulse. ON, the two motors speak different languages: soft low ticks on stone, a crackle of crisp high-frequency taps on gravel, a resonant clank that rings and beats on the metal bridge, a deep low-frequency thud when you land hard (the harder the fall, the longer it lasts), and a dual-motor metallic strike that decays over a quarter of a second when your blade hits the target. You can tell where you are standing and what just happened without looking.',
    whyItWorks:
      'A modern gamepad hides two different actuators: a heavy eccentric mass in the left grip (low frequency, around 40 Hz, great for weight and impact) and a light voice-coil in the right grip (high frequency, around 220 Hz, great for texture and detail). Haptic design is envelope design: each event is an amplitude curve per motor — a sharp attack and an exponential decay, a ringing beat for metal, a short burst of independent ticks for gravel. Because touch is ~10× faster to react than vision, matching the envelope to the physical cause (surface material, impact energy) makes a game legible by feel, while a single constant rumble carries zero information and quickly becomes noise to be switched off. The gain slider is the accessibility knob every shipped game exposes: 0% silences it, 200% exaggerates every envelope.',
    tryThis:
      'OFF first: walk from stone onto gravel and the metal bridge, drop off the ledge, strike the metal dummy and ride the spring — watch both grips light up with the same flat 30% pulse every time. Switch ON and repeat with your eyes on the HUD: gravel flickers the right (HIGH 220Hz) motor in quick ticks, the metal bridge rings both, a hard landing hammers the left (LOW 40Hz) motor, the strike decays over both. Drag Haptic Gain to 0% (silent), 100% and 200%. Turn on X-Ray for the live envelope oscilloscope: LEFT LOW in amber, RIGHT HIGH in cyan, plus the active surface tag.',
    examples: ['DualSense / PS5 (adaptive triggers and surface-specific rumble)', 'Astro\'s Playroom (every surface has its own texture)', 'Nintendo Switch HD Rumble (Super Mario Odyssey, 1-2-Switch)', 'Returnal (weapon and weather feedback)', 'Mobile games (Taptic Engine impacts)'],
    promptTip:
      'Build a multi-surface tactile arena: smooth stone, a crunchy gravel strip, a resonant metal bridge with a target dummy on it, a spring pad, and a ledge to drop from. Show an on-stage Dual-Motor Controller HUD with a Left Low-Freq Rumble Motor (LOW 40Hz) and a Right High-Freq Actuator (HIGH 220Hz) that vibrate live with their levels. Every gameplay event (footstep every 40 px of travel, landing, sword strike, spring) spawns pulses: level(t) = amp · exp(−t/τ) per motor, gravel = three independent high-motor ticks (τ ≈ 11 ms, 0/24/52 ms delays), metal = high motor × (0.62 + 0.38·cos(2π·26·t)) beating decay, landing = low-motor thud with amp = 0.25 + 0.75·(impactVy−220)/700 and τ = 0.13–0.25 s, metal strike = both motors 0.85–0.95 with a ~0.26 s ringing decay. OFF: every event is the same flat 30% rectangular buzz for 120 ms on both motors. ON also plays a quiet WebAudio tactile resonance (40 Hz triangle + 220 Hz sine) and calls navigator.vibrate?.() when supported. Haptic Gain (0–200%, default 100%) scales every amplitude. X-Ray draws a dual-channel envelope oscilloscope (LEFT LOW amber vs RIGHT HIGH cyan) with an active-surface tag. Telemetry: Surface, Low Motor %, High Motor %.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const h = world.haptics;
    if (!h) return '';
    return `SURFACE ${h.surface} · LOW MOTOR ${Math.round(h.low * 100)}% · HIGH MOTOR ${Math.round(h.high * 100)}%`;
  },
});
