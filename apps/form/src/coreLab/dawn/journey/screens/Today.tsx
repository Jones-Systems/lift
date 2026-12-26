import { useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { tokens as v3 } from '../../../../features/shared/editions.tokens';
import { Icon, type IconName } from '../../../../features/shared/icons';
import type { Move } from '../../../contract';
import { weeklyTotal } from '../../../demoStore';
import { duration, Mark } from '../../common';
import { Scene } from '../../Scene';
import { countOf, standing, type Ahead, type DayMark } from '../model';
import { DawnScroll, Rise, Tap } from '../motion';
import { SetPath } from '../SetPath';
import { useDawn } from '../state';
import { GroupSuns } from '../today/GroupSuns';
import { LitMorning, Morning } from '../today/Morning';
import { DaySheet, MoveSheet, WorkoutSheet } from '../today/sheets';
import { snackChoice } from '../today/snackChoice';
import { ComingUp, PlanStrip, SnackWindows } from '../today/strips';
import { WeekSuns } from '../today/WeekSuns';
import { Button, d, light, theme, Txt, useGutter, useLarge } from '../ui';

type Open = { move: Move } | { ahead: Pick<Ahead, 'plan' | 'date' | 'slot'> } | { day: DayMark };

export function Today() {
  const { active, latest, plan, profile, week, history, now, upcoming, group, reduced, reschedule, scheduleText, resumable, go } = useDawn();
  const screen = useWindowDimensions();
  const [page, measure] = useState({ width: screen.width, height: screen.height - d.tabs.height });
  const [open, show] = useState<Open>();
  const large = useLarge();
  const gutter = useGutter();
  const small = large || page.height < d.today.short;
  const { hero } = d.today;
  // The art takes the room that is left once everything meant for the first screen has its own.
  const spare = page.height - (small ? hero.restSmall : hero.rest);
  const heroHeight = large ? Math.min(hero.large, page.height * hero.largeShare)
    : Math.round(Math.max(hero.least, Math.min(page.width * hero.wide, spare)));
  const inset = { marginHorizontal: gutter };

  const saved = active ? null : latest;
  const paused = !active && !saved && (profile.avoid === 'pause' || !plan.total);
  const partial = !!saved && saved.entries.length < saved.plan.total;
  const again = !!saved && resumable(saved);
  const current = active ?? saved;
  const art = { width: page.width, height: small && saved ? hero.least : heroHeight };
  const standingNow = active ? standing(active) : undefined;

  const openDay = (day: DayMark) => {
    const next = upcoming.find(item => item.date.toDateString() === day.date.toDateString());
    if (!day.done && day.planned && day.today) show({ ahead: { plan, date: day.date, slot: 'a' } });
    else if (!day.done && next) show({ ahead: next });
    else show({ day });
  };

  const title = paused ? 'Training is paused' : standingNow ? standingNow.move?.name ?? 'Every set is in' : (saved?.plan ?? plan).name;
  const kicker = active ? 'In progress'
    : saved ? partial ? 'Saved today' : 'Completed today'
      : scheduleText ? `Moved to ${scheduleText}` : 'Today’s workout';
  const visits = weeklyTotal(history, now);
  const name = profile.name.trim();

  const words = (
    <View style={[inset, s.words]}>
      {!paused && (
        <View style={s.kicker}>
          <Txt role="strong" tone="action">{kicker}</Txt>
          {active && !small && <Txt role="small" tone="muted" style={s.which}>{active.plan.name}</Txt>}
          {reschedule && (
            <Tap accessibilityLabel="Reschedule" onPress={reschedule} testID="dawn-reschedule" style={[s.quiet, !large && s.tight]}>
              <Txt role="small" tone="action">Reschedule</Txt>
            </Tap>
          )}
        </View>
      )}
      <Txt role="big" header style={title.length < 19 && !small ? d.today.name : undefined}>{title}</Txt>
      {paused ? <Txt role="lead" tone="muted">Take the time you need. Your plan will be here when you’re ready.</Txt> : (
        <View style={s.facts}>
          {standingNow ? (
            <>
              {standingNow.move && <View style={s.setNow}><Txt role="strong">{`Set ${standingNow.number} of ${standingNow.move.sets}`}</Txt></View>}
              <Txt tone="muted">{`${standingNow.done} of ${countOf(standingNow.total, 'set')} logged`}</Txt>
            </>
          ) : saved ? (
            <>
              <Fact icon="clock" text={duration(saved.seconds)} />
              <Fact icon="list-checks" text={partial ? `${saved.entries.length} of ${countOf(saved.plan.total, 'set')} logged` : countOf(saved.plan.total, 'set')} />
            </>
          ) : (
            <>
              <Fact icon="clock" text={`${plan.minutes} min`} />
              <Fact icon="dumbbell" text={countOf(plan.moves.length, 'exercise')} />
              <Fact icon="list-checks" text={countOf(plan.total, 'set')} />
            </>
          )}
        </View>
      )}
      {saved && !partial && <Txt role="lead">{visits > 1 ? `Lovely. ${visits} workouts this week.` : 'A good start to your week.'}</Txt>}
    </View>
  );
  const actions = (
    <View style={[inset, s.actions, large && s.stacked]}>
      {active ? <Button wide label={standingNow?.move ? 'Resume workout' : 'Review workout'} onPress={() => go.start()} testID="dawn-workout" />
        : paused ? (
          <>
            <Button style={s.full} label="Review my preferences" onPress={go.settings} testID="dawn-workout" />
            <Button style={s.full} kind="soft" icon="message-circle" label="Ask the coach" onPress={() => go.coach('unwell')} />
          </>
        ) : saved ? (
          <>
            {again && <Button style={large ? undefined : s.start} label="Resume workout" onPress={() => go.start(saved)} testID="dawn-workout" />}
            <Button style={!again ? s.full : large ? undefined : s.edit} kind={again ? 'soft' : 'main'} label={again ? 'View recap' : 'View workout recap'}
              onPress={() => go.finish(saved.id)} testID={again ? undefined : 'dawn-workout'} />
            {!!plan.total && <Button style={s.full} kind="plain" label={again ? 'Start another' : 'Start another workout'} onPress={() => go.start()} />}
          </>
        ) : (
          <>
            <Button style={large ? undefined : s.start} label="Start workout" onPress={() => go.start()} testID="dawn-workout" />
            <Button style={large ? undefined : s.edit} kind="soft" label="Edit workout" onPress={() => go.edit('a')} testID="dawn-edit" />
          </>
        )}
    </View>
  );
  const detail = active ? <View style={[inset, s.path]}><SetPath compact plan={active.plan} entries={active.entries} /></View>
    : !saved && !paused ? <PlanStrip plan={plan} width={page.width} open={move => show({ move })} /> : null;

  return (
    <View style={s.page}>
      <DawnScroll contentContainerStyle={s.content} onLayout={({ nativeEvent: { layout } }) => measure(old =>
        old.width === layout.width && old.height === layout.height ? old : layout)}>
        <View style={[s.header, inset]}>
          <Mark />
          <Txt role="title" style={s.hello}>{name ? `Hi, ${name}` : 'Hi there'}</Txt>
          <View style={s.ways}>
            <Way icon="calendar-days" label="Schedule" onPress={go.schedule} />
            <Way icon="settings" label="Settings" onPress={go.settings} />
          </View>
        </View>
        <View style={{ marginHorizontal: Math.min(gutter, (page.width - week.length * v3.size.touchMinimum) / 2) }}><WeekSuns week={week} open={openDay} /></View>
        <View style={!large && s.tucked}>
          {current ? <LitMorning {...art} session={current} move={standingNow?.move} />
            : paused ? <Scene kind="plan" height={heroHeight} reduced={reduced} />
              : <Morning {...art} move={plan.moves[0]} />}
        </View>
        {words}
        {small ? <>{actions}{detail}</> : <>{detail}{actions}</>}
        <View style={inset}><GroupSuns {...group} open={() => go.groups()} /></View>

        {!!upcoming.length && (
          <Section title="Coming up" gutter={gutter}><ComingUp open={item => show({ ahead: item })} /></Section>
        )}
        {!paused && (
          <Section title="Got two minutes?" detail="Short breaks count toward your minutes." gutter={gutter}>
            <SnackWindows open={id => { snackChoice.id = id; go.snack(); }} />
          </Section>
        )}
      </DawnScroll>
      {open && 'move' in open && <MoveSheet move={open.move} close={() => show(undefined)} edit={() => go.edit('a')} />}
      {open && 'ahead' in open && <WorkoutSheet {...open.ahead} close={() => show(undefined)} edit={() => go.edit(open.ahead.slot)} />}
      {open && 'day' in open && <DaySheet day={open.day} close={() => show(undefined)} />}
    </View>
  );
}

/** A named way to another page: a picture over its word. */
function Way({ icon, label, onPress }: { icon: IconName; label: string; onPress(): void }) {
  return (
    <Tap accessibilityLabel={label} onPress={onPress} depth={0.92} testID={`dawn-${label.toLowerCase()}`} style={s.way}>
      <Icon name={icon} size={22} color={theme.action} />
      <Txt role="small" tone="action" center>{label}</Txt>
    </Tap>
  );
}

function Fact({ icon, text }: { icon: IconName; text: string }) {
  return <View style={s.fact}><View style={s.icon}><Icon name={icon} size={19} color={theme.muted} /></View><Txt tone="muted">{text}</Txt></View>;
}

function Section({ title, detail, gutter, children }: { title: string; detail?: string; gutter: number; children: ReactNode }) {
  return (
    <View style={s.section}>
      <Rise tilt={-0.6} style={{ marginHorizontal: gutter }}>
        <Txt role="title" header>{title}</Txt>
        {!!detail && <Txt tone="muted">{detail}</Txt>}
      </Rise>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { paddingTop: d.gap.xs, paddingBottom: d.gap.xxl },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: d.gap.sm, minHeight: d.touch + d.gap.xs },
  hello: { flexGrow: 1 },
  ways: { flexDirection: 'row', columnGap: d.gap.sm },
  way: { minWidth: d.touch, minHeight: d.touch, alignItems: 'center', justifyContent: 'center' },
  // The ends of the week dip into the empty corners above the window.
  tucked: { marginTop: -d.today.arc + d.gap.sm },
  words: { marginTop: d.gap.xs },
  kicker: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: d.gap.md },
  which: { flexGrow: 1 },
  quiet: { minHeight: d.touch, justifyContent: 'center' },
  // A full-size target around one quiet word, without making its row taller.
  tight: { marginVertical: -d.gap.md, paddingLeft: d.gap.md },
  facts: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: d.gap.lg, rowGap: d.gap.xs, marginTop: d.gap.xs },
  fact: { flexDirection: 'row', alignItems: 'center', gap: d.gap.xs },
  icon: { flexShrink: 0 },
  setNow: { backgroundColor: light.butter, borderRadius: d.round.full, paddingHorizontal: d.gap.md, paddingVertical: d.gap.hair },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: d.gap.sm, marginTop: d.gap.sm, marginBottom: d.gap.md },
  stacked: { flexDirection: 'column', flexWrap: 'nowrap' },
  start: { flexGrow: 3, flexShrink: 1 },
  edit: { flexGrow: 1, flexShrink: 1 },
  full: { width: '100%' },
  path: { marginTop: d.gap.sm },
  section: { marginTop: d.gap.xxl, gap: d.gap.xs },
});
