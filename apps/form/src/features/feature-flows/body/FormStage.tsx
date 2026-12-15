// Review-stage renderer for the Open Mat paper rig. It draws one solved moment of a rep, side on, with the
// overlays a lifter checks against: the bones and joints, the angle at the knee and hip, the mid-foot line,
// the knee line (depth) and the bar's path so far.
//
// This is a figure renderer, like `figure/PaperRigSvg.tsx`: it draws the same cards from the same solver
// (`figure/rig.ts`) in one static SVG. Screens render <FormStage /> and never touch card paths themselves.
// The picture is one labelled image for assistive tech; the screen repeats every reading as text.
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Polyline, Text as SvgText } from 'react-native-svg';
import { RIG_PAINT_ORDER, RIG_PARTS, type PaperTone } from '../../shared/figure/rig';
import { GradientFill } from '../kit';
import { flow, t } from '../tokens';
import {
  barPath, REVIEW_ANCHOR, REVIEW_FLOOR_Y, REVIEW_LINE_X, reviewFrame, type Point, type RepReview,
} from './reviewModel';

const TONE: Record<PaperTone, string> = {
  skin: t.color.art.skin,
  shirt: t.color.art.shirt,
  trousers: t.color.art.trousers,
  shoe: t.color.art.shoe,
};
const S = flow.stage;
const round = (value: number) => Math.round(value * 10) / 10;
const pair = ([x, y]: Point) => `${round(x)} ${round(y)}`;

function unit(from: Point, to: Point): Point {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy) || 1;
  return [dx / length, dy / length];
}

/** The arc at `joint` between the bones to `a` and `b`, and a spot just outside the joint for its reading. */
function jointArc(joint: Point, a: Point, b: Point): { d: string; label: Point } {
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
  return {
    d: `M ${pair(start)} A ${S.arcRadius} ${S.arcRadius} 0 0 ${sweep} ${pair(end)}`,
    label: [joint[0] - (bx / length) * S.labelOffset, joint[1] - (by / length) * S.labelOffset],
  };
}

function Reading({ at, text }: { at: Point; text: string }) {
  const common = {
    x: round(at[0]), y: round(at[1] + S.labelLift), fontSize: S.labelSize, fontFamily: flow.font.numeral, textAnchor: 'middle' as const,
  };
  return (
    <>
      <SvgText {...common} fill="none" stroke={flow.color.stageLabelHalo} strokeWidth={S.labelHalo} strokeLinejoin="round">{text}</SvgText>
      <SvgText {...common} fill={flow.color.stageLabel}>{text}</SvgText>
    </>
  );
}

