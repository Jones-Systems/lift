import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { haptic } from '../../../features/shared/motion';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { dawn as studio } from '..';
import { Body } from '../../body';
import type { IntakeProps, Plan, Profile, Session } from '../../contract';
import { canResume, example, newWorkout, sameDay, saveRecord, starter } from '../../demoStore';
import { Groups } from '../../groups';
import { Intake } from '../../intake';
import type { Launch } from '../../launch';
import { Account } from '../../Profile';
import { scheduleLabel, unmoved, type Schedule as Moved } from '../../Reschedule';
import type { Tab } from '../../Tabs';
import { ahead, planFor, sampleSnacks, sampleWorkouts, weekMarks, type Slot } from './model';
import { PageRise } from './motion';
import { Coach } from './screens/Coach';
import { Edit } from './screens/Edit';
import { Finish } from './screens/Finish';
import { History } from './screens/History';
import { Plan as PlanPage } from './screens/Plan';
import { Progress } from './screens/Progress';
import { Ready } from './screens/Ready';
import { Schedule } from './screens/Schedule';
import { Settings } from './screens/Settings';
import { SnackBreak } from './screens/Snack';
import { Today } from './screens/Today';
import { Workout } from './screens/Workout';
import { QuietScene } from './QuietScene';
import { DawnProvider, screens, type CoachTopic, type DawnState, type Screen } from './state';
import { Slip } from './Slip';
import { Tabs } from './Tabs';
import { field, leaf } from './tokens';
import { MoveDay } from './today/MoveDay';
import { Button, d, Field, Leaf, Txt } from './ui';

/** Screens this design shares with others show no drawn art. */
const dawn = { ...studio, Scene: QuietScene, plain: true };
const { Welcome } = studio;
const tabs: Partial<Record<Screen, Tab>> = { today: 'today', plan: 'plan', ready: 'workout', coach: 'coach', progress: 'progress', history: 'progress' };

/** What the address asks for. Older names keep working, and a few open a state inside a screen. */
function opening(name: string) {
  const alias: Record<string, Screen> = { practice: 'intake', quick: 'intake', recap: 'finish', partial: 'finish', profile: 'settings', rest: 'workout', pause: 'workout' };
  const screen = alias[name] ?? screens.find(key => key === name) ?? 'welcome';
  return { screen, inside: name === 'rest' || name === 'pause' ? name : undefined } as const;
}

function entry(name: string) {
  const now = Date.now();
  const { screen, inside } = opening(name);
  const fresh = screen === 'welcome' || screen === 'intake';
  const profile: Profile = fresh ? starter : { ...starter, name: 'Alex' };
  const history = fresh ? [] : sampleWorkouts(now, profile);
  if (screen === 'finish') history.unshift(example(profile, now, name === 'partial'));
  const path: Screen[] = screen === 'welcome' || screen === 'today' ? [screen] : screen === 'intake' ? ['welcome', screen] : ['today', screen];
  return {
    now, fresh, profile, history, path, inside, snacks: fresh ? [] : sampleSnacks(now),
    active: screen === 'workout' ? newWorkout(planFor('a', profile), now) : null,
    focus: screen === 'finish' ? history[0].id : undefined,
  };
}

function report(screen: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.parent && window.parent !== window) {
    window.parent.postMessage({ type: 'form-preview:screen', screen }, '*');
  }
}

