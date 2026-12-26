// The small set of pieces that every filming screen shares: big words that read from across a room, round and pill
// controls that sit on the picture, the line that says this is a sample, and a sheet that settles up from the edge.
import { type ReactNode, useEffect, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../shared/icons';
import { haptic } from '../../shared/motion';
import { useReduceMotion } from '../../shared/motionProvider';
import { GradientFill, OverFill, T, useFlowEnv, useGlyph, type TProps } from '../kit';
import { scan } from './scan.tokens';

const C = scan.control;
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

/** Text in the picture: it starts far above body size, so it grows with the text setting up to its own cap. */
export function Words({ size, line, cap = scan.words.cap, style, ...rest }: TProps & { size: number; line: number; cap?: number; style?: StyleProp<TextStyle> }) {
  const { fontScale } = useFlowEnv();
  const factor = Math.min(Math.max(fontScale, 1), cap);
  return <T fixed {...rest} style={[{ fontSize: size * factor, lineHeight: line * factor }, style]} />;
}

/** How much a control's label grows: enough to read, never so much that the picture is lost. */
export function useControlScale() {
  const { fontScale } = useFlowEnv();
  return Math.min(Math.max(fontScale, 1), scan.words.controlCap);
}

/** The step's name for assistive tech, spoken when a step opens. */
export function useStepName(name: string) {
  useEffect(() => { AccessibilityInfo.announceForAccessibility(name); }, [name]);
}

/** A large pill on the picture. `main` is the luminous action; `quiet` is paper; `bare` is words with a full target. */
export function Pill({ label, onPress, kind = 'main', icon, calm, cap, testID, style, accessibilityLabel }: {
  label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'bare'; icon?: IconName; calm?: boolean; cap?: number; testID?: string;
  style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
  const grown = useControlScale();
  const scale = Math.min(grown, cap ?? (kind === 'bare' ? scan.words.bareCap : grown));
  const glyph = useGlyph('standard');
  const ink = kind === 'main' ? scan.color.onAction : calm ? scan.color.secondary : scan.color.ink;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
      onPress={() => { haptic(kind === 'main' ? 'light' : 'selection'); onPress(); }}
      style={({ pressed }) => [s.pill, kind === 'main' ? s.main : kind === 'quiet' ? s.quiet : s.bare, pressed && (kind === 'main' ? s.mainPressed : s.quietPressed), style]}>
      {({ pressed }) => (
        <>
          {kind === 'main' ? <GradientFill stops={pressed ? scan.gradient.actionPressed : scan.gradient.action} radius={C.radius} /> : null}
          {icon ? <OverFill><Icon name={icon} size={glyph} color={ink} /></OverFill> : null}
          <T fixed role="button" style={[s.pillLabel, { color: ink, fontSize: scan.words.control.size * scale, lineHeight: scan.words.control.line * scale }]}>{label}</T>
        </>
      )}
    </Pressable>
  );
}

/** Round paper control with a 44 pt target. */
export function Round({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.round, pressed && s.quietPressed]}>
      <Icon name={icon} color={scan.color.ink} />
    </Pressable>
  );
}

/** The top of every filming screen: the way out, then whatever the step puts beside it. */
export function TopRow({ onClose, children, closeLabel = 'Close filming' }: { onClose: () => void; children?: ReactNode; closeLabel?: string }) {
  const { gutter, compact } = useFlowEnv();
  return (
    <View style={[s.topRow, compact && s.topRowTight, { paddingHorizontal: gutter }]}>
      <Round icon="x" label={closeLabel} onPress={onClose} testID="scan-close" />
      {children}
    </View>
  );
}

/** Says plainly that the picture is a sample. It is always on screen with the picture. */
export function SampleNote({ text = 'Sample view', testID = 'scan-sample' }: { text?: string; testID?: string }) {
  const { compact } = useFlowEnv();
  return (
    <View style={[s.sample, compact && s.sampleTight]} testID={testID}>
      <T fixed role="caption" tone="ink" accessibilityLabel={`${text}. Drawn with the paper figure. No camera is on.`}>{text}</T>
    </View>
  );
}

/* ---------------- sheets ---------------- */

