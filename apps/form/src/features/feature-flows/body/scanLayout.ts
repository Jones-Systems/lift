// Where things stand and how they are seen. The camera of the 3D body has no perspective, so a place in metres falls on an
// exact point of the screen (`onScreen`), and a view can be fitted round any set of places (`fitView`). Metres: x is to the
// body's left, y up from the floor, z the way the body faces. The phone stands to the body's right.
import { FRONT_TURNED, MID_FOOT, SIDE } from './figure/views';
import type { FigureView, Solid } from './figure/types';
import { scan } from './scan.tokens';

export type Box = Readonly<{ x: number; y: number; width: number; height: number }>;
export type Place = readonly [number, number, number];
export type Spot = readonly [number, number];

/** Over a saved picture, which has no floor, `slant` says how far a metre towards the viewer goes left and down. */
export type Look = FigureView & Readonly<{ slant?: Spot }>;
const axes = ({ yaw, pitch, slant }: Pick<Look, 'yaw' | 'pitch' | 'slant'>) => (slant ? { right: [slant[0], 0, 1], up: [slant[1], 1, 0] } : {
  right: [Math.cos(yaw), 0, -Math.sin(yaw)], up: [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)],
});
const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The point of the screen where a place in the room is drawn. */
export function onScreen(view: Look, place: Place): Spot {
  const { right, up } = axes(view), from = place.map((value, i) => value - view.focus[i]);
  return [view.x + view.perMetre * dot(right, from), view.y - view.perMetre * dot(up, from)];
}

/** The largest view from this angle that holds every place inside the box, never closer than `closest` points a metre. */
export function fitView(box: Box, yaw: number, pitch: number, places: readonly Place[], focus: Place, closest = 330, slant?: Spot): Look {
  const { right, up } = axes({ yaw, pitch, slant });
  const across = places.map((p) => dot(right, p) - dot(right, focus)), high = places.map((p) => dot(up, p) - dot(up, focus));
  const [left, end, low, top] = [Math.min(...across), Math.max(...across), Math.min(...high), Math.max(...high)];
  const perMetre = Math.max(20, Math.min(closest, box.width / (end - left), box.height / (top - low)));
  return { yaw, pitch, slant, perMetre, focus, x: box.x + box.width / 2 - ((left + end) / 2) * perMetre, y: box.y + box.height / 2 + ((low + top) / 2) * perMetre };
}

/* ---------------- setting up the phone ---------------- */

const HIP = 0.89, LOW = 0.6, NEAR = 1.35, STEP = 0.8, AWAY = STEP * 3;
/** Where the phone stands: how far to the side, and how high its middle is. One for each tip. */
export type PhoneAt = Readonly<{ away: number; high: number }>;
/** Half the height and width of the phone, and of the stand's foot. */
export const PHONE = { tall: 0.135, wide: 0.07, foot: 0.12 } as const;
export const PHONE_AT: readonly PhoneAt[] = [{ away: NEAR, high: LOW }, { away: NEAR, high: HIP }, { away: AWAY, high: HIP }];

/** A phone on a slim stand. Its screen faces the body; from behind it shows its back and the lens. */
export function phoneOnStand({ away, high }: PhoneAt): Solid[] {
  const { rim, back, face, lens, stand } = scan.color, x = -away;
  return [
    { kind: 'rod', at: [x, 0.008, 0], size: [0.008, PHONE.foot, PHONE.foot], dir: [0, 1, 0], color: stand },
    { kind: 'rod', at: [x, high / 2 - 0.06, 0], size: [high / 2 - 0.06, 0.012, 0.012], dir: [0, 1, 0], color: stand },
    { kind: 'box', at: [x, high, 0], size: [0.012, PHONE.tall, PHONE.wide], color: rim },
    { kind: 'box', at: [x - 0.012, high, 0], size: [0.002, 0.126, 0.062], color: back },
    { kind: 'box', at: [x + 0.012, high, 0], size: [0.002, 0.126, 0.062], color: face, flat: 0.75 },
    { kind: 'rod', at: [x - 0.015, high + 0.092, -0.03], size: [0.004, 0.017, 0.017], color: lens },
  ];
}

const BODY: readonly Place[] = [[-0.34, 0, 0.1], [0.34, 0, 0.1], [0, 1.78, 0], [-0.3, 1.45, 0], [0.3, 1.45, 0]];
const standing = ({ away, high }: PhoneAt): readonly Place[] => [[-away - 0.1, 0, 0], [-away - 0.06, high + 0.2, 0]];

const FROM_SIDE: readonly Place[] = [[0, 0, -0.22], [0, 0, 1.12], [0, 1.78, 0]], SLANT: Spot = [0.56, 0.26];

