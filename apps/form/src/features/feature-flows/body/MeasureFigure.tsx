// The paper figure with the tape round the part you chose. Choosing another part sends the tape along the body: it
// opens, passes the parts in between, and is drawn snug again at the new place while the arms fold out of its way.
// The figure is a flat side view. Tapping it picks the nearest part; the row of parts above does the same with labels.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Reanimated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { RIG_PARTS } from '../../shared/figure/rig';
import { useReduceMotion } from '../../shared/motionProvider';
import { bandAlong, bandAt, bandShape, looseness, PART_POSE, routeIndex, stitchPath, tailShape, type TapeEnd } from './measureBody';
import { MEASURE_KINDS, type MeasureKind } from './measureModel';
import { measure } from './measure.tokens';
import type { Pt } from './motion';
import { mixSolved, PaperCard } from './PaperLifter';

const S = measure.scene;
const C = measure.color;
/** The same person as on every Body screen. A card's drawing never changes, only where it is, so it is kept while the figure moves. */
const Card = memo(PaperCard);
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
const n = (value: number) => Math.round(value * 100) / 100;

/** Card groups, back to front. The tape slips between them: under an arm that is in the way, over everything else. */
const BEHIND = [6, 7, 8, 12, 13, 14] as const;
const TRUNK = [1, 2, 0] as const;
const LEG = [9, 10, 11] as const;
const ARM = [3, 4, 5] as const;

function Cards({ of, solved }: { of: readonly number[]; solved: readonly number[] }) {
  return of.map((index) => {
    const card = RIG_PARTS[index];
    const [px, py] = card.pivot;
    return (
      <G key={card.id} transform={`translate(${n(solved[index * 3] - px)} ${n(solved[index * 3 + 1] - py)}) rotate(${n(solved[index * 3 + 2])} ${px} ${py})`}>
        <Card index={index} />
      </G>
    );
  });
}

const STITCH = { fill: 'none', stroke: C.stitch, strokeWidth: S.stitch, strokeDasharray: S.stitchDash, strokeLinecap: 'round', opacity: S.stitchOpacity } as const;

type Frame = { pose: readonly number[]; along: number; loose: number };
const settle = (u: number) => 1 - (1 - u) ** 3;
const glide = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);

