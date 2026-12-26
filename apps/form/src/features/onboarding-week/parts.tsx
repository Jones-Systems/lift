// The pieces every step is built from: text that scales, buttons, the filled question-mark, and a sheet whose top
// edge is the same silk as the week. Nothing here knows about a particular question.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon, type IconName } from '../shared/icons';
import { fallbackWidth, motion, S, scaleCap, sheetMax, shortTitle, space, standard, type, type Palette, type TypeRole } from './weektokens';

export type Look = Readonly<{ p: Palette; easier: boolean; scale: number; large: boolean; still: boolean; width: number; short: boolean }>;
const LookContext = createContext<Look>({ p: standard, easier: false, scale: 1, large: false, still: true, width: fallbackWidth, short: false });
export const LookProvider = LookContext.Provider;
export const useLook = () => useContext(LookContext);

export type Tone = 'ink' | 'soft' | 'action' | 'onAction' | 'careInk' | 'good';

export function T({ role = 'body', tone = 'ink', center, style, children, ...rest }: Omit<TextProps, 'role'> & { role?: TypeRole; tone?: Tone; center?: boolean; style?: StyleProp<TextStyle>; children: ReactNode }) {
  const { p, scale, short } = useLook();
  const base = type[role];
  const cap = scaleCap[role] ?? 3;
  const by = Math.min(scale, cap) * (short && (role === 'title' || role === 'hero') ? shortTitle : 1);
  return (
    <Text {...rest} maxFontSizeMultiplier={cap} style={[base, { fontSize: base.fontSize * by, lineHeight: base.lineHeight * by, color: p[tone] }, center && { textAlign: 'center' }, style]}>
      {children}
    </Text>
  );
}

/** Items land one after another, as if set down by the swell. They are in place and tappable from the first frame. */
export function Land({ at = 0, children, style }: { at?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { still } = useLook();
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => { v.value = still ? 1 : withDelay(at * 45, withSpring(1, { stiffness: 150, damping: 14, mass: 0.8 })); }, [at, still, v]);
  const moving = useAnimatedStyle(() => ({
    opacity: 0.4 + 0.6 * Math.min(1, v.value),
    transform: [{ translateY: (1 - v.value) * 26 }, { rotate: `${(1 - v.value) * (at % 2 ? 1.6 : -1.6)}deg` }],
  }));
  return <Reanimated.View style={[style, moving]}>{children}</Reanimated.View>;
}

/** A small spring for the thing that was just touched. */
export function useBounce(on: unknown) {
  const { still } = useLook();
  const v = useSharedValue(1);
  const [first, setFirst] = useState(true);
  useEffect(() => {
    if (first) { setFirst(false); return; }
    if (still) return;
    v.value = 0.97;
    v.value = withSpring(1, { stiffness: 300, damping: 18, mass: 0.7 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, still]);
  return useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
}

export function Button({ label, onPress, icon, testID, waiting, hint }: { label: string; onPress: () => void; icon?: IconName; testID: string; waiting?: boolean; hint?: string }) {
  const { p, easier, scale } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: !!waiting }} disabled={waiting} onPress={onPress}
      style={({ pressed }) => [S.button, { backgroundColor: waiting ? p.quiet : pressed ? p.actionPressed : p.action }, easier && waiting && { borderWidth: space.xxs, borderColor: p.edge }]}>
      <T role="button" tone={waiting ? 'soft' : 'onAction'} center style={{ flexShrink: 1 }}>{label}</T>
      {icon && !waiting ? <Icon name={icon} size={20 * iconBy(scale)} color={p.onAction} /> : null}
    </Pressable>
  );
}

export function QuietButton({ label, onPress, testID, icon, hint, filled }: { label: string; onPress: () => void; testID: string; icon?: IconName; hint?: string; filled?: boolean }) {
  const { p, scale } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress}
      style={({ pressed }) => [S.textButton, S.row, { gap: space.s }, (filled || pressed) && { backgroundColor: pressed ? p.quietPressed : p.quiet }]}>
      {icon ? <Icon name={icon} size={19 * iconBy(scale)} color={p.action} /> : null}
      <T role="strong" tone="action" center style={{ flexShrink: 1 }}>{label}</T>
    </Pressable>
  );
}

export function RoundButton({ icon, label, onPress, testID, disabled, quiet }: { icon: IconName; label: string; onPress: () => void; testID: string; disabled?: boolean; quiet?: boolean }) {
  const { p, scale } = useLook();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [S.round, !quiet && { backgroundColor: pressed ? p.quietPressed : p.quiet }, disabled && S.off]}>
      <Icon name={icon} size={22 * iconBy(scale)} color={p.action} />
    </Pressable>
  );
}

/** The small filled question-mark. Opens a short explanation. */
export function Help({ about, onPress, testID }: { about: string; onPress: () => void; testID: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={about} onPress={onPress} style={S.help}>
      {({ pressed }) => <HelpDot pressed={pressed} />}
    </Pressable>
  );
}

