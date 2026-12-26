import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type ScrollView } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Icon } from '../../features/shared/icons';
import { usePace } from './app';
import { timeInk } from './ChartLap';
import { h } from './history.tokens';
import { setsByMove, weeksOf, type Show } from './historyData';
import { Button, Choice, Head, p, Txt, useTextScale } from './kit';
import { dayName, longMinutes, minutesOf, plural, shortDate, totalWeight, type PaceSession, weightWord } from './model';
import { LapScroll, run, stride, Stride, Tap, useStill } from './motion';
import { exercisesOf, totals } from './progressData';
import { liftedKg } from '../demoStore';

type Unit = 'lb' | 'kg';

/** Every saved workout and snack. Each week is one lane, and each day on it is a stop. */
export function History() {
  const { history, now, plan, profile: { unit }, focus, go, openRecap, removeSnack } = usePace();
  const [show, setShow] = useState<Show>('all');
  const [open, setOpen] = useState<string | undefined>(focus);
  const [more, setMore] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const asked = useRef<View>(null);
  const placed = useRef(false);
  const weeks = useMemo(() => weeksOf(history, show, now), [history, now, show]);
  const colors = useMemo(() => new Map(exercisesOf(history, plan).map(one => [one.id, one])), [history, plan]);
  const sum = useMemo(() => totals(history), [history]);
  const target = focus ? weeks.findIndex(week => week.items.some(item => item.id === focus)) : -1;
  // An entry that was asked for is always on the page, however old it is.
  const count = Math.max(h.weeksAtFirst, target + 1) + more * h.weeksMore;
  const toggle = useCallback((id: string) => setOpen(old => old === id ? undefined : id), []);
  const recap = useCallback((id: string) => openRecap(id), [openRecap]);
  /** Brings the entry someone came to see near the top, once, after it has a place on the page. */
  const arrive = () => {
    if (placed.current) return;
    placed.current = true;
    requestAnimationFrame(() => asked.current?.measureInWindow((_x, y) => { if (y > 300) scroll.current?.scrollTo({ y: y - 150, animated: false }); }));
  };
  const left = weeks.length - count;
  const lane = h.lane * Math.min(2, Math.max(1, useTextScale()));
  return (
    <View style={s.page}>
      <LapScroll scrollRef={scroll} testID="pace-history" style={s.page} contentContainerStyle={s.content}>
        <Head title="History" back={() => go('progress')} backLabel="Back to Progress" />
        {history.length > 0 && <>
          <View style={s.filters} accessibilityRole="radiogroup" accessibilityLabel="Show">
            {(['all', 'workouts', 'snacks'] as const).map(key => (
              <Choice key={key} label={{ all: 'All', workouts: `Workouts, ${sum.workouts}`, snacks: `Snacks, ${sum.snacks}` }[key]}
                text={{ all: 'All', workouts: `${sum.workouts} workouts`, snacks: `${sum.snacks} snacks` }[key].replace(/^1 (\w+)s$/, '1 $1')}
                selected={show === key} onPress={() => { setShow(key); setMore(0); }} testID={`show-${key}`} />
            ))}
          </View>
          {weeks.slice(0, count).map((week, w) => (
            <Stride key={`${show}-${week.from}`} index={w < 3 ? w : 0} from={w % 2 ? 'right' : 'left'} far={20}>
              <View style={s.week}>
                <Txt role="title">{week.title}</Txt>
                <Txt role="small" color={p.theme.muted}>{[week.workouts ? plural(week.workouts, 'workout') : '', longMinutes(week.minutes), week.kg ? totalWeight(week.kg, unit) : ''].filter(Boolean).join(' · ')}</Txt>
              </View>
              <View>
                <View style={[s.lane, { width: lane, borderRadius: lane / 2 }]} />
                {week.items.map(item => (
                  <View key={item.id} ref={item.id === focus ? asked : undefined} collapsable={false} onLayout={item.id === focus ? arrive : undefined}>
                    <Entry item={item} open={open === item.id} welcome={item.id === focus} toggle={toggle} recap={recap} remove={removeSnack} unit={unit} colors={colors} />
                  </View>
                ))}
              </View>
            </Stride>
          ))}
          {!weeks.length && <View style={s.none}>
            <Txt role="lead">{show === 'snacks' ? 'No snacks yet' : 'No workouts yet'}</Txt>
            <Txt color={p.theme.muted}>{show === 'snacks' ? 'A few stair raises count. You can add one from Progress.' : 'Your first one will show up here.'}</Txt>
          </View>}
          {left > 0 ? <Button compact kind="soft" icon="footprints" label="Show earlier" onPress={() => setMore(more + 1)} testID="history-earlier" />
            : weeks.length > 0 && <Txt role="detail" color={p.theme.muted} center>That’s where you started. Look how far you’ve come.</Txt>}
        </>}
        {!history.length && <View style={s.none}>
          <Txt role="display">Your first workout will show up here</Txt>
          <Txt color={p.theme.muted}>So will the little snacks in between.</Txt>
        </View>}
      </LapScroll>
    </View>
  );
}

