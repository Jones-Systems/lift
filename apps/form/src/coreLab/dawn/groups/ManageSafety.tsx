import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { Caption, Link, s } from '../../groups/ui';
import { Type } from '../../kit';
import { crew } from './crew.tokens';
import { door } from './directory.tokens';
import { patchMessage, patchReply, type Author, type Identity, type Reason, type Room } from './model';
import { block, hush, report } from './neighbors';

type Flag = { id: string; author: Author; text: string; why: string; kind: string; undo(): Room };
const shown = { flagged: undefined, hidden: undefined };
const why = (kind: string, { flagged, hidden }: { flagged?: Reason; hidden?: boolean }) => flagged ? `Flagged ${kind} · ${flagged}` : hidden ? `Hidden ${kind}` : undefined;

function putAway(room: Room): Flag[] {
  return room.messages.flatMap(message => [
    ...(why('message', message) ? [{ id: message.id, author: message.author, text: message.text ?? 'A shared workout', why: why('message', message)!,
      kind: 'message', undo: () => patchMessage(room, message.id, m => ({ ...m, ...shown })) }] : []),
    ...message.replies.flatMap(reply => why('reply', reply) ? [{ id: reply.id, author: reply.author, text: reply.text, why: why('reply', reply)!,
      kind: 'reply', undo: () => patchReply(room, message.id, reply.id, r => ({ ...r, ...shown })) }] : []),
  ]);
}

/** Someone, what was decided about them, and the way back. */
function Person({ theme, who, state, undo, press }: { theme: Theme; who: Identity; state: string; undo: string; press(): void }) {
  return (
    <View style={styles.item}>
      <Face who={who} size={door.face.chat} />
      <View style={[s.fill, styles.who]}>
        <Type theme={theme} role="strong">{who}</Type>
        <Type theme={theme} role="caption" color={theme.muted}>{state}</Type>
      </View>
      <Link theme={theme} icon="undo-2" label={undo} onPress={press} />
    </View>
  );
}

/** Everything someone hid, reported or blocked, each with its way back. Still and plain on purpose. */
export function ManageSafety({ theme, room, rooms, change, changeAll }: {
  theme: Theme; room: Room; rooms: Room[]; change(room: Room): void; changeAll(rooms: Room[]): void;
}) {
  return (
    <View style={s.section}>
      <Type theme={theme} role="title">Safety</Type>
      <Caption theme={theme} icon="shield-check">
        Adults only (18+). Keep personal details private. To flag or hide a message, use the three dots on it. To hide, report or block a person, tap their face.
      </Caption>
      {room.blocked.map(who => <Person key={who} theme={theme} who={who} state="Blocked in all your groups" undo={`Unblock ${who}`} press={() => changeAll(block(rooms, who, false))} />)}
      {room.hushed?.filter(who => !room.blocked.includes(who)).map(who => (
        <Person key={who} theme={theme} who={who} state="Messages hidden in all your groups" undo={`Show ${who} again`} press={() => changeAll(hush(rooms, who, false))} />
      ))}
      {(Object.entries(room.reported ?? {}) as [Identity, Reason][]).map(([who, reason]) => (
        <Person key={who} theme={theme} who={who} state={`${reason}. Noted here, not sent`} undo="Take back the note" press={() => changeAll(report(rooms, who))} />
      ))}
      {putAway(room).map(flag => (
        <View key={flag.id} style={styles.item}>
          <View style={[s.fill, styles.quote]}>
            <Type theme={theme} role="caption" color={theme.muted}>{flag.why}</Type>
            <Type theme={theme}>{flag.text}</Type>
          </View>
          <Link theme={theme} icon="undo-2" label={`Show ${flag.author === 'me' ? 'your ' + flag.kind : `${flag.author}’s ${flag.kind}`} again`}
            onPress={() => change(flag.undo())} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: v3.space.s12, backgroundColor: crew.color.sand,
    borderRadius: crew.radius.card, paddingHorizontal: v3.space.s16, paddingVertical: v3.space.s10 },
  who: { minWidth: v3.size.pt120 },
  quote: { minWidth: v3.size.pt164 },
});
