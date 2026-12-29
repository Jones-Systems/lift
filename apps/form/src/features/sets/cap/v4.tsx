// 4. The app notices what you do and offers one change, in the place it would go. "No thanks" is remembered.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppFrame, useApp } from './frame';
import { Btn, Changed, Chip, Link, Pair, reveal, Rise, Row, st, T, useKit, useReveal } from './kit';
import { apply, applyAll, at, FULL, has, NORMAL, type Arrangement, type Op } from './model';
import { pieceKey, Pieces } from './pieces';
import type { VersionProps } from './versions';
import { gaps } from './tokens';

type OfferId = 'history' | 'sleep' | 'tabs' | 'week';
type Answer = 'yes' | 'no' | 'waiting';
const offers: Readonly<Record<OfferId, { saw: string; ask: string; why: string; yes: string; done: string; ops: (arr: Arrangement) => Op[] }>> = {
  history: { saw: 'You opened History after your last four workouts.', ask: 'Want them here, under your week?', why: 'You finished a workout and opened History within a minute on 17, 21, 24 and 28 December.', yes: 'Keep it here', done: 'Recent workouts stays here.', ops: (arr) => [{ t: 'add', screen: 'today', id: 'history', size: 'm', to: at(arr, 'today', 'week') + 1 }] },
  sleep: { saw: 'You haven’t opened Sleep since 9 October.', ask: 'Put it away?', why: 'It has been on Today for 81 days. You last pressed it on 9 October.', yes: 'Put it away', done: 'Sleep is put away.', ops: () => [{ t: 'away', screen: 'today', id: 'sleep' }] },
  tabs: { saw: 'You haven’t opened Plan in six weeks.', ask: 'Swap it for History along the bottom?', why: 'You last opened Plan on 16 November. You opened History 12 times since.', yes: 'Swap them', done: 'History took Plan’s place.', ops: (arr) => [{ t: 'tabs', tabs: arr.tabs.map((x) => (x === 'plan' ? 'history' : x)) }] },
  week: { saw: 'You open This week nearly every day.', ask: 'Show it opened up?', why: 'You opened it on 12 of the last 14 days.', yes: 'Keep it open', done: 'This week stays opened up.', ops: () => [{ t: 'size', screen: 'today', id: 'week', size: 'l' }] },
};
const ids = Object.keys(offers) as OfferId[];

