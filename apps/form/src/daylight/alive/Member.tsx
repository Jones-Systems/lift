// Form Plus: the price in huge numbers, what it does for the life you picked, and a way out as short as the way in.
import { useState } from 'react';
import { View } from 'react-native';
import { fullDate, money, PRICE, priceOf, useAccount, type Pay, type Plus } from '../../whole/areas/account/facts';
import { shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Icon, SheetBody, Tap, Txt } from '../../whole/kit';
import { makeStyles, space } from '../../whole/look';
import { reasonOf } from '../../whole/paywall/reasons';
import { reasonsIn } from '../shared/training/life';
import { Band, Rise, Scroll } from './alive';
import { Ask, Lead } from './Lead';
import { big, gutter, sizes } from './tokens';
import { Act, Big, Head, Pad, Word } from './words';

/** There is one membership. It is on, ending, or its payment needs a look. */
export const sayMember = ({ kind, date, pay }: Plus) => (kind === 'unpaid' ? 'Your payment didn’t go through' : kind === 'ending' ? `Ends ${shortDate(date)}` : kind === 'ended' ? `Ended ${shortDate(date)}` : `${pay === 'year' ? 'Yearly' : 'Monthly'}, renews ${shortDate(date)}`);
const GIVES: readonly [string, string][] = [['A plan that fits your week', 'It moves when your week does, and your weights go up when you’re ready.'], ['A person to follow', 'Every movement, from any side, with the cues that help you.'], ['Coach, on every page', 'Talk or type. Ask for a swap, a shorter day, or a whole new week.'], ['Your form, checked', 'Film a set and see what to fix.'], ['Your group', 'Train alongside people you know.'], ['Every set you’ve done', 'And each movement going up, step by step.']];
/** Two ways to pay, side by side. The one that is on is green. */
function Ways({ value, onPick }: { value: Pay; onPick: (pay: Pay) => void }) {
  const styles = useStyles();
  return <View accessibilityRole="radiogroup" accessibilityLabel="How you pay" style={styles.ways}>{(['year', 'month'] as const).map((pay) => { const on = pay === value, tone = on ? 'onAction' as const : 'ink' as const; return <Tap key={pay} role="radio" chosen={on} testID={`pay-${pay}`} label={`${priceOf(pay)}. ${pay === 'year' ? `Comes to ${money(PRICE.year / 12)} a month` : 'Stop after any month'}`} onPress={() => onPick(pay)} style={[styles.way, on && styles.wayOn]}><Big as={big.small} cap={1.2} tone={tone}>{money(PRICE[pay])}</Big><Txt role="bodyStrong" tone={tone}>{`a ${pay}`}</Txt><Txt role="caption" tone={tone}>{pay === 'year' ? `Comes to ${money(PRICE.year / 12)} a month` : 'Stop after any month'}</Txt></Tap>; })}</View>;
}
export function Membership(_: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), [{ plus }, keep] = useAccount(), why = reasonsIn(s)[0] ?? 'unsure', over = plus.kind === 'ended', ending = plus.kind === 'ending';
  return <Scroll testID="membership"><Lead tone="green" title="Form Plus" number={Math.round(PRICE[plus.pay] * 100)} say={(n) => `$${(n / 100).toFixed(2)}`} unit={`a ${plus.pay}`} line={plus.kind === 'unpaid' ? `Your payment didn’t go through. Form keeps working until ${shortDate(plus.date)}.` : `${over ? 'Ended' : ending ? 'Ends' : 'Renews'} ${fullDate(plus.date)}`}>
      {plus.kind === 'unpaid' ? <Act on="green" testID="fix-pay" label="Fix the payment" onPress={() => go('pay', { pay: plus.pay, fix: 'yes' })} /> : ending ? <Act on="green" testID="keep-plus" label="Keep Form Plus" onPress={() => keep({ plus: { ...plus, kind: 'on' } }, `Form Plus renews ${shortDate(plus.date)}.`)} /> : over ? <Act on="green" testID="start-plus" label={`Start again for ${priceOf(plus.pay)}`} onPress={() => go('pay', { pay: plus.pay, again: 'yes' })} /> : null}</Lead>
    <Band id="gives" first><Pad tight><Head>{why === 'unsure' ? 'What you have' : `For ${reasonOf(why).echo}`}</Head>{GIVES.map(([title, sub], i) => <Rise key={title} after={i * 60} from={20}><View accessible style={styles.give}><Icon name="check" tone="action" /><View style={styles.grow}><Txt role="bodyStrong">{title}</Txt><Txt role="meta" tone="soft">{sub}</Txt></View></View></Rise>)}</Pad></Band>
    {over || ending || plus.kind === 'unpaid' ? null : <Band id="pay" tone="aqua"><View style={styles.pay}><View style={styles.inset}><Head>How you pay</Head></View><Ways value={plus.pay} onPick={(pay) => { if (pay !== plus.pay) go('change-plan', { pay }); }} /></View></Band>}
    <Band id="asks"><Pad tight><View><Ask testID="ask-money" q="What does the money pay for?">The people who make Form, and the computers that run Coach and your plan every day.</Ask><Ask testID="ask-stop" q="What happens if I stop?">You can always open and copy everything you logged. New workouts, Coach and your plan need Form Plus.</Ask></View>
      <View style={styles.out}><Word testID="code" icon="key-round" label="I have a code" onPress={() => go('plus-code')} />{ending || over ? null : <Word testID="cancel" label="Cancel" spoken="Cancel Form Plus" onPress={() => go('cancel-plan')} />}</View><Txt role="caption" tone="soft">Sample prices and dates.</Txt></Pad></Band>
  </Scroll>;
}
export function ChangePlan({ p }: { p: Params }) {
  const { back } = useForm(), styles = useStyles(), [{ plus }, keep] = useAccount(), [pay, setPay] = useState<Pay>(p.pay === 'month' || p.pay === 'year' ? p.pay : plus.pay), same = pay === plus.pay;
  return <SheetBody testID="change-plan" footer={<Act testID="change-plan-yes" label={same ? 'Keep it as it is' : `Pay ${pay === 'year' ? 'yearly' : 'monthly'} from ${shortDate(plus.date)}`} onPress={() => { back(); if (!same) keep({ plus: { ...plus, pay } }, `From ${shortDate(plus.date)} you pay ${priceOf(pay)}.`); }} />}><View style={styles.edge}><Ways value={pay} onPick={setPay} /></View><Txt tone="soft">{`You have paid until ${shortDate(plus.date)}, so a change starts that day.`}</Txt></SheetBody>;
}
export function CancelPlan(_: { p: Params }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount();
  return <SheetBody testID="cancel-plan" footer={<View><Act kind="quiet" testID="cancel-no" label="Keep it" onPress={back} /><Word testID="cancel-yes" tone="stop" label="Cancel Form Plus" onPress={() => { back(); keep({ plus: { ...plus, kind: 'ending' } }, `Cancelled. Form Plus stays on until ${shortDate(plus.date)}.`); }} style={sizes.middle} /></View>}><Txt>{`Nothing changes until ${fullDate(plus.date)}, and you won’t be charged again.`}</Txt><Txt tone="soft">After that you can still open and copy every workout you logged. New workouts, Coach and your plan stop.</Txt></SheetBody>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, give: { flexDirection: 'row', gap: space.s12 }, pay: { paddingTop: space.s20, gap: space.s8 }, inset: { paddingHorizontal: gutter }, edge: { marginHorizontal: -gutter }, out: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  ways: { flexDirection: roomy ? 'column' : 'row' }, way: { flex: roomy ? undefined : 1, paddingHorizontal: gutter, paddingVertical: space.s16, backgroundColor: c.panel }, wayOn: { backgroundColor: c.action },
}));
