// Membership: one plan for everyone, by the month or by the year. What it gives, what it costs and when, credits, and every way out as
// easy as the way in. There is no free version and no free trial.
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { addDays, sayDay, shortDate, TODAY } from '../../core/dates';
import { nameOf, plural, saySet } from '../../core/facts';
import { useForm } from '../../core/store';
import { Button, Field, Icon, Note, Page, Row, Rows, Section, Segments, Stack, Tap, Txt, type IconName } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { Pic } from '../../person';
import { Balance } from '../form/Credits';
import { MONTHLY } from '../form/keep';
import { fullDate, hasPlus, money, nextUp, PRICE, priceOf, useAccount, type Pay, type Plus } from './facts';
import { Calm, Days, PhoneAsks, Points, Questions, SheetPage } from './parts';
import { sizes } from './tokens';

const keeps = ['Every workout you logged', 'Your plan, goals and cues', 'Your films, on your phone', 'A copy of all of it, any time'];
const gives: { icon: IconName; title: string; sub: string }[] = [
  { icon: 'dumbbell', title: 'Your plan and every movement', sub: 'With your next weights worked out from what you logged' },
  { icon: 'message-circle', title: 'Coach, any time you type', sub: 'Ask about a movement, or change a whole week at once' },
  { icon: 'camera', title: `${MONTHLY} credits every month`, sub: 'For form reviews and talking with your coach out loud' },
  { icon: 'users-round', title: 'Your groups and everything else', sub: 'One plan. Nothing is held back' },
];

