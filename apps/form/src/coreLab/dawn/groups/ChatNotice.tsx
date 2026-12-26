import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { chat } from './chat.tokens';
import type { ChatStart } from './index';
import { Words } from './lettering';
import { patchMessage, patchReply, type Room } from './model';
import { Rise } from './motion';

/** One line about what just happened. Anything that went away can be brought back from here. */
export type Notice = {
  text: string;
  undo?: { label: string; done: string; restore(room: Room): Room; /** What to bring into view once it is back. */ see?: { id: string; replyId?: string } };
};

/** What Safety just hid. Undoing it changes only that, so anything written since stays. */
export function hidNotice({ did, who, reply, before }: NonNullable<ChatStart['hid']>, now: Room): Notice {
  if (did === 'blocked') {
    const name = who || 'That person';
    return { text: `${name} is blocked here.`, undo: {
      label: 'Undo', done: `${name} is back.`,
      restore: room => ({ ...room, blocked: room.blocked.filter(other => other !== who || before.blocked.includes(other)) }),
    } };
  }
  const see = hiddenSince(before, now);
  return { text: reply ? 'Reply hidden.' : 'Message hidden.', undo: see && {
    label: 'Undo', done: 'It’s back.', see,
    restore: room => see.replyId ? patchReply(room, see.id, see.replyId, old => ({ ...old, flagged: undefined }))
      : patchMessage(room, see.id, old => ({ ...old, flagged: undefined })),
  } };
}
export function hiddenSince(before: Room, now: Room): { id: string; replyId?: string } | undefined {
  for (const message of now.messages) {
    const old = before.messages.find(item => item.id === message.id);
    if (message.flagged && !old?.flagged) return { id: message.id };
    const reply = message.replies.find(item => item.flagged && !old?.replies.find(other => other.id === item.id)?.flagged);
    if (reply) return { id: message.id, replyId: reply.id };
  }
}

/** The line itself. Without an undo, or with no room for one, it is only spoken. */
export function NoticeLine({ theme, notice, quiet, undo }: { theme: Theme; notice?: Notice; quiet: boolean; undo(): void }) {
  return (
    <View accessibilityLiveRegion="polite" aria-live="polite">
      {notice?.undo && !quiet ? (
        <Rise key={notice.text} distance={30}>
          <View style={s.notice}>
            <Words theme={theme} role="note" color={theme.muted} style={s.shrink}>{notice.text}</Words>
            <PressFeedback accessibilityLabel={notice.undo.label} style={s.put} onPress={undo}>
              <Words theme={theme} role="noteStrong" color={theme.action}>{notice.undo.label}</Words>
            </PressFeedback>
          </View>
        </Rise>
      ) : notice && <Words theme={theme} role="note" style={s.spoken}>{notice.text}</Words>}
    </View>
  );
}

const s = StyleSheet.create({
  notice: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: v3.space.s8 },
  put: { minHeight: v3.size.touchMinimum, justifyContent: 'center', paddingHorizontal: v3.space.s8 },
  shrink: { flexShrink: 1 },
  spoken: { position: 'absolute', width: chat.offscreen, height: chat.offscreen, overflow: 'hidden', opacity: 0 },
});
