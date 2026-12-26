import { useRef, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, Text, View, type AccessibilityRole, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { haptic } from '../../../features/shared/motion';
import { useApp, useTheme, useTight } from '../app';
import type { Role } from '../lettering.tokens';
import { screens } from '../routes';
import { base, part, type Palette } from '../theme.tokens';
import { Icon, type IconName } from './Icon';
import { gradient, shadow } from './paint';

/** All text goes through here, so lettering and text size change in one place. */
export function T({ role = 'body', tone = 'ink', color, center, tabular, cap, style, children, ...rest }: Omit<TextProps, 'role'> & {
  /** Largest growth allowed, for fixed parts like the tab bar where words must stay whole. */ cap?: number;
  role?: Role; tone?: keyof Palette; color?: string; center?: boolean; tabular?: boolean; children?: ReactNode;
}) {
  const { c, type, roles, scale: chosen } = useTheme();
  const scale = cap ? Math.min(cap, chosen) : chosen;
  const spec = roles[role], serif = spec.face.startsWith('display');
  // Large lettering grows a little less than reading text, so headings still fit.
  const size = spec.size * (spec.size > 30 ? 1 + (scale - 1) * 0.5 : scale);
  return <Text {...rest} style={[{ fontFamily: type[spec.face], fontSize: size, lineHeight: size * spec.leading, color: color ?? c[tone],
    letterSpacing: serif && size > 26 ? type.displayTracking : 0,
    fontVariant: tabular ? ['lining-nums', 'tabular-nums'] : type.numerals }, center && base.middle, style]}>{children}</Text>;
}

/** A press answers on the first frame, and never waits for its own animation. */
export function Tap({ children, style, onPress, label, hint, role = 'button', selected, checked, expanded, disabled, feel = 'selection', testID, hitSlop }: {
  children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string; hint?: string; role?: AccessibilityRole;
  selected?: boolean; checked?: boolean; expanded?: boolean; disabled?: boolean; feel?: 'selection' | 'success' | 'none'; testID?: string; hitSlop?: number;
}) {
  const { motion } = useTheme();
  const down = useSharedValue(0);
  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: 1 - (1 - motion.pressScale) * down.value }] }));
  const to = (v: number) => { down.value = withTiming(v, { duration: motion.press, reduceMotion: ReduceMotion.System }); };
  return <Pressable accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} disabled={disabled} testID={testID} hitSlop={hitSlop}
    accessibilityState={{ selected, checked, expanded, disabled }} aria-selected={role === 'tab' ? selected : undefined} aria-checked={checked} aria-expanded={expanded}
    onPressIn={() => to(1)} onPressOut={() => to(0)} onPress={() => { if (feel !== 'none') haptic(feel); onPress?.(); }}>
    <Reanimated.View style={[style, disabled && part.off, pressed]}>{children}</Reanimated.View>
  </Pressable>;
}

type ButtonKind = 'main' | 'soft' | 'quiet' | 'onDeep' | 'quietOnDeep';
export function Button({ label, onPress, kind = 'main', icon, trailing, hint, disabled, style, testID, feel }: {
  label: string; onPress: () => void; kind?: ButtonKind; icon?: IconName; trailing?: IconName; hint?: string; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string; feel?: 'selection' | 'success';
}) {
  const { c, shape, composed } = useTheme();
  const quiet = kind === 'quiet' || kind === 'quietOnDeep';
  const fill = kind === 'main' ? c.action : kind === 'soft' ? c.sunk : kind === 'onDeep' ? (composed ? c.raised : c.action) : 'transparent';
  const ink = kind === 'main' ? c.onAction : kind === 'onDeep' ? (composed ? c.ink : c.onAction) : kind === 'quietOnDeep' ? c.onDeep : kind === 'quiet' ? c.accentInk : c.ink;
  return <Tap onPress={onPress} hint={hint} disabled={disabled} testID={testID} feel={feel} label={label}
    style={[part.button, quiet && part.quiet, { backgroundColor: fill, borderRadius: shape.button },
      kind === 'main' && composed && gradient(`linear-gradient(180deg, #5C3E2C 0%, ${c.action} 100%)`),
      (kind === 'main' || kind === 'onDeep') && shadow('0 1px 0 #FFFFFF22 inset, 0 2px 3px #00000022, 0 8px 18px #0000001C'), style]}>
    {icon && <Icon name={icon} color={ink} size={22} />}
    <T role="label" color={ink} center style={base.shrink}>{label}</T>
    {trailing && <Icon name={trailing} color={ink} size={20} />}
  </Tap>;
}
export function Round({ icon, label, onPress, color, fill, testID }: { icon: IconName; label: string; onPress: () => void; color?: string; fill?: string; testID?: string }) {
  const { c } = useTheme();
  return <Tap label={label} onPress={onPress} testID={testID} style={[part.round, { backgroundColor: fill ?? 'transparent' }]}><Icon name={icon} color={color ?? c.ink} size={25} /></Tap>;
}

