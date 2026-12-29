// The end of a workout. The small marks that counted the sets start in a row, find their place and
// grow into the work that was done. The totals stand there from the start. Then the same work as an entry in the history.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { FEELS, variant, type Feel } from './model';
import { dateName, doseLine, eachSide, unitOf } from './plan-logic';
import { TIME, W } from './plan-tokens';
import { size as Z, space as S } from './tokens';
import { EASE, T, Title, useUi } from './ui';
import { BreathingLight } from './workout-light';
import { eachHand, goesUp, loadWords, minutesText, setWords, startWords, type DoneItem, type WorkoutSummary } from './workout-logic';
import { K } from './workout-tokens';

const comma = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

/** One set, a line for every rep. It starts as one of the small marks, travels to its place and rises to its last rep. */
function SetLines({ reps, said, pitch, thick, order, from, warm, still }: { still: boolean; reps: number; said: string; pitch: number; thick: number; order: number; warm: boolean; from: { x: number; y: number } }) {
  const { c } = useUi(), go = useSharedValue(still ? 1 : 0), up = useSharedValue(still ? 1 : 0), high = reps * pitch, low = high - pitch;
  useEffect(() => {
    if (still) return;
    go.value = withDelay(order * TIME.columnStep, withTiming(1, { duration: TIME.settle, easing: EASE }));
    up.value = withDelay(order * TIME.columnStep + TIME.settle, withTiming(1, { duration: TIME.column + reps * 30, easing: EASE }));
  }, []);
  const travel = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - go.value) * from.x }, { translateY: (1 - go.value) * from.y }, { scaleX: W.markSmall / W.columnMax + go.value * (1 - W.markSmall / W.columnMax) }] }));
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * low }] })), number = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * low }], opacity: up.value }));
  return (
    <Reanimated.View style={[s.column, travel]}>
      <Reanimated.View style={number}><T role="strong">{said}</T></Reanimated.View>
      <View style={[s.bar, { height: high }]}>
        <Reanimated.View style={[s.lines, { height: high }, rise]}>{Array.from({ length: reps }, (_, i) => <View key={i} style={{ height: thick, borderRadius: thick / 2, backgroundColor: warm ? c.light : c.onFieldSoft }} />)}</Reanimated.View>
      </View>
    </Reanimated.View>
  );
}

/** The weights of an exercise in few words: "10, then 15 lb each hand", or "5 to 15 lb each hand" for more than two. */
function weights(item: DoneItem): string {
  const loads = [...new Set(item.sets.map((x) => x.load ?? 0))], some = loads.filter((x) => x > 0);
  const side = eachSide(item.variant).trim();
  if (!some.length) return `${side ? `${side}, ` : ''}${loadWords(item.variant, item.sets[0].load)}`;
  return `${loads.length > 2 ? `${Math.min(...loads)} to ${Math.max(...loads)}` : loads.join(', then ')} lb${eachHand(item.variant) ? ' each hand' : ''}${side ? `, ${side}` : ''}`;
}
/** One set lying down, for a long workout: a tick for every rep. It starts as one small mark and spreads to its last rep. */
function SetTicks({ reps, most, said, order, warm, still }: { reps: number; most: number; said: string; order: number; warm: boolean; still: boolean }) {
  const { c } = useUi(), go = useSharedValue(still ? 1 : 0);
  useEffect(() => { if (!still) go.value = withDelay(order * TIME.columnStep, withTiming(1, { duration: TIME.settle, easing: EASE })); }, []);
  const spread = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 / reps + go.value * (1 - 1 / reps) }] }));
  return (
    <View style={{ width: most * K.tickPitch }}>
      <T role="smallStrong">{said}</T>
      <Reanimated.View style={[s.ticks, { width: reps * K.tickPitch }, spread]}>{Array.from({ length: reps }, (_, i) => <View key={i} style={{ width: warm ? K.tickWarm : K.tick, height: K.tickHigh, borderRadius: K.tick / 2, backgroundColor: warm ? c.light : c.onFieldSoft }} />)}</Reanimated.View>
    </View>
  );
}
/** A long workout, or a low screen, reads as a list, so all of it and what changes fit without scrolling. */
function Line({ item, most, start, still }: { most: number; item: DoneItem; start: number; still: boolean }) {
  const v = variant(item.variant), timed = unitOf(item.variant) === 'seconds';
  return (
    <View style={s.lineRow} accessible accessibilityLabel={`${v.name}: ${item.sets.map((x) => setWords(item.variant, x)).join('; ')}`}>
      <View style={s.fill}><T role="strong">{v.name.split(',')[0]}</T><T role="small" tone="soft">{weights(item)}</T></View>
      <View style={s.lineSets}>{item.sets.map((x, i) => <SetTicks key={i} still={still} most={most} reps={Math.max(1, timed ? Math.round(x.reps / 2) : x.reps)} said={timed ? `${x.reps} s` : String(x.reps)} order={start + i} warm={!!x.load} />)}</View>
    </View>
  );
}

