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

/** A piece of wall she leans into, cut away behind like the page of a pop-up book. */
export function wall(x: number, height: number, picture = true): Cut[] {
  const back = x + 47;
  const paper = [16, 25, 34].map((at) => `M${x + at} ${-height + 5} V-14`).join(' ');
  return [
    { d: `M${x} 0 V${-height + 6} Q${x} ${-height} ${x + 6} ${-height} C${x + 20} ${-height + 1.5} ${x + 34} ${-height - 1.5} ${back - 2} ${-height + 1} C${back + 2} ${-height * 0.86} ${back - 4} ${-height * 0.72} ${back} ${-height * 0.58} C${back + 3} ${-height * 0.42} ${back - 4} ${-height * 0.28} ${back} -14 V0 Z`, fill: paint.wall },
    ...(picture ? [{ d: paper, fill: paint.paper, line: 3 }] : []),
    { d: `M${x} 0 V${-height + 6} Q${x} ${-height} ${x + 6} ${-height} H${x + 7} V0 Z`, fill: paint.wallDeep },
    ...(picture ? [
      // A small picture of the sun coming up behind a hill.
      { d: `M${x + 27} ${-height + 15} L${x + 21} ${-height + 24} M${x + 27} ${-height + 15} L${x + 33} ${-height + 24}`, fill: paint.woodDeep, line: 1.2 },
      { d: block(x + 13, -height + 23, 28, 34, 3), fill: paint.wood },
      { d: block(x + 16, -height + 26, 22, 28, 1.6), fill: paint.sole },
      { d: dot(x + 27, -height + 41, 6), fill: paint.gold },
      { d: `M${x + 16} ${-height + 45} C${x + 21} ${-height + 40} ${x + 27} ${-height + 44} ${x + 38} ${-height + 42} V${-height + 52.4} Q${x + 38} ${-height + 54} ${x + 36.4} ${-height + 54} H${x + 17.6} Q${x + 16} ${-height + 54} ${x + 16} ${-height + 52.4} Z`, fill: paint.leaf },
    ] : []),
    { d: block(x - 3, -15, 52, 15, 3), fill: paint.wood },
    { d: block(x - 3, -15, 52, 4.4, 2.2), fill: paint.woodLight },
  ];
}

/* ---------------- the same places at a gym, at the same heights ---------------- */

/** A tall padded box, for leaning on. */
export function box(x: number, width: number, top = LOW_COUNTER): Cut[] {
  return [
    { d: block(x + 2, -top + 6, width - 4, top - 6, 5), fill: paint.pad },
    { d: `M${x + width - 13} ${-top + 8} H${x + width - 2} V-5 Q${x + width - 2} 0 ${x + width - 7} 0 H${x + width - 13} Z`, fill: paint.padDeep },
    // Stacked foam blocks: two soft seams.
    { d: `M${x + 4} ${-top * 0.56} H${x + width - 14} M${x + 4} ${-top * 0.28} H${x + width - 14}`, fill: paint.padDeep, line: 1.6 },
    { d: `M${x + 5} ${-top * 0.56 + 2.2} H${x + width - 15} M${x + 5} ${-top * 0.28 + 2.2} H${x + width - 15}`, fill: paint.padLight, line: 1.2 },
    { d: block(x, -top, width, 12, 5), fill: paint.pad },
    { d: block(x + 1.6, -top, width - 3.2, 6, 3), fill: paint.padLight },
  ];
}

/** A steel bar fixed across two uprights, for a steadying hand. */
export function bar(x: number, end: number, top = COUNTER): Cut[] {
  const posts = [end - 42, end - 9];
  return [
    { d: `M${posts[0]} -20 H${posts[1]}`, fill: paint.steelDeep, line: 4.4 },
    { d: posts.map((p) => `M${p} ${-top - 26} V-4`).join(' '), fill: paint.padDeep, line: 7 },
    { d: posts.map((p) => [-14, 12, 26, 40].map((down) => `M${p} ${-top + down} v0.1`).join(' ')).join(' '), fill: paint.padLight, line: 2.2 },
    { d: `M${posts[0] - 9} -2.6 H${posts[1] + 9}`, fill: paint.padDeep, line: 5.2 },
    { d: `M${x + 3.4} ${-top + 3.4} H${end - 3.4}`, fill: paint.steelDeep, line: 6.8 },
    { d: `M${x + 3.4} ${-top + 2.3} H${end - 3.4}`, fill: paint.steel, line: 4 },
    { d: posts.map((p) => `M${p - 5} ${-top + 8.6} H${p + 5}`).join(' '), fill: paint.pad, line: 4.4 },
  ];
}

