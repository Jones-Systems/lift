// Who someone is here, and what they pay. Every way out is as short as the way in, and prices are marked as samples.
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { copyLines, erase, firstCharge, FREE_DAYS, FREE_QUESTIONS, fullDate, hasPlus, healthLines, money, nextUp, PRICE, priceOf, remindOn, sendAll, useAccount, waiting, wayName, withAccount, type Pay } from '../../whole/areas/account/facts';
import { PhoneAsks } from '../../whole/areas/account/parts';
import { addDays, shortDate, TODAY } from '../../whole/core/dates';
import { countSets, doneMoves, finishWorkout, nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, SetLines, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { SignIn, type SignedIn } from '../../whole/SignIn';
import { Wordmark } from '../shared/Logo';
import { chart } from '../shared/tokens';
import { Bank } from './controls';
import { Line, Page, Part } from './page';
import { Sentence } from './say';
import { Shell } from './Shell';
import { Tell } from './Tell';
import { k } from './tokens';

/* ---------------- membership ---------------- */

const PAYS: Pay[] = ['year', 'month'], payBank = (pay: Pay, set: (x: Pay) => void) => (close: () => void) => <Bank one label="How you pay" testID="pay" list={PAYS.map((x) => ({ id: x, text: priceOf(x), on: x === pay }))} onPick={(x) => { set(x as Pay); close(); }} />;
/** What happens on which day, down one line of time. */
function Days({ list }: { list: [when: string, what: string][] }) { const styles = useStyles(); return <View>{list.map(([when, what], i) => <View key={when} accessible accessibilityLabel={`${when}. ${what}`} style={styles.day}>{i < list.length - 1 ? <View style={styles.stem} /> : null}<View style={[styles.dot, !i && styles.dotNow]} /><View style={styles.grow}><Txt role="sectionTitle">{when}</Txt><Txt>{what}</Txt></View></View>)}</View>; }
export function Membership() {
  const { s, go } = useForm(), [a, keep] = useAccount(), { plus } = a, offer = !hasPlus(a), ended = plus.kind === 'ended', hold = s.profile.onHold, [pay, setPay] = useState<Pay>('year'), up = nextUp(s), date = shortDate(plus.date);
  const mine = { trial: `Form Plus is free until ${date}, then ${priceOf(plus.pay)}.`, on: `I have Form Plus, for ${priceOf(plus.pay)}.`, ending: `I have Form Plus until ${date}. I won’t be charged again.`, unpaid: `My payment didn’t go through. Plus stays on until ${date}.`, free: '', ended: '' }[plus.kind];
  return <Page testID="membership" title="Membership" action={offer ? hold ? undefined : <Button testID="try" label={ended ? `Start for ${priceOf(pay)}` : 'Start the free week'} onPress={() => go('pay', { pay, again: ended ? 'yes' : '' })} /> : plus.kind === 'unpaid' ? <Button testID="fix-pay" label="Fix the payment" onPress={() => go('pay', { pay: plus.pay, fix: 'yes' })} /> : plus.kind === 'ending' ? <Button kind="quiet" testID="keep-plus" label="Keep Plus after all" onPress={() => keep({ plus: { ...plus, kind: 'on' } }, `Plus will renew on ${date}.`)} /> : undefined}>
    {offer ? hold ? <><Sentence bits={['I have Form for free.']} /><Txt tone="care">Your workouts are waiting until someone has seen you. There is no reason to pay before then.</Txt></>
      : <><Tell say={ended ? 'I could start Plus again, for {pay}.' : `I could try Plus free for ${FREE_DAYS} days, then pay {pay}.`} fills={{ pay: { text: priceOf(pay), hint: 'Yearly or monthly', panel: payBank(pay, setPay) } }} />
        <Days list={ended ? [['Today', `${money(PRICE[pay])}, then every ${pay} until you cancel.`]] : [['Today', 'Nothing to pay.'], [shortDate(remindOn), 'We remind you that the free week is ending.'], [shortDate(firstCharge), `First payment, ${money(PRICE[pay])}. Cancel before then and you pay nothing.`]]} /></> : <Sentence bits={[mine]} />}
    <Part><Sentence role="sectionTitle" bits={['Plus works out my next weights']} />{up ? <View><Line first pic={up.id} title={`${nameOf(up.id)}, next time`} sub={up.why} /><SetLines id={up.id} sets={up.next} /></View> : <Txt>It starts after your first workout.</Txt>}<Sentence role="sectionTitle" bits={['and answers me any time']} /><Txt>{`Free gives you ${FREE_QUESTIONS} questions to Coach a month. Plus has no limit, and can rework a whole week at once.`}</Txt></Part>
    <Part><Sentence role="sectionTitle" bits={['Always free']} /><Txt>Your plan and changing it, logging every set, every past workout, all movements, your groups, text size and every setting, and everything about staying safe.</Txt></Part>
    {!offer && plus.kind !== 'ending' ? <Part><Sentence role="sectionTitle" bits={['I want to', { id: 'change-pay', text: `pay by the ${plus.pay === 'year' ? 'month' : 'year'}`, onPress: () => go('change-plan') }, 'or', { id: 'cancel', text: 'cancel Plus', onPress: () => go('cancel-plan') }, '.']} /></Part> : null}
    <Sentence role="sectionTitle" bits={[...(offer ? ['I', { id: 'restore', text: 'already paid', hint: 'Finds a membership you bought', onPress: () => go('restore') }, ', or I'] : ['I']), { id: 'code', text: 'have a code', onPress: () => go('plus-code') }, '.']} /><Txt tone="soft">Sample prices, dates and lists. None of this is final.</Txt>
  </Page>;
}
export function PayPage({ p }: { p: Params }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), pay: Pay = p.pay === 'month' ? 'month' : 'year', fix = p.fix === 'yes', again = p.again === 'yes', [no, setNo] = useState(false), days = pay === 'year' ? 365 : 31;
  const yes = () => { back(); if (fix) keep({ plus: { ...plus, kind: 'on', date: addDays(TODAY, days) } }, 'Payment went through. Thank you.'); else if (again) keep({ plus: { kind: 'on', pay, date: addDays(TODAY, days) } }, 'Plus is on.'); else keep({ plus: { kind: 'trial', pay, date: firstCharge } }, `Plus is on. Free until ${shortDate(firstCharge)}.`); };
  return <Page testID="pay" title="Confirm" still><Sentence bits={[no ? 'Nothing was charged.' : fix ? `${money(PRICE[pay])} is due.` : again ? `I pay ${money(PRICE[pay])} today, then every ${pay}.` : `I pay nothing today, and ${money(PRICE[pay])} on ${shortDate(firstCharge)}.`]} />
    {no ? <Txt>You can come back to this any time. Form keeps working the same way.</Txt> : <><Txt>{fix ? 'Apple can try your card again, or you can pick another way to pay.' : `It goes on every ${pay} until you cancel, and cancelling takes two taps.`}</Txt><PhoneAsks who="Apple" asks={fix ? 'Try the payment again?' : 'Confirm Form Plus?'} yes="Confirm" no="Not now" onYes={yes} onNo={() => setNo(true)} /></>}</Page>;
}
export function ChangePlan() {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), [pay, setPay] = useState<Pay>(plus.pay === 'year' ? 'month' : 'year'), same = pay === plus.pay;
  return <Page testID="change-plan" title="How I pay" still action={<Button testID="change-plan-yes" label={same ? 'Keep it as it is' : 'Change it'} onPress={() => { back(); if (!same) keep({ plus: { ...plus, pay } }, `From ${shortDate(plus.date)} you pay ${priceOf(pay)}.`); }} />}><Tell say={`From ${shortDate(plus.date)} I pay {pay}.`} fills={{ pay: { text: priceOf(pay), panel: payBank(pay, setPay) } }} /><Txt>You have already covered the time until then.</Txt></Page>;
}
export function CancelPlan() {
  const { back } = useForm(), [{ plus }, keep] = useAccount();
  return <Page testID="cancel-plan" title="Cancel Plus" still action={<Button kind="stop" testID="cancel-yes" label="Cancel Plus" onPress={() => { back(); keep({ plus: { ...plus, kind: 'ending' } }, 'Cancelled. You won’t be charged again.'); }} />}><Sentence bits={['I stop paying, and Plus stays on until', `${shortDate(plus.date)}.`]} /><Days list={[['Today', 'Nothing changes. You won’t be charged again.'], [fullDate(plus.date), `Plus ends. You set your own weights again, and Coach answers ${FREE_QUESTIONS} questions a month.`]]} /><Txt role="sectionTitle">Your plan, every workout, your groups and your settings stay.</Txt><Button kind="quiet" label="Keep Plus" onPress={back} /></Page>;
}
export function Restore() {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), [looking, setLooking] = useState(true);
  useEffect(() => { if (!looking) return undefined; const timer = setTimeout(() => { if (plus.kind === 'ended') { back(); keep({ plus: { ...plus, kind: 'on', date: addDays(TODAY, 25) } }, 'Found it. Plus is back on.'); } else setLooking(false); }, 1400); return () => clearTimeout(timer); }, [looking, plus, back, keep]);
  return <Page testID="restore" title="I already paid" action={looking ? undefined : <Button kind="quiet" testID="restore-again" label="Look again" onPress={() => setLooking(true)} />}><Sentence bits={[looking ? 'Looking for my membership' : 'We didn’t find one.']} /><Txt>{looking ? 'We ask Apple what this Apple account has bought.' : 'This Apple account has no Form membership that is still running. Did you pay on our website, or with a different Apple account? Sign in the same way you did then.'}</Txt></Page>;
}
export function PlusCode() {
  const [words, setWords] = useState(''), until = addDays(TODAY, 90), right = words.trim().toUpperCase() === 'FAMILY7';
  return <Shell list done="Use the code" before="My code is" word="" write={{ value: words, onChange: setWords, hint: 'the code', testID: 'code-input', most: 16 }} note="It gives you Plus for a while with nothing to pay, and stops by itself. Sample code: FAMILY7." draft={right ? { said: `Plus is on until ${shortDate(until)}. Nothing to pay.`, make: (f) => withAccount(f, { plus: { kind: 'ending', pay: 'year', date: until } }) } : null}>{words.trim().length > 5 && !right ? <Txt tone="care" accessibilityLiveRegion="polite">That code didn’t match. Check each letter and number.</Txt> : null}</Shell>;
}

