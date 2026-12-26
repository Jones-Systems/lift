// History, kept like a field notebook: each month opens with a strip of pressed stems, one for every workout and as tall as
// the time it took, set on its day. The newest workout has a plate of its own; earlier
// ones are lines on one sheet per week that open where they are, with snacks noted in between.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { movement, type SetSpec } from '../lab/data';
import { useDevice } from '../lab/device';
import { setText } from '../lab/model';
import { byMonth, dayLabel, dayOfMonth, hoursText, weekdayOf, weekOf, whole, type Entry } from '../lab/progress';
import { RevealScroll, useReveal } from '../lab/reveal';
import { Unfold } from './art';
import { Figure } from './figure';
import { bed, history } from './history.tokens';
import { glide, Lay, Primary, Quiet, RoundBtn, SetLine, Txt } from './kit';
import { Word } from './progress';
import { c, move } from './tokens';

type Show = 'all' | 'workout' | 'snack';
const SHOWS: readonly { id: Show; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'workout', label: 'Workouts' }, { id: 'snack', label: 'Snacks' }];
const FIRST_MONTHS = 2;
const MORE_MONTHS = 3;
/** Today is a Wednesday, so this week's Monday was two days ago. */
const MONDAY = 2;
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function History() {
  const { state, act, reduceMotion } = useApp();
  const [show, setShow] = useState<Show>('all');
  const [months, setMonths] = useState(FIRST_MONTHS);
  const all = useMemo(() => byMonth(show === 'all' ? state.history : state.history.filter((e) => e.kind === show)), [state.history, show]);
  const shown = all.slice(0, months);
  const newest = state.history.find((e) => e.kind === 'workout')?.id;
  return (
    <RevealScroll reduceMotion={reduceMotion} contentContainerStyle={history.page}>
      <View style={history.head}>
        <RoundBtn icon="chevron-left" label="Back to Progress" testID="t1-history-back" onPress={() => act({ type: 'go', to: 'progress' })} />
        <SetLine style={history.headWords}><Txt kind="title" accessibilityRole="header">History</Txt></SetLine>
      </View>
      <View style={history.filters} accessibilityRole="radiogroup" accessibilityLabel="What to show">
        {SHOWS.map((s) => <Word key={s.id} label={s.label} on={s.id === show} onPress={() => { setShow(s.id); setMonths(FIRST_MONTHS); }} testID={`t1-show-${s.id}`} />)}
      </View>
      {shown.map(({ month, entries, totals }, m) => (
        <View key={`${show}${month}`} style={[history.month, m > 0 && history.monthLater]}>
          <View style={history.monthHead}>
            <Txt kind="heading" accessibilityRole="header">{month}</Txt>
            <Txt kind="aside" tone={c.clayInk}>{[totals.workouts ? count(totals.workouts, 'workout') : '', totals.snacks ? count(totals.snacks, 'snack') : '', hoursText(totals.minutes)].filter(Boolean).join(', ')}</Txt>
          </View>
          <Bed entries={entries} />
          <View style={history.entries}>
            {byWeek(entries).map((week) => (
              <Lay key={week.id} tilt={0.5}>
                <View style={history.weekHead}><Txt kind="smallStrong">{week.label}</Txt><Txt kind="small" tone={c.soft}>{hoursText(week.entries.reduce((n, e) => n + e.minutes, 0))}</Txt></View>
                <View style={history.sheet}>
                  {week.entries.map((e) => (e.kind === 'snack' ? <Snack key={e.id} entry={e} /> : (
                    <Workout key={e.id} entry={e} first={e.id === newest} open={state.entry === e.id} onToggle={() => act({ type: 'open-entry', id: state.entry === e.id ? null : e.id })} />
                  )))}
                </View>
              </Lay>
            ))}
          </View>
        </View>
      ))}
      <View style={history.more}>
        {all.length === 0 ? (
          <>
            <Txt center>Nothing here yet. Your first workout will start this page.</Txt>
            <Primary label="Look at today’s workout" onPress={() => act({ type: 'go', to: 'workout' })} />
          </>
        ) : all.length > months
          ? <Quiet testID="t1-earlier" label={`Earlier, back to ${all[Math.min(all.length, months + MORE_MONTHS) - 1].month}`} onPress={() => setMonths((n) => n + MORE_MONTHS)} />
          : <Txt kind="aside" tone={c.soft} center>That’s where you began.</Txt>}
      </View>
    </RevealScroll>
  );
}

