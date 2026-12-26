// The review stage: the paper figure at one moment of a rep, side on, large, in a scene that runs edge to edge. It
// shows one lens at a time (the bar's path, the depth, the pace or the angles), so the picture always says one thing.
//
// Everything on it is drawn from the solved frame and nothing is exaggerated: the drift bracket is the real distance
// from the mid-foot line at the same scale as the figure. No words are drawn here: the screen lays them over the picture
// as real text (`ReviewStage.tsx`), so they follow the lettering and never have to fit a shape cut for another typeface.
// The scene behind the figure is drawn once; only the figure and its lens follow the replay (`reviewPlayer.ts`).
// The picture is one labelled image for assistive tech; the screen repeats every reading as text.
import { memo, useId, useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polyline, Stop } from 'react-native-svg';
import { flow } from '../tokens';
import { threadPath } from './motion';
import { PaperLifter } from './PaperLifter';
import { review } from './review.tokens';
import {
  barPath, CM_PER_UNIT, hipAgainstKnee, paceSteps, REVIEW_ANCHOR, REVIEW_FLOOR_Y, REVIEW_LINE_X, repMoment, reviewFrame,
  type Lens, type Point, type RepPart, type RepReview, type ReviewFrame,
} from './reviewModel';
import { usePlayer, type Player, type PlayerState } from './reviewPlayer';
import { stageOverlays, type Box } from './stageLayout';

const S = flow.stage;
const R = review.stage;
const C = review.color;
const VIEW = R.view;
const SHIFT = S.rigShift;
const round = (value: number) => Math.round(value * 100) / 100;
const pair = ([x, y]: Point) => `${round(x)} ${round(y)}`;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

export const PART_WORDS: Record<RepPart, string> = { down: 'lowering', pause: 'at the bottom', up: 'standing up' };

/** How high the stage is for a column of `width`: the crop's own shape, so the figure is never stretched. */
export const stageHeight = (width: number) => Math.round((width * VIEW.height) / VIEW.width);

/** Everything the picture shows, in words. While it plays only the part of the rep is named, so nothing chatters. */
function stageWords(reps: readonly RepReview[], state: PlayerState): string {
  const rep = reps[state.index];
  const { part } = repMoment(rep, state.progress);
  const start = `Rep ${rep.id} of ${reps.length}, ${PART_WORDS[part]}.`;
  if (state.playing) return start;
  const frame = reviewFrame(rep, state.progress);
  const cm = (frame.bar[0] - REVIEW_LINE_X) * CM_PER_UNIT;
  const hip = hipAgainstKnee(frame);
  return `${start} Knee ${frame.kneeAngle} degrees, hip ${frame.hipAngle} degrees, back leaning ${frame.backLean} degrees. `
    + `Bar ${Math.abs(cm).toFixed(1)} centimetres ${cm >= 0 ? 'ahead of' : 'behind'} the mid-foot line. `
    + (hip.side === 'level' ? 'Hip level with the knee line.' : `Hip ${hip.cm} centimetres ${hip.side} the knee line.`);
}

/** A strip of cut paper across the stage: its top edge is a soft curve through `tops` (x in shares of the width). */
function strip(width: number, tops: readonly (readonly [number, number])[], bottom: string): string {
  const [first, ...rest] = tops.map(([share, y]): Point => [share * width, y]);
  let from = first;
  const curve = rest.map((to) => {
    const middle = (from[0] + to[0]) / 2;
    const d = `C ${round(middle)} ${round(from[1])} ${round(middle)} ${round(to[1])} ${pair(to)}`;
    from = to;
    return d;
  });
  return `M ${pair(first)} ${curve.join(' ')} ${bottom}`;
}

/**
 * The scene, built like the figure: strips of cut paper with a pale edge. A warm sun, far peach dunes, a sliver of quiet
 * water and the sand the lifter stands on. Its lower edge is a curve, so the page below begins without a line.
 */
