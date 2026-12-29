import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Session, Theme } from '../../contract';
import { usePressGuard } from '../../usePressGuard';
import { Audience, audienceName, type ShareChoice } from './Audience';
import { look, tones } from './look.tokens';
import { fromSession, setCount, trimmed, type Room, type Unit } from './model';
import { Settle } from './motion';
import { Button, Card, Field, Page, Section, Switch, T, TextLink, Undo, useRoomy } from './parts';
import { WorkoutCard } from './WorkoutCard';

const { s, r, size, color: c } = look;
type Props = {
  theme: Theme; rooms: Room[]; from?: string; unit: Unit; sessions: Session[]; sessionId?: string; recap: boolean; done?: { rooms: string[]; receipt: string };
  send(session: Session, choice: ShareChoice): void; undo(receipt: string, only?: string): void;
  /** The workout to open on, when it is not simply the newest one nobody has seen. */ first?: string;
  /** The rooms it was just taken back from, and the way to undo that. */
  taken?: string[]; putBack(): void; see(roomId: string): void; discover(): void; back(): void;
};
const dayOf = (session: Session) => {
  const at = new Date(session.savedAt ?? session.startedAt);
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86400000);
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? at.toLocaleDateString('en-US', { weekday: 'long' }) : at.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export function Share(props: Props) {
  const { theme, sessions, sessionId, first, rooms, recap, back } = props;
  const recent = useMemo(() => sessions.filter(session => session.entries.length)
    .sort((a, b) => (b.savedAt ?? b.startedAt) - (a.savedAt ?? a.startedAt)).slice(0, 8), [sessions]);
  const [picked, pick] = useState(() => first ?? recent.find(item => !rooms.some(room => room.messages.some(m => m.author === 'me' && m.from === item.id)))?.id);
  const session = sessions.find(item => item.id === (sessionId ?? picked)) ?? (sessionId ? undefined : recent[0]);
  if (!session) return (
    <Page theme={theme} tone={tones.evergreen} testID="share" back={back} backLabel={recap ? 'Recap' : 'Back'} title="Nothing to show yet">
      <T theme={theme}>After a workout, it will be here if you ever want to show it. It stays yours either way.</T>
    </Page>
  );
  return <Choose {...props} session={session} recent={sessionId ? [] : recent} pick={pick} />;
}

