// The person's account: their name, how they get in, where their workouts are kept, a copy, signing out, and deleting for good.
import { useEffect, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useInputType } from '../../../variants/a/theme';
import { shortDate } from '../../core/dates';
import { countSets, doneMoves, finishWorkout, nameOf, plural } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Params } from '../../core/types';
import { Button, Chip, Chips, Empty, Field, Icon, Note, Page, Row, Rows, Section, Stack, Toggle, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useSpot } from '../../place';
import { copyLines, erase, hasPlus, healthLines, sendAll, useAccount, waiting, wayName, type Way } from './facts';
import { Face } from './More';
import { PhoneAsks, Points, SheetPage, SignIn } from './parts';
import { Kept } from './Trouble';
import { sizes } from './tokens';

export function AccountPage() {
  const { s, go } = useForm(), [a, keep] = useAccount();
  return <Page testID="account" title="Your account">
    <Name />
    {a.way ? <>
      <Kept />
      <Section title="Signed in"><Rows>
        <Row icon="lock" title={`With ${wayName[a.way]}`} sub={a.email} />
        <Row icon="check" title="This phone" sub="In use now" />
        {a.tablet ? <Row icon="user-round" testID="tablet" title="Your tablet" sub="Last used yesterday. Tap to sign it out" plain onPress={() => keep({ tablet: false }, 'The tablet is signed out.')} /> : null}
      </Rows></Section>
    </> : <Section title="Keep your workouts safe"><Txt>Your workouts are only on this phone. Sign in and they are still yours if you lose it or get a new one.</Txt><SignIn /></Section>}
    <Rows>
      <Row icon="save" testID="your-data" title="Your data" sub="See it, or keep a copy" onPress={() => go('your-data')} />
      {a.way ? <Row icon="log-out" testID="sign-out" title="Sign out" onPress={() => go('sign-out')} /> : null}
      <Row icon="trash-2" testID="delete" tone="stop" title={a.way ? 'Delete account' : 'Delete everything on this phone'} onPress={() => go('delete-account')} />
    </Rows>
    {s.sessions.length ? null : <Txt tone="soft">You have no workouts yet. Your first one will be kept here.</Txt>}
  </Page>;
}
/** The name is changed right where it stands. */
function Name() {
  const { s, change } = useForm(), { c } = useLook(), styles = useStyles(), type = useInputType('sectionTitle'), [words, setWords] = useState(s.profile.name);
  useEffect(() => setWords(s.profile.name), [s.profile.name]);
  const save = () => { const name = words.trim(); if (name === s.profile.name) { setWords(name); return; } change(name ? `Your name is now ${name}.` : 'Your name is taken off.', (f) => ({ ...f, profile: { ...f.profile, name } })); };
  return <View style={styles.name}><Face name={words} /><View style={styles.grow}><TextInput testID="name" accessibilityLabel="Your name" accessibilityHint="Tap to change it" value={words} placeholder="Add your name" placeholderTextColor={c.soft} onChangeText={setWords} onBlur={save} onSubmitEditing={save} returnKeyType="done" maxLength={60} {...type.scaling} style={[type.style, styles.nameInput]} /><Txt role="meta" tone="soft">Used by Coach and your group</Txt></View><Icon name="pencil" tone="soft" box={size.iconSmall} /></View>;
}

/* ---------------- signing in and out ---------------- */

