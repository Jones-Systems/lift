// History by the month: twelve discs, each as big as the time you moved. Pick one and its workouts slide in as lanes of
// light, as long as the time they took, with snacks as short notes in between.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, Pressable, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { movement } from '../lab/data';
import { useDevice } from '../lab/device';
import { setRuns, setText } from '../lab/model';
import { byMonth, dayLabel, dayOfMonth, hoursText, totalsOf, weekdayOf, whole, type Entry } from '../lab/progress';
import { RevealScroll, useReveal } from '../lab/reveal';
import { Figure } from './figure';
import { history, lane, laneInk, laneTone } from './history.tokens';
import { Give, Primary, Quiet, Roll, RoundBtn, spring, Swing, Txt } from './kit';
import { Unfold } from './plan';
import { Slider } from './progress';
import { c, move } from './tokens';

type Show = 'all' | 'workout' | 'snack';
const SHOWS: readonly { id: Show; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'workout', label: 'Workouts' }, { id: 'snack', label: 'Snacks' }];

export function History() {
  const { state, act, reduceMotion } = useApp();
  const months = useMemo(() => byMonth(state.history).slice(0, 12), [state.history]);
  const [at, setAt] = useState(0);
  const scroll = useRef<ScrollView | null>(null);
  const [show, setShow] = useState<Show>('all');
  const now = months[Math.min(at, months.length - 1)];
  const entries = now ? now.entries.filter((e) => show === 'all' || e.kind === show) : [];
  const sums = totalsOf(entries);
  const longest = Math.max(1, ...(now?.entries ?? []).map((e) => e.minutes));
  const most = Math.max(1, ...months.map((m) => m.totals.minutes));
  return (
    <RevealScroll scrollRef={scroll} reduceMotion={reduceMotion} contentContainerStyle={history.page}>
      <View style={history.head}>
        <RoundBtn icon="chevron-left" label="Back to Progress" testID="t2-history-back" onPress={() => act({ type: 'go', to: 'progress' })} />
        <Txt kind="title" accessibilityRole="header" style={history.grow}>History</Txt>
      </View>
      {!now ? (
        <View style={history.none}><Txt center>Nothing here yet. Your first workout will appear here.</Txt><Primary label="See today’s workout" onPress={() => act({ type: 'go', to: 'workout' })} /></View>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={history.months} accessibilityRole="radiogroup" accessibilityLabel="Month">
            {months.map((m, i) => <Moon key={m.month} name={m.month} share={m.totals.minutes / most} on={i === at} order={i} onPress={() => setAt(i)} />)}
          </ScrollView>
          <View style={history.sums} accessibilityLiveRegion="polite">
            {show === 'snack' ? <Sum value={String(sums.snacks)} unit={sums.snacks === 1 ? 'snack' : 'snacks'} /> : <><Sum value={String(sums.workouts)} unit={sums.workouts === 1 ? 'workout' : 'workouts'} /><Sum value={whole(sums.kg)} unit="kg lifted" /></>}
            <Sum value={String(sums.minutes)} unit="minutes" />
          </View>
          <Slider wide label="What to show" options={SHOWS} value={show} onPick={setShow} testID="t2-show" />
          <View style={history.lanes} key={`${now.month}${show}`}>
            {entries.length === 0 ? <Txt center tone={c.soft}>{`No ${show === 'snack' ? 'snacks' : 'workouts'} this month, and that’s fine.`}</Txt> : null}
            {entries.map((e, i) => (e.kind === 'snack'
              ? <Swing key={e.id} order={Math.min(i, 6)} from="right"><Snack entry={e} /></Swing>
              : <Swing key={e.id} order={Math.min(i, 6)} from="left"><Lane entry={e} share={e.minutes / longest} open={state.entry === e.id} onToggle={() => act({ type: 'open-entry', id: state.entry === e.id ? null : e.id })} /></Swing>))}
            {at < months.length - 1 ? <Quiet testID="t2-next-month" icon="chevron-down" label={`Earlier: ${months[at + 1].month.split(' ')[0]}`} onPress={() => { setAt(at + 1); scroll.current?.scrollTo({ y: 0, animated: !reduceMotion }); }} style={history.onward} /> : null}
          </View>
        </>
      )}
    </RevealScroll>
  );
}

function Sum({ value, unit }: { value: string; unit: string }) {
  return <View accessible accessibilityLabel={`${value} ${unit}`}><Roll value={value} kind="number" /><Txt kind="small" tone={c.soft}>{unit}</Txt></View>;
}

