import { tokens as v3 } from '../../features/shared/editions.tokens';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { Entrance } from '../../features/shared/motionPrimitives';
import type { ScreenProps } from '../contract';
import { usePressGuard } from '../usePressGuard';
import { knownAs } from '../pace/groupViews';
import { Print } from './art';
import { Directory } from './Directory';
import { addPost, availableGroups, wins, type Post, type Room } from './model';
import { GroupRoom } from './Room';
import { audience, Caption, Confirmation, Entry, Heading, Link, Note, Page, RadioList, s, softList } from './ui';
import { Action, Type } from './words';

type Props = ScreenProps & {
  rooms: Room[]; shared: ReadonlyMap<string, Post>;
  change(room: Room, winId?: number): void; leave(room: Room): void;
};
type Step = 'discover' | 'choose' | 'write' | 'review' | 'activity' | { sentId: number };

// A recap is only an entry point. The composer has no access to session data.
export function Share({ design, reduced, rooms, shared, change, leave, back }: Props) {
  const { theme } = design;
  const [step, setStep] = useState<Step>('choose');
  const [welcome, setWelcome] = useState<string>();
  const [destination, select] = useState<string>();
  const [text, setText] = useState<typeof wins[number]>(wins[0]);
  const confirmed = useRef(false);
  const guard = usePressGuard();
  const room = rooms.find(item => item.group.id === destination);
  function exit() {
    setStep('choose');
    setWelcome(undefined);
    select(undefined);
    setText(wins[0]);
    back();
  }
  const cancel = <Link theme={theme} label="Cancel" onPress={exit} />;

  if (!rooms.length || step === 'discover') return (
    <Directory design={design} reduced={reduced} rooms={rooms} cancel={exit}
      back={rooms.length ? () => setStep('choose') : exit}
      admit={(joined, created) => {
        change(joined);
        select(joined.group.id);
        setWelcome(`You ${created ? 'created' : 'joined'} ${joined.group.title}. Nothing posted.`);
        setStep('write');
      }} />
  );

  if (!room || step === 'choose') {
    const available = availableGroups(rooms);
    const canDiscover = available.open.length > 0 || available.templates.length > 0 || available.invite;
    const choices = rooms.filter(item => !shared.has(item.group.id));
    return (
      <Page theme={theme} back={exit} backLabel="Cancel" testID="groups-share-choose">
        <View style={s.close}>
          <Heading theme={theme} title="Share a win" />
          <Caption theme={theme}>Local demo for adults only (18+)</Caption>
        </View>
        <Caption theme={theme} icon="lock">{shared.size
          ? 'Your workout stays private. You can undo a share in Activity.'
          : 'You’ll preview a short note before you share. Your workout stays private.'}</Caption>
        {shared.size > 0 && <View style={s.section}>
          <Type theme={theme} role="title">Already shared</Type>
          {rooms.map(item => {
            const post = shared.get(item.group.id);
            return post && (
              <View key={item.group.id} style={[s.section, { padding: v3.space.s16, backgroundColor: theme.soft, borderRadius: theme.radius }]}>
                <Type theme={theme} role="strong">{item.group.title}</Type>
                <Note theme={theme} who={item.alias} text={post.text} />
                <Action theme={theme} kind="outline" label={shared.size === 1 ? 'View in Activity' : `View in Activity · ${item.group.title}`}
                  onPress={() => { select(item.group.id); setStep('activity'); }} />
              </View>
            );
          })}
        </View>}
        {choices.length > 0 && <View style={theme.id === 'pace' && s.section}>
          <Type theme={theme} role="title">{shared.size ? 'Share with another group' : 'Choose one group'}</Type>
          <View style={softList(theme)}>{choices.map(item => (
            <Entry key={item.group.id} theme={theme} label="Choose" group={item.group}
              detail={`Post as ${item.alias}`} onPress={() => {
                setWelcome(undefined);
                select(item.group.id);
                setStep('write');
              }} />
          ))}</View>
        </View>}
        {canDiscover && <Action theme={theme} label="Find another group" kind="outline"
          onPress={() => { setWelcome(undefined); select(undefined); setStep('discover'); }} />}
        <Action theme={theme} kind="quiet" label="Back to recap" onPress={exit} />
      </Page>
    );
  }

  if (step === 'activity') return (
    <GroupRoom design={design} reduced={reduced} room={room} change={change}
      sharedWinId={shared.get(room.group.id)?.id}
      backLabel="Back to recap" back={exit} leave={() => { leave(room); exit(); }} />
  );

  if (step === 'write') return (
    <Page theme={theme} back={() => { setWelcome(undefined); setStep('choose'); }} trailing={cancel} testID="groups-share-write">
      <Print theme={theme} art={room.group.art} />
      {welcome && <Confirmation theme={theme} message={welcome} />}
      <Heading theme={theme} title="Pick a win" detail={theme.id === 'pace' ? `For ${room.group.title}. ${knownAs(room.alias)}` : `For ${room.group.title}, as ${room.alias}.`} />
      <RadioList theme={theme} label="Pick a win" options={wins} selected={text} choose={setText} />
      <Caption theme={theme} icon="eye">You’ll see the exact post before you share.</Caption>
      <Action theme={theme} label="Preview post" onPress={() => { confirmed.current = false; setStep('review'); }} />
    </Page>
  );

  const sent = typeof step === 'object';
  return (
    <Page theme={theme} back={sent ? exit : () => setStep('write')} backLabel={sent ? 'Done' : 'Back'}
      trailing={sent ? undefined : cancel} testID={sent ? 'groups-share-sent' : 'groups-share-review'}>
      <Heading theme={theme} title={sent ? 'Win shared' : 'Preview post'} />
      {sent && <Confirmation theme={theme} message={`Posted to ${room.group.title} in this local demo.`} />}
      <Entrance play={!sent} distance={6} style={[s.section, { padding: v3.space.s16, backgroundColor: theme.soft, borderRadius: theme.radius }]}>
        <Caption theme={theme} icon="lock">{audience(room, 'win')}</Caption>
        <Note theme={theme} who={room.alias} text={text} />
      </Entrance>
      {!room.roster.length && <Caption theme={theme} icon="users-round">
        You’re the only member so far.
      </Caption>}
      {sent ? (
        <>
          <Action theme={theme} label="View in Activity" kind="outline" onPress={() => { if (guard.take()) setStep('activity'); }} />
          <Action theme={theme} label="Back to recap" onPress={() => { if (guard.take()) exit(); }} />
          <Action theme={theme} kind="quiet" label="Undo share" onPress={() => {
            if (!guard.take()) return;
            change({ ...room, posts: room.posts.filter(post => post.id !== step.sentId) });
            exit();
          }} />
        </>
      ) : (
        <>
          <Caption theme={theme} icon="shield-check">No workout, health details or automatic updates. This post stays on this device.</Caption>
          <Action theme={theme} label={`Share with ${room.group.title}`} testID="groups-share-confirm" onPress={() => {
            if (confirmed.current || shared.has(room.group.id) || !guard.take()) return;
            confirmed.current = true;
            const next = addPost(room, { author: 'me', kind: 'win', text });
            change(next, next.posts[0].id);
            setStep({ sentId: next.posts[0].id });
          }} />
          <Action theme={theme} label="Change group" kind="quiet" onPress={() => setStep('choose')} />
        </>
      )}
    </Page>
  );
}
