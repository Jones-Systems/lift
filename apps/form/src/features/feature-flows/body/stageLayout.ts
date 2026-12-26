// Review-stage overlays: where the readings sit on the picture. The stage is drawn in its own units (320 wide)
// but is shown at whatever width the column allows, so a callout sized in stage units would shrink with it.
// Here every reading is sized in screen points (`flow.stage.*Pt`) and converted with the stage's measured
// `unitsPerPt`, so a "98°" is the same crisp size on a 288 pt stage and a 350 pt one, and its pill is placed from
// that size: never clipped by the edge, never over another reading, always a fixed gap clear of its joint.
//
// The stage may show only a part of its 320 × 240 box (`StageView`), cropped around the figure so that it is drawn
// larger; readings are then kept inside that part. Without a view the whole box is shown.
//
// Pure: the same rep, moment and scale always give the same layout. `FormStage` only draws what this returns.
import { RIG_PARTS } from '../../shared/figure/rig';
import { flow } from '../tokens';
import {
  CM_PER_UNIT, hipAgainstKnee, REP_PART_LABEL, REVIEW_LINE_X, repMoment, repSeconds, type Lens, type Point, type RepReview, type ReviewFrame,
} from './reviewModel';

const S = flow.stage;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** A rectangle in stage units: top-left corner and size. */
export type Box = Readonly<{ x: number; y: number; w: number; h: number }>;

/** The part of the stage box that is shown, in stage units. */
export type StageView = Readonly<{ x: number; y: number; width: number; height: number }>;
const WHOLE_BOX: StageView = { x: 0, y: 0, width: S.boxWidth, height: S.boxHeight };

export type StageOptions = Readonly<{
  view?: StageView;
  /** Lay out the readings of one lens only, so nothing makes room for a reading that is not drawn. */
  lens?: Lens;
  /** Reading size in points, when a larger stage can carry a larger one. */
  textPt?: number;
}>;

/** One reading on the stage: its words, its pill, and the text size (stage units) that the pill was cut for. */
export type Pill = Readonly<{ text: string; box: Box; size: number }>;

export type Dimension = Readonly<{
  /** The measured line: from the mid-foot line to the bar, at height `y`. */
  x1: number; x2: number; y: number;
  /** The short line from the bar's plate up to the dimension, so it reads as measuring the bar. */
  witness: Readonly<{ x: number; y1: number; y2: number }>;
  pill: Pill;
}>;

export type StageOverlays = Readonly<{
  /** Stroke width of a pill's outline: one point. */
  stroke: number;
  /** The angle arcs at the knee and hip, as SVG path data in rig units (the same space as the figure). */
  arcs: Readonly<{ knee: string; hip: string }>;
  knee: Pill;
  hip: Pill;
  /** The moment of the rep (top left) and the hip against the knee line (bottom right). `lead` is the room kept for the badge's dot. */
  phase: Pill & Readonly<{ lead: number }>;
  depth: Pill;
  /** The live drift dimension; null while the bar is on the line. */
  drift: Dimension | null;
}>;

const NARROW = new Set(' .,·:;\'’|!il°');
const WIDE = new Set('%mwMW');

/** Width of `text` in ems of its own size. */
export function textEm(text: string): number {
  let em = 0;
  for (const char of text) em += NARROW.has(char) ? S.narrowEm : WIDE.has(char) ? S.wideEm : S.charEm;
  return em;
}

/** The pill that holds `text` at `size` (stage units), centred on `center`; `lead` ems are kept ahead of the text. */
export function pillBox(center: Point, text: string, size: number, lead = 0): Box {
  const w = (textEm(text) + lead + S.pillPadEm * 2) * size;
  const h = S.pillHeightEm * size;
  return { x: center[0] - w / 2, y: center[1] - h / 2, w, h };
}

export function overlaps(a: Box, b: Box, gap = 0): boolean {
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
}

function unit(from: Point, to: Point): Point {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy) || 1;
  return [dx / length, dy / length];
}

/** The arc at `joint` between the bones to `a` and `b`, and the direction pointing away from the angle it spans. */
export function jointArc(joint: Point, a: Point, b: Point): { d: string; outward: Point } {
  const round = (value: number) => Math.round(value * 10) / 10;
  const pair = ([x, y]: Point) => `${round(x)} ${round(y)}`;
  const ua = unit(joint, a);
  const ub = unit(joint, b);
  const start: Point = [joint[0] + ua[0] * S.arcRadius, joint[1] + ua[1] * S.arcRadius];
  const end: Point = [joint[0] + ub[0] * S.arcRadius, joint[1] + ub[1] * S.arcRadius];
  const sweep = ua[0] * ub[1] - ua[1] * ub[0] > 0 ? 1 : 0;
  let bx = ua[0] + ub[0];
  let by = ua[1] + ub[1];
  // A nearly straight joint has no bisector to speak of: put the reading square to the bone instead.
  if (Math.hypot(bx, by) < 0.25) { bx = -ua[1]; by = ua[0]; }
  const length = Math.hypot(bx, by) || 1;
  return { d: `M ${pair(start)} A ${S.arcRadius} ${S.arcRadius} 0 0 ${sweep} ${pair(end)}`, outward: [-bx / length, -by / length] };
}

