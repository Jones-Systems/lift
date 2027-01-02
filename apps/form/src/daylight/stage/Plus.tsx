// Membership. What it adds is shown by the person on the stage: your own next weight, and why. What it costs, when, and every
// way out stand in plain words.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { firstCharge, FREE_DAYS, FREE_QUESTIONS, fullDate, hasPlus, money, nextUp, PRICE, priceOf, remindOn, useAccount, type Pay, type Plus } from '../../whole/areas/account/facts';
import { PhoneAsks } from '../../whole/areas/account/parts';
import { addDays, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, plural, sayLoad, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Buttons, Txt } from '../../whole/kit';
import { Answers, Choice, Choices, Dates, Doors, Facts, Say } from './bits';
import { Board, Part } from './Board';
import { SetTable } from './parts';
import { sayOn } from './Past';
import type { Scene } from './scene';
import { turnTo } from './tokens';

const STAND = { id: 'calf-raise', pose: 'stands' as const, face: turnTo.front };
const free = ['Your plan, and changing it yourself', 'Logging every set, and every past workout', 'All movements and their cues', 'Your groups', 'Every setting, and everything about staying safe'];
const headline = ({ kind, date, pay }: Plus): [string, string] => ({ trial: [`Free until ${shortDate(date)}`, `Then ${priceOf(pay)}, unless you cancel before that day.`], on: [`Renews ${fullDate(date)}`, `${priceOf(pay)}, paid through Apple.`], ending: [`Ends ${fullDate(date)}`, 'You won’t be charged again. Plus stays on until then.'], unpaid: ['Your payment didn’t go through', `Plus stays on until ${shortDate(date)} while you sort it out.`], free: ['', ''], ended: ['', ''] } satisfies Record<Plus['kind'], [string, string]>)[kind];
/** The next weight, large, done by the person. */
function useNext(): { up: ReturnType<typeof nextUp>; scene: Scene } {
  const { s } = useForm(), up = nextUp(s), i = up?.up[0] ?? 0, set = up?.next[i];
  return { up, scene: up && set ? { id: up.id, number: true, title: sayLoad(set, up.id, s.profile.units), line: `${nameOf(up.id)}, set ${i + 1} next time`, warm: 0.4 } : { ...STAND, title: 'Your next weights', line: 'Worked out from what you log' } };
}
function Why({ up }: { up: NonNullable<ReturnType<typeof nextUp>> }) { return <Part title="Your next weights, worked out" testID="next-weights"><Txt>{up.why}</Txt><SetTable id={up.id} title="Next time" sets={up.next} then={{ title: shortDate(up.date), sets: up.last }} now={up.up[0]} /></Part>; }

