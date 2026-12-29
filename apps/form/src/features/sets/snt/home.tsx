// The app around the feature: Today, Plan, Coach, Progress, Settings and a workout. Each version puts its own way in where it
// belongs and leaves the rest as it is.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../shared/icons';
import { clock, DAY, plural, TODAY, usualStart, WORKOUTS, type Workout } from './state';
import { Act, Btn, Field, G, Page, RoundBtn, Row, s, Switch, T, useRoomy, useTh } from './ui';

export type Tab = 'today' | 'plan' | 'coach' | 'progress';
const TABS: readonly { id: Tab; label: string; icon: IconName }[] = [{ id: 'today', label: 'Today', icon: 'house' }, { id: 'plan', label: 'Plan', icon: 'calendar-days' }, { id: 'coach', label: 'Coach', icon: 'message-circle' }, { id: 'progress', label: 'Progress', icon: 'chart-no-axes-combined' }];
export function Tabs({ at, go }: { at: Tab; go: (t: Tab) => void }) {
  const th = useTh(), roomy = useRoomy();
  return (
    <View style={[h.tabs, { borderTopColor: th.line, backgroundColor: th.white }]} accessibilityRole="tablist">
      {TABS.map((t) => <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: at === t.id }} accessibilityLabel={t.label} onPress={() => go(t.id)} testID={`tab-${t.id}`} style={h.tab}>
        <View style={[h.pill, at === t.id && { backgroundColor: th.tint }]}><Icon name={t.icon} size={22} color={at === t.id ? th.accent : th.soft} /></View>
        {roomy ? null : <T as="label" tone={at === t.id ? 'accent' : 'soft'} style={h.tabText}>{t.label}</T>}
      </Pressable>)}
    </View>
  );
}

export type HomeProps = { tab: Tab; go: (t: Tab) => void; /** What this version adds to a tab. */ slot?: Partial<Record<Tab, ReactNode>>; /** Replaces a tab's own content. */ whole?: Partial<Record<Tab, ReactNode>>; settings: () => void; openWorkout: (w: Workout) => void };
export function Home({ tab, go, slot = {}, whole = {}, settings, openWorkout }: HomeProps) {
  const next = WORKOUTS[1], gear = <RoundBtn icon="settings" label="Settings" onPress={settings} id="gear" />, tabs = <Tabs at={tab} go={go} />;
  if (whole[tab]) return <Page id={`home-${tab}`} tabs={tabs} right={gear}>{whole[tab]}</Page>;
  if (tab === 'today') return (
    <Page id="home-today" tabs={tabs} right={gear}>
      <T as="body" tone="soft">{DAY[TODAY]}</T><G n={4} /><T as="title">A free day</T><G n={14} />
      <T as="lead">{`Tomorrow is ${next.name.toLowerCase()}, ${next.minutes} minutes.`}</T><G n={6} />
      <Act label="Look at tomorrow’s workout" onPress={() => openWorkout(next)} id="open-next" /><G n={24} />{slot.today}
    </Page>
  );
  if (tab === 'plan') return (
    <Page id="home-plan" tabs={tabs} right={gear}>
      <T as="title">This week</T><G n={14} />{WORKOUTS.map((w) => <Row key={w.id} label={`${DAY[w.day]}: ${w.name}`} sub={`${w.minutes} minutes, usually ${clock(usualStart(w.starts))}`} onPress={() => openWorkout(w)} />)}<G n={16} />{slot.plan}
    </Page>
  );
  if (tab === 'coach') return <Page id="home-coach" tabs={tabs} right={gear}><T as="title">Coach</T><G n={14} />{slot.coach ?? <CoachPlain openWorkout={openWorkout} />}</Page>;
  const done = WORKOUTS.reduce((n, w) => n + w.starts.length, 0);
  return (
    <Page id="home-progress" tabs={tabs} right={gear}>
      <T as="title">Progress</T><G n={14} /><T as="lead">{`${plural(done, 'workout')} in the last six weeks.`}</T><G n={8} />
      {WORKOUTS.map((w) => <Row key={w.id} label={w.name} sub={`${plural(w.starts.length, 'time')}, usually around ${clock(usualStart(w.starts))}`} />)}<G n={16} />{slot.progress}
    </Page>
  );
}
function CoachPlain({ openWorkout }: { openWorkout: (w: Workout) => void }) {
  const [said, setSaid] = useState(''), [reply, setReply] = useState<string | null>(null);
  return <><T as="lead">Today is free. Would you like to look at tomorrow, or talk something through?</T><G n={12} /><View style={s.wrap}><Act label="Look at tomorrow" onPress={() => openWorkout(WORKOUTS[1])} /><Act label="Why a free day?" onPress={() => setReply('Your plan puts a day between strength days, so each one starts fresh.')} /></View>{reply ? <><G n={12} /><T as="body">{reply}</T></> : null}<G n={20} />
    <Field label="Write to Coach" placeholder="Write to Coach" value={said} onChange={setSaid} onDone={() => { if (said.trim()) { setReply('I can help with tomorrow’s workout or your week. Which would you like?'); setSaid(''); } }} /></>;
}

