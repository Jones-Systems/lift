import { ScrollView, StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Caption, Link, s } from '../../groups/ui';
import { Action, Type } from '../../kit';
import type { Theme } from '../../contract';
import { door } from './directory.tokens';
import { BigDoor, liveLine, SideDoor, SmallDoor } from './DirectoryDoor';
import { Frame, useRoom } from './DirectoryFrame';
import { Invite } from './DirectoryInvite';
import { availableGroups, invitation, type Listing, type Room } from './model';
import { Rise } from './motion';
import type { Common } from './shared';

export { Create } from './DirectoryCreate';
export { Preview } from './JoinPreview';

/** What a group is like, short enough for one line under its door. */
const hooks: Record<string, string> = {
  early: 'Company before a busy day', steady: 'Starting small, starting over', ebb: 'Rest days are welcome here',
};
const hook = (group: Listing) => hooks[group.id] ?? group.about;

function Sideways({ children }: { children: React.ReactNode }) {
  const { gutter } = useRoom();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.bleed, { marginHorizontal: -gutter }]}
      contentContainerStyle={[styles.sideways, { paddingHorizontal: gutter }]}>{children}</ScrollView>
  );
}

function Discover({ theme, groups, preview, first }: { theme: Theme; groups: Listing[]; preview(group: Listing): void; first?: boolean }) {
  const { short, narrow, large, inner } = useRoom();
  const width = large ? inner - v3.space.s24 : first ? (narrow ? door.card.widthShort : door.card.wide) : narrow ? door.card.widthShort : door.card.width;
  const height = first ? (short ? door.scene.firstShort : door.scene.first) : door.scene.small;
  return (
    <Sideways>
      {groups.map((group, i) => (
        <Rise key={group.id} index={i} tilt={i ? 3 : 0} distance={12}>
          <SmallDoor theme={theme} group={group} label="Look inside" line={hook(group)} width={width} height={height}
            radius={first ? width / 2 : door.arch.small} onPress={() => preview(group)} />
        </Rise>
      ))}
    </Sideways>
  );
}

type Props = Common & {
  rooms: Room[]; back(): void; backLabel: string; open(id: string): void; create(): void;
  /** Opens the page for looking through groups. */
  find(): void; preview(group: Listing): void;
};

export function Directory(props: Props) {
  const { theme, rooms, back, backLabel, open, create, preview } = props;
  const { inner, large } = useRoom();
  const { open: remaining, templates, invite } = availableGroups(rooms);
  const [main, ...others] = rooms;
  const start = templates.length > 0 && <Link theme={theme} label="Create" icon="plus" onPress={create} />;
  if (!main) return <Alone {...props} groups={remaining} invite={invite} start={start} />;
  return (
    <Frame theme={theme} back={back} backLabel={backLabel} testID="groups-directory" trailing={start}>
      <View>
        <Type theme={theme} role="display">Your groups</Type>
        <Type theme={theme} role="caption" color={theme.muted}>Local demo for adults only (18+)</Type>
      </View>
      <BigDoor theme={theme} room={main} open={() => open(main.group.id)} />
      {others.length === 1 && <SideDoor theme={theme} room={others[0]} open={() => open(others[0].group.id)} />}
      {others.length > 1 && (
        <Sideways>
          {others.map(room => (
            <SmallDoor key={room.group.id} theme={theme} group={room.group} label="Open" line={liveLine(room).text}
              width={large ? inner : door.card.width} height={door.scene.pair} radius={door.arch.pair}
              onPress={() => open(room.group.id)} />
          ))}
        </Sideways>
      )}
      {invite && <Invite theme={theme} group={invitation} open={() => preview(invitation)} />}
      {remaining.length > 0 && (
        <View style={s.section}>
          <Type theme={theme} role="title">Discover</Type>
          <Discover theme={theme} groups={remaining} preview={preview} />
        </View>
      )}
      <Caption theme={theme} icon="lock">Joining never shares your workouts. Everything stays on this device.</Caption>
    </Frame>
  );
}

/** Nobody has to want company. The way out is as clear as the way in, and always in reach. */
function Alone({ theme, back, backLabel, preview, groups, invite, start }: Props & { groups: Listing[]; invite: boolean; start: React.ReactNode }) {
  const { short } = useRoom();
  const own = <Type theme={theme} role="caption" color={theme.muted} style={styles.center}>You can use form on your own, too.</Type>;
  return (
    <Frame theme={theme} back={back} backLabel={backLabel} testID="groups-directory" trailing={start}
      dock={<>
        {!short && own}
        <Action theme={theme} kind="tonal" label="Not for me right now" onPress={back} />
      </>}>
      <View style={s.close}>
        <Type theme={theme} role="display">Company, if you want it</Type>
        <Type theme={theme}>People who say hello and cheer each other on. Just reading is fine.</Type>
      </View>
      <Discover theme={theme} groups={groups} preview={preview} first />
      {invite && <Invite theme={theme} group={invitation} open={() => preview(invitation)} />}
      {short && own}
      <View style={s.close}>
        <Caption theme={theme} icon="lock">Joining never shares your workouts.</Caption>
        <Caption theme={theme} icon="info">Local demo for adults only (18+)</Caption>
      </View>
    </Frame>
  );
}

const styles = StyleSheet.create({
  // Room above and below, so a door that is still settling is never cut off.
  bleed: { marginVertical: -v3.space.s12, flexGrow: 0 },
  sideways: { gap: v3.space.s14, alignItems: 'flex-start', paddingVertical: v3.space.s12 },
  center: { textAlign: 'center' },
});