/**
 * Lays the stage's readings out for one moment of a rep. `unitsPerPt` is the stage's units per screen point
 * (its viewBox width over its measured width); 1 stands in until the stage has been measured.
 */
export function stageOverlays(rep: RepReview, frame: ReviewFrame, progress: number, unitsPerPt: number, options: StageOptions = {}): StageOverlays {
  const { view = WHOLE_BOX, lens, textPt = S.calloutPt } = options;
  const [left, top, right, bottom] = [view.x, view.y, view.x + view.width, view.y + view.height];
  const calloutSize = textPt * unitsPerPt;
  const hudSize = S.hudPt * unitsPerPt;
  const inset = S.hudInsetPt * unitsPerPt;
  const gap = S.pillGapPt * unitsPerPt;
  const shift = (point: Point): Point => [point[0] + S.rigShift, point[1]];

  const fit = (box: Box, floor = inset): Box => ({
    ...box,
    x: clamp(box.x, left + inset, right - inset - box.w),
    y: clamp(box.y, top + floor, bottom - inset - box.h),
  });

  // Badges first: they never move, and every other reading keeps clear of them.
  const moment = repMoment(rep, progress);
  const lead = S.hudDotEm * 2 + S.hudDotGapEm;
  const seconds = clamp(progress, 0, 1) * repSeconds(rep);
  const phaseText = `${REP_PART_LABEL[moment.part]} · ${seconds.toFixed(1)} s`;
  const against = hipAgainstKnee(frame);
  const depthText = against.side === 'level' ? 'Hip level' : `Hip ${against.cm} cm ${against.side}`;
  // The two badges take opposite corners, so the top right stays free for the bar's drift reading.
  const hudHeight = S.pillHeightEm * hudSize;
  const phaseBox = pillBox([0, top + inset + hudHeight / 2], phaseText, hudSize, lead);
  const phase = { text: phaseText, size: hudSize, lead, box: { ...phaseBox, x: left + inset } };
  // On its own the depth reading sits at the end of the knee line it is read against; among others it keeps its corner.
  const depthSize = lens === 'depth' ? calloutSize : hudSize;
  const depthBox = pillBox([0, lens === 'depth' ? frame.knee[1] : bottom - inset - hudHeight / 2], depthText, depthSize);
  const depth = { text: depthText, size: depthSize, box: { ...depthBox, x: right - inset - depthBox.w } };
  // The bar's plate is an obstacle too: no reading covers the weight it is measuring.
  const [barX, barY] = shift(frame.bar);
  const plate: Box = { x: barX - S.plateRadius, y: barY - S.plateRadius, w: S.plateRadius * 2, h: S.plateRadius * 2 };
  const placed: Box[] = lens ? [plate] : [phase.box, depth.box, plate];
  const below = lens ? inset : inset + hudHeight + gap;

  /** A callout beside `joint`, a fixed gap clear of its arc, nudged off whatever is already placed. */
  const callout = (joint: Point, outward: Point, text: string): Pill => {
    const box = pillBox([0, 0], text, calloutSize);
    const reach = S.arcRadius + gap + Math.abs(outward[0]) * (box.w / 2) + Math.abs(outward[1]) * (box.h / 2);
    const [jx, jy] = shift(joint);
    let spot = fit({ ...box, x: jx + outward[0] * reach - box.w / 2, y: jy + outward[1] * reach - box.h / 2 }, below);
    for (const other of placed) {
      if (!overlaps(spot, other, gap)) continue;
      // Slide along the stage's height: away from the other reading, towards the side with room.
      const down = other.y + other.h + gap;
      const up = other.y - gap - spot.h;
      spot = fit({ ...spot, y: Math.abs(down - spot.y) <= Math.abs(up - spot.y) ? down : up }, below);
    }
    placed.push(spot);
    return { text, size: calloutSize, box: spot };
  };

  const knee = jointArc(frame.knee, frame.hip, frame.ankle);
  const hip = jointArc(frame.hip, frame.shoulder, frame.knee);

  // The drift dimension: a short bracket from the mid-foot line to the bar, held above the plate by a witness
  // line, with its reading beside it on the bar's side. It rises only as far as the reading needs to clear the
  // plate; if a badge or the edge is in the way it tries the other side, then sits centred above the bracket.
  const offsetCm = (frame.bar[0] - REVIEW_LINE_X) * CM_PER_UNIT;
  let drift: Dimension | null = null;
  if (Math.abs(offsetCm) >= S.dimMinCm) {
    const [lineX] = shift([REVIEW_LINE_X, 0]);
    const text = `${Math.abs(offsetCm).toFixed(1)} cm`;
    const box = pillBox([0, 0], text, calloutSize);
    const lifted = barY - S.plateRadius - Math.max(S.dimLift, box.h / 2 + gap / 2);
    // Alone on the stage it is measured at the bar's own height, straight across the plate.
    const y = lens ? barY : lifted;
    const ahead = offsetCm >= 0 ? 1 : -1;
    const reach = S.dimTick + gap;
    const beside = (side: number): Box => ({
      ...box, x: side > 0 ? Math.max(lineX, barX) + reach : Math.min(lineX, barX) - reach - box.w, y: y - box.h / 2,
    });
    const centred: Box = { ...box, x: (lineX + barX) / 2 - box.w / 2, y: y - S.dimTick - box.h };
    const fits = (candidate: Box) => candidate.x >= left + inset && candidate.x + candidate.w <= right - inset && candidate.y >= top + inset
      && placed.every((other) => !overlaps(candidate, other, gap / 2));
    const spot = [beside(ahead), beside(-ahead), centred].find(fits) ?? fit(centred);
    placed.push(spot);
    drift = { x1: lineX, x2: barX, y, witness: { x: barX, y1: barY - S.plateRadius, y2: y }, pill: { text, size: calloutSize, box: spot } };
  }

  const kneePill = callout(frame.knee, knee.outward, `${frame.kneeAngle}°`);
  const hipPill = callout(frame.hip, hip.outward, `${frame.hipAngle}°`);

  return {
    stroke: S.pillStrokePt * unitsPerPt,
    arcs: { knee: knee.d, hip: hip.d },
    knee: kneePill, hip: hipPill, phase, depth, drift,
  };
}

