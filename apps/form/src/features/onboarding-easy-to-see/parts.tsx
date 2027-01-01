// Shared pieces of Easy to see. Buttons, paper and lettering are the app's own; a page is always its question, then the
// reason for it, then the answer, as one group. Nothing waits for an animation: content is readable at once.
import { useEffect, useState, type ReactNode } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Say, useLook } from './look';
import { M, motion } from './tokens';

/** Arrives a touch too big and settles. Always visible. */
export function Settle({ index = 0, from = motion.from, children, style }: { index?: number; from?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { still } = useLook();
  const scale = useSharedValue(still ? 1 : from);
  useEffect(() => { scale.value = still ? 1 : withDelay(index * motion.stagger, withSpring(1, motion.settle)); }, [index, scale, still]);
  const moved = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Reanimated.View style={[style, moved]}>{children}</Reanimated.View>;
}

export function Tick({ size = M.check, on, square }: { size?: number; on: boolean; square?: boolean }) {
  const { c } = useLook();
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28">
      {square ? <Path d="M8 1.500H20A6.500 6.500 0 0 1 26.500 8V20A6.500 6.500 0 0 1 20 26.500H8A6.500 6.500 0 0 1 1.500 20V8A6.500 6.500 0 0 1 8 1.500Z" fill={on ? c.action : 'none'} stroke={on ? c.action : c.soft} strokeWidth={M.ring} /> : <Circle cx={14} cy={14} r={12.5} fill={on ? c.action : 'none'} stroke={on ? c.action : c.soft} strokeWidth={M.ring} />}
      {on ? <Path d="M8 14.500L12.400 18.800L20.500 9.800" stroke={c.onAction} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
    </Svg>
  );
}

const GLYPHS = {
  back: 'M19 12H5M11 6L5 12L11 18', down: 'M5 9L12 16L19 9', up: 'M5 15L12 8L19 15', forward: 'M9 5L16 12L9 19', close: 'M6 6L18 18M18 6L6 18', plus: 'M12 5V19M5 12H19', minus: 'M5 12H19', swap: 'M4 9H18M14 5L18 9L14 13M20 16H6M10 12.5L6 16L10 19.5', arrow: 'M5 12H19M13 6L19 12L13 18',
  mic: 'M12 3A3 3 0 0 0 9 6V11.500A3 3 0 0 0 15 11.500V6A3 3 0 0 0 12 3ZM5.500 11.500A6.500 6.500 0 0 0 18.500 11.500M12 18V21.500M8.500 21.500H15.500', pen: 'M4 20L5 15.500L16 4.500L19.500 8L8.500 19L4 20Z',
} as const;
export type GlyphName = keyof typeof GLYPHS;
export function Glyph({ name, size = M.glyph, color, weight = M.stroke }: { name: GlyphName; size?: number; color: string; weight?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={GLYPHS[name]} stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>;
}

export function RoundButton({ glyph, label, onPress, testID, off, size = M.target }: { glyph: GlyphName; label: string; onPress: () => void; off?: boolean; testID?: string; size?: number }) {
  const { c } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off }} aria-disabled={!!off} onPress={off ? undefined : onPress}
      style={({ pressed }) => [s.round, off && s.off, pressed && s.pressed, { width: size, height: size, borderRadius: size / 2, backgroundColor: c.quiet, borderColor: c.quietLip, borderWidth: c.lineWidth }]}>
      <Glyph name={glyph} color={c.ink} />
    </Pressable>
  );
}

/** The app's button: its face sinks into its lip while a finger is down. */
export function Push({ label, onPress, testID, quiet, glyph, style, off }: { label: string; onPress: () => void; testID?: string; quiet?: boolean; glyph?: GlyphName; style?: StyleProp<ViewStyle>; off?: boolean }) {
  const { c } = useLook();
  const ink = quiet ? c.ink : c.onAction;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off }} aria-disabled={!!off} onPress={off ? undefined : onPress} style={style}>
      {({ pressed }) => (
        <View style={[s.lip, { backgroundColor: quiet ? c.quietLip : c.lip }, off && s.off]}>
          <View style={[s.face, { backgroundColor: quiet ? c.quiet : c.action, borderColor: c.quietLip, borderWidth: quiet && c.quiet === c.tile ? c.lineWidth : 0 }, pressed && s.sunk]}>
            {glyph ? <Glyph name={glyph} color={ink} /> : null}
            <Say role="strong" color={ink} align="center" style={s.shrink}>{label}</Say>
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** A quiet action in words, with a full-size target. */
export function TextButton({ label, onPress, testID, align = 'left', plain }: { label: string; onPress: () => void; testID?: string; align?: 'center' | 'left'; /** Quieter still: for passing a question. */ plain?: boolean }) {
  const { c } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.text, align === 'center' && s.centre, pressed && s.faded]}>
      <Say role={plain ? 'body' : 'strong'} align={align} color={plain ? c.soft : c.action} style={s.line}>{label}</Say>
    </Pressable>
  );
}

