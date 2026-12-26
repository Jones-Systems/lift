import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { Caption, Link, s } from '../../groups/ui';
import { Type } from '../../kit';
import { crew } from './crew.tokens';
import { door } from './directory.tokens';
import { patchMessage, patchReply, type Author, type Reason, type Room } from './model';

type Flag = { id: string; author: Author; text: string; reason: Reason; kind: string; undo(): Room };

function flagged(room: Room): Flag[] {
  return room.messages.flatMap(message => [
    ...(message.flagged ? [{ id: message.id, author: message.author, text: message.text ?? 'A shared workout', reason: message.flagged,
      kind: 'message', undo: () => patchMessage(room, message.id, m => ({ ...m, flagged: undefined })) }] : []),
    ...message.replies.flatMap(reply => reply.flagged ? [{ id: reply.id, author: reply.author, text: reply.text, reason: reply.flagged,
      kind: 'reply', undo: () => patchReply(room, message.id, reply.id, r => ({ ...r, flagged: undefined })) }] : []),
  ]);
}

/** Everything someone hid or blocked, each with its way back. Still and plain on purpose. */
export function ManageSafety({ theme, room, change }: { theme: Theme; room: Room; change(room: Room): void }) {
  const flags = flagged(room);
  return (
    <View style={s.section}>
      <Type theme={theme} role="title">Safety</Type>
      <Caption theme={theme} icon="shield-check">
        Adults only (18+). Keep personal details private. Use the menu on a message or reply to flag it or block someone in this group.
      </Caption>
      {room.blocked.map(name => (
        <View key={name} style={styles.item}>
          <Face who={name} size={door.face.chat} />
          <View style={s.fill}>
            <Type theme={theme} role="strong">{name}</Type>
            <Type theme={theme} role="caption" color={theme.muted}>Blocked here</Type>
          </View>
          <Link theme={theme} icon="undo-2" label={`Unblock ${name}`}
            onPress={() => change({ ...room, blocked: room.blocked.filter(who => who !== name) })} />
        </View>
      ))}
      {flags.map(flag => (
        <View key={flag.id} style={styles.item}>
          <View style={[s.fill, styles.quote]}>
            <Type theme={theme} role="caption" color={theme.muted}>Flagged {flag.kind} · {flag.reason}</Type>
            <Type theme={theme}>{flag.text}</Type>
          </View>
          <Link theme={theme} icon="undo-2" label={`Undo flag for ${flag.author === 'me' ? 'your ' + flag.kind : flag.author}`}
            onPress={() => change(flag.undo())} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: v3.space.s12, backgroundColor: crew.color.sand,
    borderRadius: crew.radius.card, paddingHorizontal: v3.space.s16, paddingVertical: v3.space.s10 },
  quote: { minWidth: v3.size.pt164 },
});