export function HelpDot({ pressed }: { pressed?: boolean }) {
  const { p } = useLook();
  return <View style={[S.helpDot, { backgroundColor: pressed ? p.actionPressed : p.action }]}><Text allowFontScaling={false} style={[type.strong, { color: p.onAction }]}>?</Text></View>;
}

export function Heading({ title, about, onHelp, role = 'title' }: { title: string; about?: string; onHelp?: () => void; role?: TypeRole }) {
  return (
    <View style={S.titleRow}>
      <T role={role} accessibilityRole="header" style={S.fill}>{title}</T>
      {about && onHelp ? <Help about={about} onPress={onHelp} testID="week-help" /> : null}
    </View>
  );
}

export function Chip({ label, on, onPress, testID, role = 'checkbox' }: { label: string; on: boolean; onPress: () => void; testID: string; role?: 'checkbox' | 'radio' }) {
  const { p } = useLook();
  const bounce = useBounce(on);
  return (
    <Reanimated.View style={[S.whole, bounce]}>
      <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={onPress}
        style={({ pressed }) => [S.chip, { borderColor: on ? p.action : p.edge, backgroundColor: on ? p.action : pressed ? p.quiet : p.pick }]}>
        {on ? <Icon name="check" size={18} color={p.onAction} /> : null}
        <T role="strong" tone={on ? 'onAction' : 'ink'} style={S.shrink}>{label}</T>
      </Pressable>
    </Reanimated.View>
  );
}

const APath = Reanimated.createAnimatedComponent(Path);

/** Icons grow with the words beside them, a little less. */
export const iconBy = (scale: number) => Math.min(1.5, Math.max(1, scale));

function edgePath(width: number, top: number, sway: number, phase: number, floor: number): string {
  'worklet';
  const n = 16;
  const step = width / n;
  let d = `M0 ${floor}L0 ${top + Math.sin(phase) * sway}`;
  let px = 0;
  let py = top + Math.sin(phase) * sway;
  for (let i = 1; i <= n; i += 1) {
    const x = i * step;
    const y = top + Math.sin(phase + (x / width) * 5.4) * sway;
    d += `Q${px} ${py} ${(px + x) / 2} ${(py + y) / 2}`;
    px = x; py = y;
  }
  return `${d}L${width} ${py}L${width} ${floor}Z`;
}

/** A sheet of the same silk. Its edge ripples as it arrives, then lies still. */
export function SilkSheet({ title, onClose, children, colours, testID, footer }: { title: string; onClose: () => void; children: ReactNode; colours: readonly string[]; testID: string; footer?: ReactNode }) {
  const { p, still, width } = useLook();
  const v = useSharedValue(still ? 1 : 0);
  const shade = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    v.value = withSpring(1, { stiffness: 130, damping: 13, mass: 0.9 });
    shade.value = withTiming(1, { duration: motion.sheet });
  }, [shade, still, v]);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return undefined;
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - v.value) * 420 }] }));
  const dim = useAnimatedStyle(() => ({ opacity: 0.42 * shade.value }));
  const edges = [0, 1, 2].map((k) => ({ k, fill: k === 2 ? p.page : colours[k] ?? p.sun }));
  return (
    <View style={[S.abs, S.layer]} testID={testID} accessibilityViewIsModal aria-modal>
      <Reanimated.View style={[S.abs, { backgroundColor: p.scrim }, dim]}>
        <Pressable style={S.fill} accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} testID={`${testID}-scrim`} />
      </Reanimated.View>
      <Reanimated.View style={[S.sheetWrap, { maxHeight: sheetMax }, slide]}>
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Svg width={width} height={52}>{edges.map((e) => <SheetEdge key={e.k} k={e.k} fill={e.fill} v={v} width={width} />)}</Svg>
        </View>
        <View style={[S.sheetPage, { backgroundColor: p.page }]}>
          <View style={S.sheetHead}>
            <T role="title" accessibilityRole="header" style={S.fill}>{title}</T>
            <RoundButton icon="x" label="Close" onPress={onClose} testID={`${testID}-close`} />
          </View>
          <ScrollView contentContainerStyle={S.sheetBody} showsVerticalScrollIndicator={false}>{children}</ScrollView>
          {footer ? <View style={S.sheetFoot}>{footer}</View> : null}
          <View style={[S.sheetTail, { backgroundColor: p.page }]} />
        </View>
      </Reanimated.View>
    </View>
  );
}

function SheetEdge({ k, fill, v, width }: { k: number; fill: string; v: { value: number }; width: number }) {
  const props = useAnimatedProps(() => ({ d: edgePath(width, 10 + k * 13, 5.5 + (1 - v.value) * 16, k * 1.1 + v.value * 2.4, 54) }));
  return <APath animatedProps={props} fill={fill} />;
}
