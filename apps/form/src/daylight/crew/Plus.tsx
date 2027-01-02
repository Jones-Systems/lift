// Membership. What it adds is shown with your own last sets; what it costs and when runs down one line from today; and the way out is as short as the way in.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { addDays, sayDay, shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, sayAmount, sayLoad, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { firstCharge, FREE_DAYS, FREE_QUESTIONS, fullDate, hasPlus, money, nextUp, PRICE, priceOf, remindOn, useAccount, type Pay, type Plus } from '../../whole/areas/account/facts';
import { PhoneAsks } from '../../whole/areas/account/parts';
import { Arrive, Button, Field, Icon, Stack, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { Below, Link, Links, Paper, Part, Words } from './parts';
import { Along, Aside, Fold, Pick, Picks, Points, Top } from './pieces';
import { box, round, wash } from './tokens';

const free = ['Your plan, and changing it yourself', 'Logging every set', 'Every past workout', 'All movements and their cues', 'Your groups', 'Every setting', 'Everything about staying safe'];
const headline = ({ kind, date, pay }: Plus): [string, string] => ({
  trial: [`Free until ${shortDate(date)}`, `Then ${priceOf(pay)}, unless you cancel before that day.`], on: [`Renews ${fullDate(date)}`, `${priceOf(pay)}, paid through Apple.`], ending: [`Ends ${fullDate(date)}`, "You won't be charged again. Plus stays on until then."],
  unpaid: ["Your payment didn't go through", `Nothing is lost. Plus stays on until ${shortDate(date)} while you sort it out.`], free: ['Free', ''], ended: ['Ended', ''] } satisfies Record<Plus['kind'], [string, string]>)[kind];

export function Membership() {
  const { s, go } = useForm(), [{ plus }, keep] = useAccount(), offer = !hasPlus({ plus }), hold = s.profile.onHold, again = plus.kind === 'ended', [pay, setPay] = useState<Pay>('year'), [title, sub] = headline(plus), sell = offer && !hold;
  return <Paper testID="membership" back footer={sell ? <Button testID="try" label={again ? `Start for ${priceOf(pay)}` : `Try it free for ${FREE_DAYS} days`} onPress={() => go('pay', { pay, again: again ? 'yes' : '' })} /> : plus.kind === 'unpaid' ? <Button testID="fix-pay" label="Fix the payment" onPress={() => go('pay', { pay: plus.pay, fix: 'yes' })} /> : undefined} under={<>
    <Part title={offer ? 'Free, always' : 'Yours even without Plus'}><Points list={free} /></Part>
    <View><Fold testID="ask-cancel" q="How do I cancel?" a={offer ? 'Open this page and tap Cancel. It takes two taps, and we never ask you to call or write.' : 'Tap Cancel Plus above. You keep it until the day you have paid for.'} /><Fold testID="ask-money" q="What does the money pay for?" a="The computers behind Coach and your plan cost money to run every day. Memberships pay for them, and for the small team that makes Form." /><Fold testID="ask-after" q="What happens to my workouts if I stop?" a="Nothing. Every set you logged stays yours, and you can keep logging." /></View>
    <Links>{offer ? <Link icon="rotate-ccw" testID="restore" label="I already paid" onPress={() => go('restore')} /> : null}<Link icon="key-round" testID="code" label="I have a code" onPress={() => go('plus-code')} /></Links><Txt role="caption" tone="soft">Sample prices, dates and lists. None of this is final.</Txt></>}>
    {offer ? <Top title="Form is free" sub={again ? `Plus ended on ${shortDate(plus.date)}. Your plan and everything you logged are still here.` : 'Plus adds two things. You can try them and stop.'} /> : <Top title={title} sub={sub} kicker="Form Plus" />}
    <NextWeights /><View style={{ gap: space.s4 }}><Txt role="sectionTitle">Coach, as often as you like</Txt><Txt>{offer ? `Free gives you ${FREE_QUESTIONS} questions a month.` : 'No limit while you have Plus.'} Coach can also rework a whole week at once, and you say yes before anything moves.</Txt></View>
    {hold && offer ? <Aside title="Hold off on this for now">Your workouts are on hold until you have talked with a doctor. There is no reason to pay before then.</Aside> : sell ? <><Part title="What it costs"><PayChoice value={pay} onChange={setPay} /></Part><Along list={again ? [{ when: 'Today', what: `${money(PRICE[pay])}, then every ${pay} until you cancel.`, now: true }] : [{ when: 'Today', what: 'Nothing to pay. Plus starts now.', now: true }, { when: shortDate(remindOn), what: 'We remind you that the free week is ending.' }, { when: shortDate(firstCharge), what: `First payment, ${money(PRICE[pay])}. Then every ${pay} until you cancel.` }]} /></> : null}
    {offer ? null : <Links>{plus.kind === 'ending' ? <Link testID="keep-plus" label="Keep Plus after all" onPress={() => keep({ plus: { ...plus, kind: 'on' } }, `Plus will renew on ${shortDate(plus.date)}.`)} /> : <><Link icon="repeat" testID="change-pay" label={plus.pay === 'year' ? 'Pay monthly instead' : 'Pay yearly instead'} onPress={() => go('change-plan')} /><Link icon="circle-x" testID="cancel" label="Cancel Plus" onPress={() => go('cancel-plan')} /></>}</Links>}
  </Paper>;
}
/** One movement, as it was logged and as Plus would set it next. It turns over once by itself, then it is yours to turn. */
function NextWeights() {
  const { s } = useForm(), { calm, roomy } = useLook(), styles = useStyles(), up = nextUp(s), [side, setSide] = useState<'last' | 'next'>(calm ? 'next' : 'last'), units = s.profile.units;
  useEffect(() => { if (calm) return undefined; const timer = setTimeout(() => setSide('next'), 1600); return () => clearTimeout(timer); }, [calm]);
  if (!up) return <View style={{ gap: space.s4 }}><Txt role="sectionTitle">Your next weights, worked out</Txt><Txt>After your first workout, Plus reads what you logged and sets the weight and reps for the next one.</Txt></View>;
  const sets = side === 'next' ? up.next : up.last;
  return <View testID="next-weights" style={styles.next}><View style={styles.row}>{roomy ? null : <Pic id={up.id} box={box.now} plain />}<View style={styles.grow}><Txt role="sectionTitle">Your next weights, worked out</Txt><Txt tone="soft">{nameOf(up.id)}</Txt></View></View>
    <Words label="Which workout" testID="turn" options={[{ id: 'last', label: 'You did' }, { id: 'next', label: 'Next time' }]} value={side} onChange={setSide} />
    <View accessibilityLiveRegion="polite" style={styles.sets}>{sets.map((x, i) => { const moved = side === 'next' && up.up.includes(i); return <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${saySet(x, up.id, units)}${moved ? ', changed' : ''}`} style={[styles.set, moved && styles.moved]}><View style={styles.row2}><Txt role="caption" tone="soft">{`Set ${i + 1}`}</Txt>{moved ? <Icon name="arrow-up" tone="action" box={14} /> : null}</View><Txt role="bodyStrong" digits>{sayAmount(x)}</Txt><Txt digits tone={moved ? 'action' : 'soft'}>{sayLoad(x, up.id, units).replace(' each', '')}</Txt></View>; })}</View>
    <Txt tone="soft">{side === 'next' ? up.why : sayDay(up.date)}</Txt></View>;
}
const PayChoice = ({ value, onChange }: { value: Pay; onChange: (pay: Pay) => void }) => <Picks label="How you pay">{(['year', 'month'] as const).map((pay) => <Pick key={pay} testID={`pay-${pay}`} title={priceOf(pay)} sub={pay === 'year' ? `That is ${money(PRICE.year / 12)} a month` : 'Stop after any month'} on={value === pay} onPress={() => onChange(pay)} />)}</Picks>;

export function PaySheet({ p }: { p: Params }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), pay: Pay = p.pay === 'month' ? 'month' : 'year', fix = p.fix === 'yes', again = p.again === 'yes', [no, setNo] = useState(false), days = pay === 'year' ? 365 : 31;
  const yes = () => { back(); if (fix) keep({ plus: { ...plus, kind: 'on', date: addDays(TODAY, days) } }, 'Payment went through. Thank you.'); else if (again) keep({ plus: { kind: 'on', pay, date: addDays(TODAY, days) } }, 'Plus is on.'); else keep({ plus: { kind: 'trial', pay, date: firstCharge } }, `Plus is on. Free until ${shortDate(firstCharge)}.`); };
  return <Below testID="pay-sheet"><Txt>{fix ? `${money(PRICE[pay])} is due. Apple can try your card again, or you can pick another way to pay.` : again ? `${money(PRICE[pay])} today, then every ${pay} until you cancel.` : `Nothing today. ${money(PRICE[pay])} on ${shortDate(firstCharge)}, then every ${pay} until you cancel.`}</Txt>{no ? <Arrive fast><Aside kind="calm" title="Nothing was charged">You can come back to this any time. Form keeps working the same way.</Aside></Arrive> : <PhoneAsks who="Apple" asks={fix ? 'Try the payment again?' : 'Confirm Form Plus?'} yes="Confirm" no="Not now" onYes={yes} onNo={() => setNo(true)} />}</Below>;
}
export function ChangePlan() {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), [pay, setPay] = useState<Pay>(plus.pay);
  return <Below testID="change-plan" footer={<Button testID="change-plan-yes" label={pay === plus.pay ? 'Keep it as it is' : `Pay ${pay === 'year' ? 'yearly' : 'monthly'} from ${shortDate(plus.date)}`} onPress={() => { back(); if (pay !== plus.pay) keep({ plus: { ...plus, pay } }, `From ${shortDate(plus.date)} you pay ${priceOf(pay)}.`); }} />}><PayChoice value={pay} onChange={setPay} /><Txt tone="soft">{`You have paid until ${shortDate(plus.date)}, so a change starts that day.`}</Txt></Below>;
}
export function CancelPlan() {
  const { back } = useForm(), [{ plus }, keep] = useAccount();
  return <Below testID="cancel-plan" footer={<Stack gap="s8"><Button kind="stop" testID="cancel-yes" label="Cancel Plus" onPress={() => { back(); keep({ plus: { ...plus, kind: 'ending' } }, "Cancelled. You won't be charged again."); }} /><Button kind="quiet" testID="cancel-no" label="Keep Plus" onPress={back} /></Stack>}>
    <Along list={[{ when: 'Today', what: "Nothing changes. You won't be charged again.", now: true }, { when: fullDate(plus.date), what: `${plus.kind === 'trial' ? 'The free week ends' : 'Plus ends'}. You set your own weights again, and Coach answers ${FREE_QUESTIONS} questions a month.` }]} /><Txt>You keep your plan, every workout you logged, your groups and your settings.</Txt></Below>;
}
export function Restore() {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), [found, setFound] = useState<'looking' | 'none'>('looking');
  useEffect(() => { if (found !== 'looking') return undefined; const timer = setTimeout(() => { if (plus.kind === 'ended') { back(); keep({ plus: { ...plus, kind: 'on', date: addDays(TODAY, 25) } }, 'Found it. Plus is back on.'); } else setFound('none'); }, 1400); return () => clearTimeout(timer); }, [found, plus, back, keep]);
  return <Below testID="restore-sheet" footer={found === 'none' ? <Button kind="quiet" icon="rotate-cw" testID="restore-again" label="Look again" onPress={() => setFound('looking')} /> : undefined}>{found === 'looking' ? <View accessibilityLiveRegion="polite"><Txt role="bodyStrong">Looking for a membership</Txt><Txt tone="soft">We ask Apple what this Apple account has bought.</Txt></View> : <><Txt role="bodyStrong">{"We didn't find one that is still running."}</Txt><Txt>Did you pay on our website? Sign in here the same way you did there.</Txt><Txt>Is this phone using a different Apple account? Switch, then look again.</Txt></>}</Below>;
}
const CODE = 'FAMILY7';
export function PlusCode() {
  const { back } = useForm(), [, keep] = useAccount(), [words, setWords] = useState(''), [wrong, setWrong] = useState(false), until = addDays(TODAY, 90), use = () => { if (words.trim().toUpperCase() === CODE) { back(); keep({ plus: { kind: 'ending', pay: 'year', date: until } }, `Plus is on until ${shortDate(until)}. Nothing to pay.`); } else setWrong(true); };
  return <Below testID="code-sheet" footer={<Button testID="code-use" label="Use this code" disabled={!words.trim()} onPress={use} />}><Field label="Your code" testID="code-input" value={words} autoCapitalize="characters" autoCorrect={false} onChangeText={(x) => { setWords(x); setWrong(false); }} onSubmitEditing={use} />{wrong ? <Txt tone="care" accessibilityLiveRegion="polite">{"That code didn't match. Check each letter and number."}</Txt> : <Txt tone="soft">{`A code gives you Plus for a while with nothing to pay. It stops by itself. (Sample code: ${CODE})`}</Txt>}</Below>;
}
const useStyles = makeStyles(({ roomy }) => ({ grow: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, row2: { flexDirection: 'row', alignItems: 'center', gap: space.s4 }, next: { gap: space.s12 }, sets: { flexDirection: roomy ? 'column' : 'row', gap: space.s8 }, set: { flex: roomy ? undefined : 1, minWidth: 0, paddingVertical: space.s8, paddingHorizontal: space.s12, borderRadius: round.small }, moved: { backgroundColor: wash.leaf } }));
