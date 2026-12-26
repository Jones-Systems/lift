import { useMemo } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useApp, useTheme } from '../app';
import { dayMonth, dayNumber, loadText, monthName, moves, number, weekday, type Entry as Past, type MoveId, type PlannedSet } from '../data/sample';
import { Icon } from '../parts/Icon';
import { Ornament } from '../parts/Ornament';
import { Button, Page, T, Tap } from '../parts/ui';
import type { Params } from '../routes';
import { entryOrnament } from './progressMarks';
import { plural } from './progressWords';
import { s, size } from './entry.tokens';

/** How many pages have been turned since this one was opened, so Back returns to where the person came from. */
const trail = new WeakMap<Params, number>();
const felt: Record<string, string> = { Steady: 'It felt steady.', Strong: 'You felt strong.', Comfortable: 'It felt comfortable.', 'Hard work': 'It was hard work.' };

export function Entry() {
  const { state, route, go, back, canBack, calm } = useApp();
  const theme = useTheme(), { c, composed, shape } = theme;
  const pages = useMemo(() => state.history.filter(e => e.kind === 'workout'), [state.history]);
  const { entry: id, date } = route.params ?? {};
  const at = Math.max(0, id ? pages.findIndex(e => e.id === id) : date ? pages.findIndex(e => e.date <= date) : 0);
  const entry = pages[at] as Past | undefined, earlier = pages[at + 1], later = pages[at - 1];
  const turned = (route.params && trail.get(route.params)) ?? 0;
  const turn = (to: Past | undefined, way: 'turn' | 'back') => { if (!to) return; const params: Params = { entry: to.id }; trail.set(params, turned + 1); go('entry', params, way); };
  const leave = () => { if (canBack) for (let i = 0; i <= turned; i += 1) back(); else go('progress', undefined, 'back'); };

  const lean = useSharedValue(0);
  const swipe = Gesture.Pan().runOnJS(true).activeOffsetX([-16, 16]).failOffsetY([-14, 14])
    .onUpdate(e => { if (!calm) lean.value = Math.max(-16, Math.min(16, e.translationX * 0.14)); })
    .onEnd(e => { const far = Math.abs(e.translationX) > 64 || Math.abs(e.velocityX) > 600; if (far) { if (e.translationX > 0) turn(earlier, 'back'); else turn(later, 'turn'); } })
    .onFinalize(() => { lean.value = withTiming(0, { duration: 260, reduceMotion: ReduceMotion.System }); });
  const leaning = useAnimatedStyle(() => ({ transform: [{ translateX: lean.value }] }));
  if (!entry) return <Page back={leave} title="An earlier page"><T role="title" accessibilityRole="header">No pages yet.</T><T tone="soft">Your first finished workout will be page one.</T></Page>;

  const of = entryOrnament(entry), done = Object.entries(entry.sets ?? {}) as [MoveId, PlannedSet[]][];
  const sets = done.reduce((n, [, l]) => n + l.length, 0);
  const tones = { ink: composed ? c.chart : c.action, vein: c.page, outline: c.edge, accent: composed ? c.accent : c.chart2 };
  const folio = <View style={s.folio}>
    <View style={s.sideSlot}>{earlier && <Tap label={'Earlier page, ' + earlier.name + ', ' + dayMonth(earlier.date)} onPress={() => turn(earlier, 'back')} style={s.side} testID="earlier">
      <Icon name="back" color={c.accentInk} size={22} /><T role="label" tone="accentInk" style={s.sideText}>Earlier page</T></Tap>}</View>
    <View style={[s.sideSlot, s.sideRight]}>{later && <Tap label={'Later page, ' + later.name + ', ' + dayMonth(later.date)} onPress={() => turn(later, 'turn')} style={s.side} testID="later">
      <T role="label" tone="accentInk" style={s.sideText}>Later page</T><Icon name="next" color={c.accentInk} size={22} /></Tap>}</View>
  </View>;
  return <GestureDetector gesture={swipe} touchAction="pan-y"><View style={s.fill}>
    <Page back={leave} title={'Workout ' + number(pages.length - at)} footer={folio} tabs>
      <Reanimated.View style={leaning}>
        <View style={s.front}>
          <View style={composed ? s.bloom : s.bloomFriendly}><Ornament of={of} size={composed ? size.bloom : size.bloomFriendly} tones={tones} label={entry.name + ' ornament, ' + plural(sets, 'leaf', 'leaves') + ' for ' + plural(sets, 'set')} /></View>
          <View style={s.date} accessible aria-label={weekday(entry.date) + ', ' + dayMonth(entry.date) + ', ' + entry.date.slice(0, 4)}>
            <T role="lead" tone="soft">{weekday(entry.date)}</T>
            <T role="figureLarge">{dayNumber(entry.date)}</T>
            <T role="heading">{monthName(entry.date)}</T>
            <T role="note" tone="soft">{entry.date.slice(0, 4)}</T>
          </View>
        </View>
        <View style={s.name}>
          <T role="title" accessibilityRole="header">{entry.name}</T>
          <View style={s.figures}>
            <Figure value={number(entry.weight)} word="pounds" /><Figure value={number(entry.minutes)} word={entry.minutes === 1 ? 'minute' : 'minutes'} /><Figure value={number(entry.reps)} word={entry.reps === 1 ? 'repetition' : 'repetitions'} />
          </View>
        </View>
        {entry.feeling && <T role="lead" style={s.felt}>{felt[entry.feeling] ?? entry.feeling + '.'}</T>}
        <View style={s.moves}>{done.map(([move, list], i) => <View key={move}>
          <View style={s.moveTop}>
            <Ornament of={{ plan: of.plan, done: of.plan.map((n, k) => k === i ? of.done[k] ?? n : 0) }} size={size.spray} tones={tones} />
            <T role="subheading" style={s.moveName} accessibilityRole="header">{moves[move].name}</T>
          </View>
          <View style={s.sets}>{list.map((set, k) => <View key={k} accessible aria-label={'Set ' + (k + 1) + ', ' + plural(set.reps, 'repetition') + ', ' + loadText(move, set.load)}
            style={[s.set, !composed && [s.setTile, shape.small, { backgroundColor: c.raised }]]}>
            <T role="figure">{set.reps}</T><T role="note" tone="soft">{loadText(move, set.load)}</T>
          </View>)}</View>
        </View>)}</View>
        <Button label="Do this workout again" icon="workout" onPress={() => go('confirm', { workout: entry.workout })} style={s.again} testID="again" />
      </Reanimated.View>
    </Page>
  </View></GestureDetector>;
}
function Figure({ value, word }: { value: string; word: string }) {
  return <View accessible aria-label={value + ' ' + word}><T role="figure">{value}</T><T role="note" tone="soft">{word}</T></View>;
}
