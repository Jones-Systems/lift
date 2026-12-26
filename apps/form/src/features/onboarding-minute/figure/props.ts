// Furniture at true thickness, drawn once per figure and never moved.
// World units with the floor at 0: x to the right, y down, so anything standing has a negative y.
import { dot, paint, type Cut } from './tokens';

export const SEAT = 33;
/** Kitchen height for standing beside; a little lower for leaning on. */
export const COUNTER = 86;
export const LOW_COUNTER = 78;

const block = (x: number, y: number, w: number, h: number, r = 0.8): string => (
  `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`
);
/** A four-sided piece, given corner by corner. */
const piece = (...p: readonly number[]): string => `M${p[0]} ${p[1]} L${p[2]} ${p[3]} L${p[4]} ${p[5]} L${p[6]} ${p[7]} Z`;

/** A plain wooden chair, side on. `back` is the x of its backrest and `front` of the front edge; either may be on the left. */
export function chair(back: number, front: number, seat = SEAT, tall = 80): Cut[] {
  const way = front > back ? 1 : -1;
  const px = (v: number) => back + v * way, deep = Math.abs(front - back);
  const top = -seat, rake = -6;
  return [
    // The far side of the frame, in shade.
    { d: `${piece(px(4), top + 3, px(7), top + 3, px(5.4), 0, px(2.8), 0)} ${piece(px(deep - 6), top + 3, px(deep - 3), top + 3, px(deep - 2.6), 0, px(deep - 5.2), 0)}`, fill: paint.woodDeep },
    { d: block(Math.min(px(3), px(deep - 3)), -13, deep - 6, 2), fill: paint.woodDeep },
    // One post runs from the floor to the top of the back.
    { d: `M${px(-0.6)} 0 L${px(2.6)} 0 L${px(4)} ${top} L${px(rake + 3)} ${-tall} L${px(rake)} ${-tall} L${px(0.4)} ${top} Z`, fill: paint.wood },
    { d: piece(px(rake + 2), -tall + 1, px(rake + 4.4), -tall + 1, px(rake + 6.9), -tall + 25, px(rake + 4.5), -tall + 25), fill: paint.woodLight },
    { d: piece(px(deep - 3.8), top + 3, px(deep - 0.4), top + 3, px(deep), 0, px(deep - 2.8), 0), fill: paint.wood },
    { d: block(Math.min(px(2), px(deep - 2)), top + 3, deep - 4, 4.4, 0.4), fill: paint.woodDeep },
    { d: block(Math.min(px(0), px(deep + 0.6)), top, deep + 0.6, 3.4, 1), fill: paint.woodLight },
  ];
}

/** A run of plain kitchen counter: worktop, one door, a recessed plinth. */
export function counter(x: number, width: number, top = COUNTER): Cut[] {
  const inner = x + 3, w = width - 6;
  return [
    { d: block(inner + 4, -7, w - 8, 7, 0.4), fill: paint.plinth },
    { d: block(inner, -top + 4, w, top - 11, 0.6), fill: paint.cabinet },
    { d: `M${inner} ${-top + 4} H${inner + w} V${-top + 7} H${inner} Z`, fill: paint.cabinetDeep },
    { d: `M${inner + w * 0.55} ${-top + 9} V-9`, fill: paint.cabinetDeep, line: 0.9 },
    { d: `M${inner + w * 0.55 - 12} ${-top + 14} H${inner + w * 0.55 - 4}`, fill: paint.steelDeep, line: 1.3 },
    { d: block(x, -top, width, 4.6, 1), fill: paint.worktopDeep },
    { d: block(x, -top, width, 2.6, 1), fill: paint.worktop },
  ];
}

/** A length of plain wall with its skirting board. */
export function wall(x: number, height: number): Cut[] {
  return [
    { d: `M${x} 0 V${-height} H${x + 40} V0 Z`, fill: paint.wall },
    { d: `M${x} 0 V${-height} H${x + 4} V0 Z`, fill: paint.wallDeep },
    { d: `M${x - 1.2} 0 V-10 H${x + 40} V0 Z`, fill: paint.wallDeep },
  ];
}

/* ---------------- the same places at a gym, at the same heights ---------------- */

/** A firm padded box, for leaning on. */
export function box(x: number, width: number, top = LOW_COUNTER): Cut[] {
  return [
    { d: block(x, -top, width, top, 1.6), fill: paint.pad },
    { d: `M${x + width - 11} ${-top + 5} H${x + width} V-1.6 Q${x + width} 0 ${x + width - 1.6} 0 H${x + width - 11} Z`, fill: paint.padDeep },
    { d: `M${x} ${-top / 2} H${x + width}`, fill: paint.padDeep, line: 1 },
    { d: block(x, -top, width, 5, 1.6), fill: paint.padLight },
  ];
}

/** A steel rail on two posts, for a steadying hand. */
export function bar(x: number, end: number, top = COUNTER): Cut[] {
  const posts = [end - 40, end - 8];
  return [
    { d: `M${posts[0] - 9} -1.4 H${posts[1] + 7}`, fill: paint.steelDeep, line: 2.8 },
    { d: posts.map((p) => `M${p} ${-top + 2} V-2`).join(' '), fill: paint.steelDeep, line: 3.6 },
    { d: `M${x + 2} ${-top + 2} H${end - 2}`, fill: paint.steelDeep, line: 4 },
    { d: `M${x + 1.6} ${-top + 1.3} H${end - 1.6}`, fill: paint.steel, line: 2.4 },
  ];
}

