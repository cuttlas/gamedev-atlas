import type { PlatformerConceptModule } from '../stages/platformer/api';
import { accelerationCurvesConcept } from './accelerationCurves';
import { airControlConcept } from './airControl';
import { apexHangConcept } from './apexHang';
import { cameraDampingConcept } from './cameraDamping';
import { cameraLookAheadConcept } from './cameraLookAhead';
import { cornerCorrectionConcept } from './cornerCorrection';
import { coyoteTimeConcept } from './coyoteTime';
import { decelerationFrictionConcept } from './decelerationCurves';
import { easingCurvesConcept } from './easingCurves';
import { fastFallConcept } from './fastFall';
import { hitstopConcept } from './hitstop';
import { impactFrameConcept } from './impactFrame';
import { jumpBufferingConcept } from './jumpBuffering';
import { ledgeForgivenessConcept } from './ledgeForgiveness';
import { screenShakeConcept } from './screenShake';
import { sfxVariationConcept } from './sfxVariation';
import { squashAndStretchConcept } from './squashAndStretch';
import { stepUpConcept } from './stepUp';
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
  accelerationCurvesConcept,
  decelerationFrictionConcept,
  airControlConcept,
  cameraDampingConcept,
  impactFrameConcept,
  ledgeForgivenessConcept,
  stepUpConcept,
  easingCurvesConcept,
];

export const BUILT_CONCEPT_MAP = new Map<string, PlatformerConceptModule<any>>(
  BUILT_PLATFORMER_CONCEPTS.map((c) => [c.id, c])
);
