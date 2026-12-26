// Where everything stands on the workout screens. The figure is drawn as large as its own movement allows: a squat is tall
// and goes beside its name, a push-up is wide and goes under it. All positions come from the frame, so nothing is measured twice.
import { useMemo } from 'react';
import { sampleClip } from '../../features/shared/figure/clip';
import { clampAngles, contactAt, PART_COUNT, solveRig } from '../../features/shared/figure/rig';
import { EXERCISES } from '../t09t10core/data';
import { clipFrame, useStage } from '../t09t10core/stage';
import { useScale09 } from './kit';
import { size09, sp, type09 } from './kit.tokens';
import { w } from './Workout.tokens';

type Span = { left: number; top: number; width: number; height: number };
const FLOOR = 228;
const HAND = 5;
const spans = new Map<string, Span>();
/** The part of the figure's canvas this move really fills, weights included, over one whole repetition. */
export function moveSpan(exerciseId: string): Span {
  const known = spans.get(exerciseId);
  if (known) return known;
  const { clip, load } = EXERCISES[exerciseId];
  let left = 240; let right = 0; let top = 240;
  const add = (x: number, y: number, pad: number) => { left = Math.min(left, x - pad); right = Math.max(right, x + pad); top = Math.min(top, y - pad); };
  for (let step = 0; step < 24; step += 1) {
    const solved = solveRig(clampAngles(sampleClip(clip, step / 24)), clip.anchor, clip.at);
    for (let part = 0; part < PART_COUNT; part += 1) add(solved[part * 3], solved[part * 3 + 1], 11);
    for (const contact of ['headTop', 'nearToe', 'farToe'] as const) { const [x, y] = contactAt(solved, contact); add(x, y, 2); }
    if (load !== 'none') add(solved[HAND * 3], solved[HAND * 3 + 1], 22);
  }
  if (clip.prop) right = Math.max(right, clip.prop.x + 14);
  const span = { left, top, width: right - left, height: FLOOR - top };
  spans.set(exerciseId, span);
  return span;
}
export const liesDown = (exerciseId: string) => { const span = moveSpan(exerciseId); return span.width > span.height * 1.1; };

export type Fitted = { size: number; width: number; height: number; left: number; top: number };
/** The biggest figure that fits, with the offset that puts its feet at (0, 0), centred. */
export function fitFigure(exerciseId: string, maxWidth: number, maxHeight: number): Fitted {
  const span = moveSpan(exerciseId);
  const frame = clipFrame(EXERCISES[exerciseId].clip);
  const scale = Math.min(maxWidth / span.width, maxHeight / span.height);
  return { size: frame.size * scale, width: span.width * scale, height: span.height * scale, left: -(span.left + span.width / 2 - frame.x) * scale, top: -(FLOOR - frame.y) * scale };
}

