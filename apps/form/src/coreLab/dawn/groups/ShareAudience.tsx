// Who it goes to. From a crew's chat that is already settled, and the page opens on that crew's own land with the people in it.
// Anyone can send it to another of their crews too, or to a different one.
import { StyleSheet, View } from 'react-native';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import type { Theme } from '../../contract';
import { choiceProps } from '../../groups/choices';
import { Tick } from '../../kit';
import { useStudioFontScale } from '../../typeScale';
import { door } from './directory.tokens';
import { Arch } from './DirectoryDoor';
import { Scene } from './DirectoryScene';
import { Words } from './lettering';
import { listed, readers, visibleRoster, type Room } from './model';
import { Rise } from './motion';
import { shareArt as art } from './workout.tokens';

/** The places themselves, by name. They always say exactly where something is about to go. */
export function audienceName(rooms: readonly Room[], chosen: readonly string[]) {
  const titles = rooms.filter(room => chosen.includes(room.group.id)).map(room => room.group.title);
  return titles.length > 2 ? `${titles.length} crews` : listed(titles);
}

/** Everyone who will see it, by name, and the people who are not here yet. */
export function readersLine(rooms: readonly Room[]) {
  const { names } = readers(rooms);
  return names ? `${names} will see it, and so will people who join later.` : 'Nobody else is here yet. People who join later will see it.';
}

/** The crew's land, with the people who will see it standing on the nearest hill. */
export function ShareLand({ theme, room, short }: { theme: Theme; room: Room; short: boolean }) {
  const { height, face, start, spread } = short ? art.land.short : art.land.tall;
  return <Scene theme={theme} art={room.group.art} height={height} ground={theme.paper} faces={visibleRoster(room).slice(0, 5)} face={face} start={start} spread={spread} />;
}

function CrewTile({ theme, room, selected, there, wide, onPress }: {
  theme: Theme; room: Room; selected: boolean; there: boolean; wide: boolean; onPress(): void;
}) {
  const { title, art: land } = room.group;
  const faces = visibleRoster(room);
  const detail = there ? 'Already there' : listed(faces, 2) || 'Nobody else yet';
  return (
    <PressFeedback kind="card" accessibilityLabel={there ? `${title}. Already there` : title} accessibilityHint={there ? undefined : readersLine([room])}
      disabled={there} {...choiceProps('checkbox', selected, onPress)} style={[styles.tile, wide && styles.wide]}>
      <View style={[styles.frame, { borderColor: selected ? theme.action : v3.color.transparent }, there && styles.there]}>
        <Arch theme={theme} art={land} radius={door.arch.pair} height={art.crew.height} faces={faces.slice(0, 3)} face={art.crew.face} spread={art.crew.spread} />
      </View>
      <View style={styles.name}>
        {there ? <Icon name="check-check" size={20} color={theme.muted} /> : <Tick theme={theme} checked={selected} />}
        <View style={styles.shrink}>
          <Words theme={theme} role="strong">{title}</Words>
          <Words theme={theme} role="note" color={theme.muted}>{detail}</Words>
        </View>
      </View>
    </PressFeedback>
  );
}

export function ShareAudience({ theme, rooms, from, chosen, choose, posted }: {
  theme: Theme; rooms: readonly Room[];
  /** The crew this was opened from. It comes first. */
  from?: string; chosen: readonly string[]; choose(rooms: string[]): void; posted: readonly string[];
}) {
  const wide = useStudioFontScale() > 1.3;
  const ordered = [...rooms].sort((a, b) => Number(b.group.id === from) - Number(a.group.id === from));
  return (
    <Rise distance={20}>
      <View role="group" accessibilityLabel="Your crews" style={styles.tiles}>
        {ordered.map(room => {
          const { id } = room.group;
          const selected = chosen.includes(id);
          return <CrewTile key={id} theme={theme} room={room} selected={selected} there={posted.includes(id)} wide={wide}
            onPress={() => choose(selected ? chosen.filter(other => other !== id) : [...chosen, id])} />;
        })}
      </View>
    </Rise>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: art.block },
  tile: { flexBasis: art.crew.basis, flexGrow: 1, maxWidth: art.crew.most, gap: art.close },
  wide: { flexBasis: '100%', maxWidth: '100%' },
  frame: { borderWidth: art.line, borderTopLeftRadius: door.arch.pair + art.crew.edge, borderTopRightRadius: door.arch.pair + art.crew.edge,
    borderBottomLeftRadius: door.arch.base + art.crew.edge, borderBottomRightRadius: door.arch.base + art.crew.edge, padding: art.line },
  there: { opacity: art.there },
  name: { flexDirection: 'row', alignItems: 'flex-start', gap: art.close * 2, paddingHorizontal: art.close },
  shrink: { flexShrink: 1, minWidth: 0 },
});
