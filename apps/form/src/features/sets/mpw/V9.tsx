// 9. Choose how you train next. The question is about training, not about paying. When a block ends, three ways to train the
// next twelve weeks lie side by side, and the price is one of the facts of each. On your own costs nothing and is a full
// choice, and one block can be paid once, with no renewal.
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { BLOCK_END, BLOCK_START, BLOCK_WEEKS, chargeLine, fullDate, money, PRICE, shortDate, yearlyTruth, type Billing } from './data';
import { Answer, Appear, Button, Head, Legal, Link, Page, s as k, Segments, Standing, T, Tap, useSet } from './kit';
import { isMember, outcome } from './store';
import { LIFT, ROUND, u } from './tokens';

type WayId = 'own' | 'member' | 'block';
type Way = { id: WayId; name: string; price: string; per: string; facts: readonly { n: string; text: string }[]; monday: string; action: string };
const WAYS: readonly Way[] = [
  { id: 'own', name: 'On my own', price: '$0', per: 'always', facts: [{ n: '3', text: 'workouts a week' }, { n: '5', text: 'Coach questions a month' }, { n: '0', text: 'changes unless you make them' }], monday: 'The same three workouts. You raise the weights when you are ready.', action: 'Train on my own' },
  { id: 'member', name: 'With a plan that adjusts', price: money(PRICE.year), per: 'a year, after 7 free days', facts: [{ n: '3', text: 'workouts a week, refitted after each' }, { n: '2', text: 'six-minute small-muscle sets' }, { n: 'Any', text: 'number of Coach questions' }], monday: 'Goblet squat goes to 14 kg, because the last block ended strong.', action: 'Start free week' },
  { id: 'block', name: 'One block, paid once', price: money(PRICE.block), per: `for ${BLOCK_WEEKS} weeks`, facts: [{ n: `${BLOCK_WEEKS}`, text: 'weeks with everything members have' }, { n: '1', text: 'payment, today' }, { n: '0', text: 'renewals' }], monday: `It ends on ${shortDate(BLOCK_END)}, and you go on for free.`, action: `Pay ${money(PRICE.block)} once` },
];

const WEEK = [{ day: 'Monday', what: 'Full-body strength' }, { day: 'Wednesday', what: 'Lower body' }, { day: 'Friday', what: 'Upper body' }] as const;

