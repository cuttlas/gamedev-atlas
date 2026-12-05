import type { PlatformerConceptModule } from '../stages/platformer/api';
import { cameraLookAheadConcept } from './cameraLookAhead';
import { coyoteTimeConcept } from './coyoteTime';
import { hitstopConcept } from './hitstop';
import { jumpBufferingConcept } from './jumpBuffering';
import { screenShakeConcept } from './screenShake';
import { sfxVariationConcept } from './sfxVariation';
import { squashAndStretchConcept } from './squashAndStretch';

export const BUILT_PLATFORMER_CONCEPTS: PlatformerConceptModule<any>[] = [
  coyoteTimeConcept,
  jumpBufferingConcept,
  squashAndStretchConcept,
  hitstopConcept,
  screenShakeConcept,
  cameraLookAheadConcept,
  sfxVariationConcept,
];

export const BUILT_CONCEPT_MAP = new Map<string, PlatformerConceptModule<any>>(
  BUILT_PLATFORMER_CONCEPTS.map((c) => [c.id, c])
);
