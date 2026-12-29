// The rest of the app around each version, short and true to the same sample person, so no tab is a dead end. The account page
// is where membership can always be found again, whatever someone answered before.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../../shared/icons';
import { EXTRAS, FREE_LINE, FREE_QUESTIONS, QUESTIONS_BACK, shortDate } from './data';
import { Appear, Head, Link, Page, Panel, s, Standing, T, Tap, useSet, type TabId } from './kit';
import { isMember } from './store';
import { BUBBLE, HAIR, u } from './tokens';

const FACTS: Record<Exclude<TabId, 'you' | 'coach'>, { name: string; title: string; lines: readonly { head: string; text: string }[] }> = {
  today: { name: 'Today', title: 'Full-body strength', lines: [{ head: '35 minutes, 5 movements', text: 'Goblet squat, floor press, row, Romanian deadlift, calf raise.' }, { head: 'Next', text: 'Thursday, lower body.' }] },
  plan: { name: 'Plan', title: 'Your week', lines: [{ head: 'Today', text: 'Full-body strength, 35 minutes' }, { head: 'Thursday', text: 'Lower body, 35 minutes' }, { head: 'Saturday', text: 'Walk and mobility, 40 minutes' }] },
  workout: { name: 'Workout', title: 'Full-body strength', lines: [{ head: 'Goblet squat', text: '3 sets of 8, 12 kg' }, { head: 'Floor press', text: '3 sets of 10, 8 kg each' }, { head: 'One-arm row', text: '3 sets of 10, 10 kg' }, { head: 'Romanian deadlift', text: '2 sets of 10, 14 kg each' }, { head: 'Calf raise', text: '2 sets of 12' }] },
  progress: { name: 'Progress', title: 'Four weeks', lines: [{ head: '11 workouts', text: '6 hours 10 minutes in all.' }, { head: 'Goblet squat', text: 'From 8 kg to 12 kg.' }] },
};

export function OtherTab({ id, home }: { id: TabId; home: TabId }) {
  if (id === 'you') return <You home={home} />;
  if (id === 'coach') return <CoachTab />;
  const facts = FACTS[id];
  return (
    <Page tabs={id}>
      <Head name={facts.name} />
      <T r="title" header style={{ marginTop: u * 4, marginBottom: u * 5 }}>{facts.title}</T>
      <Panel style={{ gap: u * 4 }}>{facts.lines.map((line) => <View key={line.head}><T r="strong">{line.head}</T><T r="small" c="soft">{line.text}</T></View>)}</Panel>
    </Page>
  );
}

const HOW = [
  { ask: 'How low should a squat go?', says: 'As low as you can with your heels down and your back long. A box behind you is a good guide.' },
  { ask: 'When do I breathe on the press?', says: 'In as the weights come down, out as you press.' },
] as const;
/** Coach, short: how a movement is done is free to ask, whatever has been used. */
function CoachTab() {
  const { state, look, scale } = useSet(), member = isMember(state), [talk, setTalk] = useState<{ ask: string; says: string } | null>(null), [text, setText] = useState('');
  const post = () => { const ask = text.trim(); if (!ask) return; setText(''); setTalk({ ask, says: member ? 'I would change one thing at a time. Tell me what got in the way, and I will move it in your plan.' : `Your ${FREE_QUESTIONS} questions are used until ${shortDate(QUESTIONS_BACK)}. How a movement is done is always free to ask.` }); };
  return (
    <Page tabs="coach" dock={(
      <View style={c.dock}>
        <View style={c.chips}>{HOW.filter((x) => x.ask !== talk?.ask).map((x) => <Tap key={x.ask} label={x.ask} onPress={() => setTalk(x)} style={[c.chip, { backgroundColor: look.quiet, borderRadius: look.corner.chip }]}><T r="strong" size={16}>{x.ask}</T></Tap>)}</View>
        <View style={[c.field, { borderColor: look.line, backgroundColor: look.surface }]}>
          <TextInput value={text} onChangeText={setText} onSubmitEditing={post} placeholder="Ask Coach" placeholderTextColor={look.soft} accessibilityLabel="Your message" testID="mpw-tab-message" style={[c.input, { fontFamily: look.text, fontSize: Math.round(look.size.body * scale), color: look.ink }]} />
          <Tap label="Send" testID="mpw-tab-send" onPress={post} style={s.round}><Icon name="send" size={20} color={look.accent} /></Tap>
        </View>
      </View>
    )}>
      <Head name="Coach" />
      <T r="title" header style={{ marginTop: u * 4, marginBottom: u * 2 }}>Ask about today</T>
      <T c="soft">{member ? 'Ask as often as you like while you are a member.' : `You have used your ${FREE_QUESTIONS} questions until ${shortDate(QUESTIONS_BACK)}. How a movement is done never counts.`}</T>
      {talk ? <Appear key={talk.ask} style={c.talk}><View style={[c.mine, { backgroundColor: look.quiet, borderRadius: look.corner.chip }]}><T>{talk.ask}</T></View><T live>{talk.says}</T></Appear> : null}
    </Page>
  );
}

export function You({ home }: { home: TabId }) {
  const { state, send, goTab, openInfo } = useSet(), member = isMember(state);
  return (
    <Page tabs="today">
      <Head name="You" onClose={() => goTab(home === 'you' ? 'today' : home)} />
      <T r="title" header style={{ marginTop: u * 4, marginBottom: u * 5 }}>Membership</T>
      <Standing tone={member ? 'wash' : 'quiet'} />
      {member ? (
        <View style={{ marginTop: u * 6, gap: u * 3 }}><T r="head">Open to you now</T>{EXTRAS.map((e) => <View key={e.id}><T r="strong">{e.name}</T><T r="small" c="soft">{e.line}</T></View>)}</View>
      ) : (
        <View style={{ marginTop: u * 6 }}>
          <T r="head">Yours without paying</T><T c="soft" style={{ marginTop: u }}>{FREE_LINE}</T>
          <View style={[s.wrap, { marginTop: u * 2, columnGap: u * 6 }]}>
            <Link label="See membership" testID="mpw-see" onPress={() => { goTab(home); send({ type: 'open' }); }} />
            <Link label="What members get" onPress={() => openInfo('included')} />
          </View>
        </View>
      )}
    </Page>
  );
}

const c = StyleSheet.create({
  dock: { gap: u * 2.5 }, chips: { gap: u * 2, alignItems: 'flex-start' }, chip: { paddingHorizontal: u * 4 }, talk: { marginTop: u * 6, gap: u * 3 }, mine: { alignSelf: 'flex-end', maxWidth: BUBBLE.mine, paddingHorizontal: u * 4, paddingVertical: u * 2.5 },
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: HAIR, borderRadius: u * 7, paddingLeft: u * 4.5, paddingRight: u }, input: { flex: 1, minWidth: 0, minHeight: u * 13 },
});
