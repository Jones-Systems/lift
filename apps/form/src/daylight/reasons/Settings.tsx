// Settings, as the things someone may need: to read it easily, to train their way, to be reminded, to keep what is theirs.
// Every choice shows at once on the words or the small piece of a workout beside it.
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { about, ASKS } from '../../whole/areas/account/Permissions';
import { accountOf, copyLines, erase, hasPlus, healthLines, sayPlus, sendAll, useAccount, waiting, wayName, withAccount, type Answer, type Ask } from '../../whole/areas/account/facts';
import { keepOf } from '../../whole/areas/snacks/keep';
import { sayClock } from '../../whole/areas/snacks/pings';
import { movementById } from '../../movements/data/movements';
import { shortDate } from '../../whole/core/dates';
import { countSets, doneMoves, finishWorkout, nameOf, plural, saySet, todays } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Params, Prefs } from '../../whole/core/types';
import { Button, Icon, Slide, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook, type TextSize } from '../../whole/look';
import { SignIn, type SignedIn } from '../../whole/SignIn';
import { Inside, Line, Pill, Pills } from './parts';
import { Band, Mark, OneOf, Pile, Steps } from './Pile';
import { at } from './tokens';
import { leadOf, reasonsOf } from './why';

const texts: { id: TextSize; label: string }[] = [{ id: 'standard', label: 'Standard' }, { id: 'medium', label: 'Large' }, { id: 'large', label: 'Larger' }, { id: 'largest', label: 'Largest' }];
const sayRest = (sec: number) => (sec < 60 ? `${sec} seconds` : sec % 60 ? `${Math.floor(sec / 60)} min ${sec % 60} sec` : `${sec / 60} ${sec === 60 ? 'minute' : 'minutes'}`);

export function Settings() {
  const { s, set, change, go, startFirst } = useForm(), styles = useStyles(), { prefs, profile } = s, [a] = useAccount(), { c } = useLook(), pref = (patch: Partial<Prefs>) => set((f) => ({ ...f, prefs: { ...f.prefs, ...patch } })), k = keepOf(s), fresh = prefs.text === 'standard' && prefs.palette === 'day' && !prefs.calm && prefs.rest === 75 && !prefs.spoken && profile.units === 'lb';
  const w = todays(s), m = w?.moves.find((x) => x.sets[0].load), id = m?.id ?? w?.moves[0]?.id ?? 'sit-to-stand', now = (m ?? w?.moves[0])?.sets[0] ?? { reps: 10, load: null }, cue = movementById[id]?.cues[0] ?? '', heard = [k.workout ? `Workout days at ${sayClock(k.workoutAt)}` : '', k.snack ? `a few minutes at ${sayClock(k.snackAt)}` : ''].filter(Boolean).join(', ');
  return <Pile testID="settings" title="Settings">
    <Band tone="aqua" title="Easy to read">
      <View accessibilityRole="radiogroup" accessibilityLabel="Text size" style={styles.letters}>{texts.map((x) => { const on = prefs.text === x.id; return <Tap key={x.id} testID={`text-${x.id}`} role="radio" chosen={on} label={`${x.label} text`} onPress={() => (on ? undefined : change(`Text is now ${x.label.toLowerCase()}.`, (f) => ({ ...f, prefs: { ...f.prefs, text: x.id } })))} style={[styles.letter, on && styles.letterOn]}><Txt allowFontScaling={false} maxFontSizeMultiplier={1} style={[at.letters[x.id], { color: on ? c.onAction : c.ink }]}>Aa</Txt></Tap>; })}</View>
      <Txt>{`${texts.find((x) => x.id === prefs.text)?.label ?? 'Standard'} text. Every page follows it.`}</Txt>
      <View><Mark testID="palette-clear" role="switch" title="Darker words" sub="Stronger contrast, plainer colors" on={prefs.palette === 'clear'} onPress={() => pref({ palette: prefs.palette === 'clear' ? 'day' : 'clear' })} />
        <Mark testID="calm" role="switch" title="Less motion" sub="People hold still and pages fade" on={prefs.calm} last onPress={() => pref({ calm: !prefs.calm })} /></View></Band>
    <Band tone="sun" title="Your way of training" move={id} live>
      <View testID="sample"><Txt role="bodyStrong">{nameOf(id)}</Txt><Txt digits testID="sample-load">{`${saySet(now, id, profile.units)}, then rest ${sayRest(prefs.rest)}`}</Txt>{prefs.spoken ? <Txt role="meta">{`Said out loud: “${cue}”`}</Txt> : null}</View>
      <OneOf testID="units" label="Weights in" options={[{ id: 'lb', label: 'Pounds' }, { id: 'kg', label: 'Kilograms' }]} value={profile.units} onChange={(units) => set((f) => ({ ...f, profile: { ...f.profile, units } }))} />
      <View><View style={styles.ends}><Txt role="bodyStrong">Rest between sets</Txt><Txt digits testID="rest-value">{sayRest(prefs.rest)}</Txt></View><Slide testID="rest" label="Rest between sets" value={prefs.rest} min={30} max={180} step={15} say={sayRest} onChange={(rest) => pref({ rest })} /></View>
      <View><Mark testID="spoken" role="switch" title="Say cues out loud" sub="Only after you start a workout" on={prefs.spoken} onPress={() => pref({ spoken: !prefs.spoken })} />
        <Line testID="settings-live" title="Talking with Coach" sub="When it can hear you, and what it does" last onPress={() => go('live-guide')} /></View></Band>
    <Band tone="leaf" title="A nudge, if you want one"><View><Line testID="settings-reminders" title={heard ? 'Reminders are on' : 'Reminders are off'} sub={heard || 'Nothing is sent until you turn one on'} onPress={() => go('reminders')} />
      <Line testID="settings-phone" title="On your home screen" sub="See what is next without a reminder" last onPress={() => go('home-screen')} /></View></Band>
    <Band title="Yours"><View><Line testID="settings-account" title="Your account" sub={a.way ? `Signed in with ${wayName[a.way]}` : 'Not signed in. Your workouts are only on this phone'} onPress={() => go('account')} />
      <Line testID="settings-membership" title="Membership" sub={sayPlus(a.plus)} onPress={() => go('membership')} />
      <Line testID="settings-today" title="What home shows" sub="Your group, a short session, your body this week" onPress={() => go('today-parts')} />
      <Line testID="settings-permissions" title="What your phone lets Form use" sub="Camera, microphone, health" onPress={() => go('permissions')} />
      <Line testID="settings-first" title="Answer the first questions again" last onPress={startFirst} /></View>
      {fresh ? null : <Pills><Pill testID="settings-reset" label="Put settings back to how they started" onPress={() => change('Settings are back to how they started.', (f) => ({ ...f, profile: { ...f.profile, units: 'lb' }, prefs: { palette: 'day', text: 'standard', calm: false, rest: 75, spoken: false, hide: [] } }))} /></Pills>}</Band>
  </Pile>;
}

