import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type ScrollView } from 'react-native';
import { Icon } from '../../features/shared/icons';
import { useAppActive } from '../../features/training/useAppActive';
import { usePace } from './app';
import { Button, p, Round, Txt, useLarge } from './kit';
import { bars, clock, dayName, dayStart, longMinutes, minutesOf, moveWords, plural, type PaceMove, type PacePlan } from './model';
import { Counter, PaceScroll, Stride, Tap, useStill } from './motion';
import { CrewLane, WeekBars, WeekPath } from './TodayArt';
import { movedAhead } from './planWeek';
import { ExerciseRail } from './TodayRail';
import { t } from './today.tokens';
import { FigureCredit, TurnFigure, warm } from './TurnFigure';

type Fact = { value: string; word: string };

/**
 * The spot beside the figure. It turns from one small fact to the next every few seconds and on tap.
 * During a workout the set number stays put. With Reduce Motion, or once someone taps, it also waits to be asked.
 */
function Facts({ facts, turning }: { facts: Fact[]; turning: boolean }) {
  const still = useStill();
  const awake = useAppActive();
  const [at, setAt] = useState(0);
  const [held, hold] = useState(false);
  const index = at % facts.length;
  useEffect(() => {
    if (!turning || still || held || !awake || facts.length < 2) return;
    const timer = setInterval(() => setAt(old => old + 1), 5200);
    return () => clearInterval(timer);
  }, [awake, facts.length, held, still, turning]);
  const { value, word } = facts[index];
  return (
    <Tap label={`${value} ${word}`} hint="Shows another fact about this workout" testID="today-facts" onPress={() => { hold(true); setAt(index + 1); }}
      style={s.facts}>
      {/* Each fact counts something else, so it comes in whole. */}
      <Stride key={index} from="right" far={14} play={at > 0}>
        <Counter value={value} size={value.length > 4 ? t.fact * 0.78 : t.fact} />
        <View style={s.inline}>
          <Txt role="strong" color={p.theme.muted}>{word}</Txt>
          <Icon name="chevron-right" size={16} color={p.theme.muted} />
        </View>
      </Stride>
    </Tap>
  );
}

/** The person showing the picked exercise twice, then resting. A finger turns them, and a tap on another exercise starts it. */
function Show({ move, size }: { move: PaceMove; size: number }) {
  const awake = useAppActive();
  const [rested, setRested] = useState<string>();
  useEffect(() => setRested(undefined), [move.id]);
  return (
    <View style={{ height: size, marginTop: -t.reach }}>
      <View style={s.figure}>
        <TurnFigure move={move} size={size} playing={rested !== move.id} paused={!awake} rounds={2} onDone={() => setRested(move.id)} label={`${move.name}, shown by a person you can turn`} testID="today-figure" />
      </View>
    </View>
  );
}

function Rested() {
  const { go, profile } = usePace();
  return (
    <View style={s.rested}>
      <Txt role="display">{profile.avoid === 'pause' ? 'Taking a break' : 'Nothing planned yet'}</Txt>
      <Txt color={p.theme.muted}>Come back whenever you feel ready. Your plan will be here.</Txt>
      <Button label="Look at my plan" onPress={() => go('intake')} testID="pace-edit" />
    </View>
  );
}

