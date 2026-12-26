// The review stage: the paper figure at one moment of a rep, side on, large, in a scene that runs edge to edge. It
// shows one lens at a time (the bar's path, the depth, the pace or the angles), so the picture always says one thing.
//
// Everything on it is drawn from the solved frame and nothing is exaggerated: the drift bracket is the real distance
// from the mid-foot line at the same scale as the figure. No words are drawn here: the screen lays them over the picture
// as real text (`ReviewStage.tsx`), so they follow the lettering and never have to fit a shape cut for another typeface.
// The scene behind the figure is drawn once; only the figure and its lens follow the replay (`reviewPlayer.ts`).
// The picture is one labelled image for assistive tech; the screen repeats every reading as text.
import { memo, useId, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polyline, RadialGradient, Stop } from 'react-native-svg';
import { flow } from '../tokens';
import { threadPath } from './motion';
import { PaperLifter } from './PaperLifter';
import { review } from './review.tokens';
import {
  barPath, CM_PER_UNIT, hipAgainstKnee, paceSteps, REVIEW_ANCHOR, REVIEW_FLOOR_Y, REVIEW_LINE_X, repMoment, reviewFrame,
  type Lens, type Point, type RepPart, type RepReview, type ReviewFrame,
} from './reviewModel';
import { usePlayer, type Player, type PlayerState } from './reviewPlayer';
import { jointArc, stageOverlays } from './stageLayout';

const S = flow.stage;
const R = review.stage;
const C = review.color;
const VIEW = R.view;
const SHIFT = S.rigShift;
const round = (value: number) => Math.round(value * 100) / 100;
const pair = ([x, y]: Point) => `${round(x)} ${round(y)}`;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

export const PART_WORDS: Record<RepPart, string> = { down: 'lowering', pause: 'at the bottom', up: 'standing up' };

/** How high the picture is for a column of `width`: the crop's own shape, so the figure is never stretched. */
const pictureHeight = (width: number) => Math.round((width * VIEW.height) / VIEW.width);
/** The picture and the strip of sand under it that carries its captions; `textScale` is how much those have grown. */
export const stageHeight = (width: number, textScale = 1) => pictureHeight(width) + Math.round(R.band * textScale);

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
 * The scene, in the same cut paper as the figure but without its white edge: that edge belongs to the person. A low sun
 * half behind far dunes, a sliver of quiet water and the sand the lifter stands on. Its lower edge is a slow curve, so
 * the page below begins without a line.
 */
