import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Session } from '../../contract';
import { Link, s } from '../../groups/ui';
import { usePressGuard } from '../../usePressGuard';
import { Words } from './lettering';
import { fromSession, trimmed, type Room, type Unit } from './model';
import type { Common } from './shared';
import { audienceName, ShareAudience } from './ShareAudience';
import { ShareFrame, useSharePage } from './ShareFrame';
import { ShareRecent, ShareSeen, ShareTaken, ShareToggle, ShareWords } from './ShareParts';
import { ShareSent } from './ShareSent';
import { shareArt as art } from './workout.tokens';
import { WorkoutCard } from './WorkoutCard';

/** An empty `rooms` list means private. That is always where a choice starts. */
export type ShareChoice = { rooms: string[]; weights: boolean; minutes: boolean; note?: string };
export type ShareWorkoutProps = Common & {
  rooms: Room[]; from?: string; unit: Unit; sessions: Session[]; sessionId?: string; recap: boolean;
  done?: { rooms: string[]; receipt: string };
  send(session: Session, choice: ShareChoice): void; undo(receipt: string): void;
  /** The rooms it was just taken back from, and the way to undo that. */
  taken?: string[]; putBack(): void;
  see(roomId: string): void; discover(): void; back(): void;
  /** Makes a picture of this workout for outside Form. */
  outside(session: Session): void;
};

export function ShareWorkout(props: ShareWorkoutProps) {
  const { theme, sessions, sessionId, recap, back } = props;
  const recent = useMemo(() => sessions.filter(session => session.entries.length)
    .sort((a, b) => (b.savedAt ?? b.startedAt) - (a.savedAt ?? a.startedAt)).slice(0, 8), [sessions]);
  const [picked, pick] = useState<string>();
  const session = sessions.find(item => item.id === (sessionId ?? picked)) ?? (sessionId ? undefined : recent[0]);
  if (!session) return (
    <ShareFrame theme={theme} testID="share" back={back} backLabel={recap ? 'Recap' : 'Back'} title="Nothing to show yet" button="Back" onPress={back}>
      <Words theme={theme}>After a workout, it will be here if you ever want to show it. It stays yours either way.</Words>
    </ShareFrame>
  );
  return <Choose {...props} session={session} recent={sessionId ? [] : recent} pick={pick} />;
}

/** One order every time: who, then which workout, then exactly what they would see. */
function Choose({ theme, rooms, from, unit, session, recent, pick, recap, done, send, undo, taken, putBack, see, discover, back }: ShareWorkoutProps & {
  session: Session; recent: Session[]; pick(id: string): void;
}) {
  const { inset, short, height } = useSharePage();
  const guard = usePressGuard();
  // The tap that opened this page never presses a button on it.
  useState(() => guard.take());
  const [chosen, setChosen] = useState<string[]>([]);
  const [weights, setWeights] = useState(false);
  const [minutes, setMinutes] = useState(true);
  const [note, setNote] = useState('');
  const [settled, settle] = useState(false);
  const full = useMemo(() => fromSession(session, unit), [session, unit]);
  const shown = useMemo(() => trimmed(full, { weights, minutes }), [full, weights, minutes]);
  const heavy = full.moves.findIndex(move => move.weighted && move.sets.some(set => set.kg > 0));
  const posted = rooms.filter(room => room.messages.some(m => m.author === 'me' && m.from === session.id)).map(room => room.group.id);
  const picks = chosen.filter(id => !posted.includes(id));
  const backLabel = recap ? 'Recap' : from ? rooms.find(room => room.group.id === from)?.group.title ?? 'Back' : 'Groups';

  if (done) {
    const sent = rooms.find(room => done.rooms.includes(room.group.id))?.messages.findLast(m => m.author === 'me' && m.from === done.receipt);
    return <ShareSent theme={theme} rooms={rooms} from={from} sent={done.rooms} workout={sent?.workout ?? shown} note={sent?.text} backLabel={backLabel}
      undo={() => undo(done.receipt)} see={see} back={back} />;
  }
  const everywhere = rooms.length > 0 && posted.length === rooms.length;
  const there = everywhere ? rooms[0].messages.findLast(m => m.author === 'me' && m.from === session.id)?.workout : undefined;
  const title = !rooms.length ? 'This one is just for you' : everywhere ? 'Your groups have this one' : posted.length ? 'Who else gets to see it?' : 'Who gets to see it?';
  const choose = (next: string[]) => { settle(true); setChosen(next); };
  // Another workout starts with its weights private again. The groups stay as they were, in plain sight above it.
  const swap = (id: string) => { settle(true); setWeights(false); pick(id); };
  const confirm = () => {
    if (!guard.take()) return;
    if (picks.length) send(session, { rooms: picks, weights, minutes, note: note.trim() || undefined }); else back();
  };
  return (
    <ShareFrame theme={theme} testID="share" back={back} backLabel={backLabel}
      button={picks.length ? `Share with ${audienceName(rooms, picks)}` : posted.length ? 'Leave it as it is' : 'Keep it private'}
      icon={picks.length || posted.length ? undefined : 'lock'} onPress={confirm}
      note={everywhere ? 'You can take it back from the chat whenever you like.' : !rooms.length ? 'It stays in your own history. Nobody else can see it.'
        : short && !picks.length ? undefined : 'Only the groups you pick can see it, including people who join later.'}>
      <View>
        {!!taken?.length && <ShareTaken theme={theme} from={taken.length === 2 ? 'both groups' : audienceName(rooms, taken)} gone={settled}
          putBack={() => { if (guard.take()) putBack(); }} />}
        <Words theme={theme} role="title" style={styles.headline}>{title}</Words>
      </View>
      {rooms.length > 0 && <ShareAudience theme={theme} rooms={rooms} from={from} chosen={picks} choose={choose} posted={posted} inset={inset} />}
      {recent.length > 1 && <ShareRecent theme={theme} sessions={recent} selected={session.id} choose={swap} inset={inset} />}
      <View>
        <WorkoutCard key={session.id} theme={theme} workout={there ?? shown} own preview={!there} arriving focus={weights ? heavy : undefined} beat={picks.length}
          sky={short ? art.sky.short : height < 780 ? art.sky.middle : art.sky.tall} />
        <ShareSeen theme={theme} words={there && 'This is what they see'} />
      </View>
      {!rooms.length ? <View style={s.wrap}><Link theme={theme} label="Find a group" onPress={discover} /></View> : !everywhere && (
        <View style={styles.see}>
          <Words theme={theme} role="strong">What they’ll see</Words>
          <View style={styles.toggles}>
            {!!full.minutes && <ShareToggle theme={theme} label="Time" spoken="Show how long it took" on={minutes} change={setMinutes} />}
            {heavy >= 0 && <ShareToggle theme={theme} label="Weights" spoken="Show the weights" on={weights} change={setWeights} />}
          </View>
          {heavy >= 0 && <Words theme={theme} role="note" color={theme.muted}>{weights ? 'They’ll see the weight on each set.' : 'Weights stay private.'}</Words>}
          <ShareWords theme={theme} value={note} change={setNote} />
        </View>
      )}
    </ShareFrame>
  );
}

const styles = StyleSheet.create({
  headline: { fontSize: art.headline, lineHeight: art.headlineLead, letterSpacing: art.headlineTrack },
  see: { gap: art.gap },
  toggles: { flexDirection: 'row', flexWrap: 'wrap', gap: art.gap },
});