function Workout({ short, crew }: { short: boolean; crew: ReactNode }) {
  const app = usePace();
  const { active, latest, now, profile } = app;
  const large = useLarge();
  const session = active ?? latest;
  const plan = (session?.plan ?? app.plan) as PacePlan;
  const { moves, total } = plan;
  const entries = session?.entries ?? [];
  const done = entries.length;
  const doneOf = (id: string) => entries.filter(entry => entry.moveId === id).length;
  const current = Math.max(0, moves.findIndex(move => doneOf(move.id) < move.sets));
  const [picked, pick] = useState<string>();
  const index = Math.max(0, picked ? moves.findIndex(move => move.id === picked) : session && done >= total ? 0 : current);
  const move = moves[index];
  const saved = !active && !!latest;
  const left = Math.max(1, Math.round(plan.minutes * (total - done) / Math.max(1, total)));
  const until = new Date(now + left * 60000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/, '');
  const reps = entries.reduce((sum, entry) => sum + entry.reps, 0);
  const facts: Fact[] = active ? [
    { value: `${Math.min(done + 1, total)}`, word: `of ${plural(total, 'set')}` },
    { value: `${left}`, word: left === 1 ? 'minute to go' : 'minutes to go' },
    { value: `${reps}`, word: reps === 1 ? 'rep so far' : 'reps so far' },
    { value: clock(active.seconds), word: 'on the clock' },
  ] : saved ? [
    { value: `${minutesOf(latest!.seconds)}`, word: minutesOf(latest!.seconds) === 1 ? 'minute done' : 'minutes done' },
    { value: `${done}`, word: done === 1 ? 'set done' : 'sets done' },
    { value: `${reps}`, word: 'reps in all' },
  ] : [
    { value: `${plan.minutes}`, word: 'minutes' },
    { value: `${total}`, word: total === 1 ? 'set' : 'sets' },
    { value: `${moves.length}`, word: moves.length === 1 ? 'exercise' : 'exercises' },
    { value: until, word: 'finish time' },
  ];
  // Someone who has just set up may have picked days that leave today out.
  const today = (new Date(now).getDay() + 6) % 7;
  const wait = [1, 2, 3, 4, 5, 6].find(ahead => profile.days.includes((today + ahead) % 7));
  const early = !app.history.length && !active && !profile.days.includes(today) && !!wait;
  const firstDay = wait === 1 ? 'tomorrow' : `on ${dayName(dayStart(now, wait ?? 0), 'long')}`;
  const setNow = Math.min(doneOf(move.id) + 1, move.sets);
  const status = active ? (done < total ? `You’re on set ${Math.min(done + 1, total)} of ${total}` : 'Every set is done')
    : saved ? (done < total ? 'A good start is saved' : 'Done for today') : app.moved ? `Moved to ${app.moved}` : early ? `Your first workout is ${firstDay}. You can start today.` : 'Ready when you are';
  const start = active ? { label: done < total ? 'Keep going' : 'Finish up', go: app.start }
    : app.resumeSaved ? { label: 'Do a little more', go: app.resumeSaved }
      : saved ? { label: 'See how it went', go: () => app.openRecap(latest!.id) } : { label: app.moved ? 'Do it today instead' : 'Start workout', go: app.start };
  const quiet: [string, () => void, string][] = [
    ...(saved ? [['Start a new one', app.start, 'today-again'] as [string, () => void, string]] : !active ? [['Edit workout', () => app.go('edit'), 'pace-edit'] as [string, () => void, string]] : []),
    ...(app.resumeSaved ? [['See how it went', () => app.openRecap(latest!.id), 'today-recap'] as [string, () => void, string]] : [['See plan', () => app.go('plan'), 'today-plan'] as [string, () => void, string]]),
    ...(app.reschedule ? [['Move it', app.reschedule, 'pace-reschedule'] as [string, () => void, string]] : []),
  ];
  const words = (
    <View accessibilityLiveRegion="polite">
      <Txt role="strong">{move.name}</Txt>
      <Txt role="detail" color={p.theme.muted}>
        {active && doneOf(move.id) < move.sets ? `Set ${setNow} of ${move.sets} is next` : moveWords(move, profile.unit).replace(/ · (?=[^·]*$)/, '\n')}
      </Txt>
    </View>
  );
  const begin = <Button kind={app.moved && !active && !saved ? 'soft' : 'primary'} label={start.label} onPress={start.go} trail="arrow-right" testID="pace-workout" />;
  return (
    <>
      <View style={s.title}>
        <Txt role={large ? 'title' : 'display'}>{plan.name}</Txt>
        {app.news ? (
          <View testID="studio-notice" accessibilityLiveRegion="polite">
            <View style={s.news}>
              <Txt role="strong" style={s.told}>{app.news.title}</Txt>
              {app.news.undo && <Button kind="plain" compact label="Undo" onPress={app.news.undo} testID="notice-undo" style={s.link} />}
            </View>
            {!!app.news.detail && <Txt role="detail" color={p.theme.muted}>{app.news.detail}</Txt>}
          </View>
        ) : (large ? active || app.moved || early : !short || active || saved || app.moved || early) && <Txt role="detail" color={p.theme.muted}>{status}</Txt>}
      </View>
      <View style={s.spread}>
        <View style={s.side}>
          <Facts key={active ? 'open' : saved ? 'saved' : 'plan'} facts={facts} turning={!active && !saved} />
          {!large && words}
        </View>
        <View style={s.fill}><Show move={move} size={large ? t.stageLarge : short ? t.stageSmall : t.stage} /></View>
      </View>
      {/* With larger text the button comes first, so it stays on the first screen. */}
      {large && begin}
      {large && words}
      <ExerciseRail moves={moves} doneOf={doneOf} picked={index} pick={i => pick(moves[i].id)} current={active ? current : -1} />
      {!large && begin}
      {short && crew}
      <View style={[s.quiet, short && s.quietShort]}>
        {quiet.map(([label, press, id]) => <Button key={id} kind="plain" compact label={label} onPress={press} testID={id} style={short ? s.linkShort : s.link} />)}
      </View>
      {!short && crew}
    </>
  );
}

