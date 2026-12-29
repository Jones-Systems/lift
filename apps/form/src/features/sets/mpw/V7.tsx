// 7. For people who dislike paywalls. Nobody is sent here: it lives under the account. It says what is already theirs, lends a
// week that needs no payment details and closes by itself, and lets people decide how often Form may bring membership up.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FIRST_CHARGE, money, PRICE, shortDate, yearlyTruth } from './data';
import { Answer, Appear, Button, Head, Legal, Link, Page, Panel, s as k, Segments, Standing, T, Tap, useSet } from './kit';
import { firstCharge, isMember, outcome } from './store';
import { HAIR, RING, ROUND, u } from './tokens';

type Mention = 'never' | 'reach' | 'yearly';
const MENTIONS: readonly { id: Mention; label: string; line: string }[] = [
  { id: 'never', label: 'Never', line: 'You will only see it here.' }, { id: 'reach', label: 'When I reach for something members have', line: 'One line, in that place.' }, { id: 'yearly', label: 'Once a year', line: 'In January, on Today.' },
];
/** What someone did in a lent week, for the page that greets them when it is over. */
const USED = [{ n: '6', text: 'times you asked Coach' }, { n: '2', text: 'plan changes, which stay' }, { n: '0', text: 'sets filmed' }] as const;

export function V7() {
  const { state, send, goTab, start, openInfo } = useSet(), member = isMember(state), [mention, setMention] = useState<Mention>('reach'), [over, setOver] = useState(start === 'later'), [paying, setPaying] = useState(false);

  if (state.view === 'home') {
    return (
      <Page tabs="today">
        <Head name="You" onClose={() => goTab('today')} />
        <T r="title" header style={s.title}>Your account</T>
        {member ? <Standing tone="wash" /> : <Row head="Membership" text={over ? 'Your open week is over' : 'Not a member. Nothing is missing.'} testID="mpw-open" onPress={() => send({ type: 'open' })} />}
        <Fact head="Workouts" text="41 kept, and always yours" />
        <Fact head="Reminders" text="Tuesday, Thursday and Saturday, 7:30" />
        <Fact head="Weights" text="Kilograms" />
        {state.access === 'week' ? <Link label="Sample: go to January 19" testID="mpw-ahead" onPress={() => { setOver(true); send({ type: 'week-over' }); }} /> : null}
        {!member && state.declined ? <T c="soft" style={s.gap}>{mention === 'never' ? 'We will not bring it up.' : mention === 'yearly' ? 'We will mention it once, next January.' : 'We will mention it only where you reach for it.'}</T> : null}
      </Page>
    );
  }

  const leave = () => { setPaying(false); if (member) send({ type: 'home' }); else send({ type: 'decline' }); };
  return (
    <Page dock={outcome(state) ? <Answer /> : undefined}>
      <Head name="Membership" onClose={leave} />
      <T r="title" header style={s.title}>{over ? 'Your open week has closed.' : 'You don’t have to decide anything here.'}</T>
      {over ? (
        <Appear style={s.used}>{USED.map((x) => <View key={x.text} style={k.row}><T r="number" size={34} style={s.usedNumber}>{x.n}</T><T style={k.fill}>{x.text}</T></View>)}<T c="soft">You are back to what you had before. Nothing was charged.</T></Appear>
      ) : <T testID="mpw-price">{`Your plan, your workouts and your history are yours either way. A membership is ${money(PRICE.year)} a year, or ${money(PRICE.month)} a month.`}</T>}

      {over || member ? null : (
        <Panel tone="wash" style={s.week}>
          <T r="head">If you are curious, open the rest for a week</T>
          <T>{`No payment details. It closes by itself on ${shortDate(FIRST_CHARGE)}, and there is nothing to cancel.`}</T>
          <Button label="Open it for seven days" testID="mpw-lend" onPress={() => { setOver(false); send({ type: 'lend' }); }} />
          <Link label="What opens" testID="mpw-included" onPress={() => openInfo('included')} />
        </Panel>
      )}

      <View style={s.gap}>
        <T r="head">{over ? 'If you would like to keep it' : 'If you would rather just pay'}</T>
        <T testID="mpw-offer">{over ? `${money(PRICE.year)} a year, or ${money(PRICE.month)} a month, after seven free days.` : 'Yearly or monthly, and the first seven days are free.'}</T>
        {paying ? (
          <Appear style={s.pay}>
            <Segments label="How you pay" value={state.billing} testID="mpw-pay" options={[{ value: 'year', label: 'Yearly' }, { value: 'month', label: 'Monthly' }]} onChange={(billing) => send({ type: 'bill', billing })} />
            <T r="small" c="soft">{`${yearlyTruth()} The first charge is on ${shortDate(firstCharge(state))}, and it renews until you stop it.`}</T>
            <View style={k.pair}><Button plain label="Leave it" testID="mpw-no" onPress={leave} style={k.no} /><Button label="Become a member" testID="mpw-yes" onPress={() => send({ type: 'buy' })} style={k.yes} /></View>
          </Appear>
        ) : <Link label="Show me how to pay" testID="mpw-pay-open" onPress={() => setPaying(true)} />}
      </View>

      <View style={s.gap}>
        <T r="head">How often may we mention this?</T>
        <View accessibilityRole="radiogroup" accessibilityLabel="How often Form may mention membership" style={s.mentions}>
          {MENTIONS.map((m) => <Choice key={m.id} label={m.label} line={m.line} on={m.id === mention} testID={`mpw-mention-${m.id}`} onPress={() => setMention(m.id)} />)}
        </View>
      </View>
      <Button plain label="Back to my account" testID="mpw-back" onPress={leave} style={s.gap} />
      <Legal style={s.legal} />
    </Page>
  );
}

