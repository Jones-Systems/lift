// Which moves suit a first try: the bodyweight versions of moves already in the plan, the easiest to picture first.
// They come from the plan's own rules, so a resting part, a sore area or a missing chair is respected here too.
import { buildPlan, type Answers, type ClipId, type PlanMove } from '../model';

const ORDER: readonly ClipId[] = ['sit-to-stand', 'heel-raise', 'wall-push', 'march', 'hinge', 'squat', 'band-row', 'carry', 'row', 'floor-press'];
const rank = (move: PlanMove) => ORDER.indexOf(move.clip);

export function tryables(a: Answers): readonly PlanMove[] {
  const all = buildPlan(a).moves.map((move) => {
    const versions = Array.from({ length: move.swapCount }, (_, i) => buildPlan({ ...a, swaps: { ...a.swaps, [move.slot]: i } }).moves.find((item) => item.slot === move.slot) ?? move);
    return [...versions.filter((item) => item.tool === 'none').sort((x, y) => rank(x) - rank(y)), move][0];
  }).sort((x, y) => rank(x) - rank(y));
  // Sore parts go last: there is nearly always something easier to begin with.
  return [...all.filter((move) => !move.care), ...all.filter((move) => move.care)];
}
