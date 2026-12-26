import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { haptic } from '../../../features/shared/motion';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { dawn } from '..';
import { Body } from '../../body';
import type { IntakeProps, Plan, Profile, Session } from '../../contract';
import { canResume, example, newWorkout, sameDay, sampleHistory, saveRecord, starter } from '../../demoStore';
import { Groups } from '../../groups';
import { Intake } from '../../intake';
import { Notice } from '../../kit';
import type { Launch } from '../../launch';
import { Account } from '../../Profile';
import { Reschedule, scheduleLabel, unmoved, type Schedule as Moved } from '../../Reschedule';
import type { Tab } from '../../Tabs';
import { ahead, planFor, sampleSnacks, weekMarks, type Slot, type Snack } from './model';
import { PageRise } from './motion';
import { Liftoff } from './plan/Liftoff';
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
import { DawnProvider, screens, type CoachTopic, type DawnState, type Screen } from './state';
import { Tabs } from './Tabs';
import { Button, d, theme, Txt } from './ui';

const { Welcome } = dawn;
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
  const history = fresh ? [] : sampleHistory(now);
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
  const [fresh, setFresh] = useState(initial.fresh);
  const [group, setGroup] = useState(() => initial.fresh
    ? { title: 'Groups', update: 'Find a group or start your own' } : { title: 'Morning Crew', update: '4 of 5 group check-ins' });
  const [groupsOpened, setOpened] = useState(name === 'groups');
  const [edits, setEdits] = useState<Partial<Record<Slot, Plan>>>({});
  const [editing, setEditing] = useState<Slot>('a');
  const [cues, setCues] = useState<Record<string, string>>({});
  const [moved, setMoved] = useState<Moved>(unmoved);
  const [moving, setMoving] = useState(false);
  const [notice, setNotice] = useState<{ route: Screen; title: string; detail?: string }>();
  const saved = useRef<string | null>(null);
  // One rehearsed failure. The next attempt at the same action succeeds.
  const failing = useRef(fault === 'save');
  const route = path[path.length - 1];
  const now = Date.now();

  useEffect(() => { report(route === initial.path.at(-1) && initial.inside ? initial.inside : route); }, [route, initial]);

  const push = (to: Screen) => navigate(old => old.at(-1) === to ? old : [...old, to]);
  const back = () => navigate(old => old.length > 1 ? old.slice(0, -1) : ['today']);
  const root = (to: Screen) => navigate(to === 'today' ? ['today'] : ['today', to]);
  const setProfile = (next: Profile) => {
    // New time, equipment, comfort or goal means new workouts, so earlier edits no longer fit.
    const same = (['minutes', 'equipment', 'avoid', 'goal', 'experience', 'unit'] as const).every(key => next[key] === profile[key]);
    if (!same) setEdits({});
    storeProfile(next);
  };
  const plans = useMemo(() => ({
    a: edits.a ?? planFor('a', profile), b: edits.b ?? planFor('b', profile), c: edits.c ?? planFor('c', profile),
  }), [edits, profile]);
  const day = new Date(now).toDateString();
  const upcoming = useMemo(() => ahead(profile, plans, new Date(day).getTime()), [profile, plans, day]);
  const week = useMemo(() => weekMarks(profile, history, snacks, new Date(day).getTime() + 1), [profile, history, snacks, day]);
  const latest = history.find(item => sameDay(item.savedAt!, now)) ?? null;
  const setup = (step: IntakeProps['initialStep']) => { begin(step); push('intake'); };

  const save = (session: Session) => {
    if (session.id !== active?.id || saved.current === session.id) return;
    if (failing.current) { failing.current = false; return false; }
    const records = saveRecord(history, session, Date.now());
    if (records === history) return;
    saved.current = session.id;
    setHistory(records);
    setActive(null);
    setFocus(session.id);
    navigate(['today', 'finish']);
    haptic('success');
  };
  const start = (resume?: Session) => {
    if (active && resume && active.id !== resume.id) { push('conflict'); return; }
    if (resume && !canResume(resume, profile)) return;
    if (!active && !resume && !plans.a.total) { push('settings'); return; }
    saved.current = null;
    setActive(active ?? resume ?? newWorkout(plans.a, Date.now()));
    root('workout');
  };
  const reschedule = (next: Moved) => {
    if (failing.current) { failing.current = false; return false; }
    // The open workout is untouched. Its logged sets move with it.
    const kept = active?.entries.length ?? 0;
    setMoved(next);
    setMoving(false);
    setNotice({
      route, title: next.day === 0 && next.period === 'any' ? 'Back on today' : `Moved to ${scheduleLabel(next, Date.now())}`,
      detail: kept ? `${kept === 1 ? '1 logged set' : `${kept} logged sets`} kept with this workout.` : undefined,
    });
    haptic('success');
  };

  const state: DawnState = {
    design: dawn, reduced, now, profile, setProfile, plan: plans.a, plans,
    setPlan: (slot, plan) => setEdits(old => ({ ...old, [slot]: plan })),
    resetPlan: slot => setEdits(({ [slot]: _gone, ...rest }) => rest), edited: slot => !!edits[slot], editing,
    upcoming, week, active, setActive, history, latest, snacks, addSnack: snack => setSnacks(old => [snack, ...old]),
    group, schedule: moved, scheduleText: moved.day !== 0 || moved.period !== 'any' ? scheduleLabel(moved, now) : undefined,
    reschedule: plans.a.total > 0 && !(latest && !active) ? () => setMoving(true) : undefined,
    focus, topic, cues, pickCue: (id, cue) => setCues(old => ({ ...old, [id]: cue })), report, save,
    resumable: session => canResume(session, profile),
    go: {
      back, today: () => root('today'), plan: () => root('plan'), progress: () => root('progress'), settings: () => push('settings'),
      schedule: () => push('schedule'), snack: () => push('snack'), account: () => push('account'), body: () => push('body'),
      setup: () => setup('practice'), ready: () => root('ready'), start,
      groups: id => { setOpened(true); share(id); push('groups'); },
      edit: (slot = 'a') => { setEditing(slot); push('edit'); },
      coach: (next = 'open') => { setTopic(next); push('coach'); },
      history: id => { setFocus(id); navigate(['today', 'progress', 'history']); },
      finish: id => { setFocus(id); push('finish'); },
    },
  };
  const shared = { design: dawn, reduced, back };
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
    body: <Body {...shared} done={back} />,
    account: <Account {...shared} signIn={leave} visit={path.includes('welcome') && !path.includes('intake') ? () => {
      setProfile({ ...starter, name: 'Alex' });
      setHistory(sampleHistory(Date.now()));
      setSnacks(sampleSnacks(Date.now()));
      setFresh(false);
      setGroup({ title: 'Morning Crew', update: '4 of 5 group check-ins' });
      root('today');
    } : undefined} />,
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
        {notice?.route === route && (
          <View style={s.notice}><Notice theme={theme} testID="studio-notice" title={notice.title} detail={notice.detail} onClose={() => setNotice(undefined)} /></View>
        )}
        {path.includes('intake') && <Layer visible={route === 'intake'}>
          <Intake {...shared} profile={profile} update={setProfile} plan={plans.a} initialStep={intake}
            openBody={() => push('body')} openAccount={() => push('account')} finish={train => train ? start() : root('today')} />
        </Layer>}
        {active && inWorkout && <Layer visible={route === 'workout'}><Workout key={active.id} open={active.id === initial.active?.id ? initial.inside : undefined} /></Layer>}
        {groupsOpened && <Layer visible={route === 'groups'}>
          <Groups {...shared} fresh={fresh} reduced={reduced || route !== 'groups'} shareId={sharing}
            onSummary={(title, update) => setGroup({ title, update })} back={() => { share(undefined); back(); }} />
        </Layer>}
        {page[route] && <PageRise key={route}>{page[route]}</PageRise>}
        {tab && <Tabs current={tab} select={select} />}
        <Liftoff />
        {moving && <Reschedule theme={theme} now={now} name={(active?.plan ?? plans.a).name} current={moved}
          logged={active?.entries.length ?? 0} save={reschedule} close={() => setMoving(false)} />}
      </SafeAreaView>
    </DawnProvider>
  );
}

function Layer({ visible, children }: { visible: boolean; children: ReactNode }) {
  return <View style={visible ? s.fill : s.hidden} accessibilityElementsHidden={!visible}
    importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}>{children}</View>;
}

const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0, width: '100%', backgroundColor: theme.paper },
  fill: { flex: 1, minHeight: 0 },
  hidden: { display: 'none' },
  dialog: { flex: 1, justifyContent: 'center', padding: d.gap.xxl, gap: d.gap.lg },
  notice: { paddingHorizontal: d.gap.lg, paddingTop: d.gap.sm },
});