/** The figure and its tape on their way to `kind`. Reduce Motion: already there. */
function useTravel(kind: MeasureKind): Frame {
  const reduce = useReduceMotion();
  const rest: Frame = { pose: PART_POSE[kind], along: routeIndex(kind), loose: 0 };
  const [frame, setFrame] = useState<Frame>(rest);
  const now = useRef(frame);
  now.current = frame;
  useEffect(() => {
    const from = now.current;
    const to = routeIndex(kind);
    if (from.along === to && from.loose === 0) return undefined;
    if (reduce) { setFrame({ pose: PART_POSE[kind], along: to, loose: 0 }); return undefined; }
    const duration = S.travelMs + S.travelPartMs * Math.abs(to - from.along);
    let startedAt: number | null = null;
    let id = requestAnimationFrame(function tick(time: number) {
      startedAt ??= time;
      const u = Math.min(1, (time - startedAt) / duration);
      const move = glide(Math.min(1, u / 0.8));
      setFrame(u >= 1 ? { pose: PART_POSE[kind], along: to, loose: 0 }
        : { pose: mixSolved(from.pose, PART_POSE[kind], settle(Math.min(1, u / 0.7))), along: from.along + (to - from.along) * move, loose: looseness(u) });
      if (u < 1) id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [kind, reduce]);
  return reduce ? rest : frame;
}

const AnimatedPath = Reanimated.createAnimatedComponent(Path);

/** The ticks on the loose end run with the big tape, so that the two are plainly one piece. */
function TailTicks({ d, at }: { d: string; at: SharedValue<number> }) {
  const step = measure.tape.step;
  const slide = useAnimatedProps(() => ({ strokeDashoffset: at.value * step }));
  return <AnimatedPath d={d} fill="none" stroke={C.tapeInk} strokeWidth={S.tailTick} strokeDasharray={[S.tailTickWidth, step - S.tailTickWidth]} animatedProps={slide} />;
}

export const MeasureFigure = memo(function MeasureFigure({ kind, width, height, centreX, top, figureHeight, tail, at, onPick, testID }: {
  kind: MeasureKind; width: number; height: number;
  /** Where the figure stands: its middle across, the top of its head and its full height, in points. */
  centreX: number; top: number; figureHeight: number;
  /** Where the loose end becomes the big tape. Left out on a screen without one. */
  tail?: TapeEnd; at?: SharedValue<number>; onPick?: (kind: MeasureKind) => void; testID?: string;
}) {
  const { pose, along, loose } = useTravel(kind);
  const scale = figureHeight / S.figureU;
  const originY = top + S.headU * scale;
  const band = bandAlong(along, pose);
  const half = band.half * (1 + S.loosen * loose);
  const shape = useMemo(() => bandShape(half), [half]);
  const onArm = along < 0.5;
  const onLeg = along > 3.5;
  const place = `translate(${n(band.x)} ${n(band.y - half * S.bandTilt * 0.5)}) rotate(${n(band.turn)})`;
  const radians = (band.turn * Math.PI) / 180;

  let ribbon: ReturnType<typeof tailShape> | null = null;
  if (tail) {
    // The loose end starts at the back of the band, going the way the tape is already going.
    const way: Pt = [-Math.cos(radians), -Math.sin(radians)];
    const start: Pt = [
      centreX + (band.x + way[0] * half * 0.94) * scale,
      originY + (band.y - half * S.bandTilt * 0.5 + way[1] * half * 0.94) * scale,
    ];
    ribbon = tailShape({ at: start, way, width: S.bandU * scale }, tail);
  }

  // Every other part shows a line of stitches where the tape can go.
  const others = MEASURE_KINDS.filter((item) => item.value !== kind).map((item) => {
    const spot = bandAt(item.value, pose);
    return { kind: item.value, place: `translate(${n(spot.x)} ${n(spot.y)}) rotate(${n(spot.turn)})`, d: stitchPath(spot.half - S.bandClearU * 2) };
  });
  const stitches = others.filter((item) => item.kind !== 'upper_arm');
  const armStitch = others.find((item) => item.kind === 'upper_arm');

  const back = <G transform={place}><Path d={shape.back} fill={C.tapeBack} opacity={S.backOpacity} /></G>;
  const front = (
    <G transform={place}>
      <Path d={shape.front} fill={C.tape} stroke={C.cutEdge} strokeWidth={S.bandEdge} strokeLinejoin="round" />
      <Path d={shape.ticks} stroke={C.tapeInk} strokeWidth={S.tickWidthU} strokeLinecap="round" fill="none" />
    </G>
  );

  const pick = (event: GestureResponderEvent) => {
    const { locationX, locationY } = event.nativeEvent;
    const x = (locationX - centreX) / scale;
    const y = (locationY - originY) / scale;
    let best: MeasureKind | null = null;
    let near = Infinity;
    for (const item of MEASURE_KINDS) {
      const at = bandAt(item.value, pose);
      const away = Math.hypot(at.x - x, at.y - y);
      if (away < near) { near = away; best = item.value; }
    }
    if (best && near * scale <= S.tapReach) onPick?.(best);
  };

  return (
    <View testID={testID} style={[s.scene, { width, height }]} {...hidden}>
      <Svg width={width} height={height}>
        <Circle cx={centreX} cy={top + figureHeight * 0.46} r={figureHeight * S.discR} fill={C.wash} opacity={S.discOpacity} />
        <Ellipse cx={centreX + 6 * scale} cy={top + figureHeight - S.poolRy * 0.2} rx={figureHeight * S.poolRx} ry={S.poolRy} fill={C.pool} />
        <G transform={`translate(${n(centreX)} ${n(originY)}) scale(${n(scale * 1000) / 1000})`}>
          <Cards of={BEHIND} solved={pose} />
          {onArm || onLeg ? null : back}
          <Cards of={TRUNK} solved={pose} />
          {onLeg ? back : null}
          <Cards of={LEG} solved={pose} />
          {onPick ? stitches.map((item) => <Path key={item.kind} transform={item.place} d={item.d} {...STITCH} />) : null}
          {onArm ? <>{back}<Cards of={ARM} solved={pose} />{front}</> : <>{front}<Cards of={ARM} solved={pose} /></>}
          {onPick && armStitch ? <Path transform={armStitch.place} d={armStitch.d} {...STITCH} /> : null}
        </G>
        {ribbon ? (
          <>
            <Path d={ribbon.fill} fill={C.tape} />
            <Path d={ribbon.rule} fill="none" stroke={C.tapeInk} strokeWidth={measure.tape.ruleWidth} opacity={measure.tape.ruleOpacity} />
            <Path d={ribbon.edges} fill="none" stroke={C.cutEdge} strokeWidth={measure.tape.edgeWidth} strokeLinejoin="round" />
          </>
        ) : null}
      </Svg>
      {ribbon && at ? <View style={s.over}><Svg width={width} height={height}><TailTicks d={ribbon.ticks} at={at} /></Svg></View> : null}
      {onPick ? (
        <View testID={testID ? `${testID}-touch` : undefined} onStartShouldSetResponder={() => true} onResponderRelease={pick}
          style={[s.touch, { width: centreX * 2, height: top + figureHeight }]} />
      ) : null}
    </View>
  );
});

const s = StyleSheet.create({
  scene: { overflow: 'visible' },
  over: { position: 'absolute', left: 0, top: 0 },
  touch: { position: 'absolute', left: 0, top: 0, cursor: 'pointer' },
});
