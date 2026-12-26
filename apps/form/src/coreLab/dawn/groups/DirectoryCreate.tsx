import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { Caption, s } from '../../groups/ui';
import { Type, unbroken } from '../../kit';
import { door } from './directory.tokens';
import { Arch, SmallDoor, swell } from './DirectoryDoor';
import { Frame, useRoom } from './DirectoryFrame';
import { availableGroups, type Listing, type Room } from './model';
import type { Common } from './shared';

function First({ theme, group, choose }: { theme: Theme; group: Listing; choose(): void }) {
  const { short } = useRoom();
  return (
    <PressFeedback kind="card" scale={swell} onPress={choose} accessibilityLabel={`Choose ${group.title}. ${group.about}`}>
      <Arch theme={theme} art={group.art} radius={door.arch.big} height={short ? door.scene.bigShort : door.scene.big}>
        <View style={styles.hill}>
          <Type theme={theme} role="title" color={door.onHill}>{group.title}</Type>
          <Type theme={theme} color={door.onHillSoft}>{group.about}</Type>
        </View>
      </Arch>
    </PressFeedback>
  );
}

/** Choosing a name and a purpose. The first idea is a big door, the others share a row. */
export function Create({ theme, rooms, back, choose }: Common & { rooms: Room[]; back(): void; choose(group: Listing): void }) {
  const { inner, large } = useRoom();
  const [first, ...others] = availableGroups(rooms).templates;
  const width = large || others.length < 2 ? inner : (inner - v3.space.s14) / 2;
  return (
    <Frame theme={theme} back={back} backLabel="Groups" testID="groups-create">
      <View style={s.close}>
        <Type theme={theme} role="display">Start a group</Type>
        <Type theme={theme} color={theme.muted}>{first ? unbroken('Pick a name and a purpose for your invite-only group.')
          : 'You’ve started every sample group in this demo.'}</Type>
      </View>
      {first && <First key={first.id} theme={theme} group={first} choose={() => choose(first)} />}
      {others.length > 0 && (
        <View style={[styles.pair, large && styles.stacked]}>
          {others.map(group => (
            <SmallDoor key={group.id} theme={theme} group={group} label="Choose" line={group.about} width={width}
              height={door.scene.pair} radius={door.arch.pair} onPress={() => choose(group)} />
          ))}
        </View>
      )}
      <Caption theme={theme} icon="lock">It’s yours alone until you invite someone. In this demo, that’s a sample member.</Caption>
    </Frame>
  );
}

const styles = StyleSheet.create({
  hill: { paddingHorizontal: v3.space.s20, paddingBottom: v3.space.s18, gap: v3.space.s2 },
  pair: { flexDirection: 'row', gap: v3.space.s14 },
  stacked: { flexDirection: 'column' },
});