export function Membership(_: { p: Params }) {
  const { s, go } = useForm(), [a, keep] = useAccount(), { plus } = a, offer = !hasPlus(a), again = plus.kind === 'ended', hold = s.profile.onHold, [pay, setPay] = useState<Pay>('year'), { up, scene } = useNext(), [title, sub] = headline(plus), unpaid = plus.kind === 'unpaid';
  const foot = offer ? (hold ? undefined : <Button testID="try" label={again ? 'Start Plus again' : `Try it free for ${FREE_DAYS} days`} onPress={() => go('pay', { pay, again: again ? 'yes' : '' })} />) : unpaid ? <Button testID="fix-pay" label="Fix the payment" onPress={() => go('pay', { pay: plus.pay, fix: 'yes' })} /> : plus.kind === 'ending' ? <Button kind="quiet" testID="keep-plus" label="Keep Plus after all" onPress={() => keep({ plus: { ...plus, kind: 'on' } }, `Plus will renew on ${shortDate(plus.date)}.`)} /> : undefined;
  return <Board testID="membership" start="half" title={offer ? 'Form Plus' : title} line={offer ? (hold ? 'Hold off for now. There is no reason to pay before a doctor says yes.' : 'Your next weights worked out, and Coach any time.') : sub} scene={scene} foot={foot}>
    {again ? <Txt>{`Plus ended on ${sayOn(plus.date)}. ${s.sessions.length ? `Your plan and all ${plural(s.sessions.length, 'workout')} are` : 'Your plan is'} still here, and you can keep logging.`}</Txt> : null}
    {offer && !hold ? <Part title="What it costs"><PayChoice value={pay} onChange={setPay} /><Dates list={again ? [{ when: 'Today', what: `${money(PRICE[pay])}, then every ${pay} until you cancel`, now: true }] : [{ when: 'Today', what: 'Nothing to pay. Plus starts now.', now: true }, { when: sayOn(remindOn), what: 'We remind you that the free week is ending.' }, { when: sayOn(firstCharge), what: `First payment, ${money(PRICE[pay])}. Then every ${pay} until you cancel.` }]} /></Part> : null}
    {up ? <Why up={up} /> : <Txt>After your first workout, Plus reads what you logged and sets the weight and reps for the next one.</Txt>}
    <Part title="Also in Plus"><Facts of={[offer ? `Coach as often as you like. Free gives you ${FREE_QUESTIONS} questions a month` : 'Coach as often as you like', 'A whole week reworked at once. You say yes before anything moves']} /></Part>
    {offer || plus.kind === 'ending' ? null : <Doors list={[{ id: 'change-pay', title: plus.pay === 'year' ? 'Pay monthly instead' : 'Pay yearly instead', sub: `${priceOf(plus.pay === 'year' ? 'month' : 'year')}, from ${shortDate(plus.date)}`, onPress: () => go('change-plan') }, { id: 'cancel', title: 'Cancel Plus', sub: 'Two taps. You keep what you paid for', onPress: () => go('cancel-plan') }]} />}
    <Part title={offer ? 'Free, always' : 'Yours even without Plus'}><Facts of={free} /></Part>
    <Answers list={[{ id: 'cancel', q: 'How do I cancel?', a: offer ? 'Open this page and tap Cancel. It takes two taps, and we never ask you to call or write.' : 'Tap Cancel above. You keep Plus until the day you have paid for.' }, { id: 'money', q: 'What does the money pay for?', a: 'The computers behind Coach and your plan cost money to run every day. Memberships pay for them, and for the small team that makes Form.' }, { id: 'after', q: 'What happens to my workouts if I stop?', a: 'Nothing. Every set you logged stays yours, and you can keep logging.' }]} />
    <View><Doors list={[offer && { id: 'restore', title: 'I already paid', sub: 'Find a membership you bought before', onPress: () => go('restore') }, { id: 'code', title: 'I have a code', sub: 'From us or from family', onPress: () => go('plus-code') }]} /><Txt role="meta" tone="soft">Sample prices, dates and lists. None of this is final.</Txt></View>
  </Board>;
}
const PayChoice = ({ value, onChange }: { value: Pay; onChange: (pay: Pay) => void }) => <Choices label="How you pay">{(['year', 'month'] as const).map((pay) => <Choice key={pay} testID={`pay-${pay}`} title={priceOf(pay)} sub={pay === 'year' ? `${money(PRICE.year / 12)} a month` : 'Stop after any month'} on={value === pay} onPress={() => onChange(pay)} />)}</Choices>;

