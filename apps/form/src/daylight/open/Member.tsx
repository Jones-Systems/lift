// Form Plus: what it does for the life you picked, what it costs, and the way out, which is as short as the way in.
import { useState } from 'react';
import { View } from 'react-native';
import { fullDate, money, PRICE, priceOf, useAccount, type Pay, type Plus } from '../../whole/areas/account/facts';
import { shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { Arrive, Button, Icon, Note, SheetBody, Stack, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space } from '../../whole/look';
import { Answer, Answers } from './asks';
import { Leads, Part } from './Leads';
import { useStage } from './parts';
import { k, SAFE, sizes } from './tokens';
import { reasonOf, reasonsIn, serves } from './why';

/** There is one membership. It is on, ending, or its payment needs a look. */
export const sayMember = ({ kind, date, pay }: Plus) => (kind === 'unpaid' ? 'Your payment didn’t go through' : kind === 'ending' ? `Ends ${shortDate(date)}` : kind === 'ended' ? `Ended ${shortDate(date)}` : `${pay === 'year' ? 'Yearly' : 'Monthly'}, renews ${shortDate(date)}`);
const GIVES: readonly [string, string][] = [['A plan that fits your week', 'It moves when your week does, and your weights go up when you’re ready.'], ['A person to follow, for every movement', 'See it from any side, with the cues that help you.'], ['Coach, on every screen', 'Talk or type. Ask for a swap, a shorter day, or a whole new week.'], ['Your form, checked', 'Film a set and see what to fix.'], ['Your group', 'Train alongside people you know.'], ['Every set you’ve done', 'With charts that show what is getting stronger.']];
const PayWays = ({ value, onPick }: { value: Pay; onPick: (pay: Pay) => void }) => <Answers label="How you pay">{(['year', 'month'] as const).map((pay) => <Answer many={false} key={pay} testID={`pay-${pay}`} title={priceOf(pay)} sub={pay === 'year' ? `Comes to ${money(PRICE.year / 12)} a month` : 'Stop after any month'} on={value === pay} end={value === pay ? <Icon name="circle-check" tone="action" /> : <View />} onPress={() => onPick(pay)} />)}</Answers>;

export function Membership(_: { p: Params }) {
  const { s, go } = useForm(), styles = useStyles(), h = useStage(k.page), [{ plus }, keep] = useAccount(), why = reasonsIn(s)[0] ?? 'unsure', [asked, setAsked] = useState(''), over = plus.kind === 'ended';
  const ask = (id: string, q: string, a: string) => <View><Tap testID={`ask-${id}`} label={q} open={asked === id} onPress={() => setAsked(asked === id ? '' : id)} style={styles.ask}><Txt role="bodyStrong" style={styles.grow}>{q}</Txt><Icon name={asked === id ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>{asked === id ? <Arrive fast><Txt tone="soft" style={styles.answer}>{a}</Txt></Arrive> : null}</View>;
  return <Leads testID="membership" mat={{ id: serves[why].move, h, top: SAFE.top, warm: true, controls: false, quiet: true }}>
    <View style={styles.first}><Txt role="pageTitle" accessibilityRole="header">Form Plus</Txt><Txt digits>{plus.kind === 'ending' || over ? `${over ? 'Ended' : 'Ends'} ${fullDate(plus.date)}.` : `${priceOf(plus.pay)}. Renews ${fullDate(plus.date)}.`}</Txt></View>
    {plus.kind === 'unpaid' ? <Stack><Note kind="care" icon="circle-alert" title="Your payment didn’t go through">{`Nothing is lost. Form keeps working until ${shortDate(plus.date)}.`}</Note><Button testID="fix-pay" label="Fix the payment" onPress={() => go('pay', { pay: plus.pay, fix: 'yes' })} /></Stack> : null}
    {plus.kind === 'ending' ? <Button testID="keep-plus" label="Keep Form Plus" onPress={() => keep({ plus: { ...plus, kind: 'on' } }, `Form Plus renews ${shortDate(plus.date)}.`)} /> : over ? <Button testID="start-plus" label={`Start again for ${priceOf(plus.pay)}`} onPress={() => go('pay', { pay: plus.pay, again: 'yes' })} /> : null}
    <Part title={why === 'unsure' ? 'What you have' : `What you have for ${reasonOf(why).echo}`}><View style={styles.gives}>{GIVES.map(([title, sub]) => <View key={title} accessible style={styles.give}><Icon name="check" tone="action" /><View style={styles.grow}><Txt role="bodyStrong">{title}</Txt><Txt role="meta" tone="soft">{sub}</Txt></View></View>)}</View></Part>
    {plus.kind === 'on' || plus.kind === 'free' || plus.kind === 'trial' ? <Part title="How you pay"><PayWays value={plus.pay} onPick={(pay) => { if (pay !== plus.pay) go('change-plan', { pay }); }} /></Part> : null}
    <View>{ask('money', 'What does the money pay for?', 'The people who make Form, and the computers that run Coach and your plan every day.')}{ask('stop', 'What happens if I stop?', 'You can always open and copy everything you logged. New workouts, Coach and your plan need Form Plus.')}</View>
    <View style={styles.ways}><Button kind="plain" small icon="key-round" testID="code" label="I have a code" onPress={() => go('plus-code')} />{plus.kind === 'ending' || over ? null : <Button kind="plain" small testID="cancel" label="Cancel" spoken="Cancel Form Plus" onPress={() => go('cancel-plan')} />}</View>
    <Txt role="caption" tone="soft">Sample prices and dates.</Txt>
  </Leads>;
}
export function ChangePlan({ p }: { p: Params }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), [pay, setPay] = useState<Pay>(p.pay === 'month' || p.pay === 'year' ? p.pay : plus.pay), same = pay === plus.pay;
  return <SheetBody testID="change-plan" footer={<Button testID="change-plan-yes" label={same ? 'Keep it as it is' : `Pay ${pay === 'year' ? 'yearly' : 'monthly'} from ${shortDate(plus.date)}`} onPress={() => { back(); if (!same) keep({ plus: { ...plus, pay } }, `From ${shortDate(plus.date)} you pay ${priceOf(pay)}.`); }} />}><PayWays value={pay} onPick={setPay} /><Txt tone="soft">{`You have paid until ${shortDate(plus.date)}, so a change starts that day.`}</Txt></SheetBody>;
}
export function CancelPlan(_: { p: Params }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount();
  return <SheetBody testID="cancel-plan" footer={<Stack gap="s8"><Button kind="stop" testID="cancel-yes" label="Cancel Form Plus" onPress={() => { back(); keep({ plus: { ...plus, kind: 'ending' } }, `Cancelled. Form Plus stays on until ${shortDate(plus.date)}.`); }} /><Button kind="quiet" testID="cancel-no" label="Keep it" onPress={back} /></Stack>}>
    <Txt>{`Nothing changes until ${fullDate(plus.date)}, and you won’t be charged again.`}</Txt><Txt tone="soft">After that you can still open and copy every workout you logged. New workouts, Coach and your plan stop.</Txt></SheetBody>;
}
const useStyles = makeStyles(() => ({ grow: { flex: 1, minWidth: 0 }, first: { gap: space.s4 }, gives: { gap: space.s16 }, give: { flexDirection: 'row', gap: space.s12 }, ask: { flexDirection: 'row', alignItems: 'center', gap: space.s12, ...sizes.cell }, answer: { paddingBottom: space.s12 }, ways: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginHorizontal: -space.s8 } }));