const Scene = memo(function Scene({ width, height }: { width: number; height: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const k = width / VIEW.width;
  const y = (value: number) => (value - VIEW.y) * k;
  const { left, crest, right } = R.hill;
  const foot = `V ${round(height * right)} C ${round(width * 0.78)} ${round(height * crest)} ${round(width * 0.3)} ${round(height * crest)} 0 ${round(height * left)} Z`;
  const tops = (points: readonly (readonly [number, number])[]) => points.map(([share, value]) => [share, y(value)] as const);
  const [sunX, sunY] = [(R.sunX - VIEW.x) * k, y(R.sunY)];
  const edge = { stroke: C.paper, strokeWidth: R.cutEdge, strokeOpacity: R.cutEdgeOpacity };
  return (
    <Svg width={width} height={height} style={s.layer} {...hidden}>
      <Defs>
        <LinearGradient id={`${id}-dawn`} x1="0" y1="0" x2="0" y2="1">
          {R.dawn.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />)}
        </LinearGradient>
        <LinearGradient id={`${id}-sun`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.sun} /><Stop offset="1" stopColor={C.peach} />
        </LinearGradient>
      </Defs>
      <Path d={`M 0 0 H ${width} ${foot}`} fill={`url(#${id}-dawn)`} />
      <Circle cx={round(sunX)} cy={round(sunY)} r={round(R.haloRadius * k)} fill={C.sunGlow} fillOpacity={R.haloOpacity} />
      <Circle cx={round(sunX)} cy={round(sunY)} r={round(R.sunRadius * k)} fill={`url(#${id}-sun)`} fillOpacity={R.sunOpacity} />
      <Path d={strip(width, tops(R.dunes), foot)} fill={C.peach} fillOpacity={R.duneOpacity} {...edge} />
      <Path d={strip(width, tops(R.water), foot)} fill={C.water} {...edge} />
      <Path d={strip(width, tops(R.sand), foot)} fill={C.sand} {...edge} />
    </Svg>
  );
});

/* ---------------- the four lenses ---------------- */

