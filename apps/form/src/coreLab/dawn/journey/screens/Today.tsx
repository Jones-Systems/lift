import { useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { displayLoad, formatNumber } from '../../../../features/training/model';
import { Icon, type IconName } from '../../../../features/shared/icons';
import type { Move, Session } from '../../../contract';
import { liftedKg, weeklyTotal } from '../../../demoStore';
import { unbroken } from '../../../kit';
import { useStudioFontScale } from '../../../typeScale';
import { countOf, standing, type DayMark } from '../model';
import { DawnScroll, Rise, Tap, useCount } from '../motion';
import { minutesOf, minutesText } from '../progress/data';
import { SetPath } from '../SetPath';
import { useDawn } from '../state';
import { dayText, movedText, useDays, type Coming } from '../today/days';
import { ComingUp, Exercises, GroupLine, SnackStrip } from '../today/lists';
import { Part } from '../today/Part';
import { Person } from '../today/Person';
import { DaySheet, MoveSheet, WorkoutSheet } from '../today/sheets';
import { snackChoice } from '../today/snackChoice';
import { t } from '../today/tokens';
import { Week } from '../today/Week';
import { BodyCredit } from '../Turnable';
import { Button, d, Leaf, Txt, useGround, useGutter, useLarge } from '../ui';

type Open = { move: Move } | { items: readonly Coming[] } | { day: DayMark };

export function Today() {
  const { active, latest, plan, profile, now, upcoming, group, reschedule, schedule, scheduleText, stopping, go } = useDawn();
  const { week, waiting, extra, holds } = useDays();
  const screen = useWindowDimensions();
  const [page, measure] = useState({ width: screen.width, height: screen.height - d.tabs.height - d.gap.sm });
  const [open, show] = useState<Open>();
  /** Where the words and buttons end at large text. The person joins only if most of them fits below. */
  const [end, setEnd] = useState(0);
  const large = useLarge();
  const scale = useStudioFontScale();
  const gutter = useGutter();
  const inset = { paddingHorizontal: gutter };
  const close = () => show(undefined);
  const name = profile.name.trim();

  const saved = active ? null : latest;
  const paused = !active && !saved && (profile.avoid === 'pause' || !plan.total);
  const at = active ? standing(active) : undefined;
  /** Today's workout waits on a later day. */
  const away = !active && !saved && !paused && schedule.day > 0;
  const move = active ? at?.move : saved || paused || away ? undefined : plan.moves[0];
  // Someone who stopped feeling unwell is shown no exercise.
  const person = stopping ? undefined : move;
  const [next] = upcoming;
  const short = page.height < t.short;
  const brief = large && page.width < t.narrow * Math.max(1, scale / 1.5);
  /** The words and buttons keep this much of the width, so the person has the rest to themselves. */
  const column = Math.round((page.width - gutter * 2) * t.hero.words);
  /** On a short screen the name takes one line, and the person stands below the words. */
  const [told, setTold] = useState<number>(t.hero.told);
  const flat = short && !active && !large;
  const height = large ? t.hero.large : short ? t.hero.short : t.hero.tall;

  const openDay = (day: DayMark) => {
    const items = holds(day);
    show(items.length ? { items } : { day });
  };

  const when = !scheduleText ? undefined : schedule.time ? `today at ${schedule.time}` : `this ${schedule.period}`;
  const kicker = active ? 'In progress' : stopping ? 'When you’re ready' : extra ? `Extra workout ${when ?? 'today'}`
    : when ? `${when.charAt(0).toUpperCase()}${when.slice(1)}` : 'Today’s workout';
  const title = active ? at?.move?.name ?? 'Every set is in' : plan.name;
  const words = (
    <>
      <Txt role="strong" tone="accent">{kicker}</Txt>
      <Txt role={short || large ? 'big' : 'huge'} header style={[!large && !flat && !!person && s.name, !short && !large && t.hero.title]}>{unbroken(title)}</Txt>
      {at ? (
        <View>
          {at.move && <Txt role="lead">{`Set ${at.number} of ${at.move.sets}`}</Txt>}
          <Txt tone="muted">{`${at.done} of ${countOf(at.total, 'set')} logged`}</Txt>
          {minutesOf(active!.seconds) > 0 && <Txt tone="muted">{`${minutesText(minutesOf(active!.seconds))} so far`}</Txt>}
        </View>
      ) : (
        <View>
          {!flat && <Txt>{`${plan.minutes} minutes`}</Txt>}
          <Txt tone="muted">{`${flat ? `${plan.minutes} min, ` : ''}${countOf(plan.moves.length, 'exercise')}, ${countOf(plan.total, 'set')}`}</Txt>
        </View>
      )}
    </>
  );
  const actions = (
    <View style={s.actions}>
      {active ? <Button kind={stopping ? 'soft' : 'main'} label={at?.move ? 'Resume workout' : 'Review workout'} text={column < t.hero.least ? at?.move ? 'Resume' : 'Review' : undefined} onPress={() => go.start()} testID="dawn-workout" style={s.tight} /> : (
        <>
          <Button kind={stopping ? 'soft' : 'main'} label="Start workout" onPress={stopping ? go.ready : () => go.start()} testID="dawn-workout" style={s.tight} />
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
          <View style={s.date}>
            <Txt role="title" lines={1}>{brief ? new Date(now).toLocaleDateString('en-US', { weekday: 'short' }) : name ? `Hi, ${name}` : 'Hello'}</Txt>
            <Txt role="small" tone="muted">{new Date(now).toLocaleDateString('en-US', { weekday: brief ? undefined : large ? 'short' : 'long', month: 'short', day: 'numeric' })}</Txt>
          </View>
          <View style={s.ways}>
            <Way icon="calendar-days" label="Schedule" onPress={go.schedule} />
            <Way icon="settings" label="Settings" onPress={go.settings} />
          </View>
        </View>
        <View style={large ? undefined : inset}><Week week={week} waiting={waiting} open={openDay} /></View>
        {extra && !active && !saved && !paused && !away && next && (
          <Txt role="small" tone="muted" style={[inset, s.next]}>{`Next: ${next.plan.name}, ${dayText(next.date, now)}`}</Txt>
        )}

        {paused ? <Paused /> : saved ? <Finished session={saved} /> : away ? <Away /> : large || !person ? (
          <View style={[inset, s.stacked]} onLayout={({ nativeEvent: { layout } }) => setEnd(layout.y + layout.height)}>{words}{actions}</View>
        ) : (
          <View style={[inset, s.hero, { minHeight: height }]}>
            <Person move={person} open={() => show({ move: person })} paused={!!open} fade={!flat}
              style={[s.person, { top: flat ? told : 0, left: gutter + column + t.hero.gap, right: -t.hero.aside, bottom: -t.hero.over }]} />
            <View pointerEvents="box-none" style={s.beside}>
              <View pointerEvents="none" style={s.beside} onLayout={event => setTold(event.nativeEvent.layout.height)}>{words}</View>
              <View style={{ width: column }}>{actions}</View>
            </View>
          </View>
        )}
        {large && person && end > 0 && end + height * t.hero.seen <= page.height && <Person move={person} open={() => show({ move: person })} paused={!!open} style={{ height, marginBottom: -t.hero.over }} />}

        <Leaf rise style={[inset, s.leaf]}>
          {active ? <Block title="This workout" detail={active.plan.name}><SetPath compact plan={active.plan} entries={active.entries} onMove={id => { const next = active.plan.moves.find(item => item.id === id); if (next) show({ move: next }); }} /></Block>
            : saved ? <Block title="What you did"><Did session={saved} /></Block>
              : !paused && !away && <Block title="Exercises"><Exercises plan={plan} width={page.width - gutter * 2} open={next => show({ move: next })} /></Block>}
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

/** Today's workout is on another day: what the day holds now, and the way back to it. */
function Away() {
  const { plan, schedule, now, reschedule, hush, go } = useDawn();
  const gutter = useGutter();
  const large = useLarge();
  // The word about the move has been read by then, and would sit over the workout.
  const start = () => { hush(); go.start(); };
  return (
    <View style={[s.stacked, { paddingHorizontal: gutter }]}>
      <Txt role={large ? 'big' : 'huge'} header style={!large && t.hero.title}>Nothing planned today</Txt>
      <View style={s.moved}>
        <Txt role="lead" style={s.where}>{`${plan.name} is ${movedText(schedule, now)}.`}</Txt>
        {reschedule && <Button kind="soft" icon="calendar-clock" label="Change" hint="Opens the days for this workout" onPress={reschedule} testID="dawn-reschedule" style={s.second} />}
      </View>
      <View style={s.actions}><Button kind="soft" label="Start it now anyway" onPress={start} testID="dawn-workout" /></View>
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

/** After a workout: what it came to, and the way to its recap. Someone who stopped feeling unwell is only wished rest. */
function Finished({ session }: { session: Session }) {
  const { profile, history, now, plan, resumable, stopping, go } = useDawn();
  const gutter = useGutter();
  const large = useLarge();
  const partial = session.entries.length < session.plan.total;
  const again = resumable(session);
  const visits = weeklyTotal(history, now);
  const lifted = Math.round(displayLoad(liftedKg(session), profile.unit));
  const sets = session.entries.length;
  if (stopping) {
    return (
      <View style={[s.stacked, { paddingHorizontal: gutter }]}>
        <Txt role={large ? 'big' : 'huge'} header style={!large && t.hero.title}>Rest well</Txt>
        <Txt role="lead" tone="muted">{`${sets === 1 ? 'Your set is' : `Your ${sets} sets are`} saved. Take your time.`}</Txt>
        <View style={s.actions}>
          <Button label="View recap" onPress={() => go.finish(session.id)} testID="dawn-workout" />
          <Button kind="soft" icon="message-circle" label="Ask the coach" onPress={() => go.coach('unwell')} />
        </View>
      </View>
    );
  }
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
  const { resumable, stopping, go } = useDawn();
  return (
    <View>
      {session.plan.moves.map((move, i) => {
        const done = session.entries.filter(entry => entry.moveId === move.id).length;
        return (
          <Rise key={move.id} index={i}>
            <View style={s.did}>
              <Part share={done / move.sets} />
              <Txt role="strong" style={s.grow}>{move.name}</Txt>
              <Txt tone="muted">{done === move.sets ? countOf(done, 'set') : `${done} of ${countOf(move.sets, 'set')}`}</Txt>
            </View>
          </Rise>
        );
      })}
      <Button kind="soft" label="Open in history" onPress={() => go.history(session.id)} style={s.open} />
      {stopping && resumable(session) && <Button kind="plain" label="Resume workout" onPress={go.ready} style={s.link} />}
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
  date: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  ways: { flexDirection: 'row', columnGap: d.gap.md },
  way: { minWidth: d.touch, minHeight: d.touch, alignItems: 'center', justifyContent: 'center' },
  hero: { marginTop: d.gap.sm, zIndex: 1 },
  person: { position: 'absolute' },
  beside: { gap: d.gap.xs },
  name: { maxWidth: t.hero.name },
  next: { paddingTop: d.gap.sm, paddingBottom: d.gap.xs },
  moved: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: d.gap.md, rowGap: d.gap.sm, marginTop: d.gap.sm },
  where: { flexGrow: 1, flexBasis: t.exercise.most },
  stacked: { gap: d.gap.xs, paddingTop: d.gap.lg, paddingBottom: d.gap.xl },
  actions: { gap: d.gap.sm, marginTop: d.gap.md, alignItems: 'stretch' },
  second: { paddingHorizontal: d.gap.md, minHeight: d.touch },
  tight: { paddingHorizontal: d.gap.sm },
  link: { alignSelf: 'flex-start', paddingHorizontal: 0, marginTop: -d.gap.xs },
  leaf: { gap: d.gap.md, paddingTop: d.gap.lg },
  figures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: d.gap.xxl, rowGap: d.gap.sm, marginTop: d.gap.md },
  figure: { flexDirection: 'row', alignItems: 'baseline', gap: d.gap.xs },
  block: { gap: d.gap.md, marginBottom: d.gap.sm },
  did: { flexDirection: 'row', alignItems: 'center', gap: d.gap.md, minHeight: d.touch },
  grow: { flex: 1 },
  open: { alignSelf: 'flex-start', marginTop: d.gap.sm },
});
