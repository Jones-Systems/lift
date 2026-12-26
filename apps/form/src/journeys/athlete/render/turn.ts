/** How the figure turns: toward the requested view, plus whatever the viewer has dragged. Degrees throughout. */
export type Turn = {
  angle: number; speed: number; held: boolean; goal: number;
  /** The view last requested by the screen, kept apart from where a drag has left the figure. */
  asked: number;
};
/** Pulling right brings the figure's far side around from the left, as if turning a stand. */
export const degreesPerPoint = 0.6;
const entrance = -52;
// Harbor settles without overshoot. Tempo swings a little past and returns.
const springs = { harbor: { pull: 22, drag: 9.6 }, tempo: { pull: 80, drag: 11 } };

export const startTurn = (goal: number, enter: boolean): Turn =>
  ({ goal, asked: goal, angle: goal + (enter ? entrance : 0), speed: 0, held: false });

/** A newly chosen view replaces an earlier drag. */
export function aim(turn: Turn, goal: number, still: boolean) {
  if (turn.asked === goal) return;
  turn.asked = goal;
  // Take the short way round.
  turn.angle = goal + ((turn.angle - goal) % 360 + 540) % 360 - 180;
  turn.goal = goal;
  if (still) { turn.angle = goal; turn.speed = 0; }
}

export function drag(turn: Turn, points: number) {
  turn.angle -= points * degreesPerPoint;
  // Where the viewer leaves the figure is where it stays.
  turn.goal = turn.angle;
  turn.speed = 0;
}

/** A flick carries on a little; it never spins on its own. */
export function release(turn: Turn, pointsPerSecond: number, still: boolean) {
  turn.held = false;
  if (!still) turn.goal = turn.angle - Math.max(-70, Math.min(70, pointsPerSecond * degreesPerPoint * 0.16));
}

/** Advances one frame and reports whether the figure is still turning. */
export function stepTurn(turn: Turn, elapsedMs: number, variant: keyof typeof springs) {
  if (turn.held) return true;
  const { pull, drag: friction } = springs[variant];
  let left = Math.min(64, Math.max(0, elapsedMs)) / 1000;
  while (left > 0) {
    const dt = Math.min(left, 0.008);
    turn.speed += ((turn.goal - turn.angle) * pull - turn.speed * friction) * dt;
    turn.angle += turn.speed * dt;
    left -= dt;
  }
  if (Math.abs(turn.goal - turn.angle) > 0.05 || Math.abs(turn.speed) > 0.5) return true;
  turn.angle = turn.goal;
  turn.speed = 0;
  return false;
}
