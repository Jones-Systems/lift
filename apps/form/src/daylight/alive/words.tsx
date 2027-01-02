// The lettering and the few controls of this version: huge narrow numbers, their small units, and one strong button.
import type { ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { TextScaleOverride } from '../../variants/a/theme';
import { Icon, Tap, Txt, type IconName, type TxtProps } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useForm } from '../../whole/core/store';
import { wash } from '../shared/tokens';
import { lifeFor } from '../shared/training/life';
import { useCount } from './alive';
import { gutter, LINE, sizes } from './tokens';

/** Words or a number in the strong narrow lettering, at any size. They grow with the text size up to `cap`. */
export function Big({ as, style, cap = 1.3, lead = LINE, ...rest }: Omit<TxtProps, 'role'> & { as: number; cap?: number; lead?: number }) {
  const { scale } = useLook(), by = Math.min(scale, cap), own: TextStyle = { fontSize: as * by, lineHeight: as * by * lead, letterSpacing: -as * by * 0.02 };
  return <TextScaleOverride fontScale={1}><Txt role="sectionTitle" digits {...rest} style={[own, style]} /></TextScaleOverride>;
}
export type CountProps = Omit<TxtProps, 'role' | 'children'> & { to: number; as: number; cap?: number; say?: (n: number) => string; after?: number; again?: string | number };
/** A number that counts up to what it is. A screen reader hears only the real one. */
export function Count({ to, as, say = (n) => n.toLocaleString('en-US'), after, again, ...rest }: CountProps) {
  const now = useCount(to, { after, again });
  return <Big as={as} accessibilityLabel={say(to)} numberOfLines={1} {...rest}>{say(now)}</Big>;
}
/** A number with what it counts beside or under it. */
export function Fact({ to, unit, as, tone, after, say, under, again }: { to: number; unit: string; as: number; tone?: TxtProps['tone']; after?: number; say?: (n: number) => string; under?: boolean; again?: string | number }) {
  const styles = useStyles();
  return <View accessible accessibilityLabel={`${say ? say(to) : to.toLocaleString('en-US')} ${unit}`} style={under ? undefined : styles.fact}><Count to={to} as={as} tone={tone} after={after} say={say} again={again} /><Txt role="bodyStrong" tone={tone === 'onAction' ? 'onAction' : 'soft'} style={styles.unit}>{unit}</Txt></View>;
}
export const Title = ({ children, tone, style, ...rest }: Omit<TxtProps, 'role'>) => <Txt role="pageTitle" accessibilityRole="header" tone={tone} style={style} {...rest}>{children}</Txt>;
export const Head = ({ children, right, tone }: { children: string; right?: ReactNode; tone?: TxtProps['tone'] }) => { const styles = useStyles(); return <View style={styles.head}><Txt role="sectionTitle" accessibilityRole="header" tone={tone} style={styles.grow}>{children}</Txt>{right}</View>; };

