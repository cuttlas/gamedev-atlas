import type { PlatformerConceptModule } from '../stages/platformer/api';
import { accelerationCurvesConcept } from './accelerationCurves';
import { affordanceConcept } from './affordance';
import { airControlConcept } from './airControl';
import { animationCancellingConcept } from './animationCancelling';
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
import { inputBufferingConcept } from './inputBuffering';
import { jumpBufferingConcept } from './jumpBuffering';
import { ledgeForgivenessConcept } from './ledgeForgiveness';
import { screenShakeConcept } from './screenShake';
import { sfxVariationConcept } from './sfxVariation';
import { slopeHandlingConcept } from './slopeHandling';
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
  inputBufferingConcept,
  animationCancellingConcept,
  slopeHandlingConcept,
  affordanceConcept,
];

export const BUILT_CONCEPT_MAP = new Map<string, PlatformerConceptModule<any>>(
  BUILT_PLATFORMER_CONCEPTS.map((c) => [c.id, c])
);
