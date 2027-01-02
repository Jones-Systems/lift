// Membership: what Plus adds, shown on someone's own marks; what it costs and when; and every way out as easy as the way in.
import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useInputType } from '../../variants/a/theme';
import { firstCharge, FREE_DAYS, FREE_QUESTIONS, fullDate, hasPlus, money, nextUp, PRICE, priceOf, remindOn, useAccount, type Pay, type Plus } from '../../whole/areas/account/facts';
import { addDays, longDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, plural } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { wash } from '../shared/tokens';
import { useGlance, useOpen } from './glance';
import { Aside, Dates, Main, Next, Opens, PhoneAsks, Picks, Points, Questions, Title } from './more';
import { Band, Big, Flat, Link, Part, Sets, Words } from './parts';
import { sizes } from './tokens';

const free = ['Your plan, and changing it yourself', 'Logging every set', 'Every past workout', 'All movements and their cues', 'Your groups', 'Text size, colors and every other setting', 'Everything about staying safe'];
const headline = ({ kind, date, pay }: Plus): [string, string] => ({
  trial: [`Free until ${shortDate(date)}`, `Then ${priceOf(pay)}, unless you cancel before that day.`], on: [`Renews ${fullDate(date)}`, `${priceOf(pay)}, paid through Apple.`], ending: [`Ends ${fullDate(date)}`, 'You won’t be charged again. Plus stays on until then.'],
  unpaid: ['Your payment didn’t go through', `Nothing is lost. Plus stays on until ${shortDate(date)} while you sort it out.`], free: ['Free', ''], ended: ['Ended', ''],
} satisfies Record<Plus['kind'], [string, string]>)[kind];
export function Membership() {
  const { s } = useForm(), open = useOpen(), [a, keep] = useAccount(), { plus } = a, offer = !hasPlus(a), hold = s.profile.onHold, [title, sub] = headline(plus), [pay, setPay] = useState<Pay>('year'), again = plus.kind === 'ended';
  return <Flat testID="membership"><Main gap="wide">
    {offer ? <Title sub={`Form is free to use. Plus works out your next weights and gives you Coach any time, for ${priceOf('month')} or ${priceOf('year')}.`}>Membership</Title> : <View testID="plus-status"><Title sub={sub}>{title}</Title></View>}
    {again ? <Aside tone="plain" icon="info">{`Plus ended on ${shortDate(plus.date)}. ${s.sessions.length ? `Your plan and all ${plural(s.sessions.length, 'workout')} are` : 'Your plan is'} still here, and you can keep logging.`}</Aside> : null}
    {plus.kind === 'unpaid' ? <Button testID="fix-pay" label="Fix the payment" onPress={() => open('pay', { pay: plus.pay, fix: 'yes' })} /> : null}
    <NextWeights />
    <Part title="Coach, as often as you like"><Txt>{offer ? `Free gives you ${FREE_QUESTIONS} questions a month.` : 'No limit while you have Plus.'}</Txt></Part><Part title="A whole week reworked at once"><Txt>Busy, sore or away. You say yes before anything moves.</Txt></Part>
    {!offer ? <View>{plus.kind === 'ending' ? <Button kind="quiet" testID="keep-plus" label="Keep Plus after all" onPress={() => keep({ plus: { ...plus, kind: 'on' } }, `Plus will renew on ${shortDate(plus.date)}.`)} /> : <><Opens testID="change-pay" big title={plus.pay === 'year' ? 'Pay monthly instead' : 'Pay yearly instead'} sub={`${priceOf(plus.pay === 'year' ? 'month' : 'year')}, from ${shortDate(plus.date)}`} onPress={() => open('change-plan')} /><Opens testID="cancel" big title="Cancel Plus" sub="Two taps. You keep what you paid for" onPress={() => open('cancel-plan')} /></>}</View>
      : hold ? <Aside>Hold off on this for now. Your workouts are on hold until you have talked with a doctor. There is no reason to pay before then.</Aside>
      : <Part testID="offer" title={again ? 'Start Plus again' : `Try it free for ${FREE_DAYS} days`}><HowPaid value={pay} onChange={setPay} /><Dates of={again ? [{ date: TODAY, what: `${money(PRICE[pay])}, then every ${pay} until you cancel.` }] : [{ date: TODAY, what: 'Nothing to pay. Plus starts now.' }, { date: remindOn, what: 'We remind you that the free week is ending.' }, { date: firstCharge, what: `First payment, ${money(PRICE[pay])}. Then every ${pay} until you cancel.` }]} /><Button testID="try" label={again ? `Start for ${priceOf(pay)}` : 'Start the free week'} onPress={() => open('pay', { pay, again: again ? 'yes' : '' })} /></Part>}
  </Main><Band><Part title={offer ? 'Free, always' : 'Yours even without Plus'}><Points of={free} /></Part>
    <Part title="Questions"><Questions of={[{ id: 'cancel', q: 'How do I cancel?', a: offer ? 'Open this page and tap Cancel. It takes two taps, and we never ask you to call or write.' : 'Tap Cancel above. You keep Plus until the day you have paid for.' }, { id: 'money', q: 'What does the money pay for?', a: 'The computers behind Coach and your plan cost money to run every day. Memberships pay for them, and for the small team that makes Form.' }, { id: 'after', q: 'What happens to my workouts if I stop?', a: 'Nothing. Every set you logged stays yours, and you can keep logging.' }]} /></Part>
    <View>{offer ? <Opens testID="restore" big title="I already paid" sub="Find a membership you bought before" onPress={() => open('restore')} /> : null}<Opens testID="code" big title="I have a code" sub="From us or from family" onPress={() => open('plus-code')} /></View>
    <Txt role="meta" tone="soft">Sample prices, dates and lists. None of this is final.</Txt></Band></Flat>;
}
/** The thing itself: one movement, as it was logged and as Plus would set it next. */
function NextWeights() {
  const { s } = useForm(), { calm, roomy } = useLook(), styles = useStyles(), up = nextUp(s), [side, setSide] = useState<'last' | 'next'>(calm ? 'next' : 'last');
  // Turns over once by itself, so it is plain what changes. After that it is the person's to turn.
  useEffect(() => { if (calm) return undefined; const timer = setTimeout(() => setSide('next'), 1600); return () => clearTimeout(timer); }, [calm]);
  if (!up) return <Part title="Your next weights, worked out"><Txt>After your first workout, Plus reads what you logged and sets the weight and reps for the next one.</Txt></Part>;
  return <Part testID="next-weights" title="Your next weights, worked out"><View style={styles.row}>{roomy ? null : <Pic id={up.id} box={sizes.miniShort} plain />}<View style={styles.grow}><Txt role="bodyStrong">{nameOf(up.id)}</Txt><Words label="Which workout" testID="turn" options={[{ id: 'last', label: 'You did' }, { id: 'next', label: 'Next time' }]} value={side} onChange={setSide} /></View></View>
    <View accessibilityLiveRegion="polite" style={styles.next}><Sets id={up.id} sets={side === 'next' ? up.next : up.last} kinds={(i) => (side === 'last' ? 'last' : up.up.includes(i) ? 'done' : 'plan')} box={roomy ? 'mid' : 'large'} /></View><Txt tone="soft" digits>{side === 'next' ? up.why : `${longDay(up.date)}, ${shortDate(up.date)}`}</Txt></Part>;
}
const HowPaid = ({ value, onChange }: { value: Pay; onChange: (pay: Pay) => void }) => <Picks testID="pay" label="How you pay" value={value} onChange={(id) => onChange(id as Pay)} options={[{ id: 'year', title: priceOf('year'), sub: `${money(PRICE.year / 12)} a month` }, { id: 'month', title: priceOf('month'), sub: 'Stop after any month' }]} />;

