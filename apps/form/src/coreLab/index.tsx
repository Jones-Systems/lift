import { tokens as v3 } from '../features/shared/editions.tokens';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MotionProvider, useReduceMotion } from '../features/shared/motionProvider';
import { IllustrationProvider } from '../features/shared/illustration';
import { haptic } from '../features/shared/motion';
import { AthleteEdition, studioAthlete } from './athlete';
import { moveFor } from './athlete3d/moves';
import { warmAthlete } from './athlete3d/Turntable';
import { dawn } from './dawn';
import { pace } from './pace';
import { grove } from './grove';
import { Intake } from './intake';
import { Progress } from './progress';
import { Coach } from './coach';
import { Groups } from './groups';
import { Workout } from './training';
import { Body } from './body';
import { Tabs, type Tab } from './Tabs';
import { Account, ProfilePage } from './Profile';
import { Plan } from './Plan';
import { reportScreen } from './previewScreen';
import { Ready } from './Ready';
import { WorkoutEditor } from './editor';
import { inPlaceOf, isValid, planKey, sameMoves, withMoves } from './editor/model';
import { Action, Notice, Type } from './kit';
import { count } from './moveText';
import { StudioOptions } from './options';
import { Reschedule, scheduleLabel, unmoved, type Schedule } from './Reschedule';
import type { Launch, Visit } from './launch';
export { launchOptions, type Visit } from './launch';
import type { Edition, IntakeProps, Move, Profile, Session } from './contract';
import {
  canResume, example, insightFor, makePlan, newWorkout, sameDay, sampleHistory, sampleWeighIns, saveRecord, starter, weeklyTotal,
} from './demoStore';

const directions = { dawn, pace, grove };
const renderers = [studioAthlete];
type Route = Tab | 'welcome' | 'intake' | 'ready' | 'edit' | 'recap' | 'groups' | 'profile' | 'account' | 'body' | 'conflict';
/** Editions that name the workout before it starts and let its exercises be edited. Add one here to give it the same pages. */
const asksFirst: readonly Edition[] = ['grove'];
const screens: Record<Route, string> = {
  welcome: 'Welcome', intake: 'Setup', today: 'Today', plan: 'Plan', ready: 'Ready', edit: 'Edit workout', workout: 'Workout', recap: 'Recap',
  progress: 'Progress', coach: 'Coach', groups: 'Groups', profile: 'Profile', account: 'Account', body: 'Body proportions',
  conflict: 'A workout is already open',
};

export function CoreLab({ launch, leave }: { launch: Launch; leave?: () => void }) {
  return (
    <MotionProvider reduceMotion={launch.still ? true : undefined}>
      <StudioOptions.Provider value={{ mode: launch.mode ?? 'basic' }}>
        <AthleteEdition.Provider value={launch.edition}>
          <IllustrationProvider renderers={renderers}>
            <Journey key={launch.edition + launch.at} {...launch} leave={leave} />
          </IllustrationProvider>
        </AthleteEdition.Provider>
      </StudioOptions.Provider>
    </MotionProvider>
  );
}

/** A workout opened part of the way through, to look at its rest or its finish. */
function midway(profile: Profile, now: number, at: 'rest' | 'finish'): Session {
  const { savedAt: _saved, ...session } = example(profile, now, false);
  return { ...session, id: `workout-${now}`, entries: at === 'rest' ? session.entries.slice(0, 1) : session.entries, seconds: at === 'rest' ? 48 : session.seconds };
}

function entry(at: Visit) {
  const now = Date.now();
  const fresh = at === 'welcome' || at === 'quick' || at === 'practice';
  const profile = fresh ? starter : { ...starter, name: 'Alex' };
  const history = fresh ? [] : sampleHistory(now);
  const saved = at === 'recap' || at === 'partial';
  if (saved) history.unshift(example(profile, now, at === 'partial'));
  const route: Route = at === 'practice' || at === 'quick' ? 'intake' : at === 'partial' ? 'recap' : at === 'rest' || at === 'finish' ? 'workout' : at;
  const path: Route[] = route === 'welcome' || route === 'today' ? [route]
    : route === 'intake' ? ['welcome', route] : ['today', route];
  return {
    fresh, profile, path, history, active: at === 'workout' ? newWorkout(makePlan(profile), now) : at === 'rest' || at === 'finish' ? midway(profile, now, at) : null,
    recap: saved ? history[0].id : undefined,
    weighIns: fresh ? [] : sampleWeighIns(now),
  };
}

