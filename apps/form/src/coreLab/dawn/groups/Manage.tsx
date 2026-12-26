import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Heading, s } from '../../groups/ui';
import { Action, Type } from '../../kit';
import { AliasPicker } from './AliasPicker';
import { crew } from './crew.tokens';
import { door } from './directory.tokens';
import { Arch } from './DirectoryDoor';
import { Frame, useRoom } from './DirectoryFrame';
import { ManageSafety } from './ManageSafety';
import { ManageShared } from './ManageShared';
import { Switch } from './ManageSwitch';
import type { RoomProps } from './shared';

type Props = RoomProps & { back(): void; leave(): void };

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

export function Manage({ theme, room, change, back, leave }: Props) {
  const { large, narrow } = useRoom();
  const [draft, edit] = useState({ alias: room.alias, listed: room.listed, muted: room.muted, quiet: room.quiet });
  const [step, go] = useState<'edit' | 'asking' | 'leaving'>('edit');
  const saved = { alias: room.alias, listed: room.listed, muted: room.muted, quiet: room.quiet };
  const changed = (Object.keys(saved) as (keyof typeof saved)[]).some(key => draft[key] !== saved[key]);
  const save = () => { change({ ...room, ...draft }); back(); };
  if (step === 'leaving') return <Leaving theme={theme} room={room} stay={() => go('edit')} leave={leave} />;
  const asking = step === 'asking' && changed;
  return (
    <Frame theme={theme} back={() => changed && !asking ? go('asking') : back()} testID="groups-manage"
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
      <View style={styles.heading}>
        {!large && !narrow && <View style={styles.window}><Arch theme={theme} art={room.group.art} radius={door.arch.base} height={door.scene.strip} /></View>}
        <View style={s.fill}><Heading theme={theme} title="Manage group" detail={room.group.title} /></View>
      </View>
      <View style={[styles.card, { backgroundColor: theme.card }]}>
        <Type theme={theme} role="title">You in this group</Type>
        <AliasPicker theme={theme} alias={draft.alias} choose={alias => edit({ ...draft, alias })} label="Your alias in this group" />
        <Type theme={theme} role="caption" color={theme.muted}>Changing your alias also updates your earlier messages and replies here.</Type>
        <Switch theme={theme} icon="users-round" label="List my alias in People" on={draft.listed} change={listed => edit({ ...draft, listed })}
          detail="Optional. Your messages and replies always show it." />
      </View>
      <View style={[styles.card, { backgroundColor: theme.soft }]}>
        <Type theme={theme} role="title">Your kind of quiet</Type>
        <Switch theme={theme} icon="book" label="Just reading" on={draft.quiet} change={quiet => edit({ ...draft, quiet })}
          detail="Nothing here asks you to write or check in." />
        <Switch theme={theme} icon="bell-off" label="Mute group" on={draft.muted} change={muted => edit({ ...draft, muted })}
          detail="Keeps updates from this group off Today." />
      </View>
      <ManageShared theme={theme} room={room} change={change} />
      <ManageSafety theme={theme} room={room} change={change} />
      <Action theme={theme} kind="outline" label="Leave group" onPress={() => go('leaving')} />
    </Frame>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s14 },
  window: { width: door.scene.strip },
  card: { borderRadius: crew.radius.card, padding: v3.space.s16, gap: v3.space.s10 },
  center: { textAlign: 'center' },
  pair: { flexDirection: 'row', gap: v3.space.s10 },
  stacked: { flexDirection: 'column-reverse' },
});