/* ---------------- the account ---------------- */

/** What happens once someone is in: what waited on this phone is sent, and nothing logged is lost. */
function useEnter() {
  const { s, home, set, say } = useForm();
  return ({ by, name, email }: SignedIn) => { const held = waiting(s).sets, named = !s.profile.name && name ? name : '', hello = named ? `Signed in as ${named}.` : 'Signed in.'; set((f) => { const sent = withAccount(sendAll(f), { way: by, email: email ?? (accountOf(f).email || 'alex@example.com') }); return named ? { ...sent, profile: { ...sent.profile, name: named } } : sent; }); if (s.nav.covers.some((x) => x.name === 'signed-out')) home('today'); say(held ? `${hello} ${plural(held, 'set')} sent to your account.` : s.sessions.length ? `${hello} Your workouts are in your account.` : hello); };
}
export function Account() {
  const { s, go, change } = useForm(), [a, keep] = useAccount(), { c } = useLook(), styles = useStyles(), type = useInputType('exerciseTitle'), enter = useEnter(), held = waiting(s).sets, all = s.sessions.length, [words, setWords] = useState(s.profile.name);
  useEffect(() => setWords(s.profile.name), [s.profile.name]);
  const save = () => { const name = words.trim(); if (name !== s.profile.name) change(name ? `Your name is now ${name}.` : 'Your name is taken off.', (f) => ({ ...f, profile: { ...f.profile, name } })); };
  return <Pile testID="account" title="Your account">
    <Band tone="aqua"><View><TextInput testID="name" accessibilityLabel="Your name" accessibilityHint="Tap to change it" value={words} placeholder="Add your name" placeholderTextColor={c.soft} onChangeText={setWords} onBlur={save} onSubmitEditing={save} returnKeyType="done" maxLength={60} {...type.scaling} style={[type.style, styles.name]} /><Txt role="meta">Tap your name to change it. Coach and your group see it.</Txt></View></Band>
    <Band tone="sun" title={held ? `${plural(held, 'set')} only on this phone` : !a.way ? 'Keep your workouts safe' : all ? 'Everything is saved' : 'No workouts yet'} sub={held ? 'They go to your account when you’re back online.' : !a.way ? 'They are only on this phone now. Sign in and they are still yours if you lose it.' : all ? `${plural(all, 'workout')} in your account.` : 'Your first one is saved by itself.'}>
      {a.way ? <View><Line title={`Signed in with ${wayName[a.way]}`} sub={a.email} last={!a.tablet} />{a.tablet ? <Line title="Your tablet is signed in too" sub="Last used yesterday" right={<Pill ground testID="tablet" label="Sign it out" onPress={() => keep({ tablet: false }, 'The tablet is signed out.')} />} last /> : null}</View> : <SignIn onDone={enter} />}</Band>
    <Band title="What is yours"><View><Line testID="your-data" title="See your data, or take a copy" onPress={() => go('your-data')} />{a.way ? <Line testID="sign-out" title="Sign out" onPress={() => go('sign-out')} /> : null}<Line testID="delete" tone="stop" title={a.way ? 'Delete your account' : 'Delete everything on this phone'} last onPress={() => go('delete-account')} /></View></Band>
  </Pile>;
}
export function SignInSheet() { const { back } = useForm(), enter = useEnter(); return <Inside testID="sign-in-sheet"><SignIn onDone={(who) => { back(); enter(who); }} /></Inside>; }
export function SignOut() {
  const { s, go, back, set } = useForm(), [a, keep] = useAccount(), held = waiting(s).sets, open = s.live ? countSets(doneMoves(s.live)) : 0, out = () => { back(); if (s.live) set((f) => finishWorkout(f, Date.now())); keep({ way: null }); go('signed-out'); };
  return <Inside testID="sign-out-sheet" foot={<><Button testID="sign-out-yes" label="Sign out" onPress={out} /><Button kind="plain" label="Stay signed in" onPress={back} /></>}><Txt>{s.sessions.length ? `Your ${plural(s.sessions.length, 'workout')} and your plan stay in your account. Sign in with ${a.way ? wayName[a.way] : 'the same way'} to get back to them.` : 'Your plan stays in your account.'}</Txt>{held ? <Txt>{`${plural(held, 'set')} not sent yet. They stay on this phone until you sign in here again.`}</Txt> : null}{s.live ? <Txt>{open ? `You have a workout open. The ${plural(open, 'set')} you logged are saved first.` : 'You have a workout open, with nothing logged yet.'}</Txt> : null}</Inside>;
}
export function SignedOut() {
  const { s, back, home, say } = useForm(), enter = useEnter(), held = waiting(s).sets;
  return <Pile bare testID="signed-out" title="You’re signed out" intro={s.sessions.length ? `Your ${plural(s.sessions.length, 'workout')}, your reasons and your plan are safe in your account.` : 'Your plan is safe in your account.'} move={leadFor(s)}><Band tone="aqua" title={held ? `${plural(held, 'set')} waiting on this phone` : undefined} sub={held ? 'They go to your account when you sign in.' : undefined}><SignIn onDone={enter} /><Button kind="plain" testID="no-account" label="Use Form without an account" onPress={() => { back(); home('today'); say('New workouts stay on this phone until you sign in.'); }} /></Band></Pile>;
}
const leadFor = (s: Facts) => { const r = reasonsOf(s)[0]; return r ? leadOf(s, r) : 'standing-march'; };