export function V4({ state }: VersionProps) {
  const { skin, radius, empty } = useKit(), withSleep = apply(NORMAL, { t: 'add', screen: 'today', id: 'sleep', size: 's', to: 4 }), start = state === 'full' ? FULL : state === 'later' ? applyAll(withSleep, offers.history.ops(withSleep)) : withSleep;
  const app = useApp(state === 'kept' ? applyAll(start, offers.history.ops(start)) : start, { page: state === 'noticed' ? 'settings' : null }), { arr } = app, turn: OfferId = state === 'later' || state === 'full' ? 'sleep' : 'history';
  const [answers, setAnswers] = useState<Record<OfferId, Answer>>({ history: state === 'later' || state === 'kept' ? 'yes' : state === 'no-thanks' ? 'no' : 'waiting', sleep: 'waiting', tabs: 'waiting', week: 'no' });
  const [offer, setOffer] = useState<OfferId | null>(empty || state === 'kept' || state === 'no-thanks' ? null : turn), [shown, setShown] = useState(state === 'shown'), [why, setWhy] = useState(state === 'why'), [watching, setWatching] = useState(true);
  const [done, setDone] = useState<{ id: OfferId; text: string; before: Arrangement; was: Answer } | null>(state === 'kept' ? { id: 'history', text: offers.history.done, before: start, was: 'waiting' } : state === 'no-thanks' ? { id: 'history', text: 'No thanks. I won’t ask about History again.', before: start, was: 'waiting' } : null);
  useReveal(turn === 'sleep' && offer ? pieceKey('today', 'sleep') : shown ? pieceKey('today', 'history') : null);
  const o = offer ? offers[offer] : null, live = o && shown ? applyAll(arr, o.ops(arr)) : arr;
  const settle = (answer: 'yes' | 'no') => { if (!offer || !o) return; const was = answers[offer]; setAnswers({ ...answers, [offer]: answer }); setDone({ id: offer, text: answer === 'yes' ? o.done : `No thanks. I won’t ask about ${offer === 'history' ? 'History' : offer === 'sleep' ? 'Sleep' : offer === 'tabs' ? 'the tabs' : 'this'} again.`, before: arr, was }); if (answer === 'yes') app.set(applyAll(arr, o.ops(arr)), o.done); setOffer(null); setShown(false); setWhy(false); };
  const undo = () => { if (!done) return; app.set(done.before); setAnswers({ ...answers, [done.id]: done.was }); setOffer(done.id); setDone(null); };
  const pull = (id: OfferId) => { setOffer(id); setShown(true); setDone(null); app.open(null); app.go('today'); reveal(id === 'tabs' ? pieceKey('today', 'week') : pieceKey('today', id === 'sleep' ? 'walking' : id), 200); };

  const box = o ? (
    <Rise style={[s.offer, { backgroundColor: skin.mark, borderRadius: radius }]} testID="cap-offer">
      <T k="strong" s={18}>{o.saw}</T>{shown ? null : <T>{o.ask}</T>}
      {why ? <Rise><T s={16}>{`${o.why} Counted on this phone, seen by nobody else.`}</T></Rise> : null}
      <Pair>{[shown ? <Btn key="y" small label={o.yes} onPress={() => settle('yes')} testID="cap-yes" /> : <Btn key="s" small label="Show me" onPress={() => { setShown(true); if (offer === 'history') reveal(pieceKey('today', 'history')); }} testID="cap-show" />, <Btn key="n" small quiet label="No thanks" onPress={() => settle('no')} testID="cap-no" />]}</Pair>
      {why ? null : <Link label="Why am I seeing this?" c="ink" onPress={() => setWhy(true)} />}
    </Rise>
  ) : done ? <Changed text={done.text} onUndo={undo} onClose={() => setDone(null)} /> : null;
  const anchor = offer ?? done?.id, seat = anchor === 'sleep' ? Math.max(1, at(live, 'today', 'sleep') >= 0 ? at(live, 'today', 'sleep') : Math.min(4, live.today.length)) : has(live, 'today', 'history') && anchor === 'history' ? at(live, 'today', 'history') + 1 : at(live, 'today', 'week') + 1;
  const page = <Pieces screen="today" arr={live} ring={offer === 'history' && shown ? ['history'] : offer === 'sleep' && !shown ? ['sleep'] : offer === 'week' && shown ? ['week'] : undefined} insert={box ? { at: seat, node: box } : null} />;

  const word: Record<Answer, string> = { yes: 'You said yes', no: 'You said no thanks', waiting: 'Not answered yet' };
  const settings = (
    <View style={s.group}>
      <T k="strong" s={19} accessibilityRole="header">What Form has noticed</T>
      {empty ? <T c="soft">Nothing yet. It takes a few weeks of use, and then one offer a week at most.</T> : <>
        <T s={16} c="soft">One offer a week at most. Each is asked once, on one phone, and your answer counts on both.</T>
        {ids.map((id) => <Row key={id} gap={12}><View style={st.fill}><T k="strong">{offers[id].saw}</T><T s={16} c="soft">{word[answers[id]]}</T></View>{answers[id] === 'yes' ? null : <Btn small quiet label="Show me" onPress={() => pull(id)} />}</Row>)}
      </>}
      <Row wrap gap={8}><Chip radio label="Keep noticing" on={watching} onPress={() => setWatching(true)} /><Chip radio label="Stop noticing" on={!watching} onPress={() => { setWatching(false); setOffer(null); }} /></Row>
      {watching ? null : <T s={16} c="soft">Form won’t count or offer anything. Your pages stay as they are.</T>}
    </View>
  );
  return <AppFrame app={{ ...app, arr: live }} today={page} settings={settings} />;
}
const s = StyleSheet.create({ offer: { padding: gaps.s16, paddingBottom: gaps.s10, gap: gaps.s8 }, group: { gap: gaps.s14 } });