/** Behind the figure: the mid-foot line and the whole path, drawn quietly before it is travelled. */
const PathGuides = memo(function PathGuides({ rep, ghost }: { rep: RepReview; ghost: RepReview | null }) {
  const whole = useMemo(() => threadPath(barPath(rep, S.pathSamples)), [rep]);
  const other = useMemo(() => (ghost ? threadPath(barPath(ghost, S.pathSamples)) : null), [ghost]);
  return (
    <>
      <Line x1={REVIEW_LINE_X} x2={REVIEW_LINE_X} y1={REVIEW_FLOOR_Y} y2={VIEW.y + S.caret} stroke={C.quiet} strokeWidth={R.guide} strokeDasharray={R.guideDash} strokeLinecap="round" />
      {other ? <Path d={other} fill="none" stroke={C.ghost} strokeWidth={R.ghostThread} strokeLinecap="round" /> : null}
      <Path d={whole} fill="none" stroke={C.thread} strokeWidth={R.threadQuiet} strokeDasharray={S.ghostDash} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
});

function PathLens({ rep, frame, progress, trail, unitsPerPt, textPt, keepClear }: {
  rep: RepReview; frame: ReviewFrame; progress: number; trail: number; unitsPerPt: number; textPt: number; keepClear: readonly Box[];
}) {
  const path = useMemo(() => barPath(rep, S.pathSamples), [rep]);
  const points = [...path.slice(0, Math.floor(trail * S.pathSamples) + 1), frame.bar].map(pair).join(' ');
  const { drift } = stageOverlays(rep, frame, progress, unitsPerPt, { view: VIEW, lens: 'path', textPt, keepClear });
  return (
    <>
      <Polyline points={points} fill="none" stroke={C.paper} strokeWidth={R.threadCasing} strokeLinecap="round" strokeLinejoin="round" />
      <Polyline points={points} fill="none" stroke={C.thread} strokeWidth={R.thread} strokeLinecap="round" strokeLinejoin="round" />
      {drift ? (
        <G transform={`translate(${-SHIFT} 0)`}>
          <Line x1={round(drift.x1)} x2={round(drift.x2)} y1={round(drift.y)} y2={round(drift.y)} stroke={C.thread} strokeWidth={R.line} strokeLinecap="round" />
          {[drift.x1, drift.x2].map((x, index) => (
            <Line key={index} x1={round(x)} x2={round(x)} y1={round(drift.y - S.dimTick)} y2={round(index ? drift.witness.y1 : drift.y + S.dimTick)} stroke={C.thread} strokeWidth={R.line} strokeLinecap="round" />
          ))}
        </G>
      ) : null}
    </>
  );
}

function DepthLens({ frame, ghost }: { frame: ReviewFrame; ghost: ReviewFrame | null }) {
  const [hipX, hipY] = frame.hip;
  const kneeY = frame.knee[1];
  const from = hipX - R.kneeLineBack;
  const gap = Math.abs(hipY - kneeY);
  return (
    <>
      <Line x1={round(from - S.dimTick)} x2={VIEW.x + VIEW.width - SHIFT} y1={round(kneeY)} y2={round(kneeY)} stroke={C.ink} strokeWidth={R.line} strokeDasharray={R.guideDash} strokeLinecap="round" />
      {ghost ? <Line x1={round(from - S.dimTick * 2)} x2={round(ghost.hip[0])} y1={round(ghost.hip[1])} y2={round(ghost.hip[1])} stroke={C.ghost} strokeWidth={R.ghostThread} strokeLinecap="round" /> : null}
      <Line x1={round(from)} x2={round(hipX)} y1={round(hipY)} y2={round(hipY)} stroke={C.thread} strokeWidth={R.thread} strokeLinecap="round" />
      {gap > R.hipMark ? <Line x1={round(from)} x2={round(from)} y1={round(hipY)} y2={round(kneeY)} stroke={C.thread} strokeWidth={R.line} strokeLinecap="round" /> : null}
      <Circle cx={round(hipX)} cy={round(hipY)} r={R.hipMark} fill={C.thread} stroke={C.paper} strokeWidth={S.jointStroke} />
    </>
  );
}

/** A rail beside the figure with a dot for every fifth of a second of this part: where the dots spread, the hip was quicker. */
function PaceLens({ rep, frame, progress, ghost }: { rep: RepReview; frame: ReviewFrame; progress: number; ghost: RepReview | null }) {
  const { part } = repMoment(rep, progress);
  // The pause has no travel to show, so the way down stays up until the lifter starts to stand.
  const shown = part === 'up' ? 'up' : 'down';
  const dots = useMemo(() => paceSteps(rep, shown, R.railStep), [rep, shown]);
  const others = useMemo(() => (ghost ? paceSteps(ghost, shown, R.railStep) : []), [ghost, shown]);
  const x = R.railX;
  return (
    <>
      <Line x1={x} x2={x} y1={round(dots[0].y)} y2={round(dots[dots.length - 1].y)} stroke={C.quiet} strokeWidth={R.guide} strokeLinecap="round" />
      {others.map((dot) => <Circle key={dot.progress} cx={x - R.railGhost} cy={round(dot.y)} r={R.railDot} fill={C.ghost} />)}
      {dots.map((dot) => {
        const on = dot.progress <= progress + 0.0005;
        return <Circle key={dot.progress} cx={x} cy={round(dot.y)} r={on ? R.railDotOn : R.railDot} fill={on ? C.thread : C.quiet} />;
      })}
      <Line x1={x} x2={round(frame.hip[0])} y1={round(frame.hip[1])} y2={round(frame.hip[1])} stroke={C.thread} strokeWidth={R.line} strokeDasharray={R.guideDash} strokeLinecap="round" />
      <Circle cx={x} cy={round(frame.hip[1])} r={R.railMark} fill={C.paper} stroke={C.thread} strokeWidth={R.thread} />
      <Circle cx={round(frame.hip[0])} cy={round(frame.hip[1])} r={R.hipMark} fill={C.thread} stroke={C.paper} strokeWidth={S.jointStroke} />
    </>
  );
}

function AngleLens({ rep, frame, progress, unitsPerPt }: { rep: RepReview; frame: ReviewFrame; progress: number; unitsPerPt: number }) {
  const { arcs } = stageOverlays(rep, frame, progress, unitsPerPt, { view: VIEW, lens: 'angles' });
  const bones = [frame.shoulder, frame.hip, frame.knee, frame.ankle];
  return (
    <>
      <Polyline points={bones.map(pair).join(' ')} fill="none" stroke={C.ink} strokeWidth={S.boneWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={arcs.knee} fill="none" stroke={C.ink} strokeWidth={S.arcWidth} strokeLinecap="round" />
      <Path d={arcs.hip} fill="none" stroke={C.ink} strokeWidth={S.arcWidth} strokeLinecap="round" />
      {bones.map((point, index) => (
        <Circle key={index} cx={round(point[0])} cy={round(point[1])} r={S.jointRadius} fill={C.paper} stroke={C.ink} strokeWidth={S.jointStroke} />
      ))}
    </>
  );
}

/* ---------------- the stage ---------------- */

/**
 * The scene, the figure and one lens, following `player`. `lens` null draws the figure and its bar only.
 * `keepClear` lists stage areas (stage units) that the screen has put words over.
 */
export function FormStage({ player, lens, width, textPt = R.textPt, keepClear = [], label, under, testID }: {
  player: Player; lens: Lens | null; width: number; textPt?: number; keepClear?: readonly Box[]; label?: string; testID?: string;
  /** Drawn on the floor, behind the figure. */
  under?: ReactNode;
}) {
  const height = stageHeight(width);
  const words = usePlayer(player, (state) => stageWords(player.reps, state));
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label ?? words} style={{ width, height }}>
      <Scene width={width} height={height} />
      {under}
      <Figure player={player} lens={lens} width={width} height={height} textPt={textPt} keepClear={keepClear} />
    </View>
  );
}