/** A flat padded bench. Same seat height as the chair. */
export function gymBench(left: number, right: number, seat = SEAT): Cut[] {
  const width = right - left, legs = [left + 11, right - 10];
  return [
    { d: `M${legs[0]} -13 H${legs[1]}`, fill: paint.steelDeep, line: 3.6 },
    { d: legs.map((p) => `M${p} ${-seat + 9} V-3`).join(' '), fill: paint.steelDeep, line: 5.4 },
    { d: legs.map((p) => `M${p - 6} -2.4 H${p + 6}`).join(' '), fill: paint.padDeep, line: 4.8 },
    { d: block(left, -seat, width, 11, 4.6), fill: paint.pad },
    { d: block(left + 1.6, -seat, width - 3.2, 5.4, 2.7), fill: paint.padLight },
  ];
}

/* ---------------- the same places outdoors, at the same heights ---------------- */

const tuft = (x: number, tall = 9): string => `M${x - 4} 0 Q${x - 5} ${-tall * 0.5} ${x - 8} ${-tall * 0.7} M${x} 0 V${-tall} M${x + 4} 0 Q${x + 4.6} ${-tall * 0.5} ${x + 7.4} ${-tall * 0.76}`;

/** A park railing: iron bars under a broad wooden handrail. A water bottle stands where the mug would. */
export function railing(x: number, width: number, bottle: number, top = COUNTER): Cut[] {
  const first = x + 8, last = x + width - 9, gaps = Math.round((last - first) / 11.5);
  const bars = Array.from({ length: gaps - 1 }, (_, i) => first + ((last - first) * (i + 1)) / gaps);
  return [
    { d: bars.map((p) => `M${p} ${-top + 14} V-13`).join(' '), fill: paint.frameLight, line: 3 },
    { d: `M${first} ${-top + 15} H${last} M${first} -13 H${last}`, fill: paint.frame, line: 4 },
    { d: `M${first} ${-top + 6} V-2 M${last} ${-top + 6} V-2`, fill: paint.frame, line: 6.4 },
    { d: `M${first - 4} -1.6 H${first + 4} M${last - 4} -1.6 H${last + 4}`, fill: paint.frame, line: 4 },
    { d: block(x, -top, width, 9.4, 4.6), fill: paint.wood },
    { d: block(x + 2, -top, width - 4, 4.4, 2.2), fill: paint.woodLight },
    { d: tuft(last - 11, 11), fill: paint.leafDeep, line: 2.6 },
    { d: tuft(first + 11, 7), fill: paint.leaf, line: 2.6 },
    { d: block(bottle - 2.4, -top - 20.4, 4.8, 5, 1.4), fill: paint.shoeDeep },
    { d: `M${bottle - 3.4} ${-top - 16} H${bottle + 3.4} Q${bottle + 5} ${-top - 14.6} ${bottle + 5} ${-top - 12} V${-top - 2.4} Q${bottle + 5} ${-top} ${bottle + 2.8} ${-top} H${bottle - 2.8} Q${bottle - 5} ${-top} ${bottle - 5} ${-top - 2.4} V${-top - 12} Q${bottle - 5} ${-top - 14.6} ${bottle - 3.4} ${-top - 16} Z`, fill: paint.shoe },
    { d: `M${bottle - 5} ${-top - 9.4} H${bottle + 5} V${-top - 4.6} H${bottle - 5} Z`, fill: paint.sole },
  ];
}

/** A park bench from its end: slats across an iron frame that curls into an armrest. Same seat as the chair. */
export function bench(back: number, front: number, seat = SEAT, tall = 84): Cut[] {
  const way = front > back ? 1 : -1;
  const px = (v: number) => back + v * way, deep = Math.abs(front - back);
  const slat = (x: number, y: number, x2: number, y2: number) => `M${px(x)} ${y} L${px(x2)} ${y2}`;
  const slats = [0.12, 0.38, 0.64, 0.9].map((f) => slat(deep * f - 2.4, -seat + 2.4, deep * f + 2.4, -seat + 2.4)).join(' ');
  const rests = [0, 1, 2].map((i) => slat(-1.6 - i * 3, -seat - 13 - i * 13.5, -3 - i * 3, -seat - 20.5 - i * 13.5)).join(' ');
  return [
    { d: `M${px(3)} ${-seat + 5} C${px(4)} -18 ${px(-2)} -10 ${px(-5)} -2 M${px(deep - 5)} ${-seat + 5} C${px(deep - 8)} -20 ${px(deep - 1)} -12 ${px(deep + 1)} -2`, fill: paint.frame, line: 5 },
    { d: `M${px(5)} -20 Q${px(deep / 2)} -10 ${px(deep - 7)} -20`, fill: paint.frame, line: 3.4 },
    { d: `M${px(3)} ${-seat + 5} C${px(1)} ${-seat - 14} ${px(-3)} ${-tall + 18} ${px(-8)} ${-tall + 5}`, fill: paint.frame, line: 4.6 },
    { d: `M${px(-1)} ${-seat - 22} C${px(12)} ${-seat - 27} ${px(deep - 6)} ${-seat - 25} ${px(deep - 3)} ${-seat - 20} C${px(deep - 1)} ${-seat - 15} ${px(deep - 8)} ${-seat - 14} ${px(deep - 8)} ${-seat - 18}`, fill: paint.frame, line: 4 },
    { d: `M${px(2)} ${-seat + 6.4} H${px(deep - 2)}`, fill: paint.frame, line: 4 },
    { d: slats, fill: paint.wood, line: 5 },
    { d: [0.12, 0.38, 0.64, 0.9].map((f) => slat(deep * f - 2.2, -seat + 1.3, deep * f + 2.2, -seat + 1.3)).join(' '), fill: paint.woodLight, line: 2.4 },
    { d: rests, fill: paint.wood, line: 6.4 },
    { d: [0, 1, 2].map((i) => slat(-0.4 - i * 3, -seat - 14 - i * 13.5, -1.6 - i * 3, -seat - 19.5 - i * 13.5)).join(' '), fill: paint.woodLight, line: 2.6 },
    { d: tuft(px(-6), 10), fill: paint.leafDeep, line: 2.6 },
    { d: tuft(px(deep * 0.45), 7), fill: paint.leaf, line: 2.6 },
  ];
}