/** One plan, paid by the month or by the year. Someone who has it sees what they have first; someone who doesn’t sees what it gives, then the price. */
export function Membership() {
  const { s, go } = useForm(), [a, keep] = useAccount(), { plus } = a, offer = !hasPlus(a), hold = s.profile.onHold;
  return <Page testID="membership" title="Form Plus">
    {plus.kind === 'ended' ? <Note icon="info" title={`Your membership ended on ${shortDate(plus.date)}`}>{`${s.sessions.length ? `Your plan and all ${plural(s.sessions.length, 'workout')} are` : 'Your plan is'} still here. Start again any time.`}</Note> : null}
    {offer ? <>
      <Rows label="What you get">{gives.map((x) => <Row key={x.title} {...x} />)}</Rows>
      {hold ? <Note kind="care" icon="shield-check" title="Hold off on this for now">Your workouts are on hold until you have talked with a doctor. There is no reason to pay before then.</Note> : <Offer again={plus.kind === 'ended'} />}
      <NextWeights />
    </> : <Yours />}
    <Section title="Yours to keep if you stop"><Points list={keeps} /></Section>
    <Section title="Questions"><Questions list={[
      { id: 'cancel', q: 'How do I cancel?', a: offer ? 'Open this page and tap Cancel. It takes two taps, and we never ask you to call or write.' : 'Tap Cancel above. You keep Plus until the day you have paid for.', },
      { id: 'credits', q: 'What are credits?', a: `One credit is one form review, or 5 minutes talking with your coach. ${MONTHLY} come every month. Logging, filming and typing to Coach never use them.`, action: 'See credits', onAction: () => go('credits') },
      { id: 'money', q: 'What does the money pay for?', a: 'The computers behind Coach, your plan and form reviews cost money to run every day. Memberships pay for them, and for the small team that makes Form.' },
      { id: 'after', q: 'What happens to my workouts if I stop?', a: 'Every set you logged stays yours. You can always read it and take a copy.' },
    ]} /></Section>
    <Rows>{offer ? <Row icon="rotate-ccw" testID="restore" title="I already paid" sub="Find a membership you bought before" onPress={() => go('restore')} /> : null}<Row icon="key-round" testID="code" title="I have a code" sub="From us or from family" onPress={() => go('plus-code')} /></Rows>
    {plus.kind === 'unpaid' ? null : <Txt role="caption" tone="soft">Sample prices, dates and credits. Still to decide: the real amounts, and what someone can do in Form after they stop paying.</Txt>}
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

/** Monthly or yearly, what is paid today, and the button, together and in full. */
function Offer({ again }: { again?: boolean }) {
  const { go } = useForm(), [pay, setPay] = useState<Pay>('year'), next = addDays(TODAY, pay === 'year' ? 365 : 31);
  return <Section title={again ? 'Start again' : 'Monthly or yearly?'}>
    <PayChoice value={pay} onChange={setPay} />
    <Days list={[{ when: 'Today', what: `${money(PRICE[pay])}. Everything is on, with ${MONTHLY} credits.`, now: true }, { when: fullDate(next), what: `${money(PRICE[pay])} again, then every ${pay} until you cancel` }]} />
    <Button testID="try" label={`Start for ${priceOf(pay)}`} onPress={() => go('pay', { pay, again: 'yes' })} />
  </Section>;
}
function PayChoice({ value, onChange }: { value: Pay; onChange: (pay: Pay) => void }) {
  const styles = useStyles();
  return <View accessibilityRole="radiogroup" accessibilityLabel="How you pay" style={styles.pays}>{(['year', 'month'] as const).map((pay) => <Tap key={pay} role="radio" testID={`pay-${pay}`} label={`${priceOf(pay)}${pay === 'year' ? `, which is ${money(PRICE.year / 12)} a month` : ''}`} chosen={value === pay} onPress={() => onChange(pay)} style={[styles.pay, value === pay && styles.payOn]}>
    <Txt role="meta" tone="soft">{pay === 'year' ? 'Yearly' : 'Monthly'}</Txt><Txt role="sectionTitle" digits>{money(PRICE[pay])}</Txt><Txt role="meta" tone="soft">{pay === 'year' ? `${money(PRICE.year / 12)} a month` : 'Stop after any month'}</Txt></Tap>)}</View>;
}

const headline = ({ kind, date, pay }: Plus): [string, string] => ({
  on: [`Renews ${fullDate(date)}`, `${priceOf(pay)}, paid through Apple.`],
  ending: [`Ends ${fullDate(date)}`, 'You won’t be charged again. Plus stays on until then.'], unpaid: ['Your payment didn’t go through', `Nothing is lost. Plus stays on until ${shortDate(date)} while you sort it out.`], new: ['Not started', ''], ended: ['Ended', ''],
} satisfies Record<Plus['kind'], [string, string]>)[kind];
function Yours() {
  const { s, go } = useForm(), [{ plus }] = useAccount(), styles = useStyles(), up = nextUp(s), [title, sub] = headline(plus);
  return <>
    {plus.kind === 'unpaid' ? <Stack gap="s12"><Note kind="care" icon="circle-alert" title={title}>{sub}</Note><Button testID="fix-pay" label="Fix the payment" onPress={() => go('pay', { pay: plus.pay, fix: 'yes' })} /></Stack>
      : <Calm testID="plus-status"><Txt role="exerciseTitle">{title}</Txt><Txt>{sub}</Txt></Calm>}
    <View style={styles.credits}><Balance brief /><View style={styles.creditEnd}><Button small testID="membership-add" icon="plus" label="Add credits" onPress={() => go('add-credits')} /><Button small kind="quiet" testID="membership-credits" label="See credits" onPress={() => go('credits')} /></View></View>
    {plus.kind === 'ending' ? null : <Section title="How you pay"><Rows><Row icon="calendar-check" testID="change-pay" title={plus.pay === 'year' ? 'You pay yearly' : 'You pay monthly'} sub={`Change to ${plus.pay === 'year' ? `monthly, ${priceOf('month')}` : `yearly, ${priceOf('year')}`}`} onPress={() => go('change-plan')} /><Row icon="circle-x" testID="cancel" title="Cancel Plus" sub="Two taps. You keep what you paid for" onPress={() => go('cancel-plan')} /></Rows></Section>}
    <Section title="What you have"><Rows>{up ? <Row left={<Pic id={up.id} />} title="Your next weights, worked out" sub={`${nameOf(up.id)}, set ${up.up[0] + 1}: ${saySet(up.next[up.up[0]], up.id, s.profile.units)}`} /> : <Row icon="dumbbell" title="Your next weights, worked out" sub="Starts after your first workout" />}{gives.slice(1).map((x) => <Row key={x.title} {...x} />)}</Rows></Section>
  </>;
}

/* ---------------- sheets ---------------- */

export function PaySheet({ p }: { p: Readonly<Record<string, string>> }) {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), pay: Pay = p.pay === 'month' ? 'month' : 'year', fix = p.fix === 'yes', [no, setNo] = useState(false), days = pay === 'year' ? 365 : 31;
  const yes = () => { back(); if (fix) keep({ plus: { ...plus, kind: 'on', date: addDays(TODAY, days) } }, 'Payment went through. Thank you.'); else keep({ plus: { kind: 'on', pay, date: addDays(TODAY, days) } }, `Plus is on. You have ${MONTHLY} credits to start with.`); };
  return <SheetPage testID="pay-sheet"><Txt>{fix ? `${money(PRICE[pay])} is due. Apple can try your card again, or you can pick another way to pay.` : `${money(PRICE[pay])} today, then every ${pay} until you cancel.`}</Txt>
    {no ? <Note title="Nothing was charged">You can come back to this any time.</Note> : <PhoneAsks who="Apple" asks={fix ? 'Try the payment again?' : 'Confirm Form Plus?'} yes="Confirm" no="Not now" onYes={yes} onNo={() => setNo(true)} />}</SheetPage>;
}
export function ChangePlan() {
  const { back } = useForm(), [{ plus }, keep] = useAccount(), [pay, setPay] = useState<Pay>(plus.pay);
  return <SheetPage testID="change-plan" footer={<Button testID="change-plan-yes" label={pay === plus.pay ? 'Keep it as it is' : `Pay ${pay === 'year' ? 'yearly' : 'monthly'} from ${shortDate(plus.date)}`} onPress={() => { back(); if (pay !== plus.pay) keep({ plus: { ...plus, pay } }, `From ${shortDate(plus.date)} you pay ${priceOf(pay)}.`); }} />}>
    <PayChoice value={pay} onChange={setPay} /><Txt tone="soft">{`You have already covered the time until ${shortDate(plus.date)}. A change starts on that day.`}</Txt></SheetPage>;
}
export function CancelPlan() {
  const { back } = useForm(), [{ plus }, keep] = useAccount();
  return <SheetPage testID="cancel-plan" footer={<Stack gap="s8"><Button kind="stop" testID="cancel-yes" label="Cancel Plus" onPress={() => { back(); keep({ plus: { ...plus, kind: 'ending' } }, 'Cancelled. You won’t be charged again.'); }} /><Button kind="quiet" label="Keep Plus" onPress={back} /></Stack>}>
    <Days list={[{ when: 'Today', what: 'Nothing changes. You won’t be charged again.', now: true }, { when: fullDate(plus.date), what: 'Plus ends, and so do new credits. Everything you logged stays yours.' }]} />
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
  credits: { backgroundColor: c.stage, borderRadius: size.radius, padding: space.s20, gap: space.s16 }, creditEnd: { flexDirection: 'row', flexWrap: 'wrap' as const, gap: space.s8 },
  pays: { flexDirection: roomy || narrow ? 'column' : 'row', gap: space.s12 }, pay: { flex: roomy || narrow ? undefined : 1, padding: space.s16, borderRadius: size.card, backgroundColor: c.panel, ...sizes.choice, borderColor: c.line, gap: space.s2 }, payOn: { borderColor: c.action, backgroundColor: c.chosen },
}));