function Row({ head, text, onPress, testID }: { head: string; text: string; onPress: () => void; testID: string }) {
  const { look } = useSet();
  return <Tap label={`${head}. ${text}`} onPress={onPress} testID={testID} style={[s.rowPanel, { backgroundColor: look.surface, borderColor: look.line, borderRadius: look.corner.panel }]}><T r="head">{head}</T><T c="soft">{text}</T><T r="strong" c="accent">Open</T></Tap>;
}
function Fact({ head, text }: { head: string; text: string }) { return <View style={s.fact}><T r="strong">{head}</T><T c="soft">{text}</T></View>; }
function Choice({ label, line, on, onPress, testID }: { label: string; line: string; on: boolean; onPress: () => void; testID: string }) {
  const { look } = useSet();
  return (
    <Tap role="radio" label={`${label}. ${line}`} on={on} onPress={onPress} testID={testID} style={s.choice}>
      <View style={[s.ring, { borderColor: on ? look.accent : look.soft }]}>{on ? <View style={[s.dot, { backgroundColor: look.accent }]} /> : null}</View>
      <View style={k.fill}><T r="strong">{label}</T>{on ? <T r="small" c="soft">{line}</T> : null}</View>
    </Tap>
  );
}

const s = StyleSheet.create({
  title: { marginTop: u * 5, marginBottom: u * 3 }, gap: { marginTop: u * 7, gap: u * 1.5 }, used: { gap: u * 2 }, usedNumber: { minWidth: u * 11 }, week: { marginTop: u * 6, gap: u * 3 }, pay: { gap: u * 3, marginTop: u * 2 },
  mentions: { gap: u }, choice: { flexDirection: 'row', alignItems: 'flex-start', gap: u * 3, justifyContent: 'flex-start', paddingVertical: u * 2.5 }, ring: { width: u * 6, height: u * 6, borderRadius: ROUND, borderWidth: RING, alignItems: 'center', justifyContent: 'center' }, dot: { width: u * 3, height: u * 3, borderRadius: ROUND },
  legal: { marginTop: u * 3 }, rowPanel: { padding: u * 5, gap: u, borderWidth: HAIR, marginTop: u * 2 }, fact: { marginTop: u * 5 },
});
