// Membership. What is free stands on one side and what Plus adds on the other, line by line. The price and the days follow.
import { useState } from 'react';
import { View } from 'react-native';
import { FREE_DAYS, FREE_QUESTIONS, firstCharge, fullDate, hasPlus, money, nextUp, PRICE, priceOf, remindOn, useAccount, type Pay, type Plus } from '../../whole/areas/account/facts';
import { shortDate, TODAY } from '../../whole/core/dates';
import { nameOf, saySet } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Facing, Says } from './Facing';
import { Big, Flow, Line, Part, Top } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

/** The same thing in both columns. */
const both: readonly { about: string; free: string; plus: string }[] = [{ about: 'Coach', free: `${FREE_QUESTIONS} questions a month`, plus: 'As often as you like' }, { about: 'Next weights', free: 'You set them', plus: 'Worked out from your log' }, { about: 'A busy week', free: 'You move each workout', plus: 'Moved all at once, if you say yes' }];
const always = ['Your plan', 'Logging every set', 'Every past workout', 'All movements', 'Your groups', 'Everything about staying safe'];
const headline = ({ kind, date, pay }: Plus): { big: string; words: string; sub?: string } => ({
  trial: { big: shortDate(date), words: 'Free until then', sub: `Then ${priceOf(pay)}` }, on: { big: shortDate(date), words: 'Renews', sub: `${priceOf(pay)}, through Apple` }, ending: { big: shortDate(date), words: 'Plus ends', sub: 'You won’t be charged again' }, unpaid: { big: shortDate(date), words: 'Plus is on until then', sub: 'Your payment didn’t go through' }, free: { big: 'Free', words: '' }, ended: { big: shortDate(date), words: 'Plus ended', sub: 'You can keep logging' },
} satisfies Record<Plus['kind'], { big: string; words: string; sub?: string }>)[kind];
/** The same page as Settings and Membership use for two answers side by side. */
function Pays({ value, onChange }: { value: Pay; onChange: (pay: Pay) => void }) {
  const styles = useStyles(), { roomy } = useLook();
  return <View accessibilityRole="radiogroup" accessibilityLabel="How you pay" style={[styles.pays, roomy && styles.stack]}>{(['year', 'month'] as const).map((pay) => <Tap key={pay} role="radio" testID={`pay-${pay}`} chosen={value === pay} label={priceOf(pay)} onPress={() => onChange(pay)} style={[styles.pay, { backgroundColor: value === pay ? tone.today : tone.days }]}><View style={styles.payHead}><Txt role="bodyStrong" style={styles.grow}>{pay === 'year' ? 'Yearly' : 'Monthly'}</Txt>{value === pay ? <Icon name="check" tone="action" box={size.iconSmall} /> : null}</View><Big as={sizes.price} cap={1.2}>{money(PRICE[pay])}</Big><Txt role="meta">{pay === 'year' ? `${money(PRICE.year / 12)} a month` : 'Stop after any month'}</Txt></Tap>)}</View>;
}
/** A day on one side, what happens on the other. */
function Days({ list }: { list: readonly { when: string; what: string }[] }) { const styles = useStyles(), { roomy } = useLook(); return <View>{list.map((x, i) => <View key={x.when} style={[styles.day, i > 0 && styles.hair, roomy && styles.stack]}><Txt role="bodyStrong" style={roomy ? undefined : styles.when}>{x.when}</Txt><Txt style={roomy ? undefined : styles.grow}>{x.what}</Txt></View>)}</View>; }

