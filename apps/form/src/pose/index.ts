// Pose features: pure, deterministic analysis behind a provider seam. Screens pick a provider with
// selectPoseProvider; the native Vision provider (src/native/pose.ts) arrives separately and is passed
// in when present. No function here calls a network, a model or storage.
import { createFixturePoseProvider } from './fixtures';
import type { PoseCapabilities, PoseProvider, PoseUnavailableReason } from './types';
import { PoseUnavailableError } from './types';

export * from './types';
export {
  POSE_COPY, PROHIBITED_CLAIM_TERMS, describeRatio, findProhibitedClaims, withConfidence as confidenceSentence, withheldSentence,
} from './copy';
export { checkStill, estimateProportions, rangeHalfShare } from './proportions';
export { SUGGESTION_RULES, suggestVariations } from './suggestions';
export {
  LIFT_CHECKS, analyzeLiftSet, barTrackFromPose, checkClipSetup, expectedSquatLeanDeg, findReps, resolveProportions, segmentReps,
  type LiftSetInput, type ResolvedProportions,
} from './liftReview';
export {
  barCoverage, createBarTracker, measureRepBar, measureRepVelocity, metresPerFrameHeight, smoothBarTrack, splitBarPath, stickingSlowdown,
} from './barPath';
export { readReach, compareWays, type ReachInput, type ReachBarSample, type ReachRep, type Reach, type Ways } from './reach';
export { critiqueLiftSet, unseenChecks } from './critique';
export { capabilitiesComparable, computeMovementCapability, protocolFingerprint } from './capabilities';
export { createLiveLiftSession } from './live';
export { FIXTURE_CLIPS, FIXTURE_STILLS, createFixturePoseProvider } from './fixtures';

/** Nothing can be analysed; every action explains why. */
export function createUnavailablePoseProvider(reason: PoseUnavailableReason = 'module_missing'): PoseProvider {
  const off = { available: false as const, reason };
  const capabilities: PoseCapabilities = { camera: off, videoImport: off, stillPose: off, videoPose: off };
  return {
    kind: 'unavailable',
    capabilities: async () => capabilities,
    stillPose: async () => { throw new PoseUnavailableError(reason); },
    videoPose: async () => { throw new PoseUnavailableError(reason); },
    deleteClip: async () => undefined,
  };
}

/**
 * The native provider when one is present and can analyse stills or video; otherwise the fixture
 * provider when samples are allowed (web, tests, sample flows); otherwise unavailable.
 */
export async function selectPoseProvider(options: { native?: PoseProvider | null; allowFixture: boolean }): Promise<PoseProvider> {
  if (options.native) {
    const caps = await options.native.capabilities();
    if (caps.stillPose.available || caps.videoPose.available) return options.native;
  }
  return options.allowFixture ? createFixturePoseProvider() : createUnavailablePoseProvider();
}
