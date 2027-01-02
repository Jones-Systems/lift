// Form Plus. The price stands as large as the page allows, the two ways to pay share one line, and the way out is as short as the way in.
import { useState } from 'react';
import { View } from 'react-native';
import { fullDate, money, PRICE, priceOf, useAccount, type Pay } from '../../whole/areas/account/facts';
import { shortDate } from '../../whole/core/dates';
import { useForm } from '../../whole/core/store';
import type { Params } from '../../whole/core/types';
import { reasonOf } from '../../whole/paywall/reasons';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { reasonsIn } from '../shared/training/life';
import { Aside } from './big';
import { Act, Ease, Leaf, Link, Links, Rule, Serif, Steady } from './parts';
import { Inside } from './Sheets';
import { hair, k, line, rail } from './tokens';

/** What it does, each in a few words. */
const DOES: readonly [string, string][] = [['Plans', 'every week around the days you have'], ['Shows', 'each movement, done by a person'], ['Talks', 'you through it, and changes it when you ask'], ['Checks', 'your form from a short video'], ['Keeps', 'every set, and shows you what is going up']];
/** Both prices on one line. The heavier piece is under the one that is paid. */
function Prices({ pay, onPick }: { pay: Pay; onPick?: (pay: Pay) => void }) {
  const styles = useStyles(), { narrow, roomy, short } = useLook();
  return <View accessibilityRole="radiogroup" accessibilityLabel="How you pay" style={[styles.prices, roomy && styles.tall]}>{(['year', 'month'] as const).map((x) => { const on = pay === x; return <Tap key={x} role="radio" testID={`pay-${x}`} chosen={on} label={`${priceOf(x)}. ${x === 'year' ? `Comes to ${money(PRICE.year / 12)} a month` : 'Stop after any month'}`} onPress={onPick ? () => onPick(x) : undefined} style={[styles.price, !roomy && x === 'year' && styles.wide]}><Steady to={1.2}><Serif as={on ? narrow || short ? 'title' : 'count' : 'lead'} cap={1.1} digits tone={on ? 'ink' : 'soft'}>{money(PRICE[x])}</Serif><Txt role="bodyStrong" tone={on ? 'action' : 'soft'}>{`a ${x}`}</Txt><Txt role="meta" tone="soft">{x === 'year' ? `${money(PRICE.year / 12)} a month` : 'Stop any month'}</Txt></Steady><View style={[styles.piece, on && styles.pieceOn]} /></Tap>; })}</View>;
}
export function Membership() {
  const { s, go } = useForm(), styles = useStyles(), { short, roomy } = useLook(), [{ plus }, keep] = useAccount(), why = reasonsIn(s).filter((x) => x !== 'unsure')[0], [asked, setAsked] = useState(''), over = plus.kind === 'ended', ending = plus.kind === 'ending', unpaid = plus.kind === 'unpaid';
  const ask = (id: string, q: string, a: string) => <View style={styles.ask}><Tap testID={`ask-${id}`} label={q} open={asked === id} onPress={() => setAsked(asked === id ? '' : id)} style={styles.askRow}><Txt role="bodyStrong" style={styles.grow}>{q}</Txt><Icon name={asked === id ? 'minus' : 'plus'} tone="action" box={k.tick} /></Tap><Ease>{asked === id ? <Txt style={styles.reply}>{a}</Txt> : null}</Ease></View>;
  return <Leaf testID="membership" head={<View><Txt role="bodyStrong" tone="action">Form Plus</Txt><Serif as={short || roomy ? 'titleShort' : 'title'} cap={1.2} accessibilityRole="header">{over ? `It ended ${shortDate(plus.date)}` : ending ? `Yours until ${shortDate(plus.date)}` : why ? `For ${reasonOf(why).echo}` : 'All of Form, for you'}</Serif></View>}
    footer={unpaid ? <Act testID="fix-pay" label="Fix the payment" onPress={() => go('pay', { pay: plus.pay, fix: 'yes' })} /> : ending ? <Act testID="keep-plus" label="Keep Form Plus" onPress={() => keep({ plus: { ...plus, kind: 'on' } }, `Form Plus renews ${shortDate(plus.date)}.`)} /> : over ? <Act testID="start-plus" label="Start again" spoken={`Start again for ${priceOf(plus.pay)}`} onPress={() => go('pay', { pay: plus.pay, again: 'yes' })} /> : undefined}>
    {unpaid ? <Aside tone="care"><Txt role="bodyStrong" tone="care">Your payment didn’t go through</Txt><Txt>{`Nothing is lost. Form keeps working until ${shortDate(plus.date)}.`}</Txt></Aside> : null}
    <View><Prices pay={plus.pay} onPick={unpaid || ending || over ? undefined : (pay) => { if (pay !== plus.pay) go('change-plan', { pay }); }} />{unpaid || ending || over ? null : <Txt tone="soft" style={styles.renews}>{`Renews ${fullDate(plus.date)}`}</Txt>}</View>
    <View>{DOES.map(([verb, what]) => <View key={verb} accessible accessibilityLabel={`${verb} ${what}`} style={[styles.does, roomy && styles.tall]}><Serif as={short ? 'cue' : 'leadShort'} cap={1.2} style={roomy ? undefined : styles.verb}>{verb}</Serif><Txt style={roomy ? undefined : styles.grow}>{what}</Txt></View>)}</View>
    <View><Rule ink />{ask('money', 'What does the money pay for?', 'The people who make Form, and the computers that run Coach and your plan every day.')}{ask('stop', 'What happens if I stop?', 'You can always open and copy everything you logged. New workouts, Coach and your plan need Form Plus.')}</View>
    <Links><Link testID="code" label="I have a code" onPress={() => go('plus-code')} />{ending || over ? null : <Link testID="cancel" label="Cancel" spoken="Cancel Form Plus" onPress={() => go('cancel-plan')} />}</Links><Txt role="caption" tone="soft">Sample prices and dates.</Txt></Leaf>;
}
export function ChangePlan({ p }: { p: Params }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), [pay, setPay] = useState<Pay>(p.pay === 'month' || p.pay === 'year' ? p.pay : plus.pay), same = pay === plus.pay;
  return <Inside testID="change-plan" footer={<Act testID="change-plan-yes" label={same ? 'Keep it as it is' : `Pay ${pay === 'year' ? 'yearly' : 'monthly'} from ${shortDate(plus.date)}`} onPress={() => { back(); if (!same) keep({ plus: { ...plus, pay } }, `From ${shortDate(plus.date)} you pay ${priceOf(pay)}.`); }} />}><Prices pay={pay} onPick={setPay} /><Txt>{`You have paid until ${shortDate(plus.date)}, so a change starts that day.`}</Txt></Inside>;
}
export function CancelPlan() {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), { short } = useLook();
  return <Inside testID="cancel-plan" footer={<><Act kind="stop" testID="cancel-yes" label="Cancel Form Plus" onPress={() => { back(); keep({ plus: { ...plus, kind: 'ending' } }, `Cancelled. Form Plus stays on until ${shortDate(plus.date)}.`); }} /><Act kind="line" testID="cancel-no" label="Keep it" onPress={back} /></>}><Serif as={short ? 'cue' : 'leadShort'} cap={1.25}>{`Nothing changes until ${fullDate(plus.date)}, and you won’t be charged again.`}</Serif><Txt>After that you can still open and copy every workout you logged. New workouts, Coach and your plan stop.</Txt></Inside>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  grow: { flex: 1, minWidth: 0 }, tall: { flexDirection: 'column', alignItems: 'stretch', gap: 0 }, prices: { flexDirection: 'row', alignItems: 'flex-end' }, price: { flexGrow: 1, flexBasis: roomy ? 'auto' as const : k.goal, paddingTop: roomy ? space.s8 : 0, paddingBottom: space.s12, justifyContent: 'flex-end' }, wide: { flexGrow: 1.8 }, piece: { position: 'absolute', left: 0, right: 0, bottom: 0, height: line.thin, backgroundColor: rail }, pieceOn: { height: line.heavy, backgroundColor: c.action }, renews: { paddingTop: space.s8 },
  does: { flexDirection: 'row', alignItems: 'baseline' as const, gap: space.s12, paddingVertical: space.s8 }, verb: { width: k.factName + space.s12 }, ask: { borderBottomWidth: line.thin, borderBottomColor: hair }, askRow: { minHeight: k.tap + space.s8, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, reply: { paddingBottom: space.s12 },
}));
