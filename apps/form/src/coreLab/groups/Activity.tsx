import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../../features/shared/icons';
import { Entrance, PressFeedback } from '../../features/shared/motionPrimitives';
import type { Theme } from '../contract';
import { CheckInBar } from '../pace/groupViews';
import { roomy, useTypeScale } from '../pace/shared';
import { addPost, checkIns, goal, notes, replies, visiblePosts, type PeerPost, type Room } from './model';
import { audience, Caption, Confirmation, Heading, Link, Note, Page, RadioList, ReplyChoices, s } from './ui';
import { Action, said, Type } from './words';

type Props = { theme: Theme; room: Room; change(room: Room): void };

export function CheckIn({ theme, room, change, back }: Props & { back(): void }) {
  const [text, choose] = useState<typeof notes[number]>(notes[0]);
  return (
    <Page theme={theme} back={back} backLabel="Cancel" testID="groups-check-in">
      <Heading theme={theme} title="Check in" detail="A few words are enough." />
      <RadioList theme={theme} label="Check-in message" options={notes} selected={text} choose={choose} />
      <Caption theme={theme} icon="lock">{audience(room, 'check-in')}</Caption>
      <Action theme={theme} label="Post check-in" testID="groups-post" onPress={() => {
        change(addPost(room, { author: 'me', kind: 'check-in', text }));
      }} />
    </Page>
  );
}

