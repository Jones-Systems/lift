// The account: who you are, where your sets are kept, a copy of them, signing out, deleting, and help when something goes wrong.
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { copyLines, erase, hasPlus, healthLines, sayPlus, sendAll, useAccount, waiting, wayName, withAccount } from '../../whole/areas/account/facts';
import { longDay, sayDay, shortDate } from '../../whole/core/dates';
import { countSets, doneMoves, finishWorkout, nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { DoneMove, Params } from '../../whole/core/types';
import { Button, Icon, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { bodyCredit, figureCredit } from '../../whole/person';
import { SignIn, type Moment, type SignedIn } from '../../whole/SignIn';
import { useGlance, useOpen } from './glance';
import { Aside, Main, Name, Next, OnOff, Opens, Points, Questions, Title, Type } from './more';
import { Band, Big, Flat, Link, Part, Sets, Words } from './parts';
import { sizes } from './tokens';

/* ---------------- who you are ---------------- */

export function Account() {
  const { s } = useForm(), open = useOpen(), [a, keep] = useAccount(), enter = useEnter();
  return <Flat testID="account"><Main gap="wide"><Who /><Kept />
    {a.way ? null : <Part title="Keep your workouts safe"><Txt>Your workouts are only on this phone. Sign in and they are still yours if you lose it or get a new one.</Txt><SignIn onDone={enter} /></Part>}</Main>
    <Band>{a.way ? <Part title="Signed in"><Txt>{`With ${wayName[a.way]}, ${a.email}`}</Txt><Txt tone="soft">This phone is in use now.</Txt>{a.tablet ? <Opens testID="tablet" title="Your tablet" sub="Last used yesterday. Tap to sign it out" icon="log-out" onPress={() => keep({ tablet: false }, 'The tablet is signed out.')} /> : null}</Part> : null}
      <View><Opens testID="account-membership" big title="Membership" sub={sayPlus(a.plus)} onPress={() => open('membership')} /><Opens testID="your-data" big title="Your data" sub="See it, or keep a copy" onPress={() => open('your-data')} />{a.way ? <Opens testID="sign-out" big title="Sign out" onPress={() => open('sign-out')} /> : null}<Opens testID="delete" big title={a.way ? 'Delete account' : 'Delete everything on this phone'} onPress={() => open('delete-account')} /></View></Band></Flat>;
}
/** The name is changed right where it stands. */
function Who() {
  const { s, change } = useForm(), { c } = useLook(), styles = useStyles(), type = useInputType('pageTitle'), [words, setWords] = useState(s.profile.name);
  useEffect(() => setWords(s.profile.name), [s.profile.name]);
  const save = () => { const name = words.trim(); if (name === s.profile.name) { setWords(name); return; } change(name ? `Your name is now ${name}.` : 'Your name is taken off.', (f) => ({ ...f, profile: { ...f.profile, name } })); };
  return <View style={styles.row}><Name name={words.trim() || '?'} /><View style={styles.grow}><TextInput testID="name" accessibilityLabel="Your name" accessibilityHint="Tap to change it" value={words} placeholder="Add your name" placeholderTextColor={c.soft} onChangeText={setWords} onBlur={save} onSubmitEditing={save} returnKeyType="done" maxLength={60} {...type.scaling} style={[type.style, styles.name]} /><Txt role="meta" tone="soft">Used by Coach and your group. Tap it to change it.</Txt></View></View>;
}
/** Says plainly where someone's workouts are. */
function Kept() {
  const { s } = useForm(), open = useOpen(), styles = useStyles(), [a] = useAccount(), { sets } = waiting(s), all = s.sessions.length, bad = !!sets || a.offline;
  const title = sets ? `${plural(sets, 'set')} only on this phone` : a.offline ? 'No internet' : !all ? 'No workouts yet' : a.way ? 'Everything is saved' : 'Saved on this phone only', sub = sets ? (a.offline ? 'They go to your account when you’re back online' : 'Sending didn’t work. Tap to try again') : a.offline ? 'Workouts still work. New sets stay on this phone' : !all ? 'Your first one will be saved by itself' : a.way ? `${plural(all, 'workout')} in your account` : 'Sign in to keep them if you lose it', mark = <View style={[styles.mark, !bad && all > 0 && !!a.way && styles.markOn]}><Icon name={a.offline ? 'wifi-off' : sets ? 'circle-alert' : all && a.way ? 'check' : 'info'} tone={!bad && all && a.way ? 'onAction' : 'ink'} /></View>;
  return bad ? <Opens testID="kept" big title={title} sub={sub} left={mark} onPress={() => open('waiting')} /> : <View testID="kept" style={styles.row}>{mark}<View style={styles.grow}><Big as={sizes.name}>{title}</Big><Txt role="meta" tone="soft">{sub}</Txt></View></View>;
}

/* ---------------- in and out ---------------- */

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
export function SignInPage() {
  const { back } = useForm(), enter = useEnter();
  return <Flat testID="sign-in-sheet"><Main gap="wide"><Title sub="Your plan, your workouts and your coach follow you to any phone.">Sign in</Title><SignIn onDone={(who) => { back(); enter(who); }} /></Main></Flat>;
}
/** The shared sign-in set by itself, so each of its moments can be opened and checked. */
export function SignInSet() {
  const { mine, home, say, back } = useForm(), [{ moment }] = mine('signIn', { moment: 'buttons' as Moment }), own = ['email', 'wrong', 'new', 'forgot', 'sent'].includes(moment);
  return <Flat testID="sign-in-set"><Main gap="wide">{own ? null : <Title>Sign in to Form</Title>}<SignIn moment={moment} onDone={() => { home('today'); say('You’re in. This is a preview, so nothing was saved.'); }} /><Link testID="sign-in-close" label="Not now" onPress={back} /></Main></Flat>;
}
export function SignOut() {
  const { s, go, back, set } = useForm(), { floor } = useGlance(), [a, keep] = useAccount(), held = waiting(s).sets, open = s.live ? countSets(doneMoves(s.live)) : 0;
  const out = () => { back(); if (s.live) set((f) => finishWorkout(f, Date.now())); keep({ way: null }); go('signed-out'); };
  return <Flat testID="sign-out-sheet" floor={floor} foot={<Next testID="sign-out-yes" label="Sign out" onPress={out} />}><Main gap="wide"><Title sub={s.sessions.length ? `Your ${plural(s.sessions.length, 'workout')} and your plan stay in your account. Sign in with ${a.way ? wayName[a.way] : 'the same way'} to get back to them.` : 'Your plan stays in your account.'}>Sign out?</Title>
    {held ? <Aside icon="wifi-off">{`${plural(held, 'set')} not sent yet. They stay on this phone and go to your account the next time you sign in here.`}</Aside> : null}{s.live ? <Aside tone="plain" icon="dumbbell">{`You have a workout open. ${open ? `The ${plural(open, 'set')} you logged will be saved first.` : 'Nothing is logged in it yet.'}`}</Aside> : null}<Link testID="sign-out-no" label="Stay signed in" onPress={back} /></Main></Flat>;
}
/** Shown when nobody is signed in on this phone: by choice, or because another device did it. */
export function SignedOut({ p }: { p: Params }) {
  const { s, back, home, say } = useForm(), held = waiting(s).sets, away = p.why === 'elsewhere', enter = useEnter();
  return <Flat testID="signed-out"><Main gap="wide"><Title sub={away ? 'Someone signed it out from your tablet. If that wasn’t you, sign in and check your account.' : s.sessions.length ? `Your ${plural(s.sessions.length, 'workout')} and your plan are safe in your account.` : 'Your plan is safe in your account.'}>{away ? 'This phone was signed out' : 'You’re signed out'}</Title>
    {held ? <Aside tone="plain" icon="check">{`${plural(held, 'set')} waiting on this phone. They go to your account when you sign in.`}</Aside> : null}<SignIn onDone={enter} /><Link testID="no-account" label="Use Form without an account" onPress={() => { back(); home('today'); say('New workouts stay on this phone until you sign in.'); }} /></Main></Flat>;
}

/* ---------------- a copy, and deleting ---------------- */

const copies = [{ id: 'workouts', label: 'Workouts' }, { id: 'plan', label: 'Plan' }, { id: 'cues', label: 'Your cues' }, { id: 'health', label: 'Health answers' }] as const; type Copy = (typeof copies)[number]['id'];
const nothing: Record<Copy, string> = { workouts: 'Your first workout will show up here.', plan: 'Workouts you plan show up here.', cues: 'Cues you change show up here.', health: 'If you say something is hard or sore, it shows up here.' };
export function YourData({ p }: { p: Params }) {
  const { s, say } = useForm(), open = useOpen(), styles = useStyles(), [pick, setPick] = useState<Copy>(p.pick === 'health' ? 'health' : 'workouts'), [ready, setReady] = useState(false), lines = copyLines(s, nameOf), first = s.sessions.at(-1);
  const plan = s.workouts.filter((w) => !w.done).map((w) => ({ at: `${longDay(w.date)}, ${shortDate(w.date)}`, name: w.name, moves: w.moves })), cues = Object.entries(s.cues).flatMap(([id, list]) => list.map((x) => [nameOf(id), x.text])), health = healthLines(s), some = { workouts: s.sessions.length, plan: plan.length, cues: cues.length, health: health.length }[pick];
  const logs = (pick === 'plan' ? plan : s.sessions.map((x) => ({ at: `${longDay(x.date)}, ${shortDate(x.date)}`, name: x.name, moves: x.moves }))).slice(0, 2);
  return <Flat testID="your-data"><Main gap="wide"><Title sub={first ? `${plural(s.sessions.length, 'workout')} and ${plural(lines.length, 'set')} since ${shortDate(first.date)}. They are yours to keep, with or without an account.` : 'What you log will show here, and you can take a copy any time.'}>Your data</Title>
    <View style={styles.list}><Words label="What to copy" testID="copy" options={copies} value={pick} onChange={(id) => { setPick(id); setReady(false); }} />
      {!some ? <Txt tone="soft">{`Nothing here yet. ${nothing[pick]}`}</Txt> : pick === 'cues' || pick === 'health' ? (pick === 'cues' ? cues : health).map(([a, b], i) => <View key={i}><Txt role="bodyStrong">{a}</Txt><Txt tone="soft">{b}</Txt></View>) : <>{logs.map((x) => <LogList key={x.at + x.name} title={`${x.name}. ${x.at}`} moves={x.moves} kind={pick === 'plan' ? 'plan' : 'last'} />)}{some > logs.length ? <Txt tone="soft">{`And ${plural(some - logs.length, 'more workout')} in the copy.`}</Txt> : null}</>}
      {pick === 'health' && some ? <><Txt role="meta" tone="soft">Form uses these to pick movements that suit you. A copy is an ordinary file anyone can open, so keep it somewhere private.</Txt><Link testID="health-change" label="Change these answers" onPress={() => open('limits')} /></> : null}</View>
    {ready ? <View style={styles.list} accessibilityLiveRegion="polite"><Aside tone="plain" icon="check">{`form-${pick}.csv is ready. It opens in any spreadsheet.`}</Aside><Button testID="copy-save" icon="save" label="Save it" onPress={() => say('Your phone asks where to save it. (Sample, no file is made.)')} /></View> : <Button kind="quiet" icon="copy" testID="copy-make" label="Make the copy" disabled={!some} onPress={() => setReady(true)} />}</Main>
    <Band><View><Opens testID="data-permissions" big title="What the phone lets Form use" sub="Camera, microphone, health" onPress={() => open('permissions')} /><Opens testID="data-delete" big title="Delete it all" onPress={() => open('delete-account')} /></View></Band></Flat>;
}
function LogList({ title, moves, kind }: { title: string; moves: readonly DoneMove[]; kind: 'plan' | 'last' }) { const styles = useStyles(); return <View style={styles.list}><Txt role="bodyStrong" digits>{title}</Txt>{moves.map((m, i) => <View key={`${m.id}${i}`}><Txt role="meta" tone="soft">{nameOf(m.id)}</Txt><Sets id={m.id} sets={m.sets} kinds={kind} box="small" /></View>)}</View>; }
export function DeleteAccount() {
  const { s } = useForm(), open = useOpen(), { floor } = useGlance(), [a] = useAccount(), [sure, setSure] = useState(false), sets = countSets(s.sessions.flatMap((x) => x.moves));
  return <Flat testID="delete-account" floor={floor} foot={<Next kind="stop" testID="delete-next" label="Go to the last step" disabled={!sure} onPress={() => open('delete-last')} />}><Main gap="wide"><Title>{a.way ? 'Delete your account' : 'Delete everything'}</Title>
    <Part title="What goes, for good"><Points icon="x" of={[s.sessions.length ? `${plural(s.sessions.length, 'workout')} and ${plural(sets, 'set')}` : 'Anything you have logged', 'Your plan, goals and cues', 'Your health answers: what is hard, and what is sore', 'Your name and how you sign in', 'Your place in your groups, and your messages there']} /></Part>
    <Part title="What doesn’t"><Points icon="info" of={['Apple Health keeps its own numbers.', hasPlus(a) ? 'Apple keeps charging for Plus until you cancel it.' : 'You have no membership, so there is nothing to cancel.']} />{hasPlus(a) && a.plus.kind !== 'ending' ? <Link testID="delete-cancel" label="Cancel Plus first" onPress={() => open('cancel-plan')} /> : null}</Part>
    <View>{s.sessions.length ? <Opens testID="delete-copy" big title="Keep a copy first" sub="Every set, in a file you can open" onPress={() => open('your-data')} /> : null}<OnOff testID="delete-sure" title="I know this can’t be undone" on={sure} onChange={setSure} /></View></Main></Flat>;
}
export function DeleteLast() {
  const { s, back, set, go } = useForm(), { floor } = useGlance(), [a] = useAccount(), keep = a.way ? 'Keep my account' : 'Keep everything';
  return <Flat testID="delete-last" floor={floor} foot={<Next kind="stop" testID="delete-yes" label={a.way ? 'Delete my account now' : 'Delete everything now'} onPress={() => { back(); set(erase); go('deleted'); }} />}><Main gap="wide"><Title sub={s.sessions.length ? `The red button deletes ${plural(s.sessions.length, 'workout')} and everything else Form knows about you. There is no Undo.` : 'The red button deletes everything Form knows about you. There is no Undo.'}>Last step</Title>{s.live ? <Aside icon="dumbbell">You have a workout open. It is deleted too.</Aside> : null}<Button kind="quiet" testID="delete-no" label={keep} onPress={back} /></Main></Flat>;
}
export function Deleted() { const { startFirst } = useForm(); return <Flat testID="deleted"><Main gap="wide"><Title sub="Nothing of yours is left in this app. Thank you for the time you spent here.">It’s deleted</Title><Button kind="quiet" testID="start-over" label="Start again as someone new" onPress={startFirst} /></Main></Flat>; }

/* ---------------- help ---------------- */

export function Help() {
  const { s, coach, home } = useForm(), open = useOpen();
  return <Flat testID="help"><Main gap="wide"><Title>Help</Title>
    <Opens testID="help-medical" big title="Pain, faint or short of breath" sub="When to stop and get medical help" left={<Stop />} onPress={() => open('get-help')} />
    <Questions of={[
      { id: 'heavy', q: 'How heavy should I go?', a: 'Pick a weight you could lift two or three more times when the set ends.', action: 'Read more', onAction: () => open('article', { id: 'start' }) }, { id: 'move', q: 'Can I move a workout to another day?', a: 'Yes. Open it in Plan and choose another day. Undo puts it back.', action: 'Open Plan', onAction: () => home('plan') },
      { id: 'cues', q: 'Can I change the cues?', a: 'Yes. Open a movement and edit its cues. Your words show in every workout after that.', action: 'Movements', onAction: () => open('library') }, { id: 'net', q: 'Does it work without internet?', a: 'Yes. You can do and log a whole workout. It goes to your account when you’re back online.' }, { id: 'pay', q: 'What is free, and what is not?', a: 'Your plan, logging and past workouts are free. Plus adds to them.', action: 'Membership', onAction: () => open('membership') },
    ]} /></Main>
    <Band><View><Opens testID="help-coach" big title="Ask Coach" sub={s.live ? 'About this workout, or anything else' : 'About your plan or a movement'} onPress={() => coach(true)} /><Opens testID="help-trouble" big title="Something isn’t working" sub="And whether your workouts are safe" onPress={() => open('trouble')} /><Opens testID="help-tell" big title="Write to us" sub="A problem, a question or an idea" onPress={() => open('tell-us', { about: 'confusing' })} /></View>
      <View><Txt role="meta" tone="soft">Form 1.0, sample version</Txt><Txt role="meta" tone="soft">{bodyCredit}</Txt><Txt role="meta" tone="soft">{figureCredit}</Txt></View></Band></Flat>;
}
const Stop = () => { const styles = useStyles(); return <View style={[styles.mark, styles.stop]}><Icon name="shield-alert" tone="stop" /></View>; };
export function Trouble() {
  const { s, home } = useForm(), open = useOpen();
  return <Flat testID="trouble"><Main gap="wide"><Title>Something isn’t working</Title><Part title="Are my workouts safe?"><Kept /></Part>
    <Part title="What is wrong?"><Questions of={[
      { id: 'number', q: 'A number I logged is wrong', a: s.live ? 'In the open workout, tap the mark of that set. You can change its reps and weight.' : 'Open the workout in Numbers to see every set.', action: s.live ? 'Back to the workout' : 'Past workouts', onAction: () => (s.live ? home('today') : open('history')) }, { id: 'stuck', q: 'Form is slow or stuck', a: 'Close Form and open it again. An open workout comes back at the same set.' },
      { id: 'camera', q: 'The camera won’t start', a: 'Your phone may have it turned off for Form.', action: 'Check the camera', onAction: () => open('ask-camera') }, { id: 'reminders', q: 'I don’t get reminders', a: 'Two things must be on: the reminder itself, and notifications on your phone.', action: 'Check notifications', onAction: () => open('ask-alerts') }, { id: 'paid', q: 'I paid, but Plus isn’t on', a: 'We can ask Apple what you have bought.', action: 'Find my membership', onAction: () => open('restore') },
    ]} /></Part><Button kind="quiet" icon="mail" testID="to-tell" label="Tell us what happened" onPress={() => open('tell-us', { about: 'broken' })} /></Main></Flat>;
}
const topics = [{ id: 'broken', label: 'Something broke' }, { id: 'confusing', label: 'Something is confusing' }, { id: 'idea', label: 'An idea' }] as const;
export function TellUs({ p }: { p: Params }) {
  const { back, say } = useForm(), { floor } = useGlance(), [a, keep] = useAccount(), [topic, setTopic] = useState<string>(p.about || 'broken'), [words, setWords] = useState(a.note ?? ''), [facts, setFacts] = useState(true);
  const send = () => { back(); if (a.offline) { keep({ note: words.trim() }); say('Kept on this phone. We send it when you’re back online.'); } else { keep({ note: null }); say('Sent. Thank you for telling us. (Sample)'); } };
  return <Flat testID="tell-us" floor={floor} foot={<Next testID="tell-send" label={a.offline ? 'Send when I’m back online' : 'Send'} disabled={!words.trim()} onPress={send} />}><Main gap="wide"><Title>Write to us</Title>
    <View><Words label="What is it about?" testID="topic" options={topics} value={topic as 'idea'} onChange={setTopic} /><Type testID="tell-words" multiline label={topic === 'idea' ? 'What would you like?' : 'What happened?'} sample={topic === 'idea' ? 'I wish I could see two weeks at once' : 'I tapped a set and the number did not change'} value={words} onChange={setWords} /></View>
    <OnOff testID="tell-facts" title="Add details about the app" sub={facts ? 'Sends version 1.0, iPhone, and the screen you were on. Never your workouts or health.' : 'Only your words are sent'} on={facts} onChange={setFacts} /><Txt role="meta" tone="soft">In pain or unwell? Don’t wait for us. Help has a page on when to get medical care.</Txt></Main></Flat>;
}
/** Where the sets are that have not been sent, every one of them as a mark. */
export function Waiting() {
  const { s, set, back, say } = useForm(), { floor } = useGlance(), [a] = useAccount(), { sessions, live, sets } = waiting(s), send = () => { back(); set(sendAll); say(sets ? `${a.offline ? 'Back online. ' : ''}${plural(sets, 'set')} sent to your account.` : 'You’re back online.'); };
  return <Flat testID="waiting" floor={floor} foot={a.offline || sets ? <Next testID="send" label="Try again now" onPress={send} /> : <Next testID="waiting-back" label="Back" onPress={back} />}><Main gap="wide"><Title sub={a.offline ? 'There is no internet here. Keep going: workouts, weights and rest all work without it. Coach and your group wait until you’re back.' : sets ? 'We couldn’t send these to your account. They are safe on this phone, and Form keeps trying.' : 'Everything you logged is in your account.'}>{sets ? `${plural(sets, 'set')} on this phone` : a.offline ? 'No internet' : 'All sent'}</Title>
    {live.length && s.live ? <LogList kind="last" title={`${s.live.name}, still open`} moves={live} /> : null}{sessions.map((x) => <LogList key={x.id} kind="last" title={`${x.name}. ${sayDay(x.date)}, ${shortDate(x.date)}`} moves={x.moves} />)}</Main></Flat>;
}
export function OldVersion() {
  const { s, back, set, say } = useForm(), { floor } = useGlance(), [a, keep] = useAccount(), must = a.old === 'now', { sets } = waiting(s);
  return <Flat testID="old-version" floor={floor} foot={<Next testID="update" label="Update" onPress={() => { back(); set(sendAll); keep({ old: 'no' }); say('Form is up to date. (Sample)'); }} />}><Main gap="wide"><Title sub={must ? 'This version is too old to send your workouts. It can still run them.' : 'This one still works. Update when it suits you.'}>{must ? 'Time to update Form' : 'A newer Form is ready'}</Title><Aside tone="plain" icon="check">{`Your workouts are safe. ${sets ? `${plural(sets, 'set')} waiting on this phone. They go to your account after the update.` : 'Updating keeps your plan and everything you logged.'}`}</Aside><Link testID="later" label={s.live ? 'Back to my workout' : 'Later'} onPress={back} /></Main></Flat>;
}
export function Broken() {
  const { s, home, go } = useForm(), { floor } = useGlance(), done = s.live ? countSets(doneMoves(s.live)) : 0;
  return <Flat testID="broken" floor={floor} foot={<Next testID="broken-again" label={s.live ? 'Back to my workout' : 'Go to Today'} onPress={() => home('today')} />}><Main gap="wide"><Title sub="It’s our mistake, not something you did.">This screen stopped working</Title><Aside tone="plain" icon="check">{s.live ? `Your workout is still open. ${done ? `${plural(done, 'set')} logged so far. ` : ''}You can go right back to it.` : 'Your workouts are safe. Nothing you logged is lost.'}</Aside><Link testID="broken-tell" label="Tell us what happened" onPress={() => go('tell-us', { about: 'broken' })} /></Main></Flat>;
}
const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, list: { gap: space.s12 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, name: { color: c.ink, minHeight: size.target, width: '100%', padding: 0, outlineWidth: 0 }, mark: { ...sizes.heart, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quietDown, flexShrink: 0 }, markOn: { backgroundColor: c.action }, stop: { backgroundColor: c.stopSoft },
}));