/* ---------------- the steps ---------------- */

export function Pay({ p }: { p: Params }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), pay: Pay = p.pay === 'month' ? 'month' : 'year', fix = p.fix === 'yes', again = p.again === 'yes', [no, setNo] = useState(false), days = pay === 'year' ? 365 : 31;
  const yes = () => { back(); if (fix) keep({ plus: { ...plus, kind: 'on', date: addDays(TODAY, days) } }, 'Payment went through. Thank you.'); else if (again) keep({ plus: { kind: 'on', pay, date: addDays(TODAY, days) } }, 'Plus is on.'); else keep({ plus: { kind: 'trial', pay, date: firstCharge } }, `Plus is on. Free until ${shortDate(firstCharge)}.`); };
  return <Flat testID="pay-sheet"><Main gap="wide"><Title sub={fix ? `${money(PRICE[pay])} is due. Apple can try your card again, or you can pick another way to pay.` : again ? `${money(PRICE[pay])} today, then every ${pay} until you cancel.` : `Nothing today. ${money(PRICE[pay])} on ${shortDate(firstCharge)}, then every ${pay} until you cancel.`}>{fix ? 'Fix the payment' : 'Confirm'}</Title>
    {no ? <><Aside tone="plain" icon="check">Nothing was charged. You can come back to this any time. Form keeps working the same way.</Aside><Button kind="quiet" testID="pay-back" label="Back to membership" onPress={back} /></> : <PhoneAsks who="Apple" asks={fix ? 'Try the payment again?' : 'Confirm Form Plus?'} yes="Confirm" no="Not now" onYes={yes} onNo={() => setNo(true)} />}</Main></Flat>;
}
export function ChangePlan() {
  const { back } = useForm(), { floor } = useGlance(), [{ plus }, keep] = useAccount(), [pay, setPay] = useState<Pay>(plus.pay);
  return <Flat testID="change-plan" floor={floor} foot={<Next testID="change-plan-yes" label={pay === plus.pay ? 'Keep it as it is' : `Pay ${pay === 'year' ? 'yearly' : 'monthly'} from ${shortDate(plus.date)}`} onPress={() => { back(); if (pay !== plus.pay) keep({ plus: { ...plus, pay } }, `From ${shortDate(plus.date)} you pay ${priceOf(pay)}.`); }} />}><Main gap="wide"><Title sub={`You have already covered the time until ${shortDate(plus.date)}. A change starts on that day.`}>How you pay</Title><HowPaid value={pay} onChange={setPay} /></Main></Flat>;
}
export function CancelPlan() {
  const { back } = useForm(), { floor } = useGlance(), [{ plus }, keep] = useAccount();
  return <Flat testID="cancel-plan" floor={floor} foot={<Next kind="stop" testID="cancel-yes" label="Cancel Plus" onPress={() => { back(); keep({ plus: { ...plus, kind: 'ending' } }, 'Cancelled. You won’t be charged again.'); }} />}><Main gap="wide"><Title>Cancel Plus?</Title>
    <Dates of={[{ date: TODAY, what: 'Nothing changes. You won’t be charged again.' }, { date: plus.date, what: `${plus.kind === 'trial' ? 'The free week ends' : 'Plus ends'}. You set your own weights again, and Coach answers ${FREE_QUESTIONS} questions a month.` }]} />
    <Part title="You keep"><Points of={['Your plan', 'Every workout you logged', 'Your groups and your settings']} /></Part><Link testID="cancel-no" label="Keep Plus" onPress={back} /></Main></Flat>;
}
export function Restore() {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), [found, setFound] = useState<'looking' | 'none'>('looking');
  useEffect(() => { if (found !== 'looking') return undefined; const timer = setTimeout(() => { if (plus.kind === 'ended') { back(); keep({ plus: { ...plus, kind: 'on', date: addDays(TODAY, 25) } }, 'Found it. Plus is back on.'); } else setFound('none'); }, 1400); return () => clearTimeout(timer); }, [found, plus, back, keep]);
  return <Flat testID="restore-sheet"><Main gap="wide"><View accessibilityLiveRegion="polite"><Title sub={found === 'looking' ? 'We ask Apple what this Apple account has bought.' : 'This Apple account has no Form membership that is still running.'}>{found === 'looking' ? 'Looking for a membership' : 'We didn’t find one'}</Title></View>
    {found === 'none' ? <><Part title="Two things to check"><Points of={['Did you pay on our website? Sign in the same way you did there.', 'Is this phone using a different Apple account? Switch, then look again.']} /></Part><Button kind="quiet" icon="rotate-cw" testID="restore-again" label="Look again" onPress={() => setFound('looking')} /></> : null}</Main></Flat>;
}
const CODE = 'FAMILY7';
export function PlusCode() {
  const { back } = useForm(), { floor } = useGlance(), styles = useStyles(), { c } = useLook(), type = useInputType('button'), [, keep] = useAccount(), [words, setWords] = useState(''), [wrong, setWrong] = useState(false), until = addDays(TODAY, 90);
  const use = () => { if (words.trim().toUpperCase() === CODE) { back(); keep({ plus: { kind: 'ending', pay: 'year', date: until } }, `Plus is on until ${shortDate(until)}. Nothing to pay.`); } else setWrong(true); };
  return <Flat testID="code-sheet" floor={floor} foot={<Next testID="code-use" label="Use this code" disabled={!words.trim()} onPress={use} />}><Main><Title sub="A code gives you Plus for a while with nothing to pay. It stops by itself.">Use a code</Title>
    <TextInput testID="code-input" accessibilityLabel="Your code" placeholder="Your code" placeholderTextColor={c.soft} value={words} autoCapitalize="characters" autoCorrect={false} onChangeText={(x) => { setWords(x); setWrong(false); }} onSubmitEditing={use} {...type.scaling} style={[type.style, styles.input]} />
    {wrong ? <Txt tone="care" accessibilityLiveRegion="polite">That code didn’t match. Check each letter and number.</Txt> : <Txt tone="soft">{`Sample code: ${CODE}`}</Txt>}</Main></Flat>;
}
const useStyles = makeStyles(({ c }) => ({ grow: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, next: { paddingVertical: space.s4 }, input: { color: c.ink, backgroundColor: wash.leafPale, ...sizes.field, paddingHorizontal: space.s20, outlineWidth: 0 } }));