/** A paper sheet that comes up from the bottom edge and settles into place. The page behind it stays where it was. */
export function Sheet({ title, onClose, closeLabel, children, testID, footer, scrollKey }: {
  title: string; onClose: () => void; closeLabel: string; children: ReactNode; testID: string; footer?: ReactNode; scrollKey?: string;
}) {
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const drop = useSharedValue(reduce ? 0 : scan.motion.sheetFrom);
  useEffect(() => { drop.value = reduce ? 0 : withSpring(0, scan.motion.sheet); }, [drop, reduce]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: drop.value }] }));
  return (
    <View testID={testID} style={s.scrim} onAccessibilityEscape={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={s.scrimTouch} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.sheetHost}>
        <Reanimated.View accessibilityViewIsModal style={[s.sheet, { paddingBottom: scan.sheet.padBottom + insets.bottom + scan.motion.sheetFrom, marginBottom: -scan.motion.sheetFrom }, motion]}>
          <View style={s.handle} {...hidden} />
          <ScrollView key={scrollKey} style={s.sheetScroll} contentContainerStyle={s.sheetBody} keyboardShouldPersistTaps="handled">
            <T role="sectionTitle" accessibilityRole="header" accessibilityLiveRegion="polite">{title}</T>
            {children}
          </ScrollView>
          {footer ? <View style={s.sheetFooter}>{footer}</View> : null}
        </Reanimated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** One way on from a sheet: a soft leaf with a round mark, big enough to tap without aiming. */
export function SheetChoice({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={() => { haptic('selection'); onPress(); }}
      style={({ pressed }) => [s.choice, pressed && s.choicePressed]}>
      <View style={s.choiceIcon}><Icon name={icon} color={scan.color.ink} /></View>
      <T role="bodyStrong" style={s.fill}>{label}</T>
    </Pressable>
  );
}

/** Milliseconds since the clock was started, kept across pauses. It only ticks while `running`. */
export function useClock(running: boolean, start = 0): number {
  const [ms, setMs] = useState(start);
  useEffect(() => {
    if (!running) return undefined;
    let last: number | null = null;
    let frame = requestAnimationFrame(function tick(now: number) {
      const passed = last === null ? 0 : now - last;
      last = now;
      if (passed) setMs((value) => value + passed);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);
  return ms;
}

const s = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  pill: {
    minHeight: scan.room.controls.height, paddingHorizontal: C.padX, paddingVertical: C.padY, borderRadius: C.radius, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: C.gap,
  },
  main: { backgroundColor: scan.color.action, boxShadow: scan.shadow.action },
  mainPressed: { boxShadow: scan.shadow.actionPressed },
  quiet: { backgroundColor: scan.color.glass, boxShadow: scan.shadow.chip },
  bare: { minHeight: scan.room.controls.quietHeight, backgroundColor: scan.color.clear },
  quietPressed: { backgroundColor: scan.color.selectionPressed },
  pillLabel: { textAlign: 'center', flexShrink: 1 },
  round: {
    width: C.round, height: C.round, borderRadius: C.radius, alignItems: 'center', justifyContent: 'center', backgroundColor: scan.color.glass,
    boxShadow: scan.shadow.chip,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: scan.gap.block, minHeight: scan.room.topRow },
  sampleTight: { paddingHorizontal: C.chipPadXTight },
  topRowTight: { gap: scan.gap.tight },
  sample: {
    minHeight: C.chipHeight, justifyContent: 'center', paddingHorizontal: C.chipPadX, borderRadius: C.radius, backgroundColor: scan.color.glass, boxShadow: scan.shadow.chip,
  },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: scan.color.scrim, justifyContent: 'flex-end', overflow: 'hidden' },
  scrimTouch: { ...StyleSheet.absoluteFill },
  sheetHost: { flex: 1, justifyContent: 'flex-end', pointerEvents: 'box-none' },
  sheet: {
    maxHeight: scan.sheet.maxHeight, paddingTop: scan.sheet.padTop, backgroundColor: scan.color.sheet,
    borderTopLeftRadius: scan.sheet.radius, borderTopRightRadius: scan.sheet.radius, borderCurve: 'continuous', boxShadow: scan.shadow.sheet,
  },
  handle: { width: scan.sheet.handle.width, height: scan.sheet.handle.height, borderRadius: C.radius, backgroundColor: scan.color.selectionPressed, alignSelf: 'center' },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetBody: { paddingHorizontal: scan.sheet.padX, paddingTop: scan.sheet.gap, paddingBottom: scan.sheet.tight, gap: scan.sheet.gap },
  sheetFooter: { paddingHorizontal: scan.sheet.padX, paddingTop: scan.sheet.tight },
  choice: {
    minHeight: scan.sheet.rowHeight, flexDirection: 'row', alignItems: 'center', gap: scan.sheet.rowGap, paddingHorizontal: scan.sheet.rowPadX,
    paddingVertical: scan.sheet.tight, borderRadius: scan.sheet.rowRadius, borderCurve: 'continuous', backgroundColor: scan.color.selection,
  },
  choicePressed: { backgroundColor: scan.color.selectionPressed },
  choiceIcon: {
    width: scan.sheet.icon, height: scan.sheet.icon, borderRadius: C.radius, alignItems: 'center', justifyContent: 'center', backgroundColor: scan.color.sheet,
  },
});
