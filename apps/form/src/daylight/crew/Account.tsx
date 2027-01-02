// Your account: where your workouts are kept, how you get in, a copy, signing out and deleting. The first thing said is always whether what you logged is safe.
import { useState } from 'react';
import { View } from 'react-native';
import { shortDate, sayDay } from '../../whole/core/dates';
import { allDone, countSets, doneMoves, finishWorkout, nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { copyLines, erase, hasPlus, healthLines, sendAll, useAccount, waiting, wayName, withAccount } from '../../whole/areas/account/facts';
import { Button, Icon, Stack, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { SignIn, type SignedIn } from '../../whole/SignIn';
import { Face, Still } from './Faces';
import { Me } from './More';
import { Below, Did, Line, Link, Links, Paper, Part, Switch, Words } from './parts';
import { Aside, Full, Points, Top } from './pieces';
import { box, face, wash } from './tokens';

/** This phone and your account, with a line between them that shows what has gone across. */
export function Kept() {
  const { s, go } = useForm(), styles = useStyles(), [a] = useAccount(), { sets } = waiting(s), all = s.sessions.length, joined = !!a.way && !a.offline && !sets;
  const words = sets ? [`${plural(sets, 'set')} only on this phone`, a.offline ? "They go to your account when you're back online." : "Sending didn't work. Form keeps trying."] : a.offline ? ['No internet', 'Workouts still work. New sets stay on this phone.'] : !all ? ['No workouts yet', 'Your first one is saved by itself.'] : a.way ? ['Everything is saved', `${plural(all, 'workout')} in your account.`] : ['Saved on this phone only', 'Sign in to keep them if you lose it.'];
  return <View testID="kept" style={styles.kept}><View aria-hidden style={styles.path}><View style={styles.end}><Face me of={face.entry} /><Still><Txt role="caption" tone="soft">This phone</Txt></Still></View><View style={[styles.way, !joined && styles.wayOpen]} /><View style={styles.end}><View style={[styles.cloud, !joined && styles.cloudOff]}><Icon name={joined ? 'check' : a.offline ? 'wifi-off' : 'lock'} tone={joined ? 'action' : 'soft'} /></View><Still><Txt role="caption" tone="soft">Your account</Txt></Still></View></View>
    <View><Txt role="bodyStrong" tone={a.failed && sets ? 'care' : 'ink'}>{words[0]}</Txt><Txt tone="soft">{words[1]}</Txt></View>{sets || a.offline ? <Links><Link testID="kept-more" label={sets ? 'See which ones' : 'See more'} onPress={() => go('waiting')} /></Links> : null}</View>;
}
/** What happens once someone is in: what waited here is sent, and nothing logged is lost. */
export function useEnter() {
  const { s, home, set, say } = useForm(), [a] = useAccount();
  return ({ by, name, email }: SignedIn) => {
    const held = waiting(s).sets, named = !s.profile.name && name ? name : '', hello = named ? `Signed in as ${named}.` : 'Signed in.';
    set((f) => { const sent = withAccount(sendAll(f), { way: by, email: email ?? (a.email || 'alex@example.com') }); return named ? { ...sent, profile: { ...sent.profile, name: named } } : sent; });
    if (s.nav.covers.some((x) => x.name === 'signed-out')) home('today'); say(held ? `${hello} ${plural(held, 'set')} sent to your account.` : s.sessions.length ? `${hello} Your workouts are in your account.` : hello);
  };
}
export function AccountPage() {
  const { go } = useForm(), [a, keep] = useAccount(), enter = useEnter(), [typing, setTyping] = useState(false);
  return <Paper testID="account" back under={<Links><Link icon="save" testID="your-data" label="See your data, or take a copy" onPress={() => go('your-data')} />{a.way ? <Link icon="log-out" testID="sign-out" label="Sign out" onPress={() => go('sign-out')} /> : null}<Link icon="trash-2" tone="stop" testID="delete" label={a.way ? 'Delete account' : 'Delete everything on this phone'} onPress={() => go('delete-account')} /></Links>}>
    <Me sub="Coach and your group call you this" />{typing ? null : <Kept />}
    {a.way ? <Part title="Signed in"><View><Line title={`With ${wayName[a.way]}`} sub={a.email} left={<Icon name="lock" tone="action" />} last={!a.tablet} />{a.tablet ? <Line last testID="tablet" title="Your tablet" sub="Last used yesterday" left={<Icon name="user-round" tone="action" />} right={<Link label="Sign it out" onPress={() => keep({ tablet: false }, 'The tablet is signed out.')} />} /> : null}</View></Part> : <SignIn onDone={enter} onEmail={setTyping} />}
  </Paper>;
}
export function SignInBelow() { const { back } = useForm(), enter = useEnter(); return <Below testID="sign-in-sheet"><SignIn onDone={(who) => { back(); enter(who); }} /></Below>; }
export function SignOut() {
  const { s, go, back, set } = useForm(), [a, keep] = useAccount(), held = waiting(s).sets, open = s.live ? countSets(doneMoves(s.live)) : 0;
  const out = () => { back(); if (s.live) set((f) => finishWorkout(f, Date.now())); keep({ way: null }); go('signed-out'); };
  return <Below testID="sign-out-sheet" footer={<Button testID="sign-out-yes" label="Sign out" onPress={out} />}>
    {held ? <Aside title={`${plural(held, 'set')} not sent yet`}>They stay on this phone and go to your account the next time you sign in here.</Aside> : null}{s.live ? <Txt role="bodyStrong">{open ? `The ${plural(open, 'set')} in your open workout will be saved first.` : 'Your open workout has nothing logged yet.'}</Txt> : null}
    <Txt>{s.sessions.length ? `Your ${plural(s.sessions.length, 'workout')} and your plan stay in your account. Sign in with ${a.way ? wayName[a.way] : 'the same way'} to get back to them.` : 'Your plan stays in your account.'}</Txt><Links><Link label="Stay signed in" testID="stay" onPress={back} /></Links></Below>;
}
export function SignedOut({ p }: { p: Params }) {
  const { s, back, home, say } = useForm(), held = waiting(s).sets, away = p.why === 'elsewhere', enter = useEnter(), [typing, setTyping] = useState(false);
  return <Full testID="signed-out" footer={typing ? undefined : <Button kind="quiet" testID="no-account" label="Use Form without an account" onPress={() => { back(); home('today'); say('New workouts stay on this phone until you sign in.'); }} />}>
    {typing ? null : <Top title={away ? 'This phone was signed out' : "You're signed out"} sub={away ? "Someone signed it out from your tablet. If that wasn't you, sign in and check your account." : s.sessions.length ? `Your ${plural(s.sessions.length, 'workout')} and your plan are safe in your account.` : 'Your plan is safe in your account.'} />}{held && !typing ? <Aside kind="calm" title={`${plural(held, 'set')} waiting on this phone`}>Nothing is lost. They go to your account when you sign in.</Aside> : null}<SignIn onDone={enter} onEmail={setTyping} /></Full>;
}
/** Which sets have not been sent, as they were logged. */
export function Waiting() {
  const { s, set, back, say } = useForm(), [a] = useAccount(), { sessions, live, sets } = waiting(s), send = () => { back(); set(sendAll); say(sets ? `${a.offline ? 'Back online. ' : ''}${plural(sets, 'set')} sent to your account.` : "You're back online."); };
  return <Below testID="waiting" footer={a.offline || sets ? <Button kind="quiet" icon="rotate-cw" testID="send" label="Try again now" onPress={send} /> : undefined}>
    <Txt>{a.offline ? "There is no internet here. Keep going: workouts, weights and rest all work without it. Coach and your group wait until you're back." : sets ? "We couldn't send these to your account. They are safe on this phone, and Form keeps trying." : 'Everything you logged is in your account.'}</Txt>
    {live.length && s.live ? <Part title={`${s.live.name}, ${allDone(s.live) ? 'every set done' : 'still open'}`}>{live.map((m, i) => <Did key={i} m={m} />)}</Part> : null}{sessions.map((x) => <Part key={x.id} title={`${x.name}, ${sayDay(x.date)}`}>{x.moves.map((m, i) => <Did key={i} m={m} />)}</Part>)}</Below>;
}

/* ---------------- a copy, and deleting ---------------- */

type What = 'workouts' | 'plan' | 'cues' | 'health';
export function YourData({ p }: { p: Params }) {
  const { s, go, say } = useForm(), styles = useStyles(), [pick, setPick] = useState<What>(p.pick === 'health' ? 'health' : 'workouts'), [ready, setReady] = useState(false), lines = copyLines(s, nameOf), first = s.sessions.at(-1), health = healthLines(s);
  const list: [string, string][] = pick === 'workouts' ? s.sessions.map((x) => [`${x.name}, ${shortDate(x.date)}`, x.moves.map((m) => nameOf(m.id)).join(', ')]) : pick === 'plan' ? s.workouts.filter((w) => !w.done).map((w) => [`${w.name}, ${shortDate(w.date)}`, w.moves.map((m) => `${nameOf(m.id)}, ${plural(m.sets.length, 'set')}`).join('. ')]) : pick === 'cues' ? Object.entries(s.cues).map(([id, cues]) => [nameOf(id), cues.map((x) => x.text).join('. ')]) : health.map((x) => [x[0], x[1]]), some = pick === 'health' ? list.length : 3;
  return <Paper testID="your-data" back footer={<Button icon={ready ? 'save' : 'copy'} testID={ready ? 'copy-save' : 'copy-make'} label={ready ? `Save form-${pick}.csv` : 'Make a copy'} disabled={!list.length} onPress={() => (ready ? say('Your phone asks where to save it. (Sample, no file is made.)') : setReady(true))} />} under={<Links><Link icon="lock" testID="to-permissions" label="What your phone lets Form use" onPress={() => go('permissions')} /><Link icon="trash-2" tone="stop" testID="to-delete" label="Delete it all" onPress={() => go('delete-account')} /></Links>}>
    <Top title="Your data" sub={first ? `${plural(s.sessions.length, 'workout')} and ${plural(lines.length, 'set')} since ${shortDate(first.date)}. Yours to keep, with or without an account.` : 'Nothing is logged yet. What you log shows here.'} />
    <Words label="What to copy" testID="copy" options={[{ id: 'workouts', label: 'Workouts' }, { id: 'plan', label: 'Plan' }, { id: 'cues', label: 'Your cues' }, { id: 'health', label: 'Health answers' }]} value={pick} onChange={(x) => { setPick(x); setReady(false); }} />
    {list.length ? <View>{list.slice(0, some).map(([a, b], i) => <Line key={`${a}-${i}`} last={i === Math.min(some, list.length) - 1} title={a} sub={b} />)}</View> : <Txt tone="soft">{pick === 'health' ? 'You have not said anything is hard or sore.' : pick === 'cues' ? 'You have not changed any cues.' : pick === 'plan' ? 'Nothing is planned.' : 'No workouts yet.'}</Txt>}
    {list.length > some ? <Txt tone="soft">{`And ${list.length - some} more in the copy.`}</Txt> : null}{pick === 'health' && list.length ? <><Txt tone="soft">A copy is an ordinary file anyone can open, so keep it somewhere private.</Txt><Links><Link testID="health-change" label="Change these answers" onPress={() => go('limits')} /></Links></> : null}
    {ready ? <Txt role="bodyStrong" tone="action" accessibilityLiveRegion="polite" style={styles.strong}>Your copy is ready. It opens in any spreadsheet.</Txt> : null}</Paper>;
}
export function DeleteAccount() {
  const { s, go } = useForm(), [a] = useAccount(), [sure, setSure] = useState(false), sets = countSets(s.sessions.flatMap((x) => x.moves)), plus = hasPlus(a) && a.plus.kind !== 'ending';
  return <Paper testID="delete-account" back footer={<Button kind="stop" testID="delete-next" label="Go to the last step" disabled={!sure} onPress={() => go('delete-last')} />} later={!sure}>
    <Top title={a.way ? 'Delete your account' : 'Delete everything'} />
    <Part title="What goes, for good"><Points icon="x" tone="stop" list={[s.sessions.length ? `${plural(s.sessions.length, 'workout')} and ${plural(sets, 'set')}` : 'Anything you logged', 'Your plan, goals and cues', 'Your health answers: what is hard, and what is sore', 'Your name and how you sign in', 'Your place in your groups, and your messages there']} /></Part>
    <Part title="What stays"><Txt>{`Apple Health keeps its own numbers. ${plus ? 'Apple also keeps charging for Plus until you cancel it.' : ''}`}</Txt><Links>{plus ? <Link testID="delete-cancel" label="Cancel Plus first" onPress={() => go('cancel-plan')} /> : null}{s.sessions.length ? <Link icon="save" testID="delete-copy" label="Keep a copy first" onPress={() => go('your-data')} /> : null}</Links></Part>
    <Switch testID="delete-sure" title="I know this cannot be undone" on={sure} onChange={setSure} /></Paper>;
}
export function DeleteLast() {
  const { s, back, set, go } = useForm(), [a] = useAccount();
  return <Below testID="delete-last" footer={<Stack gap="s8"><Button testID="delete-no" label={a.way ? 'Keep my account' : 'Keep everything'} onPress={back} /><Button kind="stop" testID="delete-yes" label={a.way ? 'Delete my account now' : 'Delete everything now'} onPress={() => { back(); set(erase); go('deleted'); }} /></Stack>}>
    <Txt>{`${s.sessions.length ? `This deletes ${plural(s.sessions.length, 'workout')} and everything else Form knows about you.` : 'This deletes everything Form knows about you.'} There is no Undo.${s.live ? ' The workout you have open goes too.' : ''}`}</Txt></Below>;
}
export function Deleted() { const { startFirst } = useForm(); return <Full testID="deleted" middle footer={<Button kind="quiet" testID="start-over" label="Start again as someone new" onPress={startFirst} />}><Top title="It's deleted" sub="Nothing of yours is left in this app. Thank you for the time you spent here." /></Full>; }
const useStyles = makeStyles(({ c }) => ({
  kept: { gap: space.s16 }, path: { flexDirection: 'row', alignItems: 'flex-start' }, end: { alignItems: 'center', gap: space.s4, minWidth: box.labelRoom }, way: { flex: 1, height: box.underline, marginTop: face.entry / 2 - box.thin, borderRadius: box.underline, backgroundColor: c.action }, wayOpen: { backgroundColor: c.line }, cloud: { width: face.entry, height: face.entry, borderRadius: face.entry / 2, backgroundColor: wash.leaf, alignItems: 'center', justifyContent: 'center' }, cloudOff: { backgroundColor: wash.sand }, strong: { fontWeight: '700' as const },
}));