/** The question: the largest words on the page, with its reason, always right above the answer. */
export function Question({ title, children, testID = 'ets-question' }: { title: string; children?: ReactNode; testID?: string }) {
  return (
    <View style={s.question}>
      <Say role="title" accessibilityRole="header" testID={testID}>{title}</Say>
      {typeof children === 'string' ? <Say role="lead" soft>{children}</Say> : children}
    </View>
  );
}

/** One answer in a list: its picture, its words, and a tick. */
export function Choice({ title, detail, art, on, onPress, testID, role = 'radio', children }: { title: string; detail?: string | null; art?: ReactNode; on: boolean; onPress: () => void; testID?: string; role?: 'radio' | 'checkbox'; /** Opens under the answer once it is chosen. */ children?: ReactNode }) {
  const { c } = useLook();
  return (
    <View style={[s.choice, { backgroundColor: on ? c.chosen : c.tile, borderColor: on ? c.chosenEdge : c.line, borderWidth: on ? M.chosenRing : c.lineWidth }]}>
      <Pressable testID={testID} accessibilityRole={role} accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={detail ? `${title}. ${detail}` : title} onPress={onPress} style={({ pressed }) => [s.choiceRow, pressed && s.faded]}>
        {art}
        <View style={s.choiceWords}>
          <Say role="strong">{title}</Say>
          {detail ? <Say role="small" soft>{detail}</Say> : null}
        </View>
        <Tick on={on} square={role === 'checkbox'} />
      </Pressable>
      {children}
    </View>
  );
}

export function Chip({ label, on, onPress, testID, role = 'checkbox', accessibilityLabel, style }: { label: string; on: boolean; onPress: () => void; testID?: string; role?: 'radio' | 'checkbox'; accessibilityLabel?: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ checked: on }} aria-checked={on} onPress={onPress}
      style={({ pressed }) => [s.chip, { backgroundColor: on ? c.action : c.tile, borderColor: on ? c.action : c.line, borderWidth: c.lineWidth }, pressed && s.pressed, style]}>
      <Say role={on ? 'strong' : 'body'} align="center" color={on ? c.onAction : c.ink}>{label}</Say>
    </Pressable>
  );
}
export const Chips = ({ children, role }: { children: ReactNode; role?: 'radiogroup' }) => <View accessibilityRole={role} style={s.chips}>{children}</View>;

/** What the app does with the answer, in view for everyone. */
export function Panel({ children, tone = 'quiet', testID }: { children: ReactNode; tone?: 'quiet' | 'care'; testID?: string }) {
  const { c } = useLook();
  return <View testID={testID} accessibilityLiveRegion="polite" style={[s.panel, { backgroundColor: tone === 'care' ? c.care : c.quiet, borderColor: c.line, borderWidth: c.quiet === c.tile ? c.lineWidth : 0 }]}>{children}</View>;
}

export type Explain = Readonly<{ title: string; body: readonly string[]; points?: readonly string[]; after?: string; close?: string; /** A second way on, such as leaving a question out. */ other?: { label: string; onPress: () => void; testID: string }; source?: { text: string; url: string } }>;

/** More detail, opened from a question people really have. Never a lone question mark. */
export function Wonder({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const { c } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.wonder, pressed && s.faded]}>
      <Say role="strong" color={c.action} style={[s.shrink, s.line]}>{label}</Say>
      <Glyph name="forward" size={M.glyphSmall} color={c.action} />
    </Pressable>
  );
}

