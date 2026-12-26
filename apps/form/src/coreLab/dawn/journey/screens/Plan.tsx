import { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { haptic } from '../../../../features/shared/motion';
import type { Profile } from '../../../contract';
import { dayNames } from '../../../intake/model';
import { countOf } from '../model';
import { DawnScroll, Rise } from '../motion';
import { DayCard } from '../plan/DayCard';
import { DayDetail } from '../plan/DayDetail';
import { MoveList, useEdits } from '../plan/edits';
import { useLiftoff } from '../plan/Liftoff';
import { Hop, OneRep, Slab } from '../plan/paper';
import { PickSheet } from '../plan/PickSheet';
import { Resting } from '../plan/Resting';
import { Hills, SetSun, sunHeight } from '../plan/SetSun';
import { useDawn } from '../state';
import { Button, d, Glow, Segments, theme, Txt, useGutter, useLarge } from '../ui';

type Length = Profile['minutes'] | 0;
const lengths = ([10, 20, 35] as const).map((value): { value: Length; label: string } => ({ value, label: `${value} min` }));

export function Plan() {
  const { active, go, latest, plan, profile, scheduleText, setProfile, upcoming } = useDawn();
  const edits = useEdits();
  const { width, height } = useWindowDimensions();
  const gutter = useGutter();
  const large = useLarge();
  const [day, setDay] = useState<string>();
  const { sun: sunRef, aim, leave } = useLiftoff(plan);
  const chosen = upcoming.find(item => item.key === day);
  const inset = { paddingHorizontal: gutter };
  const narrow = width < 360;
  const short = height < 620;
  if (!plan.total) return <Resting title="Your plan" />;

  const sun = Math.max(d.plan.sunNarrow, Math.min(d.plan.sun, width - d.plan.counts));
  const woman = Math.round(sun * d.plan.woman);
  // The person's own changes can make another length. Then none of the three is lit, and any of them starts afresh.
  const own = plan.minutes !== profile.minutes;
  const setMinutes = (minutes: Length) => {
    if (!minutes) return;
    edits.setOpen(undefined);
    if (minutes === profile.minutes) edits.reset('a'); else setProfile({ ...profile, minutes });
  };
  const when = scheduleText ? `Moved to ${scheduleText}` : latest && !active ? 'Done today' : 'Today';
  const held = plan.moves.find(move => edits.open === `today/${move.id}`)?.id;

  return (
    <View style={s.fill}>
      <DawnScroll contentContainerStyle={s.page} testID="dawn-plan">
        <View style={large ? s.heroLarge : { height: short ? d.plan.heroShort : d.plan.hero }}>
          <Glow height={d.plan.hero} x={0.78} />
          <View style={[s.head, inset]}>
            <Txt role="big" header style={large ? s.whole : s.fill}>Your plan</Txt>
            <Button kind="soft" icon="calendar-days" label="Schedule" onPress={go.schedule} style={s.schedule} testID="dawn-schedule" />
          </View>
          <View pointerEvents="none" style={[s.sky, { width: sun, height: sunHeight(sun), right: gutter - d.gap.md }, large && s.off]}>
            <View ref={sunRef} collapsable={false}><SetSun plan={plan} width={sun} held={held} /></View>
          </View>
          {!large && <Hills height={d.plan.horizon} color={theme.paper} />}
          {!large && plan.moves[0] && (
            <View pointerEvents="none" style={[s.woman, { right: gutter - d.gap.md + (sun - woman) / 2 }]}>
              <OneRep move={plan.moves[0]} size={woman} />
            </View>
          )}
          <View style={[inset, s.today, !large && s.beside]}>
            <Hop on={plan.minutes}><Txt role="strong" tone="accent">{`${when} · ${plan.minutes} min`}</Txt></Hop>
            <Txt role={narrow ? 'title' : 'big'} header>{plan.name}</Txt>
            <Hop on={plan.total}><Txt tone="muted">{`${countOf(plan.moves.length, 'exercise')} · ${countOf(plan.total, 'set')}`}</Txt></Hop>
          </View>
        </View>

        <View style={[inset, s.start]}>
          {active ? (
            <Txt>Your open workout stays just as it was when you started. Changes here are for next time.</Txt>
          ) : (
            <>
              <Segments label="Workout length" options={lengths} value={own ? 0 : profile.minutes} onChange={setMinutes} />
              {own && <Txt role="small" tone="muted">{`Your own version takes about ${plan.minutes} min. Pick a length for the original workout.`}</Txt>}
            </>
          )}
          <View style={large ? s.stack : s.pair}>
            <Button label={active ? 'Resume workout' : 'Start workout'} onPressIn={aim} onPress={() => { leave(); go.start(); }} wide={!large} testID="dawn-start" />
            <Button kind="soft" label="Edit workout" onPress={() => go.edit('a')} wide={!large} testID="dawn-edit" />
          </View>
        </View>

        <View style={inset}><MoveList edits={edits} slot="a" place="today" /></View>

        {!!upcoming.length && (
          <>
            <Slab still={edits.still} style={[inset, s.next]}>
              <Txt role="title" header>Coming up</Txt>
              <Txt role="small" tone="muted">{dayNames(profile.days)}</Txt>
            </Slab>
            <Slab still={edits.still}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.days, inset]}>
                {upcoming.map((item, i) => (
                  <Rise key={item.key} index={i} tilt={i % 2 ? -2 : 2}>
                    <DayCard ahead={item} index={i} open={item.key === day}
                      press={() => { haptic('selection'); edits.setOpen(undefined); setDay(item.key === day ? undefined : item.key); }} />
                  </Rise>
                ))}
              </ScrollView>
            </Slab>
            <DayDetail day={chosen} edits={edits} />
          </>
        )}
      </DawnScroll>
      <PickSheet edits={edits} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  whole: { flexBasis: '100%' },
  off: { display: 'none' },
  page: { paddingBottom: d.gap.xxl },
  heroLarge: { paddingBottom: d.gap.md },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: d.gap.sm, paddingTop: d.gap.md, zIndex: d.solid },
  schedule: { minHeight: d.touch, backgroundColor: theme.card },
  sky: { position: 'absolute', bottom: d.gap.xxl, overflow: 'hidden' },
  woman: { position: 'absolute', bottom: d.gap.md },
  today: { paddingTop: d.gap.sm },
  beside: { maxWidth: d.plan.name, paddingRight: 0 },
  start: { gap: d.gap.md, paddingBottom: d.gap.md },
  pair: { flexDirection: 'row', gap: d.gap.sm },
  stack: { gap: d.gap.sm },
  next: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: d.gap.md, paddingTop: d.gap.sm, paddingBottom: d.gap.sm, backgroundColor: theme.paper },
  days: { gap: d.gap.md, paddingBottom: d.gap.lg },
});
