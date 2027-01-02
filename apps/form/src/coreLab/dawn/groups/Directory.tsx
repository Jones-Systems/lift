import { ScrollView, StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { Caption, Link, s } from '../../groups/ui';
import { Action, Type } from '../../kit';
import type { Theme } from '../../contract';
import { door } from './directory.tokens';
import { BigDoor, liveLine, SideDoor, SmallDoor } from './DirectoryDoor';
import { Frame, useRoom } from './DirectoryFrame';
import { Invite } from './DirectoryInvite';
import { findable } from './finding';
import { Words } from './lettering';
import { pageOf } from './listings';
import { availableGroups, invitation, type Listing, type Room } from './model';
import { Rise } from './motion';
import type { Common } from './shared';

export { Create } from './DirectoryCreate';
export { Preview } from './JoinPreview';

/** How many groups the front page shows before someone goes looking. */
const few = 5;

/** The way into searching. It looks like what it does, and stays near the top of the page. */
function Seek({ theme, find, label }: { theme: Theme; find(): void; label: string }) {
  return (
    <PressFeedback accessibilityLabel="Find a group" accessibilityHint="Search by name or words, or filter by age, goals and more" onPress={find}
      style={[styles.seek, { backgroundColor: theme.soft }]} testID="groups-find-open">
      <Icon name="search" size={20} color={theme.action} />
      <Words theme={theme} role="strong" color={theme.action} style={styles.seekWords}>{label}</Words>
    </PressFeedback>
  );
}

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
      {groups.slice(0, few).map((group, i) => (
        <Rise key={group.id} index={i} tilt={i ? 3 : 0} distance={12}>
          <SmallDoor theme={theme} group={group} label="Look inside" meant line={pageOf(group).hook} width={width} height={height}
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
  const { theme, rooms, back, backLabel, open, create, find, preview } = props;
  const { inner, large } = useRoom();
  const { templates, invite } = availableGroups(rooms);
  const remaining = findable(rooms).filter(group => group.id !== invitation.id);
  const [main, ...others] = rooms;
  const start = templates.length > 0 && <Link theme={theme} label="Create" icon="plus" onPress={create} />;
  if (!main) return <Alone {...props} groups={remaining} invite={invite} start={start} />;
  return (
    <Frame theme={theme} back={back} backLabel={backLabel} testID="groups-directory" trailing={start}>
      <View style={styles.head}>
        <Type theme={theme} role="display">Your groups</Type>
        <Seek theme={theme} find={find} label="Search" />
      </View>
      <BigDoor theme={theme} room={main} low={others.length > 0} open={() => open(main.group.id)} />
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
          <View style={styles.discover}>
            <Type theme={theme} role="title">Discover</Type>
            <Link theme={theme} label={`See all ${remaining.length + Number(invite)}`} onPress={find} />
          </View>
          <Discover theme={theme} groups={remaining} preview={preview} />
        </View>
      )}
      <View style={s.close}>
        <Caption theme={theme} icon="lock">Joining never shares your workouts. Everything stays on this device.</Caption>
        <Caption theme={theme} icon="info">Local demo for adults only (18+)</Caption>
      </View>
    </Frame>
  );
}

/** Nobody has to want company. The way out is as clear as the way in, and always in reach. */
function Alone({ theme, back, backLabel, find, preview, groups, invite, start }: Props & { groups: Listing[]; invite: boolean; start: React.ReactNode }) {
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
      <View style={styles.head}><Seek theme={theme} find={find} label="Find a group" /></View>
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
  // The button drops under the words when larger text needs the width.
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: v3.space.s12, rowGap: v3.space.s10 },
  seek: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8, minHeight: v3.size.pt48, borderRadius: v3.radius.r24, paddingLeft: v3.space.s14, paddingRight: v3.space.s16 },
  seekWords: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt23, flexShrink: 1 },
  discover: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: v3.space.s12 },
});
