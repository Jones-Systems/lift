// The workout, finished: its flowers drop into the vase one by one, the figure cheers and painted paper comes down.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useDemo, useRoom } from '../t3t4-core/app';
import { smooth } from '../t3t4-core/draw';
import { doneCount, doneSetsOf, elapsedSeconds, grouped, sessionTotals, sessionWorkout, totalSets, type PlanItem, type Session } from '../t3t4-core/model';
import { Bloom, flowerOf } from './flowers';
import { Button, Lay, pebblePath, Txt } from './kit';
import { Page } from './stage';
import { c, motion, sp } from './tokens';
import { FittedFigure } from './WorkoutFigure';
import { Confetti, Easel, useBigText, useCountUp } from './WorkoutPaper';

export function FinishView({ session }: { session: Session }) {
  const { state, act, go } = useDemo();
  const { width, height, compact } = useRoom();
  const large = useBigText();
  const workout = sessionWorkout(state);
  const totals = sessionTotals(state);
  const whole = doneCount(session) >= totalSets(workout);
  const minutes = Math.max(1, Math.round(elapsedSeconds(session, session.finishedAt ?? 0) / 60));
  const leave = (then: () => void) => { then(); act({ type: 'leave' }); };
  const history = <Button label="See it in your history" testID="t3-history" onPress={() => leave(() => go('history', session.savedId ?? undefined))} />;
  const today = <Button label="Today" tone="quiet" hint="Back to Today" onPress={() => leave(() => go('today'))} />;
  return (
    <View style={s.fill}>
      <Confetti width={width} height={height * 0.68} />
      <Page id="workout-finished" footer={large ? history : <View style={s.ends}><View style={s.fill}>{history}</View>{today}</View>}>
        <View style={[s.body, large && s.bodyLarge]}>
          <Lay turn={-2.5} style={s.head}>
            <Txt role="hero" accessibilityRole="header">{whole ? 'What a bunch!' : 'A lovely handful.'}</Txt>
            <Txt role="aside" color={c.soft}>{whole ? 'Every set done, every flower open.' : 'Everything you did is saved. That’s a good day.'}</Txt>
          </Lay>
          <Easel least={large ? 280 : 190} most={400} guess={height - (compact ? 390 : 446)}>
            {(tall) => (
              <>
                <View style={s.shelf}><Svg width={width + sp[40]} height={tall * 0.72} viewBox="0 0 100 100" preserveAspectRatio="none"><Path d={pebblePath(100, 100, 12, 0.04, 9)} fill={c.butterPale} /></Svg></View>
                <View style={s.vase}><Arranged items={workout.items} session={session} width={width * 0.68} height={tall} /></View>
                <View style={s.cheer}><FittedFigure state="celebrate" width={width * 0.34} height={tall * 0.86} align="right" mat={c.coral} /></View>
              </>
            )}
          </Easel>
          <View style={s.sums}>
            <Sum value={totals.kg} unit="kg lifted" color={c.terracotta} wait={500} big />
            <Sum value={totals.sets} unit={totals.sets === 1 ? 'set' : 'sets'} color={c.blue} wait={800} />
            <Sum value={minutes} unit="min" color={c.leaf} wait={1000} />
          </View>
          {large ? today : null}
        </View>
      </Page>
    </View>
  );
}

function Sum({ value, unit, color, wait, big }: { value: number; unit: string; color: string; wait: number; big?: boolean }) {
  const shown = useCountUp(value, wait);
  return (
    <View accessible accessibilityLabel={`${grouped(value)} ${unit}`} style={big ? s.sumBig : s.sum}>
      <Txt role={big ? 'figure' : 'number'} color={color}>{grouped(shown)}</Txt>
      <Txt role="note" style={s.tuck}>{unit}</Txt>
    </View>
  );
}