function Figure({ player, lens, width, height, textPt, keepClear }: {
  player: Player; lens: Lens | null; width: number; height: number; textPt: number; keepClear: readonly Box[];
}) {
  const state = usePlayer(player, (current) => current);
  const { frame, progress, trail } = state;
  const rep = player.reps[state.index];
  const other = state.ghost !== null && state.ghost !== state.index ? player.reps[state.ghost] : null;
  const ghost = other ? player.ghostFrame() : null;
  const unitsPerPt = width > 0 ? VIEW.width / width : 1;
  return (
    <Svg width={width} height={height} viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`} style={s.layer} {...hidden}>
      <G transform={`translate(${SHIFT} 0)`}>
        <Ellipse cx={REVIEW_ANCHOR[0] + 5} cy={REVIEW_FLOOR_Y + 1.5} rx={round(R.shadowWidth + R.shadowGrow * frame.depth)} ry={R.shadowHeight} fill={C.shadow} fillOpacity={R.shadowOpacity} />
        {lens === 'path' || lens === null ? <PathGuides rep={rep} ghost={lens ? other : null} /> : null}
        {ghost ? (
          <G opacity={R.ghostOpacity}>
            <Circle cx={round(ghost.bar[0])} cy={round(ghost.bar[1])} r={S.plateRadius} fill={C.ghost} />
            <PaperLifter solved={ghost.solved} ghost={C.ghost} />
          </G>
        ) : null}
        {/* The far plate: solid paper behind the lifter, so the face stays in the open. The bar's end is the dot in front. */}
        <Circle cx={round(frame.bar[0])} cy={round(frame.bar[1])} r={S.plateRadius} fill={C.plate} stroke={C.paper} strokeWidth={S.cutEdge} />
        <Circle cx={round(frame.bar[0])} cy={round(frame.bar[1])} r={S.plateRadius * R.plateRim} fill="none" stroke={C.plateRim} strokeWidth={R.plateRimWidth} />
        <PaperLifter solved={frame.solved} />
        {lens === 'path' || lens === null ? <PathLens rep={rep} frame={frame} progress={progress} trail={trail} unitsPerPt={unitsPerPt} textPt={textPt} keepClear={keepClear} /> : null}
        {lens === 'depth' ? <DepthLens frame={frame} ghost={ghost} /> : null}
        {lens === 'pace' ? <PaceLens rep={rep} frame={frame} progress={progress} ghost={other} /> : null}
        {lens === 'angles' ? <AngleLens rep={rep} frame={frame} progress={progress} unitsPerPt={unitsPerPt} /> : null}
        <Circle cx={round(frame.bar[0])} cy={round(frame.bar[1])} r={R.sleeve} fill={C.thread} stroke={C.paper} strokeWidth={R.sleeveEdge} />
      </G>
    </Svg>
  );
}

/** The stage's own point scale, for words the screen lays over the picture. */
export function toStagePoint([x, y]: Point, width: number): Point {
  const k = width / VIEW.width;
  return [(x + SHIFT - VIEW.x) * k, (y - VIEW.y) * k];
}

const s = StyleSheet.create({
  // Positioned like the scene under it: on web a bare <svg> would paint below that positioned layer.
  layer: { ...StyleSheet.absoluteFill },
});
