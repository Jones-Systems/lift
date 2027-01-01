// Membership: what Plus adds, shown with someone's own sets; what it costs and when; and every way out as easy as the way in.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { addDays, sayDay, shortDate, TODAY } from '../../core/dates';
import { nameOf, plural, saySet } from '../../core/facts';
import { useForm } from '../../core/store';
import { Button, Field, Icon, Note, Page, Row, Rows, Section, Segments, Stack, Tap, Txt, type IconName } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { firstCharge, FREE_DAYS, FREE_QUESTIONS, fullDate, hasPlus, money, nextUp, PRICE, priceOf, remindOn, useAccount, type Pay, type Plus } from './facts';
import { Calm, Days, PhoneAsks, Points, Questions, SheetPage } from './parts';
import { sizes } from './tokens';

const free = ['Your plan, and changing it yourself', 'Logging every set', 'Every past workout', 'All movements and their cues', 'Your groups', 'Text size, colors and every other setting', 'Everything about staying safe'];
const adds: { icon: IconName; title: string; sub: string }[] = [
  { icon: 'message-circle', title: 'Coach, as often as you like', sub: `Free gives you ${FREE_QUESTIONS} questions a month` },
  { icon: 'calendar-days', title: 'A whole week reworked at once', sub: 'Busy, sore or away. You say yes before anything moves' },
];

export function Membership() {
  const { s, go } = useForm(), [a, keep] = useAccount(), { plus } = a, offer = !hasPlus(a), hold = s.profile.onHold;
  return <Page testID="membership" title={offer ? 'Membership' : 'Form Plus'}>
    {plus.kind === 'ended' ? <Note icon="info" title={`Plus ended on ${shortDate(plus.date)}`}>{`${s.sessions.length ? `Your plan and all ${plural(s.sessions.length, 'workout')} are` : 'Your plan is'} still here, and you can keep logging.`}</Note> : null}
    {offer ? <>
      <Txt>{`Form is free to use. Plus works out your next weights and gives you Coach any time, for ${priceOf('month')} or ${priceOf('year')}.`}</Txt>
      <NextWeights />
      <Rows>{adds.map((x) => <Row key={x.title} {...x} />)}</Rows>
      {hold ? <Note kind="care" icon="shield-check" title="Hold off on this for now">Your workouts are on hold until you have talked with a doctor. There is no reason to pay before then.</Note> : <Offer again={plus.kind === 'ended'} />}
    </> : <Yours />}
    <Section title={offer ? 'Free, always' : 'Yours even without Plus'}><Points list={free} /></Section>
    <Section title="Questions"><Questions list={[
      { id: 'cancel', q: 'How do I cancel?', a: offer ? 'Open this page and tap Cancel. It takes two taps, and we never ask you to call or write.' : 'Tap Cancel above. You keep Plus until the day you have paid for.', },
      { id: 'money', q: 'What does the money pay for?', a: 'The computers behind Coach and your plan cost money to run every day. Memberships pay for them, and for the small team that makes Form.' },
      { id: 'after', q: 'What happens to my workouts if I stop?', a: 'Nothing. Every set you logged stays yours, and you can keep logging.' },
    ]} /></Section>
    <Rows>{offer ? <Row icon="rotate-ccw" testID="restore" title="I already paid" sub="Find a membership you bought before" onPress={() => go('restore')} /> : null}<Row icon="key-round" testID="code" title="I have a code" sub="From us or from family" onPress={() => go('plus-code')} /></Rows>
    {plus.kind === 'unpaid' ? null : <Txt role="caption" tone="soft">Sample prices, dates and lists. None of this is final.</Txt>}
    {plus.kind === 'ending' ? <Button kind="quiet" testID="keep-plus" label="Keep Plus after all" onPress={() => keep({ plus: { ...plus, kind: 'on' } }, `Plus will renew on ${shortDate(plus.date)}.`)} /> : null}
  </Page>;
}

