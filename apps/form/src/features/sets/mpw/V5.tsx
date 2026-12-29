// 5. Only the months you train. Mark the months you will really use Form, and it works out whether yearly, monthly or nothing
// at all is the sensible way to pay, as you would before buying a season ticket. The months stay marked if you say no, and
// if you pay monthly it reminds you to stop before a break and to begin again after it.
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { chargeLine, COUNT, FIRST_CHARGE, money, MONTHS, offerLine, PRICE, season, shortDate, type Billing } from './data';
import { Answer, Appear, Button, Head, Legal, Link, Page, Panel, s as k, Standing, Switch, T, Tap, useGlide, useSet } from './kit';
import { isMember, outcome } from './store';
import { HAIR, LIFT, ROUND, u } from './tokens';

const AWAY = [5, 6, 7], FEW = [3, 4, 5, 6, 7, 8, 9];
const without = (out: readonly number[]): boolean[] => MONTHS.map((_, i) => !out.includes(i));
const stretch = (a: { from: number; to: number }) => (a.from === a.to ? MONTHS[a.from] : `${MONTHS[a.from]} to ${MONTHS[a.to]}`);

export function V5() {
  const { state, send, look, start } = useSet(), member = isMember(state), [on, setOn] = useState<readonly boolean[]>(() => without(start === 'few' ? FEW : AWAY)), [byHand, setByHand] = useState(false), [nudge, setNudge] = useState(true), sum = season(on);
  // The cheaper way is chosen for you until you choose one yourself.
  const cheaper = sum.cheaper; useEffect(() => { if (!byHand && !member) send({ type: 'bill', billing: cheaper }); }, [byHand, cheaper, member, send]);
  if (state.view === 'ask') return <Ask on={on} toggle={(i) => setOn(on.map((x, m) => (m === i ? !x : x)))} reset={() => { setOn(without(AWAY)); setByHand(false); }} choose={(billing) => { setByHand(true); send({ type: 'bill', billing }); }} />;
  return (
    <Page tabs="plan">
      <Head name="Plan" />
      <T r="title" header style={s.title}>Your year</T>
      <T c="soft">{sum.away ? `${COUNT[sum.count]} months of training, with ${stretch(sum.away)} away.` : 'Training all twelve months.'}</T>
      <Year on={on} />
      {member ? (
        <View style={s.after}>
          <Standing />
          {state.access === 'trial' && !state.stopped && sum.away ? (state.billing === 'month'
            ? <Switch label="Remind me around my break" line={nudge ? `To stop before ${MONTHS[sum.away.from]} ${FIRST_CHARGE.getDate()}, and to begin again after it.` : 'No reminders. Monthly charges go on through the break.'} on={nudge} onPress={() => setNudge(!nudge)} testID="mpw-nudge" />
            : <T c="soft">Yearly runs through your months away. It is still the cheaper way for the months you marked.</T>) : null}
        </View>
      ) : (
        <Panel style={s.ask}>
          <T r="head">{state.declined ? 'Your months are kept' : 'Would a membership be worth it?'}</T>
          <T c="soft">{state.declined ? 'Nothing was bought and nothing changed. Your months are here if you want to look again.' : 'It depends on how much of the year you train. We can work it out.'}</T>
          {state.declined ? <Link label="Look again" testID="mpw-open" onPress={() => send({ type: 'open' })} /> : <Button label="Work it out" testID="mpw-open" onPress={() => send({ type: 'open' })} style={s.start} />}
        </Panel>
      )}
      <View style={[s.week, { borderTopColor: look.line }]}><T r="head">This week</T><T c="soft">Full-body strength today, lower body on Thursday, and an easy walk on Saturday.</T></View>
    </Page>
  );
}

/** Twelve months in two lines. Months next to each other join into one band, so a break shows as a gap. */
function Year({ on, toggle }: { on: readonly boolean[]; toggle?: (i: number) => void }) {
  const { look, big } = useSet(), columns = big ? 4 : 6;
  return (
    <View style={s.year}>
      {MONTHS.map((name, i) => {
        const yes = on[i], left = !yes || i % columns === 0 || !on[i - 1], right = !yes || i % columns === columns - 1 || !on[i + 1], round = u * 5.5;
        const cell = (
          <View style={[s.band, { backgroundColor: !yes ? 'transparent' : toggle ? look.accent : look.wash, borderTopLeftRadius: left ? round : 0, borderBottomLeftRadius: left ? round : 0, borderTopRightRadius: right ? round : 0, borderBottomRightRadius: right ? round : 0 }]}>
            <T r="strong" size={16} c={!yes ? 'soft' : toggle ? 'onAccent' : 'ink'}>{name.slice(0, 3)}</T>
          </View>
        );
        const width = { width: `${100 / columns}%` as const };
        return toggle ? <Tap key={name} role="switch" on={yes} label={`Train in ${name}`} testID={`mpw-month-${i}`} onPress={() => toggle(i)} style={[s.month, width]}>{cell}</Tap> : <View key={name} style={[s.month, width]}>{cell}</View>;
      })}
    </View>
  );
}

