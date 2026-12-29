// 9. The next twelve weeks on one line. The question is about training, not about paying. When a block ends, three ways to
// train the next one are drawn along the same weeks: when the plan is refitted, when money leaves, and what comes after.
// On your own costs nothing and is a full choice, and one block can be paid once, with no renewal.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BLOCK_END, BLOCK_START, BLOCK_WEEKS, chargeLine, FIRST_CHARGE, FREE_QUESTIONS, fullDate, money, offerLine, PRICE, priceWords, shortDate, yearlyTruth, type Billing } from './data';
import { Answer, Appear, Button, Head, Legal, Link, Page, s as k, Segments, Standing, T, Tap, useSet } from './kit';
import { isMember, outcome } from './store';
import { LIFT, RING, ROUND, u } from './tokens';

type WayId = 'own' | 'member' | 'block';
type Way = { id: WayId; name: string; price: string; says: string; monday: string; action: string };
const WAYS: readonly Way[] = [
  { id: 'own', name: 'On my own', price: '$0', says: `The same three workouts a week. You raise the weights when you are ready, and Coach takes ${FREE_QUESTIONS} questions a month.`, monday: 'The same three workouts. You raise the weights when you are ready.', action: 'Train on my own' },
  { id: 'member', name: 'Adjusted by Form', price: priceWords('year'), says: 'Your plan is refitted after each workout, with Coach whenever you ask, until you stop.', monday: 'Goblet squat goes to 14 kg, because the last block ended strong.', action: 'Start free week' },
  { id: 'block', name: 'One block', price: priceWords('block'), says: `Everything members have, until ${shortDate(BLOCK_END)}. Then you go on for free. It does not renew.`, monday: `It ends on ${shortDate(BLOCK_END)}, and you go on for free.`, action: `Pay ${money(PRICE.block)} once` },
];

const WEEK = [{ day: 'Monday', what: 'Full-body strength' }, { day: 'Wednesday', what: 'Lower body' }, { day: 'Friday', what: 'Upper body' }] as const;

export function V9() {
  const { state, send, look, big, openInfo } = useSet(), member = isMember(state), [at, setAt] = useState(state.billing === 'block' ? 2 : 1), [picked, setPicked] = useState<WayId | null>(state.declined ? 'own' : null), way = WAYS[at];
  const billing: Billing = way.id === 'block' ? 'block' : state.billing === 'month' ? 'month' : 'year';
  const go = (i: number) => { setAt(i); send({ type: 'bill', billing: WAYS[i].id === 'block' ? 'block' : 'year' }); };
  const mine: Way | null = state.access === 'block' ? WAYS[2] : member ? WAYS[1] : picked === 'own' || state.declined ? WAYS[0] : null;

  if (state.view === 'home') {
    return (
      <Page tabs="plan">
        <Head name="Plan" />
        <T r="title" header style={s.title}>{mine ? 'Your next block is set.' : 'This block is done.'}</T>
        <T c="soft">{`The next one starts ${fullDate(BLOCK_START)}, and runs for ${BLOCK_WEEKS} weeks.`}</T>
        {mine ? (
          <View style={[s.set, { backgroundColor: look.surface, borderRadius: look.corner.panel }]}>
            <T r="head">{mine.name}</T><T c="soft">{mine.monday}</T>
            <Link label="Choose another way" testID="mpw-open" onPress={() => send({ type: 'open' })} />
          </View>
        ) : (
          <View style={[s.set, { backgroundColor: look.surface, borderRadius: look.corner.panel }]}>
            <View style={s.done}><Fact n="34" text="of 36 workouts" /><Fact n="+4" text="kg, goblet squat" /></View>
            <T>There are three ways to train the next one. One of them is free.</T>
            <Button label="Choose how to train" testID="mpw-open" onPress={() => send({ type: 'open' })} />
          </View>
        )}
        {member ? <Standing style={s.gap} /> : null}
        <View style={s.days}><T r="head">Each week</T>{WEEK.map((d) => <View key={d.day} style={k.between}><T r="strong">{d.day}</T><T c="soft">{d.what}</T></View>)}</View>
      </Page>
    );
  }

  const take = () => { if (way.id === 'own') { setPicked('own'); if (member) send({ type: 'home' }); else send({ type: 'decline' }); } else send({ type: 'buy', billing }); };
  return (
    <Page dock={outcome(state) ? <Answer /> : (
      <View style={s.dock}>
        <View><T r="strong" testID="mpw-offer">{way.id === 'own' ? 'Nothing to pay' : offerLine(billing)}</T><T r="small" c="soft">{way.id === 'own' ? 'You can choose again after any workout.' : chargeLine(billing)}</T></View>
        <View style={[k.pair, big && k.column]}>
          {way.id === 'own' ? null : <Button plain label="On my own, $0" testID="mpw-no" onPress={() => { setPicked('own'); send({ type: 'decline' }); }} style={big ? null : [k.fill, s.pad]} />}
          <Button label={way.action} testID="mpw-yes" onPress={take} style={big ? null : [k.fill, s.pad]} />
        </View>
        <Legal />
      </View>
    )}>
      <Head name={`From ${shortDate(BLOCK_START)}`} onClose={() => send({ type: 'decline' })} />
      <T r="title" header style={s.ask}>How will you train next?</T>
      <View style={[s.chart, { backgroundColor: look.surface, borderRadius: look.corner.panel }]}>
        <View style={s.axis}><T r="small" c="soft" style={{ width: `${END * 100}%` }}>{`${BLOCK_WEEKS} weeks`}</T><T r="small" c="soft">After</T></View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Ways to train">
          {WAYS.map((w, i) => <Lane key={w.id} way={w} on={i === at} billing={state.billing === 'month' ? 'month' : 'year'} onPress={() => go(i)} />)}
        </View>
        <View style={s.legend}>
          <View style={s.key}><View style={[s.dot, { backgroundColor: look.accent }]} /><T r="small" c="soft" style={k.lead}>Your plan is refitted</T></View>
          <View style={s.key}><View style={[s.charge, { backgroundColor: look.ink }]} /><T r="small" c="soft">A charge</T></View>
        </View>
      </View>
      <Appear key={way.id} rise={0} style={s.detail}>
        <T>{way.says}</T>
        {way.id === 'member' ? <><Segments label="How you pay" value={billing} testID="mpw-pay" options={[{ value: 'year', label: priceWords('year') }, { value: 'month', label: priceWords('month') }]} onChange={(b) => send({ type: 'bill', billing: b })} /><T r="small" c="soft">{yearlyTruth()}</T></> : null}
      </Appear>
      <Link label="All you get" testID="mpw-included" onPress={() => openInfo('included')} />
    </Page>
  );
}

