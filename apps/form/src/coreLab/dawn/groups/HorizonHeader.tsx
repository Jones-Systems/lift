import { useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions, type LayoutRectangle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { type IconName } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { useStudioFontScale } from '../../typeScale';
import { Glyph, type GlyphName } from './DirectoryGlyph';
import { DoorOpening } from './DirectoryOpening';
import { Horizon } from './Horizon';
import type { Give } from './HorizonGive';
import { Veil } from './HorizonTabs';
import { horizon, scenery } from './horizon.tokens';
import { Words } from './lettering';
import { fullSun, visibleCheckIns, type Room } from './model';

// Where each crew's sun last stood, so coming back from Manage finds it up and only a new check-in moves it.
const stood = new Map<string, number>();
/** Call when someone leaves a room, so the sun comes up again the next time they open it. */
export const forgetSun = (id: string) => { stood.delete(id); };

function Status({ theme, icon, label, color }: { theme: Theme; icon: GlyphName; label: string; color: string }) {
  return (
    <View style={styles.status}>
      <Glyph name={icon} size={16} color={color} />
      <Words theme={theme} role="note" color={color}>{label}</Words>
    </View>
  );
}

function SkyButton({ theme, label, icon, color, onPress, place, trailing = false, bare = false, give }: {
  theme: Theme; label: string; icon: IconName; color: string; onPress(): void; trailing?: boolean;
  /** Told where the button begins once the bar is slim, so the name can keep clear of it. */
  place?(x: number): void;
  /** Only the picture, larger, where big text would push the name off a small screen. The label is still spoken. */
  bare?: boolean;
  /** Its word makes way for the group's name in the bar, and the picture stays at the edge of the screen. */
  give?: Give;
}) {
  const [word, setWord] = useState(0);
  const shift = trailing && give ? word + v3.space.s6 : 0;
  const away = useAnimatedStyle(() => ({ transform: [{ translateY: give ? -give.slim.value * give.bar : 0 }] }));
  const aside = useAnimatedStyle(() => ({ transform: [{ translateX: give ? give.slim.value * shift : 0 }] }));
  const [left, setLeft] = useState<number>();
  useEffect(() => { if (left !== undefined) place?.(left + shift); }, [left, shift, place]);
  return (
    <PressFeedback accessibilityLabel={label} onPress={onPress} onLayout={event => setLeft(event.nativeEvent.layout.x)} style={[styles.button, trailing && styles.trailing]}>
      <Animated.View style={aside}><Glyph name={icon} size={bare ? 30 : trailing ? (give ? 26 : 19) : 22} color={color} /></Animated.View>
      {!bare && <Animated.View style={[styles.buttonText, away]} onLayout={event => setWord(event.nativeEvent.layout.width)}>
        <Words theme={theme} role="strong" color={color} style={styles.buttonWords}>{label}</Words>
      </Animated.View>}
    </PressFeedback>
  );
}

/** The crew's sky with its name, over the page. `tabs` rest on its land and come up with it. */
export function HorizonHeader({ theme, room, back, backLabel, manage, give, short, large, tabs, writing: typing, door, measured }: {
  theme: Theme; room: Room; back(): void; backLabel: string; manage(): void; give: Give; short: boolean; large: boolean;
  tabs: ReactNode;
  /** The tabs are away, so nothing can be pressed by accident while someone writes. */
  writing: boolean;
  /** Whether the whole landscape is there to be walked into. */
  door: boolean;
  measured(what: 'land' | 'tabs', height: number): void;
}) {
  const { width } = useWindowDimensions();
  const scale = useStudioFontScale();
  const size = short ? horizon.short : horizon.tall;
  const { text, sky } = scenery(theme.id, room.group.art);
  const line = (large ? horizon.title.lineLarge : short ? horizon.title.lineShort : horizon.title.line) * scale;
  const count = visibleCheckIns(room).length;
  const id = room.group.id;
  const [from] = useState(() => stood.get(id) ?? 0);
  useEffect(() => { stood.set(id, count); }, [id, count]);
  const [name, setName] = useState<Pick<LayoutRectangle, 'width' | 'height'>>({ width: 0, height: line });
  const [top, setTop] = useState<number>(size.nav);
  const [edge, setEdge] = useState(width);

  const { slim, land, writing, tall, bar, under } = give;
  // The name keeps its line breaks and becomes smaller as a whole, so in any lettering it fits between the arrow and the sun.
  const fit = Math.min(horizon.slim.name / horizon.title.size, (bar - v3.space.s12) / name.height, (edge - horizon.slim.nameLeft - horizon.slim.sunRoom) / Math.max(1, name.width));
  const slimAt = (horizon.slim.nameLeft + name.width * fit + edge) / 2;
  const settled = { x: horizon.slim.nameLeft - v3.space.s20, y: Math.max(v3.space.s2, (size.nav - name.height * fit) / 2) - top };
  const naming = useAnimatedStyle(() => ({
    transform: [{ translateX: settled.x * slim.value }, { translateY: settled.y * slim.value }, { scale: 1 + (fit - 1) * slim.value }],
  }));
  const facts = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, 1.2 - 2.4 * slim.value)), transform: [{ translateY: -horizon.slim.facts * slim.value }],
  }));
  const rest = tall - size.overlap;
  const rising = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - 1.6 * writing.value),
    transform: [{ translateY: (bar - rest) * slim.value + (under - bar) * 0.5 * writing.value }],
  }));
  // Behind the tabs a page scrolls away under paper. While a page shows its own sky there, that stays open.
  const paper = useAnimatedStyle(() => ({ opacity: land.value < 2 ? 0 : 1 }));
  const clear = short ? horizon.words.short : horizon.words.tall;
  return (
    <>
      {Platform.OS !== 'web' && <View style={[styles.above, { backgroundColor: sky }]} />}
      <View style={styles.over} pointerEvents="box-none">
        <Animated.View style={[styles.paper, { height: under, backgroundColor: theme.paper }, paper]} pointerEvents="none">
          <View style={styles.veil}><Veil theme={theme} /></View>
        </Animated.View>
        <View pointerEvents="box-none" style={{ minHeight: size.height }} onLayout={event => measured('land', event.nativeEvent.layout.height)}>
          <Horizon theme={theme} art={room.group.art} count={count} goal={fullSun} short={short} from={from} birds={!large} give={give} slimAt={slimAt} />
          {door && <DoorOpening theme={theme} height={tall} afterDoor />}
          <View style={[styles.nav, { minHeight: size.nav }]} pointerEvents="box-none">
            <SkyButton theme={theme} label={backLabel} icon="chevron-left" color={text} onPress={back} give={give} />
            <SkyButton theme={theme} label="Manage" icon="settings-2" color={text} onPress={manage} place={setEdge}
              trailing bare={scale * 320 > width * 1.7} give={scale > 1.6 ? give : undefined} />
          </View>
          <View pointerEvents="none" style={[styles.words, { paddingBottom: size.hills - v3.space.s14 }]} onLayout={event => setTop(event.nativeEvent.layout.y)}>
            <Animated.View style={[styles.settling, naming]}>
              <Words theme={theme} role="headline" color={text} onLayout={event => setName(event.nativeEvent.layout)}
                style={[styles.fit, large ? styles.nameLarge : short ? styles.nameShort : styles.name, { marginRight: large ? 0 : clear }]}>{room.group.title}</Words>
            </Animated.View>
            <Animated.View style={[styles.facts, { paddingRight: clear }, facts]}>
              <Words theme={theme} role="note" color={text}>You’re {room.alias}</Words>
              {room.quiet && <Status theme={theme} icon="book" label="Just reading" color={text} />}
              {room.muted && <Status theme={theme} icon="bell-off" label="Off Today" color={text} />}
            </Animated.View>
          </View>
        </View>
        <Animated.View pointerEvents={typing ? 'none' : 'auto'} style={[styles.tabs, { marginTop: -size.overlap }, rising]} onLayout={event => measured('tabs', event.nativeEvent.layout.height)}>{tabs}</Animated.View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  above: { position: 'absolute', left: 0, right: 0, top: -horizon.above, height: horizon.above },
  over: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 2, overflow: 'hidden', paddingBottom: horizon.shadow.room },
  paper: { position: 'absolute', left: 0, right: 0, top: 0 },
  veil: { position: 'absolute', left: 0, right: 0, top: '100%' },
  nav: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: v3.space.s12 },
  button: { flexDirection: 'row', alignItems: 'center', minHeight: v3.size.pt46, minWidth: v3.size.pt46, paddingRight: v3.space.s8 },
  trailing: { gap: v3.space.s6, paddingLeft: v3.space.s8 },
  buttonText: { flexShrink: 1 },
  buttonWords: { fontSize: v3.typeSize.pt17 },
  words: { paddingLeft: v3.space.s20, paddingRight: v3.space.s4 },
  settling: { transformOrigin: 'top left' },
  fit: { alignSelf: 'flex-start' },
  name: { fontSize: horizon.title.size, lineHeight: horizon.title.line, letterSpacing: horizon.title.track },
  nameShort: { fontSize: horizon.title.sizeShort, lineHeight: horizon.title.lineShort, letterSpacing: horizon.title.track },
  nameLarge: { fontSize: horizon.title.sizeLarge, lineHeight: horizon.title.lineLarge, letterSpacing: horizon.title.track },
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: v3.space.s12, alignItems: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: horizon.gap },
  tabs: { paddingHorizontal: v3.space.s16 },
});