function Ask({ on, toggle, reset, choose }: { on: readonly boolean[]; toggle: (i: number) => void; reset: () => void; choose: (b: 'year' | 'month') => void }) {
  const { state, send, big, size, openInfo } = useSet(), sum = season(on), later = !on[0], none = sum.count === 0, changed = on.some((x, i) => x === AWAY.includes(i));
  const title = none ? 'Then there is nothing to pay for.' : later ? `Then wait until ${MONTHS[sum.first]}.` : `${COUNT[sum.count]} ${sum.count === 1 ? 'month' : 'months'}: pay ${sum.cheaper === 'year' ? 'yearly' : 'monthly'}.`;
  const line = none ? 'Everything you have now stays free.' : later ? 'A free week is worth more when you are training. Nothing is lost by waiting.' : sum.less < 1 ? `Much the same either way. It costs ${money(sum.less)} less.` : `It costs ${money(sum.less)} less than paying ${sum.cheaper === 'year' ? 'monthly' : 'yearly'}.`;
  const wait = none || later, billing: Billing = state.billing === 'month' ? 'month' : 'year';
  const dock = outcome(state) ? <Answer /> : (
    <View style={s.dock}>
      <View><T r="strong" testID="mpw-offer">{offerLine(billing)}</T><T r="small" c="soft">{chargeLine(billing)}</T></View>
      <View style={[k.pair, big && k.column]}>
        <Button plain={!wait} label="Not now" testID="mpw-no" onPress={() => send({ type: 'decline' })} style={big ? null : k.no} />
        <Button plain={wait} label="Start free week" testID="mpw-yes" onPress={() => send({ type: 'buy' })} style={big ? null : k.yes} />
      </View>
      <Legal />
    </View>
  );
  return (
    <Page dock={dock}>
      <Head name="Membership" onClose={() => send({ type: 'decline' })} />
      <T r="title" size={size.width < 390 ? 24 : 26} header style={s.which}>Which months will you train?</T>
      <Year on={on} toggle={toggle} />
      <View style={s.answer} accessibilityLiveRegion="polite"><Appear key={title} rise={0}><T r="head" testID="mpw-worth">{title}</T></Appear><T c="soft">{line}</T></View>
      <View accessibilityRole="radiogroup" accessibilityLabel="How you pay" style={s.ways}>
        <Way name="Yearly" id="year" total={none ? 0 : sum.yearly} line={none ? 'No charge' : 'One charge'} on={billing === 'year'} onPress={() => choose('year')} />
        <Way name="Monthly" id="month" total={sum.monthly} line={`${COUNT[sum.count]} ${sum.count === 1 ? 'charge' : 'charges'} of ${money(PRICE.month)}${sum.away && !none ? '. You stop for the break, and we remind you.' : ''}`} on={billing === 'month'} onPress={() => choose('month')} />
      </View>
      <T r="small" c="soft" style={s.get}>Members get a plan that refits after each workout, Coach whenever they ask, and their film beside the movement.</T>
      <View style={[k.wrap, s.links]}>
        <Link label="All you get" testID="mpw-included" onPress={() => openInfo('included')} />
        {changed ? <Link label="Back to my plan" icon="undo-2" testID="mpw-reset" onPress={reset} /> : null}
      </View>
    </Page>
  );
}

const MOST = PRICE.month * 12;
/** One way of paying, drawn to the same scale as the other. */
function Way({ name, id, total, line, on, onPress }: { name: string; id: string; total: number; line: string; on: boolean; onPress: () => void }) {
  const { look } = useSet(), at = useGlide(total / MOST), width = at.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <Tap role="radio" on={on} label={`${name}, ${money(total)} for the year. ${line}`} testID={`mpw-pay-${id}`} onPress={onPress} style={[s.way, { borderRadius: look.corner.panel, backgroundColor: on ? look.surface : 'transparent' }, on && { boxShadow: LIFT }]}>
      <View style={k.row}><T r="strong">{name}</T>{on ? <Icon name="check" size={20} color={look.accent} /> : null}<T r="number" size={24} style={s.total}>{money(total)}</T></View>
      <View style={[s.bar, { backgroundColor: look.quiet }]}><Animated.View style={[s.fill, { width, backgroundColor: on ? look.accent : look.soft }]} /></View>
      <T r="small" c="soft">{line}</T>
    </Tap>
  );
}

const s = StyleSheet.create({
  title: { marginTop: u * 2, marginBottom: u }, year: { flexDirection: 'row', flexWrap: 'wrap', rowGap: u, marginTop: u * 3 }, month: { minWidth: 0, justifyContent: 'center' }, band: { minHeight: u * 11, alignItems: 'center', justifyContent: 'center' },
  after: { marginTop: u * 5, gap: u * 3 }, ask: { marginTop: u * 6, gap: u * 1.5 }, start: { marginTop: u * 3 }, week: { marginTop: u * 6, paddingTop: u * 5, gap: u, borderTopWidth: HAIR },
  which: { marginTop: u }, answer: { marginTop: u * 4 }, ways: { marginTop: u * 3, marginHorizontal: -u * 3, gap: u }, way: { paddingHorizontal: u * 3, paddingVertical: u * 2.5, gap: u * 1.5 }, total: { flex: 1, textAlign: 'right' }, bar: { height: u * 1.5, borderRadius: ROUND, overflow: 'hidden' }, fill: { height: '100%', borderRadius: ROUND },
  get: { marginTop: u * 2 }, links: { columnGap: u * 6 }, dock: { gap: u * 2 },
});
