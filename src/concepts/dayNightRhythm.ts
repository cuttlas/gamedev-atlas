import { definePlatformerConcept } from '../stages/platformer/api';
import { rhyClock } from '../stages/platformer/studies';

interface DayNightRhythmConceptState {
  /** Unused today — keeps the module's state bag explicit. */
  _: number;
}

export const dayNightRhythmConcept = definePlatformerConcept<DayNightRhythmConceptState>({
  id: 'daily-rhythm-day-night-routines',
  shortName: 'Day/Night Rhythm',
  category: 'fun-motivation',
  color: '#F59E0B',
  stage: 'platformer',
  params: [
    {
      id: 'speed',
      label: 'Cycle Speed',
      min: 20,
      max: 300,
      step: 10,
      defaultValue: 100,
      unit: '×',
      detents: [20, 100, 200, 300],
      format: (v) => `${(v / 100).toFixed(1)}×`,
    },
  ],
  explainer: {
    whatYouFeel:
      'A charming village terrace: four houses, two market stalls, a row of cobbles. OFF, it is frozen at flat midday forever — same sky, same shuttered stalls, dark windows, nothing alive, nothing ever changes. ON, a 24-hour clock runs (one full day per ~18 s at 1×): the sky blends from dawn orange through blue noon to dusk magenta and starry night, the sun and moon arc across it, and the village follows a routine. Dawn: birds wake and forage on the cobbles. Day: market awnings roll open and banners flutter. Dusk: window lanterns glow warm. Night: fireflies drift and glowing moon-crystal bridges and crystals appear — they only exist after dark.',
    whyItWorks:
      'A world feels alive when it has a schedule, and a schedule gives players something to anticipate and plan around. Time of day is a cheap, global state that drives many systems at once: phase weights (dawn 05–08, day 08–17, dusk 17–20, night 20–05) cross-fade over an hour either side of every boundary, so the sky palette, light, and each routine ease in rather than snap. Time-gated content (the moon-crystals) turns the clock into gameplay — a reason to come back at night. Cycle Speed multiplies the clock rate from 0.2× (a slow, contemplative day) to 3× (a flickering, nervous one) so you can feel how tempo changes the mood.',
    tryThis:
      'OFF: wander the terrace — nothing changes however long you wait. Toggle ON and watch a full day pass, noticing each routine arrive: birds at dawn, the open market at midday, lanterns at dusk, fireflies at night. Wait for night and jump up the moon-crystal bridges to collect them. Drag Cycle Speed to 0.2× and 3.0×. X-Ray draws the 24-hour orbital dial with the sun, moon and the DAWN / DAY / DUSK / NIGHT routine windows.',
    examples: ['Animal Crossing (real-time clock drives shops, NPCs and critters)', 'Stardew Valley (a day on a schedule, night ends the day)', 'The Legend of Zelda: Majora\'s Mask (three-day town routines)', 'Red Dead Redemption 2 (NPCs follow daily schedules)', 'Minecraft (mobs and light change with the day-night cycle)'],
    promptTip:
      'Build an 1800 px village terrace (floor y=420, four houses with windows, two market stalls, six ground birds) with a 24-hour clock: hours advance 24 / 18 s × Cycle Speed (0.2–3.0×, default 1.0×), starting at 05:00. OFF: the clock is frozen at 12:00, nothing animates, stalls are shuttered, windows dark, no birds, crystals or fireflies. ON: phase weights for DAWN 05–08, DAY 08–17, DUSK 17–20, NIGHT 20–05 with a 1 h cross-fade at each edge drive the sky gradient, sun and moon on elliptical arcs, and the routines: dawn birds hop and peck, day opens stall awnings and flutters banners, dusk/night light window lanterns and string lights with additive glow, night adds drifting fireflies plus five moon-crystal bridge ledges and crystals that only exist after dark (collect them; they respawn each night). X-Ray: a 24-hour dial (midnight at the bottom) with four coloured routine windows, sun and moon orbit markers and an hour hand. Telemetry: Time of Day (HH:MM), Phase, Active Routine.',
  },
  createState: () => ({ _: 0 }),
  getReadout({ world }) {
    const r = world.rhythm;
    if (!r) return '';
    const names: Record<string, string> = { DAWN: 'BIRDS FORAGING', DAY: 'MARKET OPEN', DUSK: 'LANTERNS LIT', NIGHT: 'FIREFLIES + MOON-CRYSTALS' };
    return `TIME ${rhyClock(r.hour)} · PHASE ${r.on ? r.phase : 'FROZEN'} · ROUTINE ${r.on ? names[r.phase] : 'NONE'}`;
  },
});