/** The thing itself: one movement, as it was logged and as Plus would set it next. */
function NextWeights() {
  const { s } = useForm(), { calm, roomy } = useLook(), styles = useStyles(), up = nextUp(s), [side, setSide] = useState<'last' | 'next'>(calm ? 'next' : 'last');
  // Turns over once by itself, so it is plain what changes. After that it is the person's to turn.
  useEffect(() => { if (calm) return undefined; const timer = setTimeout(() => setSide('next'), 1600); return () => clearTimeout(timer); }, [calm]);
  if (!up) return <Calm><Txt role="sectionTitle">Your next weights, worked out</Txt><Txt>After your first workout, Plus reads what you logged and sets the weight and reps for the next one.</Txt></Calm>;
  const sets = side === 'next' ? up.next : up.last;
  return <Calm testID="next-weights">
    <View style={styles.pair}><View style={styles.grow}><Txt role="sectionTitle">Your next weights, worked out</Txt><Txt role="bodyStrong" tone="action">{nameOf(up.id)}</Txt></View>{roomy ? null : <Pic id={up.id} box={84} plain />}</View>
    <Segments label="Which workout" testID="turn" options={[{ id: 'last', label: 'You did' }, { id: 'next', label: 'Next time' }]} value={side} onChange={setSide} />
    <View accessibilityLiveRegion="polite" style={styles.sets}>{sets.map((x, i) => { const changed = side === 'next' && up.up.includes(i); return <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${saySet(x, up.id, s.profile.units)}${changed ? ', changed' : ''}`} style={[styles.set, changed && styles.setUp]}><Txt role="meta" tone="soft" digits style={roomy ? undefined : styles.setName}>{`Set ${i + 1}`}</Txt><Txt role="bodyStrong" digits style={roomy ? undefined : styles.grow}>{saySet(x, up.id, s.profile.units)}</Txt>{changed && !roomy ? <Icon name="arrow-up" tone="action" box={size.iconSmall} /> : null}</View>; })}</View>
    <Txt role="meta" tone="soft">{side === 'next' ? up.why : sayDay(up.date)}</Txt>
  </Calm>;
}

/** Price, dates and the button, together and in full. */
function Offer({ again }: { again?: boolean }) {
  const { go } = useForm(), [pay, setPay] = useState<Pay>('year');
  return <Section title={again ? 'Start Plus again' : `Try it free for ${FREE_DAYS} days`}>
    <PayChoice value={pay} onChange={setPay} />
    <Days list={again ? [{ when: 'Today', what: `${money(PRICE[pay])}, then every ${pay} until you cancel`, now: true }] : [
      { when: 'Today', what: 'Nothing to pay. Plus starts now.', now: true }, { when: shortDate(remindOn), what: 'We remind you that the free week is ending.' }, { when: shortDate(firstCharge), what: `First payment, ${money(PRICE[pay])}. Then every ${pay} until you cancel.` }]} />
    <Button testID="try" label={again ? `Start for ${priceOf(pay)}` : 'Start the free week'} onPress={() => go('pay', { pay, again: again ? 'yes' : '' })} />
  </Section>;
}
function PayChoice({ value, onChange }: { value: Pay; onChange: (pay: Pay) => void }) {
  const styles = useStyles();
  return <View accessibilityRole="radiogroup" accessibilityLabel="How you pay" style={styles.pays}>{(['year', 'month'] as const).map((pay) => <Tap key={pay} role="radio" testID={`pay-${pay}`} label={`${priceOf(pay)}${pay === 'year' ? `, which is ${money(PRICE.year / 12)} a month` : ''}`} chosen={value === pay} onPress={() => onChange(pay)} style={[styles.pay, value === pay && styles.payOn]}>
    <Txt role="meta" tone="soft">{pay === 'year' ? 'Yearly' : 'Monthly'}</Txt><Txt role="sectionTitle" digits>{money(PRICE[pay])}</Txt><Txt role="meta" tone="soft">{pay === 'year' ? `${money(PRICE.year / 12)} a month` : 'Stop after any month'}</Txt></Tap>)}</View>;
}

const headline = ({ kind, date, pay }: Plus): [string, string] => ({
  trial: [`Free until ${shortDate(date)}`, `Then ${priceOf(pay)}, unless you cancel before that day.`], on: [`Renews ${fullDate(date)}`, `${priceOf(pay)}, paid through Apple.`],
  ending: [`Ends ${fullDate(date)}`, 'You won’t be charged again. Plus stays on until then.'], unpaid: ['Your payment didn’t go through', `Nothing is lost. Plus stays on until ${shortDate(date)} while you sort it out.`], free: ['Free', ''], ended: ['Ended', ''],
} satisfies Record<Plus['kind'], [string, string]>)[kind];
function Yours() {
  const { s, go } = useForm(), [{ plus }] = useAccount(), up = nextUp(s), [title, sub] = headline(plus);
  return <>
    {plus.kind === 'unpaid' ? <Stack gap="s12"><Note kind="care" icon="circle-alert" title={title}>{sub}</Note><Button testID="fix-pay" label="Fix the payment" onPress={() => go('pay', { pay: plus.pay, fix: 'yes' })} /></Stack>
      : <Calm testID="plus-status"><Txt role="exerciseTitle">{title}</Txt><Txt>{sub}</Txt></Calm>}
    <Section title="What you have"><Rows>{up ? <Row left={<Pic id={up.id} />} title="Your next weights, worked out" sub={`${nameOf(up.id)}, set ${up.up[0] + 1}: ${saySet(up.next[up.up[0]], up.id, s.profile.units)}`} /> : <Row icon="dumbbell" title="Your next weights, worked out" sub="Starts after your first workout" />}{adds.map((x, i) => <Row key={x.title} icon={x.icon} title={x.title} sub={i ? x.sub : 'No limit while you have Plus'} />)}</Rows></Section>
    {plus.kind === 'ending' ? null : <Rows><Row icon="repeat" testID="change-pay" title={plus.pay === 'year' ? 'Pay monthly instead' : 'Pay yearly instead'} sub={`${priceOf(plus.pay === 'year' ? 'month' : 'year')}, from ${shortDate(plus.date)}`} onPress={() => go('change-plan')} /><Row icon="circle-x" testID="cancel" title="Cancel Plus" sub="Two taps. You keep what you paid for" onPress={() => go('cancel-plan')} /></Rows>}
  </>;
}

/* ---------------- sheets ---------------- */

export function PaySheet({ p }: { p: Readonly<Record<string, string>> }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), pay: Pay = p.pay === 'month' ? 'month' : 'year', fix = p.fix === 'yes', again = p.again === 'yes', [no, setNo] = useState(false), days = pay === 'year' ? 365 : 31;
  const yes = () => { back(); if (fix) keep({ plus: { ...plus, kind: 'on', date: addDays(TODAY, days) } }, 'Payment went through. Thank you.'); else if (again) keep({ plus: { kind: 'on', pay, date: addDays(TODAY, days) } }, 'Plus is on.'); else keep({ plus: { kind: 'trial', pay, date: firstCharge } }, `Plus is on. Free until ${shortDate(firstCharge)}.`); };
  return <SheetPage testID="pay-sheet"><Txt>{fix ? `${money(PRICE[pay])} is due. Apple can try your card again, or you can pick another way to pay.` : again ? `${money(PRICE[pay])} today, then every ${pay} until you cancel.` : `Nothing today. ${money(PRICE[pay])} on ${shortDate(firstCharge)}, then every ${pay} until you cancel.`}</Txt>
    {no ? <Note title="Nothing was charged">You can come back to this any time. Form keeps working the same way.</Note> : <PhoneAsks who="Apple" asks={fix ? 'Try the payment again?' : 'Confirm Form Plus?'} yes="Confirm" no="Not now" onYes={yes} onNo={() => setNo(true)} />}</SheetPage>;
}
export function ChangePlan() {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), [pay, setPay] = useState<Pay>(plus.pay);
  return <SheetPage testID="change-plan" footer={<Button testID="change-plan-yes" label={pay === plus.pay ? 'Keep it as it is' : `Pay ${pay === 'year' ? 'yearly' : 'monthly'} from ${shortDate(plus.date)}`} onPress={() => { back(); if (pay !== plus.pay) keep({ plus: { ...plus, pay } }, `From ${shortDate(plus.date)} you pay ${priceOf(pay)}.`); }} />}>
    <PayChoice value={pay} onChange={setPay} /><Txt tone="soft">{`You have already covered the time until ${shortDate(plus.date)}. A change starts on that day.`}</Txt></SheetPage>;
}
export function CancelPlan() {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), trial = plus.kind === 'trial';
  return <SheetPage testID="cancel-plan" footer={<Stack gap="s8"><Button kind="stop" testID="cancel-yes" label="Cancel Plus" onPress={() => { back(); keep({ plus: { ...plus, kind: 'ending' } }, 'Cancelled. You won’t be charged again.'); }} /><Button kind="quiet" label="Keep Plus" onPress={back} /></Stack>}>
    <Days list={[{ when: 'Today', what: 'Nothing changes. You won’t be charged again.', now: true }, { when: fullDate(plus.date), what: `${trial ? 'The free week ends' : 'Plus ends'}. You set your own weights again, and Coach answers ${FREE_QUESTIONS} questions a month.` }]} />
    <Note icon="check" title="You keep">Your plan, every workout you logged, your groups and your settings.</Note></SheetPage>;
}
export function Restore() {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), [found, setFound] = useState<'looking' | 'none'>('looking');
  useEffect(() => { if (found !== 'looking') return undefined; const timer = setTimeout(() => { if (plus.kind === 'ended') { back(); keep({ plus: { ...plus, kind: 'on', date: addDays(TODAY, 25) } }, 'Found it. Plus is back on.'); } else setFound('none'); }, 1400); return () => clearTimeout(timer); }, [found, plus, back, keep]);
  return <SheetPage testID="restore-sheet">{found === 'looking' ? <View accessibilityLiveRegion="polite"><Txt role="bodyStrong">Looking for a membership</Txt><Txt tone="soft">We ask Apple what this Apple account has bought.</Txt></View>
    : <><Note icon="search" title="We didn’t find one">This Apple account has no Form membership that is still running.</Note><Points icon="circle-question-mark" list={['Did you pay on our website? Sign in the same way you did there.', 'Is this phone using a different Apple account? Switch, then look again.']} /><Button kind="quiet" icon="rotate-cw" testID="restore-again" label="Look again" onPress={() => setFound('looking')} /></>}</SheetPage>;
}
const CODE = 'FAMILY7';
export function PlusCode() {
  const { back } = useForm(), [, keep] = useAccount(), [words, setWords] = useState(''), [wrong, setWrong] = useState(false), until = addDays(TODAY, 90);
  const use = () => { if (words.trim().toUpperCase() === CODE) { back(); keep({ plus: { kind: 'ending', pay: 'year', date: until } }, `Plus is on until ${shortDate(until)}. Nothing to pay.`); } else setWrong(true); };
  return <SheetPage testID="code-sheet" footer={<Button testID="code-use" label="Use this code" disabled={!words.trim()} onPress={use} />}>
    <Field label="Your code" testID="code-input" value={words} autoCapitalize="characters" autoCorrect={false} onChangeText={(x) => { setWords(x); setWrong(false); }} onSubmitEditing={use} />
    {wrong ? <Txt tone="care" accessibilityLiveRegion="polite">That code didn’t match. Check each letter and number.</Txt> : <Txt tone="soft">{`A code gives you Plus for a while with nothing to pay. It stops by itself. (Sample code: ${CODE})`}</Txt>}</SheetPage>;
}

/** One quiet line for the spot where Plus would help. Never covers anything, and never shows during a workout. */
export function PlusLine({ children }: { children: string }) {
  const { s, go } = useForm(), [a] = useAccount(); if (hasPlus(a) || s.live || s.profile.onHold) return null;
  return <Rows><Row icon="star" testID="plus-line" title={children} sub="See what Plus adds" onPress={() => go('membership')} /></Rows>;
}
const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, pair: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, sets: { gap: space.s4 }, set: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: roomy ? 0 : space.s12, paddingHorizontal: space.s12, paddingVertical: space.s8, borderRadius: size.small }, setUp: { backgroundColor: c.panel }, setName: sizes.table,
  pays: { flexDirection: roomy || narrow ? 'column' : 'row', gap: space.s12 }, pay: { flex: roomy || narrow ? undefined : 1, padding: space.s16, borderRadius: size.card, backgroundColor: c.panel, ...sizes.choice, borderColor: c.line, gap: space.s2 }, payOn: { borderColor: c.action, backgroundColor: c.chosen },
}));