/** Settings, where every version can also be found by someone who goes looking. */
export function Settings({ onBack, back = 'Today', summary, open, messages, setMessages, children }: { onBack: () => void; back?: string; summary: string; open: () => void; messages: boolean; setMessages: (on: boolean) => void; children?: ReactNode }) {
  return (
    <Page id="settings" back={back} onBack={onBack}>
      <T as="title">Settings</T><G n={20} />
      <Row icon="bell" label="Reminders" sub={summary} onPress={open} id="settings-reminders" />
      <Messages on={messages} set={setMessages} />
      <Row icon="footprints" label="Movement snacks" sub="They have their own reminders, on the Snacks page." />{children}
    </Page>
  );
}
/** People are never mixed in with reminders, and turning one off leaves the other alone. */
export const Messages = ({ on, set }: { on: boolean; set: (on: boolean) => void }) => <Switch label="Messages from people" sub={on ? 'On. Separate from reminders, and never counted with them.' : 'Off. They wait in the app. Reminders stay as they are.'} on={on} onPress={() => set(!on)} id="messages" />;

/** The workout as it opens from a reminder. It waits for Start, always. */
export function WorkoutPage({ w, onBack, back = 'Today', onDone, slot }: { w: Workout; onBack: () => void; back?: string; onDone?: () => void; slot?: ReactNode }) {
  const [at, setAt] = useState<number | null>(null), [set, setSet] = useState(1), m = at === null ? null : w.moves[at];
  const next = () => { if (at === null || !m) return; if (set < m.sets) setSet(set + 1); else if (at + 1 < w.moves.length) { setAt(at + 1); setSet(1); } else setAt(w.moves.length); };
  if (at !== null && !m) return <Page id="workout-done" foot={<Btn label="Done" onPress={onDone ?? onBack} id="workout-close" />}><T as="body" tone="soft">{DAY[w.day]}</T><G n={4} /><T as="title">Workout saved</T><G n={12} /><T as="lead">{`${w.name}: ${plural(w.moves.reduce((n, x) => n + x.sets, 0), 'set')}.`}</T></Page>;
  if (m) return <Page id="workout-set" back="Workout" onBack={() => setAt(null)} foot={<Btn label={`Done with set ${set}`} onPress={next} id="set-done" />}><T as="title">{m.name}</T><G n={12} /><T as="lead">{m.cue}</T><G n={28} /><T as="num">{m.reps.split(' ')[0]}</T><T as="body" tone="soft">{`${m.reps.split(' ').slice(1).join(' ')}, set ${set} of ${m.sets}`}</T></Page>;
  return (
    <Page id="workout" back={back} onBack={onBack} foot={<Btn label="Start when you’re ready" onPress={() => setAt(0)} id="workout-start" />}>
      <T as="body" tone="soft">{`${DAY[w.day]}, ${w.minutes} minutes`}</T><G n={4} /><T as="title">{w.name}</T><G n={12} />
      {w.moves.map((x) => <Row key={x.name} label={x.name} sub={`${x.sets} sets of ${x.reps}`} />)}{slot}
    </Page>
  );
}

const h = StyleSheet.create({ tabs: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 6 }, tab: { flex: 1, minHeight: 50, alignItems: 'center', gap: 1 }, pill: { width: 52, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, tabText: { fontSize: 14, lineHeight: 18 } });
