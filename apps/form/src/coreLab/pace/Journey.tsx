import { useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { Body } from '../body';
import type { Direction, IntakeProps, Profile, Session } from '../contract';
import { canResume, newWorkout, sameDay, saveRecord, starter, weeklyTotal } from '../demoStore';
import { Groups } from '../groups';
import { IllustrationProvider } from '../../features/shared/illustration';
import { Intake } from '../intake';
import type { Launch } from '../launch';
import { Account } from '../Profile';
import { scheduleLabel, unmoved, type Schedule } from '../Reschedule';
import { PaceProvider, useScreenName, type Crew, type PaceApp, type Route, type Stage } from './app';
import { Coach } from './Coach';
import { EditWorkout } from './EditWorkout';
import { History } from './History';
import { Button, p, Round, Txt } from './kit';
import { paceHistory, planFor, suits, upcoming as comingUp, type PacePlan, type PaceSession } from './model';
import { MoveWorkout } from './Move';
import { Plan } from './Plan';
import { Profile as ProfilePage } from './Profile';
import { Progress } from './Progress';
import { Ready } from './Ready';
import { Recap } from './Recap';
import { Light, Skin } from './skin';
import { Settling } from './Settling';
import { Tabs, type Tab } from './Tabs';
import { paceFigures } from './Still';
import { Today } from './Today';
import { Shown, useBrowserBack, useKeyboardFocus } from './web';
import { Welcome } from './Welcome';
import { Workout } from './workout';

const morningCrew: Crew = {
  name: 'Morning Crew', note: '4 of 5 checked in',
  members: [{ name: 'Robin', done: true }, { name: 'Dana', done: true }, { name: 'Lee', done: true }, { name: 'Sam', done: true }, { name: 'You', done: false, you: true }],
};

/** The example person trains three days a week, and today is one of them. */
const sample = (now: number): Profile => {
  const today = (new Date(now).getDay() + 6) % 7;
  return { ...starter, name: 'Alex', days: starter.days.includes(today) ? starter.days : [today, (today + 2) % 7, (today + 4) % 7].sort((a, b) => a - b) };
};

/** Where a direct link starts. `at` opens a screen and `view` opens one part of it. */
function entry({ at, view }: Launch) {
  const now = Date.now();
  const fresh = at === 'welcome' || at === 'quick' || at === 'practice';
  const profile: Profile = fresh ? starter : sample(now);
  const plan = planFor(profile);
  const history = fresh ? [] : paceHistory(now);
  const slots = plan.moves.flatMap(move => move.targets.map(target => ({ moveId: move.id, reps: target.reps, kg: target.kg, split: 74 })));
  const finished = (count: number, seconds: number): PaceSession => ({
    id: `example-${now}`, plan, startedAt: now - seconds * 1000, savedAt: now, seconds, entries: slots.slice(0, count),
  });
  if (at === 'recap') history.unshift(finished(plan.total, 1174));
  if (at === 'partial') history.unshift(finished(2, 248));
  const inside = at === 'workout' || (at === 'today' && view === 'active');
  const logged = view === 'active' ? 3 : view === 'rest' || view === 'review' ? 2 : view === 'paused' ? 1 : 0;
  const active: Session | null = inside
    ? { ...newWorkout(plan, now), entries: slots.slice(0, logged), seconds: logged * 96 } : null;
  const route: Route = at === 'practice' || at === 'quick' ? 'intake' : at === 'partial' ? 'recap'
    : at === 'today' && view === 'ready' ? 'ready' : at === 'plan' && view === 'edit' ? 'edit'
      : at === 'progress' && view === 'history' ? 'history' : at;
  const path: Route[] = route === 'welcome' || route === 'today' ? [route]
    : route === 'intake' ? ['welcome', route] : route === 'edit' ? ['today', 'plan', route] : route === 'history' ? ['today', 'progress', route] : ['today', route];
  const stage: Stage | undefined = at === 'workout' && (view === 'rest' || view === 'paused' || view === 'review') ? view : undefined;
  return { fresh, profile, plan, history, active, path, stage, recap: at === 'recap' || at === 'partial' ? `example-${now}` : undefined };
}

/** The faces belong to this crew only. Another group, or none, shows its own words without them. */
const crewFor = (title: string, note: string): Crew | null => {
  if (title !== morningCrew.name) return null;
  return note === 'Group check-in goal reached' ? { ...morningCrew, note: 'Everyone has checked in', members: morningCrew.members.map(member => ({ ...member, done: true })) } : morningCrew;
};

/** How long a new screen ignores presses, in milliseconds: only as long as the second half of a double tap. */
const GUARD = 320;

/** A saved workout can go on while everything in it still suits the person. */
const resumable = (session: Session, profile: Profile) => canResume(session, profile) && session.plan.moves.every(move => suits(move.id, profile));

const tabFor: Partial<Record<Route, Tab>> = { today: 'today', plan: 'plan', ready: 'workout', coach: 'coach', progress: 'progress', history: 'progress' };

/** Pace's own walkthrough. Nothing here contacts a service, and reloading starts over. */
export function PaceJourney({ design, launch, leave }: { design: Direction; launch: Launch; leave?: () => void }) {
  const reduced = useReduceMotion();
  const [initial] = useState(() => entry(launch));
  const [profile, setProfile] = useState(initial.profile);
  const [plan, setPlan] = useState<PacePlan>(initial.plan);
  const [active, setActive] = useState<Session | null>(initial.active);
  const [history, setHistory] = useState(initial.history);
  const [path, navigate] = useState<Route[]>(initial.path);
  const [focus, setFocus] = useState<string>();
  const [recap, setRecap] = useState(initial.recap);
  const [justFinished, setJustFinished] = useState(!!initial.recap);
  const [unwell, setUnwell] = useState(false);
  const [stage, setStage] = useState<Stage>(initial.stage ?? 'set');
  const [intake, begin] = useState<IntakeProps['initialStep']>(launch.at === 'quick' ? 'review' : 'practice');
  const [fresh, setFresh] = useState(initial.fresh);
  const [group, setGroup] = useState<[string, string]>(() => initial.fresh
    ? ['Groups', 'Find a group or start your own'] : [morningCrew.name, morningCrew.note]);
  const [groupsOpened, setGroupsOpened] = useState(launch.at === 'groups');
  const [sharing, setSharing] = useState<string>();
  const [cues, setCues] = useState<Record<string, string>>({});
  const [schedule, setSchedule] = useState<Schedule>(unmoved);
  const [rescheduling, setRescheduling] = useState(false);
  const [notice, setNotice] = useState<{ route: Route; title: string; detail?: string; undo?: () => void }>();
  const saved = useRef<string | null>(null);
  // One rehearsed failure. The next attempt at the same action succeeds.
  const failing = useRef(launch.fault === 'save');
  const [now] = useState(() => Date.now());

  const route = path[path.length - 1];
  const push = (to: Route, on?: string) => { setFocus(on); navigate(old => old.at(-1) === to ? old : [...old, to]); };
  const back = () => { setFocus(undefined); navigate(old => old.length > 1 ? old.slice(0, -1) : ['today']); };
  useBrowserBack(path.length - 1, back);
  useKeyboardFocus(`${route} ${stage} ${active?.entries.length ?? 0}`, route === 'workout' ? ['set-done', 'rest-next', 'workout-save'] : []);
  const update = (next: Profile) => {
    // A new length, kit or comfort choice rebuilds today's workout. A new unit rounds its weights again, unless
    // someone has edited them. Anything else leaves the workout alone.
    const same = (['goal', 'equipment', 'experience', 'minutes', 'avoid'] as const).every(key => next[key] === profile[key])
      && (next.unit === profile.unit || JSON.stringify(plan) !== JSON.stringify(planFor(profile)));
    setProfile(next);
    if (!same) setPlan(planFor(next));
  };
  const latest = history.find(item => !item.snack && sameDay(item.savedAt, now)) ?? null;
  const record = history.find(item => item.id === recap);
  const upcoming = useMemo(() => comingUp(profile, now), [profile, now]);
  const setup = (step: IntakeProps['initialStep']) => { begin(step); push('intake'); };

  const start = (resume?: Session) => {
    if (active && resume && active.id !== resume.id) { push('conflict'); return; }
    if (resume && !resumable(resume, profile)) return;
    if (!active && !resume && !plan.total) { setup('profile'); return; }
    if (!active) {
      saved.current = null;
      setActive(resume ?? newWorkout(plan, Date.now()));
      // Doing it now settles where it was moved to.
      setSchedule(unmoved);
      setNotice(undefined);
    }
    // Behind the coach the workout is still open at its own part, and says so itself.
    if (!path.includes('workout')) setStage('set');
    navigate(['today', 'workout']);
  };
  const save = (session: Session, how?: 'unwell') => {
    if (session.id !== active?.id || saved.current === session.id) return;
    if (failing.current) { failing.current = false; return false; }
    const snacks = history.filter(item => item.snack);
    const workouts = history.filter(item => !item.snack);
    const records = saveRecord(workouts, session, Date.now());
    if (records === workouts) return;
    saved.current = session.id;
    setHistory([...records as PaceSession[], ...snacks].sort((a, b) => b.savedAt - a.savedAt));
    setActive(null);
    setRecap(session.id);
    setJustFinished(true);
    setUnwell(how === 'unwell');
    navigate(['today', 'recap']);
    haptic('success');
  };
  const reschedule = (next: Schedule) => {
    if (failing.current) { failing.current = false; return false; }
    const kept = active?.entries.length ?? 0;
    const before = schedule;
    setSchedule(next);
    setRescheduling(false);
    setNotice({
      route, title: next.day === 0 && next.period === 'any' ? 'Back on today' : `Moved to ${scheduleLabel(next, Date.now())}`,
      detail: kept ? `${kept === 1 ? 'Your logged set is' : `Your ${kept} logged sets are`} still with this workout.` : undefined,
      undo: () => { setSchedule(before); setNotice(undefined); haptic('selection'); },
    });
    haptic('success');
  };
  const crew = fresh ? null : crewFor(group[0], group[1]);
  const app: PaceApp = {
    now, profile, update, plan, setPlan, active, change: setActive, history, latest, week: weeklyTotal(history.filter(item => !item.snack), now), upcoming,
    crew, groupTitle: group[0], groupNote: crew && crew !== morningCrew ? crew.note : group[1],
    moved: schedule.day !== 0 || schedule.period !== 'any' ? scheduleLabel(schedule, now) : undefined,
    reschedule: plan.total > 0 && profile.avoid !== 'pause' && !(latest && !active) ? () => setRescheduling(true) : undefined,
    start: () => start(), save, unwell, focus, back,
    resumeSaved: !active && latest && resumable(latest, profile) ? () => start(latest) : undefined,
    go: (to, on) => {
      if (to === 'intake') { setup('profile'); return; }
      if (to === 'groups') setGroupsOpened(true);
      if (to === 'today') { setFocus(undefined); navigate(['today']); return; }
      if (to === 'workout') { start(); return; }
      if (to === 'plan' || to === 'ready' || to === 'progress') { setFocus(on); navigate(['today', to]); return; }
      if (to === 'history') { setFocus(on); navigate(['today', 'progress', 'history']); return; }
      push(to, on);
    },
    record, justFinished, openRecap: id => { setRecap(id); setJustFinished(false); setUnwell(false); push('recap'); },
    resumeRecord: record && resumable(record, profile) && sameDay(record.savedAt, now) ? () => start(record) : undefined,
    share: id => { setSharing(id); setGroupsOpened(true); push('groups'); },
    news: notice?.route === 'today' ? notice : undefined,
    cues, pickCue: (id, cue) => setCues(old => ({ ...old, [id]: cue })),
    stage: initial.stage, onStage: setStage,
    addSnack: (name, minutes) => {
      const savedAt = Date.now();
      const id = `snack-${savedAt}`;
      setHistory(old => [{ id, snack: true, savedAt, startedAt: savedAt - minutes * 60000, seconds: minutes * 60, entries: [],
        plan: { name, reason: 'A short session.', minutes, moves: [], total: 0 } }, ...old]);
      haptic('success');
      return id;
    },
    removeSnack: id => {
      setHistory(old => old.filter(item => !item.snack || item.id !== id));
      haptic('selection');
    },
  };
  const common = { design, reduced, back };
  const tab = tabFor[route];
  const fromWorkout = route === 'coach' && path.includes('workout');
  useScreenName(route === 'workout' ? { set: 'workout', rest: 'rest', paused: 'paused', review: 'review' }[stage]
    : route === 'today' && active ? 'today-in-progress' : route);

  return (
    <PaceProvider value={app}>
      <IllustrationProvider renderers={paceFigures}>
      <Light tone={route === 'workout' && active ? stage === 'rest' ? 'rest' : 'work' : 'day'} />
      <SafeAreaView style={s.page} testID="studio-pace">
        {notice?.route === route && route !== 'today' && (
          <View style={s.notice} testID="studio-notice" accessibilityLiveRegion="polite">
            <View style={s.told}>
              <Txt role="strong">{notice.title}</Txt>
              {!!notice.detail && <Txt role="detail" color={p.theme.muted}>{notice.detail}</Txt>}
            </View>
            {notice.undo && <Button kind="plain" label="Undo" onPress={notice.undo} testID="notice-undo" />}
            <Round icon="x" label="Dismiss" onPress={() => setNotice(undefined)} />
          </View>
        )}
        {route === 'welcome' && <Welcome reduced={reduced} onSignIn={() => push('account')} onStart={() => setup('practice')} onQuick={() => setup('review')} />}
        {path.includes('intake') && <Layer visible={route === 'intake'}>
          <Intake {...common} profile={profile} update={update} plan={plan} initialStep={intake}
            openBody={() => push('body')} openAccount={() => push('account')} finish={train => train ? start() : navigate(['today'])} />
        </Layer>}
        {route === 'today' && <Today />}
        {route === 'ready' && <Ready />}
        {route === 'plan' && <Plan />}
        {route === 'edit' && <EditWorkout />}
        {active && path.includes('workout') && <Layer visible={route === 'workout'}><Skin><Workout /></Skin></Layer>}
        {route === 'recap' && record && <Recap key={record.id} />}
        {route === 'progress' && <Progress />}
        {route === 'history' && <History />}
        {route === 'coach' && <Coach />}
        {groupsOpened && <Layer visible={route === 'groups'}>
          <Groups {...common} fresh={fresh} reduced={reduced || route !== 'groups'} shareId={sharing}
            onSummary={(name, note) => setGroup([name, note])} back={() => { setSharing(undefined); back(); }} />
        </Layer>}
        {route === 'profile' && <ProfilePage />}
        {route === 'body' && <Body {...common} done={back} />}
        {route === 'account' && <Account {...common} signIn={leave} visit={path.includes('welcome') && !path.includes('intake') ? () => {
          setProfile(sample(Date.now()));
          setHistory(paceHistory(Date.now()));
          setFresh(false);
          setGroup([morningCrew.name, morningCrew.note]);
          navigate(['today']);
        } : undefined} />}
        {route === 'conflict' && <View style={s.dialog}>
          <Txt role="display">You already have a workout open</Txt>
          <Txt>Finish that one first, then come back to this. Both are safe.</Txt>
          <Button label="Back to my open workout" onPress={() => start()} />
          <Button kind="plain" label="Go back" onPress={back} />
        </View>}
        {tab && !fromWorkout && <Tabs current={tab} select={to => app.go(to === 'workout' ? 'ready' : to)} />}
        {route !== 'recap' && <Settling key={route} last={GUARD} />}
        {rescheduling && (
          <MoveWorkout now={now} name={(active?.plan ?? plan).name} current={schedule}
            logged={active?.entries.length ?? 0} save={reschedule} close={() => setRescheduling(false)} />
        )}
      </SafeAreaView>
      </IllustrationProvider>
    </PaceProvider>
  );
}

function Layer({ visible, children }: { visible: boolean; children: ReactNode }) {
  return <View style={visible ? s.page : s.hidden} accessibilityElementsHidden={!visible}
    importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}><Shown.Provider value={visible}>{children}</Shown.Provider></View>;
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0, width: '100%' },
  hidden: { display: 'none' },
  dialog: { padding: p.space.xl, gap: p.space.ml, justifyContent: 'center', flex: 1 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: p.space.xs, marginHorizontal: p.space.ml, marginTop: p.space.s, paddingLeft: p.space.ml, paddingRight: p.space.xs, paddingVertical: p.space.xs, borderRadius: p.radius.l, backgroundColor: p.theme.card },
  told: { flex: 1 },
});
