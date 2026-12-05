import type { PlatformerConceptModule } from '../stages/platformer/api';
import { apexHangConcept } from './apexHang';
import { cameraLookAheadConcept } from './cameraLookAhead';
import { cornerCorrectionConcept } from './cornerCorrection';
import { coyoteTimeConcept } from './coyoteTime';
import { fastFallConcept } from './fastFall';
import { hitstopConcept } from './hitstop';
import { jumpBufferingConcept } from './jumpBuffering';
import { screenShakeConcept } from './screenShake';
import { sfxVariationConcept } from './sfxVariation';
import { squashAndStretchConcept } from './squashAndStretch';
import { variableJumpHeightConcept } from './variableJumpHeight';

export const BUILT_PLATFORMER_CONCEPTS: PlatformerConceptModule<any>[] = [
  coyoteTimeConcept,
  jumpBufferingConcept,
  squashAndStretchConcept,
  hitstopConcept,
  screenShakeConcept,
  cameraLookAheadConcept,
  sfxVariationConcept,
  variableJumpHeightConcept,
  apexHangConcept,
  fastFallConcept,
  cornerCorrectionConcept,
];

export const BUILT_CONCEPT_MAP = new Map<string, PlatformerConceptModule<any>>(
  BUILT_PLATFORMER_CONCEPTS.map((c) => [c.id, c])
);