/** A big old tree, with room for two hands on the bark. */
export function tree(x: number, height: number): Cut[] {
  const y = -height;
  return [
    { d: `${dot(x + 6, y + 31, 12.6, 11)} ${dot(x + 35, y + 36, 14.4, 14)} ${dot(x + 9, y + 19, 17, 16)} ${dot(x + 30, y + 19, 19, 18)}`, fill: paint.leafDeep },
    { d: `M${x - 6} 0 C${x - 1} -8 ${x + 1} -24 ${x + 0.6} -60 C${x} -92 ${x - 0.4} -112 ${x + 1} -128 L${x + 1} ${y + 30} H${x + 33} V-124 C${x + 32} -100 ${x + 32} -60 ${x + 35} -30 C${x + 37} -14 ${x + 40} -6 ${x + 45} 0 Z`, fill: paint.wood },
    { d: `M${x + 25} -126 C${x + 23} -96 ${x + 24} -56 ${x + 27} -30 C${x + 29} -14 ${x + 32} -5 ${x + 36} 0 H${x + 45} C${x + 40} -6 ${x + 37} -14 ${x + 35} -30 C${x + 32} -60 ${x + 32} -100 ${x + 33} -126 Z`, fill: paint.woodDeep },
    { d: `M${x + 7} -40 C${x + 8} -54 ${x + 6} -62 ${x + 7.4} -76 M${x + 15} -14 C${x + 16} -26 ${x + 15} -32 ${x + 16.6} -44 M${x + 17} -96 C${x + 16} -106 ${x + 18} -112 ${x + 17} -122`, fill: paint.woodLight, line: 2.6 },
    { d: dot(x + 17, -70, 3.8, 5.4), fill: paint.woodDeep },
    { d: `${dot(x + 6, y + 28, 10.6, 9.4)} ${dot(x + 20, y + 30, 12, 10)} ${dot(x + 34, y + 31, 13, 11.6)} ${dot(x + 9, y + 17, 14.6, 13.4)} ${dot(x + 28, y + 16, 17, 15)}`, fill: paint.leaf },
    { d: `M${x} ${y + 13} Q${x + 4} ${y + 6.6} ${x + 11} ${y + 7} M${x + 24} ${y + 8} Q${x + 31} ${y + 5} ${x + 37} ${y + 11} M${x + 6} ${y + 31} Q${x + 11} ${y + 27} ${x + 17} ${y + 28.6}`, fill: paint.leafLight, line: 2.6 },
    { d: tuft(x - 11, 9), fill: paint.leafDeep, line: 2.6 },
    { d: tuft(x + 18, 8), fill: paint.leaf, line: 2.6 },
  ];
}

/** A mat, with a folded towel where her head rests. */
export function mat(x: number, width: number): Cut[] {
  return [
    { d: block(x, -0.6, width, 6.6, 3.3), fill: paint.matDeep },
    { d: block(x, -0.6, width, 3.8, 1.9), fill: paint.mat },
    { d: block(-37, -4.4, 27, 4.4, 2.1), fill: paint.soleDeep },
    { d: block(-37, -4.4, 27, 2.2, 1.1), fill: paint.sole },
  ];
}
export function shadow(x: number, width: number, y = 0): Cut[] {
  return [{ d: dot(x + width / 2, y, width / 2, 4.6), fill: paint.floor }];
}