/** [head x, head y, head size, where the stem is dropped from] as shares of the picture. */
const PLACES = [[0.48, 0.19, 1, -0.2], [0.18, 0.3, 0.92, -0.5], [0.8, 0.31, 0.94, 0.5], [0.34, 0.5, 0.76, -0.35], [0.66, 0.53, 0.78, 0.35], [0.08, 0.56, 0.6, -0.6], [0.94, 0.56, 0.6, 0.6], [0.5, 0.42, 0.52, 0]] as const;
function Arranged({ items, session, width, height }: { items: readonly PlanItem[]; session: Session; width: number; height: number }) {
  const { reduceMotion } = useDemo();
  const rows = items.slice(0, PLACES.length);
  const mouth = { x: width / 2, y: height * 0.75 };
  const v = { w: Math.min(width * 0.36, 104), h: height * 0.29 };
  const [l, r, top, foot] = [mouth.x - v.w / 2, mouth.x + v.w / 2, mouth.y - 4, mouth.y + v.h * 0.82];
  const nudge = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    nudge.value = withDelay(420, withSequence(...rows.flatMap((_, i) => [withTiming(i % 2 ? 1 : -1, { duration: 70 }), withTiming(0, { duration: 80 })]), withSpring(0, motion.snip)));
    // The vase rocks once per flower as the bunch first goes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const rocked = useAnimatedStyle(() => ({ transform: [{ rotate: `${nudge.value * 2.2}deg` }, { translateY: Math.abs(nudge.value) * 3 }] }));
  return (
    <View pointerEvents="none" aria-hidden style={{ width, height }}>
      {rows.map((row, i) => <Stem key={row.uid} order={i} place={PLACES[i]} mouth={mouth} width={width} height={height}><Bloom index={flowerOf(row.exerciseId)} sets={doneSetsOf(session, row)} size={Math.min(width * 0.44, height * 0.42) * PLACES[i][2]} /></Stem>)}
      <Reanimated.View style={[StyleSheet.absoluteFill, rocked]}>
        <Svg width={width} height={height}>
          <Path d={smooth([[l + v.w * 0.14, top], [r - v.w * 0.14, top + 2], [r - v.w * 0.2, top + v.h * 0.2], [r + 2, top + v.h * 0.5], [r - v.w * 0.12, foot], [l + v.w * 0.14, foot + 1], [l - 1, top + v.h * 0.52], [l + v.w * 0.2, top + v.h * 0.2]], true, 0.9)} fill={c.blue} />
          <Path d={`M${l + v.w * 0.12} ${top + v.h * 0.5} q${v.w * 0.19} ${-v.h * 0.12} ${v.w * 0.38} 0 t${v.w * 0.38} 0`} stroke={c.paper} strokeWidth={4} strokeLinecap="round" fill="none" />
        </Svg>
      </Reanimated.View>
    </View>
  );
}
/** One flower on its stem: it waits above the page, drops past the heading and settles into the vase. */
function Stem({ order, place, mouth, width, height, children }: { order: number; place: (typeof PLACES)[number]; mouth: { x: number; y: number }; width: number; height: number; children: React.ReactElement<{ size: number }> }) {
  const { reduceMotion } = useDemo();
  const [px, py, , side] = place;
  const [x, y] = [px * width, py * height];
  const dim = children.props.size;
  const down = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { down.value = reduceMotion ? 1 : withDelay(120 + order * 170, withSpring(1, motion.lay)); }, [down, order, reduceMotion]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: (down.value - 1) * (height + 130) }, { translateX: (1 - down.value) * side * width * 0.4 }, { rotate: `${(1 - down.value) * side * 44}deg` }] }), [height, width, side]);
  return (
    <Reanimated.View style={[StyleSheet.absoluteFill, moved]}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Path d={smooth([[mouth.x + (order - 2) * 4, mouth.y + 12], [mouth.x + (x - mouth.x) * 0.36, mouth.y - (mouth.y - y) * 0.42], [x, y]], false)} stroke={order % 2 ? c.olive : c.leaf} strokeWidth={4.5} strokeLinecap="round" fill="none" />
        <Path d="M0 0 C6 -14 22 -18 34 -12 C26 2 12 8 0 0 Z" fill={order % 2 ? c.leaf : c.olive} transform={`translate(${mouth.x + (x - mouth.x) * 0.46} ${mouth.y - (mouth.y - y) * 0.5}) rotate(${x < mouth.x ? 190 : -10})`} />
      </Svg>
      <View style={{ position: 'absolute', left: x - dim / 2, top: y - dim / 2 }}>{children}</View>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  body: { flex: 1, marginBottom: -sp[32], paddingTop: sp[8], gap: sp[8], justifyContent: 'space-between' },
  head: { zIndex: 1 },
  bodyLarge: { marginBottom: 0, gap: sp[16] },
  shelf: { position: 'absolute', left: -sp[40], bottom: -sp[10] },
  vase: { position: 'absolute', left: -sp[8], bottom: 0 },
  cheer: { position: 'absolute', right: 0, bottom: -sp[4] },
  sums: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', columnGap: sp[16] },
  sumBig: { flexGrow: 1 },
  sum: { alignItems: 'flex-start', paddingBottom: sp[2] },
  tuck: { marginTop: -sp[6] },
  ends: { flexDirection: 'row', gap: sp[10] },
});
