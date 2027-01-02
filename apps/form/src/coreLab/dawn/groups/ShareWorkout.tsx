import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Session } from '../../contract';
import { usePressGuard } from '../../usePressGuard';
import { chat } from './chat.tokens';
import { Words } from './lettering';
import { fromSession, trimmed, type Room, type Unit } from './model';
import type { Common } from './shared';
import { audienceName, readersLine, ShareAudience, ShareLand, whole } from './ShareAudience';
import { ShareFrame, useSharePage } from './ShareFrame';
import { ShareOutside, ShareRecent, ShareSees, ShareTaken, ShareToggle } from './ShareParts';
import { ShareSent } from './ShareSent';
import { shareArt as art } from './workout.tokens';
import { PostHeading, WorkoutPost } from './WorkoutPost';

/** Where it goes and what goes with it. Time and weights are left out until someone turns them on. */
export type ShareChoice = { rooms: string[]; weights: boolean; minutes: boolean; note?: string };
/** A half-made choice, kept for the way back from another page. */
export type ShareDraft = Partial<ShareChoice>;
export type ShareWorkoutProps = Common & {
  /** `from` is the crew whose chat this was opened from. That is where it goes unless the person picks another. */
  rooms: Room[]; from?: string; unit: Unit; sessions: Session[]; sessionId?: string; recap: boolean; draft?: ShareDraft;
  done?: { rooms: string[]; receipt: string };
  send(session: Session, choice: ShareChoice): void; undo(receipt: string): void;
  /** The rooms it was just taken back from, and the way to undo that. */
  taken?: string[]; putBack(): void;
  see(roomId: string): void; discover(): void; back(): void;
  /** Makes a picture of this workout for outside Form. */
  outside(session: Session, draft: ShareDraft): void;
};
export const wordsLimit = 240;

export function ShareWorkout(props: ShareWorkoutProps) {
  const { theme, sessions, sessionId, recap, back } = props;
  const recent = useMemo(() => sessions.filter(session => session.entries.length)
    .sort((a, b) => (b.savedAt ?? b.startedAt) - (a.savedAt ?? a.startedAt)).slice(0, 8), [sessions]);
  const [picked, pick] = useState(sessionId);
  const session = sessions.find(item => item.id === (recap ? sessionId : picked)) ?? (recap ? undefined : recent[0]);
  if (!session) return (
    <ShareFrame theme={theme} testID="share" back={back} backLabel={recap ? 'Recap' : 'Back'} title="Nothing to show yet" button="Back" onPress={back}>
      <Words theme={theme}>After a workout, it will be here if you ever want to show it. It stays yours either way.</Words>
    </ShareFrame>
  );
  return <Choose {...props} session={session} recent={recap ? [] : recent} pick={pick} />;
}

