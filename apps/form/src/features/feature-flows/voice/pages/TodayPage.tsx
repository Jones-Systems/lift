// Today at a glance: the week high up, today's workout set large with its exercises, and the person's group. Nothing
// starts from here; the action opens the workout, which lists itself first.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../../shared/icons';
import { useFlowEnv } from '../../kit';
import { Target, type PageProps } from '../contract';
import { currentSet, MOVES, setTotals, targets, type AppState, type DayId, type PlanDay } from '../model';
import { lettering } from '../tokens';
import { Arrive, Turn } from '../turn';
import { ChangeLine, Glyph, hidden, MainAction, Say, useCapped } from '../ui';
import { openEntry } from './planData';
import { today } from './today.tokens';
import { Group } from './todayGroup';
import { Exercises } from './todayHand';
import { dayWords, Stack } from './todayParts';
import { workedMinutes } from './workoutRest';

const k = today.week;
const number = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+$)/g, ',');

export function TodayPage({ app, go }: PageProps) {
  const { width: column, gutter, compact } = useFlowEnv();
  const width = column - gutter * 2;
  const finished = app.workout.status === 'finished';
  const day = app.week.find((item) => item.today);
  const [picked, setPicked] = useState<DayId | null>(null);
  const chosen = app.week.find((item) => item.id === picked && !item.today);
  const section = compact ? today.gapCompact : today.gap;
  const openWorkout = () => go('workout');
  const now = app.workout.status === 'active' ? currentSet(app) : null;
  const trained = app.week.filter((item) => item.item?.kind === 'strength' && (item.done || (item.today && finished))).length;
  return (
    <Stack items={[
      { id: 'week', node: (
        <View style={s.top}>
          <View style={s.name}>
            <Say role="sectionTitle" testID="today-name">{lettering.name}</Say>
            <Say role="body" tone="soft">{day ? `${day.long} ${day.date} October` : 'Today'}</Say>
          </View>
          <Week week={app.week} finished={finished} picked={chosen?.id ?? day?.id ?? null} onPick={(id) => setPicked(id)} />
          {chosen ? <Arrive><Turn face={chosen.id}><OtherDay day={chosen} onOpen={() => { openEntry(chosen.item?.id ?? null); go('plan'); }} /></Turn></Arrive> : null}
        </View>
      ) },
      { id: 'hero', before: section, node: (
        <View>
          <Hero app={app} onOpen={openWorkout} />
          <ChangeLine about={(target) => target === targets.minutes || target.startsWith('block:')} style={s.change} />
        </View>
      ) },
      { id: 'exercises', before: section, node: (
        <Pressable testID="today-exercises" accessibilityRole="button" accessibilityLabel={`${app.workout.blocks.length} exercises. See the workout`} onPress={openWorkout} style={({ pressed }) => (pressed ? s.dimmed : null)}>
          <Exercises blocks={app.workout.blocks} width={width} now={now ? { block: now.block.id, set: now.set.id } : null} finished={finished} />
        </Pressable>
      ) },
      { id: 'group', before: today.groupGap, node: <Group you={trained} next={finished ? 'Trained today' : now ? 'Training now' : 'Next one is today'} /> },
    ]} />
  );
}

/* ---------------- the week ---------------- */

