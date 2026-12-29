// The end of a workout. The small marks that counted the sets come down from the top of the screen, find their place and
// grow into the work that was done. Then the same work as an entry in the history.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { FEELS, variant, type Feel } from './model';
import { dateName, doseLine, unitOf } from './plan-logic';
import { useCount } from './plan-parts';
import { TIME, W } from './plan-tokens';
import { size as Z, space as S } from './tokens';
import { EASE, T, Title, useUi } from './ui';
import { BreathingLight } from './workout-light';
import { loadWords, minutesText, setWords, type DoneItem, type WorkoutSummary } from './workout-logic';

const comma = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

/** One set, a line for every rep. It starts as one of the small marks, travels to its place and rises to its last rep. */
function SetLines({ reps, said, pitch, thick, order, from, warm }: { reps: number; said: string; pitch: number; thick: number; order: number; warm: boolean; from: { x: number; y: number } }) {
  const { c, calm } = useUi(), go = useSharedValue(calm ? 1 : 0), up = useSharedValue(calm ? 1 : 0), high = reps * pitch, low = high - pitch;
  useEffect(() => {
    if (calm) return;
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

function Group({ item, start, pitch, width, markX, top }: { item: DoneItem; start: number; pitch: number; width: number; markX: number; /** Where the marks were, measured from the top of the drawing. */ top: number }) {
  const v = variant(item.variant), { calm } = useUi(), loads = [...new Set(item.sets.map((x) => x.load))], timed = unitOf(item.variant) === 'seconds', [at, setAt] = useState<{ x: number; y: number } | null>(null);
  return (
    <View style={{ width }} onLayout={(e) => { const { x, y } = e.nativeEvent.layout; setAt((old) => old ?? { x, y }); }} accessible accessibilityLabel={`${v.name}: ${item.sets.map((x) => setWords(item.variant, x)).join('; ')}`}>
      <View style={[s.columns, { minHeight: pitch * 10 + S.xl }]}>
        {at || calm ? item.sets.map((x, i) => {
          const n = Math.max(1, timed ? Math.round(x.reps / 2) : x.reps), thick = Math.min(pitch - 2, x.load ? Math.min(W.strokeMost, W.strokeThick + Math.floor(x.load / 15)) : W.strokeThin);
          return <SetLines key={i} reps={n} said={timed ? `${x.reps} s` : String(x.reps)} pitch={pitch} thick={thick} order={start + i} warm={!!x.load} from={{ x: markX - (at?.x ?? 0), y: top - (at?.y ?? 0) - pitch * n }} />;
        }) : null}
      </View>
      <T role="strong" style={s.name}>{/* A name breaks between its words, not inside “push-up”. */ v.name.replace(/-/g, '\u2011')}</T>
      <T role="small" tone="soft">{loads.length === 1 && !loads[0] ? loadWords(item.variant, loads[0]) : `${loads.map((x) => x ?? 0).join(', then ')} lb`}</T>
    </View>
  );
}

export function Finish({ summary }: { summary: WorkoutSummary }) {
  const { stacked, calm } = useUi(), { width, height } = useWindowDimensions(), inner = Math.min(width, Z.maxText) - Z.gutter * 2, many = summary.items.length, perRow = stacked || many < 3 || many === 4 ? 2 : many > 6 ? 4 : 3;
  const most = Math.max(10, ...summary.items.flatMap((x) => (unitOf(x.variant) === 'seconds' ? [] : x.sets.map((y) => y.reps)))), pitch = Math.max(W.strokeThin + 2, Math.min(many <= perRow ? W.unitAlone : W.unitMax, Math.max(W.unitMin, (height - 470) / 30)) * 10 / most), [run, setRun] = useState(calm), pounds = useCount(summary.pounds || summary.reps, run), minutes = useCount(Math.max(1, Math.round(summary.seconds / 60)), run), sets = useCount(summary.sets, run);
  useEffect(() => { const id = setTimeout(() => setRun(true), calm ? 0 : TIME.settle); return () => clearTimeout(id); }, [calm]);
  const hard = summary.items.some((x) => x.sets.some((y) => y.feel === 'hard')), short = summary.sets < summary.planned;
  // The light of the rests rises once more, over the finished work, and settles.
  const [rising, setRising] = useState(true);
  useEffect(() => { const id = setTimeout(() => setRising(false), TIME.breathIn); return () => clearTimeout(id); }, []);
  let n = 0;
  return (
    <><BreathingLight on inward={rising} full={false} /><ScrollView style={s.fill} contentContainerStyle={[s.body, height < 700 && s.tight]} testID="why-finish" showsVerticalScrollIndicator={false}>
      <Title>{short ? 'A shorter one, and it counts' : 'First workout done'}</Title>
      <View accessible accessibilityLabel={`${summary.pounds ? `${comma(summary.pounds)} pounds lifted` : `${summary.reps} reps`}, ${summary.sets} sets, ${minutesText(summary.seconds)}`} style={s.say}>
        <T role="title"><T role="title" tone="light">{summary.pounds ? `${comma(pounds)} lb` : `${pounds} reps`}</T>{summary.pounds ? ' lifted' : ' done'}</T>
        <T role="title">in <T role="title" tone="light">{`${minutes} ${summary.seconds < 90 ? 'minute' : 'minutes'}`}</T> and <T role="title" tone="light">{`${sets} ${summary.sets === 1 ? 'set' : 'sets'}`}</T></T>
      </View>
      <View style={s.chart}>
        {summary.items.map((item, i) => { const start = n; n += item.sets.length; return <Group key={item.pattern} item={item} start={start} pitch={pitch} width={(inner - (perRow - 1) * S.l) / perRow} markX={(inner / summary.items.length) * i} top={-S.huge * 3} />; })}
      </View>
      <T tone="soft" role="small">{`Each line is one rep.${summary.pounds ? ' Thicker ones carried weight.' : ''}`}</T>
      <T>{hard ? 'You said when it was hard. That is what makes the next one fit.' : short ? 'Some of a workout is still a workout. The rest is there next time.' : 'The next one starts from how today felt.'}</T>
    </ScrollView></>
  );
}

const felt = (id: Feel): string => FEELS.find((x) => x.id === id)!.label.toLowerCase();
export function History({ summary }: { summary: WorkoutSummary }) {
  return (
    <ScrollView style={s.fill} contentContainerStyle={s.body} testID="why-history" showsVerticalScrollIndicator={false}>
      <View><Title>{dateName(summary.date)}</Title><T tone="soft">{summary.name}</T></View>
      <T role="strong" tone="light">{[minutesText(summary.seconds), `${summary.sets} ${summary.sets === 1 ? 'set' : 'sets'}`, summary.pounds ? `${comma(summary.pounds)} lb lifted` : `${summary.reps} reps, bodyweight`].join('   ')}</T>
      {summary.items.some((x) => variant(x.variant).tool === 'two dumbbells' && x.sets.some((y) => y.load)) ? <T role="small" tone="soft">Weights are for each hand. The total counts both.</T> : null}
      <View style={s.entries}>
        {summary.items.map((x) => {
          const feels = [...new Set(x.sets.map((y) => y.feel).filter((f) => f !== null))], last = x.sets[x.sets.length - 1];
          const next = last.feel === 'easy' ? (last.load ? `Next time ${last.load + 5} lb, if you agree.` : 'Next time a little more, if you agree.') : last.feel === 'hard' ? 'Next time a little less.' : null;
          return (
            <View key={x.pattern}>
              <View style={s.line}><T role="heading">{variant(x.variant).name}</T><T tone="light">{doseLine(x)}</T></View>
              <T role="small" tone="soft">{[feels.length ? `Felt ${feels.map((f) => felt(f!)).join(', then ')}.` : 'No answer on how it felt.', next].filter(Boolean).join(' ')}</T>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, body: { paddingHorizontal: Z.gutter, paddingTop: S.l, paddingBottom: S.xl, gap: S.l }, center: { textAlign: 'center' },
  say: { gap: 0 }, chart: { flexDirection: 'row', flexWrap: 'wrap', columnGap: S.l, rowGap: S.xl, paddingTop: S.s }, columns: { flexDirection: 'row', alignItems: 'flex-end', gap: S.s },
  tight: { paddingTop: 0, gap: S.m }, column: { flex: 1, maxWidth: W.columnMax, transformOrigin: 'left' }, bar: { overflow: 'hidden' }, lines: { justifyContent: 'space-between', paddingTop: S.hair }, name: { paddingTop: S.s },
  entries: { gap: S.l, paddingTop: S.s }, line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: S.s + S.hair },
});
