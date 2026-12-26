// Which moves suit a first try: gentle versions of moves already in the plan, the easiest to picture first. A part of
// the plan that is resting is never offered.
import { SLOTS, type ClipId, type Plan, type PlanMove } from '../model';

export type Tryable = Readonly<{ name: string; clip: ClipId; cues: readonly [string, string]; bare: boolean; care: string | null }>;

const ORDER: readonly ClipId[] = ['sit-to-stand', 'heel-raise', 'wall-push', 'march', 'hinge', 'band-row', 'squat', 'carry', 'row', 'floor-press'];

function gentlest(move: PlanMove): Tryable {
  const option = SLOTS[move.slot].options.filter((item) => item.tool === 'none').pop();
  return { name: option?.name ?? move.name, clip: option?.clip ?? move.clip, cues: option?.cues ?? move.cues, bare: option ? true : move.tool === 'none', care: move.care };
}

export function tryables(plan: Plan): readonly Tryable[] {
  const all = plan.moves.map(gentlest).sort((a, b) => ORDER.indexOf(a.clip) - ORDER.indexOf(b.clip));
  // Sore parts go last: there is nearly always something easier to begin with.
  return [...all.filter((move) => !move.care), ...all.filter((move) => move.care)];
}