const SAMPLE_CODE = '482913';
export function SignInSheet({ p }: { p: Params }) {
  const { s, back, home, set, say } = useForm(), [a, keep] = useAccount(), way = (p.way ?? 'apple') as Way, [email, setEmail] = useState(''), [code, setCode] = useState(''), [sent, setSent] = useState(false), [no, setNo] = useState(false), wasOut = s.nav.covers.some((x) => x.name === 'signed-out');
  const enter = () => { back(); const n = waiting(s).sets; set(sendAll); keep({ way, email: way === 'email' ? email.trim() : a.email || 'alex@example.com' }); if (wasOut) home('today'); say(n ? `Signed in. ${plural(n, 'set')} sent to your account.` : s.sessions.length ? 'Signed in. Your workouts are in your account.' : 'Signed in.'); };
  if (way !== 'email') return <SheetPage testID="sign-in-sheet">{no ? <Note title="You’re not signed in">Nothing was shared. You can try another way, or keep using Form without an account.</Note> : <PhoneAsks who={wayName[way]} asks={`Sign in to Form with ${wayName[way]}?`} yes="Continue" no="Cancel" onYes={enter} onNo={() => setNo(true)} />}</SheetPage>;
  const good = /^\S+@\S+\.\S+$/.test(email.trim()), wrong = code.length >= 6 && code !== SAMPLE_CODE;
  return <SheetPage testID="sign-in-sheet" footer={sent ? <Button testID="code-go" label="Sign in" disabled={code !== SAMPLE_CODE} onPress={enter} /> : <Button testID="email-go" label="Send me a code" disabled={!good} onPress={() => setSent(true)} />}>
    {sent ? <><Txt>{`If ${email.trim()} can be used here, a code is on its way.`}</Txt><Field label="Six numbers from the email" testID="email-code" value={code} keyboardType="number-pad" maxLength={6} onChangeText={setCode} />{wrong ? <Txt tone="care" accessibilityLiveRegion="polite">Those numbers didn’t match. Check the newest email.</Txt> : <Txt role="meta" tone="soft">{`Sample code: ${SAMPLE_CODE}`}</Txt>}<Button kind="plain" small label="Use a different email" onPress={() => { setSent(false); setCode(''); }} /></>
      : <><Field label="Your email" testID="email" value={email} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} onChangeText={setEmail} /><Txt tone="soft">We send a code, so there is no password to remember.</Txt></>}</SheetPage>;
}
export function SignOut() {
  const { s, go, back, set } = useForm(), [a, keep] = useAccount(), held = waiting(s).sets, open = s.live ? countSets(doneMoves(s.live)) : 0;
  const out = () => { back(); if (s.live) set((f) => finishWorkout(f, Date.now())); keep({ way: null }); go('signed-out'); };
  return <SheetPage testID="sign-out-sheet" footer={<Stack gap="s8"><Button testID="sign-out-yes" label="Sign out" onPress={out} /><Button kind="quiet" label="Stay signed in" onPress={back} /></Stack>}>
    {held ? <Note kind="care" icon="wifi-off" title={`${plural(held, 'set')} not sent yet`}>They stay on this phone and go to your account the next time you sign in here.</Note> : null}
    {s.live ? <Note icon="dumbbell" title="You have a workout open">{open ? `The ${plural(open, 'set')} you logged will be saved first.` : 'Nothing is logged in it yet.'}</Note> : null}
    <Txt>{s.sessions.length ? `Your ${plural(s.sessions.length, 'workout')} and your plan stay in your account. Sign in with ${a.way ? wayName[a.way] : 'the same way'} to get back to them.` : 'Your plan stays in your account.'}</Txt></SheetPage>;
}
/** Shown when nobody is signed in on this phone: by choice, or because another device did it. */
export function SignedOut({ p }: { p: Params }) {
  const { s, back, home, say } = useForm(), styles = useStyles(), { top, bottom } = useSpot(), held = waiting(s).sets, away = p.why === 'elsewhere';
  return <View testID="signed-out" style={styles.cover}><ScrollView contentContainerStyle={[styles.coverIn, { paddingTop: top + space.s48, paddingBottom: bottom + space.s24 }]}>
    <Stack gap="s12"><Txt role="display" accessibilityRole="header">{away ? 'This phone was signed out' : 'You’re signed out'}</Txt>
      <Txt>{away ? 'Someone signed it out from your tablet. If that wasn’t you, sign in and check your account.' : s.sessions.length ? `Your ${plural(s.sessions.length, 'workout')} and your plan are safe in your account.` : 'Your plan is safe in your account.'}</Txt>
      {held ? <Note icon="check" title={`${plural(held, 'set')} waiting on this phone`}>Nothing is lost. They go to your account when you sign in.</Note> : null}</Stack>
    <Stack gap="s20"><SignIn /><Button kind="quiet" testID="no-account" label="Use Form without an account" onPress={() => { back(); home('today'); say('New workouts stay on this phone until you sign in.'); }} /></Stack>
  </ScrollView></View>;
}

