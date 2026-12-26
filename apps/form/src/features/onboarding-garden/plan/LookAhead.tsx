// The weeks ahead: slide the marker along the stem, a week at a time, and the garden above opens as it would if the workouts
// were done. It answers while you drag, and every stop can also be tapped or stepped through with a screen reader.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { FlowerMark } from '../garden/FlowerMark';
import type { StepProps } from '../steps/types';
import { space } from '../tokens';
import { Txt, useGardenUi } from '../ui';
import { plan as P, planMotion as M } from './plantokens';
import { aheadWords, flowerOf } from './words';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const WEEKS = [0, 1, 2, 3, 4] as const;
type Week = (typeof WEEKS)[number];
const LABELS = ['Today', 'Week 1', 'Week 2', 'Week 3', 'Week 4'] as const;
/** How open the little flower at each stop is. */
const OPEN = [0.08, 0.5, 0.68, 0.86, 1] as const;
/** Lets a finger scroll the page up and down while a sideways drag moves the marker. */
const sideways = (Platform.OS === 'web' ? { touchAction: 'pan-y' } : {}) as ViewStyle;

export function LookAhead({ answers, session, updateSession, breeze }: StepProps) {
  const { color, clear, reduceMotion, large } = useGardenUi();
  const [width, setWidth] = useState(0);
  const week = session.week;
  const at = useSharedValue<number>(week);
  const edge = P.ahead.marker / 2 + space.s4;
  const cell = width > 0 ? (width - edge * 2) / (WEEKS.length - 1) : 0;

  const live = useRef({ week, cell, start: 0, dragging: false });
  live.current.week = week;
  live.current.cell = cell;
  const settle = (to: number) => { at.value = reduceMotion ? to : withSpring(to, { ...M.roll, reduceMotion: ReduceMotion.Never }); };
  const choose = (next: Week) => {
    if (next !== live.current.week) { live.current.week = next; updateSession({ week: next }); breeze(); }
  };
  const act = useRef({ settle, choose });
  act.current = { settle, choose };
  useEffect(() => { if (!live.current.dragging) act.current.settle(week); }, [week]);

  // One small move of the marker, so it looks like something you can move. A touch always wins over it.
  useEffect(() => {
    if (reduceMotion || live.current.week !== 0) return;
    at.value = withDelay(M.hint.wait, withSequence(withTiming(M.hint.reach, { duration: M.hint.out, reduceMotion: ReduceMotion.Never }), withSpring(0, { ...M.nod, reduceMotion: ReduceMotion.Never })));
  }, [at, reduceMotion]);

  const pan = useMemo(() => {
    const place = (dx: number) => Math.max(0, Math.min(WEEKS.length - 1, live.current.start + (live.current.cell ? dx / live.current.cell : 0)));
    const drop = (dx: number) => {
      const to = Math.round(place(dx)) as Week;
      live.current.dragging = false;
      act.current.choose(to);
      act.current.settle(to);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 4 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => { live.current.start = live.current.week; live.current.dragging = true; },
      onPanResponderMove: (_, g) => { const x = place(g.dx); at.value = x; act.current.choose(Math.round(x) as Week); },
      onPanResponderRelease: (_, g) => drop(g.dx),
      onPanResponderTerminate: (_, g) => drop(g.dx),
      onPanResponderTerminationRequest: () => false,
    });
  }, [at]);

  const line = useMemo(() => stem(edge, cell), [edge, cell]);
  const grown = useAnimatedProps(() => ({ strokeDashoffset: line.length * (1 - at.value / (WEEKS.length - 1)) }), [line]);
  const sliding = useAnimatedStyle(() => ({ transform: [{ translateX: edge + at.value * cell - P.ahead.marker / 2 }] }), [cell, edge]);
  return (
    <View style={s.root}>
      <Txt role="small" tone="earth" align="center" accessibilityLiveRegion="polite" testID="garden-ahead-words">{aheadWords(answers, week)}</Txt>
      <View {...pan.panHandlers} style={sideways} testID="garden-ahead" onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        accessible={Platform.OS !== 'web'} accessibilityRole="adjustable" accessibilityLabel="See the weeks ahead" accessibilityValue={{ text: `${LABELS[week]}. ${aheadWords(answers, week)}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => { const next = week + (event.nativeEvent.actionName === 'increment' ? 1 : -1); if (next >= 0 && next <= 4) choose(next as Week); }}>
        <View style={s.track} pointerEvents="none">
          {width ? (
            <Svg width={width} height={P.ahead.row} style={s.over}>
              <Path d={line.d} stroke={color.root} strokeWidth={P.ahead.line} strokeLinecap="round" fill="none" />
              <AnimatedPath d={line.d} stroke={color.stem} strokeWidth={P.ahead.line} strokeLinecap="round" fill="none" strokeDasharray={line.length} animatedProps={grown} />
            </Svg>
          ) : null}
          {width ? WEEKS.map((stop) => (
            <View key={stop} style={[s.over, { left: edge + stop * cell - P.ahead.stops[stop] / 2, top: (P.ahead.row - P.ahead.stops[stop]) / 2 }]}>
              <FlowerMark kind={flowerOf(answers, stop)} size={P.ahead.stops[stop]} open={OPEN[stop]} clear={clear} />
            </View>
          )) : null}
          {width ? <Reanimated.View style={[s.marker, { backgroundColor: color.paper, borderColor: color.act }, sliding]} /> : null}
        </View>
        <View style={s.columns}>
          {WEEKS.map((stop) => (
            <Pressable key={stop} testID={`garden-week-${stop}`} accessibilityRole="button" accessibilityState={{ selected: stop === week }} accessibilityLabel={`${LABELS[stop]}. ${aheadWords(answers, stop)}`}
              onPress={() => choose(stop)} style={s.column}>
              <Txt role={stop === week ? 'label' : 'small'} tone="earth" align="center">{large ? (stop ? String(stop) : 'Now') : LABELS[stop]}</Txt>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

/** A gently waving stem through every stop, and how long it is. */
function stem(edge: number, cell: number): { d: string; length: number } {
  const mid = P.ahead.row / 2;
  const wave = 6;
  let d = `M${edge} ${mid}`;
  let length = 0;
  for (let i = 0; i < WEEKS.length - 1; i += 1) {
    const x = edge + i * cell;
    const lift = i % 2 ? wave : -wave;
    d += ` Q${x + cell / 2} ${mid + lift * 2} ${x + cell} ${mid}`;
    length += Math.sqrt(cell * cell + (16 / 3) * lift * lift);
  }
  return { d, length: Math.max(1, length + 1) };
}

const s = StyleSheet.create({
  root: { gap: space.s2 },
  over: { position: 'absolute', left: 0, top: 0 },
  marker: { position: 'absolute', left: 0, top: (P.ahead.row - P.ahead.marker) / 2, width: P.ahead.marker, height: P.ahead.marker, borderRadius: P.ahead.marker, borderWidth: P.ahead.ring },
  track: { height: P.ahead.row },
  // The columns reach up over the track, so each stop is one tall target.
  columns: { flexDirection: 'row', marginTop: -P.ahead.row, marginHorizontal: -space.s6 },
  column: { flex: 1, paddingTop: P.ahead.row },
});