function Group({ item, start, pitch, most, width, markX, top, still }: { still: boolean; item: DoneItem; start: number; pitch: number; /** Reps in the tallest column, so all names stand on one line. */ most: number; width: number; markX: number; /** Where the marks were, measured from the top of the drawing. */ top: number }) {
  const v = variant(item.variant), timed = unitOf(item.variant) === 'seconds', [at, setAt] = useState<{ x: number; y: number } | null>(null);
  return (
    <View style={{ width }} onLayout={(e) => { const { x, y } = e.nativeEvent.layout; setAt((old) => old ?? { x, y }); }} accessible accessibilityLabel={`${v.name}: ${item.sets.map((x) => setWords(item.variant, x)).join('; ')}`}>
      <View style={[s.columns, { minHeight: pitch * most + S.xl }]}>
        {at || still ? item.sets.map((x, i) => {
          const n = Math.max(1, timed ? Math.round(x.reps / 2) : x.reps), thick = Math.min(pitch - 2, x.load ? Math.min(W.strokeMost, W.strokeThick + Math.floor(x.load / 15)) : W.strokeThin);
          return <SetLines key={i} still={still} reps={n} said={timed ? `${x.reps} s` : String(x.reps)} pitch={pitch} thick={thick} order={start + i} warm={!!x.load} from={{ x: markX - (at?.x ?? 0), y: top - (at?.y ?? 0) - pitch * n }} />;
        }) : null}
      </View>
      <T role="strong" style={s.name}>{/* A name breaks between its words, not inside “push-up”. */ v.name.replace(/-/g, '\u2011')}</T>
      <T role="small" tone="soft">{weights(item)}</T>
    </View>
  );
}

/** What an ordinary plan does with today, beside what yours does. */
function besideFixed(summary: WorkoutSummary): string {
  const say = summary.next.map((x) => `${variant(x.variant).name.split(',')[0].toLowerCase()}, ${startWords(x)}`), more = say.length - 2;
  if (!say.length) return 'A fixed plan goes up next week whatever you felt. Yours stays where it suited you.';
  return `A fixed plan goes up next week whatever you felt. Yours changes where you said so: ${say.slice(0, 2).join('; ')}${more > 0 ? `; and ${more} more` : ''}.`;
}

export function Finish({ summary, seen, first }: { /** The first workout finished here. */ first: boolean; summary: WorkoutSummary; /** It was shown before, so it stands there finished. */ seen: boolean }) {
  const { stacked, calm } = useUi(), { width, height } = useWindowDimensions(), [still] = useState(calm || seen), inner = Math.min(width, Z.maxText) - Z.gutter * 2, many = summary.items.length, perRow = stacked || many < 3 || many === 4 ? 2 : 3, low = height < 700, list = (many > 6 || (low && many > 4)) && !stacked;
  const most = Math.max(10, ...summary.items.flatMap((x) => (unitOf(x.variant) === 'seconds' ? [] : x.sets.map((y) => y.reps)))), pitch = Math.max(W.strokeThin + 2, Math.min(many <= perRow ? W.unitAlone : W.unitMax, Math.max(W.unitMin, (height - K.aroundFinish) / K.rowsShare)) * 10 / most), short = summary.sets < summary.planned;
  // The light of the rests rises once more, over the finished work, and settles.
  const [rising, setRising] = useState(!still);
  useEffect(() => { const id = setTimeout(() => setRising(false), TIME.breathIn); return () => clearTimeout(id); }, []);
  let n = 0;
  return (
    <><BreathingLight on inward={rising} full={false} /><ScrollView style={s.fill} contentContainerStyle={[s.body, s.under, low && s.tight]} testID="why-finish" showsVerticalScrollIndicator={false}>
      <Title>{short ? 'A shorter one, and it counts' : first ? 'First workout done' : 'Workout done'}</Title>
      <View accessible accessibilityLabel={`${summary.pounds ? `${comma(summary.pounds)} pounds lifted` : `${summary.reps} reps`}, ${summary.sets} sets, ${minutesText(summary.seconds)}`} style={s.say}>
        <T role="title"><T role="title" tone="light">{summary.pounds ? `${comma(summary.pounds)} lb` : `${summary.reps} reps`}</T>{summary.pounds ? ' lifted' : ' done'}</T>
        <T role="title">in <T role="title" tone="light">{`${summary.sets} ${summary.sets === 1 ? 'set' : 'sets'}`}</T> and <T role="title" tone="light">{minutesText(summary.seconds)}</T></T>
      </View>
      <View style={list ? [s.list, low && s.listTight] : s.chart}>
        {summary.items.map((item, i) => { const start = n; n += item.sets.length; return list ? <Line key={`${item.pattern}-${i}`} still={still} most={most} item={item} start={start} /> : <Group key={`${item.pattern}-${i}`} still={still} item={item} start={start} pitch={pitch} most={most} width={(inner - (perRow - 1) * S.l) / perRow} markX={(inner / summary.items.length) * i} top={-S.xl} />; })}
      </View>
      {short ? <T>Some of a workout is still a workout. The rest is there next time.</T> : null}
      <T testID="why-finish-fixed">{besideFixed(summary)}</T>
      <T tone="soft" role="small">{`Each line is one rep.${summary.pounds ? ' Thicker ones carried weight.' : ''}`}</T>
    </ScrollView></>
  );
}