/* ---------------- a copy ---------------- */

export function YourData({ p }: { p: Params }) {
  const { s, go, say } = useForm(), styles = useStyles(), { roomy, narrow } = useLook(), [pick, setPick] = useState<'workouts' | 'plan' | 'cues' | 'health'>(p.pick === 'health' ? 'health' : 'workouts'), [ready, setReady] = useState(false), lines = copyLines(s, nameOf), sets = lines.length, first = s.sessions.at(-1);
  const plan = s.workouts.filter((w) => !w.done).flatMap((w) => w.moves.map((m) => [w.date, w.name, nameOf(m.id), `${m.sets.length} sets`])), cues = Object.entries(s.cues).flatMap(([id, list]) => list.map((x) => [nameOf(id), x.text]));
  const table = { workouts: { head: ['Date', 'Movement', 'Set', 'Reps', 'Weight'], lines }, plan: { head: ['Date', 'Workout', 'Movement', 'Sets'], lines: plan }, cues: { head: ['Movement', 'Your cue'], lines: cues }, health: { head: ['What is hard or sore', 'Your answer'], lines: healthLines(s) } }[pick], dated = pick === 'workouts' || pick === 'plan', some = pick === 'health' ? table.lines.length : roomy || narrow ? 3 : 5;
  return <Page testID="your-data" title="Your data">
    {first ? <Txt>{`${plural(s.sessions.length, 'workout')} and ${plural(sets, 'set')} since ${shortDate(first.date)}. They are yours to keep, with or without an account.`}</Txt> : <Txt>Nothing is logged yet. What you log will show here, and you can take a copy any time.</Txt>}
    <Section title="Take a copy">
      <Chips label="What to copy">{([['workouts', 'Workouts'], ['plan', 'Plan'], ['cues', 'Your cues'], ['health', 'Health answers']] as const).map(([id, label]) => <Chip key={id} role="radio" testID={`copy-${id}`} label={label} on={pick === id} onPress={() => { setPick(id); setReady(false); }} />)}</Chips>
      {table.lines.length ? <View style={styles.table}>{roomy || narrow ? table.lines.slice(0, some).map((line, i) => <View key={i} style={styles.tableLine}><Txt role="meta" digits style={styles.grow}>{line.filter(Boolean).map((x, n) => (n === 0 && dated ? shortDate(x) : pick === 'workouts' && n === 2 ? `set ${x}` : pick === 'workouts' && n === 3 && /^\d+$/.test(x) ? `${x} reps` : x)).join(', ')}</Txt></View>)
        : [table.head, ...table.lines.slice(0, some)].map((line, i) => <View key={i} style={styles.tableLine}>{line.map((x, n) => <Txt key={n} role="caption" tone={i ? 'ink' : 'soft'} digits numberOfLines={pick === 'health' ? undefined : 1} style={[styles.cell, /Movement|Workout|cue/.test(table.head[n]) && styles.cellWide]}>{n === 0 && i && dated ? shortDate(x) : x}</Txt>)}</View>)}
        {table.lines.length > some ? <Txt role="caption" tone="soft" style={styles.more}>{`and ${plural(table.lines.length - some, 'more line', 'more lines')}`}</Txt> : null}</View> : <Empty title="Nothing here yet">{pick === 'health' ? 'If you say something is hard or sore, it shows up here.' : pick === 'cues' ? 'Cues you change show up here.' : pick === 'plan' ? 'Workouts you plan show up here.' : 'Your first workout will show up here.'}</Empty>}
      {pick === 'health' && table.lines.length ? <><Txt role="meta" tone="soft">Form uses these to pick movements that suit you. A copy is an ordinary file anyone can open, so keep it somewhere private.</Txt><Button kind="plain" small testID="health-change" label="Change these answers" onPress={() => go('body')} /></> : null}
      {ready ? <Rows><Row icon="check" testID="copy-save" title={`form-${pick}.csv`} sub="Ready. Opens in any spreadsheet" right="Save" onPress={() => say('Your phone asks where to save it. (Sample, no file is made.)')} /></Rows> : <Button kind="quiet" icon="copy" testID="copy-make" label="Make the copy" disabled={!table.lines.length} onPress={() => setReady(true)} />}
    </Section>
    <Rows><Row icon="lock" title="What the phone lets Form use" sub="Camera, microphone, health" onPress={() => go('permissions')} /><Row icon="trash-2" tone="stop" title="Delete my account" onPress={() => go('delete-account')} /></Rows>
  </Page>;
}