function Choose({ theme, rooms, from, unit, session, recent, pick, recap, done, send, undo, taken, putBack, see, discover, back }: Props & { session: Session; recent: Session[]; pick(id: string): void }) {
  const { inset } = useRoomy();
  const guard = usePressGuard();
  // The tap that opened this page never presses a button on it.
  useState(() => guard.take());
  const [chosen, choose] = useState<string[]>([]);
  const [weights, setWeights] = useState(false);
  const [minutes, setMinutes] = useState(true);
  const [note, setNote] = useState('');
  const home = rooms.find(room => room.group.id === from);
  const tone = tones[(home ?? rooms[0])?.group.tone ?? 'evergreen'];
  const full = useMemo(() => fromSession(session, unit), [session, unit]);
  const shown = useMemo(() => trimmed(full, { weights, minutes }), [full, weights, minutes]);
  const heavy = full.moves.some(move => move.weighted && move.sets.some(set => set.kg > 0));
  const posted = rooms.filter(room => room.messages.some(m => m.author === 'me' && m.from === session.id)).map(room => room.group.id);
  const picks = chosen.filter(id => !posted.includes(id));
  const everywhere = rooms.length > 0 && posted.length === rooms.length;
  const backLabel = recap ? 'Recap' : home?.group.title ?? 'Groups';

  if (done) {
    const sent = rooms.find(room => done.rooms.includes(room.group.id))?.messages.findLast(m => m.author === 'me' && m.from === done.receipt);
    return (
      <Page theme={theme} tone={tone} testID="shared" back={back} backLabel={backLabel} title={`Shared with ${audienceName(rooms, done.rooms)}`} dock={<>
        <Button theme={theme} label={`See it in ${audienceName(rooms, [done.rooms[0]])}`} text="See it in the chat" onPress={() => see(done.rooms[0])} />
        <Button theme={theme} kind="plain" label="Done" onPress={back} />
      </>}>
        <Settle from={20}><WorkoutCard theme={theme} tone={tone} workout={sent?.workout ?? shown} own /></Settle>
        {!!sent?.text && <T theme={theme}>You wrote: {sent.text}</T>}
        <Undo theme={theme} text="Changed your mind?" label="Take it back" undo={() => undo(done.receipt)} />
      </Page>
    );
  }
  const confirm = () => {
    if (!guard.take()) return;
    if (picks.length) send(session, { rooms: picks, weights, minutes, note: note.trim() || undefined }); else back();
  };
  return (
    <Page theme={theme} tone={tone} testID="share" back={back} backLabel={backLabel} title={everywhere ? 'Already shared' : 'Who gets to see it?'} dock={
      <Button theme={theme} testID="share-confirm" icon={picks.length || posted.length ? undefined : 'lock'} label={picks.length ? `Share with ${audienceName(rooms, picks)}` : posted.length ? 'Done' : 'Keep it private'} onPress={confirm} />
    }>
      {!!taken?.length && <Undo theme={theme} text={`Taken back from ${audienceName(rooms, taken)}.`} label="Put it back" spoken={`Put it back in ${audienceName(rooms, taken)}`} undo={() => { if (guard.take()) putBack(); }} />}
      {rooms.length > 0 ? <Audience theme={theme} rooms={rooms} from={from} chosen={picks} choose={choose} posted={posted} takeBack={id => undo(session.id, id)} /> : (
        <Card><T theme={theme}>It is only yours. Groups are there if you ever want to show one.</T><TextLink theme={theme} label="Find a group" onPress={discover} /></Card>
      )}
      {recent.length > 1 && (
        <Section theme={theme} title="Which workout">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -inset }} contentContainerStyle={[styles.recent, { paddingHorizontal: inset }]} accessibilityRole="radiogroup" accessibilityLabel="Which workout">
            {recent.map(item => {
              const on = item.id === session.id;
              return (
                <PressFeedback key={item.id} accessibilityRole="radio" accessibilityLabel={`${item.plan.name}, ${dayOf(item)}`} accessibilityState={{ checked: on }} onPress={() => { if (!on) { setWeights(false); pick(item.id); } }}
                  style={[styles.session, { backgroundColor: on ? theme.ink : c.card }, !on && { boxShadow: look.shadow }]}>
                  <T theme={theme} role="strong" color={on ? c.onDeep : theme.ink}>{item.plan.name}</T>
                  <T theme={theme} role="note" color={on ? c.onDeepSoft : theme.muted}>{dayOf(item)} · {setCount(fromSession(item, unit))} sets</T>
                </PressFeedback>
              );
            })}
          </ScrollView>
        </Section>
      )}
      <Section theme={theme} title={everywhere ? 'What they see' : 'What they would see'}>
        <WorkoutCard key={session.id} theme={theme} tone={tone} workout={shown} own />
        {!everywhere && (
          <Card style={styles.toggles}>
            {!!full.minutes && <Switch theme={theme} label="Time" spoken="Show how long it took" on={minutes} change={setMinutes} />}
            {heavy && <Switch theme={theme} label="Weights" spoken="Show the weights" detail={weights ? 'They see the weight for every set.' : 'They read that you kept them private.'} on={weights} change={setWeights} />}
          </Card>
        )}
        {picks.length > 0 && <Field theme={theme} label="Say something with it, if you like" placeholder="Say something with it, if you like" value={note} change={setNote} multiline max={300} />}
      </Section>
    </Page>
  );
}

const styles = StyleSheet.create({
  recent: { gap: s.x10, paddingVertical: s.x4 },
  session: { minWidth: size.optionWide, borderRadius: r.bubble, paddingHorizontal: s.x16, paddingVertical: s.x10, minHeight: s.x56 },
  toggles: { gap: s.x2, paddingVertical: s.x8 },
});
