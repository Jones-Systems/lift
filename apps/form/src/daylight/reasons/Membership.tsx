// Membership: what Plus would do with someone's own last log, what it costs and on which day, and a way out as easy as the way in.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { firstCharge, FREE_DAYS, FREE_QUESTIONS, fullDate, hasPlus, money, nextUp, PRICE, priceOf, remindOn, useAccount, type Pay, type Plus } from '../../whole/areas/account/facts';
import { addDays, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, plural, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Button, Field, Icon, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Inside, Pill, Pills } from './parts';
import { Band, Mark, OneOf, Pile } from './Pile';
import { at } from './tokens';

const free = 'Your reasons and check-ins, your plan, logging every set, every past workout, all movements and cues, your group, and everything about staying safe.';
export function Membership() {
  const { s, go } = useForm(), [a, keep] = useAccount(), { plus } = a, offer = !hasPlus(a), up = nextUp(s), [side, setSide] = useState<'last' | 'next'>('next'), [pay, setPay] = useState<Pay>('year'), styles = useStyles(), again = plus.kind === 'ended', sets = up ? (side === 'next' ? up.next : up.last) : [];
  return <Pile testID="membership" title={offer ? 'Form is free' : 'Form Plus'} intro={offer ? 'Plus is for when you want the next step worked out for you.' : undefined}>
    {offer ? null : <Mine plus={plus} />}
    <Band tone={offer ? 'aqua' : 'sun'} title={offer ? 'What Plus does with your log' : 'Your next weights, worked out'} move={up?.id ?? 'goblet-squat'} live testID="next-weights">
      {up ? <><OneOf testID="turn" label="Which workout" options={[{ id: 'last', label: 'You did' }, { id: 'next', label: 'Next time' }]} value={side} onChange={setSide} />
        <View accessibilityLiveRegion="polite"><Txt role="bodyStrong">{side === 'last' ? `${nameOf(up.id)}, ${sayDay(up.date)}` : nameOf(up.id)}</Txt>{sets.map((x, i) => { const on = side === 'next' && up.up.includes(i); return <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${saySet(x, up.id, s.profile.units)}${on ? ', changed' : ''}`} style={styles.set}><Txt role="meta" digits style={at.setNo}>{`Set ${i + 1}`}</Txt><Txt role={on ? 'bodyStrong' : 'body'} digits>{saySet(x, up.id, s.profile.units)}</Txt>{on ? <Icon name="arrow-up" tone="action" box={size.iconSmall} /> : null}</View>; })}</View>{side === 'next' ? <Txt>{up.why}</Txt> : null}</> : <Txt>After your first workout, Plus reads what you logged and sets the weight and reps for the next one.</Txt>}
      <Txt>{offer ? `And Coach as often as you like. Free gives you ${FREE_QUESTIONS} questions a month.` : 'And Coach, as often as you like.'}</Txt></Band>
    {!offer ? null : s.profile.onHold ? <Band tone="care" title="Hold off on this for now" sub="Your workouts are on hold until you have talked with a doctor. There is no reason to pay before then." /> : <Band tone="sun" title={again ? 'Start Plus again' : `Free for ${FREE_DAYS} days, then your choice`} sub={again ? `Plus ended on ${shortDate(plus.date)}. Your plan and every set are still here.` : undefined}>
      <PayChoice value={pay} onChange={setPay} /><Days list={again ? [['Today', `${money(PRICE[pay])}, then every ${pay} until you cancel.`]] : [['Today', 'Nothing to pay. Plus starts.'], [shortDate(remindOn), 'We remind you the free week is ending.'], [shortDate(firstCharge), `${money(PRICE[pay])}, then every ${pay} until you cancel.`]]} />
      <Button testID="try" label={again ? `Start for ${priceOf(pay)}` : 'Start the free week'} onPress={() => go('pay', { pay, again: again ? 'yes' : '' })} /></Band>}
    <Band tone="leaf" title={offer ? 'Free, always' : 'Yours even without Plus'} sub={free} />
    <Band title="Good to know" sub={offer ? 'To cancel, open this page and tap Cancel. It takes two taps. Everything you logged stays yours.' : 'If you stop, every set you logged stays yours, and you can keep logging.'}><Pills>{offer ? <Pill testID="restore" label="I already paid" onPress={() => go('restore')} /> : null}<Pill testID="code" label="I have a code" onPress={() => go('plus-code')} />{plus.kind === 'ending' ? <Pill testID="keep-plus" label="Keep Plus after all" onPress={() => keep({ plus: { ...plus, kind: 'on' } }, `Plus will renew on ${shortDate(plus.date)}.`)} /> : null}</Pills><Txt role="meta" tone="soft">Sample prices and dates. None of this is final.</Txt></Band>
  </Pile>;
}
function Mine({ plus }: { plus: Plus }) {
  const { go } = useForm(), { kind, date, pay } = plus, other = pay === 'year' ? 'month' : 'year', [title, sub] = kind === 'trial' ? [`Free until ${shortDate(date)}`, `Then ${priceOf(pay)}, unless you cancel before that day.`] : kind === 'ending' ? [`Ends ${fullDate(date)}`, 'You won’t be charged again. Plus stays on until then.'] : kind === 'unpaid' ? ['Your payment didn’t go through', `Nothing is lost. Plus stays on until ${shortDate(date)} while you sort it out.`] : [`Renews ${fullDate(date)}`, `${priceOf(pay)}, paid through Apple.`];
  return <Band testID="plus-status" tone={kind === 'unpaid' ? 'care' : 'aqua'} big title={title} sub={sub}>{kind === 'unpaid' ? <Button testID="fix-pay" label="Fix the payment" onPress={() => go('pay', { pay, fix: 'yes' })} /> : null}{kind === 'ending' ? null : <Pills><Pill ground testID="change-pay" label={`Pay ${other}ly instead`} onPress={() => go('change-plan')} /><Pill ground testID="cancel" label="Cancel Plus" onPress={() => go('cancel-plan')} /></Pills>}</Band>;
}
const PayChoice = ({ value, onChange }: { value: Pay; onChange: (pay: Pay) => void }) => <View accessibilityRole="radiogroup" accessibilityLabel="How you pay"><Mark testID="pay-year" title={priceOf('year')} sub={`That is ${money(PRICE.year / 12)} a month`} on={value === 'year'} onPress={() => onChange('year')} /><Mark testID="pay-month" title={priceOf('month')} sub="Stop after any month" on={value === 'month'} last onPress={() => onChange('month')} /></View>;
/** What happens on which day. */
function Days({ list }: { list: readonly (readonly [string, string])[] }) { const styles = useStyles(), { roomy } = useLook(); return <View style={styles.days}>{list.map(([when, what]) => <View key={when} accessible accessibilityLabel={`${when}. ${what}`} style={styles.day}><Txt role="bodyStrong" digits style={roomy ? undefined : at.whenWide}>{when}</Txt><Txt style={styles.grow}>{what}</Txt></View>)}</View>; }

/* ---------------- sheets ---------------- */

export function PaySheet({ p }: { p: Params }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), pay: Pay = p.pay === 'month' ? 'month' : 'year', fix = p.fix === 'yes', again = p.again === 'yes', [no, setNo] = useState(false), until = addDays(TODAY, pay === 'year' ? 365 : 31);
  const yes = () => { back(); if (fix) keep({ plus: { ...plus, kind: 'on', date: until } }, 'Payment went through. Thank you.'); else if (again) keep({ plus: { kind: 'on', pay, date: until } }, 'Plus is on.'); else keep({ plus: { kind: 'trial', pay, date: firstCharge } }, `Plus is on. Free until ${shortDate(firstCharge)}.`); };
  return <Inside testID="pay-sheet" foot={no ? <Button label="Close" onPress={back} /> : <><Button testID="phone-yes" label="Confirm" onPress={yes} /><Button kind="plain" testID="phone-no" label="Not now" onPress={() => setNo(true)} /></>}>{no ? <><Txt role="sectionTitle">Nothing was charged</Txt><Txt>You can come back to this any time. Form keeps working the same way.</Txt></> : <><Txt>{fix ? `${money(PRICE[pay])} is due. Apple can try your card again.` : again ? `${money(PRICE[pay])} today, then every ${pay} until you cancel.` : `Nothing today. ${money(PRICE[pay])} on ${shortDate(firstCharge)}, then every ${pay} until you cancel.`}</Txt><Txt role="meta" tone="soft">Sample. Apple shows its own question here.</Txt></>}</Inside>;
}
export function ChangePlan() { const { back } = useForm(), [{ plus }, keep] = useAccount(), [pay, setPay] = useState<Pay>(plus.pay); return <Inside testID="change-plan" foot={<Button testID="change-plan-yes" label={pay === plus.pay ? 'Keep it as it is' : `Pay ${pay}ly from ${shortDate(plus.date)}`} onPress={() => { back(); if (pay !== plus.pay) keep({ plus: { ...plus, pay } }, `From ${shortDate(plus.date)} you pay ${priceOf(pay)}.`); }} />}><PayChoice value={pay} onChange={setPay} /><Txt>{`You have already paid for the time until ${shortDate(plus.date)}. A change starts on that day.`}</Txt></Inside>; }
export function CancelPlan() { const { back } = useForm(), [{ plus }, keep] = useAccount(); return <Inside testID="cancel-plan" foot={<><Button kind="stop" testID="cancel-yes" label="Cancel Plus" onPress={() => { back(); keep({ plus: { ...plus, kind: 'ending' } }, 'Cancelled. You won’t be charged again.'); }} /><Button kind="plain" label="Keep Plus" onPress={back} /></>}><Days list={[['Today', 'Nothing changes. You won’t be charged again.'], [shortDate(plus.date), `${plus.kind === 'trial' ? 'The free week ends' : 'Plus ends'}. You set your own weights again, and Coach answers ${FREE_QUESTIONS} questions a month.`]]} /><Txt>You keep your reasons, your plan, every workout you logged and your group.</Txt></Inside>; }
export function Restore() {
  const { back, s } = useForm(), [{ plus }, keep] = useAccount(), [found, setFound] = useState<'looking' | 'none'>('looking');
  useEffect(() => { if (found !== 'looking') return undefined; const timer = setTimeout(() => { if (plus.kind === 'ended') { back(); keep({ plus: { ...plus, kind: 'on', date: addDays(TODAY, 25) } }, 'Found it. Plus is back on.'); } else setFound('none'); }, 1400); return () => clearTimeout(timer); }, [found, plus, back, keep]);
  return <Inside testID="restore-sheet" foot={found === 'none' ? <Button kind="quiet" testID="restore-again" label="Look again" onPress={() => setFound('looking')} /> : undefined}>{found === 'looking' ? <Txt accessibilityLiveRegion="polite">Asking Apple what this account has bought.</Txt> : <><Txt role="sectionTitle">We didn’t find one</Txt><Txt>This Apple account has no Form membership that is still running. Did you pay on our website? Sign in the same way you did there. Or this phone may use a different Apple account.</Txt>{s.sessions.length ? <Txt>{`Your ${plural(s.sessions.length, 'workout')} are safe either way.`}</Txt> : null}</>}</Inside>;
}
const CODE = 'FAMILY7';
export function PlusCode() {
  const { back } = useForm(), [, keep] = useAccount(), [words, setWords] = useState(''), [wrong, setWrong] = useState(false), until = addDays(TODAY, 90), use = () => { if (words.trim().toUpperCase() === CODE) { back(); keep({ plus: { kind: 'ending', pay: 'year', date: until } }, `Plus is on until ${shortDate(until)}. Nothing to pay.`); } else setWrong(true); };
  return <Inside testID="code-sheet" foot={<Button testID="code-use" label="Use this code" disabled={!words.trim()} onPress={use} />}><Field label="Your code" testID="code-input" value={words} autoCapitalize="characters" autoCorrect={false} onChangeText={(x) => { setWords(x); setWrong(false); }} onSubmitEditing={use} />{wrong ? <Txt tone="care" accessibilityLiveRegion="polite">That code didn’t match. Check each letter and number.</Txt> : <Txt>{`A code gives you Plus for a while with nothing to pay. It stops by itself. (Sample code: ${CODE})`}</Txt>}</Inside>;
}

const useStyles = makeStyles(() => ({ grow: { flex: 1, minWidth: 0 }, set: { ...at.logLine, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, days: { gap: space.s12 }, day: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 } }));