/** Turns to this same page in the other version. It is here for comparing the two. */
export function Flip({ onDeep }: { onDeep?: boolean }) {
  const { flip } = useApp();
  const { c, composed } = useTheme();
  const other = composed ? 'Friendly' : 'Composed';
  return <Tap label={'See this page in ' + other} onPress={() => flip()} testID="flip"
    style={[part.flip, { backgroundColor: onDeep ? '#FFFFFF1F' : c.sunk }]}>
    <Icon name="turn" color={onDeep ? c.onDeep : c.ink} size={22} />
    <T role="note" cap={1.12} color={onDeep ? c.onDeep : c.ink} numberOfLines={1}>{other}</T>
  </Tap>;
}

export function Header({ title, back, onDeep, right }: { title?: string; back?: boolean | (() => void); onDeep?: boolean; right?: ReactNode }) {
  const app = useApp();
  const { c, space, composed, type } = useTheme();
  const color = onDeep ? c.onDeep : c.ink, tight = useTight();
  return <View style={[part.header, { paddingHorizontal: space.gutter - (back ? 12 : 0), paddingRight: space.gutter - 10 }]}>
    {back && <Round icon="back" label="Back" color={color} onPress={typeof back === 'function' ? back : app.back} testID="back" />}
    <View style={base.grow}>{title && !tight
      ? <T role="label" color={color} numberOfLines={1}>{title}</T>
      : !back && <T color={color} accessibilityLabel="Form" style={[part.brand, { fontFamily: composed ? type.displayItalic : type.display }]}>{composed ? 'Form' : 'form'}</T>}</View>
    {right}
    <Flip onDeep={onDeep} />
    {!right && app.route.screen !== 'settings' && <Round icon="settings" label="Settings" color={color} onPress={() => app.go('settings', undefined, 'rise')} testID="open-settings" />}
  </View>;
}

const linen = require('../../../../assets/journeys/h8/linen.png');
/** Paper, light and a faint weave, always underneath text and never over it. */
export function Paper({ tone = 'page' }: { tone?: 'page' | 'deep' | 'rest' }) {
  const { c, composed } = useTheme();
  const light = tone === 'deep' ? `radial-gradient(120% 70% at 80% 0%, ${c.deepHi} 0%, ${c.deep} 55%, ${c.deepLo} 100%)`
    : tone === 'rest' ? `radial-gradient(120% 75% at 50% 30%, ${c.restHi} 0%, ${c.rest} 55%, ${c.restLo} 100%)`
      : composed ? `radial-gradient(130% 60% at 78% -6%, ${c.raised} 0%, ${c.page} 58%, ${c.page} 84%, ${c.sunk} 150%)`
        : `radial-gradient(110% 46% at 70% -8%, ${c.accentWash} 0%, #FFF3D600 100%), radial-gradient(90% 40% at 0% 104%, ${c.deep} 0%, #DDF3F500 100%)`;
  return <View pointerEvents="none" aria-hidden style={[base.cover, { backgroundColor: tone === 'page' ? c.page : tone === 'deep' ? c.deep : c.rest }, gradient(light)]}>
    {composed && <Image source={linen} resizeMode="repeat" style={[base.cover, { width: '100%', height: '100%', opacity: tone === 'page' ? 0.55 : 0.3 }]} />}
    {composed && <View style={[part.spine, gradient('linear-gradient(90deg, #5A3A1A3D 0%, #5A3A1A14 34%, #FFFFFF14 62%, #FFFFFF00 100%)')]} />}
  </View>;
}