export function Today() {
  const app = usePace();
  const { height } = useWindowDimensions();
  const large = useLarge();
  const hour = new Date(app.now).getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const name = app.profile.name.trim();
  const short = height < 740;
  const next = (app.active?.plan as PacePlan | undefined)?.moves ?? app.plan.moves;
  // The turnable figure loads while nothing else happens, so the workout opens with it ready.
  useEffect(() => { warm(next); }, [next]);
  // A moved workout says so at the top, so the page goes there.
  const page = useRef<ScrollView>(null);
  const still = useStill();
  useEffect(() => { if (app.news) page.current?.scrollTo?.({ y: 0, animated: !still }); }, [app.news, still]);
  const week = app.history.filter(item => !item.snack);
  const minutes = bars(app.history, 'week', app.now).reduce((sum, day) => sum + day.minutes + day.snackMinutes, 0);
  const crew = (
    <Stride from="right">
      <Tap label={`${app.groupTitle}. ${app.groupNote}`} onPress={() => app.go('groups')} testID="pace-groups" give={0.98} style={[s.crew, large && s.stack]}>
        <View style={s.words}>
          <View style={s.inline}><Txt role="strong">{app.groupTitle}</Txt><Icon name="chevron-right" size={18} color={p.theme.muted} /></View>
          <Txt role="detail" color={p.theme.muted}>{app.groupNote}</Txt>
        </View>
        {app.crew && <CrewLane crew={app.crew} />}
      </Tap>
    </Stride>
  );
  const resting = app.plan.total === 0 && !app.active && !app.latest;
  return (
    <PaceScroll scrollRef={page} testID="today" style={s.page} contentContainerStyle={[s.content, short && s.contentShort]}>
      <View style={s.top}>
        <View style={s.brand}>
          <Txt role="title" header>form</Txt>
          {!large && <Txt role="detail" color={p.theme.muted} style={s.hello}>{name ? `${hello}, ${name}` : hello}</Txt>}
        </View>
        <Round icon="user-round" label="Profile" onPress={() => app.go('profile')} testID="pace-profile" />
      </View>
      <WeekPath now={app.now} days={app.profile.days} saved={week} moved={movedAhead(app.moved, app.now)} onPress={() => app.go('plan')} />
      {resting ? <><Rested />{crew}</> : <Workout short={short} crew={crew} />}
      <Stride>
        <Tap label={`Progress. ${plural(app.week, 'workout')} this week`} hint={`${plural(minutes, 'minute')} so far. Opens your progress`} onPress={() => app.go('progress')} testID="pace-progress" give={0.98} style={[s.crew, large && s.stack]}>
          <View style={s.words}>
            <View style={s.inline}><Txt role="strong">{longMinutes(minutes)} this week</Txt><Icon name="chevron-right" size={18} color={p.theme.muted} /></View>
            <Txt role="detail" color={p.theme.muted}>{app.week ? plural(app.week, 'workout') : 'See your progress'}</Txt>
          </View>
          <WeekBars now={app.now} history={app.history} />
        </Tap>
      </Stride>
      {!resting && <FigureCredit />}
    </PaceScroll>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1 },
  content: { paddingHorizontal: p.space.l, paddingTop: p.space.xs, paddingBottom: p.space.ml, gap: p.space.s },
  contentShort: { gap: p.space.xs },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: p.space.s, minHeight: p.size.touch },
  brand: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: p.space.m, flex: 1 },
  hello: { flexShrink: 1 },
  // Above the figure, which reaches up behind it.
  title: { gap: p.space.xxs, zIndex: 1 },
  spread: { flexDirection: 'row', alignItems: 'center', marginRight: -p.space.l },
  // The figure keeps its size and reaches a little behind the words, which stay on top.
  figure: { position: 'absolute', right: -p.space.s, top: 0 },
  stack: { flexDirection: 'column', alignItems: 'stretch', marginRight: 0 },
  side: { width: `${t.percent.side}%` as const, gap: p.space.ml, zIndex: 1 },
  facts: { alignItems: 'flex-start', minHeight: p.size.touch, gap: p.space.xxs },
  news: { flexDirection: 'row', alignItems: 'center', columnGap: p.space.xs, marginVertical: -p.space.m },
  told: { flexShrink: 1 },
  quiet: { flexDirection: 'row', flexWrap: 'wrap', columnGap: p.space.xs, marginLeft: -p.space.m },
  quietShort: { marginLeft: -p.space.s },
  link: { paddingHorizontal: p.space.m },
  linkShort: { paddingHorizontal: p.space.s },
  crew: { flexDirection: 'row', alignItems: 'center', gap: p.space.m, minHeight: p.size.touch + p.space.xs },
  words: { flex: 1, flexBasis: 'auto' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs },
  rested: { gap: p.space.m, paddingVertical: p.space.huge },
});
