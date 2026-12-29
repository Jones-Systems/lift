import { useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { displayLoad, formatNumber } from '../../../../features/training/model';
import { Icon, type IconName } from '../../../../features/shared/icons';
import type { Move, Session } from '../../../contract';
import { liftedKg, weeklyTotal } from '../../../demoStore';
import { unbroken } from '../../../kit';
import type { Schedule } from '../../../Reschedule';
import { countOf, dayFrom, standing, type DayMark } from '../model';
import { DawnScroll, Rise, Tap, useCount } from '../motion';
import { minutesOf, minutesText } from '../progress/data';
import { SetPath } from '../SetPath';
import { useDawn } from '../state';
import { useDays, type Coming } from '../today/days';
import { ComingUp, Exercises, GroupLine, SnackStrip } from '../today/lists';
import { Person } from '../today/Person';
import { DaySheet, MoveSheet, WorkoutSheet } from '../today/sheets';
import { snackChoice } from '../today/snackChoice';
import { t } from '../today/tokens';
import { Week } from '../today/Week';
import { BodyCredit } from '../Turnable';
import { Button, d, Done, Leaf, Txt, useGround, useGutter, useLarge } from '../ui';

type Open = { move: Move } | { items: readonly Coming[] } | { day: DayMark };

/** `tomorrow morning`, `Wednesday`, `Wed, 6:30 PM` or `this evening`. */
function whenText({ day, period, time }: Schedule, now: number) {
  const on = day === 0 ? 'today' : day === 1 ? 'tomorrow' : dayFrom(now, day).toLocaleDateString('en-US', { weekday: time ? 'short' : 'long' });
  return time ? `${on}, ${time}` : period === 'any' ? on : day ? `${on} ${period}` : `this ${period}`;
}

export function Today() {
  const { active, latest, plan, profile, now, upcoming, group, reschedule, schedule, scheduleText, go } = useDawn();
  const { week, waiting, extra, holds } = useDays();
  const screen = useWindowDimensions();
  const [page, measure] = useState({ width: screen.width, height: screen.height - d.tabs.height - d.gap.sm });
  const [open, show] = useState<Open>();
  const large = useLarge();
  const gutter = useGutter();
  const inset = { paddingHorizontal: gutter };
  const close = () => show(undefined);

  const saved = active ? null : latest;
  const paused = !active && !saved && (profile.avoid === 'pause' || !plan.total);
  const at = active ? standing(active) : undefined;
  const move = active ? at?.move : saved || paused ? undefined : plan.moves[0];
  const short = page.height < t.short;
  const brief = large && page.width < t.narrow;
  /** The words and buttons keep this much of the width, so the person has the rest to themselves. */
  const column = Math.round((page.width - gutter * 2) * t.hero.words);
  const height = large ? t.hero.large : short ? t.hero.short : t.hero.tall;

  const openDay = (day: DayMark) => {
    const items = holds(day);
    show(items.length ? { items } : { day });
  };

  const kicker = active ? 'In progress' : scheduleText ? `Moved to ${whenText(schedule, now)}` : extra ? 'Optional today' : 'Today’s workout';
  const title = active ? at?.move?.name ?? 'Every set is in' : plan.name;
  const words = (
    <>
      <Txt role="strong" tone="accent">{kicker}</Txt>
      <Txt role={short || large ? 'big' : 'huge'} header style={[!large && s.name, !short && !large && t.hero.title]}>{unbroken(title)}</Txt>
      {at ? (
        <View>
          {at.move && <Txt role="lead">{`Set ${at.number} of ${at.move.sets}`}</Txt>}
          <Txt tone="muted">{`${at.done} of ${countOf(at.total, 'set')} logged`}</Txt>
          {minutesOf(active!.seconds) > 0 && <Txt tone="muted">{`${minutesText(minutesOf(active!.seconds))} so far`}</Txt>}
        </View>
      ) : (
        <View>
          <Txt>{`${plan.minutes} minutes`}</Txt>
          <Txt tone="muted">{`${countOf(plan.moves.length, 'exercise')}, ${countOf(plan.total, 'set')}`}</Txt>
        </View>
      )}
    </>
  );
  const actions = (
    <View style={s.actions}>
      {active ? <Button label={at?.move ? 'Resume workout' : 'Review workout'} onPress={() => go.start()} testID="dawn-workout" style={s.tight} /> : (
        <>
          <Button label="Start workout" onPress={() => go.start()} testID="dawn-workout" style={s.tight} />
          <Button kind="soft" label="Edit workout" onPress={() => go.edit('a')} testID="dawn-edit" style={s.second} />
        </>
      )}
      {reschedule && <Button kind="plain" icon="calendar-clock" label="Reschedule" onPress={reschedule} testID="dawn-reschedule" style={s.link} />}
    </View>
  );

  return (
    <View style={s.page}>
      <DawnScroll contentContainerStyle={s.content} onLayout={({ nativeEvent: { layout } }) => measure(old =>
        old.width === layout.width && old.height === layout.height ? old : layout)}>
        <View style={[s.header, inset]}>
          <View accessible accessibilityLabel={new Date(now).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} style={s.date}>
            <Txt role="title">{new Date(now).toLocaleDateString('en-US', { weekday: brief ? 'short' : 'long' })}</Txt>
            <Txt role="small" tone="muted">{new Date(now).toLocaleDateString('en-US', { month: brief ? 'short' : 'long', day: 'numeric' })}</Txt>
          </View>
          <View style={s.ways}>
            <Way icon="calendar-days" label="Schedule" onPress={go.schedule} />
            <Way icon="settings" label="Settings" onPress={go.settings} />
          </View>
        </View>
        <View style={large ? undefined : { paddingHorizontal: gutter - d.gap.xs }}><Week week={week} waiting={waiting} open={openDay} /></View>

        {paused ? <Paused /> : saved ? <Finished session={saved} /> : large || !move ? (
          <View style={[inset, s.stacked]}>{words}{actions}</View>
        ) : (
          <View style={[inset, s.hero, { minHeight: height }]}>
            <Person move={move} open={() => show({ move })} paused={!!open}
              style={[s.person, { left: gutter + column + t.hero.gap, right: -t.hero.aside, bottom: -t.hero.over }]} />
            <View pointerEvents="box-none" style={s.beside}>{words}<View style={{ width: column }}>{actions}</View></View>
          </View>
        )}
        {large && move && <Person move={move} open={() => show({ move })} paused={!!open} style={{ height, marginBottom: -t.hero.over }} />}

        <Leaf rise style={[inset, s.leaf]}>
          {active ? <Block title="This workout" detail={active.plan.name}><SetPath compact plan={active.plan} entries={active.entries} onMove={id => { const next = active.plan.moves.find(item => item.id === id); if (next) show({ move: next }); }} /></Block>
            : saved ? <Block title="What you did"><Did session={saved} /></Block>
              : !paused && <Block title="Exercises"><Exercises plan={plan} width={page.width - gutter * 2} open={next => show({ move: next })} /></Block>}
          <GroupLine {...group} open={() => go.groups()} />
          {!!upcoming.length && <Block title="Coming up"><View><ComingUp items={upcoming} open={item => show({ items: [item] })} /></View></Block>}
          {!paused && (
            <Block title="Exercise snacks" detail="A minute or two on its own. It counts toward your minutes.">
              <SnackStrip open={id => { snackChoice.id = id; go.snack(); }} />
            </Block>
          )}
          {!paused && <BodyCredit />}
        </Leaf>
      </DawnScroll>
      {open && 'move' in open && <MoveSheet move={open.move} close={close} edit={() => go.edit('a')} />}
      {open && 'items' in open && <WorkoutSheet items={open.items} close={close} edit={go.edit} />}
      {open && 'day' in open && <DaySheet day={open.day} close={close} />}
    </View>
  );
}

function Paused() {
  const { profile, resumeTraining, go } = useDawn();
  const large = useLarge();
  const gutter = useGutter();
  return (
    <View style={[s.stacked, { paddingHorizontal: gutter }]}>
      <Txt role={large ? 'big' : 'huge'} header style={!large && t.hero.title}>Training is paused</Txt>
      <Txt role="lead" tone="muted">Take the time you need. Your plan will be here when you’re ready.</Txt>
      <View style={s.actions}>
        {profile.avoid === 'pause' && <Button label="Resume training" onPress={resumeTraining} testID="dawn-workout" />}
        <Button kind="soft" label="Review my preferences" onPress={go.settings} />
        <Button kind="plain" icon="message-circle" label="Ask the coach" onPress={() => go.coach('unwell')} />
      </View>
    </View>
  );
}

/** After a workout: what it came to, and the way to its recap. */
function Finished({ session }: { session: Session }) {
  const { profile, history, now, plan, resumable, go } = useDawn();
  const gutter = useGutter();
  const large = useLarge();
  const partial = session.entries.length < session.plan.total;
  const again = resumable(session);
  const visits = weeklyTotal(history, now);
  const lifted = Math.round(displayLoad(liftedKg(session), profile.unit));
  return (
    <View style={[s.stacked, { paddingHorizontal: gutter }]}>
      <Txt role="strong" tone="accent">{partial ? 'Saved today' : 'Completed today'}</Txt>
      <Txt role={large ? 'big' : 'huge'} header style={!large && t.hero.title}>{unbroken(session.plan.name)}</Txt>
      <Txt role="lead" tone="muted">
        {partial ? 'Your place is kept, if you’d like to go on.' : visits > 1 ? `That makes ${visits} workouts this week.` : 'A good start to your week.'}
      </Txt>
      <View style={s.figures}>
        <Figure value={minutesOf(session.seconds)} unit="min" label="Time" />
        <Figure value={session.entries.length} unit={partial ? `of ${session.plan.total}` : undefined} label="Sets" />
        {!!lifted && <Figure value={lifted} unit={profile.unit} label="Weight lifted" />}
      </View>
      <View style={s.actions}>
        {again && <Button label="Resume workout" onPress={() => go.start(session)} testID="dawn-workout" />}
        <Button kind={again ? 'soft' : 'main'} label="View recap" onPress={() => go.finish(session.id)} testID={again ? undefined : 'dawn-workout'} />
        {!!plan.total && <Button kind="plain" label={again ? 'Start another' : 'Start another workout'} onPress={() => go.start()} />}
      </View>
    </View>
  );
}

function Figure({ value, unit, label }: { value: number; unit?: string; label: string }) {
  const shown = useCount(value);
  return (
    <View accessible accessibilityLabel={`${label}, ${formatNumber(value)}${unit ? ` ${unit}` : ''}`}>
      <Txt role="small" tone="muted">{label}</Txt>
      <View style={s.figure}><Txt role="big" figures>{formatNumber(Math.round(shown))}</Txt>{!!unit && <Txt tone="muted">{unit}</Txt>}</View>
    </View>
  );
}

function Did({ session }: { session: Session }) {
  const { go } = useDawn();
  return (
    <View>
      {session.plan.moves.map((move, i) => {
        const done = session.entries.filter(entry => entry.moveId === move.id).length;
        return (
          <Rise key={move.id} index={i}>
            <View style={s.did}>
              <Done level={done / move.sets} check={done >= move.sets} />
              <Txt role="strong" style={s.grow}>{move.name}</Txt>
              <Txt tone="muted">{done === move.sets ? countOf(done, 'set') : `${done} of ${countOf(move.sets, 'set')}`}</Txt>
            </View>
          </Rise>
        );
      })}
      <Button kind="soft" label="Open in history" onPress={() => go.history(session.id)} style={s.open} />
    </View>
  );
}

/** A named way to another page: a sign over its word. */
function Way({ icon, label, onPress }: { icon: IconName; label: string; onPress(): void }) {
  const ground = useGround();
  return (
    <Tap accessibilityLabel={label} onPress={onPress} depth={0.95} testID={`dawn-${label.toLowerCase()}`} style={s.way}>
      <Icon name={icon} size={d.icon.button} color={ground.ink} />
      <Txt role="small" center>{label}</Txt>
    </Tap>
  );
}

function Block({ title, detail, children }: { title: string; detail?: string; children: ReactNode }) {
  return (
    <View style={s.block}>
      <View><Txt role="title" header>{title}</Txt>{!!detail && <Txt role="small" tone="muted">{detail}</Txt>}</View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  content: { flexGrow: 1 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: d.gap.md, paddingTop: d.gap.sm, paddingBottom: d.gap.sm },
  date: { flexGrow: 1 },
  ways: { flexDirection: 'row', columnGap: d.gap.md },
  way: { minWidth: d.touch, minHeight: d.touch, alignItems: 'center', justifyContent: 'center' },
  hero: { marginTop: d.gap.sm, zIndex: 1 },
  person: { position: 'absolute', top: 0 },
  beside: { gap: d.gap.xs },
  name: { maxWidth: t.hero.name },
  stacked: { gap: d.gap.xs, paddingTop: d.gap.lg, paddingBottom: d.gap.xl },
  actions: { gap: d.gap.sm, marginTop: d.gap.md, alignItems: 'stretch' },
  second: { paddingHorizontal: d.gap.md, minHeight: d.touch },
  tight: { paddingHorizontal: d.gap.sm },
  link: { alignSelf: 'flex-start', paddingHorizontal: 0, marginTop: -d.gap.xs },
  leaf: { gap: d.gap.lg, paddingTop: d.gap.lg },
  figures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: d.gap.xxl, rowGap: d.gap.sm, marginTop: d.gap.md },
  figure: { flexDirection: 'row', alignItems: 'baseline', gap: d.gap.xs },
  block: { gap: d.gap.md, marginBottom: d.gap.sm },
  did: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, minHeight: d.touch },
  grow: { flex: 1 },
  open: { alignSelf: 'flex-start', marginTop: d.gap.sm },
});
