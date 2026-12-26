import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { PressFeedback } from '../../features/shared/motionPrimitives';
import { webChoice } from '../../features/shared/webChoice';
import { RANGE_IDS, rangeSince, type RangeId } from '../../features/training/progressModel';
import type { Profile, ProgressProps, Theme } from '../contract';
import { Action, Back, Tick, Type } from '../kit';
import { useStudioFontScale } from '../typeScale';
import { Diary, Logged } from './Diary';
import { History, Week, WorkoutDetails } from './History';
import { Ledger } from './Ledger';
import { Meadow } from './Meadow';
import { Plot } from './Plot';
import { Chevron, Unfold } from './Unfold';
import { comparison, count, inPeriod, movementSeries, partial, savedWorkouts, shortDate, time, weightLabels, type Saved, type Series } from './model';

const periods = { '4w': '4 weeks', '12w': '12 weeks', all: 'All time' };

function Periods({ theme, range, change }: { theme: Theme; range: RangeId; change(range: RangeId): void }) {
  const large = useStudioFontScale() > 1.2;
  const curve = theme.id === 'pace' ? theme.radius : 28;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Time range"
      style={[s.periods, !large && s.horizontal, { backgroundColor: theme.soft, borderRadius: curve }]}>
      {RANGE_IDS.map(id => {
        const active = range === id;
        return (
          <Pressable key={id} testID={`progress-range-${id}`} accessibilityRole="radio" accessibilityLabel={periods[id]}
            accessibilityState={{ checked: active }} {...webChoice('radio', { checked: active })}
            tabIndex={Platform.OS === 'web' ? (active ? 0 : -1) : undefined} onPress={() => change(id)}
            style={({ pressed }) => [s.period, !large && s.flex, { borderRadius: curve - 4,
              backgroundColor: active ? theme.ink : 'transparent' }, pressed && s.pressed]}>
            <Type theme={theme} color={active ? theme.paper : theme.ink}
              style={{ textAlign: 'center', fontFamily: theme.bold }}>{periods[id]}</Type>
          </Pressable>
        );
      })}
    </View>
  );
}

function Picker({ theme, weight, choices, current, choose }: {
  theme: Theme; weight(kg: number, weighted?: boolean): string; choices: Series[]; current: Series; choose(item: Series): void;
}) {
  const [open, setOpen] = useState(false);
  const large = useStudioFontScale() > 1.3;
  const load = weight(current.kg, current.move.weighted);
  const grove = theme.id === 'grove';
  const title = (
    <View style={[s.wrap, s.flex]}>
      <Type theme={theme} role="title" style={[s.shrink, large && s.moveTitle]}>{current.move.name}</Type>
      <Type theme={theme} color={theme.muted}>{load}</Type>
    </View>
  );
  if (choices.length === 1) return <View style={s.picker}>{title}</View>;
  const menu = (
    <View style={s.menu}>
      <Type theme={theme} color={theme.muted} role="caption">All saved movements and weights</Type>
      {choices.map(item => {
        const label = weight(item.kg, item.move.weighted);
        const selected = item.key === current.key;
        return (
          <Pressable key={item.key} accessibilityRole="button" accessibilityState={{ selected }}
            {...(Platform.OS === 'web' && { 'aria-pressed': selected })}
            accessibilityLabel={`${item.move.name}, ${label}, ${count(item.points.length, 'workout')}`}
            onPress={() => { setOpen(false); choose(item); }}
            style={({ pressed }) => [s.option, { borderColor: theme.line }, pressed && s.pressed]}>
            <View style={s.flex}>
              <Type theme={theme} role="strong">{item.move.name}</Type>
              <Type theme={theme} color={theme.muted}>{label} · {count(item.points.length, 'workout')}</Type>
            </View>
            <Tick theme={theme} checked={selected} />
          </Pressable>
        );
      })}
    </View>
  );
  return (
    <View>
      <PressFeedback kind="row" testID="progress-movement" accessibilityState={{ expanded: open }}
        accessibilityLabel={`Choose movement and weight. ${current.move.name}, ${load}`}
        onPress={() => setOpen(!open)} style={s.picker}>
        {title}
        <View style={[s.disclosure, { backgroundColor: theme.soft, borderRadius: theme.id === 'pace' ? 10 : 18 }]}>
          {grove ? <Chevron open={open} size={22} color={theme.action} />
            : <Icon name={open ? 'chevron-up' : 'chevron-down'} size={22} color={theme.action} />}
        </View>
      </PressFeedback>
      {grove ? <Unfold open={open}>{menu}</Unfold> : open && menu}
    </View>
  );
}