const Scene = memo(function Scene({ width, height }: { width: number; height: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const k = width / VIEW.width;
  const y = (value: number) => (value - VIEW.y) * k;
  const { left, crest, right } = R.hill;
  const foot = `V ${height + right} C ${round(width * 0.78)} ${height + crest} ${round(width * 0.3)} ${height + crest} 0 ${height + left} Z`;
  const tops = (points: readonly (readonly [number, number])[]) => points.map(([share, value]) => [share, y(value)] as const);
  const [sunX, sunY] = [(R.sunX - VIEW.x) * k, y(R.sunY)];
  return (
    <Svg width={width} height={height} style={s.layer} {...hidden}>
      <Defs>
        <LinearGradient id={`${id}-dawn`} x1="0" y1="0" x2="0" y2="1">
          {R.dawn.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />)}
        </LinearGradient>
        <LinearGradient id={`${id}-sun`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.sun} /><Stop offset="1" stopColor={C.peach} />
        </LinearGradient>
        <LinearGradient id={`${id}-dune`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={R.dune[0]} /><Stop offset="1" stopColor={R.dune[1]} />
        </LinearGradient>
        <RadialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
          <Stop offset="0.3" stopColor={C.sunGlow} stopOpacity={R.haloOpacity} /><Stop offset="1" stopColor={C.sunGlow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Path d={`M 0 0 H ${width} ${foot}`} fill={`url(#${id}-dawn)`} />
      <Circle cx={round(sunX)} cy={round(sunY)} r={round(R.haloRadius * k)} fill={`url(#${id}-glow)`} />
      <Circle cx={round(sunX)} cy={round(sunY)} r={round(R.sunRadius * k)} fill={`url(#${id}-sun)`} fillOpacity={R.sunOpacity} />
      <Path d={strip(width, tops(R.dunes), foot)} fill={`url(#${id}-dune)`} fillOpacity={R.duneOpacity} />
      <Path d={strip(width, tops(R.water), foot)} fill={C.water} />
      <Path d={strip(width, tops(R.sand), foot)} fill={C.sand} />
    </Svg>
  );
});

/* ---------------- the four lenses ---------------- */

const wholePath = (rep: RepReview) => threadPath(barPath(rep, R.pathSamples));

/** Behind the figure: the mid-foot line, up from its mark under the sole, and the whole path before it is travelled. */
const PathGuides = memo(function PathGuides({ rep }: { rep: RepReview }) {
  const whole = useMemo(() => wholePath(rep), [rep]);
  const { half, top, bottom } = R.foot;
  return (
    <>
      <Path d={`M ${REVIEW_LINE_X} ${top} l ${half} ${bottom - top} h ${-half * 2} Z`} fill={C.thread} />
      <Line x1={REVIEW_LINE_X} x2={REVIEW_LINE_X} y1={REVIEW_FLOOR_Y} y2={VIEW.y + S.caret} stroke={C.quiet} strokeWidth={R.guide} strokeDasharray={R.guideDash} strokeLinecap="round" />
      <Path d={whole} fill="none" stroke={C.thread} strokeWidth={R.threadQuiet} strokeDasharray={S.ghostDash} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
});

function PathLens({ rep, frame, progress, trail, unitsPerPt, textPt, lead }: {
  rep: RepReview; frame: ReviewFrame; progress: number; trail: number; unitsPerPt: number; textPt: number;
  /** Whether the reading stands on the open side of the plate, so a fine line leads from it to the measure. */
  lead: boolean;
}) {
  const path = useMemo(() => barPath(rep, R.pathSamples), [rep]);
  // The same rep of the set before, a pale line under this one's thread: one look shows what changed.
  const before = useMemo(() => (rep.before ? wholePath(rep.before.rep) : null), [rep]);
  const points = [...path.slice(0, Math.floor(trail * R.pathSamples) + 1), frame.bar].map(pair).join(' ');
  const { drift } = stageOverlays(rep, frame, progress, unitsPerPt, { view: VIEW, lens: 'path', textPt });
  return (
    <>
      {before ? (
        <G opacity={R.before.opacity}>
          <Path d={before} fill="none" stroke={C.quiet} strokeWidth={R.before.edge} strokeLinecap="round" strokeLinejoin="round" />
          <Path d={before} fill="none" stroke={C.paper} strokeWidth={R.before.chalk} strokeLinecap="round" strokeLinejoin="round" />
        </G>
      ) : null}
      <Polyline points={points} fill="none" stroke={C.paper} strokeWidth={R.threadCasing} strokeLinecap="round" strokeLinejoin="round" />
      <Polyline points={points} fill="none" stroke={C.thread} strokeWidth={R.thread} strokeLinecap="round" strokeLinejoin="round" />
      {drift ? (
        // From the mid-foot line to the bar, at the bar's own height: this is the distance the reading beside it gives.
        <G transform={`translate(${-SHIFT} 0)`}>
          {lead ? <Line x1={round(frame.bar[0] + SHIFT - R.plate)} x2={round(drift.x1)} y1={round(drift.y)} y2={round(drift.y)} stroke={C.paper} strokeWidth={R.lead} strokeOpacity={R.leadOpacity} /> : null}
          {([[C.paper, R.threadCasing], [C.thread, R.line]] as const).map(([color, wide]) => (
            <Path key={color} d={`M ${round(drift.x1)} ${round(drift.y)} H ${round(drift.x2)} M ${round(drift.x1)} ${round(drift.y - S.dimTick)} V ${round(drift.y + S.dimTick)}`}
              fill="none" stroke={color} strokeWidth={wide} strokeLinecap="round" />
          ))}
        </G>
      ) : null}
    </>
  );
}

/** The hip against the height of the knee. `back` and `end` are how far the knee line runs behind the hip, and to where. */
function DepthLens({ frame, back = R.kneeLineBack, end = VIEW.x + VIEW.width - SHIFT }: { frame: ReviewFrame; back?: number; end?: number }) {
  const [hipX, hipY] = frame.hip;
  const kneeY = frame.knee[1];
  const from = hipX - back;
  const gap = Math.abs(hipY - kneeY);
  return (
    <>
      <Line x1={round(from - S.dimTick)} x2={round(end)} y1={round(kneeY)} y2={round(kneeY)} stroke={C.ink} strokeWidth={R.line} strokeDasharray={R.guideDash} strokeLinecap="round" />
      <Line x1={round(from)} x2={round(hipX)} y1={round(hipY)} y2={round(hipY)} stroke={C.thread} strokeWidth={R.thread} strokeLinecap="round" />
      {gap > R.hipMark ? <Line x1={round(from)} x2={round(from)} y1={round(hipY)} y2={round(kneeY)} stroke={C.thread} strokeWidth={R.line} strokeLinecap="round" /> : null}
      <Circle cx={round(hipX)} cy={round(hipY)} r={R.hipMark} fill={C.thread} stroke={C.paper} strokeWidth={S.jointStroke} />
    </>
  );
}

/**
 * A rail with a dot for every fifth of a second of this part: where the dots spread, the hip was quicker. Beside another
 * rep the rail moves to the open side and carries both, each with its own ring.
 */
function PaceLens({ rep, frame, progress, other, otherFrame }: {
  rep: RepReview; frame: ReviewFrame; progress: number; other: RepReview | null; otherFrame: ReviewFrame | null;
}) {
  const { part } = repMoment(rep, progress);
  // The pause has no travel to show, so the way down stays up until the lifter starts to stand.
  const shown = part === 'up' ? 'up' : 'down';
  const x = other ? R.beside.railX : R.railX;
  return (
    <>
      <Rail rep={rep} shown={shown} x={x} hipY={frame.hip[1]} />
      {other && otherFrame ? (
        <G opacity={R.beside.opacity}><Rail rep={other} shown={shown} x={x - R.railGhost} hipY={otherFrame.hip[1]} /></G>
      ) : <Line x1={x + R.railMark} x2={round(frame.hip[0])} y1={round(frame.hip[1])} y2={round(frame.hip[1])} stroke={C.thread} strokeWidth={R.line} strokeDasharray={R.guideDash} strokeLinecap="round" />}
      <Circle cx={round(frame.hip[0])} cy={round(frame.hip[1])} r={R.hipMark} fill={C.thread} stroke={C.paper} strokeWidth={S.jointStroke} />
    </>
  );
}

function Rail({ rep, shown, x, hipY }: { rep: RepReview; shown: 'up' | 'down'; x: number; hipY: number }) {
  const dots = useMemo(() => paceSteps(rep, shown, R.railStep), [rep, shown]);
  const passed = (y: number) => (shown === 'down' ? y <= hipY + 0.05 : y >= hipY - 0.05);
  return (
    <>
      <Line x1={x} x2={x} y1={round(dots[0].y)} y2={round(dots[dots.length - 1].y)} stroke={C.quiet} strokeWidth={R.guide} strokeLinecap="round" />
      {dots.map((dot) => <Circle key={dot.progress} cx={x} cy={round(dot.y)} r={passed(dot.y) ? R.railDotOn : R.railDot} fill={passed(dot.y) ? C.thread : C.quiet} />)}
      <Circle cx={x} cy={round(hipY)} r={R.railMark} fill={C.paper} stroke={C.thread} strokeWidth={R.thread} />
    </>
  );
}

function AngleLens({ frame }: { frame: ReviewFrame }) {
  const bones = [frame.shoulder, frame.hip, frame.knee, frame.ankle];
  return (
    <>
      <Polyline points={bones.map(pair).join(' ')} fill="none" stroke={C.ink} strokeWidth={S.boneWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={jointArc(frame.knee, frame.hip, frame.ankle).d} fill="none" stroke={C.ink} strokeWidth={S.arcWidth} strokeLinecap="round" />
      <Path d={jointArc(frame.hip, frame.shoulder, frame.knee).d} fill="none" stroke={C.ink} strokeWidth={S.arcWidth} strokeLinecap="round" />
      {bones.map((point, index) => (
        <Circle key={index} cx={round(point[0])} cy={round(point[1])} r={S.jointRadius} fill={C.paper} stroke={C.ink} strokeWidth={S.jointStroke} />
      ))}
    </>
  );
}

/* ---------------- the stage ---------------- */

/**
 * The scene, the figure and one lens, following `player`. `lens` null draws the figure and its bar only.
 */
export function FormStage({ player, lens, width, textPt = R.textPt, textScale = 1, label, testID }: {
  player: Player; lens: Lens | null; width: number; textPt?: number; textScale?: number; label?: string; testID?: string;
}) {
  const height = stageHeight(width, textScale);
  const words = usePlayer(player, (state) => stageWords(player.reps, state));
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label ?? words} style={{ width, height }}>
      <Scene width={width} height={height} />
      <Figure player={player} lens={lens} width={width} textPt={textPt} />
    </View>
  );
}

function Figure({ player, lens, width, textPt }: { player: Player; lens: Lens | null; width: number; textPt: number }) {
  const state = usePlayer(player, (current) => current);
  const { frame, progress, trail } = state;
  const rep = player.reps[state.index];
  const other = state.ghost !== null && state.ghost !== state.index ? player.reps[state.ghost] : null;
  const beside = other ? player.ghostFrame(lens === 'pace') : null;
  const unitsPerPt = width > 0 ? VIEW.width / width : 1;
  const path = lens === 'path' || lens === null;
  return (
    <Svg width={width} height={pictureHeight(width)} viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`} style={s.layer} {...hidden}>
      <G transform={`translate(${SHIFT} 0)`}>
        {other && beside ? (
          // It steps out from behind this rep, so it is plainly the same person doing the lift another time.
          <G transform={`translate(${round(-R.beside.step * state.ghostOut)} 0)`} opacity={R.beside.opacity}>
            <Shadow frame={beside} />
            {path ? <PathGuides rep={other} /> : null}
            <Lifter frame={beside} />
            {path ? <WholeThread rep={other} /> : null}
            {lens === 'depth' ? <DepthLens frame={beside} back={R.beside.kneeLineBack} end={beside.knee[0] + R.beside.kneeLineBack} /> : null}
            {lens === 'angles' ? <AngleLens frame={beside} /> : null}
            <Sleeve frame={beside} />
          </G>
        ) : null}
        <Shadow frame={frame} />
        {path ? <PathGuides rep={rep} /> : null}
        <Lifter frame={frame} />
        {path ? <PathLens rep={rep} frame={frame} progress={progress} trail={trail} unitsPerPt={unitsPerPt} textPt={textPt} lead={!other} /> : null}
        {lens === 'depth' ? <DepthLens frame={frame} back={other ? R.beside.kneeLineBack : undefined} /> : null}
        {lens === 'pace' ? <PaceLens rep={rep} frame={frame} progress={progress} other={other} otherFrame={beside} /> : null}
        {lens === 'angles' ? <AngleLens frame={frame} /> : null}
        <Sleeve frame={frame} />
      </G>
    </Svg>
  );
}

const Shadow = ({ frame }: { frame: ReviewFrame }) => (
  <Ellipse cx={REVIEW_ANCHOR[0] + 5} cy={REVIEW_FLOOR_Y + 1.5} rx={round(R.shadowWidth + R.shadowGrow * frame.depth)} ry={R.shadowHeight} fill={C.shadow} fillOpacity={R.shadowOpacity} />
);

/** The lifter in front of the far plate: solid paper behind them, so the face stays in the open. */
function Lifter({ frame }: { frame: ReviewFrame }) {
  const [x, y] = frame.bar.map(round);
  return (
    <>
      <Circle cx={x} cy={y} r={R.plate} fill={C.plate} stroke={C.paper} strokeWidth={S.cutEdge} />
      <Circle cx={x} cy={y} r={R.plate * R.plateRim} fill="none" stroke={C.plateRim} strokeWidth={R.plateRimWidth} />
      <PaperLifter solved={frame.solved} />
    </>
  );
}

/** The bar's near end: the point every path follows. */
const Sleeve = ({ frame }: { frame: ReviewFrame }) => (
  <Circle cx={round(frame.bar[0])} cy={round(frame.bar[1])} r={R.sleeve} fill={C.thread} stroke={C.paper} strokeWidth={R.sleeveEdge} />
);

function WholeThread({ rep }: { rep: RepReview }) {
  const d = useMemo(() => wholePath(rep), [rep]);
  return (
    <>
      <Path d={d} fill="none" stroke={C.paper} strokeWidth={R.threadCasing} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={d} fill="none" stroke={C.thread} strokeWidth={R.thread} strokeLinecap="round" strokeLinejoin="round" />
    </>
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