export function Membership() {
  const { s, go } = useForm(), [a, keep] = useAccount(), { plus } = a, styles = useStyles(), { roomy } = useLook(), { seam, gap, edge } = useSeam(), [pay, setPay] = useState<Pay>('year'), [asked, setAsked] = useState<string | null>(null), offer = !hasPlus(a), again = plus.kind === 'ended', up = nextUp(s), now = headline(plus), hold = s.profile.onHold;
  const cell = (x: (typeof both)[number], i: number) => <View key={x.about} style={[styles.both, i > 0 && styles.hair]}><View style={[styles.cell, roomy ? styles.full : { width: seam }, { paddingLeft: edge }]}><Txt role="meta">{x.about}</Txt><Txt>{x.free}</Txt></View><View style={[styles.cell, styles.grow, { paddingLeft: roomy ? edge : gap, paddingRight: edge }]}>{roomy ? null : <Txt role="meta"> </Txt>}<Txt role="bodyStrong">{x.plus}</Txt></View></View>;
  return <View testID="membership" style={styles.page}><Top /><Flow testID="membership-scroll"><View style={[styles.head, { paddingHorizontal: edge }]}><Txt role="display" accessibilityRole="header">{offer ? 'Membership' : 'Form Plus'}</Txt></View>
    {offer ? <View>{roomy ? null : <View style={[styles.field, { width: seam }]} />}<View style={styles.both}><View style={[styles.cell, roomy ? styles.full : { width: seam }, { paddingLeft: edge }]}><Txt role="sectionTitle">Free</Txt></View><View style={[styles.cell, styles.grow, { paddingLeft: roomy ? edge : gap }]}><Txt role="sectionTitle" tone="action">Plus</Txt></View></View>{both.map(cell)}</View>
      : <Facing testID="plus-status" tint={plus.kind === 'unpaid' ? tone.rest : tone.today} h={k.status} left={<Says big={now.big} words={now.words} sub={now.sub} />}>{both.slice(0, 2).map((x) => <View key={x.about} style={styles.has}><Txt role="meta" tone="soft">{x.about}</Txt><Txt role="bodyStrong">{x.plus}</Txt></View>)}</Facing>}
    <View style={[styles.below, { paddingHorizontal: edge }]}>
      {plus.kind === 'unpaid' ? <Button testID="fix-pay" label="Fix the payment" onPress={() => go('pay', { pay: plus.pay, fix: 'yes' })} /> : plus.kind === 'ending' ? <Button kind="quiet" testID="keep-plus" label="Keep Plus after all" onPress={() => keep({ plus: { ...plus, kind: 'on' } }, `Plus will renew on ${shortDate(plus.date)}.`)} /> : null}
      {up && !offer ? <Part title="Your next weights"><Txt role="bodyStrong">{nameOf(up.id)}</Txt><View style={[styles.pays, roomy && styles.stack]}>{([['You did', up.last], ['Next time', up.next]] as const).map(([word, sets], n) => <View key={word} style={[styles.pay, { backgroundColor: n ? tone.today : tone.days }]}><Txt role="meta">{word}</Txt>{sets.map((x, i) => <Txt key={i} role={n && up.up.includes(i) ? 'bodyStrong' : 'body'}>{saySet(x, up.id, s.profile.units)}</Txt>)}</View>)}</View></Part> : null}
      {offer ? hold ? <Txt tone="care">Your workouts are on hold. There is no reason to pay before you’ve seen a doctor.</Txt> : <Part title={again ? 'Start Plus again' : `${FREE_DAYS} days free`}><Pays value={pay} onChange={setPay} /><Days list={again ? [{ when: 'Today', what: `${money(PRICE[pay])}, then every ${pay} until you cancel` }] : [{ when: 'Today', what: 'Nothing to pay' }, { when: shortDate(remindOn), what: 'We remind you the free week is ending' }, { when: shortDate(firstCharge), what: `${money(PRICE[pay])}, then every ${pay} until you cancel` }]} /><Button testID="try" label={again ? `Start for ${priceOf(pay)}` : 'Start the free week'} onPress={() => go('pay', { pay, again: again ? 'yes' : '' })} /></Part> : null}
      <Part title={offer ? 'Free, always' : 'Yours without Plus, too'}><View style={styles.always}>{always.map((x) => <View key={x} style={[styles.alwaysOne, roomy ? styles.full : sizes.half2]}><Icon name="check" tone="action" box={size.iconSmall} /><Txt style={styles.grow}>{x}</Txt></View>)}</View></Part>
      <View>{offer || plus.kind === 'ending' ? null : <><Line first testID="change-pay" icon="repeat" title={plus.pay === 'year' ? 'Pay monthly instead' : 'Pay yearly instead'} sub={`${priceOf(plus.pay === 'year' ? 'month' : 'year')}, from ${shortDate(plus.date)}`} onPress={() => go('change-plan')} /><Line testID="cancel" icon="circle-x" title="Cancel Plus" sub="Two taps. You keep what you paid for" onPress={() => go('cancel-plan')} /></>}
        {offer ? <Line first testID="restore" icon="rotate-ccw" title="I already paid" onPress={() => go('restore')} /> : null}<Line testID="code" icon="key-round" title="I have a code" onPress={() => go('plus-code')} />
        {([['money', 'What does the money pay for?', 'The computers behind Coach and your plan, and the small team that makes Form.'], ['after', 'What if I stop?', 'Every set you logged stays yours, and you can keep logging.']] as const).map(([id, q, answer]) => <View key={id}><Line testID={`q-${id}`} title={q} open={asked === id} onPress={() => setAsked(asked === id ? null : id)} />{asked === id ? <Txt style={styles.answer}>{answer}</Txt> : null}</View>)}</View>
      <Txt role="caption" tone="soft">Sample prices and dates.</Txt></View></Flow></View>;
}
export function ChangePlan() {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), [pay, setPay] = useState<Pay>(plus.pay), styles = useStyles(), { edge } = useSeam();
  return <View testID="change-plan" style={[styles.sheet, { paddingHorizontal: edge }]}><Pays value={pay} onChange={setPay} /><Txt>{`You have paid until ${shortDate(plus.date)}. A change starts that day.`}</Txt><Button testID="change-plan-yes" label={pay === plus.pay ? 'Keep it as it is' : `Pay ${pay === 'year' ? 'yearly' : 'monthly'} from ${shortDate(plus.date)}`} onPress={() => { back(); if (pay !== plus.pay) keep({ plus: { ...plus, pay } }, `From ${shortDate(plus.date)} you pay ${priceOf(pay)}.`); }} /></View>;
}
export function CancelPlan() {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), styles = useStyles(), { edge } = useSeam();
  return <View testID="cancel-plan" style={[styles.sheet, { paddingHorizontal: edge }]}><Days list={[{ when: shortDate(TODAY), what: 'Nothing changes. You won’t be charged again.' }, { when: shortDate(plus.date), what: `Plus ends. You set your own weights, and Coach answers ${FREE_QUESTIONS} questions a month.` }, { when: 'Always', what: 'You keep your plan, every workout, your groups and your settings.' }]} /><Button kind="stop" testID="cancel-yes" label="Cancel Plus" onPress={() => { back(); keep({ plus: { ...plus, kind: 'ending' } }, `Cancelled. Plus stays on until ${fullDate(plus.date)}.`); }} /><Button kind="quiet" label="Keep Plus" onPress={back} /></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, full: { width: '100%' }, head: { paddingBottom: space.s16 }, field: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: tone.days, ...sizes.fieldEnd }, both: { flexDirection: 'row', flexWrap: 'wrap' }, cell: { paddingVertical: space.s12, paddingRight: space.s8 }, hair: { ...sizes.hairline, borderTopColor: tone.hair }, has: { minHeight: size.button, justifyContent: 'center' }, below: { paddingTop: space.s20, gap: space.s24 },
  pays: { flexDirection: 'row', gap: space.s8 }, stack: { flexDirection: 'column' }, pay: { flex: 1, padding: space.s12, ...sizes.choice }, payHead: { flexDirection: 'row', alignItems: 'center' }, day: { flexDirection: 'row', paddingVertical: space.s12, gap: space.s8 }, when: sizes.restWhen, always: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s8 }, alwaysOne: { flexDirection: 'row', gap: space.s8, paddingRight: space.s8 }, answer: { paddingBottom: space.s12 }, sheet: { gap: space.s16, paddingBottom: space.s32 },
}));
