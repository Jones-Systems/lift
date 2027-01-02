import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { choiceProps } from '../../groups/choices';
import { Caption, Heading, s } from '../../groups/ui';
import { Action, Tick, Type } from '../../kit';
import { crew } from './crew.tokens';
import { door } from './directory.tokens';
import { Frame, useRoom } from './DirectoryFrame';
import { Words } from './lettering';
import { patchMessage, patchReply, reasons, type Identity, type Reason, type Room } from './model';
import type { RoomProps } from './shared';

export function Reasons({ theme, selected, choose, label }: { theme: Theme; selected?: Reason; choose(reason: Reason): void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.reasons, { backgroundColor: theme.card }]}>
      {reasons.map((reason, i) => {
        const on = reason === selected;
        return (
          <PressFeedback key={reason} kind="row" accessibilityLabel={reason} {...choiceProps('radio', on, () => choose(reason))}
            // With nothing chosen yet, the first one is where the keyboard enters.
            {...(Platform.OS === 'web' && !selected && i === 0 ? { tabIndex: 0 as const } : {})}
            style={[styles.reason, on && { backgroundColor: theme.soft }]}>
            <Tick theme={theme} checked={on} />
            <Words theme={theme} role={on ? 'strong' : 'body'} style={[s.shrink, styles.word]}>{reason}</Words>
          </PressFeedback>
        );
      })}
    </View>
  );
}

/** One message: flag it, or just put it out of sight. Anything about the person is on their own page, one line away. */
export function Safety({ theme, room, messageId, replyId, done, back, person }: Omit<RoomProps, 'change'> & { messageId: string; replyId?: string; back(): void;
  /** The chat says what happened and offers to undo it. */
  done(next: Room, did: 'flagged' | 'hidden'): void; person(who: Identity): void }) {
  const { large, narrow } = useRoom();
  const tight = narrow && !large;
  const [reason, choose] = useState<Reason>();
  const message = room.messages.find(m => m.id === messageId);
  const reply = replyId ? message?.replies.find(r => r.id === replyId) : undefined;
  const post = replyId ? reply : message;
  const author = post?.author;
  const workout = !replyId ? message?.workout : undefined;
  const kind = replyId ? 'reply' : 'message';
  if (!post || !author || author === 'me') return (
    <Frame theme={theme} back={back} testID="groups-safety">
      <Heading theme={theme} title="Flag or hide" detail={author === 'me' ? 'This one is yours. You can remove it from the chat.' : `This ${kind} is no longer in the chat.`} />
    </Frame>
  );
  const put = (mark: { flagged: Reason } | { hidden: true }) =>
    done(replyId ? patchReply(room, messageId, replyId, r => ({ ...r, ...mark })) : patchMessage(room, messageId, m => ({ ...m, ...mark })), 'hidden' in mark ? 'hidden' : 'flagged');
  const question = 'What’s wrong with it?';
  return (
    <Frame theme={theme} back={back} testID="groups-safety" dock={<>
      <Type theme={theme} role="caption" color={theme.muted} style={styles.center}>Both hide it on this device. No report is sent.</Type>
      <View style={[styles.dock, large && styles.stacked]}>
        <Action theme={theme} fill={!large} kind="tonal" icon={tight ? undefined : 'eye-off'} label={`Just hide ${kind}`} text="Just hide it" onPress={() => put({ hidden: true })} />
        <Action theme={theme} fill={!large} icon={tight ? undefined : 'flag'} label={`Flag and hide ${kind}`} text="Flag it" onPress={() => put({ flagged: reason ?? 'Something else' })} />
      </View>
    </>}>
      <Heading theme={theme} title={`This ${kind}`} />
      <View style={styles.said}>
        <Face who={author} size={crew.size.face} />
        <View style={[styles.bubble, { backgroundColor: crew.color.sand }]}>
          <Type theme={theme} role="strong">{author}</Type>
          {post.text && <Type theme={theme}>{post.text}</Type>}
          {workout && <Type theme={theme} role="caption" color={theme.muted}>Shared a workout: {workout.title}</Type>}
        </View>
      </View>
      <View style={s.section}>
        <View>
          <Type theme={theme} role="strong">{question}</Type>
          <Type theme={theme} role="caption" color={theme.muted}>Only if you’d like to say.</Type>
        </View>
        <Reasons theme={theme} selected={reason} choose={choose} label={question} />
      </View>
      <PressFeedback kind="row" accessibilityLabel={`Is it about ${author}, not this ${kind}? Hide, report or block on their page.`} onPress={() => person(author)} style={styles.person}>
        <View style={s.fill}>
          <Words theme={theme}>Is it about {author}, not this {kind}?</Words>
          <Words theme={theme} role="noteStrong" color={theme.action}>Hide, report or block on their page</Words>
        </View>
        <Icon name="chevron-right" size={21} color={theme.action} />
      </PressFeedback>
      <Caption theme={theme} icon="undo-2">You can undo this right after, or later in Manage.</Caption>
    </Frame>
  );
}

const styles = StyleSheet.create({
  said: { flexDirection: 'row', alignItems: 'flex-start', gap: v3.space.s10 },
  bubble: { flexShrink: 1, borderRadius: crew.radius.bubble, borderTopLeftRadius: crew.radius.tail, paddingHorizontal: v3.space.s16, paddingVertical: v3.space.s10, gap: v3.space.s2 },
  reasons: { borderRadius: crew.radius.card, padding: v3.space.s6, gap: v3.space.s2 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, minHeight: v3.size.pt48, borderRadius: door.reason, paddingHorizontal: v3.space.s12, paddingVertical: v3.space.s6 },
  // The same size chosen or not, so nothing moves when the choice does.
  word: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt23 },
  center: { textAlign: 'center' },
  dock: { flexDirection: 'row', gap: v3.space.s10 },
  stacked: { flexDirection: 'column-reverse' },
  person: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, minHeight: v3.size.pt56 },
});
