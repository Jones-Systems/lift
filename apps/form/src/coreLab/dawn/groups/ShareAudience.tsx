// Who it goes to. From a crew's chat that is already settled, and the page opens on that crew's own land with the people in it.
// Anyone can send it to another of their crews too, or to a different one.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { choiceProps } from '../../groups/choices';
import { Tick } from '../../kit';
import { useStudioFontScale } from '../../typeScale';
import { crew } from './crew.tokens';
import { door } from './directory.tokens';
import { Arch } from './DirectoryDoor';
import { horizon, scenery } from './horizon.tokens';
import { Clouds, Hills } from './HorizonHills';
import { Beams, Disc, Halo } from './HorizonLight';
import { Words } from './lettering';
import { listed, readers, visibleRoster, type Room } from './model';
import { Rise } from './motion';
import { shareArt as art } from './workout.tokens';
import { walk } from './WorkoutFan';

/** A name that is never broken over two lines. */
export const whole = (name: string) => name.replaceAll(' ', '\u00a0');
/** The places themselves, by name. They always say exactly where something is about to go. */
export function audienceName(rooms: readonly Room[], chosen: readonly string[], tidy = (name: string) => name) {
  const titles = rooms.filter(room => chosen.includes(room.group.id)).map(room => tidy(room.group.title));
  return titles.length > 2 ? `${titles.length} crews` : listed(titles);
}

/** Everyone who will see it, by name, and the people who are not here yet. */
export function readersLine(rooms: readonly Room[]) {
  const { names } = readers(rooms);
  return names ? `${names} will see it, and so will people who join later.` : 'Nobody else is here yet. People who join later will see it.';
}

const spokes = Array.from({ length: horizon.light.beams }, (_, i) => i * 360 / horizon.light.beams);

/** The crew's own sky and hills, as over its chat, with the people who will see it standing along the front. */
export function ShareLand({ theme, room, short }: { theme: Theme; room: Room; short: boolean }) {
  const { height, hills, face, sun, high, spread } = short ? art.land.short : art.land.tall;
  const reduced = useReduceMotion();
  const colors = scenery(theme.id, room.group.art);
  const up = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    up.value = reduced ? 1 : withSpring(1, walk);
    return () => cancelAnimation(up);
  }, [reduced, up]);
  // The sun and the people come up together, once.
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * hills }] }));
  const arriving = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - up.value) * face * 0.5 }] }));
  const { light } = horizon;
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.land, { height }]}>
      <View style={[styles.sky, { backgroundColor: colors.sky }]} />
      <Animated.View style={[styles.sun, { top: high }, rising]}>
        <Halo r={sun * light.halo} color={colors.ray} solid={0.38} />
        <Beams angles={spokes} from={sun * light.from} reach={sun * light.reach} half={sun * light.half} color={colors.ray} />
        <Disc r={sun} color={colors.sun} moon={room.group.art === 'moon'} />
      </Animated.View>
      <Clouds colors={colors} art={room.group.art} />
      <View style={[styles.hills, { height: hills * horizon.drawn }]}><Hills colors={colors} art={room.group.art} paper={theme.paper} /></View>
      <Animated.View style={[StyleSheet.absoluteFill, arriving]}>
        {visibleRoster(room).slice(0, art.land.most).map((who, i) => (
          <View key={who} style={[styles.place, { left: `${(art.land.start + spread * i) * 100}%`, bottom: art.land.stand[i], borderColor: theme.paper }]}><Face who={who} size={face} /></View>
        ))}
      </Animated.View>
    </View>
  );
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
      <View style={[styles.frame, { borderColor: selected ? theme.action : v3.color.transparent }, there && styles.there, wide && styles.beside]}>
        <Arch theme={theme} art={land} radius={door.arch.pair} height={art.crew.height} faces={faces.slice(0, wide ? 2 : 3)} face={art.crew.face} spread={wide ? door.spreadSide : art.crew.spread} />
      </View>
      <View style={[styles.name, wide && styles.fill]}>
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
  land: { overflow: 'hidden' },
  // Stops just short of the edge, where only land is, so no thread of sky shows along it.
  sky: { position: 'absolute', left: 0, right: 0, top: 0, bottom: horizon.tuck },
  sun: { position: 'absolute', left: art.land.sunAt, width: 0, height: 0 },
  hills: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  place: { position: 'absolute', borderWidth: door.face.ring, borderRadius: crew.radius.pill },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: art.block },
  tile: { flexBasis: art.crew.basis, flexGrow: 1, maxWidth: art.crew.most, gap: art.gap },
  wide: { flexBasis: '100%', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: art.block },
  beside: { width: door.sideWidth },
  fill: { flex: 1, minWidth: 0 },
  frame: { borderWidth: art.line, borderTopLeftRadius: door.arch.pair + art.crew.edge, borderTopRightRadius: door.arch.pair + art.crew.edge,
    borderBottomLeftRadius: door.arch.base + art.crew.edge, borderBottomRightRadius: door.arch.base + art.crew.edge, padding: art.line, margin: -art.crew.edge },
  there: { opacity: art.there },
  name: { flexDirection: 'row', alignItems: 'flex-start', gap: art.close * 2, paddingHorizontal: art.close },
  shrink: { flexShrink: 1, minWidth: 0 },
});
