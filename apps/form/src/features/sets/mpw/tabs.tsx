// The rest of the app around each version, short and true to the same sample person, so no tab is a dead end. The account page
// is where membership can always be found again, whatever someone answered before.
import { View } from 'react-native';
import { EXTRAS, FREE_LINE } from './data';
import { Head, Link, Page, Panel, s, Standing, T, useSet, type TabId } from './kit';
import { isMember } from './store';
import { u } from './tokens';

const FACTS: Record<Exclude<TabId, 'you'>, { name: string; title: string; lines: readonly { head: string; text: string }[] }> = {
  today: { name: 'Today', title: 'Full-body strength', lines: [{ head: '35 minutes, 5 movements', text: 'Goblet squat, floor press, row, Romanian deadlift, calf raise.' }, { head: 'Next', text: 'Thursday, lower body.' }] },
  plan: { name: 'Plan', title: 'Your week', lines: [{ head: 'Today', text: 'Full-body strength, 35 minutes' }, { head: 'Thursday', text: 'Lower body, 35 minutes' }, { head: 'Saturday', text: 'Walk and mobility, 40 minutes' }] },
  workout: { name: 'Workout', title: 'Nothing running', lines: [{ head: 'Ready when you are', text: 'Today’s workout opens here and waits for you to begin.' }] },
  coach: { name: 'Coach', title: 'Ask about today', lines: [{ head: '2 of 5 questions left this month', text: 'How a movement is done never counts as a question.' }] },
  progress: { name: 'Progress', title: 'Four weeks', lines: [{ head: '11 workouts', text: '6 hours 10 minutes in all.' }, { head: 'Goblet squat', text: 'From 8 kg to 12 kg.' }] },
};

export function OtherTab({ id, home }: { id: TabId; home: TabId }) {
  const { state } = useSet();
  if (id === 'you') return <You home={home} />;
  const facts = FACTS[id];
  return (
    <Page tabs={id}>
      <Head name={facts.name} />
      <T r="title" header style={{ marginTop: u * 4, marginBottom: u * 5 }}>{facts.title}</T>
      <Panel style={{ gap: u * 4 }}>{facts.lines.map((line) => <View key={line.head}><T r="strong">{line.head}</T><T r="small" c="soft">{id === 'coach' && isMember(state) ? 'No limit while you are a member.' : line.text}</T></View>)}</Panel>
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
