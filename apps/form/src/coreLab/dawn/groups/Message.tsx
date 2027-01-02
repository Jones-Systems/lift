import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon, type IconName } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { chat } from './chat.tokens';
import { crew } from './crew.tokens';
import { Words } from './lettering';
import { headOf } from './ChatScroll';
import { Bubble, Halo, Lifted } from './MessageBubble';
import { Cheer, Received } from './MessageCheer';
import { nameOf, visibleReplies, type Message, type Room } from './model';
import { Rise } from './motion';
import { ReplyThread } from './ReplyThread';
import { Byline, WorkoutPost } from './WorkoutPost';

export type MessageActions = {
  cheer(id: string, replyId?: string): void;
  reply(id: string): void;
  safety(id: string, replyId?: string): void;
  takeBack(id: string, replyId?: string): void;
  setOpen(id: string, open: boolean): void;
  register(id: string, node: View | null): void;
};

function Quiet({ theme, label, text, icon, onPress }: { theme: Theme; label: string; text?: string; icon?: IconName; onPress(): void }) {
  return (
    <PressFeedback accessibilityLabel={label} onPress={onPress} style={s.action}>
      {icon && <Icon name={icon} size={19} color={text ? theme.action : theme.muted} />}
      {text && <Words theme={theme} role="noteStrong" color={theme.action}>{text}</Words>}
    </PressFeedback>
  );
}

/** One person's message with everything that belongs to it: the workout, the cheers and the thread under it. */
export function MessageItem({ theme, room, message, narrow, columnWidth, settle, brief, answering, canReply, open, workoutOpen, arrived, arrivedReply, actions }: {
  theme: Theme; room: Room; message: Message; narrow: boolean; columnWidth: number;
  /** Place in the short wave that plays as the chat opens. */
  settle: number;
  /** Hardly any height is left, so what was said has to be seen before who said it. */
  brief: boolean;
  answering: boolean; canReply: boolean; open: boolean; workoutOpen: boolean; arrived: boolean; arrivedReply?: string; actions: MessageActions;
}) {
  const { id, text, workout } = message;
  const own = message.author === 'me';
  const who = nameOf(room, message.author);
  const replies = visibleReplies(room, message);
  const head = (node: View | null) => actions.register(headOf(id), node);
  // With hardly any height left, what was said is what has to stay in sight, not who said it.
  const inner = (node: ReactNode) => <View ref={brief ? head : undefined} collapsable={false}>{node}</View>;
  const said = workout ? (
    <WorkoutPost theme={theme} who={who} when={message.when} own={own} words={text} workout={workout} open={workoutOpen} arriving={arrived}
      around={card => inner(<Lifted active={answering} radius={crew.radius.card}><Halo active={arrived} radius={crew.radius.card} />{card}</Lifted>)} />
  ) : (
    <>
      <Byline theme={theme} who={who} when={message.when} own={own} />
      {inner(<Lifted active={answering} side={own ? 'right' : 'left'}><Halo active={arrived} />{!!text && <Bubble theme={theme} own={own} text={text} />}</Lifted>)}
    </>
  );
  return (
    <View ref={node => actions.register(id, node)} collapsable={false} style={s.message}>
      <Rise index={settle} distance={arrived ? 72 : 22}>
        <View style={s.row}>
          {!own && (
            <View style={s.gutter}>
              <Face who={who} size={crew.size.face} />
              {replies.length > 0 && <View style={s.thread} />}
            </View>
          )}
          <View style={s.column}>
            <View ref={brief ? undefined : head} collapsable={false}>{said}</View>
            <View style={[s.actions, own && s.ownActions]}>
              {own ? (
                <>
                  <Received theme={theme} room={room} item={message} />
                  {canReply && replies.length > 0 && <Quiet theme={theme} label="Reply in your thread" text="Reply" icon="message-circle" onPress={() => actions.reply(id)} />}
                  <Quiet theme={theme} label={workout ? 'Take back your shared workout' : 'Take back your message'} text="Take it back" icon="undo-2" onPress={() => actions.takeBack(id)} />
                </>
              ) : (
                <>
                  <Cheer theme={theme} room={room} item={message} author={who} wordy={!narrow} toggle={() => actions.cheer(id)} />
                  {canReply && <Quiet theme={theme} label={`Reply to ${who}`} text="Reply" icon={narrow ? undefined : 'message-circle'} onPress={() => actions.reply(id)} />}
                  <Quiet theme={theme} label={`Safety options for ${who}. Flag or block.`} icon="ellipsis" onPress={() => actions.safety(id)} />
                </>
              )}
            </View>
          </View>
        </View>
        <ReplyThread theme={theme} room={room} replies={replies} author={own ? 'you' : who} narrow={narrow} open={open} arrived={arrivedReply}
          setOpen={next => actions.setOpen(id, next)} register={actions.register} columnWidth={columnWidth} cheer={replyId => actions.cheer(id, replyId)}
          safety={replyId => actions.safety(id, replyId)} takeBack={replyId => actions.takeBack(id, replyId)} />
      </Rise>
    </View>
  );
}

const s = StyleSheet.create({
  message: { paddingBottom: chat.gap.afterMessage },
  row: { flexDirection: 'row', gap: chat.gap.faceToBubble },
  gutter: { width: crew.size.face, alignItems: 'flex-start' },
  // Starts below the face and carries on into the first reply.
  thread: { flex: 1, width: chat.thread.width, marginTop: v3.space.s6, marginLeft: chat.thread.axis, backgroundColor: chat.thread.line, borderRadius: chat.thread.width },
  column: { flex: 1, minWidth: 0 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginLeft: -v3.space.s4 },
  ownActions: { justifyContent: 'flex-end', marginLeft: 0, marginRight: -v3.space.s4 },
  action: { minHeight: v3.size.touchMinimum, minWidth: v3.size.touchMinimum, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: v3.space.s6, paddingHorizontal: v3.space.s8 },
});
