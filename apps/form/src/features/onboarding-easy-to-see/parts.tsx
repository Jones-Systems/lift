// Shared pieces of Easy to see: things that settle into focus, big round-ended tiles, the Next button, the small
// filled question mark and the sheet it opens. Nothing here waits for an animation: content is readable at once.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Thing, type ThingName } from './art/Thing';
import { Say, useLook } from './look';
import { focus, measure as M } from './tokens';

/** Arrives slightly too big and settles, like a picture coming into focus. Always visible. */
export function Settle({ index = 0, from = focus.from, children, style }: { index?: number; from?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { still } = useLook();
  const scale = useSharedValue(still ? 1 : from);
  useEffect(() => {
    if (still) { scale.value = 1; return; }
    scale.value = withDelay(index * focus.stagger, withSpring(1, focus.spring));
  }, [index, scale, still]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>;
}

/** Hops once whenever `on` changes: the picture's answer to an answer. */
export function Hop({ on, children, style, lift = 7 }: { on: unknown; children: ReactNode; style?: StyleProp<ViewStyle>; lift?: number }) {
  const { still } = useLook();
  const y = useSharedValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (still) return;
    y.value = withSequence(withTiming(-lift, { duration: 130 }), withSpring(0, focus.hop));
  }, [on, lift, still, y]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scaleY: 1 + y.value / -220 }] }));
  return <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>;
}

export function Tick({ size, color, back }: { size: number; color: string; back: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 34 34">
      <Circle cx={17} cy={17} r={17} fill={back} />
      <Path d="M9.5 17.8 L14.8 23 L25 11.8" stroke={color} strokeWidth={4.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

type GlyphName = 'next' | 'back' | 'down' | 'close' | 'plus' | 'minus' | 'swap' | 'eye' | 'question';
const GLYPHS: Record<GlyphName, string> = {
  next: 'M5 12 H19 M13 6 L19 12 L13 18', back: 'M19 12 H5 M11 6 L5 12 L11 18', down: 'M12 5 V19 M6 13 L12 19 L18 13',
  close: 'M6 6 L18 18 M18 6 L6 18', plus: 'M12 5 V19 M5 12 H19', minus: 'M5 12 H19',
  swap: 'M4 9 H18 M14 5 L18 9 L14 13 M20 16 H6 M10 12.5 L6 16 L10 19.5',
  eye: 'M2.5 12 C6 5.8 18 5.8 21.5 12 C18 18.2 6 18.2 2.5 12 Z M12 9.2 A2.8 2.8 0 1 1 11.99 9.2',
  question: 'M8.6 9.2 C8.6 4.8 15.6 4.9 15.4 9.2 C15.2 12 12 11.8 12 14.8 M12 18.6 V18.7',
};
export function Glyph({ name, size, color, weight = 2.8 }: { name: GlyphName; size: number; color: string; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={GLYPHS[name]} stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export function RoundButton({ glyph, label, onPress, testID, filled, off, size = M.target }: { glyph: GlyphName; label: string; onPress: () => void; off?: boolean; testID?: string; filled?: boolean; size?: number }) {
  const { c } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off }} aria-disabled={!!off} onPress={off ? undefined : onPress}
      style={({ pressed }) => [s.round, off && s.off, {
        width: size, height: size, borderRadius: size / 2, backgroundColor: filled ? c.action : c.tile, borderColor: c.edge, borderWidth: c.edgeWidth,
        transform: [{ scale: pressed ? 0.93 : 1 }],
      }]}>
      <Glyph name={glyph} size={size * 0.52} color={filled ? c.onAction : c.ink} />
    </Pressable>
  );
}

/** The one big button. */
export function BigButton({ label, onPress, testID, quiet, glyph = 'next' }: { label: string; onPress: () => void; testID?: string; quiet?: boolean; glyph?: GlyphName | null }) {
  const look = useLook();
  const { c } = look;
  const ink = quiet ? c.ink : c.onAction;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [s.button, quiet ? { backgroundColor: c.tile, borderColor: c.edge, borderWidth: c.edgeWidth } : { backgroundColor: c.action }, { transform: [{ scale: pressed ? 0.975 : 1 }] }]}>
      <Say role="strong" color={ink} align="center" style={[s.shrink, { fontSize: Math.min(look.px('strong') * 1.08, 30) }]}>{label}</Say>
      {glyph ? <View style={s.keep}><Glyph name={glyph} size={Math.min(look.px('strong') * 1.25, M.check)} color={ink} /></View> : null}
    </Pressable>
  );
}