export function V9() {
  const { state, send, look, size, big, openInfo } = useSet(), member = isMember(state), [at, setAt] = useState(1), [picked, setPicked] = useState<WayId | null>(state.declined ? 'own' : null), row = useRef<ScrollView | null>(null), first = useRef(true);
  const wide = big ? size.width - look.gutter * 2 : Math.min(330, size.width - look.gutter * 2 - u * 8), step = wide + u * 3, way = WAYS[at], short = size.height < 700;
  const go = (i: number) => { setAt(i); row.current?.scrollTo({ x: i * step, animated: true }); send({ type: 'bill', billing: i === 2 ? 'block' : 'year' }); };
  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => { const i = Math.min(2, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / step))); if (i !== at) { setAt(i); send({ type: 'bill', billing: i === 2 ? 'block' : 'year' }); } };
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
            <Link label="Choose another way" testID="mpw-open" onPress={() => { first.current = true; send({ type: 'open' }); }} />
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

  const take = () => { if (way.id === 'own') { setPicked('own'); if (member) send({ type: 'home' }); else send({ type: 'decline' }); } else send({ type: 'buy', billing: way.id === 'block' ? 'block' : state.billing === 'month' ? 'month' : 'year' }); };
  const billing: Billing = way.id === 'block' ? 'block' : state.billing === 'month' ? 'month' : 'year';
  return (
    <Page flush dock={outcome(state) ? <Answer /> : (
      <View style={s.dock}>
        {way.id === 'own' ? <T c="soft">Nothing to pay and nothing to cancel. You can choose again after any workout.</T> : (
          <>
            {way.id === 'member' ? <Segments label="How you pay" value={billing} testID="mpw-pay" options={[{ value: 'year', label: money(PRICE.year) + ' a year' }, { value: 'month', label: money(PRICE.month) + ' a month' }]} onChange={(b) => send({ type: 'bill', billing: b })} /> : null}
            <T r="small" c="soft" testID="mpw-offer">{way.id === 'member' ? `7 days free. ${chargeLine(billing)}` : chargeLine('block')}</T>
            {way.id === 'member' && !short ? <T r="small" c="soft">{yearlyTruth()}</T> : null}
          </>
        )}
        <View style={[k.pair, big && k.column]}>
          {way.id === 'own' ? null : <Button plain label="On my own, $0" testID="mpw-no" onPress={() => { setPicked('own'); send({ type: 'decline' }); }} style={big ? null : [k.fill, s.pad]} />}
          <Button label={way.action} testID="mpw-yes" onPress={take} style={big ? null : [k.fill, s.pad]} />
        </View>
        <Legal />
      </View>
    )}>
      <View style={{ paddingHorizontal: look.gutter }}>
        <Head name={`From ${shortDate(BLOCK_START)}`} onClose={() => send({ type: 'decline' })} />
        <T r="title" header style={s.ask}>How will you train next?</T>
      </View>
      <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast" onScroll={settle} scrollEventThrottle={32} {...{ dataSet: { sideways: '1' } }}
        onLayout={() => { if (first.current) { first.current = false; row.current?.scrollTo({ x: at * step, animated: false }); } }} style={s.row} contentContainerStyle={[s.ways, { paddingLeft: look.gutter, paddingRight: look.gutter + (big ? 0 : u * 8) }]}>
        {WAYS.map((w, i) => {
          const on = i === at, price = w.id === 'member' && state.billing === 'month' ? money(PRICE.month) : w.price, per = w.id === 'member' && state.billing === 'month' ? 'a month, after 7 free days' : w.per;
          return (
            <Tap key={w.id} role="radio" on={on} label={`${w.name}, ${price} ${per}`} testID={`mpw-way-${w.id}`} onPress={() => go(i)} style={[s.way, { width: wide, backgroundColor: on ? look.surface : look.quiet, borderRadius: look.corner.panel }, on && s.lift]}>
              <T r="head">{w.name}</T>
              <View><T r="number" size={short ? 34 : 42}>{price}</T><T r="small" c="soft">{per}</T></View>
              <View style={s.facts}>{w.facts.map((f) => <View key={f.text} style={s.fact}><T r="number" size={22} style={s.factNumber}>{f.n}</T><T r="small" style={k.fill}>{f.text}</T></View>)}</View>
              <T r="small" c="soft">{w.monday}</T>
            </Tap>
          );
        })}
      </ScrollView>
      <View style={[k.between, s.foot, { paddingHorizontal: look.gutter }]}>
        <View style={s.dots}>{WAYS.map((w, i) => <Appear key={w.id} rise={0}><View style={[s.dot, { width: i === at ? u * 6 : u * 2, backgroundColor: i === at ? look.accent : look.line }]} /></Appear>)}</View>
        <Link label="All you get" testID="mpw-included" onPress={() => openInfo('included')} />
      </View>
    </Page>
  );
}
function Fact({ n, text }: { n: string; text: string }) { return <View style={k.fill}><T r="number" size={36}>{n}</T><T r="small" c="soft">{text}</T></View>; }

const s = StyleSheet.create({
  title: { marginTop: u * 3, marginBottom: u * 2 }, set: { marginTop: u * 6, padding: u * 5, gap: u * 3, boxShadow: LIFT }, done: { flexDirection: 'row', gap: u * 4 }, gap: { marginTop: u * 4 }, ask: { marginTop: u, marginBottom: u * 3 },
  row: { flexGrow: 0 }, ways: { gap: u * 3, paddingVertical: u * 2, alignItems: 'stretch' }, way: { padding: u * 5, gap: u * 3, justifyContent: 'flex-start' }, lift: { boxShadow: LIFT }, facts: { gap: u * 1.5 }, fact: { flexDirection: 'row', alignItems: 'center', gap: u * 3 }, factNumber: { minWidth: u * 10 },
  foot: { alignItems: 'center' }, dots: { flexDirection: 'row', gap: u * 1.5 }, dot: { height: u * 2, borderRadius: ROUND }, dock: { gap: u * 2 }, pad: { paddingHorizontal: u * 2 }, days: { gap: u * 3, marginTop: u * 6 },
});
