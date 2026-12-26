// The paper figure with the tape round the part you chose. Choosing another part sends the tape along the body: it
// opens, passes the parts in between, and is drawn snug again at the new place while the arms fold out of its way.
// The figure is a flat side view. Tapping it picks the nearest part; the row of parts above does the same with labels.
import { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { RIG_PARTS, type PaperTone } from '../../shared/figure/rig';
import { useReduceMotion } from '../../shared/motionProvider';
import { t } from '../tokens';
import { bandAlong, bandAt, bandShape, looseness, PART_POSE, routeIndex, tailShape, type Band } from './measureBody';
import { MEASURE_KINDS, type MeasureKind } from './measureModel';
import { measure } from './measure.tokens';
import type { Pt } from './motion';
import { mixSolved } from './PaperLifter';

const S = measure.scene;
const C = measure.color;
const TONE: Record<PaperTone, string> = { skin: t.color.art.skin, shirt: t.color.art.shirt, trousers: t.color.art.trousers, shoe: t.color.art.shoe };
const CUT_EDGE = 1.6;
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
        <Path d={card.path} fill={TONE[card.tone]} stroke={t.color.surface} strokeWidth={CUT_EDGE} strokeLinejoin="round" />
      </G>
    );
  });
}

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

export type TailTarget = Readonly<{ at: Pt; way: Pt; width: number }>;

export const MeasureFigure = memo(function MeasureFigure({ kind, width, height, centreX, top, figureHeight, tail, onPick, testID }: {
  kind: MeasureKind; width: number; height: number;
  /** Where the figure stands: its middle across, the top of its head and its full height, in points. */
  centreX: number; top: number; figureHeight: number;
  /** Where the loose end becomes the big tape. Left out on a screen without one. */
  tail?: TailTarget; onPick?: (kind: MeasureKind) => void; testID?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const { pose, along, loose } = useTravel(kind);
  const scale = figureHeight / S.figureU;
  const originY = top + S.headU * scale;
  const band: Band = along % 1 === 0 ? bandAlong(along, pose) : bandAlong(along, pose);
  const half = band.half * (1 + S.loosen * loose);
  const shape = useMemo(() => bandShape(half), [half]);
  const onArm = along < 0.5;
  const onLeg = along > 3.5;
  const place = `translate(${n(band.x)} ${n(band.y - half * S.bandTilt * 0.5)}) rotate(${n(band.turn)})`;
  const radians = (band.turn * Math.PI) / 180;

  let ribbon: { edge: string; ticks: string } | null = null;
  if (tail) {
    // The loose end starts at the back of the band, going the way the tape is already going.
    const way: Pt = [-Math.cos(radians), -Math.sin(radians)];
    const start: Pt = [
      centreX + (band.x + way[0] * half * 0.94) * scale,
      originY + (band.y - half * S.bandTilt * 0.5 + way[1] * half * 0.94) * scale,
    ];
    ribbon = tailShape({ at: start, way, width: S.bandU * scale }, tail);
  }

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
    if (best) onPick?.(best);
  };

  return (
    <View testID={testID} style={[s.scene, { width, height }]} {...hidden}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id={`${id}-dawn`} cx="0.5" cy="0.5" rx="0.5" ry="0.5" fx="0.5" fy="0.5">
            {measure.gradient.dawn.map(([offset, color, opacity]) => <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />)}
          </RadialGradient>
        </Defs>
        <Rect x={centreX - figureHeight * 0.62} y={top - figureHeight * 0.1} width={figureHeight * 1.24} height={figureHeight * 1.16} fill={`url(#${id}-dawn)`} />
        <Ellipse cx={centreX + 6 * scale} cy={top + figureHeight - S.poolRy * 0.2} rx={figureHeight * S.poolRx} ry={S.poolRy} fill={C.pool} />
        <G transform={`translate(${n(centreX)} ${n(originY)}) scale(${n(scale * 1000) / 1000})`}>
          <Cards of={BEHIND} solved={pose} />
          {onArm || onLeg ? null : back}
          <Cards of={TRUNK} solved={pose} />
          {onLeg ? back : null}
          <Cards of={LEG} solved={pose} />
          {onArm ? <>{back}<Cards of={ARM} solved={pose} />{front}</> : <>{front}<Cards of={ARM} solved={pose} /></>}
        </G>
        {ribbon ? (
          <>
            <Path d={ribbon.edge} fill={C.tape} stroke={C.cutEdge} strokeWidth={S.bandEdge * 1.5} strokeLinejoin="round" />
            <Path d={ribbon.ticks} stroke={C.tapeInk} strokeWidth={S.tailTickWidth} strokeLinecap="round" fill="none" />
          </>
        ) : null}
        {onPick ? MEASURE_KINDS.filter((item) => item.value !== kind).map((item) => {
          const at = bandAt(item.value, pose);
          return (
            <Circle key={item.value} cx={centreX + at.x * scale} cy={originY + at.y * scale} r={S.spot} fill={C.spot} opacity={S.spotOpacity}
              stroke={C.spotEdge} strokeWidth={S.spotEdge} />
          );
        }) : null}
      </Svg>
      {onPick ? (
        <View testID={testID ? `${testID}-touch` : undefined} onStartShouldSetResponder={() => true} onResponderRelease={pick}
          style={[s.touch, { width: centreX * 2, height: top + figureHeight }]} />
      ) : null}
    </View>
  );
});

const s = StyleSheet.create({
  scene: { overflow: 'visible' },
  touch: { position: 'absolute', left: 0, top: 0, cursor: 'pointer' },
});
