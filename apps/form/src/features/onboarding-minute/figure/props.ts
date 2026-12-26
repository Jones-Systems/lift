// Furniture from the same kitchen as the kettle. Drawn once per figure and never moved.
// World units with the floor at 0: x to the right, y down, so anything standing has a negative y.
import { dot, paint, type Cut } from './tokens';

export const SEAT = 33;
/** Kitchen height for standing beside; a little lower for leaning on. */
export const COUNTER = 86;
export const LOW_COUNTER = 78;
/** The mug's rim above the counter. */
export const MUG = 16;

const block = (x: number, y: number, w: number, h: number, r: number): string => (
  `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`
);

/** A sturdy chair, side on. `back` is the x of its backrest and `front` of the front edge; either may be on the left. */
export function chair(back: number, front: number, seat = SEAT, tall = 82): Cut[] {
  const way = front > back ? 1 : -1;
  const left = Math.min(back, front), width = Math.abs(front - back);
  const post = back + 3 * way;
  return [
    // Far legs and rail, in shade.
    { d: `M${back + 9 * way} ${-seat + 3} L${back + 7 * way} -2 M${front - 9 * way} ${-seat + 3} L${front - 8 * way} -2`, fill: paint.woodDeep, line: 4.6 },
    { d: `M${post} -13 L${front - 4 * way} -13`, fill: paint.woodDeep, line: 3.6 },
    // Backrest, leaning away.
    { d: `M${post} ${-seat} C${post - way} ${-seat - 18} ${post - 3 * way} ${-tall + 16} ${post - 6 * way} ${-tall + 4}`, fill: paint.wood, line: 6 },
    { d: `M${post - 3.6 * way} ${-tall + 20} L${post - 6.2 * way} ${-tall + 4}`, fill: paint.woodLight, line: 9 },
    { d: `M${post} ${-seat + 2} L${back} -2.6 M${front - 4 * way} ${-seat + 2} L${front - way} -2.6`, fill: paint.wood, line: 5.2 },
    { d: block(left, -seat, width, 7, 3.4), fill: paint.wood },
    { d: block(left + 2, -seat - 0.4, width - 4, 3.6, 1.8), fill: paint.woodLight },
  ];
}

/** An island of kitchen counter. The blue mug waits at the far end when there is room for it. */
export function counter(x: number, width: number, mug?: number, top = COUNTER): Cut[] {
  const inner = x + 6, w = width - 12, door = Math.min(w - 10, 40);
  const cuts: Cut[] = [
    { d: block(inner + 3, -8, w - 6, 8, 2), fill: paint.woodDeep },
    { d: block(inner, -top + 4, w, top - 10, 5), fill: paint.cabinet },
    { d: `M${inner} ${-top + 4} H${inner + w} V${-top + 13} C${inner + w * 0.7} ${-top + 15.5} ${inner + w * 0.3} ${-top + 15.5} ${inner} ${-top + 13} Z`, fill: paint.cabinetDeep },
    { d: block(inner + 5, -top + 21, door, top - 34, 6), fill: paint.cabinetDeep },
    { d: block(inner + 5, -top + 21, door, top - 36, 6), fill: paint.cabinet },
    { d: dot(inner + 12, -top + 36, 2.8), fill: paint.shoe },
    { d: block(x, -top, width, 8, 4), fill: paint.wood },
    { d: block(x + 2, -top, width - 4, 3.8, 1.9), fill: paint.woodLight },
  ];
  if (mug !== undefined) {
    cuts.unshift({ d: `M${mug + 7} ${-top - 13} C${mug + 15} ${-top - 14.5} ${mug + 15} ${-top - 4} ${mug + 6.6} ${-top - 4.6}`, fill: paint.shoeDeep, line: 3 },
      { d: `M${mug - 8} ${-top - 16.4} H${mug + 8} L${mug + 7} ${-top - 2} Q${mug + 6.8} ${-top + 1} ${mug + 4} ${-top + 1} H${mug - 4} Q${mug - 6.8} ${-top + 1} ${mug - 7} ${-top - 2} Z`, fill: paint.mug },
      { d: `M${mug - 4.6} ${-top - 12} L${mug - 4.2} ${-top - 4.6}`, fill: paint.ironLight, line: 2.2 });
  }
  return cuts;
}

/** A piece of wall seen along its face, cut away behind like the page of a pop-up book. */
export function wall(x: number, height: number): Cut[] {
  const back = x + 30;
  return [
    { d: `M${x} 0 V${-height + 7} Q${x} ${-height} ${x + 7} ${-height} C${x + 16} ${-height - 1} ${back} ${-height + 2} ${back + 1} ${-height + 12} C${back - 4} ${-height * 0.72} ${back + 5} ${-height * 0.5} ${back} ${-height * 0.28} C${back - 2} -18 ${back + 2} -8 ${back} 0 Z`, fill: paint.wall },
    { d: `M${x} 0 V${-height + 7} Q${x} ${-height} ${x + 7} ${-height} V0 Z`, fill: paint.wallDeep },
    { d: `M${x + 14} -44 H${x + 20} M${x + 15} -96 H${x + 22} M${x + 13} -140 H${x + 19}`, fill: paint.wallDeep, line: 2.2 },
    { d: block(x - 3, -13, 34, 13, 3), fill: paint.wood },
    { d: block(x - 3, -13, 34, 4, 2), fill: paint.woodLight },
  ];
}

export function mat(x: number, width: number): Cut[] {
  return [
    { d: block(x, -0.6, width, 6.6, 3.3), fill: paint.matDeep },
    { d: block(x, -0.6, width, 3.8, 1.9), fill: paint.mat },
  ];
}
export function shadow(x: number, width: number, y = 0): Cut[] {
  return [{ d: dot(x + width / 2, y, width / 2, 4.6), fill: paint.floor }];
}