/* ---------------- the account ---------------- */

/** Once someone is in, what waited on this phone is sent, and nothing logged is lost. */
function useEnter() {
  const { s, home, set, say } = useForm(), [a] = useAccount();
  return ({ by, name, email }: SignedIn) => { const held = waiting(s).sets, named = !s.profile.name && name ? name : ''; set((f) => { const sent = withAccount(sendAll(f), { way: by, email: email ?? (a.email || 'alex@example.com') }); return named ? { ...sent, profile: { ...sent.profile, name: named } } : sent; }); if (s.nav.covers.some((x) => x.name === 'signed-out')) home('today'); say(`Signed in${named ? ` as ${named}` : ''}.${held ? ` ${plural(held, 'set')} sent to your account.` : ''}`); };
}
export function AccountPage() {
  const { s, go } = useForm(), [a, keep] = useAccount(), enter = useEnter(), [typing, setTyping] = useState(false), held = waiting(s).sets, n = s.sessions.length;
  return <Page testID="account" title="My account">
    {typing ? null : <Sentence bits={['I’m', { id: 'name', text: s.profile.name || 'nameless', hint: 'Changes your name', onPress: () => go('word', { kind: 'name' }) }, ...(a.way ? [`, signed in with ${wayName[a.way]}.`] : [', and I’m not signed in.'])]} />}
    {a.way ? <><Txt>{held ? `${plural(held, 'set')} wait on this phone, and go to my account when it’s online.` : n ? `My ${plural(n, 'workout')} and my plan are safe in my account, ${a.email}.` : `My plan is safe in my account, ${a.email}.`}</Txt>{a.tablet ? <Sentence role="sectionTitle" bits={['My tablet is signed in too. I can', { id: 'tablet', text: 'sign it out', onPress: () => keep({ tablet: false }, 'The tablet is signed out.') }, '.']} /> : null}</> : <>{typing ? null : <Txt>My workouts are only on this phone. Signed in, they’re still mine if I lose it.</Txt>}<SignIn onDone={enter} onEmail={setTyping} /></>}
    <Part><Sentence role="sectionTitle" bits={['I want to', { id: 'your-data', text: 'keep a copy of my workouts', onPress: () => go('your-data') }, ...(a.way ? [', or', { id: 'sign-out', text: 'sign out', onPress: () => go('sign-out') }] : []), '.']} /><Sentence role="sectionTitle" bits={['Or I want to', { id: 'delete', text: a.way ? 'delete my account' : 'delete it all', onPress: () => go('delete-account') }, '.']} /></Part></Page>;
}
export function NameWord() { const { s } = useForm(), [name, setName] = useState(s.profile.name), text = name.trim(); return <Shell list before="I’m" word="" write={{ value: name, onChange: setName, hint: 'your name', testID: 'name-words', most: 40 }} note="Your groups and Coach use it." draft={text ? { said: `Your name is ${text} now.`, make: (f) => ({ ...f, profile: { ...f.profile, name: text } }) } : null}><View /></Shell>; }
export function SignInPage() { const { back } = useForm(), enter = useEnter(), [typing, setTyping] = useState(false); return <Page testID="sign-in" title="Sign in" still>{typing ? null : <Sentence bits={['I sign in, so my workouts are safe.']} />}<SignIn onEmail={setTyping} onDone={(who) => { back(); enter(who); }} /></Page>; }
export function SignOut() {
  const { s, go, back, set } = useForm(), [a, keep] = useAccount(), held = waiting(s).sets, open = s.live ? countSets(doneMoves(s.live)) : 0, out = () => { back(); if (s.live) set((f) => finishWorkout(f, Date.now())); keep({ way: null }); go('signed-out'); };
  return <Page testID="sign-out" title="Sign out" still action={<Button testID="sign-out-yes" label="Sign out" onPress={out} />}><Sentence bits={['I sign out on this phone.']} /><Txt>{`Your workouts and your plan stay in your account. Sign in with ${a.way ? wayName[a.way] : 'the same way'} to get back to them.`}</Txt>{held ? <Txt tone="care">{`${plural(held, 'set')} not sent yet. They stay here, and go to your account the next time you sign in.`}</Txt> : null}{s.live ? <Txt tone="care">{open ? `Your workout is open. The ${plural(open, 'set')} you logged are saved first.` : 'Your workout is open, with nothing logged yet.'}</Txt> : null}<Button kind="quiet" label="Stay signed in" onPress={back} /></Page>;
}
export function SignedOut({ p }: { p: Params }) {
  const { s, back, home, say } = useForm(), styles = useStyles(), { top, bottom } = useSpot(), enter = useEnter(), [typing, setTyping] = useState(false), held = waiting(s).sets, name = s.profile.name;
  return <View testID="signed-out" style={styles.cover}><ScrollView contentContainerStyle={[styles.in, { paddingTop: top + space.s12, paddingBottom: bottom + space.s16 }]}><Wordmark />
    {typing ? null : <><Sentence bits={[p.why === 'elsewhere' ? 'This phone was signed out from your tablet.' : name ? `Welcome back, ${name}.` : 'Welcome back.']} /><Txt>{p.why === 'elsewhere' ? 'If that wasn’t you, sign in and check your account.' : s.sessions.length ? `Your ${plural(s.sessions.length, 'workout')} and your plan are waiting in your account.` : 'Your plan is waiting in your account.'}</Txt>{held ? <Txt role="bodyStrong">{`${plural(held, 'set')} on this phone go with you.`}</Txt> : null}</>}
    <SignIn onDone={enter} onEmail={setTyping} />{typing ? null : <Button kind="quiet" testID="no-account" label="Go on without an account" onPress={() => { back(); home('today'); say('New workouts stay on this phone until you sign in.'); }} />}</ScrollView></View>;
}
export function YourData({ p }: { p: Params }) {
  const { s, say, go } = useForm(), [pick, setPick] = useState(p.pick ?? 'workouts'), of: Record<string, [string, string[][]]> = { workouts: ['my workouts', copyLines(s, nameOf)], plan: ['my plan', s.workouts.filter((w) => !w.done).flatMap((w) => w.moves.map((m) => [w.date, nameOf(m.id), `${m.sets.length} sets`]))], cues: ['my cues', Object.entries(s.cues).flatMap(([id, list]) => list.map((x) => [nameOf(id), x.text]))], health: ['my health answers', healthLines(s)] }, [name, lines] = of[pick] ?? of.workouts;
  return <Page testID="your-data" title="My data" action={<Button testID="copy-make" label="Keep this copy" disabled={!lines.length} onPress={() => say('Your phone asks where to save it. (Sample, no file is made.)')} />}><Tell say="I keep a copy of {what}." fills={{ what: { text: name, panel: (close) => <Bank small one label="What to copy" testID="copy" list={Object.entries(of).map(([id, [text]]) => ({ id, text, on: id === pick }))} onPick={(x) => { setPick(x); close(); }} /> } }} />
    {lines.length ? <><Txt>{`${plural(lines.length, 'line')} in a file any spreadsheet opens.`}</Txt><View>{lines.slice(0, 6).map((x, i) => <Line key={i} first={!i} title={pick === 'workouts' ? `${x[1]}, set ${x[2]}` : x.slice(pick === 'plan' ? 1 : 0).join(', ')} sub={pick === 'workouts' ? `${shortDate(x[0])}. ${/^\d+$/.test(x[3]) ? `${x[3]} reps` : x[3]}${x[4] ? `, ${x[4]}` : ''}` : pick === 'plan' ? shortDate(x[0]) : undefined} />)}</View></> : <Txt>There is nothing to copy here yet.</Txt>}
    {pick === 'health' ? <><Txt tone="soft">A copy is an ordinary file anyone can open, so keep it somewhere private.</Txt><Sentence role="sectionTitle" bits={['I can', { id: 'change', text: 'change these answers', onPress: () => go('limits') }, '.']} /></> : null}</Page>;
}
export function DeleteAccount() {
  const { s, go } = useForm(), [a] = useAccount(), n = s.sessions.length;
  return <Page testID="delete-account" title="Delete" action={<Button kind="stop" testID="delete-next" label="Go to the last step" onPress={() => go('delete-last')} />}><Sentence bits={[a.way ? 'I delete my account, for good.' : 'I delete everything, for good.']} /><Txt role="sectionTitle">{`${n ? `${plural(n, 'workout')}, your` : 'Your'} plan, goals, cues, health answers, name and your place in your groups all go.`}</Txt><Txt>{`Apple Health keeps its own numbers. ${hasPlus(a) ? 'Apple keeps charging for Plus until you cancel it.' : 'You have no membership to cancel.'}`}</Txt>
    <Sentence role="sectionTitle" bits={['First I', { id: 'copy', text: 'keep a copy', onPress: () => go('your-data') }, ...(hasPlus(a) && a.plus.kind !== 'ending' ? ['and', { id: 'delete-cancel', text: 'cancel Plus', onPress: () => go('cancel-plan') }] : []), '.']} /></Page>;
}
export function DeleteLast() { const { s, back, set, go } = useForm(); return <Page testID="delete-last" title="Last step" still action={<Button kind="stop" testID="delete-yes" label="Delete it all now" onPress={() => { back(); set(erase); go('deleted'); }} />}><Sentence bits={['There is no Undo after this.']} /><Txt>{`${s.sessions.length ? `${plural(s.sessions.length, 'workout')} and everything` : 'Everything'} Form knows about you is deleted${s.live ? ', and so is the workout you have open' : ''}.`}</Txt><Button kind="quiet" testID="delete-no" label="Keep everything" onPress={back} /></Page>; }
export function Deleted() { const { startFirst } = useForm(), styles = useStyles(), { top, bottom } = useSpot(); return <View testID="deleted" style={styles.cover}><ScrollView contentContainerStyle={[styles.in, { paddingTop: top + space.s12, paddingBottom: bottom + space.s16 }]}><Wordmark /><Arrive rise={16} style={styles.words}><Sentence bits={['It’s all deleted.']} /><Txt>Nothing of yours is left in this app. Thank you for the time you spent here.</Txt></Arrive><Button kind="quiet" testID="start-over" label="Start again as someone new" onPress={startFirst} /></ScrollView></View>; }
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, day: { flexDirection: 'row', gap: space.s16, paddingBottom: space.s20 }, dot: { width: k.waveBar.width * 2, height: k.waveBar.width * 2, borderRadius: k.waveBar.width, marginTop: space.s8, backgroundColor: chart.rail }, dotNow: { backgroundColor: c.action }, stem: { position: 'absolute', left: k.waveBar.width - k.under / 2, top: space.s20, bottom: 0, width: k.under, backgroundColor: chart.rail }, cover: { flex: 1, backgroundColor: c.page }, in: { flexGrow: 1, gap: space.s24, paddingHorizontal: k.gutter }, words: { gap: space.s16 } }));
