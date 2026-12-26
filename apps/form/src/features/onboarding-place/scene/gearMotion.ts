// How each thing arrives. Every arrival is a path through time `a` (0..1) with its own weight and habits; the same
// numbers drive the shadow, so things look as if they really touch the ground.
export type Arrival =
  | 'slide' | 'tip' | 'swing' | 'roll-drop' | 'squash' | 'rack' | 'rise' | 'toss' | 'hops' | 'step' | 'spin-roll'
  | 'stand' | 'unfold' | 'flutter' | 'set-down' | 'plump';
/** x and y in world units, turn in degrees. */
export type Pose = { x: number; y: number; turn: number; sx: number; sy: number; show: number };

/** How long each arrival takes. */
export const LASTS: Readonly<Record<Arrival, number>> = {
  slide: 760, tip: 820, swing: 1500, 'roll-drop': 1150, squash: 900, rack: 1050, rise: 820, toss: 950, hops: 900, step: 950,
  'spin-roll': 1000, stand: 1050, unfold: 760, flutter: 1500, 'set-down': 1000, plump: 760,
};
export const LEAVES = 300;

function ring(t: number, waves: number, fade: number): number {
  'worklet';
  return Math.exp(-fade * t) * Math.cos(t * waves * Math.PI * 2);
}
function part(a: number, from: number, to: number): number {
  'worklet';
  return Math.min(1, Math.max(0, (a - from) / (to - from)));
}
function out(t: number): number {
  'worklet';
  return 1 - (1 - t) ** 3;
}