export function PaySheet({ p }: { p: Params }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), { scene } = useNext(), pay: Pay = p.pay === 'month' ? 'month' : 'year', fix = p.fix === 'yes', again = p.again === 'yes', [no, setNo] = useState(false), days = pay === 'year' ? 365 : 31;
  const yes = () => { back(); if (fix) keep({ plus: { ...plus, kind: 'on', date: addDays(TODAY, days) } }, 'Payment went through. Thank you.'); else if (again) keep({ plus: { kind: 'on', pay, date: addDays(TODAY, days) } }, 'Plus is on.'); else keep({ plus: { kind: 'trial', pay, date: firstCharge } }, `Plus is on. Free until ${shortDate(firstCharge)}.`); };
  return <Board testID="pay-sheet" start="half" title={fix || again ? `${money(PRICE[pay])} today` : 'Nothing to pay today'} line={fix ? 'Apple can try your card again, or you can pick another way to pay.' : again ? `Then every ${pay} until you cancel.` : `${money(PRICE[pay])} on ${sayOn(firstCharge)}, then every ${pay} until you cancel.`} scene={scene} foot={no ? <Button kind="quiet" testID="pay-back" label="Go back" onPress={back} /> : undefined}>
    {no ? <Txt>Nothing was charged. You can come back to this any time. Form keeps working the same way.</Txt> : <PhoneAsks who="Apple" asks={fix ? 'Try the payment again?' : 'Confirm Form Plus?'} yes="Confirm" no="Not now" onYes={yes} onNo={() => setNo(true)} />}</Board>;
}
export function ChangePlan(_: { p: Params }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), { scene } = useNext(), [pay, setPay] = useState<Pay>(plus.pay), same = pay === plus.pay;
  return <Board testID="change-plan" start="half" title="How you pay" line={`You have covered the time until ${sayOn(plus.date)}. A change starts on that day.`} scene={scene} foot={<Button testID="change-plan-yes" label={same ? 'Keep it as it is' : `Pay ${pay === 'year' ? 'yearly' : 'monthly'}`} onPress={() => { back(); if (!same) keep({ plus: { ...plus, pay } }, `From ${shortDate(plus.date)} you pay ${priceOf(pay)}.`); }} />}><PayChoice value={pay} onChange={setPay} /></Board>;
}
export function CancelPlan(_: { p: Params }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), trial = plus.kind === 'trial';
  return <Board testID="cancel-plan" start="half" title="Cancel Plus?" scene={{ id: 'goblet-squat', title: 'You keep everything', line: 'Your plan, every workout, your groups' }} foot={<Buttons><Button fill kind="quiet" testID="cancel-no" label="Keep Plus" onPress={back} /><Button fill kind="stop" testID="cancel-yes" label="Cancel Plus" onPress={() => { back(); keep({ plus: { ...plus, kind: 'ending' } }, 'Cancelled. You won’t be charged again.'); }} /></Buttons>}>
    <Dates list={[{ when: 'Today', what: 'Nothing changes. You won’t be charged again.', now: true }, { when: sayOn(plus.date), what: `${trial ? 'The free week ends' : 'Plus ends'}. You set your own weights again, and Coach answers ${FREE_QUESTIONS} questions a month.` }]} /></Board>;
}
export function Restore(_: { p: Params }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), [looking, setLooking] = useState(true), ended = plus.kind === 'ended';
  useEffect(() => { if (!looking) return undefined; const timer = setTimeout(() => { if (ended) { back(); keep({ plus: { ...plus, kind: 'on', date: addDays(TODAY, 25) } }, 'Found it. Plus is back on.'); } else setLooking(false); }, 1400); return () => clearTimeout(timer); }, [looking]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Board testID="restore-sheet" start="half" title={looking ? 'Looking for it' : 'We didn’t find one'} line={looking ? 'We ask Apple what this Apple account has bought.' : 'This Apple account has no Form membership that is still running.'} scene={{ ...STAND, title: looking ? 'One moment' : 'Not this account' }} foot={<Button testID="restore-again" kind="quiet" label="Look again" disabled={looking} onPress={() => setLooking(true)} />}>
    {looking ? null : <Facts of={['Paid on our website? Sign in the same way you did there.', 'Another Apple account on this phone? Switch, then look again.']} />}</Board>;
}
const CODE = 'FAMILY7';
export function PlusCode(_: { p: Params }) {
  const { back } = useForm(), [, keep] = useAccount(), { scene } = useNext(), [words, setWords] = useState(''), [wrong, setWrong] = useState(false), until = addDays(TODAY, 90);
  const use = () => { if (words.trim().toUpperCase() === CODE) { back(); keep({ plus: { kind: 'ending', pay: 'year', date: until } }, `Plus is on until ${shortDate(until)}. Nothing to pay.`); } else setWrong(true); };
  return <Board testID="code-sheet" start="half" title="Use a code" line="Plus for a while with nothing to pay. It stops by itself." scene={scene} foot={<Button testID="code-use" label="Use this code" disabled={!words.trim()} onPress={use} />}>
    <Say label="Your code" testID="code-input" value={words} onChange={(x) => { setWords(x); setWrong(false); }} sample={CODE} />{wrong ? <Txt tone="care" accessibilityLiveRegion="polite">That code didn’t match. Check each letter and number.</Txt> : <Txt role="meta" tone="soft">{`Sample code: ${CODE}`}</Txt>}</Board>;
}
