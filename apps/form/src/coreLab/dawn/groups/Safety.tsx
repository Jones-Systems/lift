import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { look } from './look.tokens';
import { nameOf, patchMessage, patchReply, reasons, type Reason, type Room } from './model';
import { Button, Card, Initial, Page, styles as p, T, toneOf, useRoomy, type RoomProps } from './parts';

const { s, r, size } = look;

export function Safety({ theme, room, messageId, replyId, done, back }: Omit<RoomProps, 'change'> & {
  messageId: string; replyId?: string; done(room: Room, did: 'flagged' | 'blocked'): void; back(): void;
}) {
  const { width } = useRoomy();
  const [reason, choose] = useState<Reason>();
  const message = room.messages.find(m => m.id === messageId);
  const post = message?.replies.find(item => item.id === replyId) ?? message;
  if (!message || !post) return null;
  const who = nameOf(room, post.author);
  const kind = replyId ? 'reply' : 'message';
  const flag = reason ?? 'Something else';
  const hide = () => done(replyId ? patchReply(room, messageId, replyId, item => ({ ...item, flagged: flag })) : patchMessage(room, messageId, m => ({ ...m, flagged: flag })), 'flagged');
  return (
    <Page theme={theme} tone={toneOf(room)} testID="safety" back={back} backLabel="Chat" title="Hide or block" dock={<>
      <View style={p.pair}>
      <Button theme={theme} fill icon={width < 365 ? undefined : 'eye-off'} label={`Hide this ${kind}`} text="Hide" onPress={hide} />
      <Button theme={theme} fill kind="warn" icon={width < 365 ? undefined : 'ban'} label={`Block ${who}`} onPress={() => done({ ...room, blocked: [...room.blocked, String(post.author)] }, 'blocked')} />
      </View>
      <T theme={theme} role="note" soft style={p.center}>Undo either one right away, or later in Manage.</T>
    </>}>
      <Card style={styles.said}>
        <Initial theme={theme} name={who} />
        <View style={p.fill}><T theme={theme} role="strong">{who}</T><T theme={theme}>{post.text ?? message.workout?.title ?? ''}</T></View>
      </Card>
      <View>
        <T theme={theme} role="head">What is the problem?</T>
        <T theme={theme} role="note" soft>Only if you’d like to say. {who} is not told, and this demo sends no report.</T>
        <View accessibilityRole="radiogroup" accessibilityLabel="What is the problem?" style={styles.reasons}>
          {reasons.map(item => (
            <PressFeedback key={item} kind="row" accessibilityRole="radio" accessibilityLabel={item} accessibilityState={{ checked: reason === item }} onPress={() => choose(reason === item ? undefined : item)} style={styles.reason}>
              <View style={[styles.ring, { borderColor: reason === item ? theme.action : theme.muted }]}>{reason === item && <View style={[styles.dot, { backgroundColor: theme.action }]} />}</View>
              <T theme={theme} role={reason === item ? 'strong' : 'body'} style={p.shrink}>{item}</T>
            </PressFeedback>
          ))}
        </View>
      </View>
      <View style={styles.facts}>
        <T theme={theme}>Hiding takes this {kind} out of your chat.</T>
        <T theme={theme}>Blocking hides everything {who} writes here, and they no longer see you.</T>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  said: { flexDirection: 'row', alignItems: 'flex-start', gap: s.x12 },
  reasons: { paddingTop: s.x6 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: s.x12, minHeight: size.step, paddingVertical: s.x6 },
  ring: { width: s.x24, height: s.x24, borderRadius: r.full, borderWidth: s.x2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: s.x12, height: s.x12, borderRadius: r.full },
  facts: { gap: s.x8 },
});
