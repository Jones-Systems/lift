// The app around the feature: Today, Plan, Workout, Coach, Progress and Settings, as people know them. Each version puts its
// own way in where it belongs and leaves the rest as it is.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { ALL_DAYS, clock, DAY, plural, SHORT, TODAY, usualStart, workoutOn, WORKOUTS, type Workout } from './state';
import { Act, Band, Btn, Field, G, Page, RoundBtn, Row, s, Switch, T, useRoomy, useTh } from './ui';
import { px } from './tokens';

export type Tab = 'today' | 'plan' | 'coach' | 'progress';
type Go = (t: Tab) => void;
const TABS: readonly { id: Tab | 'workout'; label: string; icon: IconName }[] = [{ id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'workout', label: 'Workout', icon: 'dumbbell' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' }];
export function Tabs({ at, go, openWorkout }: { at: Tab; go: Go; openWorkout: (w: Workout) => void }) {
  const th = useTh(), roomy = useRoomy();
  return (
    <View style={[h.tabs, { borderTopColor: th.line, backgroundColor: th.white }]} accessibilityRole="tablist">
      {TABS.map((t) => { const { id } = t, on = at === id; return (
        <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label} onPress={() => (id === 'workout' ? openWorkout(WORKOUTS[1]) : go(id))} testID={`tab-${id}`} style={h.tab}>
          <View style={[h.pill, on && { backgroundColor: th.tint }]}><Icon name={t.icon} size={22} color={on ? th.accent : th.soft} /></View>
          {roomy ? null : <T as="label" tone={on ? 'accent' : 'soft'} style={h.tabText} numberOfLines={1}>{t.label}</T>}
        </Pressable>
      ); })}
    </View>
  );
}
/** A tab's title, with Settings beside it. */
export function Head({ title, over, settings }: { title: string; over?: string; settings: () => void }) {
  return <View style={h.head}><View style={s.flex}>{over ? <T as="body" tone="soft">{over}</T> : null}<T as="title">{title}</T></View><RoundBtn icon="settings" label="Settings" onPress={settings} id="gear" /></View>;
}
/** The week at a glance: done, today and what is still to come. */
function WeekStrip() {
  const th = useTh();
  return (
    <View style={h.strip} accessible accessibilityLabel="Monday’s workout is done. Workouts to come on Wednesday and Saturday.">
      {ALL_DAYS.map((d) => { const has = !!workoutOn(d), done = has && d < TODAY; return <View key={d} style={[h.stripDay, d === TODAY && { backgroundColor: th.tint }]}><T as="label" tone={d === TODAY ? 'ink' : 'soft'} style={h.stripText} numberOfLines={1}>{SHORT[d]}</T><View style={h.stripMark}>{done ? <Icon name="check" size={18} color={th.accent} /> : <View style={[h.dot, { backgroundColor: has ? th.accent : th.deep }, !has && h.dotSmall]} />}</View></View>; })}
    </View>
  );
}

export type HomeProps = { tab: Tab; go: Go; /** What this version adds to a tab, right under its title. */ slot?: Partial<Record<Tab, ReactNode>>; /** Replaces a tab's own content under its title. */ whole?: Partial<Record<Tab, ReactNode>>; /** Lays the addition on a quiet band. */ band?: boolean; settings: () => void; openWorkout: (w: Workout) => void };
export function Home({ tab, go, slot = {}, whole = {}, band = true, settings, openWorkout }: HomeProps) {
  const next = WORKOUTS[1], tabs = <Tabs at={tab} go={go} openWorkout={openWorkout} />, own = slot[tab] ? band ? <Band style={h.slot}>{slot[tab]}</Band> : slot[tab] : null;
  if (tab === 'today') return (
    <Page id="home-today" tabs={tabs}>
      <Head over={DAY[TODAY]} title="A free day" settings={settings} /><G n={14} /><WeekStrip /><G n={18} />{own}<G n={own ? 18 : 0} />
      <T as="label" tone="soft">Tomorrow</T><Row label={next.name} sub={`${next.minutes} minutes, ${plural(next.moves.length, 'movement')}`} onPress={() => openWorkout(next)} id="open-next" />
    </Page>
  );
  if (tab === 'plan') return <Page id="home-plan" tabs={tabs}><Head title="This week" settings={settings} />{whole.plan ?? <><G n={14} />{own}<G n={own ? 10 : 0} />{WORKOUTS.map((w) => <Row key={w.id} label={`${DAY[w.day]}: ${w.name}`} sub={`${w.minutes} minutes, usually ${clock(usualStart(w.starts))}`} onPress={() => openWorkout(w)} />)}</>}</Page>;
  if (tab === 'coach') return <Page id="home-coach" tabs={tabs}><Head title="Coach" settings={settings} /><G n={14} /><CoachPlain openWorkout={openWorkout} /></Page>;
  const done = WORKOUTS.reduce((n, w) => n + w.starts.length, 0);
  return (
    <Page id="home-progress" tabs={tabs}>
      <Head title="Progress" settings={settings} /><G n={10} /><T as="lead">{`${plural(done, 'workout')} in the last six weeks.`}</T><G n={14} />{own}<G n={own ? 10 : 0} />
      {WORKOUTS.map((w) => <Row key={w.id} label={w.name} sub={`${plural(w.starts.length, 'time')}, usually around ${clock(usualStart(w.starts))}`} />)}
    </Page>
  );
}
function CoachPlain({ openWorkout }: { openWorkout: (w: Workout) => void }) {
  const [said, setSaid] = useState(''), [reply, setReply] = useState<string | null>(null);
  return <><T as="lead">Today is free. Would you like to look at tomorrow, or talk something through?</T><G n={12} /><View style={[s.wrap, h.answers]}><Act label="Look at tomorrow" onPress={() => openWorkout(WORKOUTS[1])} /><Act label="Why a free day?" onPress={() => setReply('Your plan puts a day between strength days, so each one starts fresh.')} /></View>{reply ? <><G n={12} /><T as="body">{reply}</T></> : null}<G n={20} />
    <Field label="Write to Coach" placeholder="Write to Coach" value={said} onChange={setSaid} onDone={() => { if (said.trim()) { setReply('I can help with tomorrow’s workout or your week. Which would you like?'); setSaid(''); } }} /></>;
}

/** Settings, where every version can also be found by someone who goes looking. */
export function Settings({ onBack, back = 'Today', summary, open, messages, setMessages, own, children }: { onBack: () => void; back?: string; summary: string; open: () => void; messages: boolean; setMessages: (on: boolean) => void; /** Takes the place of the Reminders line. */ own?: ReactNode; children?: ReactNode }) {
  return (
    <Page id="settings" back={back} onBack={onBack}>
      <T as="title">Settings</T><G n={20} />
      <T as="label" tone="soft">What Form may send you</T><G n={4} />
      {own ?? <Row icon="bell" label="Reminders" sub={summary} onPress={open} id="settings-reminders" />}{children}
      <Messages on={messages} set={setMessages} icon="message-circle" />
      <Row icon="footprints" label="Movement snacks" sub="They have their own reminders, on the Snacks page." />
    </Page>
  );
}
/** People are never mixed in with reminders, and turning one off leaves the other alone. */
export const Messages = ({ on, set, icon }: { on: boolean; set: (on: boolean) => void; icon?: IconName }) => <Switch icon={icon} label="Messages from people" sub={on ? 'On. Kept apart from reminders and never counted with them.' : 'Off. They wait in the app. Reminders stay as they are.'} on={on} onPress={() => set(!on)} id="messages" />;

/** The workout as it opens from a reminder. It waits for Start, always. */
export function WorkoutPage({ w, onBack, back = 'Today', onDone }: { w: Workout; onBack: () => void; back?: string; onDone?: () => void }) {
  const [at, setAt] = useState<number | null>(null), [set, setSet] = useState(1), m = at === null ? null : w.moves[at];
  const next = () => { if (at === null || !m) return; if (set < m.sets) setSet(set + 1); else { setAt(at + 1); setSet(1); } };
  if (at !== null && !m) return <Page id="workout-done" foot={<Btn label="Done" onPress={onDone ?? onBack} id="workout-close" />}><T as="body" tone="soft">{DAY[w.day]}</T><G n={4} /><T as="title">Workout saved</T><G n={12} /><T as="lead">{`${w.name}: ${plural(w.moves.reduce((n, x) => n + x.sets, 0), 'set')}.`}</T></Page>;
  if (m) return <Page id="workout-set" back="Workout" onBack={() => { setAt(null); setSet(1); }} foot={<Btn label={`Done with set ${set}`} onPress={next} id="set-done" />}><T as="title">{m.name}</T><G n={12} /><T as="lead">{m.cue}</T><G n={28} /><T as="num">{m.reps.split(' ')[0]}</T><T as="body" tone="soft">{`${m.reps.split(' ').slice(1).join(' ')}, set ${set} of ${m.sets}`}</T></Page>;
  return (
    <Page id="workout" back={back} onBack={onBack} foot={<Btn label="Start when you’re ready" onPress={() => setAt(0)} id="workout-start" />}>
      <T as="body" tone="soft">{`${DAY[w.day]}, ${w.minutes} minutes`}</T><G n={4} /><T as="title">{w.name}</T><G n={12} />
      {w.moves.map((x) => <Row key={x.name} label={x.name} sub={`${x.sets} sets of ${x.reps}`} />)}
    </Page>
  );
}

const h = StyleSheet.create({
  tabs: { flexDirection: 'row', borderTopWidth: px.n1, paddingTop: px.n6, paddingHorizontal: px.n6 }, tab: { flex: 1, minHeight: px.n50, alignItems: 'center', gap: px.n1 }, pill: { width: px.n48, height: px.n28, borderRadius: px.n14, alignItems: 'center', justifyContent: 'center' }, tabText: { fontSize: px.n14, lineHeight: px.n18 },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: px.n12 }, slot: { paddingVertical: px.n20 }, answers: { columnGap: px.n22 },
  strip: { flexDirection: 'row', marginHorizontal: -px.n6 }, stripDay: { flex: 1, minHeight: px.n58, borderRadius: px.n18, alignItems: 'center', justifyContent: 'center', gap: px.n4 }, stripText: { fontSize: px.n15, lineHeight: px.n20 }, stripMark: { height: px.n18, justifyContent: 'center' }, dot: { width: px.n9, height: px.n9, borderRadius: px.n5 }, dotSmall: { width: px.n5, height: px.n5 },
});
