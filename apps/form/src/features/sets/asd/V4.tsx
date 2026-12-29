// 4. Standard. You name what's going on; several settings change together until a day you pick, then go back by themselves.
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { COACH_LINE, GROUP_KEYS, GROUPS, kept, LEAVE, load, NAME as SETTING, said, TODAY_NAME, type GroupKey, type SettingKey, type Settings } from './data';
import { Arrive, Button, Choose, Done, Glyph, Link, Page, Pick, st, Txt, UndoFor, useForm, useScreen } from './kit';
import { Bullets, CheckAgain, ConfirmSheet, CopyMaker, GroupThings, Membership, PlaceMark, ProgressLines, RequestLine, SignedOut, SignOut, Stays, useStage } from './parts';
import { PlanLines, Workout } from './today';

const NAME = 'What’s going on';
type Change = { [K in SettingKey]: { key: K; to: Settings[K] } }[SettingKey];
type Situation = { id: string; title: string; note: string; changes: readonly Change[]; until: readonly string[] };
const SITUATIONS: readonly Situation[] = [
  { id: 'eyes', title: 'Reading is hard today', note: 'Largest text and shorter lines from Coach', changes: [{ key: 'text', to: 2 }, { key: 'voice', to: 'direct' }], until: ['Tonight', 'I turn it off'] },
  { id: 'lend', title: 'Someone will see my phone', note: 'Body numbers and photos covered, no reminders popping up', changes: [{ key: 'cover', to: true }, { key: 'reminders', to: false }], until: ['Tonight', 'I turn it off'] },
  { id: 'gym', title: 'This gym uses kilos', note: 'Kilos, and a buzz when rest ends', changes: [{ key: 'unit', to: 'kg' }, { key: 'rest', to: 'buzz' }], until: ['Today’s workout ends', 'I turn it off'] },
  { id: 'away', title: 'I’m away for a while', note: 'No reminders until you’re back', changes: [{ key: 'reminders', to: false }], until: ['January 4', 'January 11', 'January 18'] },
];
type On = { id: string; until: string; before: readonly Change[] };
export default function V4({ state }: { state: string }) {
  const { s, act } = useForm(), [at, setAt] = useState<'today' | 'pick' | 'leave' | 'after' | 'workout'>(state === 'situations' ? 'pick' : state === 'leave' || state === 'after' ? state : 'today');
  const [on, setOn] = useState<On | null>(state === 'on' ? { id: 'lend', until: 'Tonight', before: [{ key: 'cover', to: false }, { key: 'reminders', to: true }] } : null), [ended, setEnded] = useState(state === 'back');
  const putBack = () => { on?.before.forEach((c) => act({ do: 'set', key: c.key, to: c.to })); setOn(null); };
  // Only one situation is on at a time: the last one is put back before the new one starts.
  const turnOn = (x: Situation, changes: readonly Change[], until: string) => {
    const old = on?.before ?? [], was = (key: SettingKey) => old.find((c) => c.key === key)?.to ?? s.settings[key];
    old.forEach((c) => act({ do: 'set', key: c.key, to: c.to })); changes.forEach((c) => act({ do: 'set', key: c.key, to: c.to }));
    setOn({ id: x.id, until, before: changes.map((c) => ({ key: c.key, to: was(c.key) }) as Change) }); setEnded(false); setAt('today');
  };
  if (at === 'after' && s.deletion) return <After onClose={() => setAt('today')} />;
  if (!s.signedIn) return <SignedOut name={NAME} onStatus={() => setAt('after')} />;
  if (at === 'workout') return <Workout onBack={() => setAt('today')} />;
  if (at === 'pick') return <Situations active={on} onBack={() => setAt('today')} onTurnOn={turnOn} onPutBack={putBack} onLeave={() => setAt('leave')} />;
  if (at === 'leave') return <Leave onBack={() => setAt('pick')} onGone={() => setAt('after')} onPlanned={() => setAt('today')} />;
  return <Today on={on} ended={ended} onEndedDone={() => setEnded(false)} onPutBack={putBack} onPick={() => setAt('pick')} onStart={() => setAt('workout')} onGone={() => setAt('after')} />;
}

