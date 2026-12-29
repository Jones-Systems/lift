// 5. A letter you answer. Form writes once, in plain sentences, with the price and the dates inside them. You answer yes, no,
// or when to be written to again, and the letter is kept with your answer. Changing how you pay rewrites the sentence.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { FIRST_CHARGE, money, PRICE, reminderDate, shortDate, TODAY, yearlyTruth } from './data';
import { Answer, Appear, Button, Head, Legal, Link, Page, Panel, s as k, Standing, T, Tap, useSet } from './kit';
import { isMember, outcome } from './store';
import { FONT, HAIR, u } from './tokens';

type Again = 'spring' | 'autumn' | 'never';
const AGAIN: Record<Again, { label: string; said: string }> = {
  spring: { label: 'In April', said: 'We will write once more, in April.' }, autumn: { label: 'In September', said: 'We will write once more, in September.' }, never: { label: 'Please don’t', said: 'We will not write about this again.' },
};

export function V5() {
  const { state, send, look, goTab } = useSet(), member = isMember(state), [again, setAgain] = useState<Again | null>(null), answered = member || state.declined > 0;
  if (state.view === 'ask') return <Letter />;
  return (
    <Page tabs="today">
      <Head mark />
      <T r="title" header style={s.title}>Good morning.</T>
      <Panel style={s.today}><T r="head">Full-body strength</T><T c="soft">35 minutes, 5 movements, 13 sets</T><Button label="Open today’s workout" testID="mpw-workout" onPress={() => goTab('workout')} style={s.start} /></Panel>
      <Tap label={answered ? 'The letter, answered. Read it again' : 'A letter about paying for Form. Open it'} testID="mpw-open" onPress={() => send({ type: 'open' })} style={[s.post, { backgroundColor: look.surface, borderColor: look.line, borderRadius: look.corner.panel }]}>
        <View style={k.row}><T r="head" style={k.fill}>{answered ? 'Your letter' : 'A letter for you'}</T><Icon name="chevron-right" size={22} color={look.accent} /></View>
        <T c="soft">{answered ? `You answered ${member ? 'yes' : 'no, thank you'} on ${shortDate(TODAY)}.` : 'About paying for Form. One page, and no is a fine answer.'}</T>
      </Tap>
      {member ? <Standing style={s.gap} /> : null}
      {!member && state.declined ? (
        <Appear style={s.gap}>
          <T r="head" live>{again ? AGAIN[again].said : 'Thank you for answering.'}</T>
          <T c="soft">{`Nothing changes in your plan. ${again ? 'The letter stays here if you want it.' : 'May we write again?'}`}</T>
          {again ? <Link label="Undo" icon="undo-2" testID="mpw-again-undo" onPress={() => setAgain(null)} />
            : <View style={[k.wrap, s.when]}>{(Object.keys(AGAIN) as Again[]).map((id) => <Link key={id} label={AGAIN[id].label} testID={`mpw-again-${id}`} onPress={() => setAgain(id)} />)}</View>}
        </Appear>
      ) : null}
      {answered ? null : <View style={s.gap}><T r="head">This week</T><T c="soft">Lower body on Thursday, and an easy walk on Saturday.</T></View>}
    </Page>
  );
}

const WRITTEN = { fontFamily: FONT.letter };
function Letter() {
  const { state, send, look, openInfo, big, size } = useSet(), monthly = state.billing === 'month', member = isMember(state), px = size.height < 700 ? 18 : 20;
  const dock = outcome(state) ? <Answer /> : member ? <Button plain label="Put it away" testID="mpw-away" onPress={() => send({ type: 'home' })} /> : (
    <View style={s.answers}>
      <View style={[k.pair, big && k.column]}>
        <Button plain label="No, thank you" testID="mpw-no" onPress={() => send({ type: 'decline' })} style={big ? null : k.fill} />
        <Button label="Yes, begin" testID="mpw-yes" onPress={() => send({ type: 'buy' })} style={big ? null : k.fill} />
      </View>
      <Legal />
    </View>
  );
  return (
    <Page bg={look.surface} dock={dock}>
      <Head name={shortDate(TODAY)} onClose={() => send({ type: 'home' })} />
      <View style={s.letter}>
        <T r="title" header>Hello,</T>
        <T size={px} style={WRITTEN}>You have trained with Form for three weeks. Your plan, your history and every movement are yours, whatever you answer here.</T>
        <T size={px} style={WRITTEN}>Members get a plan that refits after each workout, Coach as often as they ask, their own film beside the movement, and short sets for the small muscles.</T>
        <Appear key={state.billing} rise={0}>
          <T size={px} style={WRITTEN} testID="mpw-offer">
            {`The first seven days are free. On ${shortDate(FIRST_CHARGE)} it becomes `}<T size={px} style={s.price}>{monthly ? `${money(PRICE.month)}, and the same each month` : `${money(PRICE.year)}, once a year`}</T>
            {`, until you tell us to stop. We will write on ${shortDate(reminderDate(state.remind))}, so the date does not catch you out.`}
          </T>
        </Appear>
        <T size={px} style={WRITTEN}>With thanks, Form</T>
        <View style={[s.after, { borderTopColor: look.line }]}>
          <Link label={monthly ? 'I would rather pay yearly' : 'I would rather pay monthly'} testID="mpw-switch" onPress={() => send({ type: 'bill', billing: monthly ? 'year' : 'month' })} />
          <T r="small" c="soft">{yearlyTruth()}</T>
          <Link label="Each thing, explained" testID="mpw-included" onPress={() => openInfo('included')} />
        </View>
      </View>
    </Page>
  );
}

const s = StyleSheet.create({
  title: { marginTop: u * 6, marginBottom: u * 3 }, today: { marginTop: u * 2, gap: u }, start: { marginTop: u * 3 }, post: { marginTop: u * 5, padding: u * 5, gap: u * 2, borderWidth: HAIR }, gap: { marginTop: u * 6, gap: u * 1.5 }, when: { columnGap: u * 6 },
  letter: { gap: u * 4, marginTop: u * 2 }, price: { fontFamily: FONT.letterStrong, letterSpacing: 0 }, after: { marginTop: u * 2, paddingTop: u * 2, borderTopWidth: HAIR }, answers: { gap: u * 1.5 },
});
