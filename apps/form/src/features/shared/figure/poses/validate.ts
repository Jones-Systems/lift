// Pose-set rules on top of the rig's clip validator (validateClip: shape, joint limits, timing, 3–6 key
// poses, a still key that exists, planted contacts on the floor at every key). A pose file must also be
// hand-authored, keep the balls of both feet on the mat, stay under three kilobytes, and lower more slowly
// than it rises where the movement has a lowering phase.
import { validateClip, type ExerciseClipData } from '../clip';

/** Largest pose file, in bytes of JSON source. */
export const POSE_FILE_MAX_BYTES = 3072;

/**
 * Key poses that bound each lowering phase: `high` is the top of the movement, `low` the bottom. Travel
 * from high to low (the lowering) must take longer than travel from low back to high. Moments without a
 * lowering phase (a wave, a cheer) are not listed.
 */
export const LOWERING_PHASES: Readonly<Record<string, { high: string; low: string }>> = {
  'goblet-squat': { high: 'top', low: 'bottom' },
  'floor-press': { high: 'top', low: 'bottom' },
  'one-arm-row': { high: 'pull', low: 'hang' },
  'romanian-deadlift': { high: 'top', low: 'bottom' },
  'calf-raise': { high: 'top', low: 'flat' },
  'get-up': { high: 'stand', low: 'sit' },
  'overhead-press': { high: 'top', low: 'rack' },
  'lift-from-floor': { high: 'stand', low: 'reach' },
  'sit-to-stand': { high: 'stand', low: 'seated' },
  curl: { high: 'top', low: 'down' },
};

/** Milliseconds of motion from leaving key `from` to arriving at key `to`, including holds passed on the way. */
export function phaseMs(keys: ExerciseClipData['keys'], from: string, to: string): number {
  const start = keys.findIndex((key) => key.id === from);
  const end = keys.findIndex((key) => key.id === to);
  if (start < 0 || end < 0 || start === end) return Number.NaN;
  let total = 0;
  for (let index = start; ; ) {
    total += keys[index].toNextMs;
    index = (index + 1) % keys.length;
    if (index === end) return total;
    total += keys[index].holdMs;
  }
}

/**
 * Every problem with a pose file, or an empty list. `bytes` is the file's size on disk when known (tests and
 * tooling); the app sees parsed JSON and skips that check.
 */
export function validatePoseFile(raw: unknown, bytes?: number): string[] {
  const errors = validateClip(raw);
  if (errors.length) return errors;
  const file = raw as ExerciseClipData;
  const fail = (message: string) => errors.push(`${file.id}: ${message}`);
  if (!file.source.startsWith('Hand-authored')) fail('source must start with "Hand-authored"; no third-party motion data');
  if (!file.planted.includes('nearToe') || !file.planted.includes('farToe')) fail('planted must keep both feet on the mat (nearToe and farToe)');
  if (bytes !== undefined && bytes > POSE_FILE_MAX_BYTES) fail(`file is ${bytes} bytes; the limit is ${POSE_FILE_MAX_BYTES}`);
  const lowering = LOWERING_PHASES[file.id];
  if (lowering) {
    const down = phaseMs(file.keys, lowering.high, lowering.low);
    const up = phaseMs(file.keys, lowering.low, lowering.high);
    if (!Number.isFinite(down) || !Number.isFinite(up)) fail(`lowering phase needs keys ${lowering.high} and ${lowering.low}`);
    else if (down <= up) fail(`lowering (${down} ms) must be slower than rising (${up} ms)`);
  }
  return errors;
}