function Today({ on, ended, onEndedDone, onPutBack, onPick, onStart, onGone }: { on: On | null; ended: boolean; onEndedDone: () => void; onPutBack: () => void; onPick: () => void; onStart: () => void; onGone: () => void }) {
  const { s, act, look } = useForm(), [peek, setPeek] = useState(false), [now, setNow] = useState(false), x = SITUATIONS.find((i) => i.id === on?.id), body = kept(s, 'body')[0]; useScreen(`${NAME}: today`);
  const card = (tone: string, children: ReactNode) => <Arrive><View style={{ backgroundColor: tone, borderRadius: look.corner, padding: 18, gap: 8 }}>{children}</View></Arrive>;
  return (
    <View style={{ flex: 1 }}><Page foot={<>{ended ? null : <Button testID="start" label="Start" onPress={onStart} />}<Button testID="going-on" kind="quiet" label="Anything different right now?" onPress={onPick} /></>}>
      <View style={{ gap: 14, paddingTop: 8 }}>
        <View><Txt as="small" tone={look.soft}>{ended ? 'Monday, January 4' : TODAY_NAME}</Txt><Txt as="title">{ended ? 'Welcome back' : 'Lower body'}</Txt></View>
        {s.leaveOn ? card(look.alertWash, <><Txt as="head">{`Your account will be deleted on ${s.leaveOn}`}</Txt><Txt>Until then everything works and nothing is deleted.</Txt><Button testID="keep-account" label="Keep my account" onPress={() => act({ do: 'leaveOn', day: null })} /><Link testID="now-instead" label="Delete it now instead" onPress={() => setNow(true)} tone={look.alert} style={{ marginLeft: -10 }} /></>) : null}
        {ended ? card(look.wash, <><Txt as="head">Reminders are on again</Txt><Txt>You were away until today, so Form put back the one thing it changed.</Txt><View style={[st.wrap, { marginLeft: -10 }]}><Link testID="ended-ok" label="Good" icon="check" onPress={onEndedDone} /><Link testID="ended-off" label="Leave them off" onPress={() => { act({ do: 'set', key: 'reminders', to: false }); onEndedDone(); }} /></View></>) : null}
        {x && on ? card(look.wash, <><Txt as="head">{x.title}</Txt><Txt>{`${on.before.map((b) => `${SETTING[b.key]}: ${said(b.key, s.settings[b.key] as never)}`).join('. ')}.`}</Txt><View style={st.between}><Txt as="small" tone={look.soft} style={{ flex: 1 }}>{on.until.startsWith('I ') ? 'Until you turn it off' : `Until ${on.until.replace(/^T/, 't')}`}</Txt><Link testID="put-back" label="Put back" icon="undo-2" onPress={onPutBack} style={{ marginRight: -10 }} /></View></>) : null}
        <Txt>{COACH_LINE[s.settings.voice](s.settings.unit)}</Txt><PlanLines />
        {body ? s.settings.cover && !peek ? <Pressable testID="peek" accessibilityRole="button" onPress={() => setPeek(true)} style={[st.row, { minHeight: 48, backgroundColor: look.quiet, borderRadius: look.small, paddingHorizontal: 14, alignSelf: 'flex-start' }]}><Glyph name="eye-off" size={18} /><Txt as="smallStrong">Body weight covered. Tap to show</Txt></Pressable> : <Txt as="small" tone={look.soft}>{`Body weight ${load(78.5, s.settings.unit)}, December 20`}</Txt> : null}
      </View>
    </Page>{now ? <ConfirmSheet method="apple" onClose={() => setNow(false)} onDone={() => { act({ do: 'delete' }); onGone(); }} /> : null}</View>
  );
}
function Situations({ active, onBack, onTurnOn, onPutBack, onLeave }: { active: On | null; onBack: () => void; onTurnOn: (x: Situation, c: readonly Change[], until: string) => void; onPutBack: () => void; onLeave: () => void }) {
  const { s, look } = useForm(), [open, setOpen] = useState<string | null>(null), [group, setGroup] = useState<GroupKey>('workouts'); useScreen(`${NAME}: ${open ? 'a situation, open' : 'situations'}`);
  const line = (id: string, title: string, note: string, inside: ReactNode) => <View key={id} style={open === id ? { backgroundColor: look.lifted, borderRadius: look.corner, paddingHorizontal: 14, marginHorizontal: -14, paddingBottom: 18 } : null}><Pressable testID={`sit-${id}`} accessibilityRole="button" accessibilityState={{ expanded: open === id }} onPress={() => setOpen(open === id ? null : id)} style={({ pressed }) => ({ minHeight: 64, justifyContent: 'center', paddingVertical: 8, opacity: pressed ? 0.6 : 1 })}><Txt as="head">{title}</Txt><Txt as="small" tone={look.soft}>{note}</Txt></Pressable>{open === id ? <Arrive style={{ gap: 12 }}>{inside}</Arrive> : null}</View>;
  return <Page back="Today" onBack={onBack}><View style={{ gap: 6 }}>
    <Txt as="title" style={{ marginBottom: 6 }}>What’s going on?</Txt>
    {active ? <Done text={`On now: ${SITUATIONS.find((x) => x.id === active.id)?.title.toLowerCase()}`} undoLabel="Put back" onUndo={onPutBack} /> : null}
    {SITUATIONS.map((x) => line(x.id, x.title, x.note, <Choice x={x} onTurnOn={onTurnOn} />))}
    {line('phone', 'I’m getting a new phone', 'What comes with you, and what doesn’t', <><Txt>Your plan, workouts and conversations are in your account. Sign in on the new phone and they’re there.</Txt><Txt>{`Your ${kept(s, 'photos').length} photos are only on this phone. Take a copy to bring them along.`}</Txt><CopyMaker quiet /><SignOut unsent /></>)}
    {line('one', 'I just want to change one thing', 'Weights, text, reminders, Coach', <>{(['unit', 'text', 'reminders', 'voice'] as const).map((key) => <View key={key} style={{ gap: 6 }}><Txt as="smallStrong">{SETTING[key]}</Txt><Pick setting={key} /><UndoFor keys={[key]} /></View>)}</>)}
    {line('data', 'I want to see what Form keeps', 'Look inside, or remove something', <><Choose name="Kind of data" value={group} options={GROUP_KEYS.map((g) => ({ value: g, label: GROUPS[g].name }))} onPick={setGroup} testID="kind" /><PlaceMark group={group} /><GroupThings key={group} group={group} first={3} /></>)}
    <Pressable testID="sit-leaving" accessibilityRole="button" onPress={onLeave} style={({ pressed }) => ({ minHeight: 64, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}><Txt as="head">I’m leaving Form</Txt><Txt as="small" tone={look.soft}>Delete the account now, or on a day you choose</Txt></Pressable>
  </View></Page>;
}
function Choice({ x, onTurnOn }: { x: Situation; onTurnOn: (x: Situation, c: readonly Change[], until: string) => void }) {
  const { s, look } = useForm(), fresh = x.changes.filter((c) => s.settings[c.key] !== c.to), [skip, setSkip] = useState<string[]>([]), [until, setUntil] = useState<string>(x.until[0]), go = fresh.filter((c) => !skip.includes(c.key));
  if (!fresh.length) return <Txt>These are already set that way, so there’s nothing to change.</Txt>;
  return <><View>{fresh.map((c) => { const on = !skip.includes(c.key); return <Pressable key={c.key} testID={`incl-${c.key}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => setSkip(on ? [...skip, c.key] : skip.filter((k) => k !== c.key))} style={[st.row, { minHeight: 48 }]}><Glyph name={on ? 'circle-check' : 'circle-dashed'} tone={on ? look.deep : look.soft} /><Txt style={{ flex: 1 }}>{`${SETTING[c.key]}: ${said(c.key, s.settings[c.key] as never)} to ${said(c.key, c.to as never)}`}</Txt></Pressable>; })}</View>
    <Txt as="smallStrong">Until</Txt><Choose name="Until" value={until} options={x.until.map((u) => ({ value: u, label: u }))} onPick={setUntil} /><Button testID={`on-${x.id}`} label="Turn this on" disabled={!go.length} onPress={() => onTurnOn(x, go, until)} /></>;
}

/* The person decides whether there is a wait, and how long. */
const DAYS_OUT = ['January 5', 'January 12', 'January 31'] as const;
function Leave({ onBack, onGone, onPlanned }: { onBack: () => void; onGone: () => void; onPlanned: () => void }) {
  const { act, look } = useForm(), [day, setDay] = useState<string>('Now'), [sure, setSure] = useState(false), later = day !== 'Now'; useScreen(`${NAME}: leaving Form`);
  return <View style={{ flex: 1 }}><Page back="Situations" onBack={onBack} foot={<Button testID="delete" kind="alert" label={later ? `Delete it on ${day}` : 'Delete my account now'} onPress={() => setSure(true)} />}><View style={{ gap: 18 }}>
    <Txt as="title">When should your account be deleted?</Txt>
    <Choose name="When" testID="when" value={day} options={['Now', ...DAYS_OUT].map((d) => ({ value: d, label: d }))} onPick={setDay} />
    <Txt>{later ? `Form works as usual until ${day}. One tap on Today keeps your account. On that day it closes and deleting starts.` : 'It closes on every device as soon as you confirm, and deleting starts. There’s no waiting period unless you choose a day.'}</Txt>
    <View style={{ gap: 8 }}><Txt as="head">Before you go</Txt><CopyMaker quiet makeLabel="Take a copy" /><Membership /></View>
    <View style={{ gap: 8 }}><Txt as="head">Deleted</Txt><Bullets lines={LEAVE.goes} /></View><View style={{ gap: 8 }}><Txt as="head">Stays</Txt><Stays short /></View><Bullets lines={LEAVE.untouched} icon="info" tone={look.soft} />
  </View></Page>{sure ? <ConfirmSheet method="apple" title={later ? `Delete on ${day}` : 'Delete now'} final={later ? `Delete it on ${day}` : undefined} lead={later ? `Nothing is deleted before ${day}. After that day you can’t undo it or sign back in.` : undefined} onClose={() => setSure(false)} onDone={() => { if (later) { act({ do: 'leaveOn', day }); onPlanned(); } else { act({ do: 'delete' }); onGone(); } }} /> : null}</View>;
}
function After({ onClose }: { onClose: () => void }) {
  const { title, body } = useStage(); useScreen(`${NAME}: deletion under way`);
  return <Page foot={<CheckAgain />}><View style={{ gap: 16, paddingTop: 20 }}><Txt as="title">{title}</Txt><Txt>{body}</Txt><Txt as="head">Closed</Txt><ProgressLines only={(t) => t.startsWith('Account')} /><Txt as="head">Your data</Txt><ProgressLines only={(t) => !t.startsWith('Account') && !t.startsWith('Older')} /><Txt as="head">No date yet</Txt><ProgressLines only={(t) => t.startsWith('Older')} /><Membership /><RequestLine /><Link label="Close this" onPress={onClose} style={{ marginLeft: -10 }} /></View></Page>;
}
