// The account: your name, how you get in, where your workouts are, a copy of them, signing out, and deleting for good.
import { useState } from 'react';
import { View } from 'react-native';
import { copyLines, erase, hasPlus, healthLines, sendAll, useAccount, waiting, wayName, withAccount } from '../../whole/areas/account/facts';
import { shortDate } from '../../whole/core/dates';
import { countSets, doneMoves, finishWorkout, nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Buttons, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { SignIn, type Moment, type SignedIn } from '../../whole/SignIn';
import { Choice, Doors, Facts, Inline } from './bits';
import { Whole } from './whole';
import { Board, Part } from './Board';
import { Lineup, Words } from './parts';
import { sayOn } from './Past';
import type { Scene } from './scene';
import { turnTo } from './tokens';

const STAND = { id: 'calf-raise', pose: 'stands' as const, face: turnTo.front };
/** Where the workouts are, as the person says it. */
export function useKept(): Scene {
  const { s } = useForm(), [a] = useAccount(), { sets } = waiting(s), n = s.sessions.length;
  return { ...STAND, title: n ? plural(n, 'workout') : 'No workouts yet', line: sets ? `${plural(sets, 'set')} only on this phone for now` : !n ? 'Your first one is saved by itself' : a.way ? 'Safe in your account' : 'Only on this phone' };
}
/** What happens once someone is in: what waited on this phone is sent, and nothing logged is lost. */
function useEnter() {
  const { s, home, set, say } = useForm(), [a] = useAccount();
  return ({ by, name, email }: SignedIn) => {
    const held = waiting(s).sets, named = !s.profile.name && name ? name : '', hello = named ? `Signed in as ${named}.` : 'Signed in.';
    set((f) => { const sent = withAccount(sendAll(f), { way: by, email: email ?? (a.email || 'alex@example.com') }); return named ? { ...sent, profile: { ...sent.profile, name: named } } : sent; });
    if (s.nav.covers.some((x) => x.name === 'signed-out')) home('today');
    say(held ? `${hello} ${plural(held, 'set')} sent to your account.` : s.sessions.length ? `${hello} Your workouts are in your account.` : hello);
  };
}
export function AccountPage(_: { p: Params }) {
  const { s, go, change } = useForm(), [a, keep] = useAccount(), enter = useEnter(), scene = useKept(), styles = useStyles(), held = waiting(s).sets;
  const name = (text: string) => change(text ? `Your name is now ${text}.` : 'Your name is taken off.', (f) => ({ ...f, profile: { ...f.profile, name: text } }));
  return <Board testID="account" start="half" title="Your account" line={a.way ? `Signed in with ${wayName[a.way]}, ${a.email}` : 'Sign in, and your workouts stay yours if you lose this phone.'} scene={scene} foot={held ? <Button kind="quiet" testID="kept" label="See what is waiting" onPress={() => go('waiting')} /> : undefined}>
    {a.way ? null : <SignIn onDone={enter} />}
    <Part title="Your name"><View style={styles.name}><Inline testID="name" label="Your name" value={s.profile.name} placeholder="Add your name" onDone={name} /></View><Txt role="meta" tone="soft">Tap to change it. Coach and your group use it.</Txt></Part>
    {a.way ? <Part title="Where you are signed in"><Facts of={['This phone, in use now', ...(a.tablet ? ['Your tablet, last used yesterday'] : [])]} /></Part> : null}
    <Doors list={[a.way && a.tablet ? { id: 'tablet', title: 'Sign out your tablet', sub: 'This phone stays in', onPress: () => keep({ tablet: false }, 'The tablet is signed out.') } : null, { id: 'your-data', title: 'Your data', sub: 'See it, or keep a copy', onPress: () => go('your-data') }, a.way && { id: 'sign-out', title: 'Sign out', onPress: () => go('sign-out') }, { id: 'delete', title: a.way ? 'Delete account' : 'Delete everything', sub: 'For good', care: true, onPress: () => go('delete-account') }]} />
  </Board>;
}
/** The ways in, by themselves, for any screen that needs someone to sign in first. */
export function SignInSheet(_: { p: Params }) { const { back } = useForm(), enter = useEnter(), scene = useKept(); return <Board testID="sign-in-sheet" start="full" levels={['half', 'full']} title="Sign in" scene={scene}><SignIn onDone={(who) => { back(); enter(who); }} /></Board>; }
export function SignOut(_: { p: Params }) {
  const { s, go, back, set } = useForm(), [a, keep] = useAccount(), scene = useKept(), held = waiting(s).sets, open = s.live ? countSets(doneMoves(s.live)) : 0, out = () => { back(); if (s.live) set((f) => finishWorkout(f, Date.now())); keep({ way: null }); go('signed-out'); };
  return <Board testID="sign-out-sheet" start="half" title="Sign out?" line={`Everything stays in your account. Sign in with ${a.way ? wayName[a.way] : 'the same way'} to get back to it.`} scene={scene} foot={<Button testID="sign-out-yes" label="Sign out" onPress={out} />} also={<Button kind="quiet" testID="sign-out-no" label="Stay" onPress={back} />}>
    {held ? <Txt tone="care">{`${plural(held, 'set')} not sent yet. They stay on this phone and go to your account the next time you sign in here.`}</Txt> : null}{s.live ? <Txt>{`You have a workout open. ${open ? `The ${plural(open, 'set')} you logged will be saved first.` : 'Nothing is logged in it yet.'}`}</Txt> : null}</Board>;
}
/** Nobody is signed in on this phone: by choice, or because another device did it. */
export function SignedOut({ p }: { p: Params }) {
  const { s, back, home, say } = useForm(), enter = useEnter(), held = waiting(s).sets, away = p.why === 'elsewhere', n = s.sessions.length;
  return <Board testID="signed-out" start="half" levels={['half', 'full']} title={away ? 'This phone was signed out' : 'You’re signed out'} line={away ? 'Someone did it from your tablet. If that wasn’t you, sign in and check your account.' : `${n ? `Your ${plural(n, 'workout')} and your plan are` : 'Your plan is'} safe in your account.`} scene={{ id: 'goblet-squat', title: 'See you soon', pose: 'settles', line: held ? `${plural(held, 'set')} waiting on this phone` : undefined }} foot={<Button kind="quiet" testID="no-account" label="Use it without an account" onPress={() => { back(); home('today'); say('New workouts stay on this phone until you sign in.'); }} />}>
    <SignIn onDone={enter} />{held ? <Txt tone="soft">Nothing is lost. What waits here goes to your account when you sign in.</Txt> : null}</Board>;
}

/* ---------------- a copy ---------------- */
type Which = 'workouts' | 'plan' | 'cues' | 'health';
export function YourData({ p }: { p: Params }) {
  const { s, go, say } = useForm(), styles = useStyles(), [pick, setPick] = useState<Which>(p.pick === 'health' ? 'health' : 'workouts'), first = s.sessions.at(-1), last = s.sessions[0];
  const sets = copyLines(s, nameOf), plan = s.workouts.filter((w) => !w.done).flatMap((w) => w.moves.map((m) => [`${nameOf(m.id)}, ${plural(m.sets.length, 'set')}`, `${w.name}, ${sayOn(w.date)}`])), cues = Object.entries(s.cues).flatMap(([id, list]) => list.map((x) => [x.text, nameOf(id)]));
  const lines: string[][] = { workouts: sets.map(([date, move, n, amount, load]) => [`${move}, set ${n}: ${/^\d+$/.test(amount) ? `${amount} reps` : amount}${load ? `, ${load}` : ''}`, sayOn(date)]), plan, cues, health: healthLines(s) }[pick], id = pick === 'workouts' ? last?.moves[0]?.id : pick === 'plan' ? s.workouts.find((w) => !w.done)?.moves[0]?.id : undefined;
  return <Board testID="your-data" start="half" title="Your data" line={first ? `Yours to keep, since ${sayOn(first.date)}.` : 'What you log will show here.'} scene={{ ...(id ? { id } : STAND), number: true, title: plural(lines.length, pick === 'workouts' ? 'set' : 'line'), line: pick === 'health' ? 'Keep a copy of these somewhere private' : 'in this copy' }} under={<View style={styles.pad}><Words<Which> label="What to copy" testID="copy" options={[{ id: 'workouts', label: 'Workouts' }, { id: 'plan', label: 'Plan' }, { id: 'cues', label: 'Your cues' }, { id: 'health', label: 'Health answers' }]} value={pick} onChange={setPick} /></View>}
    foot={<Button icon="copy" testID="copy-save" label="Save a copy" spoken={`Save form-${pick}.csv, a file any spreadsheet opens`} disabled={!lines.length} onPress={() => say('Your phone asks where to save it. (Sample, no file is made.)')} />}>
    <View style={styles.lines}>{lines.slice(0, 5).map(([a, b], i) => <Whole key={i}><Txt role="bodyStrong" digits>{a}</Txt><Txt role="meta" tone="soft">{b}</Txt></Whole>)}{lines.length > 5 ? <Txt tone="soft">{`And ${plural(lines.length - 5, 'more line', 'more lines')}, in a file any spreadsheet opens.`}</Txt> : null}{lines.length ? null : <Txt tone="soft">{pick === 'health' ? 'If you say something is hard or sore, it shows up here.' : pick === 'cues' ? 'Cues you change show up here.' : 'Nothing here yet.'}</Txt>}</View>
    <Doors list={[pick === 'health' && lines.length ? { id: 'health-change', title: 'Change these answers', onPress: () => go('limits') } : null, { id: 'data-permissions', title: 'Permissions', sub: 'What the phone lets Form use', onPress: () => go('permissions') }, { id: 'data-delete', title: 'Delete my account', sub: 'For good', care: true, onPress: () => go('delete-account') }]} />
  </Board>;
}

/* ---------------- deleting ---------------- */
export function DeleteAccount(_: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), [a] = useAccount(), [sure, setSure] = useState(false), [at, setAt] = useState(0), last = s.sessions[0], sets = countSets(s.sessions.flatMap((x) => x.moves)), m = last?.moves[at];
  return <Board testID="delete-account" start="half" title={a.way ? 'Delete your account' : 'Delete everything'} line="There is no way to get it back." scene={{ ...(m ? { id: m.id, pose: 'settles' as const } : STAND), number: !!sets, title: sets ? plural(sets, 'set') : 'Everything here', line: 'would be gone' }} foot={<Button kind="stop" testID="delete-next" label="Go to the last step" disabled={!sure} onPress={() => go('delete-last')} />}>
    {last ? <View style={styles.bleed}><Lineup testID="delete-moves" label="Your last workout" ids={last.moves.map((x) => x.id)} at={at} onPick={setAt} /></View> : null}
    <Part title="What goes, for good"><Facts icon="x" of={[s.sessions.length ? `${plural(s.sessions.length, 'workout')} and ${plural(sets, 'set')}` : 'Anything you have logged', 'Your plan, goals and cues', 'Your health answers: what is hard, and what is sore', 'Your name and how you sign in', 'Your place in your groups, and your messages there']} /></Part>
    <Part title="What doesn’t"><Facts of={['Apple Health keeps its own numbers.', hasPlus(a) ? 'Apple keeps charging for Plus until you cancel it.' : 'You have no membership, so there is nothing to cancel.']} /></Part>
    <Doors list={[hasPlus(a) && a.plus.kind !== 'ending' ? { id: 'delete-cancel', title: 'Cancel Plus first', care: true, onPress: () => go('cancel-plan') } : null, s.sessions.length ? { id: 'delete-copy', title: 'Keep a copy first', sub: 'Every set, in a file you can open', onPress: () => go('your-data') } : null]} />
    <Choice many testID="delete-sure" title="I know this can’t be undone" on={sure} onPress={() => setSure(!sure)} />
  </Board>;
}
export function DeleteLast(_: { p: Params }) {
  const { s, back, set, go } = useForm(), [a] = useAccount();
  return <Board testID="delete-last" title="Delete it all now?" line={`${s.sessions.length ? `${plural(s.sessions.length, 'workout')} and everything` : 'Everything'} Form knows about you. There is no Undo.${s.live ? ' The workout you have open goes too.' : ''}`} scene={{ ...STAND, title: 'The last step' }} foot={<><Button testID="delete-no" label={a.way ? 'Keep my account' : 'Keep everything'} onPress={back} /><Button kind="stop" testID="delete-yes" label={a.way ? 'Delete my account now' : 'Delete everything now'} onPress={() => { back(); set(erase); go('deleted'); }} /></>} />;
}
export function Deleted(_: { p: Params }) { const { startFirst } = useForm(); return <Board testID="deleted" title="It’s deleted" line="Nothing of yours is left in this app. Thank you for the time you spent here." scene={{ ...STAND, title: 'Take care' }} foot={<Button kind="quiet" testID="start-over" label="Start again as someone new" onPress={startFirst} />} />; }
const useStyles = makeStyles(() => ({ name: { flexDirection: 'row' }, pad: { marginHorizontal: size.gutter }, lines: { gap: space.s12 }, bleed: { marginHorizontal: -size.gutter } }));
/** Each moment of signing in, by itself, so it can be opened and checked. */
export function SignInSet(_: { p: Params }) {
  const { home, say, mine } = useForm(), [{ moment }] = mine('signIn', { moment: 'buttons' as Moment });
  return <Board testID="sign-in-set" start="full" levels={['half', 'full']} title="Sign in to Form" scene={{ ...STAND, title: 'Welcome back' }}><SignIn moment={moment} onDone={() => { home('today'); say('You’re in. This is a preview, so nothing was saved.'); }} /></Board>;
}
