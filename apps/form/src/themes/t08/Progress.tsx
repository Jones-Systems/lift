// Progress is one sentence you can change, the total it adds up to, and the weeks painted as bars.
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { chartPoints, chartTotal, liftedExercises, metricText, RANGES, type ChartFilter, type Metric, type Range } from '../core/history';
import { EXERCISES, numberText, type ExerciseId } from '../core/library';
import { useThemeText } from '../core/useFormApp';
import { areaPaint, Blot, blot, BrushButton, c, Doodle, Page, paint, PaperCard, Reveal, sp, Txt, type PaintName, type ScreenProps } from './kit';
import { PaintedBars } from './ProgressBars';
import { bestPoint, compare, movements, movementsIn, nameInText, storyOf } from './ProgressMath';
import { Sentence } from './ProgressSentence';
import { MovementStrokes } from './ProgressStrokes';
import { Thing } from './ProgressThings';
import { WeeksInARow } from './ProgressWeeks';

type Asked = { metric: Metric; range: Range; filter: ChartFilter };
/** The sentence as it was left, so a look at the history does not rub it out. */
let left: Asked = { metric: 'weight', range: 'month', filter: 'all' };

const RANGE_WORD: Record<Range, string> = { week: 'this week', month: 'this month', lifetime: 'since I began' };
const RANGE_CHOICE: Record<Range, string> = { week: 'This week', month: 'The past month', lifetime: 'Since I began' };

