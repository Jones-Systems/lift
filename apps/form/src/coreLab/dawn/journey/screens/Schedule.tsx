import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import { webChoice } from '../../../../features/shared/webChoice';
import type { Profile } from '../../../contract';
import { countOf, dayFrom, weekday, type DayMark } from '../model';
import { DawnScroll, Tap } from '../motion';
import { WayBack } from '../plan/WayBack';
import { useDawn } from '../state';
import { dayNames, daysText, monthDay, useDays, type Coming } from '../today/days';
import { ComingUp } from '../today/lists';
import { DaySheet, WorkoutSheet } from '../today/sheets';
import { t } from '../today/tokens';
import { useDayRow, Week, WeekKey } from '../today/Week';
import { Button, d, Done, Head, IconButton, Leaf, Segments, Txt, useGround, useGutter, useLarge } from '../ui';

const lengths = ([10, 20, 35] as const).map(value => ({ value, label: `${value} min`, spoken: `${value} minutes` }));

/** The free day farthest from the training days, so a day that is added leaves room to recover. */
function roomiest(days: readonly number[]) {
  const away = (day: number) => Math.min(...days.map(other => { const gap = Math.abs(day - other); return Math.min(gap, 7 - gap); }));
  return [0, 1, 2, 3, 4, 5, 6].filter(day => !days.includes(day)).sort((a, b) => away(b) - away(a) || a - b)[0];
}
/** The training day closest to another one, which is the one to give up first. */
function closest(days: readonly number[]) {
  const away = (day: number) => Math.min(...days.filter(other => other !== day).map(other => { const gap = Math.abs(day - other); return Math.min(gap, 7 - gap); }));
  return [...days].sort((a, b) => away(a) - away(b) || b - a)[0];
}

