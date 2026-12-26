import { add, camera, mid, mul, project, X } from '../../journeys/athlete/render/space';
import type { Clip, Point } from '../../journeys/athlete/contract';
import type { Group } from './libraryLayout';

type Mark = { group: Group; at: Point; /** Seen only from the front (1) or from behind (-1). */ side?: 1 | -1 };
/** How near a tap has to land, as part of the height of the figure's stage. */
const reach = 0.09;

/** The middle of each area on someone standing. Areas like the arms have a mark on each side of the body. */
function marks(clip: Clip): Mark[] {
  const { left, right, pelvis, ribcage } = clip.pose(0);
  const front = (p: Point) => add(p, mul(X, 0.1)), behind = (p: Point) => add(p, mul(X, -0.1));
  const waist = mid(pelvis, ribcage);
  return [
    { group: 'Chest', at: front(ribcage), side: 1 }, { group: 'Core', at: front(waist), side: 1 },
    { group: 'Back', at: behind(ribcage), side: -1 }, { group: 'Back', at: behind(waist), side: -1 },
    { group: 'Hips', at: behind(pelvis), side: -1 }, { group: 'Hips', at: pelvis },
    ...[left, right].flatMap((limb): Mark[] => [
      { group: 'Shoulders', at: limb.shoulder },
      { group: 'Arms', at: mid(limb.shoulder, limb.elbow) }, { group: 'Arms', at: limb.elbow }, { group: 'Arms', at: mid(limb.elbow, limb.wrist) },
      { group: 'Legs', at: mid(limb.hip, limb.knee) }, { group: 'Legs', at: limb.knee },
      { group: 'Calves', at: mid(limb.knee, limb.ankle) },
    ]),
  ];
}

/** The body area under a tap at `x`, `y` on a stage `w` by `h`, with the person turned by `turn` degrees. */
export function areaAt(clip: Clip, turn: number, x: number, y: number, w: number, h: number): Group | null {
  const view = camera(clip, w / h, turn);
  const facing = Math.sin((clip.azimuth + turn) * Math.PI / 180);
  let best: Group | null = null, near = h * reach;
  for (const { group, at, side } of marks(clip)) {
    if (side && side * facing < 0.15) continue;
    const [px, py] = project(view, at);
    const away = Math.hypot((px + 1) / 2 * w - x, (1 - py) / 2 * h - y);
    if (away < near) { near = away; best = group; }
  }
  return best;
}