/** The angle that explains each tip: from chest height in front, level, and from behind the phone. Without the live body each is the saved picture that agrees with the words. */
export function guideView(box: Box, tip: number, live: boolean): Look {
  const phone = standing(PHONE_AT[tip]), middle: Place = [0, 0.9, 0];
  if (!live) return tip === 0 ? fitView(box, SIDE, 0, [...FROM_SIDE, ...phone], [0, 0.9, MID_FOOT], 330, SLANT) : fitView(box, FRONT_TURNED, 0.03, [...BODY, ...phone], middle);
  if (tip === 0) return fitView(box, -0.7, 0.2, [...BODY, ...phone, [0, 0, 1.12]], middle);
  if (tip === 1) return fitView(box, 0.34, 0, [...BODY, ...phone], middle);
  return fitView(box, -1.02, 0.24, [...BODY, ...phone, [-AWAY - 0.1, 0, 0.2]], middle);
}

/** Lines over the picture, in metres. */
export const GUIDE = {
  faces: [[0, 0, 0.36], [0, 0, 1.1]] as readonly Place[], beside: [[-0.24, 0, 0.02], [-NEAR + 0.13, 0, 0.02]] as readonly Place[],
  level: [[-NEAR + 0.03, HIP, 0], [-0.2, HIP, 0]] as readonly Place[],
  steps: [0, 1, 2, 3].map((n): Place => [n ? -STEP * n + (n === 3 ? 0.13 : 0) : -0.22, 0, 0.02]), across: 0.1, beyond: 0.3,
  sees: [[-AWAY + 0.03, HIP, 0], [0, 1.74, 0.13], [0, 0, 0.16]] as readonly Place[],
};

/* ---------------- the filming screens ---------------- */

/** All that a body with a bar on its back takes up from the side, standing and at the bottom. */
const TOP = 1.76, LIFT: readonly Place[] = [[0, 0, -0.31], [0, 0, 0.36], [0, TOP, 0]];
const HIPS: Place = [0, HIP, 0.025];

/** How the filming screens share their middle: the checks or the count on the left, the body in its marks on the right. */
export function setLayout(box: Box, gutter: number, width: number) {
  const { pad, landFrom } = scan.mark, air = pad + (box.height * (landFrom - 1)) / 2, most = width - gutter * 2 - scan.side.least - scan.side.gap - pad * 2;
  const place: Box = { x: width - gutter - pad - most, y: box.y + air, width: most, height: box.height - air * 2 };
  const view = fitView(place, SIDE, 0.015, LIFT, HIPS), tall = TOP * view.perMetre + pad * 2, wide = 0.67 * view.perMetre + pad * 2;
  // The marks hug the body and stand at the right edge, so that the count has all the room that is left.
  const marks: Box = { x: width - gutter - wide, y: box.y + (box.height - tall) / 2, width: wide, height: tall };
  const body = fitView({ x: marks.x + pad, y: marks.y + pad, width: wide - pad * 2, height: tall - pad * 2 }, SIDE, 0.015, LIFT, HIPS);
  return { view: body, marks, side: { x: gutter, y: marks.y, width: marks.x - gutter - scan.side.gap, height: tall } };
}
/** The same place seen when someone stands nearer the phone, or is turned towards it. Nearer, it is the feet that leave the picture. */
export const shotOf = (view: FigureView, nearer: number, turn: number): FigureView => ({ ...view, perMetre: view.perMetre * nearer, y: view.y + view.perMetre * (nearer - 1) * (TOP - HIP), yaw: SIDE + turn });

/** A saved picture stands on the middle of the feet; this puts that spot where the live body has it. */
export const stillView = (view: Look): Look => ({ ...view, x: onScreen(view, [0, 0, MID_FOOT])[0], focus: [view.focus[0], view.focus[1], MID_FOOT] });

/** Four corners, as in a camera. */
export function cornerPath({ x, y, width: w, height: h }: Box): string {
  const { corner: c, bend: b } = scan.mark, r = x + w, l = y + h;
  return `M${x} ${y + c} V${y + b} Q${x} ${y} ${x + b} ${y} H${x + c} M${r - c} ${y} H${r - b} Q${r} ${y} ${r} ${y + b} V${y + c} M${r} ${l - c} V${l - b} Q${r} ${l} ${r - b} ${l} H${r - c} M${x + c} ${l} H${x + b} Q${x} ${l} ${x} ${l - b} V${l - c}`;
}

/** Standing at ease after the set, turned a little towards you. */
export const easeView = (box: Box) => fitView(box, FRONT_TURNED, 0.03, BODY, [0, 0.9, 0.03]);
