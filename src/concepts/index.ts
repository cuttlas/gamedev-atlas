import type { PlatformerConceptModule } from '../stages/platformer/api';
import { accelerationCurvesConcept } from './accelerationCurves';
import { affordanceConcept } from './affordance';
import { aimAssistConcept } from './aimAssist';
import { airControlConcept } from './airControl';
import { animationCancellingConcept } from './animationCancelling';
import { animPrinciplesConcept } from './animPrinciples';
import { apexHangConcept } from './apexHang';
import { cameraDampingConcept } from './cameraDamping';
import { cameraLookAheadConcept } from './cameraLookAhead';
import { cornerCorrectionConcept } from './cornerCorrection';
import { coreLoopConcept } from './coreLoop';
import { coyoteTimeConcept } from './coyoteTime';
import { discoverabilitySecretsConcept } from './discoverabilitySecrets';
import { decelerationFrictionConcept } from './decelerationCurves';
import { easingCurvesConcept } from './easingCurves';
import { fastFallConcept } from './fastFall';
import { flowChannelConcept } from './flowChannel';
import { footIkConcept } from './footIk';
import { hitstopConcept } from './hitstop';
import { impactFrameConcept } from './impactFrame';
import { inputBufferingConcept } from './inputBuffering';
import { inputDeadZonesConcept } from './inputDeadZones';
import { jumpBufferingConcept } from './jumpBuffering';
import { juiceConcept } from './juice';
import { ledgeForgivenessConcept } from './ledgeForgiveness';
import { screenShakeConcept } from './screenShake';
import { sfxVariationConcept } from './sfxVariation';
import { proceduralAnimConcept } from './proceduralAnim';
import { ragdollConcept } from './ragdoll';
import { signifiersConcept } from './signifiers';
import { slopeHandlingConcept } from './slopeHandling';
import { squashAndStretchConcept } from './squashAndStretch';
import { stepUpConcept } from './stepUp';
import { variableJumpHeightConcept } from './variableJumpHeight';
import { variableRewardConcept } from './variableReward';
import { telegraphingConcept } from './telegraphing';
import { weightHeftConcept } from './weightHeft';
import { riskRewardConcept } from './riskReward';
import { rubberBandingDifficultyConcept } from './rubberBandingDiff';
import { momentumPreservationConcept } from './momentumPreservation';
import { feedbackLayeringConcept } from './feedbackLayering';
import { emergenceConcept } from './emergence';
import { meaningfulChoiceConcept } from './meaningfulChoice';
import { rootMotionConcept } from './rootMotion';
import { hapticsRumbleConcept } from './hapticsRumble';
import { masteryCurveConcept } from './masteryCurve';
import { metaLoopConcept } from './metaLoop';
import { motionMatchingConcept } from './motionMatching';
import { adaptiveTriggersConcept } from './adaptiveTriggers';
import { turnCurvesConcept } from './turnCurves';
import { difficultyPacingConcept } from './difficultyPacing';
import { systemicDesignConcept } from './systemicDesign';
import { sandboxToyboxConcept } from './sandboxToybox';
import { envStorytellingConcept } from './envStorytelling';
import { ambientLifeConcept } from './ambientLife';
import { goldenPathConcept } from './goldenPath';
import { breadcrumbingConcept } from './breadcrumbing';
import { landmarksWeeniesConcept } from './landmarksWeenies';
import { teachByDoingConcept } from './teachByDoing';
import { diegeticUiConcept } from './diegeticUi';
import { playerAgencyConcept } from './playerAgency';
import { playerExpressionConcept } from './playerExpression';
import { poiDensityConcept } from './poiDensity';
import { collectionsConcept } from './collections';
import { dayNightRhythmConcept } from './dayNightRhythm';
import { intrinsicMotivationConcept } from './intrinsicMotivation';
import { ftueOnboardingConcept } from './ftueOnboarding';
import { socialPresenceConcept } from './socialPresence';
import { photoModeConcept } from './photoMode';
import { replayabilityConcept } from './replayability';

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
  juiceConcept,
  animPrinciplesConcept,
  footIkConcept,
  signifiersConcept,
  aimAssistConcept,
  proceduralAnimConcept,
  coreLoopConcept,
  discoverabilitySecretsConcept,
  ragdollConcept,
  inputDeadZonesConcept,
  variableRewardConcept,
  flowChannelConcept,
  telegraphingConcept,
  weightHeftConcept,
  riskRewardConcept,
  rubberBandingDifficultyConcept,
  momentumPreservationConcept,
  feedbackLayeringConcept,
  emergenceConcept,
  meaningfulChoiceConcept,
  rootMotionConcept,
  hapticsRumbleConcept,
  masteryCurveConcept,
  metaLoopConcept,
  motionMatchingConcept,
  adaptiveTriggersConcept,
  turnCurvesConcept,
  difficultyPacingConcept,
  systemicDesignConcept,
  sandboxToyboxConcept,
  envStorytellingConcept,
  ambientLifeConcept,
  goldenPathConcept,
  breadcrumbingConcept,
  landmarksWeeniesConcept,
  teachByDoingConcept,
  diegeticUiConcept,
  playerAgencyConcept,
  playerExpressionConcept,
  poiDensityConcept,
  collectionsConcept,
  dayNightRhythmConcept,
  intrinsicMotivationConcept,
  ftueOnboardingConcept,
  socialPresenceConcept,
  photoModeConcept,
  replayabilityConcept,
];

export const BUILT_CONCEPT_MAP = new Map<string, PlatformerConceptModule<any>>(
  BUILT_PLATFORMER_CONCEPTS.map((c) => [c.id, c])
);
