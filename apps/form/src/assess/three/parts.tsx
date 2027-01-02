// What every page of this version is made of: the row at the top, the panel that comes up from the bottom, answers, and words to read from afar.
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Animated, Easing, ScrollView, View, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { lift, wash, type Wash } from '../../daylight/shared/tokens';
import { Icon, IconButton, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, motion, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { CoachButton } from '../../whole/Shell';
import { field, unsure } from '../tokens';
import { k, sizes } from './tokens';

/** A whole screen in one clear soft color that says what it is for, going over into white where the buttons are. */
export function Sky({ children, testID, tone = 'move' }: { children: ReactNode; testID: string; tone?: Tone }) { const styles = useStyles(), id = useId().replace(/[^a-zA-Z0-9]/g, ''); return <View testID={testID} style={styles.sky}><View pointerEvents="none" aria-hidden style={styles.behind}><Svg width="100%" height="100%"><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={field[tone]} /><Stop offset="0.66" stopColor={field[tone]} /><Stop offset="1" stopColor={wash.white} /></LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg></View>{children}</View>; }
export type Tone = keyof typeof field;
/** Back at the left, leaving at the right, and Coach where it helps. */
export function Top({ onBack, onClose, closeLabel = 'Close', middle, title, coach = true, backLabel = 'Back' }: { /** The page's own heading, in the same row. */ title?: ReactNode; onBack?: () => void; onClose?: () => void; closeLabel?: string; backLabel?: string; middle?: ReactNode; coach?: boolean }) {
  const styles = useStyles(), { top } = useSpot();
  return <View style={[styles.top, { paddingTop: top }]}>{onBack ? <IconButton icon="chevron-left" label={backLabel} testID="step-back" onPress={onBack} bare /> : title ? null : <View style={styles.hole} />}<View style={title ? styles.titled : styles.middle}>{title ?? middle}</View>{coach ? <CoachButton small /> : null}{onClose ? <IconButton icon="x" label={closeLabel} testID="stop-here" onPress={onClose} bare /> : null}</View>;
}
/** A heading that can be read with the phone propped up across the room. */
export function Far({ children, style, testID }: { children: string; style?: StyleProp<TextStyle>; testID?: string }) {
  const { scale, narrow } = useLook(), px = Math.round((narrow ? k.farNarrow : k.far) * Math.min(scale, k.farMost));
  return <Txt role="display" maxFontSizeMultiplier={1} testID={testID} accessibilityRole="header" style={[{ fontSize: px, lineHeight: Math.round(px * k.farLine) }, style]}>{children}</Txt>;
}
/** The biggest thing on the screen: seconds. */
export function Digits({ value }: { value: number }) { const { scale, short } = useLook(), px = Math.round((short ? k.digitsShort : k.digits) * Math.min(scale, k.digitsMost)); return <Txt role="stat" digits maxFontSizeMultiplier={1} style={[{ fontSize: px, lineHeight: Math.round(px * k.digitsLine) }, useStyles().center]}>{String(value)}</Txt>; }

/** Comes up from the bottom, over the person. Long words scroll inside it; its buttons stay in view. */
export function Panel({ children, footer, testID, most = k.panel, onHigh }: { children: ReactNode; footer?: ReactNode; testID?: string; /** Most of the screen it takes. */ most?: number; onHigh?: (height: number) => void }) {
  const styles = useStyles(), { calm, roomy } = useLook(), { bottom } = useSpot(), [at] = useState(() => new Animated.Value(0)), share = `${Math.round((roomy ? k.panelRoomy : most) * 100)}%` as const;
  useEffect(() => { const run = Animated.timing(at, { toValue: 1, duration: motion.move, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at]);
  return <Animated.View testID={testID} onLayout={(e: LayoutChangeEvent) => onHigh?.(Math.round(e.nativeEvent.layout.height))} style={[styles.panel, lift.mid, { maxHeight: share, opacity: calm ? at : 1, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [calm ? 0 : 360, 0] }) }] }]}>
    <ScrollView keyboardShouldPersistTaps="handled" style={styles.panelScroll} contentContainerStyle={[styles.panelBody, { paddingBottom: footer ? space.s16 : bottom + space.s12 }]}>{children}</ScrollView>
    {footer ? <View style={[styles.panelFoot, { paddingBottom: bottom }]}>{footer}</View> : null}
  </Animated.View>;
}
/** One answer. Picking it moves on. */
export function Choice({ label, sub, on, onPress, testID, icon, tone, light, dashed }: { label: string; sub?: string; on?: boolean; /** For "Not sure". */ dashed?: boolean; /** White, for when it lies on the sky and not on a panel. */ light?: boolean; onPress: () => void; testID?: string; icon?: IconName; tone?: 'ink' | 'care' | 'stop' }) {
  const styles = useStyles();
  return <Tap testID={testID} role="radio" chosen={!!on} label={[label, sub].filter(Boolean).join('. ')} onPress={onPress} down={styles.choiceDown} style={[styles.choice, light && styles.choiceLight, dashed && unsure, on && styles.choiceOn]}>{icon ? <Icon name={icon} tone={tone} /> : null}<View style={styles.grow}><Txt role="bodyStrong" tone={tone}>{label}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View>{on ? <Icon name="check" tone="action" /> : null}</Tap>;
}
/** Opens something. Soft and filled, never a box with a line around it. */
export function Link({ title, sub, icon, onPress, testID, tone, color = 'sun' }: { title: string; sub?: string; icon: IconName; onPress: () => void; testID?: string; tone?: 'stop'; /** Warm for a lesson, blue-green for what to do next. */ color?: Wash }) {
  const styles = useStyles();
  return <Tap testID={testID} label={[title, sub].filter(Boolean).join('. ')} onPress={onPress} down={styles.choiceDown} style={[styles.choice, { backgroundColor: wash[color] }]}><Icon name={icon} tone={tone ?? 'action'} /><View style={styles.grow}><Txt role="bodyStrong" tone={tone}>{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View><Icon name="chevron-right" tone="soft" box={size.iconSmall} /></Tap>;
}
export const Choices = ({ children, label }: { children: ReactNode; label?: string }) => <View accessibilityRole="radiogroup" accessibilityLabel={label} style={useStyles().choices}>{children}</View>;
/** A soft band of one daylight tone, for words that belong together. */
export function Band({ children, tone = 'leafDeep', style }: { children: ReactNode; tone?: Wash; style?: StyleProp<ViewStyle> }) { return <View style={[useStyles().band, { backgroundColor: wash[tone] }, style]}>{children}</View>; }
/** Two sides of one thing, the way the map shows them: their own right on the left while they face us. */
export function Sides({ right, left, away }: { right: ReactNode; left: ReactNode; away?: boolean }) {
  const styles = useStyles(), { roomy } = useLook(), one = (name: string, body: ReactNode) => <View key={name} style={[styles.side, !roomy && styles.fillRow]}><Txt role="meta" tone="soft">{name}</Txt>{body}</View>, pair = [one('Your right', right), one('Your left', left)];
  return <View style={[styles.sides, roomy && styles.stacked]}>{away ? pair.reverse() : pair}</View>;
}
export const useParts = () => useStyles();
const useStyles = makeStyles(({ c, narrow }) => ({
  sky: { flex: 1, backgroundColor: c.page, overflow: 'hidden' }, behind: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, top: { flexDirection: 'row', alignItems: 'center', gap: space.s4, paddingHorizontal: space.s12 }, hole: { width: size.target, height: size.target }, titled: { flex: 1, minWidth: 0, paddingLeft: space.s12 }, middle: { flex: 1, minWidth: 0, alignItems: 'center' }, center: { textAlign: 'center' }, grow: { flex: 1, minWidth: 0 },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.panel, ...sizes.panel }, panelScroll: { flexGrow: 0, flexShrink: 1 }, panelBody: { paddingHorizontal: narrow ? space.s16 : space.s24, paddingTop: space.s24, gap: space.s16 }, panelFoot: { paddingHorizontal: narrow ? space.s16 : space.s24, paddingTop: space.s8, gap: space.s4 },
  choices: { gap: space.s8 }, choice: { ...sizes.choice, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s20, paddingVertical: space.s12, backgroundColor: wash.aqua }, choiceLight: { backgroundColor: c.panel }, choiceOn: { backgroundColor: wash.leafDeep }, choiceDown: { backgroundColor: wash.leafDeep },
  band: { ...sizes.band, paddingHorizontal: space.s20, paddingVertical: space.s16, gap: space.s4 }, sides: { flexDirection: 'row', gap: space.s16 }, stacked: { flexDirection: 'column', gap: space.s12 }, side: { gap: space.s4 }, fillRow: { flex: 1, minWidth: 0 },
}));