type Copy = 'workouts' | 'plan' | 'cues' | 'health';
export function YourData({ p }: { p: Params }) {
  const { s, go, say } = useForm(), styles = useStyles(), [pick, setPick] = useState<Copy>(p.pick === 'health' ? 'health' : 'workouts'), [ready, setReady] = useState(false), lines = copyLines(s, nameOf), first = s.sessions.at(-1), last = s.sessions[0];
  const list: Record<Copy, string[]> = { workouts: last ? last.moves.slice(0, 3).map((m) => `${nameOf(m.id)}: ${m.sets.map((x) => saySet(x, m.id, s.profile.units)).join('; ')}`) : [], plan: s.workouts.filter((w) => !w.done).slice(0, 3).map((w) => `${shortDate(w.date)}, ${w.name}: ${w.moves.map((m) => nameOf(m.id)).join(', ')}`), cues: Object.entries(s.cues).flatMap(([id, all]) => all.map((x) => `${nameOf(id)}: ${x.text}`)), health: healthLines(s).map(([x, y]) => `${x}: ${y}`) }, rows = list[pick];
  return <Pile testID="your-data" title="Your data" intro={first ? `${plural(s.sessions.length, 'workout')} and ${plural(lines.length, 'set')} since ${shortDate(first.date)}. Yours to keep, with or without an account.` : 'Nothing is logged yet. What you log shows here.'}>
    <Band tone="aqua" title="Take a copy"><OneOf testID="copy" label="What to copy" options={[{ id: 'workouts', label: 'Workouts' }, { id: 'plan', label: 'Plan' }, { id: 'cues', label: 'Your cues' }, { id: 'health', label: 'Health answers' }]} value={pick} onChange={(x) => { setPick(x); setReady(false); }} />
      {rows.length ? <View style={styles.gaps}><Txt role="meta" tone="soft">{pick === 'workouts' && last ? `It starts like this, from ${shortDate(last.date)}` : 'It starts like this'}</Txt>{rows.map((x) => <Txt key={x}>{x}</Txt>)}</View> : <Txt>{pick === 'health' ? 'Nothing is marked as hard or sore.' : pick === 'cues' ? 'You have not changed any cues.' : 'Nothing here yet.'}</Txt>}
      {pick === 'health' && rows.length ? <Txt role="meta">A copy is an ordinary file anyone can open. Keep it somewhere private.</Txt> : null}
      {rows.length ? <Pills>{ready ? <Pill ground testID="copy-save" icon="save" label={`Save form-${pick}.csv`} onPress={() => say('Your phone asks where to save it. (Sample, no file is made.)')} /> : <Pill ground testID="copy-make" icon="copy" label="Make the copy" onPress={() => setReady(true)} />}</Pills> : null}</Band>
    <Band title="Who sees it" sub="Your group sees only what you share. A trainer sees only what you allow. Health answers go to neither unless you say so."><View><Line title="What your phone lets Form use" onPress={() => go('permissions')} /><Line title="Change what is hard or sore" onPress={() => go('limits')} /><Line tone="stop" title="Delete all of it" last onPress={() => go('delete-account')} /></View></Band></Pile>;
}
export function DeleteAccount() {
  const { s, go } = useForm(), styles = useStyles(), [a] = useAccount(), [sure, setSure] = useState(false), sets = countSets(s.sessions.flatMap((x) => x.moves)), pays = hasPlus(a) && a.plus.kind !== 'ending';
  return <Pile testID="delete-account" title={a.way ? 'Delete your account' : 'Delete everything'}>
    <Band tone="stop" title="What goes, for good"><View style={styles.gaps}>{[s.sessions.length ? `${plural(s.sessions.length, 'workout')} and ${plural(sets, 'set')}` : 'Anything you have logged', 'Your reasons, your plan and your cues', 'What you said is hard or sore', 'Your name, and your place in your groups'].map((x) => <Txt key={x}>{x}</Txt>)}</View></Band>
    <Band tone="sun" title="What doesn’t" sub={`Apple Health keeps its own numbers. ${pays ? 'Apple keeps charging for Plus until you cancel it.' : 'You have no membership to cancel.'}`}><Pills>{pays ? <Pill ground testID="delete-cancel" label="Cancel Plus first" onPress={() => go('cancel-plan')} /> : null}{s.sessions.length ? <Pill ground label="Keep a copy first" onPress={() => go('your-data')} /> : null}</Pills></Band>
    <Band><Mark testID="delete-sure" role="checkbox" title="I know this can’t be undone" on={sure} last onPress={() => setSure(!sure)} /><Button kind="stop" testID="delete-next" label="Go to the last step" disabled={!sure} onPress={() => go('delete-last')} /></Band></Pile>;
}
export function DeleteLast() { const { s, back, set, go } = useForm(), [a] = useAccount(); return <Inside testID="delete-last" foot={<><Button kind="stop" testID="delete-yes" label={a.way ? 'Delete my account now' : 'Delete everything now'} onPress={() => { back(); set(erase); go('deleted'); }} /><Button kind="plain" testID="delete-no" label={a.way ? 'Keep my account' : 'Keep everything'} onPress={back} /></>}><Txt>{`${s.sessions.length ? `This deletes ${plural(s.sessions.length, 'workout')} and everything else Form knows about you.` : 'This deletes everything Form knows about you.'} There is no Undo.${s.live ? ' The workout you have open goes too.' : ''}`}</Txt></Inside>; }
export function Deleted() { const { startFirst } = useForm(); return <Pile bare testID="deleted" title="It’s deleted" intro="Nothing of yours is left in this app. Thank you for the time you spent here."><Band tone="aqua"><Button kind="quiet" testID="start-over" label="Start again as someone new" onPress={startFirst} /></Band></Pile>; }