/** One stop on the week's lane. Workouts are large stops and snacks are small ones. */
const Entry = memo(function Entry({ item, open, welcome, toggle, recap, remove, unit, colors }: {
  item: PaceSession; open: boolean; welcome: boolean; toggle(id: string): void; recap(id: string): void; remove(id: string): void; unit: Unit;
  colors: ReadonlyMap<string, { fill: string; bed: string }>;
}) {
  const grow = Math.min(2, Math.max(1, useTextScale()));
  const groups = useMemo(() => setsByMove(item), [item]);
  const kg = liftedKg(item);
  const minutes = `${minutesOf(item.seconds)} min`;
  const day = dayName(item.savedAt, 'long');
  const colour = (id: string) => colors.get(id) ?? { fill: p.theme.line, bed: p.theme.soft };
  const facts = [minutes, item.snack ? '' : kg ? totalWeight(kg, unit) : 'bodyweight'].filter(Boolean).join(' · ');
  return (
    <View>
      <Tap testID={`history-${item.id}`} label={`${day}, ${shortDate(item.savedAt)}. ${item.plan.name}. ${facts}. ${item.snack ? 'Snack' : plural(item.entries.length, 'set')}.`}
        state={{ expanded: open }} onPress={() => toggle(item.id)} style={[s.row, item.snack && s.rowSmall]} give={0.98}>
        <View style={[s.stop, { width: h.lane * grow }]}>
          <Stop item={item} welcome={welcome} open={open} size={h.disc * grow} />
        </View>
        {item.snack ? (
          <View style={s.words}><Txt role="detail">{item.plan.name}</Txt><Txt role="small" color={p.theme.muted}>{dayName(item.savedAt)}, {shortDate(item.savedAt)} · {minutes} snack</Txt></View>
        ) : (
          <View style={s.words}>
            <Txt role="strong">{item.plan.name}</Txt>
            <Txt role="detail" color={p.theme.muted}>{facts}</Txt>
            <View style={s.steps}>
              {groups.map(group => <View key={group.id} style={s.group}>
                {group.sets.map((_, i) => <View key={i} style={[s.step, { backgroundColor: colour(group.id).fill }]} />)}
              </View>)}
            </View>
          </View>
        )}
        <Turn open={open} />
      </Tap>
      {open && <View style={[s.inside, { marginLeft: h.lane * grow + p.space.m }]}>
        {groups.map((group, g) => {
          // One weight for every set is said once, beside the name.
          const same = group.sets.every(set => set.kg === group.sets[0].kg);
          return (
            <Stride key={group.id} index={g} from="right" far={30}>
              {item.snack ? null : <Txt role="detail"><Txt role="detail" style={s.move}>{group.name}</Txt>{same ? `, ${weightWord(group.sets[0].kg, unit)}` : ''}</Txt>}
              <View style={s.sets}>
                {group.sets.map((set, i) => (
                  <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${plural(set.reps, 'rep')}, ${weightWord(set.kg, unit)}`} style={[s.set, { backgroundColor: colour(group.id).bed }]}>
                    <Txt role="strong">{plural(set.reps, 'rep')}</Txt>
                    {!same && <Txt role="small">{weightWord(set.kg, unit)}</Txt>}
                  </View>
                ))}
              </View>
            </Stride>
          );
        })}
        {item.snack && !groups.length && <Txt role="detail" color={p.theme.muted}>A little movement in the middle of the day.</Txt>}
        <Txt role="small" color={p.theme.muted}>
          {new Date(item.savedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}{item.snack ? '' : item.entries.length < item.plan.total ? ` · ${item.entries.length} of ${item.plan.total} sets, all of them yours` : ` · all ${plural(item.plan.total, 'set')}`}
        </Txt>
        {!item.snack && <Button compact kind="soft" label="Open the recap" trail="arrow-right" onPress={() => recap(item.id)} style={s.recap} testID={`open-recap-${item.id}`} />}
        {item.snack && <Button compact kind="soft" label="Take this out" onPress={() => remove(item.id)} style={s.recap} testID={`remove-${item.id}`} />}
      </View>}
    </View>
  );
});

function Stop({ item, welcome, open, size }: { item: PaceSession; welcome: boolean; open: boolean; size: number }) {
  const still = useStill();
  const hop = useSharedValue(0);
  const ring = useSharedValue(0);
  useEffect(() => {
    if (!welcome || still) return;
    // A small hello for the entry someone came to see.
    hop.value = withDelay(260, withSequence(withTiming(1, run(150)), withSpring(0, stride)));
    ring.value = withDelay(480, withTiming(1, run(700)));
  }, [hop, ring, still, welcome]);
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: -16 * hop.value }, { scale: 1 + hop.value * 0.12 }] }));
  const out = useAnimatedStyle(() => ({ opacity: ring.value > 0 && ring.value < 1 ? 1 - ring.value : 0, transform: [{ scale: 0.6 + ring.value * 0.9 }] }));
  if (item.snack) return <Animated.View style={[s.disc, s.discSmall, up]}><Icon name="footprints" size={p.size.iconS} color={p.theme.ink} /></Animated.View>;
  return (
    <>
      <Animated.View pointerEvents="none" style={[s.ring, out]} />
      <Animated.View style={[s.disc, { minWidth: size, minHeight: size, borderRadius: size }, open && s.discOpen, up]}>
        <Txt role="small" color={open ? p.theme.paper : p.theme.muted} center>{dayName(item.savedAt)}</Txt>
        <Txt role="lead" color={open ? p.theme.paper : p.theme.ink} center>{new Date(item.savedAt).getDate()}</Txt>
      </Animated.View>
    </>
  );
}

function Turn({ open }: { open: boolean }) {
  const still = useStill();
  const turned = useSharedValue(open ? 1 : 0);
  useEffect(() => { turned.value = still ? Number(open) : withSpring(Number(open), stride); }, [open, still, turned]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turned.value * 180}deg` }] }));
  return <Animated.View style={spin}><Icon name="chevron-down" size={p.size.iconS + 2} color={p.theme.muted} /></Animated.View>;
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0, backgroundColor: p.theme.paper },
  content: { paddingHorizontal: p.space.l, paddingTop: p.space.s, paddingBottom: p.space.xxl, gap: p.space.l },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s },
  week: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: p.space.m, paddingBottom: p.space.s },
  lane: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: p.theme.soft },
  row: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, paddingVertical: p.space.s, minHeight: h.lane },
  rowSmall: { paddingVertical: p.space.xxs, minHeight: p.size.touch },
  stop: { alignItems: 'center', justifyContent: 'center' },
  disc: { backgroundColor: p.theme.card, alignItems: 'center', justifyContent: 'center' },
  discOpen: { backgroundColor: p.theme.ink },
  discSmall: { width: h.small, height: h.small, borderRadius: h.small / 2, backgroundColor: timeInk.snacks },
  ring: { position: 'absolute', width: h.burst, height: h.burst, borderRadius: h.burst / 2, borderWidth: h.ring, borderColor: p.color.sun },
  words: { flex: 1 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.s, paddingTop: p.space.xs },
  group: { flexDirection: 'row', gap: p.space.xxs + 1 },
  step: { width: h.step.wide, height: h.step.high, borderRadius: p.radius.pill },
  inside: { paddingBottom: p.space.ml, gap: p.space.sm },
  move: { fontFamily: p.theme.bold },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: p.space.xs + p.space.xxs, paddingTop: p.space.xs },
  set: { paddingHorizontal: p.space.m, paddingVertical: p.space.xs, borderRadius: p.radius.m, alignItems: 'center' },
  recap: { alignSelf: 'flex-start' },
  none: { gap: p.space.s, paddingVertical: p.space.xl },
});
