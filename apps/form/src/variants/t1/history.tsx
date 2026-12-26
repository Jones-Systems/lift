// History, kept the way a gardener keeps a year: each month is a bed with a flower for every workout and a berry for every
// snack, planted on its day. Below it, workouts are slips of paper you can open and snacks are a light line between them.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Icon } from '../../features/shared/icons';
import { useApp } from '../lab/app';
import { movement, type SetSpec } from '../lab/data';
import { useDevice } from '../lab/device';
import { setText } from '../lab/model';
import { byMonth, dayLabel, dayOfMonth, hoursText, inWords, weekdayOf, whole, type Entry } from '../lab/progress';
import { RevealScroll, useReveal } from '../lab/reveal';
import { Unfold } from './art';
import { Figure } from './figure';
import { bed, history, plainTone, slipTone } from './history.tokens';
import { glide, Lay, Primary, Quiet, RoundBtn, SetLine, Txt } from './kit';
import { Word } from './progress';
import { c, move } from './tokens';

type Show = 'all' | 'workout' | 'snack';
const SHOWS: readonly { id: Show; label: string }[] = [{ id: 'all', label: 'All' }, { id: 'workout', label: 'Workouts' }, { id: 'snack', label: 'Snacks' }];
const FIRST_MONTHS = 2;
const MORE_MONTHS = 3;
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function History() {
  const { state, act, reduceMotion } = useApp();
  const [show, setShow] = useState<Show>('all');
  const [months, setMonths] = useState(FIRST_MONTHS);
  const all = useMemo(() => byMonth(show === 'all' ? state.history : state.history.filter((e) => e.kind === show)), [state.history, show]);
  const shown = all.slice(0, months);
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
            {entries.map((e, i) => (e.kind === 'snack' ? <Snack key={e.id} entry={e} /> : (
              <Lay key={e.id} order={m === 0 && i < 6 ? i * 0.6 : 0} tilt={i % 2 ? 1 : -1}>
                <Slip entry={e} open={state.entry === e.id} onToggle={() => act({ type: 'open-entry', id: state.entry === e.id ? null : e.id })} />
              </Lay>
            )))}
          </View>
        </View>
      ))}
      <View style={history.more}>
        {all.length === 0 ? (
          <>
            <Txt center>Nothing here yet. Your first workout will be the first flower.</Txt>
            <Primary label="Look at today’s workout" onPress={() => act({ type: 'go', to: 'workout' })} />
          </>
        ) : all.length > months
          ? <Quiet testID="t1-earlier" label={`Earlier, back to ${all[Math.min(all.length, months + MORE_MONTHS) - 1].month}`} onPress={() => setMonths((n) => n + MORE_MONTHS)} />
          : <Txt kind="aside" tone={c.soft} center>That’s where you began.</Txt>}
      </View>
    </RevealScroll>
  );
}

function Slip({ entry, open, onToggle }: { entry: Entry; open: boolean; onToggle: () => void }) {
  const { large } = useDevice();
  const tone = entry.title in slipTone ? slipTone[entry.title as keyof typeof slipTone] : plainTone;
  const line = `${hoursText(entry.minutes)}, ${entry.kg > 0 ? `${whole(entry.kg)} kg` : 'bodyweight'}`;
  return (
    <View style={[history.slipWrap, { backgroundColor: tone }]}>
      <Pressable testID={`t1-entry-${entry.id}`} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${dayLabel(entry.ago)}. ${entry.title}, ${line}`} onPress={onToggle} style={history.slip}>
        <View style={[history.date, large && history.dateLarge]}>
          <Txt kind="title">{dayOfMonth(entry.ago)}</Txt>
          <Txt kind="small" tone={c.greenDeep}>{entry.ago === 0 ? 'Today' : weekdayOf(entry.ago)}</Txt>
        </View>
        <View style={history.words}>
          <Txt kind="lead">{entry.title}</Txt>
          <Txt kind="small" tone={c.greenDeep}>{line}</Txt>
        </View>
        {large ? null : open ? <View style={history.picture}><Icon name="chevron-up" size={24} color={c.greenDeep} /></View> : entry.moves.length > 0 ? <View style={history.picture}><Figure move={entry.moves[0].move} size={68} mode="still" weight={entry.moves[0].sets.some((s) => s.kg > 0)} /></View> : null}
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
      <Txt kind="aside" tone={c.greenDeep} style={history.sentence}>{entry.kg > 0 ? `${count(entry.sets, 'set')}, and altogether ${inWords(entry.kg)}.` : `${count(entry.sets, 'set')}, all with your own weight.`}</Txt>
      {entry.moves.map((m, i) => (
        <View key={`${m.move}${i}`} style={[history.move, large && history.moveLarge]}>
          <Figure move={m.move} size={74} mode="still" weight={m.sets.some((s) => s.kg > 0)} />
          <View style={history.moveWords}>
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
      <View style={[history.snackMark, large && history.dateLarge]}><Berries /></View>
      <View style={history.words}><Txt>{entry.title} <Txt tone={c.soft}>{`${day}, ${entry.minutes} min`}</Txt></Txt></View>
    </View>
  );
}
function Berries() {
  return <Svg width={26} height={24} aria-hidden><Path d="M13 10C13 5 16 2 20 2" stroke={bed.stem} strokeWidth={2} strokeLinecap="round" fill="none" /><Circle cx={8} cy={15} r={6} fill={bed.berry} /><Circle cx={18} cy={16} r={6} fill={bed.berry} /></Svg>;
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
function Plant({ x, tall, snack, today, order, shown, still }: { x: number; tall: number; snack: boolean; today: boolean; order: number; shown: boolean; still: boolean }) {
  const p = useSharedValue(still ? 1 : 0);
  useEffect(() => { if (shown) p.value = still ? 1 : withDelay(order * 26, withTiming(1, glide(move.rise))); }, [shown, still, order, p]);
  const h = tall + 14;
  const grow = useAnimatedStyle(() => ({ transform: [{ translateY: (h / 2) * (1 - p.value) }, { scale: p.value }] }));
  return (
    <Reanimated.View style={[history.plant, { left: x - 11, top: bed.ground - h + 1 }, grow]}>
      <Svg width={22} height={h}>
        <Path d={`M11 ${h}V11`} stroke={bed.stem} strokeWidth={2.2} strokeLinecap="round" />
        {snack ? <Circle cx={11} cy={10} r={4.5} fill={bed.berry} /> : (
          <>
            {[0, 72, 144, 216, 288].map((turn) => <Path key={turn} d="M0 0C-5 -3 -4 -9 0 -10C4 -9 5 -3 0 0Z" fill={today ? bed.petalNow : bed.petal} transform={`translate(11 11) rotate(${turn})`} />)}
            <Circle cx={11} cy={11} r={2.8} fill={bed.heart} />
          </>
        )}
      </Svg>
    </Reanimated.View>
  );
}