export default function Progress({ app }: ScreenProps) {
  const { history, plan } = app.state;
  const { height } = useWindowDimensions();
  const { large } = useThemeText();
  const [asked, setAsked] = useState(left);
  const [picked, setPicked] = useState<string | null>(null);
  const { metric, range, filter } = asked;
  const ask = (change: Partial<Asked>) => {
    const next = { ...asked, ...change };
    // Weight has no snacks and no bodyweight movements, so those fall back to everything.
    if (next.metric === 'weight' && next.filter !== 'all' && (next.filter === 'snacks' || !liftedExercises(history).includes(next.filter))) next.filter = 'all';
    left = next;
    setAsked(next);
    setPicked(null);
  };
  const points = chartPoints(history, metric, range, filter);
  const total = chartTotal(points);
  const compared = compare(history, metric, range, filter, total);
  const tone: PaintName = filter === 'snacks' ? 'honey' : filter === 'all' ? 'plum' : areaPaint(filter);
  const shown = points.find((point) => point.id === picked) ?? bestPoint(points);
  const parts = movements(history, metric, range);
  const names: ExerciseId[] = metric === 'weight' ? liftedExercises(history) : movementsIn(history);
  const snackMinutes = points.reduce((sum, point) => sum + (point.parts.find((part) => part.key === 'snacks')?.value ?? 0), 0);
  return (
    <Page name="progress" style={styles.page}>
      <Sentence tone={tone} parts={[
        'Show',
        { key: 'metric', title: 'What to show', value: metric, onPick: (id) => ask({ metric: id as Metric }), options: [{ id: 'weight', label: 'Weight lifted', word: 'weight lifted' }, { id: 'minutes', label: 'Minutes', word: 'minutes' }] },
        { key: 'range', title: 'How far back', value: range, onPick: (id) => ask({ range: id as Range }), options: RANGES.map((id) => ({ id, label: RANGE_CHOICE[id], word: RANGE_WORD[id] })) },
        'for',
        { key: 'filter', title: 'Which movement', value: filter, onPick: (id) => ask({ filter: id as ChartFilter }), options: [
          { id: 'all', label: 'Every movement', word: 'every movement', tone: 'plum' },
          ...(metric === 'minutes' ? [{ id: 'snacks', label: 'Exercise snacks', word: 'exercise snacks', tone: 'honey' as const }] : []),
          ...names.map((id) => ({ id, label: EXERCISES[id].name, word: `the ${nameInText(id)}`, tone: areaPaint(id) })),
        ] },
      ]} />
      <View style={styles.total}>
        <View style={styles.totalWords}>
          <Txt role="handHuge" heading style={styles.sum}>{total ? metricText(metric, total) : 'Nothing yet'}</Txt>
          <Txt accessibilityLiveRegion="polite" color={c.inkSoft}>{compared.text}</Txt>
        </View>
        {large ? null : (
          <View style={styles.thing}>
            <Blot key={tone} w={124} h={92} tone={tone} seed={9} strength={0.8} style={styles.thingWash} />
            {compared.thing ? <Thing key={compared.thing} name={compared.thing} size={112} tone={tone} /> : <Doodle name={total ? 'clock' : 'pencil'} size={60} weight={0.8} />}
          </View>
        )}
      </View>
      {metric === 'minutes' && filter !== 'snacks' && snackMinutes && total > snackMinutes ? (
        <View style={styles.key}>
          <View style={styles.pair}><Dab tone={tone} /><Txt role="small">{numberText(total - snackMinutes)} in workouts</Txt></View>
          <View style={styles.pair}><Dab tone="honey" /><Txt role="small">{numberText(snackMinutes)} in exercise snacks</Txt></View>
        </View>
      ) : null}
      <PaintedBars points={points} metric={metric} tone={tone} chosen={shown.id} onChoose={setPicked} planned={filter === 'all' ? plan.map((workout) => `d${workout.day}`) : []} height={Math.round(Math.min(196, Math.max(120, height * 0.225)))} />
      {total ? (
        <Reveal key={`${metric}${range}${filter}${shown.id}`} tilt={1.6} rise={6}>
          <PaperCard seed={shown.id.length + shown.label.length} tilt={-0.6} tape="left" style={styles.story}>
            <Txt accessibilityLiveRegion="polite"><Txt role="bodyStrong">{shown.longLabel}. </Txt>{storyOf(shown, metric, filter, plan)}</Txt>
          </PaperCard>
        </Reveal>
      ) : null}
      <BrushButton variant="soft" tone="sky" icon="book" label="Turn back through my history" onPress={() => app.act({ type: 'view', launch: 'history' })} style={styles.history} />
      {parts.length ? (
        <View style={styles.block}>
          <Txt role="heading" heading>{metric === 'weight' ? 'What made up the total' : 'Where the time went'}</Txt>
          <Txt role="small" color={c.inkSoft} accessibilityLiveRegion="polite">{filter === 'all' ? 'Tap one to see it alone in the chart.' : filter === 'snacks' ? 'The chart above shows only your exercise snacks.' : `The chart above shows only the ${nameInText(filter)}. Tap it again for everything.`}</Txt>
          <MovementStrokes list={parts} metric={metric} chosen={filter} onChoose={(id) => ask({ filter: filter === id ? 'all' : id })} />
        </View>
      ) : null}
      <View style={styles.block}><WeeksInARow entries={history} /></View>
    </Page>
  );
}

function Dab({ tone }: { tone: PaintName }) {
  return <Svg width={16} height={16} viewBox="-1 -1 16 16"><Path d={blot(14, 14, tone.length, 0.1, 9)} fill={paint[tone].mid} stroke={paint[tone].deep} strokeWidth={1} /></Svg>;
}

const styles = StyleSheet.create({
  page: { gap: sp[10] },
  total: { flexDirection: 'row', alignItems: 'center', gap: sp[6], marginTop: -sp[4] },
  totalWords: { flex: 1, zIndex: 1 },
  sum: { marginLeft: -sp[4] },
  thing: { alignItems: 'center', justifyContent: 'center', marginRight: -sp[6], minWidth: sp[112], minHeight: sp[80] },
  thingWash: { position: 'absolute' },
  key: { flexDirection: 'row', flexWrap: 'wrap', columnGap: sp[16], rowGap: sp[4] },
  pair: { flexDirection: 'row', alignItems: 'center', gap: sp[6] },
  story: { paddingHorizontal: sp[16], paddingTop: sp[14], paddingBottom: sp[12], marginTop: sp[8] },
  history: { alignSelf: 'flex-start', marginTop: sp[6] },
  block: { marginTop: sp[24], gap: sp[8] },
});
