// Today at a glance: the week high up, one day set large with its exercises, and the person's group. That day is today
// until another one is tapped; a day with nothing on it is a rest day. Nothing starts from here; the action opens what
// is shown.
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../../../shared/icons';
import { useFlowEnv } from '../../kit';
import { PersonStill } from '../body/PersonStill';
import { Target, useStage, type PageProps } from '../contract';
import { currentSet, MOVES, setTotals, targets, TODAYS, type AppState, type Block, type DayId, type IntentId, type PlanDay } from '../model';
import { lettering } from '../tokens';
import { Arrive, Turn } from '../turn';
import { ChangeLine, hidden, MainAction, Pill, Say, useCapped } from '../ui';
import { entryOf, keepNote, listFor, nextWorkout, openLabel, openPlanDay, pickDay, useOwnPlan, usePlanView, type Entry, type Update } from './planData';
import { today } from './today.tokens';
import { Group } from './todayGroup';
import { Exercises } from './todayHand';
import { dayWords, PartMark, Stack } from './todayParts';
import { hold, useRun, workedMinutes } from './workoutRest';

const k = today.week;
const NOTHING: readonly Block[] = [];
const number = (value: number) => String(Math.round(value)).replace(/\B(?=(\d{3})+$)/g, ',');

/** The day that is shown large, and what stands on it. `main`: the workout the app runs, on its own day. */
function useShown(app: AppState, update: Update) {
  useOwnPlan(update);
  const view = usePlanView();
  const now = app.week.find((item) => item.today) ?? app.week[0];
  const day = app.week.find((item) => item.id === view.picked) ?? now;
  const entry = entryOf(app, day, view);
  return { view, day, entry, other: day !== now, main: !!entry?.own && day.today, list: entry?.kind === 'strength' ? listFor(app, entry, view) : NOTHING };
}

export function TodayPage({ app, update, go, askCoach }: PageProps) {
  const { width: column, gutter, compact } = useFlowEnv();
  const { looking, working } = useStage();
  const { heldAt } = useRun();
  const { view, day, entry, other, main, list } = useShown(app, update);
  const width = column - gutter * 2;
  const { status } = app.workout;
  const here = app.week.find((item) => item.today);
  const week = app.week.map((item) => entryOf(app, item, view));
  const mine = week.find((item) => item?.today) ?? null;
  const section = compact ? today.gapCompact : today.gap;
  const now = main && status === 'active' ? currentSet(app) : null;
  const held = status === 'active' && heldAt !== null;
  const open = () => { if (main) go('workout'); else { openPlanDay(day.id); go('plan'); } };
  /* Coming here leaves Plan behind, and its note with it. */
  useEffect(() => { keepNote(); return () => pickDay(null); }, []);
  /* A finished workout's clock stands still here too. */
  useEffect(() => { if (status === 'finished') hold(); }, [status]);
  /* What the coach looks at or changes here belongs to today, so today is what is shown. */
  const watching = looking.length > 0 || working !== null;
  useEffect(() => { if (watching) pickDay(null); }, [watching]);

  const at = app.workout.status === 'active' ? currentSet(app) : null;
  const next = nextWorkout(app);
  const news = mine?.part ? `${mine.part.done} of ${mine.part.total} sets today. Whole workouts count here.`
    : mine?.kind === 'strength' && mine.done ? 'Trained today'
      : at ? (held ? pausedAt(at) : 'Training now')
        : mine?.kind === 'strength' ? 'Next one is today' : next ? `Next one is on ${next.long}` : 'Resting today';
  const past = app.week.indexOf(day) < app.week.findIndex((item) => item.today);
  const ask = () => askCoach(`${day.today ? 'Today' : day.long} is free. What would you like to do?`, [`walk:${day.id}`, ...(next && next.id !== day.id ? [`move:${day.today ? app.week.find((one) => one.item?.id === TODAYS)?.id ?? next.id : next.id}>${day.id}` as IntentId] : [])]);
  return (
    <Stack items={[
      { id: 'week', node: (
        <View style={s.top}>
          <View style={s.name}>
            <Say role="sectionTitle" testID="today-name">{lettering.name}</Say>
            <Say role="body" tone="soft">{here ? `${here.long} ${here.date} October` : 'Today'}</Say>
          </View>
          <Week week={app.week} entries={week} picked={day.id} onPick={(id) => pickDay(id === here?.id ? null : id)} />
        </View>
      ) },
      { id: 'hero', before: section, node: (
        <View>
          <Hero app={app} day={day} entry={entry} other={other} past={past} held={held} next={next} onOpen={open} onAdd={entry || past ? undefined : ask} />
          <ChangeLine about={(target) => target === targets.minutes || target.startsWith('block:') || target.startsWith('day:')} style={s.change} />
        </View>
      ) },
      { id: 'exercises', before: list.length ? section : 0, node: (
        <Pressable testID="today-exercises" disabled={!list.length} accessibilityRole={list.length ? 'button' : undefined} accessibilityLabel={list.length ? `${list.length} exercises. ${main ? 'See the workout' : `Open ${day.long}`}` : undefined} onPress={open} style={({ pressed }) => (pressed ? s.dimmed : null)}>
          <Exercises blocks={list} width={width} now={now ? { block: now.block.id, set: now.set.id } : null} finished={!!entry?.done} />
        </Pressable>
      ) },
      { id: 'group', before: today.groupGap, yields: true, node: <Group you={week.filter((item) => item?.kind === 'strength' && item.done && !item.part).length} part={mine?.part ? mine.part.done / mine.part.total : 0} next={news} /> },
    ]} />
  );
}