/** Entries by calendar week, newest first. This week runs from Monday to today. */
function byWeek(entries: readonly Entry[]): { id: number; label: string; entries: Entry[] }[] {
  const out: { id: number; label: string; entries: Entry[] }[] = [];
  for (const e of entries) {
    const id = weekOf(e.ago);
    const last = out.at(-1);
    if (last?.id === id) last.entries.push(e);
    else out.push({ id, label: id === 0 ? 'This week' : id === 1 ? 'Last week' : `Week of ${dayLabel(MONDAY + id * 7).replace(/^\w+, /, '')}`, entries: [e] });
  }
  return out;
}

function Workout({ entry, first, open, onToggle }: { entry: Entry; first: boolean; open: boolean; onToggle: () => void }) {
  const { large, width } = useDevice();
  const line = `${hoursText(entry.minutes)}, ${entry.kg > 0 ? `${whole(entry.kg)} kg` : 'bodyweight'}`;
  const press = { testID: `t1-entry-${entry.id}`, accessibilityRole: 'button' as const, 'aria-expanded': open, accessibilityLabel: `${dayLabel(entry.ago)}. ${entry.title}, ${line}`, onPress: onToggle };
  if (first) {
    return (
      <View style={history.plate}>
        <Pressable {...press} style={history.plateTop}>
          <View style={history.words}>
            <Txt kind="small" tone={c.greenDeep}>{dayLabel(entry.ago)}</Txt>
            <Txt kind="title">{entry.title}</Txt>
            <Txt tone={c.greenDeep}>{line}</Txt>
            <View style={history.seeSets}><Txt kind="strong" tone={c.green}>{open ? 'Close' : 'See every set'}</Txt><Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={c.green} /></View>
          </View>
          {large || entry.moves.length === 0 ? null : <Figure move={entry.moves[0].move} size={width < 380 ? 108 : 132} mode="still" weight={entry.moves[0].sets.some((s) => s.kg > 0)} />}
        </Pressable>
        <Unfold open={open}><Inside entry={entry} /></Unfold>
      </View>
    );
  }
  return (
    <View>
      <Pressable {...press} style={history.row}>
        <View style={[history.date, large && history.dateLarge]}>
          <Txt kind="heading">{dayOfMonth(entry.ago)}</Txt>
          <Txt kind="small" tone={c.soft}>{entry.ago === 0 ? 'Today' : weekdayOf(entry.ago)}</Txt>
        </View>
        <View style={history.words}>
          <Txt kind="lead">{entry.title}</Txt>
          <Txt kind="small" tone={c.soft}>{line}</Txt>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={22} color={c.greenDeep} />
      </Pressable>
      <Unfold open={open}><Inside entry={entry} /></Unfold>
    </View>
  );
}

/** Matching sets in a row are said once. */
function runs(sets: readonly SetSpec[]): { set: SetSpec; times: number }[] {
  const out: { set: SetSpec; times: number }[] = [];
  for (const set of sets) {
    const last = out.at(-1);
    if (last && last.set.reps === set.reps && last.set.kg === set.kg) last.times += 1; else out.push({ set, times: 1 });
  }
  return out;
}

function Inside({ entry }: { entry: Entry }) {
  const { large } = useDevice();
  return (
    <View style={history.inside}>
      <Txt kind="aside" tone={c.greenDeep} style={history.sentence}>{`${count(entry.sets, 'set')} across ${count(entry.moves.length, 'movement')}${entry.kg > 0 ? '' : ', all with your own weight'}.`}</Txt>
      {entry.moves.map((m, i) => (
        <View key={`${m.move}${i}`} style={[history.move, large && history.moveLarge]}>
          <Figure move={m.move} size={74} mode="still" weight={m.sets.some((s) => s.kg > 0)} />
          <View style={large ? history.moveWordsLarge : history.moveWords}>
            <Txt kind="strong">{movement(m.move).name}</Txt>
            <View style={history.sets}>{runs(m.sets).map(({ set, times }, n) => <View key={n} style={history.set}><Txt kind="small" accessibilityLabel={`${count(times, 'set')}: ${setText(m.move, set)}`}>{times > 1 ? <Txt kind="smallStrong">{`${times} sets  `}</Txt> : null}{setText(m.move, set)}</Txt></View>)}</View>
          </View>
        </View>
      ))}
    </View>
  );
}

