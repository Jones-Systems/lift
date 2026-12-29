// 8. Clinical. A dated record of what you, Coach and Form changed. Any line can be put back, any day can be looked at again.
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import type { IconName } from '../../shared/icons';
import { dayName, label, LEAVE, load, NAME as SETTING, progress, said, USUAL, type SettingKey, type Settings } from './data';
import { Arrive, Button, Choose, Done, Glyph, Link, Page, Pick, st, Txt, useForm, useScreen, Wash } from './kit';
import { CheckAgain, Confirm, CopyMaker, GroupThings, Membership, PlaceMark, RequestLine, SignedOut, SignOut, Stays, useStage } from './parts';
import { CoachSays, PlanLines } from './today';

const NAME = 'Every change, with a way back';
type Who = 'you' | 'coach' | 'form';
type Entry = { id: string; ago: number; who: Who; what: string; detail: string; /** What putting it back does. Without it the line is only a note. */ back?: string; group?: 'photos' | 'body' | 'health' };
const PAST: readonly Entry[] = [
  { id: 'dead', ago: 1, who: 'coach', what: 'Romanian deadlift 40 to 45 lb', detail: 'You finished every set two sessions in a row.', back: 'Back to 40 lb next time' },
  { id: 'time', ago: 7, who: 'you', what: 'Reminder 8:00 to 7:30 AM', detail: 'Training days.', back: 'Reminder is 8:00 AM again' },
  { id: 'body', ago: 9, who: 'you', what: 'Added weight and waist', detail: 'Two measurements, in your Form account.', group: 'body' },
  { id: 'press', ago: 13, who: 'coach', what: 'Overhead press out, lateral raise in', detail: 'You said your right shoulder was sore overhead.', back: 'Overhead press is in your plan again' },
  { id: 'photos', ago: 24, who: 'you', what: 'Added three photos', detail: 'Only on this phone.', group: 'photos' },
  { id: 'ipad', ago: 45, who: 'you', what: 'Signed in on an iPad', detail: 'It is still signed in.' },
  { id: 'days', ago: 45, who: 'coach', what: 'Two days that week, not three', detail: 'You were short on time. Three days came back the week after.' },
  { id: 'health', ago: 118, who: 'form', what: 'Started reading Apple Health', detail: 'Sleep, resting heart rate and steps, with your permission.', group: 'health' },
];
const WHO: Record<Who, { name: string; icon: IconName }> = { you: { name: 'You', icon: 'user-round' }, coach: { name: 'Coach', icon: 'message-circle' }, form: { name: 'Form', icon: 'refresh-cw' } };
/** How Form was set on earlier days. Only what differed from the usual settings. */
const EARLIER: Record<number, { kg: number; settings: Partial<Omit<Settings, 'remindAt'>> & { remindAt?: string } }> = { 1: { kg: 20.41, settings: {} }, 9: { kg: 18.14, settings: {} }, 24: { kg: 18.14, settings: { remindAt: '8:00 AM' } }, 118: { kg: 13.61, settings: { remindAt: '8:00 AM', voice: 'warm' } } };

