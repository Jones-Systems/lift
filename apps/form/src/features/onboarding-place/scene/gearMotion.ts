// How each thing arrives. Every arrival is a path through time `a` (0..1) with its own weight; the same numbers drive
// the shadow, so things look as if they really touch the ground. They land once, give a little, and are still.
export type Arrival =
  | 'slide' | 'tip' | 'swing' | 'lay' | 'lower' | 'rack' | 'rise' | 'cushion' | 'carry' | 'pair' | 'roll'
  | 'stand' | 'unfold' | 'drape' | 'set-down' | 'tuck';
/** x and y in world units, turn in degrees. */
export type Pose = { x: number; y: number; turn: number; sx: number; sy: number; show: number };

/** How long each arrival takes. */
export const LASTS: Readonly<Record<Arrival, number>> = {
  slide: 860, tip: 940, swing: 1500, lay: 900, lower: 980, rack: 1080, rise: 860, cushion: 760, carry: 820, pair: 900,
  roll: 1000, stand: 900, unfold: 760, drape: 1200, 'set-down': 900, tuck: 620,
};
export const LEAVES = 300;

function part(a: number, from: number, to: number): number {
  'worklet';
  return Math.min(1, Math.max(0, (a - from) / (to - from)));
}
function out(t: number): number {
  'worklet';
  return 1 - (1 - t) ** 3;
}
/** Picked up slowly, put down slowly. */
function hand(t: number): number {
  'worklet';
  return t * t * (3 - 2 * t);
}
/** One small give after landing, 0 at both ends. */
function give(t: number): number {
  'worklet';
  return Math.sin(t * Math.PI) * (1 - t);
}

/** `side` is -1 for things on the left and 1 on the right, so they come from their own side of the place. */
export function arrive(kind: Arrival, a: number, side: number): Pose {
  'worklet';
  const pose = { x: 0, y: 0, turn: 0, sx: 1, sy: 1, show: Math.min(1, a * 8) };
  if (a >= 1) return pose;
  switch (kind) {
    case 'slide': { // drawn up across the floor; its back leans on a moment longer than its feet
      const t = part(a, 0, 0.74);
      pose.x = side * 150 * (1 - out(t));
      pose.turn = side * (a < 0.74 ? 4.4 * t * (1 - t) : -1.3 * give(part(a, 0.74, 1)));
      return pose;
    }
    case 'tip': { // walked in on its end and let down by hand
      const t = part(a, 0, 0.4);
      pose.x = side * 110 * (1 - out(t));
      const f = part(a, 0.3, 0.8);
      pose.turn = side * (a < 0.8 ? 74 * (1 - hand(f)) : 0.9 * give(part(a, 0.8, 1)));
      return pose;
    }
    case 'swing': { // hung over the hook, swings until it is still
      const t = part(a, 0, 0.2);
      const u = part(a, 0.2, 1);
      pose.y = -34 * (1 - out(t));
      pose.turn = side * 11 * (a < 0.2 ? 1 : Math.exp(-3.2 * u) * Math.cos(u * Math.PI * 4) * (1 - u ** 4));
      return pose;
    }
    case 'lay': { // one end touches first, then the other
      const t = part(a, 0, 0.62);
      pose.y = -58 * (1 - hand(t));
      pose.x = side * 18 * (1 - out(t));
      pose.turn = side * (a < 0.62 ? 9 : 9 * (1 - part(a, 0.62, 0.84)) ** 2);
      return pose;
    }
    case 'lower': { // heavy: let down slowly at the end, and the floor takes the weight
      const t = part(a, 0, 0.8);
      pose.y = -92 * (1 - out(t) * 0.4 - hand(t) * 0.6);
      pose.turn = side * 2.4 * (1 - t);
      pose.show = Math.min(1, a * 5);
      return pose;
    }
    case 'rack': { // comes in level along the floor, is lifted, and rests in its stand
      const t = part(a, 0, 0.56);
      pose.x = side * 170 * (1 - out(t));
      const lift = part(a, 0.3, 0.72);
      const down = part(a, 0.72, 0.94);
      pose.y = -13 * hand(lift) * (1 - hand(down));
      pose.turn = side * 1.2 * Math.sin(lift * Math.PI);
      return pose;
    }
    case 'rise': { // built up from its base
      pose.sy = Math.max(0.01, out(a));
      return pose;
    }
    case 'cushion': { // dropped the last hand's breadth; it is soft, so it gives once
      const t = part(a, 0, 0.6);
      pose.y = -34 * (1 - t * t);
      pose.turn = side * 5 * (1 - t);
      const g = give(part(a, 0.6, 1));
      pose.sy = 1 - 0.09 * g; pose.sx = 1 + 0.05 * g;
      return pose;
    }
    case 'carry': { // carried in from the side in one low arc
      const t = hand(part(a, 0, 0.9));
      pose.x = side * 74 * (1 - t);
      pose.y = -22 * Math.sin(t * Math.PI) - 10 * (1 - t);
      pose.turn = side * 4 * Math.sin(t * Math.PI);
      return pose;
    }
    case 'pair': return pose; // each one of the pair comes on its own
    case 'roll': { // rolls along until it runs out of way
      const t = out(part(a, 0, 0.96));
      pose.x = side * 84 * (1 - t);
      pose.turn = side * 360 * (1 - t);
      return pose;
    }
    case 'stand': { // laid down first, then set upright by hand
      const u = hand(part(a, 0.1, 0.86));
      pose.x = side * 16 * (1 - u);
      pose.turn = side * 82 * (1 - u);
      return pose;
    }
    case 'unfold': { // opened out on its spot
      pose.sx = 0.35 + 0.65 * out(a); pose.y = -8 * (1 - out(a));
      return pose;
    }
    case 'drape': { // let fall over its hook, and the hem swings to rest
      const t = part(a, 0, 0.42);
      const u = part(a, 0.42, 1);
      pose.y = -40 * (1 - out(t));
      pose.turn = side * 6 * (a < 0.42 ? t : Math.exp(-2.6 * u) * Math.cos(u * Math.PI * 2.5) * (1 - u ** 3));
      return pose;
    }
    case 'set-down': { // carried in carefully, nothing spilled
      const t = hand(part(a, 0, 0.9));
      pose.y = -30 * (1 - t); pose.x = side * 16 * (1 - t); pose.show = Math.min(1, a * 4);
      return pose;
    }
    default: { // tuck: pushed gently into its place
      const t = out(a);
      pose.x = side * 14 * (1 - t); pose.sx = 0.92 + 0.08 * t; pose.show = Math.min(1, a * 4);
      return pose;
    }
  }
}