function Response({ theme, label, hint, icon, onPress, selected, expanded }: {
  theme: Theme; label?: string; hint: string; icon: IconName; onPress(): void; selected?: boolean; expanded?: boolean;
}) {
  const symbol = <Icon name={icon} color={theme.action} size={18} />;
  return (
    <PressFeedback accessibilityLabel={said(theme, hint)} onPress={onPress}
      accessibilityState={{ selected: Platform.OS === 'web' ? undefined : selected, expanded }}
      {...(Platform.OS === 'web' && selected !== undefined && { 'aria-pressed': selected })}
      style={[styles.response, roomy(theme), selected && { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
      {selected ? <Entrance distance={5}>{symbol}</Entrance> : symbol}
      {label && <Type theme={theme} role="caption" color={theme.action}
        style={[s.shrink, { fontFamily: theme.bold }]}>{label}</Type>}
    </PressFeedback>
  );
}

function Conversation({ theme, room, post, update, safety, writing, setWriting }: {
  theme: Theme; room: Room; post: PeerPost;
  update(post: PeerPost): void; safety(): void; writing: boolean; setWriting(open: boolean): void;
}) {
  const hearts = post.hearts + Number(!!post.cheered);
  const cheerLabel = post.cheered ? 'Undo cheer' : 'Cheer';
  const replyLabel = writing ? 'Cancel' : post.reply ? 'Undo reply' : 'Reply';
  // Pace takes a reply back right beside it. The other designs do it in the row of responses.
  const beside = theme.id === 'pace' && !!post.reply;
  const large = useTypeScale(theme) > 1.3;
  return (
    <View style={s.close}>
      <Note theme={theme} who={post.author} text={post.text} />
      {post.reply && <View style={[styles.reply, { backgroundColor: theme.soft, borderRadius: theme.radius }, beside && styles.replied, beside && large && styles.under]}>
        <View style={[s.close, beside && !large && s.fill]}>
          <Type theme={theme} role="caption" style={{ fontFamily: theme.bold }}>{room.alias} (you)</Type>
          <Type theme={theme}>{post.reply}</Type>
        </View>
        {beside && <Response theme={theme} icon="undo-2" label="Undo" hint={`Undo reply to ${post.author}`} onPress={() => update({ ...post, reply: undefined })} />}
      </View>}
      <View style={[styles.responses, theme.id === 'pace' && styles.beneath]}>
        <Response theme={theme} icon="heart" selected={!!post.cheered}
          label={hearts ? `${cheerLabel} · ${hearts}` : cheerLabel}
          hint={`${cheerLabel} for ${post.author}. ${hearts} ${hearts === 1 ? 'cheer' : 'cheers'}.`}
          onPress={() => update({ ...post, cheered: !post.cheered })} />
        {!beside && <Response theme={theme} icon={post.reply ? 'undo-2' : 'message-circle'} label={replyLabel}
          expanded={post.reply ? undefined : writing}
          hint={`${writing ? 'Cancel reply' : replyLabel} to ${post.author}`} onPress={() => {
            if (post.reply) update({ ...post, reply: undefined });
            else setWriting(!writing);
          }} />}
        <Response theme={theme} icon="ellipsis" hint={`Safety options for ${post.author}. Flag or block.`} onPress={safety} />
      </View>
      {writing && (
        <ReplyChoices theme={theme} prompt={`Choose a reply to post to ${post.author}. ${audience(room, 'reply')}`}>
          {replies.map(reply => (
            <PressFeedback key={reply} accessibilityLabel={said(theme, `Post reply. ${reply}`)}
              onPress={() => { update({ ...post, reply }); setWriting(false); }}
              style={[styles.quickReply, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
              <Type theme={theme} color={theme.action} style={s.shrink}>{reply}</Type>
              <Icon name="send" size={18} color={theme.action} />
            </PressFeedback>
          ))}
        </ReplyChoices>
      )}
    </View>
  );
}

export function Activity({ theme, room, sharedWinId, change, compose, invite, safety }: Props & {
  sharedWinId?: number; compose(): void; invite(): void; safety(post: PeerPost): void;
}) {
  const posts = visiblePosts(room);
  const [replyingTo, replyTo] = useState<number>();
  const latest = posts[0];
  const shared = posts.find(post => post.id === sharedWinId);
  const feed = shared && shared !== latest ? [shared, ...posts.filter(post => post !== shared)] : posts;
  const count = latest?.author === 'me' && latest.kind === 'check-in' ? checkIns(room) : 0;
  return (
    <View>
      <View style={s.section}>
        {!room.roster.length && (
          <>
            <Type theme={theme} role="title">You’re the first one here</Type>
            <Type theme={theme}>Try an invite or leave a hello for later. New members can read earlier posts.</Type>
            <Action theme={theme} kind="outline" label="Invite a sample member" onPress={invite} />
          </>
        )}
        {room.roster.length > 0 && posts.length === 0 &&
          <Type theme={theme}>No posts to show. You can check in or review flags and blocks in Manage.</Type>}
        {count > 0 && <Confirmation theme={theme} message={count === goal
          ? 'Your hello made five! The group reached its goal.'
          : count < goal ? `Thanks for checking in! Together you’re at ${count} of ${goal}.`
          : 'Thanks for keeping the conversation going!'} />}
        {theme.id === 'pace' ? <CheckInBar room={room} compose={compose} /> : <Action theme={theme} label="Check in" onPress={compose} testID="groups-compose" />}
      </View>
      {feed.map(post => (
        <View key={post.id} style={[styles.post, { borderBottomColor: theme.line, borderBottomWidth: v3.stroke.line }, theme.id === 'pace' && styles.open]}>
          {post === shared && <Caption theme={theme} icon="circle-check">Your shared win</Caption>}
          {post.author === 'me' ? (
            <Note theme={theme} who={room.alias} text={post.text} own extra={
              <View style={s.wrap}>
                <Link theme={theme} label={post.kind === 'win' ? 'Undo share' : 'Undo check-in'} icon="undo-2"
                  onPress={() => change({ ...room, posts: room.posts.filter(p => p.id !== post.id) })} />
              </View>
            } />
          ) : (
            <Conversation theme={theme} room={room} post={post} safety={() => safety(post)}
              writing={replyingTo === post.id} setWriting={open => replyTo(open ? post.id : undefined)}
              update={next => change({ ...room, posts: room.posts.map(p => p.id === next.id ? next : p) })} />
          )}
        </View>
      ))}
      {room.roster.length > 0 && <View style={{ paddingTop: v3.space.s16 }}>
        <Caption theme={theme} icon="shield-check">Members can read earlier posts and replies when they join. Use a post’s menu to flag it or block an alias.</Caption>
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  post: { paddingTop: v3.space.s20, paddingBottom: v3.space.s12, gap: v3.space.s8 },
  open: { borderBottomWidth: 0, paddingBottom: 0, gap: v3.space.s4 },
  // The replies line up with the words they belong to.
  beneath: { marginTop: 0, marginLeft: v3.size.pt48, justifyContent: 'flex-start', columnGap: v3.space.s8 },
  response: { minHeight: v3.size.touchMinimum, minWidth: v3.size.touchMinimum, maxWidth: '100%', flexDirection: 'row', gap: v3.space.s6,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: v3.space.s8 },
  replied: { flexDirection: 'row', alignItems: 'center', marginLeft: v3.size.pt55, paddingVertical: v3.space.s8, paddingRight: v3.space.s4 },
  under: { flexDirection: 'column', alignItems: 'flex-start', marginLeft: 0 },
  reply: { gap: v3.space.s4, padding: v3.space.s12, marginLeft: v3.space.s32, marginVertical: v3.space.s4 },
  responses: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginTop: v3.space.s4 },
  quickReply: { minHeight: v3.size.pt52, padding: v3.space.s12, gap: v3.space.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