/* ---------------- the week ---------------- */

function Week({ week, entries, picked, onPick }: { week: readonly PlanDay[]; entries: readonly (Entry | null)[]; picked: DayId; onPick: (id: DayId) => void }) {
  const { compact, large } = useFlowEnv();
  const label = useCapped('meta', k.capLabel);
  const date = useCapped('sectionTitle', k.capDate);
  return (
    <View testID="today-week" accessibilityRole="tablist" accessibilityLabel="Your week" style={s.week}>
      {week.map((day, index) => {
        const entry = entries[index];
        const on = day.id === picked;
        const mark = !entry ? 'free' : entry.part ? 'part' : entry.done ? 'done' : entry.kind;
        return (
          <Target key={day.id} id={targets.day(day.id)} radius={k.radius} style={s.slot}>
            <Pressable testID={`today-day-${day.id}`} accessibilityRole="tab" accessibilityLabel={dayWords(day, entry)} accessibilityState={{ selected: on }} onPress={() => onPick(day.id)}
              style={({ pressed }) => [s.day, compact && s.dayCompact, on ? s.dayOn : pressed ? s.dayPressed : null]}>
              {/* Large words: one letter a day, so the whole week still fits side by side. */}
              <Say role="meta" fixed tone={day.today ? 'accent' : 'soft'} style={[label, day.today ? lettering.bold : null, on ? (day.today ? s.onNow : s.onSoft) : null]}>{large ? day.label.charAt(0) : day.label}</Say>
              <Say role="sectionTitle" fixed style={[date, on ? s.onInk : null]}>{String(day.date)}</Say>
              <View {...hidden}>
                <Turn face={mark}>
                  <View style={s.mark}>
                    {!entry ? null : entry.part ? <PartMark share={entry.part.done / entry.part.total} onLight={on} />
                      : entry.done ? <Icon name="check" size={k.mark.icon} color={on ? k.onInk : k.done} />
                        : entry.kind === 'walk' ? <Icon name="footprints" size={k.mark.icon} color={on ? k.onInk : k.planned} />
                          : <View style={[s.markBar, day.today ? s.markNow : null, on ? s.markOn : null]} />}
                  </View>
                </Turn>
              </View>
            </Pressable>
          </Target>
        );
      })}
    </View>
  );
}

/* ---------------- the day that is shown ---------------- */