function Week({ week, finished, picked, onPick }: { week: readonly PlanDay[]; finished: boolean; picked: DayId | null; onPick: (id: DayId) => void }) {
  const { compact, large } = useFlowEnv();
  const label = useCapped('meta', k.capLabel);
  const date = useCapped('sectionTitle', k.capDate);
  return (
    <View testID="today-week" accessibilityRole="tablist" accessibilityLabel="Your week" style={s.week}>
      {week.map((day) => {
        const done = day.done || (day.today && finished);
        const on = day.id === picked;
        const ink = on ? s.onInk : null;
        return (
          <Pressable key={day.id} testID={`today-day-${day.id}`} accessibilityRole="tab" accessibilityLabel={dayWords(day, done)} accessibilityState={{ selected: on }} onPress={() => onPick(day.id)}
            style={({ pressed }) => [s.day, compact && s.dayCompact, on ? s.dayOn : pressed ? s.dayPressed : null]}>
            {/* Large words: one letter a day, so the whole week still fits side by side. */}
            <Say role="meta" fixed tone={day.today ? 'accent' : 'soft'} style={[label, day.today ? lettering.bold : null, on ? (day.today ? s.onNow : s.onSoft) : null]}>{large ? day.label.charAt(0) : day.label}</Say>
            <Say role="sectionTitle" fixed style={[date, ink]}>{String(day.date)}</Say>
            <View style={s.mark} {...hidden}>
              {done ? <Icon name="check" size={k.mark.icon} color={on ? k.onInk : k.done} />
                : day.item?.kind === 'walk' ? <Icon name="footprints" size={k.mark.icon} color={on ? k.onInk : k.planned} />
                  : day.item ? <View style={[s.markBar, day.today ? s.markNow : null, on ? s.markOn : null]} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Another day of the week, in a line right under it. */
function OtherDay({ day, onOpen }: { day: PlanDay; onOpen: () => void }) {
  const { large } = useFlowEnv();
  return (
    <Pressable testID="today-other-day" accessibilityRole="button" accessibilityLabel={dayWords(day)} accessibilityHint="Opens it in your plan" onPress={onOpen} style={({ pressed }) => [s.other, pressed && s.dimmed]}>
      <View style={s.otherWords}>
        <Say role="bodyStrong">{day.item ? day.item.title : 'Nothing planned'}</Say>
        <Say role="meta" tone="soft">{day.item ? `${day.long}, ${day.item.minutes} minutes${day.done ? ', done' : ''}` : `${day.long} is a free day`}</Say>
      </View>
      {large ? null : <Say role="meta" style={lettering.strong}>{day.item ? 'Open' : 'Plan'}</Say>}
      <Glyph name="chevron-right" size="notice" tone="soft" />
    </Pressable>
  );
}

/* ---------------- today's workout ---------------- */

function Hero({ app, onOpen }: { app: AppState; onOpen: () => void }) {
  const { width, compact, large, fontScale } = useFlowEnv();
  /* Very large words need the whole width, so the minutes go under the title. */
  const under = large && (width < today.hero.underBelow || fontScale > today.hero.underAt);
  const { workout } = app;
  const now = workout.status === 'active' ? currentSet(app) : null;
  const finished = workout.status === 'finished';
  const { done, total } = setTotals(app);
  const lifted = workout.blocks.flatMap((block) => block.sets).reduce((sum, item) => sum + (item.done ? (item.kg ?? 0) * item.reps : 0), 0);
  const lead = now ? 'You’re doing well' : finished ? (done ? 'Finished for today' : 'Saved for another day') : 'Ready when you are';
  const spent = workedMinutes();
  const title = now ? MOVES[now.set.move].name : workout.title;
  const words = now ? `Set ${now.setIndex + 1} of ${now.block.sets.length}`
    : finished ? (done ? `${done} ${done === 1 ? 'set' : 'sets'} in ${spent} ${spent === 1 ? 'minute' : 'minutes'}${lifted ? `, ${number(lifted)} kg lifted` : ''}` : 'It will be here when you want it') : '';
  return (
    <Pressable testID="today-workout" accessibilityRole="button" accessibilityLabel={`${lead}. ${title}. ${words || `${workout.minutes} minutes`}`} accessibilityHint="Shows everything in it before you start" onPress={onOpen} style={({ pressed }) => (pressed ? s.dimmed : null)}>
      <Turn face={lead}><Say role="body" tone="soft">{lead}</Say></Turn>
      <View style={[s.hero, under && s.heroUnder]}>
        <View style={under ? null : s.heroWords}>
          <Turn face={title}><Say role={compact || large ? 'exerciseTitle' : 'display'} accessibilityRole="header">{title}</Say></Turn>
          {words ? (
            <View style={s.where}>
              <Turn face={words} style={s.shrink}><Say role={now ? 'sectionTitle' : 'body'} tone={now ? 'accent' : 'ink'}>{words}</Say></Turn>
              {now ? <Turn face={done}><Say role="body" tone="soft">{`${done} of ${total} sets done`}</Say></Turn> : null}
            </View>
          ) : null}
        </View>
        {now || finished ? null : (
          <Target id={targets.minutes} style={under ? s.asideUnder : s.aside}>
            <Turn face={workout.minutes}><Say role={large ? 'exerciseTitle' : 'stat'} style={s.right}>{String(workout.minutes)}</Say></Turn>
            <Say role="meta" tone="soft" style={[s.right, under ? null : s.asideSmall]}>minutes</Say>
          </Target>
        )}
      </View>
    </Pressable>
  );
}

/* ---------------- the seat ---------------- */

export function TodaySeat({ app, go }: PageProps) {
  const { large } = useFlowEnv();
  const { status } = app.workout;
  const open = () => go('workout');
  if (status === 'active') return <MainAction testID="today-seat" label={large ? 'Continue' : 'Back to workout'} full="Back to workout" onPress={open} />;
  if (status === 'finished') return <MainAction testID="today-seat" label={large ? 'How it went' : 'See how it went'} full="See how it went" onPress={open} />;
  return <MainAction testID="today-seat" label="See workout" full="See today’s workout" hint="Lists it first. You start it there." icon="dumbbell" onPress={open} />;
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  top: { gap: today.medium },
  name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: today.wide },
  week: { flexDirection: 'row', gap: k.gap, marginHorizontal: k.pull },
  day: { flex: 1, minHeight: k.height, borderRadius: k.radius, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  dayCompact: { minHeight: k.heightCompact },
  dayOn: { backgroundColor: k.on },
  dayPressed: { backgroundColor: k.pressed },
  onInk: { color: k.onInk },
  onSoft: { color: k.onSoft },
  onNow: { color: k.onNow },
  mark: { height: k.mark.box, alignItems: 'center', justifyContent: 'center' },
  markBar: { width: k.mark.width, height: k.mark.height, borderRadius: k.mark.radius, backgroundColor: k.planned },
  markNow: { backgroundColor: k.now },
  markOn: { backgroundColor: k.onInk },
  other: { minHeight: k.row.minHeight, borderRadius: k.row.radius, borderCurve: 'continuous', paddingLeft: k.row.paddingLeft, paddingRight: k.row.paddingRight, paddingVertical: k.row.paddingY, flexDirection: 'row', alignItems: 'center', gap: today.small, backgroundColor: k.pressed },
  dimmed: { opacity: today.row.dim },
  otherWords: { flex: 1, minWidth: 0 },
  hero: { flexDirection: 'row', alignItems: 'flex-end', gap: today.hero.column },
  heroWords: { flex: 1, minWidth: 0, gap: today.hero.gap },
  heroUnder: { flexDirection: 'column', alignItems: 'flex-start' },
  aside: { alignItems: 'flex-end' },
  asideUnder: { flexDirection: 'row', alignItems: 'baseline', gap: today.small },
  asideSmall: { marginTop: today.hero.number.drop },
  right: { textAlign: 'right' },
  where: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: today.wide },
  change: { marginTop: today.hero.changeGap },
});