function Snack({ entry }: { entry: Entry }) {
  const { large } = useDevice();
  const day = entry.ago === 0 ? 'Today' : `${weekdayOf(entry.ago)} ${dayOfMonth(entry.ago)}`;
  return (
    <View style={history.snack} accessible accessibilityLabel={`${dayLabel(entry.ago)}. Snack: ${entry.title}, ${entry.minutes} minutes`}>
      <View style={[history.snackMark, large && history.dateLarge]}><View style={history.snackDot} /></View>
      <View style={history.words}><Txt>{entry.title} <Txt tone={c.soft}>{`${day}, ${entry.minutes} min`}</Txt></Txt></View>
    </View>
  );
}
/** A month seen in one glance. The entries underneath carry the same facts in words, so this is hidden from screen readers. */
function Bed({ entries }: { entries: readonly Entry[] }) {
  const { reduceMotion } = useApp();
  const { width } = useDevice();
  const { ref, shown } = useReveal();
  const longest = Math.max(...entries.map((e) => e.minutes), 1);
  return (
    <View ref={ref} style={history.bed} pointerEvents="none" aria-hidden>
      <Svg width={width} height={bed.height}><Path d={`M14 ${bed.ground}C${width * 0.3} ${bed.ground - 5} ${width * 0.65} ${bed.ground + 4} ${width - 14} ${bed.ground - 1}`} stroke={bed.soil} strokeWidth={5} strokeLinecap="round" fill="none" /></Svg>
      {entries.map((e) => {
        const day = Number(dayOfMonth(e.ago));
        return <Plant key={e.id} x={bed.side + ((day - 1) / 30) * (width - bed.side * 2)} tall={e.kind === 'snack' ? 9 : 14 + (e.minutes / longest) * (bed.tallest - 14)} snack={e.kind === 'snack'} today={e.ago === 0} order={day} shown={shown} still={reduceMotion} />;
      })}
    </View>
  );
}
const LEAVES = [0, 1, 2, 3, 4] as const;
function Plant({ x, tall, snack, today, order, shown, still }: { x: number; tall: number; snack: boolean; today: boolean; order: number; shown: boolean; still: boolean }) {
  const p = useSharedValue(still ? 1 : 0);
  useEffect(() => { if (shown) p.value = still ? 1 : withDelay(order * 26, withTiming(1, glide(move.rise))); }, [shown, still, order, p]);
  const h = tall + 14;
  const grow = useAnimatedStyle(() => ({ transform: [{ translateY: (h / 2) * (1 - p.value) }, { scale: p.value }] }));
  return (
    <Reanimated.View style={[history.plant, { left: x - 11, top: bed.ground - h + 1 }, grow]}>
      <Svg width={22} height={h}>
        <Path d={`M11 ${h}C10.5 ${h * 0.6} 11.5 ${h * 0.4} 11 ${snack ? 10 : 6}`} stroke={bed.stem} strokeWidth={1.8} strokeLinecap="round" fill="none" />
        {snack ? <Circle cx={11} cy={9} r={3} fill={bed.berry} /> : LEAVES.filter((at) => at * 8 + 6 < h - 6).map((at) => (
          <Path key={at} d="M0 0C2.5 -4 6 -6.5 9.5 -7C8.5 -3 5 0 0 0Z" fill={today ? bed.now : at % 2 ? bed.leaf : bed.leafDeep} transform={`translate(11 ${at * 8 + 8}) scale(${at % 2 ? -1 : 1} 1)`} />
        ))}
      </Svg>
    </Reanimated.View>
  );
}