/** The line covers sixteen weeks: the next twelve, and four after them. */
const WEEKS = 16, END = BLOCK_WEEKS / WEEKS, DAY_MS = 86_400_000;
const place = (d: Date) => Math.max(0, (d.getTime() - BLOCK_START.getTime()) / DAY_MS / (WEEKS * 7));
const CHARGES: Record<WayId, (billing: 'year' | 'month') => readonly number[]> = {
  own: () => [], block: () => [0],
  member: (billing) => (billing === 'year' ? [place(FIRST_CHARGE)] : [0, 1, 2, 3].map((m) => place(new Date(FIRST_CHARGE.getFullYear(), FIRST_CHARGE.getMonth() + m, FIRST_CHARGE.getDate())))),
};
const REFITS: Record<WayId, number> = { own: 0, member: WEEKS, block: BLOCK_WEEKS };
/** One way to train, along the same weeks as the others: a dot for each week the plan is refitted, a bar for each charge. */
function Lane({ way, on, billing, onPress }: { way: Way; on: boolean; billing: 'year' | 'month'; onPress: () => void }) {
  const { look, big } = useSet(), price = way.id === 'member' ? priceWords(billing) : way.price, charges = CHARGES[way.id](billing);
  return (
    <Tap role="radio" on={on} label={`${way.name}, ${price}. ${way.says}`} testID={`mpw-way-${way.id}`} onPress={onPress} style={[s.lane, { borderRadius: look.corner.chip, backgroundColor: on ? look.wash : 'transparent' }]}>
      <View style={[k.between, big && k.column, big && s.stack]}><T r="head" c={on ? 'accent' : 'ink'}>{way.name}</T><T r="strong">{price}</T></View>
      <View style={s.track}>
        <View style={[s.rail, { backgroundColor: on ? look.soft : look.line }]} />
        <View style={[s.end, { left: `${END * 100}%`, backgroundColor: look.line }]} />
        {Array.from({ length: REFITS[way.id] }, (_, w) => <View key={w} style={[s.dot, s.at, { left: `${((w + 0.5) / WEEKS) * 100}%`, backgroundColor: look.accent }]} />)}
        {charges.map((x) => <View key={x} style={[s.charge, s.at, { left: `${x * 100}%`, backgroundColor: look.ink }]} />)}
      </View>
    </Tap>
  );
}
function Fact({ n, text }: { n: string; text: string }) { return <View style={k.fill}><T r="number" size={36}>{n}</T><T r="small" c="soft">{text}</T></View>; }

const s = StyleSheet.create({
  title: { marginTop: u * 3, marginBottom: u * 2 }, set: { marginTop: u * 6, padding: u * 5, gap: u * 3, boxShadow: LIFT }, done: { flexDirection: 'row', gap: u * 4 }, gap: { marginTop: u * 4 }, ask: { marginTop: u, marginBottom: u * 3 },
  chart: { padding: u * 2, paddingTop: u * 3, boxShadow: LIFT }, axis: { flexDirection: 'row', paddingHorizontal: u * 3 }, lane: { paddingHorizontal: u * 3, paddingVertical: u * 2.5, gap: u }, stack: { alignItems: 'flex-start', gap: 0 }, track: { height: u * 5, justifyContent: 'center' }, rail: { height: RING, borderRadius: ROUND },
  end: { position: 'absolute', top: 0, bottom: 0, width: RING }, at: { position: 'absolute' }, dot: { width: u * 2, height: u * 2, marginLeft: -u, borderRadius: ROUND }, charge: { width: u * 1.25, height: u * 5, borderRadius: ROUND }, legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: u * 5, paddingHorizontal: u * 3, paddingVertical: u }, key: { flexDirection: 'row', alignItems: 'center', gap: u * 2 },
  detail: { marginTop: u * 4, gap: u * 2.5 }, dock: { gap: u * 2 }, pad: { paddingHorizontal: u * 2 }, days: { gap: u * 3, marginTop: u * 6 },
});