const ELBOW = RIG_PARTS.findIndex((card) => card.id === 'forearmNear');
/** Half a card's width at the elbow and behind the hip, in stage units: what a reading has to clear there. */
const ELBOW_HALF = 8;
const SEAT_HALF = 14;
/** The open side of the near elbow, in the rig's own units. */
export const elbowBack = (frame: ReviewFrame): number => frame.solved[ELBOW * 3] - ELBOW_HALF;

/** Where a word tag about one joint sits: beside the joint, on its open side, in points from the stage's top left. */
export type JointTag = Readonly<{ key: 'knee' | 'hip' | 'back' | 'bar'; side: 'left' | 'right'; x: number; y: number }>;

/**
 * The four live readings of the angles lens, each beside the part of the body it measures. The figure faces right, so
 * the bar, the back and the hip read down its open left side and the knee reads in front of it: nothing is ever over
 * the face, the plate or the clock. Tags on one side keep `spacePt` apart and stay below `topPt`.
 */
export function jointTags(frame: ReviewFrame, view: StageView, unitsPerPt: number, { spacePt, topPt, plateRadius }: {
  spacePt: number; topPt: number; plateRadius: number;
}): JointTag[] {
  const pt = ([x, y]: Point): Point => [(x + S.rigShift - view.x) / unitsPerPt, (y - view.y) / unitsPerPt];
  const [plateX, barY] = pt([frame.bar[0] - plateRadius, frame.bar[1]]);
  const [elbowX] = pt([elbowBack(frame), 0]);
  const [seatX, hipY] = pt([frame.hip[0] - SEAT_HALF, frame.hip[1]]);
  const [kneeX, kneeY] = pt([frame.knee[0] + S.arcRadius, frame.knee[1]]);
  const [, backAt] = pt([0, (frame.shoulder[1] * 2 + frame.hip[1]) / 3]);
  // Upwards from the hip, then pushed down again if the bar is as high as the view allows.
  const bar = Math.max(topPt, Math.min(barY, hipY - spacePt * 2));
  const back = Math.max(bar + spacePt, Math.min(backAt, hipY - spacePt));
  return [
    { key: 'knee', side: 'right', x: kneeX, y: kneeY },
    { key: 'hip', side: 'left', x: seatX, y: Math.max(back + spacePt, hipY) },
    { key: 'back', side: 'left', x: Math.min(elbowX, plateX), y: back },
    { key: 'bar', side: 'left', x: plateX, y: bar },
  ];
}