// The preview never contacts an account service. Only an explicit exit opens FormRuntime.
function Journey({ edition, at, fault, leave }: Launch & { leave?: () => void }) {
  const design = directions[edition];
  const { theme, Welcome, Today, Recap } = design;
  const reduced = useReduceMotion();
  const [initial] = useState(() => entry(at));
  const [profile, update] = useState<Profile>(initial.profile);
  const [path, navigate] = useState(initial.path);
  const [intake, openAt] = useState<IntakeProps['initialStep']>(at === 'quick' ? 'review' : 'practice');
  const [active, change] = useState<Session | null>(initial.active);
  const [history, setHistory] = useState(initial.history);
  const [recap, setRecap] = useState(initial.recap);
  const [sharing, share] = useState<string>();
  const [fresh, setFresh] = useState(initial.fresh);
  const [group, setGroup] = useState(() => initial.fresh
    ? ['Groups', 'Find a group or start your own'] : ['Morning Crew', '4 of 5 group check-ins']);
  const [groupsOpened, setOpened] = useState(at === 'groups');
  const saved = useRef<string | null>(null);
  // One rehearsed failure. The next attempt at the same action succeeds.
  const failing = useRef(fault === 'save');
  const [cues, setCues] = useState<Record<string, string>>({});
  const [schedule, setSchedule] = useState<Schedule>(unmoved);
  const [rescheduling, setRescheduling] = useState(false);
  const [notice, setNotice] = useState<{ route: Route; title: string; detail?: string; undo?(): void }>();
  const [workoutFocus, setWorkoutFocus] = useState<string>();
  const [settling, settle] = useState(false);
  useEffect(() => {
    if (!settling) return undefined;
    const timer = setTimeout(() => settle(false), 450);
    return () => clearTimeout(timer);
  }, [settling]);
  const route = path[path.length - 1];
  useEffect(() => {
    const step = path.includes('intake') && intake;
    reportScreen(route !== 'intake' ? screens[route] : step === 'profile' ? 'Training settings' : step === 'week' ? 'Weekly schedule' : screens.intake);
    // An edit can be undone while its page is showing.
    setNotice(old => old?.undo && old.route !== route ? undefined : old);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);
  const push = (to: Route) => navigate(old => old.at(-1) === to ? old : [...old, to]);
  const back = () => navigate(old => old.length > 1 ? old.slice(0, -1) : ['today']);
  const go = (to: Tab | 'ready') => navigate(to === 'today' ? ['today'] : ['today', to]);
  // Edited workouts, each kept with the settings that planned it. Other settings show another workout and lose nothing.
  const [edits, setEdits] = useState<Record<string, Move[] | undefined>>({});
  const planFor = (settings: Profile) => {
    const planned = makePlan(settings), edited = edits[planKey(settings)];
    return edited ? withMoves(planned, edited) : planned;
  };
  const original = useMemo(() => makePlan(profile), [profile]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const plan = useMemo(() => planFor(profile), [edits, profile]);
  // The figure is ready before the first set opens.
  useEffect(() => {
    if (route === 'ready') warmAthlete(plan.moves.flatMap(move => moveFor(move.movement, false) ?? []));
  }, [plan, route]);
  const own = asksFirst.includes(edition);
  // What has greeted already. A page welcomes once, and Today again when the week has grown.
  const met = useRef<{ plan?: boolean; week?: number }>({});
  const keep = (moves: Move[], on: Route, title: string) => {
    if (active || !isValid(moves) || sameMoves(moves, plan.moves)) return;
    const key = planKey(profile), before = edits[key];
    setEdits(old => ({ ...old, [key]: sameMoves(moves, original.moves) ? undefined : moves }));
    haptic('success');
    // The Ready page lists the change itself and keeps its room for that.
    if (on === 'ready') return;
    const { total, minutes } = withMoves(original, moves);
    setNotice({
      route: on, title, detail: `${count(moves.length, 'exercise')}, ${count(total, 'set')}, ${minutes} min`,
      undo: () => { setEdits(old => ({ ...old, [key]: before })); setNotice(undefined); },
    });
  };
  const now = Date.now();
  const week = weeklyTotal(history, now);
  useEffect(() => {
    if (route === 'today') met.current.week = week;
    if (route === 'plan') met.current.plan = true;
  }, [route, week]);
  const latest = history.find(r => sameDay(r.savedAt!, now)) ?? null;
  const record = history.find(r => r.id === recap);
  const openRecap = (id: string) => { setRecap(id); push('recap'); };
  const setup = (step: IntakeProps['initialStep']) => { openAt(step); push('intake'); };
  const groups = (id?: string) => { setOpened(true); share(id); push('groups'); };
  const save = (session: Session) => {
    if (session.id !== active?.id || saved.current === session.id) return;
    if (failing.current) {
      failing.current = false;
      return false;
    }
    const records = saveRecord(history, session, Date.now());
    if (records === history) return;
    saved.current = session.id;
    setHistory(records);
    change(null);
    setRecap(session.id);
    navigate(['today', 'recap']);
    haptic('success');
  };
  const start = (resume?: Session) => {
    if (active && resume && active.id !== resume.id) { push('conflict'); return; }
    if (resume && !canResume(resume, profile)) return;
    if (!active && !resume && !plan.total) { setup('profile'); return; }
    if (!active && !resume && own) { push('ready'); return; }
    begin(resume);
  };
  const begin = (resume?: Session) => {
    saved.current = null;
    change(active ?? resume ?? newWorkout(plan, Date.now()));
    go('workout');
  };
  // From a page that has just named and listed the workout: Ready, or the end of the setup.
  const startNow = () => { settle(true); begin(); };
  const tab = (to: Tab) => {
    setWorkoutFocus(undefined);
    if (to !== 'workout') go(to);
    else if (!active && plan.total && own) go('ready');
    else start();
  };
  const moved = schedule.day !== 0 || schedule.period !== 'any';
  const reschedule = (next: Schedule) => {
    if (failing.current) {
      failing.current = false;
      return false;
    }
    // The open workout is untouched. Its logged sets move with it.
    const kept = active?.entries.length ?? 0;
    setSchedule(next);
    setRescheduling(false);
    setNotice({
      route, title: next.day === 0 && next.period === 'any' ? 'Back on today' : `Moved to ${scheduleLabel(next, Date.now())}`,
      detail: kept ? `${kept === 1 ? '1 logged set' : `${kept} logged sets`} kept with this workout.` : undefined,
    });
    haptic('success');
  };
  const canReschedule = plan.total > 0 && profile.avoid !== 'pause' && !(latest && !active);
  const shared = { design, reduced, back };
  const openAccount = () => push('account');
  const edit = () => setup('profile');
  const editWorkout = own && !active && plan.total ? () => push('edit') : undefined;
  const openSchedule = own ? () => setup('week') : undefined;
  const openBody = () => push('body');
  const currentTab = route === 'today' || route === 'plan' || route === 'coach' || route === 'progress' ? route
    : route === 'ready' ? 'workout' : null;
  const workoutCoach = route === 'coach' && path.includes('workout');

  return (
    <SafeAreaView style={[s.page, { backgroundColor: theme.paper }, edition === 'grove' && Platform.OS === 'web' && s.framed]} testID={'studio-' + edition}>
      {notice?.route === route && (
        <View style={s.notice}>
          <Notice theme={theme} testID="studio-notice" title={notice.title} detail={notice.detail} onClose={() => setNotice(undefined)}>
            {notice.undo && <View style={s.undo}><Action theme={theme} kind="quiet" label="Undo" onPress={notice.undo} /></View>}
          </Notice>
        </View>
      )}
      {route === 'welcome' && <Welcome reduced={reduced} onSignIn={openAccount}
        onStart={() => setup('practice')} onQuick={() => setup('review')} />}
      {path.includes('intake') && <Layer visible={route === 'intake'}>
        <Intake {...shared} profile={profile} update={update} plan={plan} initialStep={intake}
          openBody={openBody} openAccount={openAccount} finish={train => !train ? go('today') : own && !active && plan.total ? startNow() : start()} />
      </Layer>}
      {route === 'today' && <Today profile={profile} reduced={reduced} plan={plan} active={active} latest={latest}
        week={week} groupTitle={group[0]} groupUpdate={group[1]} onStart={() => start()} onChange={edit} onEdit={editWorkout}
        greeting={met.current.week !== week}
        onPlan={() => go('plan')} onGroups={() => groups()} onProgress={() => go('progress')}
        onResumeSaved={!active && latest && canResume(latest, profile) ? () => start(latest) : undefined}
        onProfile={() => push('profile')} onRecap={() => latest && openRecap(latest.id)}
        schedule={moved ? scheduleLabel(schedule, now) : undefined}
        onReschedule={canReschedule ? () => setRescheduling(true) : undefined} />}
      {route === 'plan' && <Plan {...shared} profile={profile} plan={active?.plan ?? plan} active={!!active}
        edit={edit} start={() => start()} setDuration={minutes => update({ ...profile, minutes })}
        own={own ? {
          edited: !active && plan !== original && !sameMoves(plan.moves, original.moves), edit: editWorkout, schedule: () => setup('week'), greeting: !met.current.plan,
          change: (old, next) => keep(plan.moves.map(move => move.id === old.id ? inPlaceOf(old, next) : move), 'plan', `${old.name} is now ${next.name}`),
        } : undefined} />}
      {route === 'ready' && <Ready {...shared} profile={profile} plan={plan} edited={!sameMoves(plan.moves, original.moves)}
        edit={editWorkout} start={startNow} />}
      {route === 'edit' && <WorkoutEditor {...shared} profile={profile} plan={plan} original={original}
        save={moves => { keep(moves, path.at(-2) ?? 'today', 'Workout updated'); back(); }} />}
      {active && path.includes('workout') && <Layer visible={route === 'workout'} quiet={settling}>
        <Workout {...shared} profile={profile} session={active} history={history} change={change} save={save}
          setUnit={unit => update(current => ({ ...current, unit }))}
          cues={cues} pickCue={(id, cue) => setCues(old => ({ ...old, [id]: cue }))}
          openCoach={() => push('coach')} startResting={at === 'rest'} />
      </Layer>}
      {route === 'recap' && record && <Recap profile={profile} reduced={reduced} session={record}
        insight={insightFor(record, history, profile)} week={weeklyTotal(history, record.savedAt!)} onResume={canResume(record, profile) ? () => start(record) : undefined}
        onShare={() => groups(record.id)} onDone={back}
        onWorkout={() => { setWorkoutFocus(record.id); go('progress'); }}
        onWeek={() => { setWorkoutFocus(undefined); go('progress'); }} />}
      {route === 'progress' && <Progress key={workoutFocus ?? 'overview'} {...shared} profile={profile} plan={plan} history={history}
        weighIns={initial.weighIns} focus={workoutFocus} start={() => start()} openRecap={openRecap} />}
      {route === 'coach' && <Coach {...shared} profile={profile} update={update} plan={active?.plan ?? plan} planFor={planFor} active={!!active} />}
      {groupsOpened && <Layer visible={route === 'groups'}>
        <Groups {...shared} fresh={fresh} reduced={reduced || route !== 'groups'} shareId={sharing} onSummary={(name, note) => setGroup([name, note])}
          back={() => { share(undefined); back(); }} />
      </Layer>}
      {route === 'profile' && <ProfilePage {...shared} profile={profile} groups={() => groups()} account={openAccount}
        active={!!active} edit={edit} schedule={openSchedule} body={openBody} replay={() => setup('practice')} />}
      {route === 'body' && <Body {...shared} done={back} />}
      {route === 'account' && <Account {...shared} signIn={leave} visit={path.includes('welcome') && !path.includes('intake')
        ? () => {
          update({ ...starter, name: 'Alex' });
          setHistory(sampleHistory(Date.now()));
          setFresh(false);
          setGroup(['Morning Crew', '4 of 5 group check-ins']);
          go('today');
        } : undefined} />}
      {route === 'conflict' && <View style={s.dialog}>
        <Type theme={theme} role="title">A workout is already open.</Type>
        <Type theme={theme}>Finish your current workout before resuming an earlier one. Both are still here.</Type>
        <Action theme={theme} label="Resume current workout" onPress={() => start()} />
        <Action theme={theme} kind="quiet" label="Go back" onPress={back} />
      </View>}
      {currentTab && !workoutCoach && <Tabs current={currentTab} theme={theme} select={tab} />}
      {rescheduling && (
        <Reschedule theme={theme} now={now} name={(active?.plan ?? plan).name} current={schedule}
          logged={active?.entries.length ?? 0} save={reschedule} close={() => setRescheduling(false)} />
      )}
    </SafeAreaView>
  );
}

/** `quiet` lets the rest of a burst of taps pass by, so a double tap on Start cannot also confirm the first set. */
function Layer({ visible, quiet, children }: { visible: boolean; quiet?: boolean; children: ReactNode }) {
  return <View style={visible ? s.page : s.hidden} pointerEvents={quiet ? 'none' : 'auto'} accessibilityElementsHidden={!visible}
    importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}>{children}</View>;
}
const s = StyleSheet.create({
  page: { flex: 1, minHeight: 0, width: '100%' },
  // A browser reports no safe area, so the first line of a page would touch the edge of the screen.
  framed: { paddingTop: v3.space.s8 },
  hidden: { display: 'none' },
  dialog: { padding: v3.space.s24, gap: v3.space.s16, justifyContent: 'center', flex: 1 },
  notice: { paddingHorizontal: v3.space.s16, paddingTop: v3.space.s8 },
  // Its word stands under the notice's own words.
  undo: { alignItems: 'flex-start', marginLeft: v3.space.s14 },
});