/** A large, round-ended choice. The picture is allowed out of the top of the tile. */
export function Tile({ title, detail, art, on, onPress, testID, role = 'radio', style, across }: {
  title: string; detail?: string; art?: ReactNode; on: boolean; onPress: () => void; testID?: string; role?: 'radio' | 'checkbox'; style?: StyleProp<ViewStyle>;
  /** Picture beside the words instead of above them. */
  across?: boolean;
}) {
  const look = useLook();
  const { c } = look;
  const ink = on ? c.onChosen : c.tileInk;
  const longest = Math.max(...title.split(' ').map((word) => word.length));
  const fits = Math.min(look.px('strong'), (look.width - M.gutter * 2 - (look.small ? M.besideSmall : M.besideWords)) / (longest * M.letter));
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={detail ? `${title}. ${detail}` : title} onPress={onPress}
      style={({ pressed }) => [s.tile, across && s.across, across && look.small && look.roomy && s.snug, {
        backgroundColor: on ? c.chosen : c.tile, borderColor: c.edge, borderWidth: c.edgeWidth ? (on ? c.edgeWidth + 2 : c.edgeWidth) : 0,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      }, style]}>
      {art ? <Hop on={on}>{art}</Hop> : null}
      <View style={across ? s.fill : null}>
        <Say role="strong" color={ink} align={across ? 'left' : 'center'} style={across && look.roomy ? { fontSize: fits, lineHeight: fits * M.wordLine } : null}>{title}</Say>
        {detail ? <Say role="small" color={ink} align={across ? 'left' : 'center'}>{detail}</Say> : null}
      </View>
      {on ? <View style={across ? null : s.tick}><Settle from={1.12}><Tick size={M.check} color={c.onTick} back={c.tick} /></Settle></View> : across ? <View style={[s.blank, { borderColor: c.tileInk }]} /> : null}
    </Pressable>
  );
}

export type Explain = Readonly<{ title: string; picture?: ThingName; body: readonly string[]; points?: readonly string[]; after?: string; close?: string; choices?: readonly { label: string; said: string }[]; source?: { text: string; url: string } }>;

/** The small filled question mark. Its words say what it answers. */
export function Ask({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const look = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.ask, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={[s.askDot, { backgroundColor: look.c.action }]}><Glyph name="question" size={24} color={look.c.onAction} weight={3} /></View>
      <Say role="body" style={[s.shrink, s.under]}>{label}</Say>
    </Pressable>
  );
}

/** A sheet that rises from the bottom, always closable from a big button at the top and the bottom. */
export function BigSheet({ visible, title, onClose, children, testID, closeLabel = 'Got it' }: { visible: boolean; title: string; onClose: () => void; children: ReactNode; testID?: string; closeLabel?: string }) {
  const look = useLook();
  const { c, still } = look;
  if (!visible) return null;
  const inner = (
    <View style={s.sheetLayer} testID={testID} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[s.scrim, { backgroundColor: c.scrim }]} />
      <Rise still={still}>
        <View style={[s.sheet, { backgroundColor: look.light === 'evening' ? c.page.mint : c.page.cream, borderColor: c.edge, borderTopWidth: c.edgeWidth, maxHeight: look.height * 0.9 }]}>
          <View style={s.sheetHead}>
            <Say role="title" accessibilityRole="header" style={[s.fill, { fontSize: look.px('title') * 0.82, lineHeight: look.px('title') * 0.92 }]}>{title}</Say>
            <RoundButton glyph="close" label="Close" onPress={onClose} testID={testID ? `${testID}-close` : undefined} />
          </View>
          <ScrollView contentContainerStyle={s.sheetBody}>
            {children}
            <BigButton label={closeLabel} glyph={null} onPress={onClose} testID={testID ? `${testID}-done` : undefined} />
          </ScrollView>
        </View>
      </Rise>
    </View>
  );
  // On the web the design sits in a phone-sized frame, so the sheet stays inside it; phones use a real modal.
  return Platform.OS === 'web' ? inner : <Modal visible transparent animationType="none" onRequestClose={onClose}>{inner}</Modal>;
}