function Moon({ name, share, on, order, onPress }: { name: string; share: number; on: boolean; order: number; onPress: () => void }) {
  const { reduceMotion } = useApp();
  const size = lane.moonMin + (lane.moonMax - lane.moonMin) * share;
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { p.value = reduceMotion ? 1 : withDelay(order * move.stagger, withSpring(1, spring('swing'))); }, [reduceMotion, order, p]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - p.value) * 26 }, { scale: 0.4 + p.value * 0.6 }] }));
  const [word] = name.split(' ');
  return (
    <Give label={name} selected={on} testID={`t2-month-${order}`} onPress={onPress} style={history.month}>
      <Reanimated.View style={[history.moon, { width: size, height: size, borderRadius: size / 2, backgroundColor: on ? c.lime : lane.moonRest }, rise]} />
      <Txt kind="axisOn" tone={on ? c.lime : c.soft}>{word.slice(0, 3)}</Txt>
    </Give>
  );
}

function Lane({ entry, share, open, onToggle }: { entry: Entry; share: number; open: boolean; onToggle: () => void }) {
  const { reduceMotion } = useApp();
  const { width, large } = useDevice();
  const { ref, shown } = useReveal();
  const known = entry.title in laneTone ? (entry.title as keyof typeof laneTone) : 'Full-body strength';
  const full = width - 24;
  const long = full * (lane.least + (1 - lane.least) * share ** 3);
  const p = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => { if (shown) p.value = reduceMotion ? 1 : withDelay(160, withSpring(1, spring('float'))); }, [shown, reduceMotion, p]);
  const reach = useAnimatedStyle(() => ({ transform: [{ translateX: (p.value - 1) * long }] }));
  const line = `${hoursText(entry.minutes)}, ${entry.kg > 0 ? `${whole(entry.kg)} kg` : 'bodyweight'}`;
  return (
    <View ref={ref} style={history.lane}>
      <Reanimated.View pointerEvents="none" style={[history.light, large && history.lightLarge, { width: long, backgroundColor: laneTone[known] }, reach]} />
      <Pressable testID={`t2-entry-${entry.id}`} accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${dayLabel(entry.ago)}. ${entry.title}, ${line}`} onPress={onToggle} style={history.press}>
        <View style={[history.date, large && history.dateLarge]}>
          <Txt kind="number" tone={laneInk[known]}>{dayOfMonth(entry.ago)}</Txt>
          <Txt kind="tab" tone={c.soft}>{entry.ago === 0 ? 'Today' : weekdayOf(entry.ago)}</Txt>
        </View>
        <View style={history.words}><Txt kind="strong">{entry.title}</Txt><Txt kind="small" tone={c.soft}>{line}</Txt></View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={22} color={c.soft} />
      </Pressable>
      <Unfold open={open}><Inside entry={entry} /></Unfold>
    </View>
  );
}

function Inside({ entry }: { entry: Entry }) {
  const { large } = useDevice();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={history.inside}>
      {entry.moves.map((m, i) => (
        <Swing key={`${m.move}${i}`} order={i} style={[history.move, large && history.moveLarge]}>
          <View style={history.stage}><Figure move={m.move} size={112} mode="still" weight={m.sets.some((s) => s.kg > 0)} /></View>
          <View style={history.floor} />
          <Txt kind="strong" numberOfLines={large ? 2 : 1}>{movement(m.move).short}</Txt>
          <View style={history.sets}>
            {setRuns(m.sets).map(({ set, times }, n) => <Txt key={n} kind="small" tone={c.soft} accessibilityLabel={`${times} ${times === 1 ? 'set' : 'sets'}: ${setText(m.move, set)}`}><Txt kind="smallStrong">{`${times} × `}</Txt>{setText(m.move, set)}</Txt>)}
          </View>
        </Swing>
      ))}
    </ScrollView>
  );
}

function Snack({ entry }: { entry: Entry }) {
  const day = entry.ago === 0 ? 'Today' : `${weekdayOf(entry.ago)} ${dayOfMonth(entry.ago)}`;
  return (
    <View style={history.snack} accessible accessibilityLabel={`${dayLabel(entry.ago)}. Snack: ${entry.title}, ${entry.minutes} minutes`}>
      <View style={history.snackDot} />
      <Txt style={history.shrink} kind="small">{entry.title} <Txt kind="small" tone={c.peach}>{`${day}, ${entry.minutes} min`}</Txt></Txt>
    </View>
  );
}
