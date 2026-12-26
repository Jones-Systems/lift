import { exerciseClips, standingClip } from '../../../features/shared/figure/exercises';
import { type CompiledClip } from '../../../features/shared/figure/clip';
import type { MoveId } from '../data/sample';

const clips: Partial<Record<MoveId, CompiledClip>> = {
  'goblet-squat': exerciseClips.squat, 'sit-to-stand': exerciseClips.squat,
  'romanian-deadlift': exerciseClips['romanian-deadlift'], 'push-up': exerciseClips['push-up'],
};
export const clipFor = (move: MoveId): CompiledClip => clips[move] ?? standingClip;
/** What the figure carries, so the picture matches the words. */
export const loadFor = (move: MoveId): 'one' | 'two' | null => move === 'goblet-squat' ? 'one'
  : move === 'romanian-deadlift' || move === 'bent-over-row' || move === 'overhead-press' ? 'two' : null;
