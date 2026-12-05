import { BUILT_PLATFORMER_CONCEPTS } from '../concepts';
import type { PedalConfig } from './types';

export interface PresetDef {
  id: string;
  label: string;
  description: string;
  enabledIds: string[];
}

export const PRESETS: PresetDef[] = [
  {
    id: 'raw',
    label: 'Raw',
    description: 'Zero forgiveness, zero juice. Pure stiff physics.',
    enabledIds: [],
  },
  {
    id: 'forgiving',
    label: 'Forgiving',
    description: 'Coyote Time + Jump Buffering for crisp platforming.',
    enabledIds: ['coyote-time', 'jump-buffering'],
  },
  {
    id: 'juicy',
    label: 'Juicy',
    description: 'Squash & Stretch + Hitstop + Screen Shake + SFX Variation.',
    enabledIds: [
      'squash-and-stretch',
      'hitstop',
      'screen-shake-trauma',
      'randomized-variation-pitch-volume',
    ],
  },
  {
    id: 'everything',
    label: 'All On',
    description: 'Every pedal engaged at once.',
    enabledIds: BUILT_PLATFORMER_CONCEPTS.map((c) => c.id),
  },
];

export function createDefaultPedals(enabledIds: string[] = []): Record<string, PedalConfig> {
  const enabledSet = new Set(enabledIds);
  const pedals: Record<string, PedalConfig> = {};
  for (const mod of BUILT_PLATFORMER_CONCEPTS) {
    const params: Record<string, number> = {};
    for (const p of mod.params) {
      params[p.id] = p.defaultValue;
    }
    pedals[mod.id] = {
      enabled: enabledSet.has(mod.id),
      params,
    };
  }
  return pedals;
}
