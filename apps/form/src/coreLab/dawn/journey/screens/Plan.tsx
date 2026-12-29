import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import type { Profile } from '../../../contract';
import { countOf } from '../model';
import { DawnScroll, Rise } from '../motion';
import { Coming } from '../plan/Coming';
import { trainingDays } from '../plan/days';
import { MoveList, useEdits } from '../plan/edits';
import { Mark, Slab } from '../plan/fold';
import { PickSheet } from '../plan/PickSheet';
import { Resting } from '../plan/Resting';
import { p } from '../plan/tokens';
import { useDawn } from '../state';
import { Button, d, Leaf, Segments, Txt, useGutter, useLarge } from '../ui';

type Length = Profile['minutes'] | 0;
const lengths = ([10, 20, 35] as const).map((value): { value: Length; label: string; spoken: string } => ({ value, label: `${value} min`, spoken: `${value} minutes` }));

export function Plan() {
  const { active, go, latest, plan, profile, scheduleText, setProfile, upcoming } = useDawn();
  const edits = useEdits();
  const { width, height } = useWindowDimensions();
  const gutter = useGutter();
  const large = useLarge();
  const [day, setDay] = useState<string>();
  const inset = { paddingHorizontal: gutter };
  const small = large || height < p.short || width < p.narrow;
  if (!plan.total) return <Resting title="Your plan" />;

  // The person's own changes can make another length. Then none of the three is chosen, and any of them starts afresh.
  const own = plan.minutes !== profile.minutes;
  const setMinutes = (minutes: Length) => {
    if (!minutes) return;
    edits.setOpen(undefined);
    if (minutes === profile.minutes) edits.reset('a'); else setProfile({ ...profile, minutes });
  };
  const when = scheduleText ? `Moved to ${scheduleText}` : latest && !active ? 'Done today' : 'Today';

  return (
    <View style={s.fill}>
      <DawnScroll contentContainerStyle={s.page} testID="dawn-plan">
        <View style={[inset, s.top, small && s.topSmall]}>
          <View style={s.head}>
            <Txt role="strong" tone="accent" style={s.fill}>{when}</Txt>
            <Button kind="plain" icon="calendar-days" label="Schedule" onPress={go.schedule} testID="dawn-schedule" />
          </View>
          <Txt role={small ? 'big' : 'huge'} header>{plan.name}</Txt>
          <Mark on={`${plan.minutes}/${plan.total}`} style={s.facts}>
            <Txt tone="muted">{`${plan.minutes} minutes, ${countOf(plan.moves.length, 'exercise')}, ${countOf(plan.total, 'set')}`}</Txt>
          </Mark>
          {active ? (
            <Txt>Your open workout stays as it was when you started. Changes here are for next time.</Txt>
          ) : (
            <>
              <Segments label="Workout length" options={lengths} value={own ? 0 : profile.minutes} onChange={setMinutes} />
              {own && <Txt role="small" tone="muted">{`Your own version takes about ${plan.minutes} minutes. Pick a length for the original workout.`}</Txt>}
            </>
          )}
          <View style={large ? s.stack : s.pair}>
            <Button label={active ? 'Resume workout' : 'Start workout'} onPress={() => go.start()} wide={!large} testID="dawn-start" />
            <Button kind="soft" label="Edit workout" onPress={() => go.edit('a')} wide={!large} testID="dawn-edit" />
          </View>
        </View>

        <Leaf rise style={inset}>
          <MoveList edits={edits} slot="a" place="today" />
          {!!upcoming.length && (
            <>
              <Slab still={edits.still} style={s.next}>
                <Rise>
                  <Txt role="title" header>Coming up</Txt>
                  <Txt role="small" tone="muted">{`Your training days: ${trainingDays(profile.days)}`}</Txt>
                </Rise>
              </Slab>
              {upcoming.map((item, i) => (
                <Coming key={item.key} ahead={item} index={i} open={item.key === day} edits={edits}
                  press={() => { edits.setOpen(undefined); setDay(item.key === day ? undefined : item.key); }} />
              ))}
              <Slab still={edits.still} style={s.schedule}>
                <Button kind="soft" icon="calendar-days" label="Change your training days" onPress={go.schedule} />
              </Slab>
            </>
          )}
        </Leaf>
      </DawnScroll>
      <PickSheet edits={edits} />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1 },
  top: { gap: d.gap.md, paddingTop: d.gap.sm, paddingBottom: d.gap.xl },
  topSmall: { gap: d.gap.sm, paddingBottom: d.gap.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, minHeight: d.touch },
  facts: { marginTop: -d.gap.xs },
  pair: { flexDirection: 'row', gap: d.gap.sm },
  stack: { gap: d.gap.sm },
  next: { paddingTop: d.gap.wide, paddingBottom: d.gap.xs },
  schedule: { paddingTop: d.gap.lg },
});
