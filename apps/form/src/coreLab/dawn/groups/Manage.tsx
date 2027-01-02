import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Heading, s } from '../../groups/ui';
import { Action, Type } from '../../kit';
import { AliasPicker } from './AliasPicker';
import { door } from './directory.tokens';
import { Arch } from './DirectoryDoor';
import { Frame, useRoom } from './DirectoryFrame';
import { Words } from './lettering';
import { ManageQuiet } from './ManageQuiet';
import { ManageSafety } from './ManageSafety';
import { ManageShared } from './ManageShared';
import { Switch } from './ManageSwitch';
import { ManageYou } from './ManageYou';
import type { Room } from './model';
import type { RoomProps } from './shared';

type Props = RoomProps & { rooms: Room[]; /** What is decided about a person holds in every group. */ changeAll(rooms: Room[]): void; back(): void; leave(): void };

function Leaving({ theme, room, stay, leave }: Pick<Props, 'theme' | 'room' | 'leave'> & { stay(): void }) {
  const { short } = useRoom();
  return (
    <Frame theme={theme} back={stay} testID="groups-leave" dock={<>
      <Action theme={theme} label="Stay in group" onPress={stay} />
      <Action theme={theme} label="Leave group" kind="outline" onPress={leave} testID="groups-confirm-leave" />
    </>}>
      <Arch theme={theme} art={room.group.art} radius={door.arch.big} height={short ? door.scene.bigShort : door.scene.big} light={0.35} />
      <Heading theme={theme} title={`Leave ${room.group.title}?`} detail="That’s all right. You can come back whenever you like." />
      <Type theme={theme}>Your messages, replies, cheers and settings here will be cleared from this demo. Your workouts stay with you.</Type>
    </Frame>
  );
}

/** You first, on the hill. Then how quiet it is, then what is shared, and the calm things last. */
export function Manage({ theme, room, rooms, change, changeAll, back, leave }: Props) {
  const { large, short } = useRoom();
  const [draft, edit] = useState({ alias: room.alias, listed: room.listed, muted: room.muted, quiet: room.quiet });
  const [step, go] = useState<'edit' | 'asking' | 'leaving'>('edit');
  const saved = { alias: room.alias, listed: room.listed, muted: room.muted, quiet: room.quiet };
  const changed = (Object.keys(saved) as (keyof typeof saved)[]).some(key => draft[key] !== saved[key]);
  const save = () => { change({ ...room, ...draft }); back(); };
  if (step === 'leaving') return <Leaving theme={theme} room={room} stay={() => go('edit')} leave={leave} />;
  const asking = step === 'asking' && changed;
  const height = short ? door.scene.youShort : door.scene.you;
  return (
    <Frame theme={theme} back={() => changed && !asking ? go('asking') : back()} testID="groups-manage"
      header={{ height, art: <ManageYou theme={theme} room={room} alias={draft.alias} height={height} size={short ? door.face.youShort : door.face.you} /> }}
      dock={changed && <>
        {asking && <View accessibilityLiveRegion="polite" aria-live="polite">
          <Type theme={theme} role="strong" style={styles.center}>Save your changes before you go?</Type>
        </View>}
        <View style={[styles.pair, large && styles.stacked]}>
          <Action theme={theme} fill={!large} kind="tonal" label={asking ? 'Don’t save' : 'Undo'}
            onPress={() => { if (asking) back(); else edit(saved); }} />
          <Action theme={theme} fill={!large} label="Save changes" onPress={save} />
        </View>
      </>}>
      <View>
        <Words theme={theme} role="headline">Manage group</Words>
        <Words theme={theme} color={theme.muted}>{room.group.title} · You’re {draft.alias} here</Words>
      </View>
      <View style={s.close}>
        <AliasPicker theme={theme} alias={draft.alias} choose={alias => edit({ ...draft, alias })} label="Your name here" />
        <Words theme={theme} role="note" color={theme.muted}>A new name also shows on your earlier messages and replies here.</Words>
      </View>
      <Switch theme={theme} label="Show my name in People" on={draft.listed} change={listed => edit({ ...draft, listed })}
        detail="Optional. Your messages and replies always carry it." />
      <View style={styles.quiet}>
        <Type theme={theme} role="title">As quiet as you like</Type>
        <ManageQuiet theme={theme} value={draft} change={value => edit({ ...draft, ...value })} />
      </View>
      <ManageShared theme={theme} room={room} change={change} />
      <ManageSafety theme={theme} room={room} rooms={rooms} change={change} changeAll={changeAll} />
      <Action theme={theme} kind="quiet" icon="log-out" label="Leave group" onPress={() => go('leaving')} />
    </Frame>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  quiet: { gap: v3.space.s12, paddingTop: v3.space.s8, paddingBottom: v3.space.s6 },
  pair: { flexDirection: 'row', gap: v3.space.s10 },
  stacked: { flexDirection: 'column-reverse' },
});
