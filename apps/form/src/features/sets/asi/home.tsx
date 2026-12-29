// The rest of the app around a take, so “before signing in” is a real place to be: Today belongs to the take, and Plan,
// Workout, Coach and Progress work the same with or without an account.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { TabBar } from '../../../variants/a/frame';
import type { ScreenId } from '../../../types';
import { Icon } from '../../shared/icons';
import { Btn, Field, Page, Rise, SetNow, T, Tap, Top, useLook, useSession, useStage } from './kit';
import { many, PHONE_WORKOUTS } from './model';

const NEXT_DAYS = [['Thursday', 'Shoulders and arms', '21 min'], ['Saturday', 'Legs and back', '24 min'], ['Monday', 'Whole body', '26 min']] as const;
const ASKED = [
  { ask: 'Do I need an account?', say: 'No. Plans, workouts, Coach and progress all work without one. An account only adds one thing: your training comes back on another phone.' },
  { ask: 'What if I lose this phone?', say: 'Without an account, what’s on it is gone, and we can’t bring it back. With one, sign in on the new phone and it’s all there.' },
] as const;

function Plan() {
  const look = useLook();
  return (
    <>
      <T kind="title">Your week, your pace.</T>
      {NEXT_DAYS.map(([day, name, long]) => <View key={day} style={s.row}><View style={s.fill}><T kind="strong">{name}</T><T kind="small" color={look.soft}>{day}</T></View><T kind="small" color={look.soft}>{long}</T></View>)}
    </>
  );
}
function Workout() {
  const session = useSession(), look = useLook();
  return <><T kind="title">{session.name}</T><T color={look.soft}>{session.minutes} minutes, {many(session.total, 'set')}. Start when you’re ready.</T><SetNow session={session} /></>;
}
function Coach() {
  const look = useLook(), [asked, setAsked] = useState<number | null>(null), [text, setText] = useState(''), [sent, setSent] = useState<string | null>(null);
  const bubble = { backgroundColor: look.mist, borderRadius: look.round };
  return (
    <>
      <T kind="title">What can I help with?</T>
      {ASKED.map((q, i) => (
        <View key={q.ask} style={s.stack}>
          <Tap label={q.ask} onPress={() => setAsked(i)} style={[s.bubble, bubble]}><T kind="strong">{q.ask}</T></Tap>
          {asked === i ? <Rise><T>{q.say}</T></Rise> : null}
        </View>
      ))}
      {sent ? <Rise style={s.stack}><T kind="strong">{sent}</T><T>This preview only has answers to the two questions above.</T></Rise> : null}
      <View style={s.ask}><Field label="Ask Coach" hideLabel value={text} onChange={setText} placeholder="Ask anything" style={s.fill} onSubmit={() => { setSent(text.trim() || null); setText(''); }} /><Btn label="Ask" as="soft" disabled={!text.trim()} onPress={() => { setSent(text.trim()); setText(''); }} /></View>
    </>
  );
}
function Progress({ where, workouts }: { where: string; workouts: number }) {
  const look = useLook();
  return (
    <>
      <T kind="title">{workouts ? many(workouts, 'workout') : 'Nothing logged yet'}</T>
      <T color={look.soft}>{where}</T>
      {PHONE_WORKOUTS.slice(0, workouts).map((w) => <View key={w.id} style={s.row}><Icon name="check" size={20} color={look.act} /><View style={s.fill}><T kind="strong">{w.name}</T><T kind="small" color={look.soft}>{w.day}</T></View><T kind="small" color={look.soft}>{w.minutes} min</T></View>)}
    </>
  );
}

/** Today, with the app’s own tab bar under it. `where` says in plain words where the training is kept. */
export function Home({ children, right, foot, where = 'On this phone only.', workouts = PHONE_WORKOUTS.length, testID, start = 'today' }: { children: ReactNode; right?: ReactNode; foot?: ReactNode; where?: string; workouts?: number; testID?: string; start?: ScreenId }) {
  const [tab, setTab] = useState<ScreenId>(start), { bottom } = useStage(), today = tab === 'today';
  return (
    <Page testID={testID} top={<Top right={right} />} foot={today ? foot : undefined} tabs={<TabBar current={tab} bottomInset={bottom} onSelect={setTab} register={false} />}>
      {today ? children : tab === 'plan' ? <Plan /> : tab === 'workout' ? <Workout /> : tab === 'coach' ? <Coach /> : <Progress where={where} workouts={workouts} />}
    </Page>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 }, stack: { gap: 10 }, ask: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  bubble: { alignSelf: 'flex-start', paddingHorizontal: 18, paddingVertical: 12 },
});
