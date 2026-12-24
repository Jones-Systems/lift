// The pose set: one small hand-authored JSON file per public sample movement and per onboarding moment, in
// the same clip shape as figure/exercises (clip.ts owns that shape). A screen names a pose key, a catalog
// exercise id or a movement pattern; clipForFigure resolves it to a clip, and anything without a valid file
// draws the standing figure, never a mismatched movement.
import { FIGURE_MOVEMENTS, compileClip, type CompiledClip, type FigureMovement } from '../clip';
import { clipForMovement, standingClip } from '../exercises';
import calfRaise from './calf-raise.json';
import cheer from './cheer.json';
import curl from './curl.json';
import floorPress from './floor-press.json';
import getUp from './get-up.json';
import gobletSquat from './goblet-squat.json';
import liftFromFloor from './lift-from-floor.json';
import oneArmRow from './one-arm-row.json';
import overheadPress from './overhead-press.json';
import romanianDeadlift from './romanian-deadlift.json';
import sitToStand from './sit-to-stand.json';
import wave from './wave.json';
import { validatePoseFile } from './validate';

/** The five public sample movements, then the onboarding moments. Each key is its file's name and `id`. */
export const POSE_KEYS = [
  'goblet-squat', 'floor-press', 'one-arm-row', 'romanian-deadlift', 'calf-raise',
  'wave', 'cheer', 'get-up', 'overhead-press', 'lift-from-floor', 'sit-to-stand', 'curl',
] as const;
export type PoseKey = (typeof POSE_KEYS)[number];

/** Catalog exercise ids whose pose file has another name. */
export const POSE_ALIASES = {
  'supported-row': 'one-arm-row',
  'dumbbell-hinge': 'romanian-deadlift',
} as const satisfies Record<string, PoseKey>;
export type PoseAlias = keyof typeof POSE_ALIASES;

/** Everything a figure can be asked to draw: a pose key, a catalog alias, or a landed movement pattern. */
export type FigureKey = PoseKey | PoseAlias | FigureMovement;

/** Raw pose files by key, for validation tests and tooling. */
export const poseFiles: Readonly<Record<PoseKey, unknown>> = {
  'goblet-squat': gobletSquat,
  'floor-press': floorPress,
  'one-arm-row': oneArmRow,
  'romanian-deadlift': romanianDeadlift,
  'calf-raise': calfRaise,
  wave,
  cheer,
  'get-up': getUp,
  'overhead-press': overheadPress,
  'lift-from-floor': liftFromFloor,
  'sit-to-stand': sitToStand,
  curl,
};

const own = (record: object, key: string) => Object.prototype.hasOwnProperty.call(record, key);

/**
 * Compiles the files that pass the pose validator, keyed by file key. A file that fails, or whose `id` is not
 * its key, is left out, so its movement draws the standing figure rather than a broken one.
 */
export function buildPoseClips(files: Readonly<Record<string, unknown>>): Readonly<Record<string, CompiledClip>> {
  const clips: Record<string, CompiledClip> = {};
  for (const [key, file] of Object.entries(files)) {
    if (validatePoseFile(file).length || (file as { id?: unknown }).id !== key) continue;
    clips[key] = compileClip(file);
  }
  return clips;
}

export const poseClips: Readonly<Record<string, CompiledClip>> = buildPoseClips(poseFiles);

/** The pose key for a catalog exercise id, a pose key, or a display-style name ("Goblet squat"); else null. */
export function poseKeyFor(id: string | null | undefined): PoseKey | null {
  if (!id) return null;
  const key = id.trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (own(POSE_ALIASES, key)) return POSE_ALIASES[key as PoseAlias];
  return (POSE_KEYS as readonly string[]).includes(key) ? (key as PoseKey) : null;
}

/**
 * The clip a figure draws: the pose file for a pose key or catalog alias, else the landed clip for a movement
 * pattern (which is standing where no exercise clip exists), else standing.
 */
export function clipForFigure(movement: string, clips: Readonly<Record<string, CompiledClip>> = poseClips): CompiledClip {
  const key = poseKeyFor(movement);
  if (key) return own(clips, key) ? clips[key] : standingClip;
  return (FIGURE_MOVEMENTS as readonly string[]).includes(movement) ? clipForMovement(movement as FigureMovement) : standingClip;
}
