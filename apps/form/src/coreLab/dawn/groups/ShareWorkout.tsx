import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Session } from '../../contract';
import { Link, s } from '../../groups/ui';
import { Type } from '../../kit';
import { usePressGuard } from '../../usePressGuard';
import { fromSession, trimmed, type Room, type Unit } from './model';
import type { Common } from './shared';
import { audienceName, ShareAudience } from './ShareAudience';
import { ShareFrame, useSharePage } from './ShareFrame';
import { ShareRecent, ShareStage, ShareToggle, ShareWords } from './ShareParts';
import { ShareSent } from './ShareSent';
import { shareArt as art } from './workout.tokens';
import { WorkoutCard } from './WorkoutCard';

/** An empty `rooms` list means private. That is always where a choice starts. */
export type ShareChoice = { rooms: string[]; weights: boolean; minutes: boolean; note?: string };
export type ShareWorkoutProps = Common & {
  rooms: Room[]; from?: string; unit: Unit; sessions: Session[]; sessionId?: string; recap: boolean;
  done?: { rooms: string[]; receipt: string };
  send(session: Session, choice: ShareChoice): void; undo(receipt: string): void;
  see(roomId: string): void; discover(): void; back(): void;
};

export function ShareWorkout(props: ShareWorkoutProps) {
  const { theme, sessions, sessionId, recap, back } = props;
  const recent = useMemo(() => sessions.filter(session => session.entries.length)
    .sort((a, b) => (b.savedAt ?? b.startedAt) - (a.savedAt ?? a.startedAt)).slice(0, 8), [sessions]);
  const [picked, pick] = useState<string>();
  const session = sessions.find(item => item.id === (sessionId ?? picked)) ?? (sessionId ? undefined : recent[0]);
  if (!session) return (
    <ShareFrame theme={theme} testID="share" back={back} backLabel={recap ? 'Recap' : 'Back'} title="Nothing to show yet" button="Back" onPress={back}>
      <Type theme={theme}>After a workout, it will be here if you ever want to show it. It stays yours either way.</Type>
    </ShareFrame>
  );
  return <Choose key={session.id} {...props} session={session} recent={sessionId ? [] : recent} pick={pick} />;
}

function Choose({ theme, rooms, from, unit, session, recent, pick, recap, done, send, undo, see, discover, back }: ShareWorkoutProps & {
  session: Session; recent: Session[]; pick(id: string): void;
}) {
  const { inset } = useSharePage();
  const guard = usePressGuard();
  const [chosen, choose] = useState<string[]>([]);
  const [weights, setWeights] = useState(false);
  const [minutes, setMinutes] = useState(true);
  const [note, setNote] = useState('');
  const full = useMemo(() => fromSession(session, unit), [session, unit]);
  const shown = useMemo(() => trimmed(full, { weights, minutes }), [full, weights, minutes]);
  const heavy = full.moves.findIndex(move => move.weighted && move.sets.some(set => set.kg > 0));
  const posted = rooms.filter(room => room.messages.some(m => m.author === 'me' && m.from === session.id)).map(room => room.group.id);
  const picks = chosen.filter(id => !posted.includes(id));
  const backLabel = recap ? 'Recap' : from ? rooms.find(room => room.group.id === from)?.group.title ?? 'Back' : 'Groups';

  if (done) {
    const sent = rooms.find(room => done.rooms.includes(room.group.id))?.messages.findLast(m => m.author === 'me' && m.from === done.receipt);
    return <ShareSent theme={theme} rooms={rooms} sent={done.rooms} workout={sent?.workout ?? shown} note={sent?.text} backLabel={backLabel}
      undo={() => undo(done.receipt)} see={see} back={back} />;
  }
  const confirm = () => {
    if (!guard.take()) return;
    if (picks.length) send(session, { rooms: picks, weights, minutes, note: note.trim() || undefined }); else back();
  };
  return (
    <ShareFrame theme={theme} testID="share" back={back} backLabel={backLabel} title={rooms.length ? 'Who would you like to show?' : 'This one is just for you'}
      button={picks.length ? `Share with ${audienceName(rooms, picks)}` : posted.length ? 'Leave it as it is' : 'Keep it private'}
      icon={picks.length || posted.length ? undefined : 'lock'} onPress={confirm}
      note={rooms.length ? 'Only the groups you pick can see it, including people who join later.' : 'It stays in your own history. Nobody else can see it.'}>
      {recent.length > 1 && <ShareRecent theme={theme} sessions={recent} selected={session.id} choose={pick} inset={inset} />}
      <ShareStage theme={theme} rooms={rooms} chosen={picks}>
        <WorkoutCard theme={theme} workout={shown} own preview focus={weights ? heavy : undefined} />
      </ShareStage>
      {rooms.length ? (
        <>
          <ShareAudience theme={theme} rooms={rooms} from={from} chosen={picks} choose={choose} posted={posted} inset={inset} />
          <View style={styles.see}>
            <Type theme={theme} role="strong">What they’ll see</Type>
            <View style={styles.toggles}>
              {!!full.minutes && <ShareToggle theme={theme} label="Time" spoken="Show how long it took" on={minutes} change={setMinutes} />}
              {heavy >= 0 && <ShareToggle theme={theme} label="Weights" spoken="Show the weights" on={weights} change={setWeights} />}
            </View>
            {heavy >= 0 && <Type theme={theme} role="caption" color={theme.muted}>{weights ? 'They’ll see the weight on each set.' : 'Weights stay private.'}</Type>}
            <ShareWords theme={theme} value={note} change={setNote} />
          </View>
        </>
      ) : (
        <View style={s.wrap}><Link theme={theme} label="Find a group" onPress={discover} /></View>
      )}
    </ShareFrame>
  );
}

const styles = StyleSheet.create({
  see: { gap: art.gap },
  toggles: { flexDirection: 'row', flexWrap: 'wrap', gap: art.gap },
});