export default function V8({ state }: { state: string }) {
  const { s } = useForm(), [at, setAt] = useState<'today' | 'record' | 'leave' | 'after'>(state === 'start' ? 'today' : state === 'leave' || state === 'after' ? state : 'record');
  if (at === 'after' && s.deletion) return <After onClose={() => setAt('today')} />;
  if (!s.signedIn) return <SignedOut name={NAME} onStatus={() => setAt('after')} />;
  if (at === 'record') return <Record day={state === 'day' ? 24 : null} onBack={() => setAt('today')} onLeave={() => setAt('leave')} />;
  if (at === 'leave') return <Leave onBack={() => setAt('record')} onGone={() => setAt('after')} />;
  return <Today onOpen={() => setAt('record')} />;
}
function Today({ onOpen }: { onOpen: () => void }) {
  const { look } = useForm(); useScreen(`${NAME}: today`);
  return <Page><View style={{ gap: 18, paddingTop: 10 }}><View><Txt as="small" tone={look.soft}>Tuesday, December 29</Txt><Txt as="title">Lower body</Txt></View>
    <Pressable testID="open-record" accessibilityRole="button" onPress={onOpen} style={({ pressed }) => ({ backgroundColor: pressed ? look.quietDown : look.quiet, borderRadius: look.corner, padding: 16, gap: 4 })}><View style={st.between}><Txt as="smallStrong" tone={look.deep}>Changed since your last visit</Txt><Glyph name="chevron-right" size={20} tone={look.deep} /></View><Txt as="head">Romanian deadlift 40 to 45 lb</Txt><Txt as="small" tone={look.soft}>By Coach, yesterday. Every change can be put back.</Txt></Pressable>
    <PlanLines /><CoachSays /></View></Page>;
}
type Shown = 'all' | Who;
function Record({ day, onBack, onLeave }: { day: number | null; onBack: () => void; onLeave: () => void }) {
  const { s, act, look } = useForm(), [who, setWho] = useState<Shown>('all'), [open, setOpen] = useState<string | null>(null), [setting, setSetting] = useState<SettingKey | null>(null), [undone, setUndone] = useState<string[]>([]), [seen, setSeen] = useState<number | null>(day), [end, setEnd] = useState<'copy' | 'out' | null>(null);
  useScreen(`${NAME}: ${seen === null ? 'the record' : dayName(seen, 'short')}`);
  const now = [...s.changes].reverse(), past = PAST.filter((e) => who === 'all' || e.who === who), total = PAST.length + s.changes.length;
  return <Page back="Today" onBack={onBack}><View style={{ gap: 18 }}>
    <View style={[st.row, { alignItems: 'flex-end', gap: 12 }]}><Txt as="number">{total}</Txt><Txt as="head" style={{ flex: 1, paddingBottom: 6 }}>changes since September 2</Txt></View>
    {seen === null ? <>
      <View style={{ gap: 10 }}><Txt as="smallStrong" tone={look.soft}>Set to now. Tap one to change it</Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -look.edge }} contentContainerStyle={{ gap: 8, paddingHorizontal: look.edge }}>{(['unit', 'text', 'remindAt', 'voice', 'rest', 'coachHealth'] as const).map((key) => { const off = key === 'remindAt' && !s.settings.reminders, on = setting === key; return <Pressable key={key} testID={`now-${key}`} accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setSetting(on ? null : key)} style={({ pressed }) => ({ minHeight: 64, justifyContent: 'center', paddingHorizontal: 15, paddingVertical: 8, borderRadius: look.small, backgroundColor: on ? look.wash : pressed ? look.quietDown : look.lifted })}><Txt as="small" tone={look.soft}>{SETTING[key]}</Txt><Wash on={s.settings[key]}><Txt as="strong">{off ? 'Off' : label(key, s.settings[key] as never)}</Txt></Wash></Pressable>; })}</ScrollView>
        {setting ? <Arrive key={setting} style={{ gap: 10 }}>{setting === 'remindAt' ? <Pick setting="reminders" /> : null}{setting === 'remindAt' && !s.settings.reminders ? null : <Pick setting={setting} />}</Arrive> : null}</View>
      <Choose name="Changes by" testID="who" value={who} options={[{ value: 'all', label: 'All' }, { value: 'you', label: 'You' }, { value: 'coach', label: 'Coach' }, { value: 'form', label: 'Form' }]} onPick={setWho} />
      <View style={{ gap: 16 }}>
        {who === 'all' || who === 'you' ? now.map((c) => <Arrive key={c.id}><Line who="you" when="Just now" what={`${SETTING[c.key]}: ${said(c.key, c.from as never)} to ${said(c.key, c.to as never)}`} action={<Link testID="undo" label="Put back" icon="undo-2" onPress={() => act({ do: 'undo', id: c.id })} style={{ marginLeft: -10 }} />} /></Arrive>) : null}
        {past.map((e) => { const back = undone.includes(e.id); return <Line key={e.id} who={e.who} when={dayName(e.ago, 'short')} what={e.what} faded={back} detail={open === e.id || back ? undefined : e.detail}
          action={back ? <Done text={e.back ?? ''} undoLabel="Keep the change" onUndo={() => setUndone(undone.filter((x) => x !== e.id))} />
            : e.back ? <Link testID={`back-${e.id}`} label="Put back" icon="undo-2" onPress={() => setUndone([...undone, e.id])} style={{ marginLeft: -10 }} />
              : e.id === 'ipad' ? (s.otherDevices ? <Link testID="out-others" label="Sign it out" onPress={() => act({ do: 'signOutOthers' })} style={{ marginLeft: -10 }} /> : <Done text="Signed out" />)
                : e.group ? <View><Link testID={`look-${e.group}`} label={open === e.id ? 'Close' : 'Look or remove'} onPress={() => setOpen(open === e.id ? null : e.id)} style={{ marginLeft: -10 }} />{open === e.id ? <Arrive style={{ gap: 8 }}><PlaceMark group={e.group} /><GroupThings group={e.group} first={3} /></Arrive> : null}</View> : null} />; })}
      </View>
      {who === 'form' || who === 'all' ? null : <Txt as="small" tone={look.soft}>{`Showing ${who === 'you' ? 'your' : 'Coach’s'} changes only.`}</Txt>}
    </> : <Day ago={seen} onSettings={() => { setWho('all'); setSeen(null); }} />}
    <View style={{ gap: 8 }}><Txt as="smallStrong" tone={look.soft}>Look at Form as it was on</Txt><Choose name="A day" testID="day" value={seen ?? 0} options={[{ value: 0, label: 'Today' }, ...Object.keys(EARLIER).map((d) => ({ value: Number(d), label: dayName(Number(d), 'short') }))]} onPick={(d) => setSeen(d === 0 ? null : d)} /></View>
    <View><Link testID="rec-copy" label="Take a copy of everything" icon="share" onPress={() => setEnd(end === 'copy' ? null : 'copy')} style={{ marginLeft: -10 }} />{end === 'copy' ? <Arrive style={{ gap: 10, paddingBottom: 12 }}><Txt>A diary to read and a spreadsheet, with this record at the back.</Txt><CopyMaker /></Arrive> : null}
      <Link testID="rec-out" label="Sign out" icon="log-out" onPress={() => setEnd(end === 'out' ? null : 'out')} style={{ marginLeft: -10 }} />{end === 'out' ? <Arrive style={{ paddingBottom: 12 }}><SignOut /></Arrive> : null}
      <Link testID="leave" label="Delete my account" icon="trash-2" onPress={onLeave} tone={look.alert} style={{ marginLeft: -10 }} /><Txt as="small" tone={look.soft}>The one change here with no way back.</Txt></View>
  </View></Page>;
}
function Line({ who, when, what, detail, action, faded }: { who: Who; when: string; what: string; detail?: string; action?: React.ReactNode; faded?: boolean }) {
  const { look } = useForm();
  return <View style={[st.top, { gap: 14 }]}><View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: who === 'you' ? look.wash : look.quiet }}><Glyph name={WHO[who].icon} size={19} tone={look.deep} /></View><View style={{ flex: 1 }}><Txt as="small" tone={look.soft}>{`${when}, ${WHO[who].name}`}</Txt><Txt as="strong" style={faded ? { textDecorationLine: 'line-through', color: look.soft } : null}>{what}</Txt>{detail ? <Txt as="small" tone={look.soft}>{detail}</Txt> : null}{action}</View></View>;
}
/** One earlier day beside today: only what was different, and settings alone can go back to it. */
function Day({ ago, onSettings }: { ago: number; onSettings: () => void }) {
  const { s, act, look } = useForm(), then = EARLIER[ago], old = { ...USUAL, ...then.settings } as Settings, differs = (['unit', 'text', 'remindAt', 'voice'] as const).filter((k) => old[k] !== s.settings[k]), text = (k: SettingKey, v: unknown) => label(k, v as never);
  return <Arrive key={ago} style={{ gap: 14, backgroundColor: look.lifted, borderRadius: look.corner, padding: 18 }}><Txt as="title">{dayName(ago)}</Txt>
    <View style={[st.between, { flexWrap: 'wrap' }]}><View><Txt as="small" tone={look.soft}>Deadlift then</Txt><Txt as="number">{load(then.kg, s.settings.unit)}</Txt></View><View><Txt as="small" tone={look.soft}>Now</Txt><Txt as="number" tone={look.deep}>{load(20.41, s.settings.unit)}</Txt></View></View>
    {differs.length ? differs.map((k) => <View key={k}><Txt as="small" tone={look.soft}>{SETTING[k]}</Txt><Txt as="strong">{`${text(k, old[k])} then, ${said(k, s.settings[k] as never)} now`}</Txt></View>) : <Txt>Your settings were the same as they are now.</Txt>}
    {differs.length ? <Button testID="as-then" label="Use those settings again" onPress={() => { differs.forEach((k) => act({ do: 'set', key: k, to: old[k] })); onSettings(); }} /> : null}<Txt as="small" tone={look.soft}>Only settings go back. Workouts you’ve done since then stay.</Txt></Arrive>;
}