type At = NonNullable<ReturnType<typeof currentSet>>;
const setAt = (at: At) => `${at.setIndex + 1} of ${at.block.sets.length}`;
const pausedAt = (at: At) => `Paused at set ${setAt(at)}`;
const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;

/** What to say about a day: a line above, the headline, a line under it, and its minutes while they are still to come. */
type About = Readonly<{ lead: string; title: string; words?: string; accent?: boolean; tail?: string; minutes?: number }>;

function aboutToday(app: AppState, entry: Entry, held: boolean): About {
  const { workout } = app;
  const { done, total } = setTotals(app);
  const at = workout.status === 'active' ? currentSet(app) : null;
  if (at) return { lead: held ? 'Carry on when you like' : 'You’re doing well', title: MOVES[at.set.move].name, words: held ? pausedAt(at) : `Set ${setAt(at)}`, accent: true, tail: `${done} of ${total} sets done` };
  if (workout.status !== 'finished') return { lead: 'Ready when you are', title: workout.title, minutes: entry.minutes };
  if (!done) return { lead: 'Saved for another day', title: workout.title, words: 'It will be here when you want it' };
  const lifted = workout.blocks.flatMap((block) => block.sets).reduce((sum, item) => sum + (item.done ? (item.kg ?? 0) * item.reps : 0), 0);
  return {
    lead: entry.part ? 'Part done today' : 'Finished for today', title: workout.title,
    words: `${entry.part ? `${done} of ${plural(total, 'set')}` : plural(done, 'set')} in ${plural(workedMinutes(), 'minute')}${lifted ? `, ${number(lifted)} kg lifted` : ''}`,
  };
}

function aboutDay(day: PlanDay, entry: Entry | null, past: boolean, next: PlanDay | null): About {
  const lead = `${day.long} ${day.date}`;
  if (entry) return { lead: entry.done ? `${lead}, done` : day.today ? 'Today' : lead, title: entry.title, words: entry.kind === 'walk' ? 'At any pace you like' : undefined, minutes: entry.minutes };
  if (day.today) return { lead: 'Nothing planned today', title: 'Rest day', words: next?.item ? `${next.item.title} is on ${next.long}` : 'Nothing else this week' };
  return { lead, title: 'Free day', words: past ? 'Nothing was planned' : 'Nothing planned yet' };
}

function Hero({ app, day, entry, other, past, held, next, onOpen, onAdd }: { app: AppState; day: PlanDay; entry: Entry | null; other: boolean; past: boolean; held: boolean; next: PlanDay | null; onOpen: () => void; onAdd?: () => void }) {
  const { width, compact, large, fontScale } = useFlowEnv();
  /* Very large words need the whole width, so the minutes go under the title. */
  const under = large && (width < today.hero.underBelow || fontScale > today.hero.underAt);
  const main = !!entry?.own && day.today;
  const { lead, title, words = '', accent, tail, minutes } = main ? aboutToday(app, entry, held) : aboutDay(day, entry, past, next);
  const p = today.day.standing;
  const art = compact ? p.compact : p.art;
  const resting = !entry && !large;
  return (
    <View>
      <View style={[s.lead, other && s.leadOther]}>
        <Turn face={lead} style={s.shrink}><Say role="body" tone="soft">{lead}</Say></Turn>
        {other ? <Pill icon="arrow-left" label="Back to today" testID="today-back" onPress={() => pickDay(null)} /> : null}
      </View>
      {/* On a day with nothing on it someone stands at ease beside the words. */}
      <View style={resting ? { minHeight: art } : null}>
        <Pressable testID="today-workout" disabled={!entry} accessibilityRole={entry ? 'button' : undefined} accessibilityLabel={[lead, title, words, tail, minutes ? `${minutes} minutes` : ''].filter(Boolean).join('. ')}
          accessibilityHint={!entry ? undefined : main ? 'Shows everything in it before you start' : 'Opens it in your plan'} onPress={onOpen} style={({ pressed }) => (pressed ? s.dimmed : null)}>
          <View style={[s.hero, under && s.heroUnder]}>
            <View style={under ? null : s.heroWords}>
              <Turn face={title}><Say role={compact || large ? 'exerciseTitle' : 'display'} accessibilityRole="header">{title}</Say></Turn>
              {words ? (
                <View style={s.where}>
                  <Turn face={words} style={s.shrink}><Say role={accent ? 'sectionTitle' : 'body'} tone={accent ? 'accent' : 'ink'}>{words}</Say></Turn>
                  {tail ? <Turn face={tail}><Say role="body" tone="soft">{tail}</Say></Turn> : null}
                </View>
              ) : null}
            </View>
            {minutes === undefined ? null : (
              <Target id={main ? targets.minutes : 'today:minutes'} style={under ? s.asideUnder : s.aside}>
                <Turn face={minutes}><Say role={large ? 'exerciseTitle' : 'stat'} style={s.right}>{String(minutes)}</Say></Turn>
                <Say role="meta" tone="soft" style={[s.right, under ? null : s.asideSmall]}>minutes</Say>
              </Target>
            )}
            {resting ? <View style={{ width: art * p.wide }} /> : null}
          </View>
        </Pressable>
        {onAdd ? <Arrive style={s.add}><Pill icon="plus" label="Add something" full={`Add something on ${day.long}`} testID="today-add" onPress={onAdd} /></Arrive> : null}
        {resting ? <Arrive style={[s.standing, { width: art * p.wide, height: art }]}><PersonStill move="standing" size={art} style={{ marginLeft: -art * p.left }} /></Arrive> : null}
      </View>
    </View>
  );
}