export type Layout = {
  width: number; height: number; compact: boolean;
  /** Larger text than the screen can hold at once: content scrolls, the main button stays put. */
  flow: boolean;
  railHeight: number; sceneTop: number; sceneHeight: number; stepHeight: number; stepGap: number; actionHeight: number; actionBottom: number; gap: number;
  /** How wide the big rest time is. */
  clockWidth: number;
  /** Where the ground starts while resting. */
  restCrest: number;
};
/** `rows` is how many steppers this move needs: two with a weight, one for bodyweight. */
export function useWorkoutLayout(weighted: boolean): Layout {
  const { width, height, top, bottom, compact, narrow } = useStage();
  const { scale, of, large } = useScale09();
  const numberScale = of('number');
  const buttonScale = of('button');
  const clockWidth = (narrow ? w.clockNarrow : w.clock * of('giant')) * 2.12;
  return useMemo(() => {
    const railHeight = compact ? w.railCompact : w.railTall;
    const sceneTop = top + w.bar + railHeight;
    const stepGap = compact ? sp.s6 : sp.s8;
    const stepHeight = Math.max(compact ? w.stepCompact : w.stepTall, type09.number.lineHeight * numberScale + sp.s2);
    const actionHeight = Math.max(w.action, type09.button.lineHeight * buttonScale + sp.s20) + size09.lip;
    const actionBottom = bottom + (compact ? sp.s4 : sp.s8);
    const gap = compact ? sp.s8 : sp.s12;
    const rows = stepHeight + stepGap + (weighted ? stepHeight : Math.max(w.bodyweight, type09.button.lineHeight * buttonScale + sp.s16));
    const sceneHeight = height - sceneTop - actionBottom - actionHeight - gap - rows - gap;
    const flow = large || sceneHeight < (compact ? w.minSceneCompact : w.minScene) * Math.min(scale, 1.2);
    const info = (compact ? w.restInfoCompact : w.restInfo) * (flow ? 1 : scale);
    const restCrest = flow ? sceneTop + Math.min(height * 0.36, 250) : height - actionBottom - actionHeight - gap - info;
    return { width, height, compact, flow, railHeight, sceneTop, sceneHeight, stepHeight, stepGap, actionHeight, actionBottom, gap, clockWidth, restCrest };
  }, [width, height, top, bottom, compact, scale, numberScale, buttonScale, clockWidth, large, weighted]);
}

export type Spot = { x: number; y: number; d: number };
export type SetStage = { figure: Fitted; x: number; feet: number; crest: number; sun: Spot; textWidth: number; below: boolean };
/** A set: words on the left with the figure standing tall beside them, or the figure lying wide underneath. */
export function setStage(exerciseId: string, layout: Layout): SetStage {
  const { width, sceneTop, sceneHeight, compact } = layout;
  const below = liesDown(exerciseId);
  const feet = sceneTop + sceneHeight - (compact ? sp.s2 : sp.s6);
  const figure = below
    ? fitFigure(exerciseId, width - sp.s28, sceneHeight * (compact ? 0.46 : 0.56))
    : fitFigure(exerciseId, width * 0.53, sceneHeight - w.row - (compact ? sp.s4 : sp.s12));
  const x = below ? width / 2 : Math.min(width * 0.76, width - sp.s12 - figure.width / 2);
  const d = below ? Math.min(width * 0.8, sceneHeight * 0.8) : Math.min(width * 0.72, figure.height * 1.02);
  const sun = { x: below ? width * 0.58 : x + sp.s8, y: feet - (below ? d * 0.34 : figure.height * 0.56), d };
  return { figure, x, feet, crest: feet - (compact ? sp.s10 : sp.s16), sun, textWidth: below ? width - size09.gutter * 2 : x - figure.width / 2 - size09.gutter - sp.s8, below };
}

export type RestStage = { figure: Fitted; x: number; feet: number; crest: number; from: Spot; over: Spot; to: Spot; d: number };
/** A rest: the sun crosses from the left and comes down behind the next figure, ready to swell up behind it. */
export function restStage(exerciseId: string, layout: Layout): RestStage {
  const { width, sceneTop, restCrest, compact, flow } = layout;
  const sky = restCrest - sceneTop;
  const small = compact || flow;
  const figure = fitFigure(exerciseId, Math.min(width * 0.4, width - size09.gutter - layout.clockWidth - sp.s20), sky * (small ? 0.5 : 0.52));
  const x = width - sp.s12 - Math.max(figure.width / 2, width * (small ? 0.14 : 0.17));
  const feet = restCrest + (small ? sp.s8 : sp.s16);
  const d = small ? w.restSunCompact : w.restSun;
  return {
    figure, x, feet, crest: restCrest, d,
    from: { x: width * 0.15, y: sceneTop + sky * (small ? 0.17 : 0.34), d }, over: { x: width * 0.52, y: sceneTop - sky * (small ? 0.02 : 0.08), d },
    to: { x, y: feet - Math.max(figure.height * 0.72, d * 0.8), d },
  };
}