function Leave({ onBack, onGone }: { onBack: () => void; onGone: () => void }) {
  const { act, look } = useForm(), [part, setPart] = useState<'goes' | 'stays' | 'pay'>('goes'); useScreen(`${NAME}: delete account`);
  return <Page back="The record" onBack={onBack}><View style={{ gap: 18 }}>
    <View style={{ gap: 6 }}><Txt as="title">The one change with no way back</Txt><Txt>{LEAVE.final}</Txt></View>
    <Choose name="What to know" testID="part" value={part} options={[{ value: 'goes', label: 'Deleted' }, { value: 'stays', label: 'Stays' }, { value: 'pay', label: 'Membership' }]} onPick={setPart} />
    <Arrive key={part} style={{ minHeight: 190, gap: 8 }}>{part === 'goes' ? LEAVE.goes.map((g) => <Txt key={g}>{g}</Txt>) : part === 'stays' ? <Stays short /> : <Membership />}</Arrive>
    <View style={{ gap: 8 }}><Txt as="small" tone={look.soft}>A membership isn’t cancelled by this. Older backups have no set clearing date yet.</Txt><CopyMaker quiet makeLabel="Take a copy first" /></View>
    <View style={{ backgroundColor: look.lifted, borderRadius: look.corner, padding: 18, gap: 10 }}><Txt as="head">Confirm it’s you</Txt><Confirm method="email" onDone={() => { act({ do: 'delete' }); onGone(); }} /></View>
    <Button kind="quiet" label="Keep my account" onPress={onBack} />
  </View></Page>;
}
/* The record goes on, newest first, until there is nothing left to write down. */
function After({ onClose }: { onClose: () => void }) {
  const { title, body, stage } = useStage(), { look } = useForm(), rows = progress(stage), done = rows.filter((r) => r.state === 'done').reverse(), left = rows.filter((r) => r.state === 'working'); useScreen(`${NAME}: deletion under way`);
  return <Page foot={<CheckAgain />}><View style={{ gap: 18, paddingTop: 14 }}><View style={[st.row, { alignItems: 'flex-end' }]}><Txt as="number">{`${done.length} of 6`}</Txt><Txt as="head" style={{ flex: 1, paddingBottom: 6 }}>steps finished</Txt></View><View style={{ gap: 6 }}><Txt as="title">{title}</Txt><Txt>{body}</Txt></View>
    {left.length ? <Txt tone={look.soft}>{`Still to go: ${left.map((r) => r.title.toLowerCase()).join(', ')}.`}</Txt> : null}
    {done.map((r) => <Line key={r.title} who="form" when="Today" what={r.title.startsWith('Account') ? r.title : `${r.title}: deleted`} />)}<Membership /><RequestLine /><Link label="Close this" onPress={onClose} style={{ marginLeft: -10 }} /></View></Page>;
}