/** One moment of a rep. `progress` runs 0–1 through the rep; the same value always draws the same picture. */
export function FormStage({ rep, progress, label, testID }: { rep: RepReview; progress: number; label: string; testID?: string }) {
  const frame = useMemo(() => reviewFrame(rep, progress), [rep, progress]);
  const path = useMemo(() => barPath(rep, S.pathSamples), [rep]);
  const travelled = useMemo(() => {
    const count = Math.floor(progress * S.pathSamples);
    return [...path.slice(0, count + 1), frame.bar].map(pair).join(' ');
  }, [path, progress, frame]);
  const knee = jointArc(frame.knee, frame.hip, frame.ankle);
  const hip = jointArc(frame.hip, frame.shoulder, frame.knee);
  const bones = [frame.shoulder, frame.hip, frame.knee, frame.ankle];
  const matX = REVIEW_ANCHOR[0] + S.matDrop * 3;
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={s.stage}>
      <GradientFill stops={flow.gradient.stage} />
      <Svg width="100%" height="100%" viewBox={`0 0 ${S.boxWidth} ${S.boxHeight}`} style={s.canvas}>
        <G transform={`translate(${S.rigShift} 0)`}>
          <Ellipse cx={matX} cy={REVIEW_FLOOR_Y + S.matDrop} rx={S.matWidth} ry={S.matHeight} fill={flow.color.stageFloor} />

          <Line x1={REVIEW_LINE_X} x2={REVIEW_LINE_X} y1={REVIEW_FLOOR_Y} y2={REVIEW_FLOOR_Y - S.guideRise}
            stroke={flow.color.stageGuide} strokeWidth={S.guideWidth} strokeDasharray={S.guideDash} strokeLinecap="round" />
          <Path d={`M ${REVIEW_LINE_X - S.caret} ${REVIEW_FLOOR_Y + S.caret * 2} L ${REVIEW_LINE_X} ${REVIEW_FLOOR_Y + S.caret} L ${REVIEW_LINE_X + S.caret} ${REVIEW_FLOOR_Y + S.caret * 2} Z`}
            fill={flow.color.stageGuide} />
          <Polyline points={path.map(pair).join(' ')} fill="none" stroke={flow.color.stageGhost} strokeWidth={S.ghostWidth}
            strokeDasharray={S.ghostDash} strokeLinecap="round" strokeLinejoin="round" />

          {RIG_PAINT_ORDER.map((index) => {
            const card = RIG_PARTS[index];
            const [px, py] = card.pivot;
            const x = frame.solved[index * 3];
            const y = frame.solved[index * 3 + 1];
            const rotation = frame.solved[index * 3 + 2];
            return (
              <G key={card.id} transform={`translate(${round(x - px)} ${round(y - py)}) rotate(${round(rotation)} ${px} ${py})`}>
                <Path d={card.path} fill={TONE[card.tone]} stroke={t.color.surface} strokeWidth={S.cutEdge} strokeLinejoin="round" />
              </G>
            );
          })}

          <Line x1={round(frame.hip[0] - S.depthBack)} x2={round(frame.knee[0] + S.depthAhead)} y1={round(frame.knee[1])} y2={round(frame.knee[1])}
            stroke={flow.color.stageDepth} strokeWidth={S.depthWidth} strokeDasharray={S.depthDash} strokeLinecap="round" />

          <Circle cx={round(frame.bar[0])} cy={round(frame.bar[1])} r={S.plateRadius} fill={flow.color.plateFill} fillOpacity={S.plateOpacity}
            stroke={flow.color.plate} strokeWidth={S.plateWidth} />
          <Polyline points={travelled} fill="none" stroke={flow.color.stagePath} strokeWidth={S.pathWidth} strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={round(frame.bar[0])} cy={round(frame.bar[1])} r={S.sleeveRadius} fill={flow.color.stagePath} stroke={t.color.surface} strokeWidth={S.jointStroke} />

          <Polyline points={bones.map(pair).join(' ')} fill="none" stroke={flow.color.stageBone} strokeWidth={S.boneWidth} strokeLinecap="round" strokeLinejoin="round" />
          <Path d={knee.d} fill="none" stroke={flow.color.stageBone} strokeWidth={S.arcWidth} strokeLinecap="round" />
          <Path d={hip.d} fill="none" stroke={flow.color.stageBone} strokeWidth={S.arcWidth} strokeLinecap="round" />
          {bones.map((point, index) => (
            <Circle key={index} cx={round(point[0])} cy={round(point[1])} r={S.jointRadius} fill={flow.color.stageJoint}
              stroke={flow.color.stageBone} strokeWidth={S.jointStroke} />
          ))}
          <Reading at={knee.label} text={`${frame.kneeAngle}°`} />
          <Reading at={hip.label} text={`${frame.hipAngle}°`} />
        </G>
      </Svg>
    </View>
  );
}

/** Keys for the stage's three lines, as real text so they scale and are read aloud. */
export const STAGE_LEGEND = [
  { key: 'path', label: 'Bar path' },
  { key: 'line', label: 'Mid-foot line' },
  { key: 'depth', label: 'Knee line' },
] as const;

export function StageKey({ kind }: { kind: (typeof STAGE_LEGEND)[number]['key'] }) {
  const mid = S.legendKeyHeight / 2;
  return (
    <Svg width={S.legendKey} height={S.legendKeyHeight} viewBox={`0 0 ${S.legendKey} ${S.legendKeyHeight}`}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {kind === 'path' ? <Line x1={1} x2={S.legendKey - 1} y1={mid} y2={mid} stroke={flow.color.stagePath} strokeWidth={S.pathWidth} strokeLinecap="round" /> : null}
      {kind === 'line' ? <Line x1={1} x2={S.legendKey - 1} y1={mid} y2={mid} stroke={flow.color.stageGuide} strokeWidth={S.guideWidth} strokeDasharray={S.guideDash} strokeLinecap="round" /> : null}
      {kind === 'depth' ? <Line x1={1} x2={S.legendKey - 1} y1={mid} y2={mid} stroke={flow.color.stageDepth} strokeWidth={S.depthWidth} strokeDasharray={S.depthDash} strokeLinecap="round" /> : null}
    </Svg>
  );
}

const s = StyleSheet.create({
  // Positioned like the gradient under it: on web a bare <svg> would paint below that positioned layer.
  canvas: { ...StyleSheet.absoluteFill },
  stage: {
    alignSelf: 'stretch', aspectRatio: S.boxWidth / S.boxHeight, borderRadius: S.radius, borderCurve: 'continuous', overflow: 'hidden',
    backgroundColor: flow.color.plateFill,
  },
});
