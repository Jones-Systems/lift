// Time on your feet, told as one trail: as long as the minutes, workouts first, then the exercise snacks found on the way.
import { StyleSheet, View, ScrollView } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useDemo, useRoom } from '../t3t4-core/app';
import type { P } from '../t3t4-core/draw';
import { grouped, monthOf, plural, shortDate, totalsOf, type Point, type Range } from '../t3t4-core/model';
import { Hill, Press, Rise, SignButton, Txt } from './kit';
import { DrawnPath, Footprint } from './land';
import { useSeen } from '../t3t4-core/reveal';
import { Acorn } from './ProgressMarks';
import { Hiker } from './TodayHiker';
import { c, size, sp } from './tokens';

/** A point `share` of the way along the trail, which climbs gently from left to right. */
const along = (share: number, w: number): P => [18 + share * (w - 56), 74 - share * 30 + Math.sin(share * 9.4) * 9];
const stretch = (from: number, to: number, w: number): P[] => Array.from({ length: 13 }, (_, i) => along(from + ((to - from) * i) / 12, w));

export function ProgressTime({ range, points, span }: { range: Range; points: readonly Point[]; span: string }) {
  const { state, go } = useDemo();
  const { width } = useRoom();
  const { ref, seen } = useSeen(0.5);
  const totals = totalsOf(points);
  const work = totals.minutes - totals.snackMinutes;
  const split = totals.minutes ? work / totals.minutes : 0;
  // `history` is newest first, and each range ends today, so the first ones are the ones inside it.
  const snacks = state.history.filter((entry) => entry.kind === 'snack').slice(0, Math.min(8, totals.snacks));
  const workouts = state.history.filter((entry) => entry.kind === 'workout').length;
  const first = state.history[state.history.length - 1];
  const [ex, ey] = along(1, width);
  return (
    <>
      <Hill color={c.day} seed={33} crest={24} flush style={s.time}>
        <Txt role="heading" accessibilityRole="header" style={s.pad}>Time on your feet</Txt>
        <View ref={ref} accessible accessibilityLabel={`${plural(totals.minutes, 'minute')} ${span}: ${work} in workouts and ${totals.snackMinutes} in exercise snacks`} style={s.trail}>
          <Svg width={width} height={104} key={`${range}${seen}`}>
            <Path d={`M0 104 L0 84 Q${width * 0.3} 74 ${width * 0.55} 66 Q${width * 0.8} 62 ${width} 38 L${width} 104 Z`} fill={c.sage} />
            {seen ? <><DrawnPath points={stretch(0, split || 0.001, width)} color={c.fern} width={13} />{totals.snackMinutes ? <DrawnPath points={stretch(Math.min(split + 0.03, 1), 1, width)} color={c.ochre} width={13} delay={700} /> : null}</> : null}
          </Svg>
          <View style={[s.walker, { left: ex + 2, top: ey - 50 }]}><Hiker height={52} /></View>
          <View style={[s.pad, s.sum]}><Txt role="number">{grouped(totals.minutes)}<Txt role="strong"> minutes</Txt></Txt></View>
        </View>
        <View style={s.base}>
        <View style={[s.pad, s.split]}>
          <View style={s.part}><Footprint size={26} color={c.fern} /><Txt>{`${grouped(work)} in ${plural(totals.workouts, 'workout')}`}</Txt></View>
          <View style={s.part}><Acorn size={26} /><Txt style={s.fill}>{`${grouped(totals.snackMinutes)} in ${plural(totals.snacks, 'exercise snack')}${snacks.length === 1 ? `: ${snacks[0].title.toLowerCase()}` : ''}`}</Txt></View>
        </View>
        {snacks.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.snacks}>
            {snacks.map((entry, i) => (
              <Rise key={entry.id} order={i} from={18} style={i % 2 ? s.low : undefined}>
                <Press label={`${entry.title}, ${entry.minutes} minutes, ${shortDate(entry.ms)}. Opens your history`} onPress={() => go('history', entry.id)}>
                  <View style={s.snack}><Acorn size={52} /><Txt role="noteStrong" center>{`${entry.minutes} min`}</Txt><Txt role="note" center>{entry.title}</Txt></View>
                </Press>
              </Rise>
            ))}
          </ScrollView>
        ) : null}
        </View>
      </Hill>
      <Hill color={c.ochre} seed={37} crest={20} flush style={s.log}>
        <Txt role="title">Your trail log</Txt>
        <Txt>{`${plural(workouts, 'workout')} since ${monthOf(first.ms)} ${new Date(first.ms).getUTCFullYear()}, every one of them still here.`}</Txt>
        <SignButton label="Open your history" tone="forest" onPress={() => go('history')} style={s.go} />
      </Hill>
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, pad: { paddingHorizontal: size.gutter }, time: { marginTop: -sp[24], paddingTop: sp[40] },
  trail: { height: sp[72] + sp[32] }, base: { backgroundColor: c.sage, paddingTop: sp[6], paddingBottom: sp[56], marginBottom: -sp[24], gap: sp[14] }, walker: { position: 'absolute' }, sum: { position: 'absolute', left: 0, top: 0 },
  split: { gap: sp[6] }, part: { flexDirection: 'row', alignItems: 'center', gap: sp[8] },
  snacks: { paddingHorizontal: size.gutter, gap: sp[8], paddingTop: sp[8] }, low: { paddingTop: sp[14] }, snack: { width: sp[72] + sp[40], alignItems: 'center', gap: sp[2], paddingVertical: sp[6] },
  log: { marginTop: 0, marginBottom: -sp[48], paddingHorizontal: size.gutter, paddingTop: sp[40], paddingBottom: sp[64], gap: sp[6] }, go: { paddingTop: sp[12] },
});
