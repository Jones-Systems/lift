// The weeks ahead: slide the marker along the line, a week at a time, and the garden above shows it as if those workouts
// were done. It answers while you drag, and every stop can also be tapped or stepped through with a screen reader.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import type { StepProps } from '../steps/types';
import { space } from '../tokens';
import { Txt, useGardenUi } from '../ui';
import { plan as P, planMotion as M } from './plantokens';
import { aheadWords } from './words';

const WEEKS = [0, 1, 2, 3, 4] as const;
type Week = (typeof WEEKS)[number];
const LABELS = ['Today', 'Week 1', 'Week 2', 'Week 3', 'Week 4'] as const;
/** Lets a finger scroll the page up and down while a sideways drag moves the marker. */
const sideways = (Platform.OS === 'web' ? { touchAction: 'pan-y' } : {}) as ViewStyle;

export function LookAhead({ answers, session, updateSession }: StepProps) {
  const { color, clear, reduceMotion, large } = useGardenUi();
  const [width, setWidth] = useState(0);
  const week = session.week;
  const at = useSharedValue<number>(week);
  // Every stop sits over the middle of its own label.
  const edge = Math.max(P.ahead.marker / 2, (width + space.s6 * 2) / (WEEKS.length * 2) - space.s6);
  const cell = width > 0 ? (width - edge * 2) / (WEEKS.length - 1) : 0;

  const live = useRef({ week, cell, start: 0, dragging: false });
  live.current.week = week;
  live.current.cell = cell;
  const settle = (to: number) => { at.value = reduceMotion ? to : withSpring(to, { ...M.slide, reduceMotion: ReduceMotion.Never }); };
  const choose = (next: Week) => {
    if (next !== live.current.week) { live.current.week = next; updateSession({ week: next }); }
  };
  const act = useRef({ settle, choose });
  act.current = { settle, choose };
  useEffect(() => { if (!live.current.dragging) act.current.settle(week); }, [week]);

  // One small move of the marker, so it looks like something you can move. A touch always wins over it.
  useEffect(() => {
    if (reduceMotion || live.current.week !== 0) return;
    at.value = withDelay(M.hint.wait, withSequence(withTiming(M.hint.reach, { duration: M.hint.out, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never }), withTiming(0, { duration: M.hint.back, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never })));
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

  const filled = useAnimatedStyle(() => ({ transform: [{ scaleX: at.value / (WEEKS.length - 1) }] }));
  const sliding = useAnimatedStyle(() => ({ transform: [{ translateX: edge + at.value * cell - P.ahead.marker / 2 }] }), [cell, edge]);
  return (
    <View style={s.root}>
      <Txt role="small" tone="earth" align="center" accessibilityLiveRegion="polite" testID="garden-ahead-words">{aheadWords(answers, week)}</Txt>
      <View {...pan.panHandlers} style={sideways} testID="garden-ahead" onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        accessible={Platform.OS !== 'web'} accessibilityRole="adjustable" accessibilityLabel="See the weeks ahead" accessibilityValue={{ text: `${LABELS[week]}. ${aheadWords(answers, week)}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => { const next = week + (event.nativeEvent.actionName === 'increment' ? 1 : -1); if (next >= 0 && next <= 4) choose(next as Week); }}>
        <View style={s.track} pointerEvents="none">
          <View style={[s.line, { left: edge, right: edge, backgroundColor: clear ? color.ink : color.root }]} />
          <Reanimated.View style={[s.line, s.filled, { left: edge, right: edge, backgroundColor: color.act }, filled]} />
          {width ? WEEKS.map((stop) => (
            <View key={stop} style={[s.stop, { left: edge + stop * cell - P.ahead.stop / 2, backgroundColor: stop <= week ? color.act : clear ? color.ink : color.root }]} />
          )) : null}
          {width ? <Reanimated.View style={[s.marker, { backgroundColor: color.paper, borderColor: color.act }, sliding]} /> : null}
        </View>
        <View style={s.columns}>
          {WEEKS.map((stop) => (
            <Pressable key={stop} testID={`garden-week-${stop}`} accessibilityRole="button" aria-selected={stop === week} accessibilityLabel={`${LABELS[stop]}. ${aheadWords(answers, stop)}`}
              onPress={() => choose(stop)} style={s.column}>
              <Txt role={stop === week ? 'label' : 'small'} tone="earth" align="center">{large ? (stop ? String(stop) : 'Now') : LABELS[stop]}</Txt>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { gap: space.s2 },
  line: { position: 'absolute', top: (P.ahead.row - P.ahead.line) / 2, height: P.ahead.line, borderRadius: P.ahead.line },
  filled: { transformOrigin: 'left center' },
  stop: { position: 'absolute', top: (P.ahead.row - P.ahead.stop) / 2, width: P.ahead.stop, height: P.ahead.stop, borderRadius: P.ahead.stop },
  marker: { position: 'absolute', left: 0, top: (P.ahead.row - P.ahead.marker) / 2, width: P.ahead.marker, height: P.ahead.marker, borderRadius: P.ahead.marker, borderWidth: P.ahead.ring },
  track: { height: P.ahead.row },
  // The columns reach up over the track, so each stop is one tall target.
  columns: { flexDirection: 'row', marginTop: -P.ahead.row, marginHorizontal: -space.s6 },
  column: { flex: 1, paddingTop: P.ahead.row },
});
