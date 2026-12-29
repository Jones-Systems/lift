// Where things stand on the review's picture. The camera has no perspective, so one stage unit is the same number of points
// everywhere, and lines laid over the 3D body are exact. The words are placed here too: beside what they measure, clear of
// the body, of the two corners and of each other, at every moment of a rep and every width.
import { review } from './review.tokens';
import {
  CM_PER_UNIT, hipAgainstKnee, REVIEW_FLOOR_Y, REVIEW_LINE_X, type Lens, type Point, type ReviewFrame,
} from './reviewModel';

const S = review.stage;
const NBSP = '\u00a0';
/** A video from one side can’t place a bar to the millimetre, so distances are given in whole centimetres. */
const whole = (value: number) => String(Math.round(value));

export type Box = { x: number; y: number; w: number; h: number };
export type Place = Readonly<{ width: number; height: number; compact: boolean; /** Points per metre. */ perMetre: number; /** Points per stage unit. */ unit: number; lineX: number; floorY: number; gutter: number }>;

/** The picture's own measures for a column `width` wide and a stage `height` high. */
export function stagePlace(width: number, height: number, compact: boolean, gutter: number): Place {
  const foot = compact ? S.footCompact : S.foot, perMetre = (height - foot - S.top) / S.metres;
  return { width, height, compact, perMetre, unit: (perMetre * CM_PER_UNIT) / 100, lineX: Math.round(width * S.line), floorY: height - foot, gutter };
}
export const toPicture = (place: Place, [x, y]: Point): Point => [place.lineX + (x - REVIEW_LINE_X) * place.unit, place.floorY + (y - REVIEW_FLOOR_Y) * place.unit];

export type StageLabel = Readonly<{ key: 'drift' | 'other' | 'depth' | 'knee' | 'hip' | 'back' | 'bar'; /** In full, for assistive tech. */ spoken: string; text: string; /** The side the words run to from `x`. */ side: 'left' | 'right'; x: number; box: Box }>;

export const barOffset = (frame: ReviewFrame) => (frame.bar[0] - REVIEW_LINE_X) * CM_PER_UNIT;
export function depthText(frame: ReviewFrame): string {
  const hip = hipAgainstKnee(frame);
  return hip.side === 'level' ? 'Hip level' : `Hip ${hip.cm}${NBSP}cm ${hip.side}`;
}

/** The nearest open place in front of the bar: past the plate, and past the face when the chest comes forward. */
export function pastBody(frame: ReviewFrame, place: Place): number {
  const m = place.perMetre, C = S.clear;
  return Math.max(toPicture(place, frame.bar)[0] + C.plate * m, toPicture(place, frame.shoulder)[0] + (Math.sin((frame.backLean * Math.PI) / 180) * C.neck + C.face) * m);
}

/** How big the words on the picture are. They grow with the text size up to a cap, because the body does not grow. */
export const labelSize = (place: Place, fontScale: number) => (place.compact ? S.label.compact : S.label.size) * Math.min(fontScale, S.label.cap);

/** Every reading a lens puts on the picture at this moment, already clear of each other. */
export function stageLabels(frame: ReviewFrame, lens: Lens, place: Place, fontScale = 1, /** The rep it is compared with, at the same point. */ other: { name: string; frame: ReviewFrame } | null = null): StageLabel[] {
  const size = labelSize(place, fontScale), h = size * S.label.line, m = place.perMetre, C = S.clear;
  const at = (point: Point) => toPicture(place, point);
  const make = (key: StageLabel['key'], text: string, spoken: string, side: 'left' | 'right', x: number, y: number): StageLabel => {
    const w = text.length * size * S.label.em;
    const from = side === 'right' ? Math.min(x, place.width - place.gutter / 2 - w) : Math.max(x, place.gutter / 2 + w);
    return { key, text, spoken, side, x: from, box: { x: side === 'right' ? from : from - w, y: y - h / 2, w, h } };
  };
  const cm = barOffset(frame), away = whole(Math.abs(cm)), [, barY] = at(frame.bar),  beyondPlate = pastBody(frame, place);
  const under = S.corner * Math.min(fontScale, S.label.cap) + h / 2;
  if (lens === 'path') {
    if (Math.abs(cm) < S.driftFrom) return [];
    const words = `${away}${NBSP}cm ${cm >= 0 ? 'ahead' : 'behind'}`, top = Math.max(barY, under), drift = make('drift', words, words, 'right', beyondPlate, top);
    if (!other) return [drift];
    const beside = `${other.name}: ${whole(Math.abs(barOffset(other.frame)))}${NBSP}cm`.replaceAll(' ', NBSP);
    return [drift, make('other', beside, beside, 'right', beyondPlate, top + h + 1)];
  }
  if (lens === 'depth') {
    const words = depthText(frame), text = place.compact && frame.depth > 0 ? words.replace('Hip ', '').replace(/^level/, 'Level') : words;
    // It lies on the open end of the knee line.
    const w = text.length * size * S.label.em;
    return [make('depth', text, words, 'right', place.width - place.gutter - w, at(frame.knee)[1] - h / 2 - S.label.gap)];
  }
  if (lens !== 'angles') return [];
  const [kneeX, kneeY] = at(frame.knee), [hipX, hipY] = at(frame.hip), [shoulderX, shoulderY] = at(frame.shoulder), apart = h + S.label.gap, backX = (shoulderX + hipX) / 2 - C.back * m;
  const barTop = Math.max(barY, under), back = Math.max((shoulderY + hipY) / 2, under);
  const bar = away === whole(0) ? { label: 'Bar', value: 'On line' } : { label: cm >= 0 ? 'Bar ahead' : 'Bar behind', value: `${away} cm` };
  return [
    make('bar', `Bar ${bar.value}`.replace(' On', ' on').replaceAll(' ', NBSP), `${bar.label} ${bar.value}`, 'right', beyondPlate, barTop),
    make('back', `${backX - `Back lean ${frame.backLean}°`.length * size * S.label.em < place.gutter / 2 ? 'Back' : 'Back lean'} ${frame.backLean}°`, `Back lean ${frame.backLean}°`, 'left', backX, back),
    make('hip', `Hip ${frame.hipAngle}°`, `Hip ${frame.hipAngle}°`, 'left', hipX - C.hip * m, Math.max(hipY, back + apart)),
    make('knee', `Knee ${frame.kneeAngle}°`, `Knee ${frame.kneeAngle}°`, 'right', kneeX + C.knee * m, Math.max(kneeY, barTop + apart)),
  ];
}

export const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
