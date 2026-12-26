import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { PaperFigure } from '../../../features/shared/illustration';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Caption } from '../../groups/ui';
import { useStudioFontScale } from '../../typeScale';
import { chat } from './chat.tokens';
import { crew } from './crew.tokens';
import { Words } from './lettering';
import { Rise } from './motion';

const Ray = Animated.createAnimatedComponent(Path);
const lengths = [15, 24, 19, 29, 22, 27, 16];
const tints = [crew.color.sunDeep, crew.color.ember, crew.color.sun, crew.color.sunDeep, crew.color.ember, crew.color.sun, crew.color.sunDeep];

function FanRay({ index, length, color, open }: { index: number; length: number; color: string; open: SharedValue<number> }) {
  const animatedProps = useAnimatedProps(() => ({ d: `M60 45V${45 - Math.max(0.1, open.value) * length}` }));
  return <Ray animatedProps={animatedProps} d={`M60 45V${45 - length}`} stroke={color} strokeWidth={9} strokeLinecap="round" transform={`rotate(${-78 + index * 26} 60 74)`} />;
}

/** A finished workout, tiny: the sun with a ray for each set. */
function Fan({ height }: { height: number }) {
  const reduced = useReduceMotion();
  const open = useSharedValue(reduced ? 1 : 0);
  // The rays open together, once.
  useEffect(() => {
    open.value = reduced ? 1 : withDelay(160, withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) }));
    return () => cancelAnimation(open);
  }, [reduced, open]);
  return (
    <Svg width="100%" height={height} viewBox="0 0 120 84">
      {lengths.map((length, i) => <FanRay key={i} index={i} length={length} color={tints[i]} open={open} />)}
      <Path d="M36 76a24 24 0 0 1 48 0Z" fill={crew.color.sun} />
      <Path d="M18 77H102" stroke={crew.color.hill} strokeWidth={3} strokeLinecap="round" />
    </Svg>
  );
}

function Tile({ theme, label, detail, row, art, wordHeight, measure, onPress, children }: {
  theme: Theme; label: string; detail: string; row: boolean; art: number;
  /** Both tiles take the height of the longer words, whatever the lettering. */
  wordHeight: number; measure(height: number): void; onPress(): void; children: ReactNode;
}) {
  return (
    <Rise distance={56} style={!row && s.fill}>
      <PressFeedback kind="card" accessibilityLabel={`${label}. ${detail}`} onPress={onPress} style={[s.tile, row && s.rowTile, { backgroundColor: theme.card }]}>
        <View style={[s.art, row && s.rowArt, { height: art }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{children}</View>
        <View style={row ? s.rowWords : [s.words, { minHeight: wordHeight }]} onLayout={event => measure(event.nativeEvent.layout.height)}>
          <Words theme={theme} role="strong" style={[!row && s.center, s.label]}>{label}</Words>
          <Words theme={theme} role="note" color={theme.muted} style={!row && s.center}>{detail}</Words>
        </View>
      </PressFeedback>
    </Rise>
  );
}

/** What can be added to the chat. Choosing one only opens its page; nothing is posted from here. */
export function ComposerTray({ theme, log, share }: { theme: Theme; log(): void; share(): void }) {
  const stacked = useStudioFontScale() > 1.3;
  // At large text each choice becomes a row, and the tray scrolls before it could push the message field away.
  const art = useWindowDimensions().height < 640 || stacked ? chat.composer.tileArtShort : chat.composer.tileArt;
  const disc = art - 6;
  const [words, setWords] = useState(0);
  const measure = (height: number) => setWords(old => Math.max(old, height));
  const group = useRef<View>(null);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const node: unknown = group.current;
      if (node instanceof HTMLElement) node.focus({ preventScroll: true });
    } else {
      const node = findNodeHandle(group.current);
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    }
  }, []);
  return (
    <View ref={group} role="group" accessibilityLabel="Add to the chat" {...(Platform.OS === 'web' && { tabIndex: -1 as const })} style={s.tray}>
      <ScrollView style={s.scroll} contentContainerStyle={s.inside} alwaysBounceVertical={false} keyboardShouldPersistTaps="handled">
        <View style={[s.tiles, stacked && s.stacked]}>
          <Tile theme={theme} row={stacked} art={art} wordHeight={words} measure={measure} label="Log an exercise" detail="One you just did" onPress={log}>
            <View style={[s.disc, { width: disc, height: disc }]} />
            <View style={s.figure}><PaperFigure movement="squat" state="demo" size={disc} decorative /></View>
          </Tile>
          <Tile theme={theme} row={stacked} art={art} wordHeight={words} measure={measure} label="Share a workout" detail="One you’ve finished" onPress={share}><Fan height={art} /></Tile>
        </View>
        <Rise distance={56}><View style={s.note}><Caption theme={theme} icon="lock">Nothing is shared until you choose.</Caption></View></Rise>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  // Clipped at its lower edge, so the tiles come up from behind the message field.
  tray: {
    overflow: 'hidden', flexShrink: 1, minHeight: 0, marginHorizontal: -chat.gutter.wide, ...(Platform.OS === 'web' ? { outlineStyle: 'none' as never } : {}),
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  inside: { gap: v3.space.s12, paddingTop: v3.space.s12, paddingBottom: v3.space.s8, paddingHorizontal: chat.gutter.wide },
  tiles: { flexDirection: 'row', gap: v3.space.s12 },
  stacked: { flexDirection: 'column' },
  fill: { flex: 1, minWidth: 0 },
  tile: { borderRadius: crew.radius.card, paddingHorizontal: v3.space.s4, paddingTop: v3.space.s8, paddingBottom: v3.space.s12, minHeight: chat.composer.tile, boxShadow: chat.tray.lift },
  rowTile: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s12, minHeight: 0, paddingHorizontal: v3.space.s12, paddingTop: v3.space.s8, paddingBottom: v3.space.s8 },
  rowArt: { width: chat.composer.tileArtShort },
  rowWords: { flex: 1, minWidth: 0 },
  art: { alignItems: 'center', justifyContent: 'flex-end' },
  disc: { position: 'absolute', bottom: 0, borderRadius: chat.composer.tileArt, backgroundColor: crew.color.warm },
  figure: { alignItems: 'center' },
  words: { paddingTop: v3.space.s8, gap: v3.space.s2 },
  center: { textAlign: 'center' },
  label: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt23 },
  note: { alignSelf: 'center' },
});