function Insight({ design: { theme, Scene }, reduced, unit, item, since, focus, select, weight, openRecap, showAll }: {
  design: ProgressProps['design']; reduced: boolean; unit: Profile['unit']; item: Series; since: Date | null;
  focus?: string; select(id: string): void; weight(kg: number, weighted?: boolean): string; openRecap(id: string): void; showAll(): void;
}) {
  const [expanded, setExpanded] = useState<string>();
  // While the workout below the chart closes, it is still the one that was open.
  const logged = useRef<Saved | undefined>(undefined);
  const large = useStudioFontScale() > 1.3;
  const load = weight(item.kg, item.move.weighted);
  const points = since ? item.points.filter(p => p.session.savedAt >= since.getTime()) : item.points;
  if (!points.length) return (
    <View style={s.empty}>
      <Type theme={theme}>No sets for this movement and weight in this period.</Type>
      <Action theme={theme} label="Show all time" kind="outline" onPress={showAll} />
    </View>
  );
  const found = points.findIndex(point => point.session.id === focus);
  const selected = found < 0 ? points.length - 1 : found;
  const { session, reps } = points[selected];
  const grove = theme.id === 'grove';
  // Grove keeps this part in place while the movement changes, so an open workout belongs to its movement.
  const own = `${item.key} ${session.id}`;
  const open = expanded === own;
  if (open || !logged.current) logged.current = session;
  const date = shortDate(session.savedAt, new Date(session.savedAt).getFullYear() !== new Date().getFullYear());
  const single = points.length === 1;
  const earlier = single && item.points.length > 1;
  const onlySets = single ? session.entries.filter(entry => entry.moveId === item.move.id && entry.kg === item.kg) : [];
  const story = earlier ? 'One workout in this period. Earlier sets are in All time.' :
    comparison(points, selected, item.kg > 0 ? load : null);
  const summary = `${item.move.name}, ${load}. Most reps in one set on ${date} at ${time(session.savedAt)}, ${reps}. ${story}`;
  return (
    <View>
      <View accessible accessibilityLiveRegion="polite" aria-live="polite" accessibilityLabel={summary} style={s.insight}>
        {single && <Type theme={theme} role="caption" color={theme.muted}>Most reps in one set</Type>}
        <View style={s.focal}>
          <Text style={[s.number, large && s.largeNumber, {
            fontFamily: theme.id === 'pace' ? 'BarlowSemiCondensed700' : theme.display, color: theme.ink,
          }]}>{count(reps, 'rep')}</Text>
          <Type theme={theme} color={theme.muted}>{date}</Type>
        </View>
        <Type theme={theme} style={s.story}>{story}</Type>
      </View>
      {single && grove ? (
        <View style={s.singleton}>
          <Meadow theme={theme} bed={own} most={reps} plants={onlySets.map((entry, i) => ({
            key: String(i), reps: entry.reps, caption: `Set ${i + 1}`, label: `Set ${i + 1}, ${count(entry.reps, 'rep')}, ${load}`,
          }))} />
          {earlier && <Action theme={theme} kind="quiet" label="Show all time" onPress={showAll} />}
        </View>
      ) : single ? (
        <View style={s.singleton}>
          <Scene kind="progress" height={140} reduced={reduced} count={session.entries.length} total={session.plan.total} />
          <Type theme={theme} color={theme.muted}>
            {onlySets.length === 1 ? `One set · ${load}` :
              `${count(onlySets.length, 'set')} · ${onlySets.map(entry => entry.reps).join(', ')} reps`}
          </Type>
          {earlier && <Action theme={theme} kind="quiet" label="Show all time" onPress={showAll} />}
        </View>
      ) : (
        <Plot theme={theme} name={item.key} points={points} selected={selected}
          choose={i => { setExpanded(undefined); select(points[i].session.id); }} />
      )}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open}
        accessibilityLabel={`${open ? 'Hide' : 'View'} workout, ${date} at ${time(session.savedAt)}${partial(session) ? ', partial' : ''}`}
        onPress={() => setExpanded(open ? undefined : own)}
        style={({ pressed }) => [s.workoutLink, pressed && s.pressed]}>
        <Type theme={theme} role="strong" color={theme.action} style={s.shrink}>
          {open ? 'Hide workout' : 'View workout'}
        </Type>
        <Type theme={theme} role="caption" color={theme.muted} style={s.shrink}>
          {partial(session) ? 'Partial · ' : ''}{time(session.savedAt)}
        </Type>
        {grove ? <Chevron open={open} size={20} color={theme.action} />
          : <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color={theme.action} />}
      </Pressable>
      {grove ? (
        <Unfold open={open}><Logged theme={theme} workout={logged.current} unit={unit} weight={weight} openRecap={openRecap} named /></Unfold>
      ) : open && <WorkoutDetails theme={theme} workout={session} weight={weight} openRecap={openRecap} />}
    </View>
  );
}