/** One order every time: who, which workout, how much of it, and then the post itself just above the field it is written in. */
function Choose({ theme, rooms, from, unit, session, recent, pick, recap, draft, done, send, undo, taken, putBack, see, discover, back, outside }: ShareWorkoutProps & {
  session: Session; recent: Session[]; pick(id: string): void;
}) {
  const { inset, short, narrow } = useSharePage();
  const guard = usePressGuard();
  // The tap that opened this page never presses a button on it.
  useState(() => guard.take());
  const home = rooms.find(room => room.group.id === from);
  const [chosen, setChosen] = useState<string[]>(draft?.rooms ?? (home ? [home.group.id] : []));
  const [picking, setPicking] = useState(!home || (!!draft?.rooms && draft.rooms.join() !== home.group.id));
  const [weights, setWeights] = useState(!!draft?.weights);
  const [minutes, setMinutes] = useState(!!draft?.minutes);
  const [note, setNote] = useState(draft?.note ?? '');
  const [settled, settle] = useState(false);
  const [writing, setWriting] = useState(false);
  const [said, setSaid] = useState(0);
  // A switch was turned: what it did to the post comes into view.
  const [show, turned] = useState(0);
  const post = useRef<View>(null);
  const full = useMemo(() => fromSession(session, unit), [session, unit]);
  const shown = useMemo(() => trimmed(full, { weights, minutes }), [full, weights, minutes]);
  const heavy = full.moves.findIndex(move => move.weighted && move.sets.some(set => set.kg > 0));
  const mine = (room: Room) => room.messages.findLast(m => m.author === 'me' && m.from === session.id);
  const posted = rooms.filter(mine).map(room => room.group.id);
  const picks = chosen.filter(id => !posted.includes(id));
  const goes = rooms.filter(room => picks.includes(room.group.id));
  const backLabel = recap ? 'Recap' : home?.group.title ?? 'Groups';

  if (done) {
    const sent = rooms.find(room => done.rooms.includes(room.group.id))?.messages.findLast(m => m.author === 'me' && m.from === done.receipt);
    return <ShareSent theme={theme} rooms={rooms} from={from} sent={done.rooms} workout={sent?.workout ?? shown} note={sent?.text} backLabel={backLabel}
      undo={() => undo(done.receipt)} see={see} back={back} />;
  }

  const toTaken = !!taken?.length && (
    <ShareTaken theme={theme} from={audienceName(rooms, taken)} gone={settled} putBack={() => { if (guard.take()) putBack(); }} />
  );
  const leave = (place?: string) => (
    <ShareOutside theme={theme} place={place} none={!rooms.length} onPress={() => { if (guard.take()) outside(session, { rooms: chosen, weights, minutes, note }); }} />
  );
  if (!rooms.length) return (
    <ShareFrame theme={theme} testID="share" back={back} backLabel={backLabel} title="You’re not in a crew yet" button="Find a crew" icon="users-round" onPress={discover}>
      <Words theme={theme}>Once you’re in one, you can send this workout to the people there. Until then it stays in your own history.</Words>
      {leave()}
    </ShareFrame>
  );

  // Everywhere it was meant to go already has it: there is nothing to send, only something to look at.
  const there = !picks.length ? rooms.find(room => posted.includes(room.group.id) && (chosen.includes(room.group.id) || posted.length === rooms.length)) : undefined;
  const have = there && mine(there);
  const names = new Set(goes.map(room => room.alias));
  const place = audienceName(rooms, picks);
  const title = there ? `${there.group.title} already has this one` : !picks.length ? 'Pick a crew to send it to' : `This goes to ${place}`;
  const choose = (next: string[]) => { settle(true); setChosen(next); };
  // Another workout starts with its time and weights left out again. The words and the crew stay, in plain sight.
  const swap = (id: string) => { settle(true); setWeights(false); setMinutes(false); pick(id); };
  const confirm = () => {
    if (!guard.take()) return;
    if (there) see(there.group.id); else if (picks.length) send(session, { rooms: picks, weights, minutes, note: note.trim() || undefined });
  };
  const gutter = narrow ? chat.gutter.narrow : chat.gutter.wide;
  const single = !picking && home;
  return (
    <ShareFrame theme={theme} testID="share" back={back} backLabel={backLabel} onPress={confirm}
      header={single && <ShareLand theme={theme} room={home} short={short} />}
      trailing={single && rooms.length > 1 && (
        <PressFeedback accessibilityLabel="Change crew" accessibilityHint="You can pick another one, or more than one." onPress={() => { settle(true); setPicking(true); }} style={styles.change}>
          {!narrow && <Icon name="users-round" size={19} color={theme.action} />}
          <Words theme={theme} role="strong" color={theme.action}>{narrow ? 'Change' : 'Change crew'}</Words>
        </PressFeedback>
      )}
      button={there ? 'See it in the chat' : picks.length ? `Send to ${place}` : 'Send to a crew'} text={!there && picks.length ? `Send to ${audienceName(rooms, picks, whole)}` : undefined} icon={there ? 'message-square' : undefined}
      off={!there && !picks.length ? 'Pick a crew above first, so it has somewhere to go.' : undefined}
      words={there ? undefined : { value: note, change: setNote, label: 'Add a few words, if you like', limit: wordsLimit, focus: setWriting, testID: 'share-words' }}
      sight={{ post, said, show }}>
      <View style={styles.who}>
        {toTaken}
        <Words theme={theme} role="title" style={[styles.headline, short && styles.shorter]}>{title}</Words>
        <Words theme={theme} color={theme.muted}>
          {there ? 'You can take it back from the chat whenever you like. Or pick another workout.' : picks.length ? readersLine(goes) : 'You can pick more than one.'}
        </Words>
      </View>
      {picking && <ShareAudience theme={theme} rooms={rooms} from={from} chosen={picks} choose={choose} posted={posted} />}
      {recent.length > 1 && <ShareRecent theme={theme} sessions={recent} selected={session.id} choose={swap} inset={inset} />}
      {!there && (!!full.minutes || heavy >= 0) && (
        <View style={styles.see}>
          <Words theme={theme} role="strong">Also show</Words>
          <View style={styles.toggles}>
            {!!full.minutes && <ShareToggle theme={theme} label="Time" spoken="Show how long it took" on={minutes} change={on => { setMinutes(on); turned(show + 1); }} />}
            {heavy >= 0 && <ShareToggle theme={theme} label="Weights" spoken="Show the weights" on={weights} change={on => { setWeights(on); turned(show + 1); }} />}
          </View>
          <ShareSees theme={theme} name={names.size === 1 ? [...names][0] : undefined} time={minutes} weights={weights} hasTime={!!full.minutes} hasWeights={heavy >= 0} />
        </View>
      )}
      <View>
        <PostHeading theme={theme}>{there ? 'What they have' : 'How it will look'}</PostHeading>
        <View ref={post} collapsable={false} style={{ marginHorizontal: gutter - inset }}>
          <WorkoutPost key={session.id} theme={theme} who="You" own when={have ? have.when : 'Not sent yet'} workout={have?.workout ?? shown} words={have ? have.text : note.trim() ? note : undefined}
            hint={writing && !have ? 'Your words go here' : undefined} said={setSaid} preview={!have} arriving focus={weights ? heavy : undefined} beat={picks.length} />
        </View>
      </View>
      {leave(place || there?.group.title)}
    </ShareFrame>
  );
}

const styles = StyleSheet.create({
  headline: { fontSize: art.headline, lineHeight: art.headlineLead, letterSpacing: art.headlineTrack },
  shorter: { fontSize: art.barTitle, lineHeight: art.barTitleLead },
  change: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: v3.space.s6, minHeight: v3.size.pt46, minWidth: v3.size.pt46 },
  who: { gap: art.close },
  see: { gap: art.gap },
  toggles: { flexDirection: 'row', flexWrap: 'wrap', gap: art.gap },
});
