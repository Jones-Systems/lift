import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { countOf, dayFrom, weekday, type DayMark } from '../model';
import { DawnScroll, Rise, Tap } from '../motion';
import { useDawn } from '../state';
import { dayNames, DayHills } from '../today/DayHills';
import { LengthSuns } from '../today/LengthSuns';
import { useDays, type Coming } from '../today/days';
import { DaySheet, WorkoutSheet } from '../today/sheets';
import { ComingUp } from '../today/strips';
import { DayKey, DaySun, dayWords, longDate, WeekSuns } from '../today/WeekSuns';
import { Button, Card, d, Head, light, Txt, useGutter, useLarge } from '../ui';

const joined = (words: string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

export function Schedule() {
  const { profile, setProfile, plan, now, edited, reschedule, scheduleText, resumeTraining, go } = useDawn();
  const { week, sun, holds } = useDays();
  const [last, keepLast] = useState(false);
  const [open, show] = useState<{ day: DayMark } | { items: readonly Coming[] }>();
  const large = useLarge();
  const gutter = useGutter();
  const inset = { marginHorizontal: gutter };
  // Seven full-size targets need a little more than the page's own margins on the smallest phones.
  const dip = Math.min(0, (useWindowDimensions().width - week.length * v3.size.touchMinimum) / 2 - gutter);
  const paused = profile.avoid === 'pause' || !plan.total;
  const next = Array.from({ length: 7 }, (_, i): DayMark => {
    const day = { date: dayFrom(now, 7 - weekday(new Date(now)) + i), today: false, done: false, snack: false, planned: false };
    return { ...day, planned: holds(day).length > 0 };
  });

  const toggle = (day: number) => {
    const on = profile.days.includes(day);
    keepLast(on && profile.days.length === 1);
    if (on && profile.days.length === 1) return;
    setProfile({ ...profile, days: on ? profile.days.filter(item => item !== day) : [...profile.days, day].sort((a, b) => a - b) });
  };
  const openDay = (day: DayMark) => {
    const items = holds(day);
    show(items.length ? { items } : { day });
  };

  return (
    <View style={s.page}>
      <Head title="Your week" back={go.back} />
      <DawnScroll contentContainerStyle={s.content}>
        <Txt tone="muted" style={inset}>Tap the days that suit you.</Txt>
        <DayHills days={profile.days} toggle={toggle} />
        <View style={[inset, s.said]} accessibilityLiveRegion="polite">
          <Txt role="title">{joined(profile.days.map(day => profile.days.length > 3 ? dayNames[day].slice(0, 3) : dayNames[day]))}</Txt>
          <Txt tone="muted">{last ? 'Let’s keep at least one day a week.' : `${countOf(profile.days.length, 'workout')} a week. Saved as you go.`}</Txt>
        </View>

        <Rise tilt={-0.6} style={[inset, s.section]}>
          <Txt role="title" header>How long?</Txt>
          <LengthSuns value={profile.minutes} onChange={minutes => setProfile({ ...profile, minutes })} />
          {edited() && (
            <Txt role="small" tone="muted" style={s.note}>A new length makes fresh workouts, so your edits to them start over.</Txt>
          )}
        </Rise>

        {paused ? (
          <Card flat cut="b" color={light.foam} style={[inset, s.section]}>
            <Txt role="lead">Training is paused, so nothing is planned. Your days are kept for when you’re ready.</Txt>
            {profile.avoid === 'pause' && <Button label="Resume training" onPress={resumeTraining} />}
            <Button kind="soft" label="Review my preferences" onPress={go.settings} />
          </Card>
        ) : (
          <View style={s.section}>
            <Rise tilt={0.6} style={inset}><Txt role="title" header>Coming up</Txt></Rise>
            <ComingUp open={item => show({ items: [item] })} />
            {reschedule && (
              <View style={[inset, s.move]}>
                {scheduleText && <Txt tone="muted">{`Today’s workout is moved to ${scheduleText}.`}</Txt>}
                <Button kind="soft" icon="calendar-clock" label="Move today’s workout" onPress={reschedule} />
              </View>
            )}
          </View>
        )}

        <View style={[inset, s.section]}>
          <Rise tilt={-0.6}><Txt role="title" header>This week and next</Txt></Rise>
          <DayKey snack={!large && week.some(day => day.snack)} />
          {[week, next].map((row, i) => large ? <WeekSuns key={i} week={row} sun={sun === undefined ? sun : sun - i * 7} open={openDay} /> : (
            <View key={i} style={[s.row, { marginHorizontal: dip }]}>
              {row.map((day, column) => (
                <Rise key={day.date.getTime()} index={column} tilt={column % 2 ? 4 : -4} style={s.day}>
                  {!i && <Txt role="small" tone="muted" center>{dayNames[column][0]}</Txt>}
                  <Tap accessibilityLabel={`${longDate(day.date)}: ${holds(day).map(item => item.plan.name).join(' and ') || dayWords(day)}`} depth={0.9} onPress={() => openDay(day)} style={s.press}>
                    <DaySun day={day} sun={sun === i * 7 + column} size={d.schedule.day} />
                  </Tap>
                </Rise>
              ))}
            </View>
          ))}
        </View>
      </DawnScroll>
      {open && 'items' in open && <WorkoutSheet items={open.items} close={() => show(undefined)} edit={go.edit} />}
      {open && 'day' in open && <DaySheet day={open.day} close={() => show(undefined)} />}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { paddingBottom: d.gap.xxl },
  said: { marginTop: d.gap.md },
  section: { marginTop: d.gap.xl, gap: d.gap.xs },
  note: { marginTop: d.gap.xs },
  move: { gap: d.gap.xs, marginTop: d.gap.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  day: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  press: { minHeight: d.schedule.row, alignItems: 'center', justifyContent: 'center' },
});