const none: readonly { at: number; kg: number }[] = [];

export function Progress({ design, reduced, history, profile, plan, start, openRecap, back, focus: opened, weighIns = none }: ProgressProps) {
  const { theme, Scene } = design;
  const large = useStudioFontScale() > 1.4;
  const now = new Date();
  const workouts = useMemo(() => savedWorkouts(history), [history]);
  const choices = useMemo(() => movementSeries(workouts), [workouts]);
  const weight = useMemo(() => weightLabels(choices, profile.unit), [choices, profile.unit]);
  // A workout opened from its recap lands in history with its sets showing, in a period that includes it.
  const target = workouts.find(workout => workout.id === opened);
  const [range, setRange] = useState<RangeId>(() =>
    inPeriod(target ? [target] : workouts, '4w', now).length ? '4w' : 'all');
  const [movement, setMovement] = useState<string>();
  const [focus, setFocus] = useState<string>();
  const [historyOpen, setHistoryOpen] = useState(!!target);
  const since = rangeSince(range, now);
  const scoped = inPeriod(workouts, range, now);
  const item = choices.find(choice => choice.key === movement) ?? choices.find(choice =>
    choice.points.at(-1)?.session.id === workouts[0]?.id && choice.points.length > 1 &&
    (!since || choice.points[choice.points.length - 2].session.savedAt >= since.getTime())) ?? choices[0];
  const changeRange = (value: RangeId) => {
    if (value === range) return;
    setRange(value);
    setFocus(undefined);
    setMovement(item?.key);
  };
  const showAll = () => changeRange('all');
  const close = () => setHistoryOpen(false);
  // An older workout opened from its recap starts expanded far down the list, so the page starts there too.
  const page = useRef<ScrollView>(null);
  const place = useRef<{ list?: number; row?: number; done?: boolean }>({});
  const reveal = (part: { list?: number; row?: number }) => {
    const { list, row, done } = Object.assign(place.current, part);
    if (done || list === undefined || row === undefined) return;
    place.current.done = true;
    page.current?.scrollTo({ y: list + row, animated: false });
  };
  const selector = <Periods theme={theme} range={range} change={changeRange} />;
  return (
    <ScrollView ref={page} key={historyOpen ? 'history' : 'overview'} style={s.page} contentContainerStyle={s.content}
      keyboardShouldPersistTaps="handled" onAccessibilityEscape={historyOpen ? close : undefined}>
      {historyOpen ? (
        <>
          <Back theme={theme} label="Progress" onPress={close} />
          <Type theme={theme} role="display" style={large && s.largeTitle}>Workout history</Type>
          {selector}
          {scoped.length && theme.id === 'grove' ? (
            <View onLayout={e => reveal({ list: e.nativeEvent.layout.y })}>
              <Diary key={range} theme={theme} workouts={scoped} weight={weight} unit={profile.unit} openRecap={openRecap}
                focus={target?.id} onFocus={row => reveal({ row })} />
            </View>
          ) : scoped.length ? (
            <History key={range} theme={theme} workouts={scoped} weight={weight} unit={profile.unit} openRecap={openRecap}
              focus={target?.id} />
          ) : (
            <View style={s.empty}>
              <Type theme={theme}>No workouts saved in this period.</Type>
              <Action theme={theme} label="Show all time" onPress={showAll} />
            </View>
          )}
        </>
      ) : (
        <>
          <View style={s.header}>
            <Type theme={theme} role="display" style={large && s.largeTitle}>Progress</Type>
            {workouts.length > 0 && (
              <Pressable accessibilityRole="button" accessibilityLabel="History" onPress={() => setHistoryOpen(true)}
                style={({ pressed }) => [s.historyLink, pressed && s.pressed]}>
                <Icon name="rotate-ccw-clock" size={20} color={theme.action} />
                <Type theme={theme} role="strong" color={theme.action}>History</Type>
              </Pressable>
            )}
          </View>
          {item ? (
            <>
              {selector}
              <Ledger theme={theme} workouts={workouts} scoped={scoped} range={range} unit={profile.unit} now={now}
                since={since} weighIns={weighIns} />
              <View style={[s.section, { borderColor: theme.line }, theme.id === 'grove' && s.open]}>
                <Type theme={theme} role="caption" color={theme.muted} style={{ fontFamily: theme.bold }}>Reps by movement</Type>
                <Picker theme={theme} current={item} weight={weight} choices={choices}
                  choose={choice => { setMovement(choice.key); setFocus(undefined); }} />
                <Insight key={theme.id === 'grove' ? 'meadow' : item.key} design={design} reduced={reduced} unit={profile.unit}
                  weight={weight} item={item} since={since}
                  focus={focus} select={setFocus} openRecap={openRecap} showAll={showAll} />
              </View>
            </>
          ) : (
            <View style={s.empty}>
              <Scene kind="progress" reduced={reduced} height={192} count={0} total={plan.total} />
              {plan.total === 0 ? (
                <>
                  <Type theme={theme} role="title">{plan.name}</Type>
                  <Type theme={theme}>{plan.reason}</Type>
                  <Action theme={theme} label="Go back" onPress={back} />
                </>
              ) : (
                <>
                  <Type theme={theme} role="title">Start with one set.</Type>
                  <Type theme={theme}>Save a workout to see your sets here. Repeat a movement at the same weight to compare reps.</Type>
                  <Action theme={theme} label="Go to workout" onPress={start} />
                </>
              )}
            </View>
          )}
          <View style={[s.week, { borderColor: theme.line }]}>
            <Week theme={theme} now={now} workouts={workouts} />
          </View>
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: v3.space.s20, paddingTop: v3.space.s8, paddingBottom: v3.space.s32, gap: v3.space.s12 },
  horizontal: { flexDirection: 'row' },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  header: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', gap: v3.space.s8 },
  largeTitle: { fontSize: v3.typeSize.pt28, lineHeight: v3.leading.pt34 },
  historyLink: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s7, minHeight: v3.size.pt48 },
  periods: { padding: v3.space.s4 },
  period: { alignItems: 'center', justifyContent: 'center', minHeight: v3.size.touchMinimum, paddingVertical: v3.space.s6, paddingHorizontal: v3.space.s3 },
  picker: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, minHeight: v3.size.pt52 },
  moveTitle: { fontSize: v3.typeSize.pt21, lineHeight: v3.leading.pt26 },
  wrap: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: v3.space.s10, rowGap: v3.space.s2 },
  disclosure: { alignItems: 'center', justifyContent: 'center', width: v3.size.pt36, height: v3.size.pt36 },
  menu: { marginVertical: v3.space.s12, gap: v3.space.s4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, borderBottomWidth: v3.stroke.line, paddingVertical: v3.space.s12 },
  insight: { gap: v3.space.s2, paddingVertical: v3.space.s8 },
  story: { minHeight: v3.size.pt46 },
  focal: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: v3.space.s8 },
  number: { fontSize: v3.typeSize.pt54, lineHeight: v3.leading.pt62, letterSpacing: v3.tracking.tight180, fontVariant: ['tabular-nums'] },
  largeNumber: { fontSize: v3.typeSize.pt36, lineHeight: v3.leading.pt42, letterSpacing: v3.tracking.tight100 },
  workoutLink: { flexDirection: 'row', minHeight: v3.size.pt52, flexWrap: 'wrap', alignItems: 'center', gap: v3.space.s8, paddingVertical: v3.space.s8 },
  empty: { gap: v3.space.s16 },
  singleton: { gap: v3.space.s8, marginVertical: v3.space.s8 },
  week: { borderTopWidth: v3.stroke.line, paddingTop: v3.space.s20 },
  section: { borderTopWidth: v3.stroke.focus, paddingTop: v3.space.s14, marginTop: v3.space.s8 },
  open: { borderTopWidth: 0 },
  pressed: { opacity: v3.alpha.a65 },
});
