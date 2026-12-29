import { useState } from 'react';
import { View } from 'react-native';
import type { Theme } from '../contract';
import { AliasPicker } from './Directory';
import { reasons, type PeerPost, type Room } from './model';
import { Caption, Heading, Link, Note, Option, Page, RadioList, s } from './ui';
import { Action, Type } from './words';

type Props = { theme: Theme; room: Room; change(room: Room): void; back(): void };

export function Manage({ theme, room, change, back, leave }: Props & { leave(): void }) {
  const [alias, choose] = useState(room.alias);
  const [listed, setListed] = useState(room.listed);
  const [muted, setMuted] = useState(room.muted);
  const [leaving, setLeaving] = useState(false);
  const flags = room.posts.filter(post => post.flagged);
  if (leaving) return (
    <Page theme={theme} back={() => setLeaving(false)} testID="groups-leave">
      <Heading theme={theme} title={`Leave ${room.group.title}?`}
        detail="Your posts, replies, cheers and group settings will be cleared from this demo. Your workouts stay put." />
      <Action theme={theme} label="Leave group" onPress={leave} testID="groups-confirm-leave" />
      <Action theme={theme} label="Stay in group" kind="outline" onPress={() => setLeaving(false)} />
    </Page>
  );
  return (
    <Page theme={theme} back={back} testID="groups-manage">
      <Heading theme={theme} title="Manage group" detail={room.group.title} />
      <AliasPicker theme={theme} alias={alias} listed={listed} choose={choose} toggle={() => setListed(!listed)} />
      <Caption theme={theme}>Changing your alias also updates earlier posts and replies here.</Caption>
      <Option theme={theme} label="Mute group" detail="Keep updates from this group off Today."
        selected={muted} checkBox onPress={() => setMuted(!muted)} />
      <Action theme={theme} label="Save changes" onPress={() => {
        change({ ...room, alias, listed, muted });
        back();
      }} />
      <View style={s.section}>
        <Type theme={theme} role="title">Safety</Type>
        <Caption theme={theme} icon="shield-check">
          Adults only (18+). Keep personal details private. Use the menu on a post to flag it or block an alias in this group.
        </Caption>
        {room.blocked.map(name => (
          <Link key={name} theme={theme} icon="undo-2" label={`Unblock ${name}`}
            onPress={() => change({ ...room, blocked: room.blocked.filter(alias => alias !== name) })} />
        ))}
        {flags.map(post => (
          <View key={post.id} style={s.close}>
            <Caption theme={theme}>Flagged · {post.flagged}</Caption>
            <Link theme={theme} icon="undo-2" label={`Undo flag for ${post.author}`}
              onPress={() => change({ ...room, posts: room.posts.map(p => p.id === post.id ? { ...p, flagged: undefined } : p) })} />
          </View>
        ))}
      </View>
      <Action theme={theme} kind="outline" label="Leave group" onPress={() => setLeaving(true)} />
    </Page>
  );
}

export function Safety({ theme, room, post, change, back }: Props & { post: PeerPost }) {
  const [reason, select] = useState<typeof reasons[number]>(reasons[0]);
  const author = post.author;
  return (
    <Page theme={theme} back={back} testID="groups-safety">
      <Heading theme={theme} title="Safety options" />
      <Note theme={theme} who={author} text={post.text} />
      <View style={s.section}>
        <Type theme={theme} role="strong">Why flag this post?</Type>
        <RadioList theme={theme} label="Why flag this post?" options={reasons} selected={reason} choose={select} />
      </View>
      <Caption theme={theme} icon="flag">A flag hides this post locally. No report is sent. You can undo either choice in Manage.</Caption>
      <Action theme={theme} label="Flag and hide post" onPress={() => {
        change({ ...room, posts: room.posts.map(p => p.id === post.id ? { ...p, flagged: reason } : p) });
        back();
      }} />
      <Caption theme={theme} icon="ban">Blocking hides {author} and their posts from you in this group.</Caption>
      <Action theme={theme} label={`Block ${author}`} kind="outline" onPress={() => {
        change({ ...room, blocked: [...room.blocked, author] });
        back();
      }} />
    </Page>
  );
}