function Rise({ still, children }: { still: boolean; children: ReactNode }) {
  const y = useSharedValue(still ? 0 : 60);
  useEffect(() => { y.value = still ? 0 : withSpring(0, focus.spring); }, [still, y]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Reanimated.View style={motion}>{children}</Reanimated.View>;
}

export function ExplainSheet({ item, onClose }: { item: Explain | null; onClose: () => void }) {
  const { c } = useLook();
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => { setSaid(null); }, [item]);
  return (
    <BigSheet visible={!!item} title={item?.title ?? ''} onClose={onClose} testID="ets-explain" closeLabel={item?.close}>
      {item?.picture ? <View style={s.shown}><Thing name={item.picture} size={M.shown} /></View> : null}
      {item?.body.map((line) => <Say key={line} role="body">{line}</Say>)}
      {item?.points?.map((point) => (
        <View key={point} style={s.point}><View style={[s.dot, { backgroundColor: c.ink }]} /><Say role="strong" style={s.fill}>{point}</Say></View>
      ))}
      {item?.after ? <Say role="body">{item.after}</Say> : null}
      {item?.choices?.map((choice) => <BigButton key={choice.label} label={choice.label} glyph={null} quiet onPress={() => setSaid(choice.said)} testID={`ets-${choice.label.split(' ').pop()?.toLowerCase()}`} />)}
      {said ? <Settle key={said} from={1.05}><Say role="strong" accessibilityLiveRegion="polite">{said}</Say></Settle> : null}
      {item?.source ? (
        <Pressable accessibilityRole="link" accessibilityLabel={`Open source: ${item.source.text}`} onPress={() => void Linking.openURL(item.source?.url ?? '')} style={s.link}>
          <Say role="small" style={s.under}>{`Source: ${item.source.text}`}</Say>
        </Pressable>
      ) : null}
    </BigSheet>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  keep: { flexShrink: 0 },
  snug: { gap: M.tight, paddingHorizontal: M.tight + M.tight / 2 },
  under: { textDecorationLine: 'underline' },
  off: { opacity: M.off },
  round: { alignItems: 'center', justifyContent: 'center' },
  button: { minHeight: M.button, borderRadius: M.button / 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: M.tight, paddingHorizontal: M.wide, paddingVertical: M.tight },
  tile: { borderRadius: M.tileRadius, padding: M.gap, minHeight: M.button, alignItems: 'center', justifyContent: 'flex-end', gap: M.tight },
  across: { flexDirection: 'row', justifyContent: 'flex-start', gap: M.gap },
  tick: { position: 'absolute', top: -M.tight, right: -M.tight / 2 },
  blank: { width: M.check, height: M.check, borderRadius: M.check / 2, borderWidth: M.ring },
  ask: { flexDirection: 'row', alignItems: 'center', gap: M.tight, minHeight: M.target, alignSelf: 'flex-start' },
  askDot: { width: M.help, height: M.help, borderRadius: M.help / 2, alignItems: 'center', justifyContent: 'center' },
  sheetLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end', zIndex: M.gutter },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  sheet: { borderTopLeftRadius: M.sheetRadius, borderTopRightRadius: M.sheetRadius, paddingTop: M.gutter },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', gap: M.gap, paddingHorizontal: M.gutter, paddingBottom: M.tight },
  sheetBody: { paddingHorizontal: M.gutter, paddingBottom: M.wide, gap: M.gap },
  point: { flexDirection: 'row', gap: M.gap, alignItems: 'flex-start' },
  dot: { width: M.bead, height: M.bead, borderRadius: M.bead / 2, marginTop: M.bead * 0.7 },
  shown: { alignItems: 'center' },
  link: { minHeight: M.target, justifyContent: 'center' },
});