/** A sheet that rises from the bottom, always closable from the top and the bottom. */
export function Sheet({ visible, title, onClose, children, testID, closeLabel = 'Got it', onDone, footer }: { visible: boolean; title: string; onClose: () => void; children: ReactNode; testID?: string; closeLabel?: string; /** What the main button does when it is more than closing. */ onDone?: () => void; footer?: ReactNode }) {
  const look = useLook();
  const { c } = look;
  if (!visible) return null;
  const inner = (
    <View style={s.layer} testID={testID} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[s.scrim, { backgroundColor: c.scrim }]} />
      <Rise still={look.still}>
        <View style={[s.sheet, { backgroundColor: c.page, maxHeight: look.height * M.sheetTall }]}>
          <View style={s.sheetHead}>
            <Say role="head" accessibilityRole="header" style={s.fill}>{title}</Say>
            <RoundButton glyph="close" label="Close" onPress={onClose} testID={testID ? `${testID}-close` : undefined} />
          </View>
          <ScrollView contentContainerStyle={s.sheetBody} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          <View style={s.sheetFoot}>
            <Push label={closeLabel} onPress={onDone ?? onClose} testID={testID ? `${testID}-done` : undefined} />
            {footer}
          </View>
        </View>
      </Rise>
    </View>
  );
  // On the web the design sits in a phone-sized frame, so the sheet stays inside it; phones use a real modal.
  return Platform.OS === 'web' ? inner : <Modal visible transparent animationType="none" onRequestClose={onClose}>{inner}</Modal>;
}

function Rise({ still, children }: { still: boolean; children: ReactNode }) {
  const y = useSharedValue(still ? 0 : M.rise);
  useEffect(() => { y.value = still ? 0 : withSpring(0, motion.settle); }, [still, y]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Reanimated.View style={moved}>{children}</Reanimated.View>;
}

export function ExplainSheet({ item, onClose }: { item: Explain | null; onClose: () => void }) {
  const { c } = useLook();
  return (
    <Sheet visible={!!item} title={item?.title ?? ''} onClose={onClose} testID="ets-explain" closeLabel={item?.close}
      footer={item?.other ? <TextButton plain align="center" label={item.other.label} testID={item.other.testID} onPress={() => { onClose(); item.other?.onPress(); }} /> : null}>
      {item?.body.map((line) => <Say key={line}>{line}</Say>)}
      {item?.points?.map((point) => <View key={point} style={s.point}><View style={[s.dot, { backgroundColor: c.action }]} /><Say role="strong" style={s.fill}>{point}</Say></View>)}
      {item?.after ? <Say>{item.after}</Say> : null}
      {item?.source ? <Source {...item.source} /> : null}
    </Sheet>
  );
}

function Source({ text, url }: { text: string; url: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`Open source: ${text}`} onPress={() => { Linking.openURL(url).catch(() => setFailed(true)); }} style={s.text}>
      <Say role="small" soft style={s.line}>{failed ? `Couldn’t open it. The address is ${url}` : `Source: ${text}`}</Say>
    </Pressable>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 }, shrink: { flexShrink: 1 }, line: { textDecorationLine: 'underline' }, off: { opacity: M.off }, faded: { opacity: M.faded }, pressed: { transform: [{ scale: M.pressed }] },
  round: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  lip: { borderRadius: M.radius, paddingBottom: M.lipHeight }, sunk: { transform: [{ translateY: M.lipHeight }] },
  face: { minHeight: M.button, borderRadius: M.radius, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: M.tight, paddingHorizontal: M.gutter, paddingVertical: M.tight },
  text: { minHeight: M.target, justifyContent: 'center', alignSelf: 'flex-start' }, centre: { alignSelf: 'center' },
  question: { gap: M.tight, paddingBottom: M.gap },
  choice: { borderRadius: M.tile, overflow: 'hidden' }, choiceRow: { flexDirection: 'row', alignItems: 'center', gap: M.tight + M.hair, minHeight: M.row, paddingHorizontal: M.gap, paddingVertical: M.tight }, choiceWords: { flex: 1, gap: M.hair / 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: M.chipGap }, chip: { minHeight: M.target, borderRadius: M.radius, paddingHorizontal: M.chipPad, paddingVertical: M.tight, alignItems: 'center', justifyContent: 'center' },
  panel: { borderRadius: M.tile, padding: M.gap, gap: M.tight },
  wonder: { flexDirection: 'row', alignItems: 'center', gap: M.hair, minHeight: M.target, alignSelf: 'flex-start' },
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end', zIndex: M.gutter }, scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  sheet: { borderTopLeftRadius: M.sheet, borderTopRightRadius: M.sheet, paddingTop: M.gutter }, sheetHead: { flexDirection: 'row', alignItems: 'flex-start', gap: M.gap, paddingHorizontal: M.gutter, paddingBottom: M.tight },
  sheetBody: { paddingHorizontal: M.gutter, paddingVertical: M.tight, gap: M.gap }, sheetFoot: { paddingHorizontal: M.gutter, paddingTop: M.tight, paddingBottom: M.wide, gap: M.hair },
  point: { flexDirection: 'row', gap: M.gap, alignItems: 'flex-start' }, dot: { width: M.tight, height: M.tight, borderRadius: M.hair, marginTop: M.tight },
});
