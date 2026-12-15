// Review-stage renderer for the Open Mat paper rig. It draws one solved moment of a rep, side on, with the
// overlays a lifter checks against: the bones and joints, the angle at the knee and hip, the mid-foot line,
// the knee line (depth), the bar's path so far and its live drift from the line.
//
// Readings are pills sized in screen points, not stage units, so they stay the same crisp size at any width
// (see `stageLayout.ts`, which places them). Two badges name the moment of the rep (top left) and where the
// hip is against the knee line (bottom right).
//
// This is a figure renderer, like `figure/PaperRigSvg.tsx`: it draws the same cards from the same solver
// (`figure/rig.ts`) in one static SVG. Screens render <FormStage /> and never touch card paths themselves.
// The picture is one labelled image for assistive tech; the screen repeats every reading as text.
import { useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { RIG_PAINT_ORDER, RIG_PARTS, type PaperTone } from '../../shared/figure/rig';
import { GradientFill } from '../kit';
import { flow, t } from '../tokens';
import {
  barPath, REVIEW_ANCHOR, REVIEW_FLOOR_Y, REVIEW_LINE_X, reviewFrame, type Point, type RepReview,
} from './reviewModel';
import { stageOverlays, type Pill } from './stageLayout';

const TONE: Record<PaperTone, string> = {
  skin: t.color.art.skin,
  shirt: t.color.art.shirt,
  trousers: t.color.art.trousers,
  shoe: t.color.art.shoe,
};
const S = flow.stage;
const round = (value: number) => Math.round(value * 10) / 10;
const pair = ([x, y]: Point) => `${round(x)} ${round(y)}`;

/** A reading in its pill. `lead` keeps room ahead of the words for a dot (the phase badge). */
function Reading({ pill, fill, ink, outline, outlineWidth, lead = 0 }: {
  pill: Pill; fill: string; ink: string; outline?: string; outlineWidth: number; lead?: number;
}) {
  const { box, size, text } = pill;
  const middle = box.y + box.h / 2;
  const radius = box.h / 2;
  const wordsAt = lead ? box.x + (S.pillPadEm + lead) * size : box.x + box.w / 2;
  return (
    <>
      <Rect x={round(box.x)} y={round(box.y)} width={round(box.w)} height={round(box.h)} rx={round(radius)} fill={fill}
        stroke={outline} strokeWidth={outline ? outlineWidth : undefined} />
      {lead ? <Circle cx={round(box.x + (S.pillPadEm + S.hudDotEm) * size)} cy={round(middle)} r={round(S.hudDotEm * size)} fill={flow.color.stagePath} /> : null}
      <SvgText x={round(wordsAt)} y={round(middle + S.baselineEm * size)} fontSize={round(size)} fontFamily={flow.font.numeral}
        textAnchor={lead ? 'start' : 'middle'} fill={ink}>{text}</SvgText>
    </>
  );
}

/** One moment of a rep. `progress` runs 0–1 through the rep; the same value always draws the same picture. */
export function FormStage({ rep, progress, label, testID }: { rep: RepReview; progress: number; label: string; testID?: string }) {
  // Stage units per screen point, once the stage has been measured (1 until then, and in tests).
  const [width, setWidth] = useState(0);
  const unitsPerPt = width > 0 ? S.boxWidth / width : 1;
  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    setWidth((current) => (current === next ? current : next));
  };
  const frame = useMemo(() => reviewFrame(rep, progress), [rep, progress]);
  const overlays = useMemo(() => stageOverlays(rep, frame, progress, unitsPerPt), [rep, frame, progress, unitsPerPt]);
  const path = useMemo(() => barPath(rep, S.pathSamples), [rep]);
  const travelled = useMemo(() => {
    const count = Math.floor(progress * S.pathSamples);
    return [...path.slice(0, count + 1), frame.bar].map(pair).join(' ');
  }, [path, progress, frame]);
  const bones = [frame.shoulder, frame.hip, frame.knee, frame.ankle];
  const matX = REVIEW_ANCHOR[0] + S.matDrop * 3;
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={s.stage} onLayout={onLayout}>
      <GradientFill stops={flow.gradient.stage} />
      <Svg width="100%" height="100%" viewBox={`0 0 ${S.boxWidth} ${S.boxHeight}`} style={s.canvas}>
        <G transform={`translate(${S.rigShift} 0)`}>
          <Ellipse cx={matX} cy={REVIEW_FLOOR_Y + S.matDrop} rx={S.matWidth} ry={S.matHeight} fill={flow.color.stageFloor} />

          <Line x1={REVIEW_LINE_X} x2={REVIEW_LINE_X} y1={REVIEW_FLOOR_Y} y2={S.guideTop}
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
          <Path d={overlays.arcs.knee} fill="none" stroke={flow.color.stageBone} strokeWidth={S.arcWidth} strokeLinecap="round" />
          <Path d={overlays.arcs.hip} fill="none" stroke={flow.color.stageBone} strokeWidth={S.arcWidth} strokeLinecap="round" />
          {bones.map((point, index) => (
            <Circle key={index} cx={round(point[0])} cy={round(point[1])} r={S.jointRadius} fill={flow.color.stageJoint}
              stroke={flow.color.stageBone} strokeWidth={S.jointStroke} />
          ))}
        </G>

        {overlays.drift ? (
          <G>
            <Line x1={round(overlays.drift.x1)} x2={round(overlays.drift.x2)} y1={round(overlays.drift.y)} y2={round(overlays.drift.y)}
              stroke={flow.color.driftFill} strokeWidth={S.dimWidth} strokeLinecap="round" />
            {[overlays.drift.x1, overlays.drift.x2].map((x) => (
              <Line key={x} x1={round(x)} x2={round(x)} y1={round(overlays.drift!.y - S.dimTick)} y2={round(overlays.drift!.y + S.dimTick)}
                stroke={flow.color.driftFill} strokeWidth={S.dimWidth} strokeLinecap="round" />
            ))}
            <Line x1={round(overlays.drift.witness.x)} x2={round(overlays.drift.witness.x)} y1={round(overlays.drift.witness.y1)}
              y2={round(overlays.drift.witness.y2 + S.dimTick)} stroke={flow.color.driftFill} strokeWidth={S.dimWidth} strokeLinecap="round" />
            <Reading pill={overlays.drift.pill} fill={flow.color.driftFill} ink={flow.color.driftText} outlineWidth={overlays.stroke} />
          </G>
        ) : null}

        <Reading pill={overlays.knee} fill={flow.color.stageLabelHalo} ink={flow.color.stageLabel} outline={flow.color.stageGuide} outlineWidth={overlays.stroke} />
        <Reading pill={overlays.hip} fill={flow.color.stageLabelHalo} ink={flow.color.stageLabel} outline={flow.color.stageGuide} outlineWidth={overlays.stroke} />
        <Reading pill={overlays.phase} lead={overlays.phase.lead} fill={flow.color.hudFill} ink={flow.color.hudText} outlineWidth={overlays.stroke} />
        <Reading pill={overlays.depth} fill={flow.color.stageLabelHalo} ink={flow.color.stageLabel} outline={flow.color.stageGuide} outlineWidth={overlays.stroke} />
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