/** `side` is -1 for things on the left and 1 on the right, so they come from their own side of the place. */
export function arrive(kind: Arrival, a: number, side: number): Pose {
  'worklet';
  const pose = { x: 0, y: 0, turn: 0, sx: 1, sy: 1, show: Math.min(1, a * 12) };
  if (a >= 1) return pose;
  switch (kind) {
    case 'slide': { // pushed across the floor, stops short and rocks back onto its feet
      const t = part(a, 0, 0.62);
      pose.x = side * 190 * (1 - out(t));
      pose.turn = a < 0.62 ? side * 5 * t : side * 5 * ring(part(a, 0.62, 1), 1.25, 4);
      return pose;
    }
    case 'tip': { // arrives on its end and is let down flat
      const t = part(a, 0, 0.36);
      pose.x = side * 170 * (1 - out(t));
      const f = part(a, 0.3, 0.66);
      const u = part(a, 0.66, 1);
      pose.turn = -side * (a < 0.66 ? 78 * (1 - f * f * f) : 4 * Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u));
      return pose;
    }
    case 'swing': { // dropped over the hook, swings until it is still
      const t = part(a, 0, 0.16);
      const u = part(a, 0.16, 1);
      pose.y = -70 * (1 - t * t);
      pose.turn = side * 24 * (a < 0.16 ? 1 : ring(u, 2.75, 3.6) * (1 - u ** 4));
      pose.sy = 1 + 0.12 * Math.sin(u * Math.PI * 7) * Math.exp(-6 * u);
      return pose;
    }
    case 'roll-drop': { // falls, knocks twice, then rolls a little and settles
      const fall = part(a, 0, 0.3);
      const hop = part(a, 0.3, 0.52);
      const hop2 = part(a, 0.52, 0.64);
      const roll = part(a, 0.3, 1);
      pose.y = a < 0.3 ? -250 * (1 - fall * fall) : a < 0.52 ? -26 * 4 * hop * (1 - hop) : -6 * 4 * hop2 * (1 - hop2);
      pose.x = side * -22 * (1 - out(roll)) * Math.cos(roll * 5);
      pose.turn = side * (a < 0.3 ? 16 : 16 * ring(roll, 1.6, 4.2) * (1 - roll ** 4));
      return pose;
    }
    case 'squash': { // heavy: lands, gives, stands
      const fall = part(a, 0, 0.36);
      pose.y = -240 * (1 - fall * fall);
      if (a < 0.36) { pose.sy = 1 + 0.08 * fall; pose.sx = 1 - 0.05 * fall; return pose; }
      const u = part(a, 0.36, 1);
      const give = Math.exp(-5 * u) * Math.cos(u * Math.PI * 5) * (1 - u ** 4);
      pose.sy = 1 - 0.24 * give; pose.sx = 1 + 0.18 * give;
      return pose;
    }
    case 'rack': { // comes in along the floor, hops up onto its stand and settles
      const t = part(a, 0, 0.55);
      pose.x = side * 230 * (1 - out(t));
      const hop = part(a, 0.46, 0.76);
      pose.y = -22 * 4 * hop * (1 - hop);
      const s = part(a, 0.76, 1);
      pose.turn = side * (3 * Math.sin(hop * Math.PI) + (a > 0.76 ? 2.2 * Math.sin(s * Math.PI * 3) * (1 - s) : 0));
      pose.sy = a > 0.76 ? 1 - 0.09 * Math.sin(s * Math.PI * 2) * (1 - s) : 1;
      return pose;
    }
    case 'rise': { // grows up from the floor
      const u = a - 1;
      pose.sy = Math.max(0.01, 1 + 2.4 * u * u * u + 1.4 * u * u);
      pose.sx = 0.8 + 0.2 * out(a);
      return pose;
    }
    case 'toss': { // thrown in a high arc, lands softly and puffs out
      const t = part(a, 0, 0.56);
      pose.x = side * 170 * (1 - t);
      pose.y = -150 * 4 * t * (1 - t) - 60 * (1 - t);
      pose.turn = side * -200 * (1 - t) * (1 - t);
      if (a > 0.56) {
        const s = part(a, 0.56, 1);
        const puff = ring(s, 1.5, 4.4) * (1 - s ** 4);
        pose.sy = 1 - 0.3 * puff; pose.sx = 1 + 0.18 * puff;
      }
      return pose;
    }
    case 'hops': { // trots in on its own legs
      const t = part(a, 0, 0.86);
      const h = (t * 3) % 1;
      pose.x = side * 120 * (1 - t);
      pose.y = t < 1 ? -20 * 4 * h * (1 - h) : 0;
      pose.turn = t < 1 ? side * 9 * Math.sin(t * Math.PI * 6) * (1 - t) : 0;
      return pose;
    }
    case 'step': { // tiptoes
      const t = part(a, 0, 0.92);
      const n = Math.min(3, Math.floor(t * 4));
      const h = t * 4 - n;
      pose.x = side * 84 * (1 - (n + out(h)) / 4);
      return pose;
    }
    case 'spin-roll': { // rolls along until it stops
      const t = out(part(a, 0, 0.94));
      pose.x = side * 130 * (1 - t);
      pose.turn = side * 360 * (1 - t);
      return pose;
    }
    case 'stand': { // rolls in lying down, then stands itself up
      const t = part(a, 0, 0.5);
      pose.x = side * 120 * (1 - out(t));
      const u = part(a, 0.44, 1);
      pose.turn = side * 90 * (u <= 0 ? 1 : ring(u, 0.75, 4.2) * (1 - u * u));
      return pose;
    }
    case 'unfold': {
      const u = a - 1;
      pose.sx = Math.max(0.05, 1 + 2.8 * u * u * u + 1.8 * u * u); pose.sy = 0.7 + 0.3 * out(a); pose.y = -14 * (1 - out(a));
      return pose;
    }
    case 'flutter': { // floats down onto its hook
      const t = part(a, 0, 0.55);
      const u = part(a, 0.55, 1);
      pose.y = -130 * (1 - out(t));
      pose.x = side * 26 * Math.sin(t * Math.PI * 2) * (1 - t);
      pose.turn = side * 15 * (a < 0.55 ? Math.sin(t * Math.PI * 2) * (1 - t * 0.6) : 0.4 * Math.sin(u * Math.PI * 3) * (1 - u));
      pose.sx = 1 + 0.18 * Math.sin(a * Math.PI * 5) * (1 - a);
      return pose;
    }
    case 'set-down': { // carried in carefully, no splash
      const t = part(a, 0, 0.8);
      const ease = t * t * (3 - 2 * t);
      pose.y = -46 * (1 - ease); pose.x = side * 24 * (1 - ease); pose.show = Math.min(1, a * 4);
      pose.turn = side * 3 * Math.sin(t * Math.PI * 3) * (1 - t);
      return pose;
    }
    default: { // plump
      const u = a - 1;
      const e = Math.max(0.01, 1 + 3 * u * u * u + 2 * u * u);
      pose.sx = e; pose.sy = e;
      return pose;
    }
  }
}