/** A flat padded bench. Same seat height as the chair. */
export function gymBench(left: number, right: number, seat = SEAT): Cut[] {
  const width = right - left, legs = [left + 9, right - 9];
  return [
    { d: `M${legs[0]} ${-seat + 9} H${legs[1]}`, fill: paint.steelDeep, line: 3 },
    { d: legs.map((p) => `M${p} ${-seat + 8} V-2`).join(' '), fill: paint.steelDeep, line: 3.4 },
    { d: legs.map((p) => `M${p - 5} -1.3 H${p + 5}`).join(' '), fill: paint.steelDeep, line: 2.6 },
    { d: block(left, -seat, width, 7, 1.8), fill: paint.pad },
    { d: block(left, -seat, width, 3, 1.5), fill: paint.padLight },
  ];
}

/* ---------------- the same places outdoors, at the same heights ---------------- */

/** A park railing: slim iron bars under a flat wooden handrail. */
export function railing(x: number, width: number, top = COUNTER): Cut[] {
  const first = x + 5, last = x + width - 5, gaps = Math.round((last - first) / 9);
  const bars = Array.from({ length: gaps - 1 }, (_, i) => first + ((last - first) * (i + 1)) / gaps);
  return [
    { d: bars.map((p) => `M${p} ${-top + 11} V-10`).join(' '), fill: paint.frameLight, line: 1.5 },
    { d: `M${first} ${-top + 11} H${last} M${first} -10 H${last}`, fill: paint.frame, line: 2.2 },
    { d: `M${first} ${-top + 4} V-1.6 M${last} ${-top + 4} V-1.6`, fill: paint.frame, line: 3.4 },
    { d: block(x, -top, width, 5, 1.2), fill: paint.woodDeep },
    { d: block(x, -top, width, 2.8, 1.2), fill: paint.wood },
  ];
}

/** A slatted park bench seen from its end, on a slim iron frame. Same seat as the chair. */
export function bench(back: number, front: number, seat = SEAT, tall = 80): Cut[] {
  const way = front > back ? 1 : -1;
  const px = (v: number) => back + v * way, deep = Math.abs(front - back);
  const slat = 0.2, across = [0, 1, 2, 3].map((i) => {
    const w = (deep + 1) / (4 + 3 * slat), at = i * w * (1 + slat);
    return block(Math.min(px(at), px(at + w)), -seat, w, 3.2, 0.7);
  }).join(' ');
  const rests = [0, 1, 2].map((i) => {
    const y = -seat - 13 - i * 12, a = -0.2 - i * 2;
    return piece(px(a), y, px(a + 2.6), y, px(a + 1), y - 9.4, px(a - 1.6), y - 9.4);
  }).join(' ');
  return [
    { d: `M${px(-0.6)} ${-seat + 4.4} L${px(-3.4)} -1.4 M${px(deep - 3)} ${-seat + 4.4} L${px(deep - 1)} -1.4 M${px(-0.6)} ${-seat + 4.4} H${px(deep - 1)}`, fill: paint.frame, line: 2.8 },
    { d: `M${px(-0.6)} ${-seat + 4.4} L${px(-7.4)} ${-tall + 2}`, fill: paint.frame, line: 2.8 },
    { d: `M${px(-3.8)} ${-seat - 20} H${px(deep - 4)} V${-seat + 4}`, fill: paint.frame, line: 2.4 },
    { d: across, fill: paint.wood },
    { d: rests, fill: paint.wood },
  ];
}

/** The trunk of a tree: two hands rest on the bark. */
export function tree(x: number, height: number): Cut[] {
  const y = -height;
  return [
    { d: `M${x - 5} 0 C${x - 1} -6 ${x + 0.6} -18 ${x + 0.6} -44 C${x + 0.6} -90 ${x} -120 ${x + 1.6} ${y} H${x + 31} C${x + 31.6} -120 ${x + 31} -80 ${x + 33} -36 C${x + 34} -16 ${x + 37} -5 ${x + 42} 0 Z`, fill: paint.bark },
    { d: `M${x + 20} ${y} H${x + 31} C${x + 31.6} -120 ${x + 31} -80 ${x + 33} -36 C${x + 34} -16 ${x + 37} -5 ${x + 42} 0 H${x + 26} C${x + 21} -20 ${x + 23} -60 ${x + 21} -96 C${x + 20.4} -120 ${x + 21} -140 ${x + 20} ${y} Z`, fill: paint.barkDeep },
    { d: `M${x + 7} -30 C${x + 8} -46 ${x + 6} -56 ${x + 7} -72 M${x + 14} -84 C${x + 13} -96 ${x + 15} -104 ${x + 14} -120 M${x + 8} -126 C${x + 8.6} -136 ${x + 7.4} -142 ${x + 8} -152`, fill: paint.barkDeep, line: 1.1 },
  ];
}

/** A thin plain mat, with a flat cushion where the head rests. */
export function mat(x: number, width: number): Cut[] {
  return [
    { d: block(x, -0.4, width, 3.8, 1.6), fill: paint.matDeep },
    { d: block(x, -0.4, width, 2.2, 1.1), fill: paint.mat },
    { d: block(-35, -4, 25, 3.8, 1.5), fill: paint.cushionDeep },
    { d: block(-35, -4, 25, 2.2, 1.1), fill: paint.cushion },
  ];
}
export function shadow(x: number, width: number, y = 0): Cut[] {
  return [{ d: dot(x + width / 2, y, width / 2, 3.4), fill: paint.floor }];
}