/* ---------------- deleting ---------------- */

export function DeleteAccount() {
  const { s, go } = useForm(), [a] = useAccount(), [sure, setSure] = useState(false), sets = countSets(s.sessions.flatMap((x) => x.moves));
  return <Page testID="delete-account" title={a.way ? 'Delete your account' : 'Delete everything'}>
    <Section title="What goes, for good"><Points icon="x" list={[s.sessions.length ? `${plural(s.sessions.length, 'workout')} and ${plural(sets, 'set')}` : 'Anything you have logged', 'Your plan, goals and cues', 'Your health answers: what is hard, and what is sore', 'Your name and how you sign in', 'Your place in your groups, and your messages there']} /></Section>
    <Section title="What doesn’t"><Points icon="info" list={['Apple Health keeps its own numbers.', hasPlus(a) ? 'Apple keeps charging for Plus until you cancel it.' : 'You have no membership, so there is nothing to cancel.']} />{hasPlus(a) && a.plus.kind !== 'ending' ? <Button kind="quiet" testID="delete-cancel" label="Cancel Plus first" onPress={() => go('cancel-plan')} /> : null}</Section>
    {s.sessions.length ? <Rows><Row icon="save" title="Keep a copy first" sub="Every set, in a file you can open" onPress={() => go('your-data')} /></Rows> : null}
    <Stack gap="s12"><Rows><Toggle testID="delete-sure" title="I know this can’t be undone" on={sure} onChange={setSure} /></Rows><Button kind="stop" testID="delete-next" label="Go to the last step" disabled={!sure} onPress={() => go('delete-last')} /></Stack>
  </Page>;
}
export function DeleteLast() {
  const { s, back, set, go } = useForm(), [a] = useAccount();
  return <SheetPage testID="delete-last" footer={<Stack gap="s8"><Button kind="stop" testID="delete-yes" label={a.way ? 'Delete my account now' : 'Delete everything now'} onPress={() => { back(); set(erase); go('deleted'); }} /><Button kind="quiet" testID="delete-no" label={a.way ? 'Keep my account' : 'Keep everything'} onPress={back} /></Stack>}>
    <Txt>{s.sessions.length ? `Tapping the red button deletes ${plural(s.sessions.length, 'workout')} and everything else Form knows about you. There is no Undo.` : 'Tapping the red button deletes everything Form knows about you. There is no Undo.'}</Txt>{s.live ? <Note kind="care" icon="dumbbell" title="You have a workout open">It is deleted too.</Note> : null}</SheetPage>;
}
export function Deleted() {
  const { startFirst } = useForm(), styles = useStyles(), { top, bottom } = useSpot();
  return <View testID="deleted" style={styles.cover}><ScrollView contentContainerStyle={[styles.coverIn, { paddingTop: top + space.s48, paddingBottom: bottom + space.s24 }]}><Stack gap="s12"><Txt role="display" accessibilityRole="header">It’s deleted</Txt><Txt>Nothing of yours is left in this app. Thank you for the time you spent here.</Txt></Stack><Button kind="quiet" testID="start-over" label="Start again as someone new" onPress={startFirst} /></ScrollView></View>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, name: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, nameInput: { color: c.ink, minHeight: size.target, width: '100%' },
  cover: { flex: 1, backgroundColor: c.page }, coverIn: { flexGrow: 1, justifyContent: 'space-between', paddingHorizontal: size.gutter, gap: space.s32 },
  table: { backgroundColor: c.panel, borderRadius: size.card, borderWidth: size.line, borderColor: c.line, paddingHorizontal: space.s16, paddingVertical: space.s8 }, tableLine: { flexDirection: 'row', gap: space.s8, paddingVertical: space.s8, borderBottomWidth: size.line, borderBottomColor: c.line }, cell: { flex: 1, minWidth: 0 }, cellWide: { flex: 2 }, more: { paddingTop: space.s8 },
}));