/** The Dawn walkthrough. It holds sample data in memory and never contacts a service. */
export function DawnJourney({ at, screen: asked, fault, leave }: Launch & { leave?: () => void }) {
  const name = asked ?? at;
  const reduced = useReduceMotion();
  const [initial] = useState(() => entry(name));
  const [profile, storeProfile] = useState(initial.profile);
  const [path, navigate] = useState<Screen[]>(initial.path);
  const [intake, begin] = useState<IntakeProps['initialStep']>(name === 'quick' ? 'review' : 'practice');
  const [active, setActive] = useState<Session | null>(initial.active);
  const [history, setHistory] = useState(initial.history);
  const [snacks, setSnacks] = useState(initial.snacks);
  const [focus, setFocus] = useState(initial.focus);
  const [topic, setTopic] = useState<CoachTopic>('open');
  const [sharing, share] = useState<string>();
  const [stopping, setStopping] = useState(false);
  const [fresh, setFresh] = useState(initial.fresh);
  const [group, setGroup] = useState(() => initial.fresh
    ? { title: 'Groups', update: 'Find a group or start your own' } : { title: 'Morning Crew', update: '4 of 5 group check-ins' });
  const [groupsOpened, setOpened] = useState(name === 'groups');
  const [edits, setEdits] = useState<Record<Slot, Plan>>({});
  const [editing, setEditing] = useState<Slot>('a');
  const [cues, setCues] = useState<Record<string, string>>({});
  const [moved, setMoved] = useState<Moved>(unmoved);
  const [moving, setMoving] = useState(false);
  /** The person's own edits for each length and kind of workout, so they are there again on the way back. */
  const shelf = useRef<Record<string, Record<Slot, Plan>>>({});
  /** What the person was going easy on before a pause. */
  const eased = useRef<Profile['avoid']>('none');
  const [said, say] = useState<{ id: number; text: string; detail?: string; undo(): void }>();
  const saved = useRef<string | null>(null);
  // One rehearsed failure. The next attempt at the same action succeeds.
  const failing = useRef(fault === 'save');
  const route = path[path.length - 1];
  const now = Date.now();

  useEffect(() => { report(route === initial.path.at(-1) && initial.inside ? initial.inside : route); }, [route, initial]);

  const push = (to: Screen) => navigate(old => old.at(-1) === to ? old : [...old, to]);
  const back = () => navigate(old => old.length > 1 ? old.slice(0, -1) : ['today']);
  const root = (to: Screen) => navigate(to === 'today' ? ['today'] : ['today', to]);
  const tell = (text: string, undo: () => void, detail?: string) => say(old => ({ id: (old?.id ?? 0) + 1, text, detail, undo }));
  const hush = () => say(undefined);
  const setProfile = (next: Profile, quiet = false) => {
    // New time, equipment, comfort or goal means new workouts, so earlier edits no longer fit. Weights keep in either unit.
    const kind = (of: Profile) => [of.minutes, of.equipment, of.avoid, of.goal, of.experience].join();
    const same = kind(next) === kind(profile);
    if (next.avoid === 'pause' && profile.avoid !== 'pause') eased.current = profile.avoid;
    const before = profile, kept = edits;
    const undo = () => { storeProfile(before); setEdits(kept); };
    hush();
    storeProfile(next);
    if (!same) {
      shelf.current[kind(profile)] = kept;
      setEdits(shelf.current[kind(next)] ?? {});
      if (!quiet && Object.keys(kept).length) tell('New workouts for your new choice. Your changes are kept with the old ones.', undo);
    }
    return undo;
  };
  const resumeTraining = () => {
    const undo = setProfile({ ...profile, avoid: eased.current }, true);
    tell(eased.current === 'none' ? 'Welcome back. Your workouts are here again.' : `Welcome back. Still going easy on your ${eased.current}.`, undo);
  };
  const day = new Date(now).toDateString();
  const coming = useMemo(() => ahead(profile, edits, new Date(day).getTime(), 14, moved.day), [profile, edits, day, moved.day]);
  const plans = useMemo<Record<Slot, Plan>>(() => ({
    ...Object.fromEntries(coming.map(item => [item.slot, item.plan])), a: edits.a ?? planFor('a', profile),
  }), [coming, edits, profile]);
  const week = useMemo(() => weekMarks(profile, history, snacks, new Date(day).getTime() + 1, moved.day), [profile, history, snacks, day, moved.day]);
  // Changing the training days can take away the day that was being edited.
  const slot = plans[editing] ? editing : 'a';
  const latest = history.find(item => sameDay(item.savedAt!, now)) ?? null;
  const setup = (step: IntakeProps['initialStep']) => { begin(step); push('intake'); };

  const save = (session: Session, calm = false) => {
    if (session.id !== active?.id || saved.current === session.id) return;
    if (failing.current) { failing.current = false; return false; }
    const records = saveRecord(history, session, Date.now());
    if (records === history) return;
    saved.current = session.id;
    setHistory(records);
    setActive(null);
    setFocus(session.id);
    if (calm) tell('Workout saved.', () => {
      saved.current = null;
      setHistory(history);
      setStopping(false);
      setActive(session);
      navigate(['today', 'workout']);
    });
    navigate(['today', 'finish']);
    haptic('success');
  };
  const start = (resume?: Session) => {
    if (active && resume && active.id !== resume.id) { push('conflict'); return; }
    if (resume && !canResume(resume, profile)) return;
    if (!active && !resume && !plans.a.total) { push('settings'); return; }
    saved.current = null;
    setStopping(false);
    // A workout that was moved and is done now after all is no longer waiting on another day.
    if (!active && !resume) setMoved(unmoved);
    setActive(active ?? resume ?? newWorkout(plans.a, Date.now()));
    root('workout');
  };
  const stop = () => {
    if (!active) { root('today'); return; }
    setStopping(true);
    if (active.entries.length) {
      const { pending: _draft, ...record } = active;
      // When nothing could be written, the save page keeps every set and offers the same action again.
      if (save(record, true) === false) root('workout');
      return;
    }
    const before = active;
    setActive(null);
    root('today');
    tell('Workout ended. Take the rest you need.', () => { setActive(before); setStopping(false); });
  };
  const reschedule = (next: Moved) => {
    if (failing.current) { failing.current = false; return false; }
    // The open workout is untouched. Its logged sets move with it.
    const kept = active?.entries.length ?? 0;
    setMoved(next);
    setMoving(false);
    const before = moved;
    tell(next.day === 0 && next.period === 'any' ? 'Back on today' : `Moved to ${scheduleLabel(next, Date.now())}`, () => setMoved(before),
      kept ? `${kept === 1 ? '1 logged set' : `${kept} logged sets`} kept with this workout.` : undefined);
    haptic('success');
  };

  const state: DawnState = {
    design: dawn, reduced, now, profile, setProfile, resumeTraining, tell, hush, plan: plans.a, plans,
    setPlan: (slot, plan) => setEdits(old => ({ ...old, [slot]: plan })),
    resetPlan: slot => setEdits(({ [slot]: _gone, ...rest }) => rest), edited: which => which ? !!edits[which] : Object.keys(edits).length > 0,
    editing: slot, editingDate: coming.find(item => item.slot === slot)?.date, coming, upcoming: coming.slice(0, moved.day ? 5 : 4), week, active, setActive, stopping, carryOn: () => setStopping(false), history, latest, snacks, addSnack: snack => setSnacks(old => [snack, ...old]), removeSnack: id => setSnacks(old => old.filter(snack => snack.id !== id)),
    group, schedule: moved, scheduleText: moved.day !== 0 || moved.period !== 'any' ? scheduleLabel(moved, now) : undefined,
    reschedule: plans.a.total > 0 && !(latest && !active) ? () => setMoving(true) : undefined,
    focus, topic, cues, pickCue: (id, cue) => setCues(old => ({ ...old, [id]: cue })), report, save: session => save(session),
    resumable: session => canResume(session, profile),
    go: {
      back, today: () => root('today'), plan: () => root('plan'), progress: () => root('progress'), settings: () => push('settings'),
      schedule: () => push('schedule'), snack: () => push('snack'), account: () => push('account'), body: () => push('body'),
      setup: () => setup('profile'), ready: () => root('ready'), start, stop,
      groups: id => { setOpened(true); share(id); push('groups'); },
      edit: (which = 'a') => { setEditing(which); push('edit'); },
      coach: (next = 'open') => { setTopic(next); push('coach'); },
      history: id => { setFocus(id); navigate(['today', 'progress', 'history']); },
      finish: id => { if (id !== latest?.id) setStopping(false); setFocus(id); push('finish'); },
    },
  };
  const shared = { design: dawn, reduced, back };
  const warmth = active ? active.entries.length / Math.max(1, active.plan.total) : latest || route === 'finish' ? 1 : 0;
  const inWorkout = path.includes('workout');
  const tab = route === 'coach' && inWorkout ? undefined : tabs[route];
  const select = (to: Tab) => {
    if (to === 'coach') setTopic('open');
    if (to === 'workout') { if (active) start(); else root('ready'); }
    else root(to);
  };
  const page: Partial<Record<Screen, ReactNode>> = {
    welcome: <Welcome reduced={reduced} onSignIn={() => push('account')} onStart={() => setup('practice')} onQuick={() => setup('review')} />,
    today: <Today />, plan: <PlanPage />, ready: <Ready />, progress: <Progress />, history: <History key={focus} />, edit: <Edit />,
    finish: <Finish key={focus} />, settings: <Settings />, schedule: <Schedule />, snack: <SnackBreak />, coach: <Coach key={topic} />,
    body: <Paper><Body {...shared} done={back} /></Paper>,
    account: <Paper><Account {...shared} signIn={leave} visit={path.includes('welcome') && !path.includes('intake') ? () => {
      setProfile({ ...starter, name: 'Alex' });
      setHistory(sampleWorkouts(Date.now(), { ...starter, name: 'Alex' }));
      setSnacks(sampleSnacks(Date.now()));
      setFresh(false);
      setGroup({ title: 'Morning Crew', update: '4 of 5 group check-ins' });
      root('today');
    } : undefined} /></Paper>,
    conflict: (
      <View style={s.dialog}>
        <Txt role="big" header>A workout is already open.</Txt>
        <Txt>Finish the one you’re in before picking up an earlier one. Both are still here.</Txt>
        <Button label="Resume current workout" onPress={() => start()} />
        <Button kind="plain" label="Go back" onPress={back} />
      </View>
    ),
  };

  return (
    <DawnProvider value={state}>
      <SafeAreaView style={s.page} testID="studio-dawn">
        <Field level={warmth} />
        {path.includes('intake') && <Layer paper visible={route === 'intake'}>
          <Intake {...shared} profile={profile} update={setProfile} plan={plans.a} initialStep={intake}
            openBody={() => push('body')} openAccount={() => push('account')} finish={train => train ? start() : root('today')} />
        </Layer>}
        {active && inWorkout && <Layer visible={route === 'workout'}><Workout key={active.id} open={active.id === initial.active?.id ? initial.inside : undefined} /></Layer>}
        {groupsOpened && <Layer paper visible={route === 'groups'}>
          <Groups {...shared} fresh={fresh} reduced={reduced || route !== 'groups'} shareId={sharing}
            onSummary={(title, update) => setGroup({ title, update })} back={() => { share(undefined); back(); }} />
        </Layer>}
        {page[route] && <PageRise key={route}>{page[route]}</PageRise>}
        {said && <Slip key={said.id} text={said.text} detail={said.detail} undo={() => { said.undo(); hush(); }} close={hush} />}
        {tab && <Tabs current={tab} select={select} />}
        {moving && <MoveDay save={reschedule} close={() => setMoving(false)} />}
      </SafeAreaView>
    </DawnProvider>
  );
}

/** Screens shared with other designs are written for a light page. */
function Paper({ children }: { children: ReactNode }) { return <Leaf style={s.paper}>{children}</Leaf>; }

function Layer({ visible, paper, children }: { visible: boolean; paper?: boolean; children: ReactNode }) {
  return <View style={[visible ? s.fill : s.hidden, paper && s.sheet]} accessibilityElementsHidden={!visible}
    importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}>{children}</View>;
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0, width: '100%', backgroundColor: field.cool.deep },
  paper: { flex: 1, minHeight: 0, borderRadius: 0 },
  sheet: { backgroundColor: leaf.back },
  fill: { flex: 1, minHeight: 0 },
  hidden: { display: 'none' },
  dialog: { flex: 1, justifyContent: 'center', padding: d.gap.xxl, gap: d.gap.lg },
});