/** One page: paper, header, a scrolling body that remembers its place, and an optional fixed footer. */
export function Page({ title, back, right, header = true, tone = 'page', footer, scroll = true, tabs, children, style }: {
  title?: string; back?: boolean | (() => void); right?: ReactNode; header?: boolean; tone?: 'page' | 'deep' | 'rest'; footer?: ReactNode; scroll?: boolean;
  /** Leaves no extra room: the tab bar sits below the page already. */ tabs?: boolean; children: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const { route, scroll: places, current } = useApp();
  const { space, c } = useTheme();
  const ground = tone === 'deep' ? c.deep : tone === 'rest' ? c.rest : c.page;
  const insets = useSafeAreaInsets();
  const place = useRef({ x: 0, y: places.get(route.key) ?? 0 }).current;
  const slid = useSharedValue(place.y > 6 ? 1 : 0);
  const veil = useAnimatedStyle(() => ({ opacity: slid.value }));
  const body = <View style={[{ paddingHorizontal: space.gutter, paddingBottom: space.section }, !scroll && base.fill, style]}>{children}</View>;
  return <View style={base.fill} testID={'page-' + route.screen} role="main" aria-label={screens[route.screen]}>
    <Paper tone={tone} />
    <View style={[base.fill, { paddingTop: insets.top }]}>
      {header && <Header title={title} back={back} right={right} onDeep={tone !== 'page'} />}
      {scroll ? <View style={base.fill}><ScrollView style={base.fill} contentOffset={place} scrollEventThrottle={32} showsVerticalScrollIndicator={false}
        ref={node => { if (node && place.y) node.scrollTo?.({ y: place.y, animated: false }); }}
        onScroll={e => { const { y } = e.nativeEvent.contentOffset; if (current) places.set(route.key, y); slid.value = Math.min(1, Math.max(0, y / 24)); }} keyboardShouldPersistTaps="handled">{body}</ScrollView>
        <Reanimated.View aria-hidden style={[part.veil, { pointerEvents: 'none' }, gradient(`linear-gradient(180deg, ${ground} 0%, ${ground}00 100%)`), veil]} /></View> : body}
      {footer && <View style={[part.footer, { paddingHorizontal: space.gutter, paddingBottom: (tabs ? 0 : insets.bottom) + 14 }]}>{footer}</View>}
    </View>
  </View>;
}

/** Something laid on top of the page for a moment: a confirmation, a choice, one set. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { c, space, motion } = useTheme();
  const { calm } = useApp();
  const insets = useSafeAreaInsets();
  return <View style={part.sheetWrap} aria-modal role="dialog" aria-label={title}>
    <Pressable accessibilityLabel="Close" onPress={onClose} style={[base.cover, { backgroundColor: c.scrim }]} />
    <Reanimated.View entering={calm ? undefined : riseIn(motion.settle)} style={[part.sheet, { backgroundColor: c.raised, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 26 }, shadow('0 -10px 40px #00000033')]}>
      <View style={[part.grip, { backgroundColor: c.edge }]} />
      <View style={base.between}><T role="heading" style={base.shrink} accessibilityRole="header">{title}</T><Round icon="close" label="Close" onPress={onClose} /></View>
      <ScrollView showsVerticalScrollIndicator={false}>{children}</ScrollView>
    </Reanimated.View>
  </View>;
}
const riseIn = (duration: number) => () => {
  'worklet';
  return { initialValues: { transform: [{ translateY: 420 }] }, animations: { transform: [{ translateY: withTiming(0, { duration }) }] } };
};

export function Switch({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
  const { c, motion } = useTheme();
  const at = useSharedValue(on ? 1 : 0);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: 24 * at.value }] }));
  return <Tap role="switch" label={label} checked={on} onPress={() => { at.value = withTiming(on ? 0 : 1, { duration: motion.press * 1.6 }); onChange(!on); }}
    style={[part.switchTrack, { backgroundColor: on ? c.action : c.edge }]}>
    <Reanimated.View style={[part.switchKnob, { backgroundColor: c.raised }, shadow('0 1px 3px #00000040'), knob]} />
  </Tap>;
}
