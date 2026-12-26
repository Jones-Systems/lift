import { View } from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, useTheme } from '../app';
import { dayMonth, number, type Entry } from '../data/sample';
import type { State } from '../data/state';
import { gradient, shadow } from '../parts/paint';
import { useCount, useGrow } from '../parts/motion';
import { Button, Header, Page, Paper, T } from '../parts/ui';
import { base } from '../theme.tokens';
import { finishPage as s, restPage, wk } from './workout.tokens';
import { inWords, useRoom } from './workoutParts';
import { bloomed, Frame, Gilt } from './workoutGilt';

type Finished = NonNullable<State['finished']>;

export function Finish() {
  const { state: { finished }, go } = useApp();
  if (!finished) return <Page back scroll={false}><View style={wk.empty}>
    <T role="title" accessibilityRole="header">Nothing to finish just now</T><T tone="soft">Every workout you complete is kept in your history.</T>
    <Button label="Open your history" onPress={() => go('history')} /><Button kind="quiet" label="Go to Today" onPress={() => go('today')} /></View></Page>;
  return <Finale done={finished} />;
}

/** One warm sentence, made only from what happened. */
function line(done: Finished, before: Entry | undefined, best: number) {
  const sets = done.ornament.done.reduce((a, b) => a + b, 0), all = done.ornament.plan.reduce((a, b) => a + b, 0);
  const every = sets >= all ? 'All ' + inWords(all).toLowerCase() + ' sets, done.' : inWords(sets) + (sets === 1 ? ' set, done.' : ' sets, done.');
  if (done.weight > best && best > 0) return every + ' It is the most you have lifted in this workout.';
  if (before && done.weight > before.weight) return every + ' More than last time, too.';
  return every + (sets >= all ? ' A good, steady day’s work.' : ' What you did today counts.');
}

function Finale({ done }: { done: Finished }) {
  const { state: { history }, send, go } = useApp();
  const { c, composed } = useTheme();
  const room = useRoom(), insets = useSafeAreaInsets();
  const past = history.filter(e => e.id !== 'today' && e.workout === done.workout), before = past[0];
  const best = Math.max(0, ...past.map(e => e.weight));
  const sets = done.ornament.done.reduce((a, b) => a + b, 0), all = done.ornament.plan.reduce((a, b) => a + b, 0);
  const after = bloomed(done.ornament) * 0.55;
  const counts = <View style={s.counts}>
    <Count to={done.weight} name="lb lifted" delay={after} /><Count to={sets} name={sets === 1 ? 'set' : 'sets'} delay={after + 120} /><Count to={done.minutes} name={done.minutes === 1 ? 'minute' : 'minutes'} delay={after + 240} />
  </View>;
  const size = room.tight ? s.ornamentTight : s.ornament;
  const words = <>
    <Gilt of={done.ornament} size={size} label={sets + ' of ' + all + ' sets done, shown as leaves'} />
    <T role={room.tight ? 'title' : 'hero'} tone="onDeep" center accessibilityRole="header">{done.name}</T>
    <T role="lead" tone="onDeepSoft" center style={s.line}>{line(done, before, best)}</T></>;
  return <Page header={false} scroll={false} tone={composed ? 'deep' : 'page'} style={wk.bare}>
    <Page header={false} tone={composed ? 'deep' : 'page'} style={[wk.bare, base.grow]}>
      <Header onDeep={composed} right={<View />} />
      {composed ? <View style={s.cover}><Frame /><View pointerEvents="none" style={[base.cover, gradient(s.halo)]} />{words}</View>
        : <View style={s.coverSoft}><View pointerEvents="none" style={[base.cover, gradient(s.sun)]} />{words}</View>}
      {counts}
      <View style={[s.card, { paddingBottom: insets.bottom + s.foot.paddingBottom }]}>
        {composed ? <View style={[restPage.sheet, shadow('0 -8px 24px #1E130B40')]}><Paper /></View> : <View style={[restPage.sheetSoft, { backgroundColor: c.raised }, shadow('0 -8px 30px #193D3817')]} />}
        <Compare done={done} before={before} delay={after + 300} />
        <View style={s.buttons}>
          <Button label="See it in your history" trailing="next" onPress={() => go('entry', { entry: 'today' })} testID="see-history" />
          <Button kind="quiet" label="Done" onPress={() => { send({ type: 'put-away' }); go('today'); }} testID="finish-done" />
        </View>
      </View>
    </Page>
  </Page>;
}

function Count({ to, name, delay }: { to: number; name: string; delay: number }) {
  const grown = useGrow(true, delay);
  const n = useCount(to, true, 1500 + delay * 0.6);
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: 8 * (1 - grown.value) }] }));
  return <Reanimated.View style={[s.count, lift]} accessible accessibilityLabel={number(to) + ' ' + name}>
    <T role="figure" tone="onDeepAccent" tabular>{number(n)}</T><T role="note" tone="onDeepSoft">{name}</T></Reanimated.View>;
}

/** Today beside the last time, from the same zero, with the difference said in words. */
function Compare({ done, before, delay }: { done: Finished; before?: Entry; delay: number }) {
  const { c } = useTheme();
  if (!before) return <View><T role="heading">The first page of this workout</T><T tone="soft">Next time, you will see the two side by side here.</T></View>;
  const heavy = done.weight > 0 || before.weight > 0, unit = heavy ? ' lb' : ' reps';
  const a = heavy ? done.weight : done.reps, b = heavy ? before.weight : before.reps, more = a - b, top = Math.max(a, b, 1);
  const title = !more ? 'The same as last time' : number(Math.abs(more)) + unit + (more > 0 ? ' more' : ' less') + ' than last time';
  return <View accessible accessibilityLabel={title + '. Today ' + number(a) + unit + ', ' + dayMonth(before.date) + ' ' + number(b) + unit}>
    <T role="heading">{title}</T>
    <View style={s.bars}>
      <Bar name="Today" value={number(a) + unit} part={a / top} color={c.chart} delay={delay} strong />
      <Bar name={dayMonth(before.date)} value={number(b) + unit} part={b / top} color={c.chart2} delay={delay + 160} />
    </View>
  </View>;
}
function Bar({ name, value, part, color, delay, strong }: { name: string; value: string; part: number; color: string; delay: number; strong?: boolean }) {
  const { composed } = useTheme();
  const grown = useGrow(true, delay);
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0.01, grown.value) }] }));
  return <View><View style={s.legend}><T role="note" tone={strong ? 'ink' : 'soft'}>{name}</T><T role="note" tone={strong ? 'ink' : 'soft'}>{value}</T></View>
    <Reanimated.View style={[composed ? s.bar : s.barSoft, { width: `${part * 100}%`, backgroundColor: color }, grow]} /></View>;
}