/* ---------------- the seat ---------------- */

/** Opens what the page shows: today's workout, another day on the plan, or the whole week when there is nothing to open. */
export function TodaySeat({ app, update, go }: PageProps) {
  const { compact, large } = useFlowEnv();
  const { day, entry, main } = useShown(app, update);
  const { status } = app.workout;
  const open = () => go('workout');
  if (!main) {
    return entry?.kind === 'strength'
      ? <MainAction testID="today-seat" label={openLabel(day, compact, large)} full={`Open ${day.long}, ${entry.title}`} onPress={() => { openPlanDay(day.id); go('plan'); }} />
      : <MainAction testID="today-seat" label={large ? 'Your week' : 'See your week'} full="See your week" onPress={() => go('plan')} />;
  }
  if (status === 'active') return <MainAction testID="today-seat" label={compact || large ? 'Continue' : 'Back to workout'} full="Back to workout" onPress={open} />;
  if (status === 'finished') return <MainAction testID="today-seat" label={large ? 'How it went' : 'See how it went'} full="See how it went" onPress={open} />;
  return <MainAction testID="today-seat" label="See workout" full="See today’s workout" hint="Lists it first. You start it there." icon="dumbbell" onPress={open} />;
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  top: { gap: today.medium },
  name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: today.wide },
  week: { flexDirection: 'row', gap: k.gap, marginHorizontal: k.pull },
  slot: { flex: 1 },
  day: { minHeight: k.height, borderRadius: k.radius, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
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
  dimmed: { opacity: today.row.dim },
  lead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: today.wide },
  standing: { position: 'absolute', right: 0, top: 0 },
  leadOther: { minHeight: today.day.leadHeight },
  add: { marginTop: today.day.add, alignSelf: 'flex-start' },
  hero: { flexDirection: 'row', alignItems: 'center', gap: today.hero.column },
  heroWords: { flex: 1, minWidth: 0, gap: today.hero.gap },
  heroUnder: { flexDirection: 'column', alignItems: 'flex-start' },
  aside: { alignItems: 'flex-end' },
  asideUnder: { flexDirection: 'row', alignItems: 'baseline', gap: today.small },
  asideSmall: { marginTop: today.hero.number.drop },
  right: { textAlign: 'right' },
  where: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: today.wide },
  change: { marginTop: today.hero.changeGap },
});