export function Schedule() {
  const { profile, setProfile, plan, now, edited, coming, reschedule, scheduleText, resumeTraining, go } = useDawn();
  const { week, waiting, holds } = useDays();
  const [last, keepLast] = useState(false);
  /** What was changed here last. It shows under its own control, with the way back. */
  const [changed, setChanged] = useState<{ at: 'days' | 'length'; id: number; text: string; undo(): void }>();
  const { bleed, fits } = useDayRow();
  const [open, show] = useState<{ day: DayMark } | { items: readonly Coming[] }>();
  const large = useLarge();
  const gutter = useGutter();
  const inset = { paddingHorizontal: gutter };
  const paused = profile.avoid === 'pause' || !plan.total;
  const count = profile.days.length;
  const next = Array.from({ length: 7 }, (_, i): DayMark => {
    const day = { date: dayFrom(now, 7 - weekday(new Date(now)) + i), today: false, done: false, snack: false, planned: false };
    return { ...day, planned: holds(day).length > 0 };
  });

  const said = (at: 'days' | 'length', text: string, undo: () => void) => setChanged(old => ({ at, id: (old?.id ?? 0) + 1, text, undo }));
  const wayBack = (at: 'days' | 'length') => changed?.at === at && (
    <WayBack key={changed.id} text={changed.text} undo={() => { haptic('light'); changed.undo(); setChanged(undefined); keepLast(false); }} />
  );
  const change = (days: number[], text: string) => {
    keepLast(false);
    const sorted = [...days].sort((a, b) => a - b);
    const undo = setProfile({ ...profile, days: sorted }, true);
    said('days', text, undo);
  };
  const drop = (day: number) => {
    if (count === 1) { keepLast(true); return; }
    change(profile.days.filter(item => item !== day), `${dayNames[day]} is free now.`);
  };
  const add = (day: number) => change([...profile.days, day], `${dayNames[day]} is a training day now.`);
  const openDay = (day: DayMark) => {
    const items = holds(day);
    show(items.length ? { items } : { day });
  };
  const weeks = [week, next].map((days, i) => {
    const from = days[0].date.getTime(), to = dayFrom(days[6].date.getTime(), 1).getTime();
    return {
      days, title: i ? 'Next week' : 'This week', range: `${monthDay(days[0].date)} to ${monthDay(days[6].date)}`,
      waiting: waiting === undefined ? undefined : waiting - i * 7, items: coming.filter(item => item.date.getTime() >= from && item.date.getTime() < to),
    };
  });

  return (
    <View style={s.page}>
      <DawnScroll contentContainerStyle={s.content}>
        <Head title="Your week" back={go.back} />
        <View style={[inset, s.top]}>
          <Txt role="big">{daysText(profile.days)}</Txt>
          <View style={s.count}>
            <IconButton label="One day fewer" icon="minus" disabled={count === 1} onPress={() => { haptic('selection'); drop(closest(profile.days)); }} />
            <View accessibilityLiveRegion="polite" style={s.grow}>
              <Txt role="title" center>{`${countOf(count, 'day')} a week`}</Txt>
              {last && <Txt role="small" center>One day is the fewest.</Txt>}
            </View>
            <IconButton label="One day more" icon="plus" disabled={count === 7} onPress={() => { haptic('selection'); add(roomiest(profile.days)); }} />
          </View>
          <View style={s.chosen}>
            <View style={[s.days, large || !fits ? s.wrap : bleed]}>
              {dayNames.map((name, day) => <DayChoice key={name} name={name} on={profile.days.includes(day)} large={large || !fits}
                press={() => { haptic('selection'); (profile.days.includes(day) ? drop : add)(day); }} />)}
            </View>
            {wayBack('days')}
          </View>
        </View>

        <Leaf rise style={[inset, s.leaf]}>
          <View style={s.part}>
            <Txt role="title" header>Length of a workout</Txt>
            <Segments label="Length of a workout" options={lengths} value={profile.minutes} onChange={(minutes: Profile['minutes']) =>
              said('length', edited() ? `Workouts are ${minutes} minutes now. They are new, so your own changes are set aside.` : `Workouts are ${minutes} minutes now.`, setProfile({ ...profile, minutes }, true))} />
            {wayBack('length')}
          </View>

          {paused ? (
            <View style={s.part}>
              <Txt role="title" header>Training is paused</Txt>
              <Txt>Nothing is planned for now. Your days are kept for when you’re ready.</Txt>
              {profile.avoid === 'pause' && <Button label="Resume training" onPress={resumeTraining} />}
              <Button kind="soft" label="Review my preferences" onPress={go.settings} />
            </View>
          ) : weeks.map((each, i) => (
            <View key={each.title} style={s.part}>
              <View style={s.heading}><Txt role="title" header>{each.title}</Txt><Txt role="small" tone="muted">{each.range}</Txt></View>
              <View><Week still week={each.days} waiting={each.waiting} open={openDay} /></View>
              {!i && <WeekKey snack={week.some(day => day.snack && !day.done)} />}
              {!i && reschedule && (
                <View style={s.move}>
                  {scheduleText && <Txt tone="muted">{`Today’s workout is moved to ${scheduleText}.`}</Txt>}
                  <Button kind="soft" icon="calendar-clock" label="Move today’s workout" onPress={reschedule} />
                </View>
              )}
              <View><ComingUp items={each.items} open={item => show({ items: [item] })} /></View>
            </View>
          ))}
        </Leaf>
      </DawnScroll>
      {open && 'items' in open && <WorkoutSheet items={open.items} close={() => show(undefined)} edit={go.edit} />}
      {open && 'day' in open && <DaySheet day={open.day} close={() => show(undefined)} />}
    </View>
  );
}

/** One weekday. It is a training day when its ring is filled. */
function DayChoice({ name, on, large, press }: { name: string; on: boolean; large: boolean; press(): void }) {
  const ground = useGround();
  return (
    <Tap accessibilityRole="checkbox" accessibilityLabel={name} accessibilityState={{ checked: on }} {...webChoice('checkbox', { checked: on })} onPress={press} depth={0.95}
      style={[s.cell, large && s.dayLarge]}>
      <View style={[s.day, { backgroundColor: on ? ground.panelOn : ground.panel }]}>
        <Txt role={on ? 'strong' : 'body'} center tone={on ? 'ink' : 'muted'} lines={1} style={d.type.small}>{name.slice(0, 3)}</Txt>
        <Done level={on ? 1 : 0} />
      </View>
    </Tap>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1 },
  top: { gap: d.gap.lg, paddingTop: d.gap.sm, paddingBottom: d.gap.xxl },
  count: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md },
  grow: { flex: 1 },
  chosen: { gap: d.gap.xs },
  days: { flexDirection: 'row' },
  wrap: { flexWrap: 'wrap', rowGap: d.gap.xs, marginHorizontal: -d.gap.hair },
  // The whole column answers a finger. The panel inside it leaves a little air between days.
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: 0, paddingHorizontal: d.gap.hair },
  day: { minHeight: t.day.height, alignItems: 'center', justifyContent: 'center', gap: d.gap.sm, borderRadius: d.round.md },
  dayLarge: { flexBasis: t.day.quarter },
  leaf: { gap: d.gap.xxl },
  part: { gap: d.gap.md },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: d.gap.md },
  move: { gap: d.gap.sm },
});
