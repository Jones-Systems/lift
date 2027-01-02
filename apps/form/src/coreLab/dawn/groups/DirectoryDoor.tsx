// Every group is a doorway onto a morning: an arch with its landscape behind and the way in on the nearest hill.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { s } from '../../groups/ui';
import { Type } from '../../kit';
import { door } from './directory.tokens';
import { useRoom } from './DirectoryFrame';
import { Glyph } from './DirectoryGlyph';
import { walkIn } from './DirectoryOpening';
import { Scene, skyOf } from './DirectoryScene';
import { Words } from './lettering';
import { glance, pageOf, type Described } from './listings';
import { checkedIn, fullSun, nameOf, visibleCheckIns, visibleMessages, visibleRoster, type Identity, type Landscape, type Room } from './model';
import { lift } from './motion';

/** A pressed door comes closer instead of shrinking away. It answers the finger; the page change never waits for it. */
export const swell = 1.02;

/** One true line about the group, in its own voice. It never counts what someone has not read. */
export function liveLine(room: Room): { who?: Identity; quiet?: boolean; text: string } {
  if (room.muted) return { text: 'Kept off Today' };
  if (room.quiet) return { quiet: true, text: 'Just reading' };
  const last = visibleMessages(room).at(-1);
  if (!last) return { text: checkedIn(visibleCheckIns(room).length) };
  const who = nameOf(room, last.author);
  const name = last.author === 'me' ? 'You' : who;
  return { who, text: last.text ? `${name}: ${last.text}` : `${name} shared a workout` };
}

export function Arch({ theme, art, radius, height, faces, face, light, spread, turned, children }: {
  theme: Theme; art: Landscape; turned?: boolean; radius: number; height: number; faces?: readonly Identity[]; face?: number; light?: number; spread?: number; children?: ReactNode;
}) {
  const { ink } = skyOf(theme, art);
  return (
    <View style={[styles.arch, { borderTopLeftRadius: radius, borderTopRightRadius: radius,
      borderBottomLeftRadius: door.arch.base, borderBottomRightRadius: door.arch.base }]}>
      <Scene theme={theme} art={art} height={height} ground={ink} faces={faces} face={face} light={light} spread={spread} turned={turned} />
      {children && <View style={[styles.ground, { backgroundColor: ink }]}>{children}</View>}
    </View>
  );
}

/** The group someone is in, big enough to walk through. The sun stands as high as today's check-ins have brought it. */
export function BigDoor({ theme, room, low, open }: { theme: Theme; room: Room; /** Leaves a little more room for the other groups below. */ low?: boolean; open(): void }) {
  const { short, large } = useRoom();
  const line = liveLine(room);
  const reduced = useReduceMotion();
  const near = useSharedValue(0);
  const ahead = useAnimatedStyle(() => ({ transform: [{ translateX: near.value * 4 }] }));
  const lean = (to: number) => { if (!reduced) near.value = withSpring(to, lift); };
  return (
    <PressFeedback kind="card" scale={swell} onPressIn={() => lean(1)} onPressOut={() => lean(0)} onPress={() => { walkIn(); open(); }} testID="groups-featured" accessibilityLabel={`Open ${room.group.title}. ${line.text}`}>
      <Arch theme={theme} art={room.group.art} radius={door.arch.big} faces={facesOf(room)} face={short ? door.face.bigShort : door.face.big}
        height={short ? door.scene.bigShort : large || low ? door.scene.bigTall : door.scene.big}
        light={Math.min(1, visibleCheckIns(room).length / fullSun)}>
        <View style={styles.hill}>
          <View style={[s.fill, styles.words]}>
            <Type theme={theme} role="title" color={door.onHill}>{room.group.title}</Type>
            <View style={styles.live}>
              {line.who ? <Face who={line.who} size={door.face.tiny} />
                : <Glyph name={room.muted ? 'bell-off' : line.quiet ? 'book' : 'sunrise'} size={18} color={door.onHillSoft} />}
              <View style={s.fill}>
                <Words theme={theme} numberOfLines={large ? 3 : 1} color={door.onHillSoft}>{line.text}</Words>
              </View>
            </View>
          </View>
          <Animated.View style={[styles.go, ahead]}><Glyph name="arrow-right" size={22} color={theme.ink} /></Animated.View>
        </View>
      </Arch>
    </PressFeedback>
  );
}

const facesOf = (room: Room) => [...visibleRoster(room), ...(room.listed ? [room.alias] : [])].slice(0, 4);

/** One more group someone is in: a small door beside its name, so it costs little height. */
export function SideDoor({ theme, room, open }: { theme: Theme; room: Room; open(): void }) {
  const { large } = useRoom();
  const line = liveLine(room).text;
  return (
    <PressFeedback kind="row" scale={swell} onPress={() => { walkIn(); open(); }} accessibilityLabel={`Open ${room.group.title}. ${line}`} style={styles.side}>
      <View style={styles.sideArt}>
        <Arch theme={theme} art={room.group.art} radius={door.arch.side} height={door.scene.side} faces={facesOf(room).slice(0, 2)}
          face={door.face.side} light={visibleCheckIns(room).length / fullSun} spread={door.spreadSide} />
      </View>
      <View style={s.fill}>
        <Type theme={theme} role="strong">{room.group.title}</Type>
        <Words theme={theme} numberOfLines={large ? 3 : 2} color={theme.muted}>{line}</Words>
      </View>
      <Glyph name="chevron-right" size={21} color={theme.action} />
    </PressFeedback>
  );
}

/** Another group: a smaller door with its name, who it is for and one line beneath. */
export function SmallDoor({ theme, group, line, label, width, height, radius = door.arch.small, meant, onPress }: {
  theme: Theme; group: Described; line: string; label: string; width: number | '100%'; height: number; radius?: number;
  /** Says who it is for. Left out where someone already knows. */
  meant?: boolean; onPress(): void;
}) {
  return (
    <PressFeedback kind="card" scale={swell} onPress={() => { walkIn(); onPress(); }} style={[styles.small, { width }]}
      accessibilityLabel={`${label} ${group.title}. ${meant ? `${glance(group)}. ` : ''}${line}`}>
      <Arch theme={theme} art={group.art} radius={radius} height={height} turned={pageOf(group).turned} />
      <View>
        <Type theme={theme} role="strong">{group.title}</Type>
        {meant && <Words theme={theme} role="noteStrong" color={theme.action}>{glance(group)}</Words>}
        <Type theme={theme} role="caption" color={theme.muted}>{line}</Type>
      </View>
    </PressFeedback>
  );
}

const styles = StyleSheet.create({
  arch: { overflow: 'hidden' },
  // Overlaps the scene by a hair, so no seam shows where they meet.
  ground: { marginTop: -door.crestDrop },
  hill: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, paddingLeft: v3.space.s20, paddingRight: v3.space.s16, paddingTop: v3.space.s4, paddingBottom: v3.space.s16 },
  words: { gap: v3.space.s4 },
  live: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s8 },
  go: { width: door.go, height: door.go, borderRadius: door.go, backgroundColor: door.art.path, alignItems: 'center', justifyContent: 'center' },
  small: { gap: v3.space.s8 },
  side: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s14, minHeight: v3.size.pt56 },
  sideArt: { width: door.sideWidth },
});