/* ---------------- what the phone lets Form use ---------------- */

const asked = (what: Ask, a: Answer) => (a === 'unasked' ? 'Not asked yet' : what === 'health' ? 'Asked' : a === 'on' ? 'On' : 'Off'), tones = ['aqua', 'sun', 'leaf', 'white'] as const;
export function Permissions() {
  const { go } = useForm(), [{ asks }] = useAccount();
  return <Pile testID="permissions" title="What your phone lets Form use" intro="Form works without any of these. It asks for each one only when it would help.">{ASKS.map((x, i) => <Band key={x} tone={tones[i]} title={about[x].name} sub={about[x].when.replace(/^Asked/, 'Used')} side={<Txt role="bodyStrong" testID={`permission-state-${x}`}>{asked(x, asks[x])}</Txt>}><Pills><Pill ground={i < 3} testID={`permission-${x}`} label={asks[x] === 'on' ? 'See or stop' : 'How it is used'} onPress={() => go(`ask-${x}`)} /></Pills></Band>)}</Pile>;
}
/** The reason first, then the phone's own question, then a good way on, whatever the answer. */
export const askFor = (what: Ask) => function AskFor({ p }: { p: Params }) {
  const form = useForm(), { back } = form, [{ asks }, keep] = useAccount(), styles = useStyles(), x = about[what], [step, setStep] = useState<'why' | 'phone'>('why'), now = asks[what], name = what === 'health' ? 'Apple Health' : what === 'alerts' ? 'notifications' : `the ${x.name.toLowerCase()}`, put = (a: Answer) => ({ asks: { ...asks, [what]: a } }), without = () => { back(); x.open(form, p); };
  if (step === 'phone') return <Inside testID={`ask-${what}`} foot={<><Button kind="quiet" testID="phone-yes" label={x.yes} onPress={() => { back(); keep(put('on'), x.on); }} /><Button kind="quiet" testID="phone-no" label={x.no} onPress={() => { if (what === 'health') { back(); keep(put('on'), x.on); } else { keep(put('off')); setStep('why'); } }} /></>}><Txt role="meta" tone="soft">{`Sample. ${what === 'health' ? 'Apple Health' : 'Your phone'} shows its own question here.`}</Txt><Txt role="sectionTitle">{x.asks}</Txt></Inside>;
  if (now === 'on') return <Inside testID={`ask-${what}`} foot={<><Button label="Done" onPress={back} /><Button kind="plain" testID="ask-stop" label={`Stop using ${name}`} onPress={() => { back(); keep(put('off'), `Form no longer uses ${name}.`); }} /></>}><Txt>{x.on}</Txt><Points of={x.facts} /></Inside>;
  return <Inside testID={`ask-${what}`} foot={<><Button testID="ask-go" label={now === 'off' ? 'Ask again' : 'Continue'} onPress={() => setStep('phone')} /><Button kind="plain" testID="ask-without" label={x.go} onPress={without} /></>}>
    {now === 'off' ? <><Txt role="bodyStrong">That’s fine. It stays off.</Txt><Txt>{x.without}</Txt>{what === 'health' ? null : <View style={styles.gaps}><Txt role="bodyStrong">To turn it on later</Txt><Steps of={['Open your phone’s settings', 'Tap Apps, then Form', `Turn on ${x.name}`]} /></View>}</> : <><Txt>{x.why}</Txt><Points of={x.facts} /><Txt role="meta" tone="soft">Your phone asks next. You can say no and keep using Form.</Txt></>}</Inside>;
};
export function Points({ of }: { of: readonly string[] }) { const styles = useStyles(); return <View style={styles.gaps}>{of.map((x) => <View key={x} style={styles.fact}><Icon name="check" tone="action" box={size.iconSmall} /><Txt style={styles.grow}>{x}</Txt></View>)}</View>; }


const useStyles = makeStyles(({ c }) => ({
  grow: { flex: 1, minWidth: 0 }, gaps: { gap: space.s8 }, ends: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.s8 }, name: { color: c.ink, minHeight: size.target, width: '100%' }, fact: { flexDirection: 'row', alignItems: 'center', gap: space.s12 },
  letters: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s4 }, letter: { flex: 1, height: at.letterBox.height, borderRadius: at.letterBox.borderRadius, alignItems: 'center', justifyContent: 'center' }, letterOn: { backgroundColor: c.action },
}));