const felt = (id: Feel): string => FEELS.find((x) => x.id === id)!.label.toLowerCase();
/** Every workout finished here, the newest first. */
export function History({ entries }: { entries: readonly WorkoutSummary[] }) {
  return (
    <ScrollView style={s.fill} contentContainerStyle={[s.body, s.days]} testID="why-history" showsVerticalScrollIndicator={false}>
      {entries.map((x, i) => <Entry key={x.date.getTime() + i} summary={x} />)}
    </ScrollView>
  );
}
function Entry({ summary }: { summary: WorkoutSummary }) {
  return (
    <View style={s.day}>
      <View><Title>{dateName(summary.date)}</Title><T tone="soft">{summary.name}</T></View>
      <T role="strong" tone="light">{[minutesText(summary.seconds), `${summary.sets} ${summary.sets === 1 ? 'set' : 'sets'}`, summary.pounds ? `${comma(summary.pounds)} lb lifted` : `${summary.reps} reps, bodyweight`].join('   ')}</T>
      <View style={s.entries}>
        {summary.items.map((x, i) => {
          const feels = [...new Set(x.sets.map((y) => y.feel).filter((f) => f !== null))], next = summary.next.find((y) => y.pattern === x.pattern && y.variant === x.variant);
          return (
            <View key={`${x.pattern}-${i}`}>
              <View style={s.line}><T role="heading">{variant(x.variant).name}</T><T tone="light">{`${doseLine(x)}${eachHand(x.variant) && x.sets.some((y) => y.load) ? ' each hand' : ''}`}</T></View>
              <T role="small" tone="soft">{[feels.length ? `Felt ${feels.map((f) => felt(f!)).join(', then ')}.` : 'No answer on how it felt.', next ? `Next time from ${startWords(next)}${goesUp(next) ? ', if you agree' : ''}.` : null].filter(Boolean).join(' ')}</T>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, /** The look switch stands above this. */ under: { paddingTop: 0 }, body: { paddingHorizontal: Z.gutter, paddingTop: S.l, paddingBottom: S.xl, gap: S.l },
  say: { gap: 0 }, list: { gap: S.m }, listTight: { gap: S.xs + S.hair }, lineRow: { flexDirection: 'row', alignItems: 'center', gap: S.m }, lineSets: { flexDirection: 'row', gap: S.m }, ticks: { transformOrigin: 'left', flexDirection: 'row', justifyContent: 'space-between', paddingRight: S.hair }, chart: { flexDirection: 'row', flexWrap: 'wrap', columnGap: S.l, rowGap: S.xl, paddingTop: S.s }, columns: { flexDirection: 'row', alignItems: 'flex-end', gap: S.s },
  tight: { paddingTop: 0, gap: S.m }, column: { flex: 1, maxWidth: W.columnMax, transformOrigin: 'left' }, bar: { overflow: 'hidden' }, lines: { justifyContent: 'space-between', paddingTop: S.hair }, name: { paddingTop: S.s },
  days: { gap: S.xxl + S.l }, day: { gap: S.l }, entries: { gap: S.l, paddingTop: S.s }, line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: S.s + S.hair },
});