/** The one thing to do here. `on` says what it stands on. */
export function Act({ label, onPress, icon, testID, kind = 'main', on = 'light', spoken, disabled, style, small, right }: { label: string; onPress: () => void; icon?: IconName; testID?: string; kind?: 'main' | 'quiet'; on?: 'light' | 'fresh' | 'green'; spoken?: string; disabled?: boolean; style?: StyleProp<ViewStyle>; small?: boolean; /** A few words at the far end. */ right?: string }) {
  const styles = useStyles(), { roomy } = useLook(), dark = !disabled && (kind === 'main' ? on !== 'green' : on === 'green'), tone = dark ? 'onAction' : 'ink';
  return <Tap testID={testID} label={spoken ?? [label, right].filter(Boolean).join(', ')} onPress={onPress} disabled={disabled} down={kind === 'main' ? (on !== 'green' ? styles.mainDown : styles.palerDown) : styles.palerDown} style={[styles.act, small && styles.actSmall, kind === 'main' ? (on !== 'green' ? styles.main : styles.paper) : on === 'light' ? styles.quiet : on === 'fresh' ? styles.paper : styles.deep, disabled && styles.quiet, style]}>
    {icon ? <Icon name={icon} tone={tone} box={small ? size.iconSmall : size.icon} /> : null}<Txt role={small ? 'bodyStrong' : 'sectionTitle'} tone={tone} style={styles.center}>{label}</Txt>{right && !roomy ? <Txt role="bodyStrong" tone={tone}>{right}</Txt> : null}</Tap>;
}
/** A plain word to press, for what matters less than the main button. */
export function Word({ label, onPress, icon, testID, spoken, tone = 'action', style }: { label: string; onPress: () => void; icon?: IconName; testID?: string; spoken?: string; tone?: TxtProps['tone']; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return <Tap testID={testID} label={spoken ?? label} onPress={onPress} style={[styles.word, style]}>{icon ? <Icon name={icon} tone={tone} box={size.iconSmall} /> : null}<Txt role="bodyStrong" tone={tone} style={styles.shrink}>{label}</Txt></Tap>;
}
/** A few words side by side, one of them on. */
export function Choose<T extends string>({ options, value, onChange, label, testID, style, tone = 'light', run }: { /** One line that slides, for many words. */ run?: boolean; options: readonly { id: T; label: string }[]; value: T; onChange: (id: T) => void; label: string; testID?: string; style?: StyleProp<ViewStyle>; tone?: 'light' | 'green' }) {
  const styles = useStyles(), ink = tone === 'green' ? 'onAction' : 'ink';
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={run ? undefined : [styles.choose, style]}>{inRun(run, styles.run, options.map((o) => { const on = o.id === value; return <Tap key={o.id} role="radio" chosen={on} label={o.label} testID={testID ? `${testID}-${o.id}` : undefined} onPress={() => onChange(o.id)} style={styles.choice}>
    <Txt role={on ? 'bodyStrong' : 'body'} tone={on ? ink : tone === 'green' ? 'onAction' : 'soft'}>{o.label}</Txt><View style={[styles.under, on && (tone === 'green' ? styles.underWhite : styles.underOn)]} /></Tap>; }))}</View>;
}
const inRun = (run: boolean | undefined, style: StyleProp<ViewStyle>, words: ReactNode) => (run ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={style}>{words}</ScrollView> : words);
/** Round, with one small picture on it. */
export function Round({ icon, label, onPress, testID, on = 'light', large, disabled, chosen }: { icon: IconName; label: string; onPress: () => void; testID?: string; on?: 'light' | 'white' | 'green'; large?: boolean; disabled?: boolean; chosen?: boolean }) {
  const styles = useStyles();
  return <Tap testID={testID} label={label} onPress={onPress} disabled={disabled} chosen={chosen} down={on === 'green' ? undefined : styles.palerDown} style={[styles.round, large && styles.roundBig, on === 'light' ? styles.quiet : on === 'white' ? styles.paper : styles.deep, disabled && sizes.gone]}><Icon name={icon} tone={on === 'green' ? 'onAction' : 'ink'} /></Tap>;
}
/** The everyday thing a movement helps with. */
export const ForLife = ({ id }: { id: string }) => { const { s } = useForm(), styles = useStyles(); return <View testID="life" style={styles.life}><Icon name="heart" tone="action" box={size.iconSmall} /><Txt role="bodyStrong" tone="action" style={styles.shrink}>{lifeFor(s, id).words}</Txt></View>; };
export const Hair = ({ style }: { style?: StyleProp<ViewStyle> }) => <View style={[useStyles().hair, style]} />;
/** Space inside a section, the same on every page. */
export const Pad = ({ children, style, tight }: { children: ReactNode; style?: StyleProp<ViewStyle>; tight?: boolean }) => <View style={[useStyles().pad, tight && useStyles().tight, style]}>{children}</View>;

const useStyles = makeStyles(({ c, roomy, short }) => ({
  grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, center: { textAlign: 'center', flexShrink: 1 }, fact: { flexDirection: 'row', alignItems: 'baseline', gap: space.s4, flexWrap: 'wrap' }, unit: { flexShrink: 1 }, head: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: roomy ? 0 : space.s12 },
  act: { ...sizes.act, ...(short ? sizes.actShort : null), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s12, paddingHorizontal: space.s20, paddingVertical: space.s12 }, actSmall: sizes.actSmall, main: { backgroundColor: c.action }, mainDown: { backgroundColor: c.actionDown }, paper: { backgroundColor: c.panel }, quiet: { backgroundColor: wash.leafDeep }, palerDown: { backgroundColor: c.quietDown }, deep: { backgroundColor: c.actionDown },
  life: { flexDirection: 'row', alignItems: 'center', gap: space.s8 }, word: { flexDirection: 'row', alignItems: 'center', gap: space.s8, minHeight: size.target },
  run: { columnGap: space.s20, paddingHorizontal: gutter }, choose: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s20 }, choice: { minHeight: size.target, justifyContent: 'center', gap: space.s2 }, under: { ...sizes.under, ...sizes.clear }, underOn: { backgroundColor: c.action }, underWhite: { backgroundColor: c.onAction },
  round: { ...sizes.round, alignItems: 'center', justifyContent: 'center' }, roundBig: sizes.roundBig, hair: { height: sizes.hair, backgroundColor: c.line }, pad: { paddingHorizontal: gutter, paddingVertical: space.s32, gap: space.s16 }, tight: { paddingVertical: space.s20 },
}));
