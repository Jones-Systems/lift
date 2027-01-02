// The controls every screen is made of. A screen adds its own parts only when none of these fit.
import { Children, createContext, Fragment, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Animated, PanResponder, Pressable, ScrollView, StyleSheet, TextInput, View, type AccessibilityRole, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { Icon as BaseIcon, type IconName } from '../features/shared/icons';
import { Txt as BaseTxt, type TxtProps as BaseTxtProps } from '../variants/a/primitives';
import { tabular, TextScaleOverride, useInputType } from '../variants/a/theme';
import { lastTime, saySet, nameOf } from './core/facts';
import { sayDay } from './core/dates';
import { useForm } from './core/store';
import type { SetGoal } from './core/types';
import { makeStyles, motion, size, space, useLook, wordsWide, type Palette } from './look';
import { useSpot } from './place';
import { part } from './tokens';

export type { IconName };
type Tone = 'ink' | 'soft' | 'action' | 'onAction' | 'care' | 'stop';

/* ---------------- words and icons ---------------- */

export type TxtProps = Omit<BaseTxtProps, 'tone' | 'captureId'> & { tone?: Tone; /** Digits line up. */ digits?: boolean };
export function Txt({ tone = 'ink', digits, style, maxFontSizeMultiplier: most, ...rest }: TxtProps) {
  const { c, scale } = useLook(), look = [{ color: c[tone] }, digits && tabular, style];
  // Words held inside a shape stop at `most`, in the preview's own text sizes as well as the phone's.
  return typeof most === 'number' && scale > most ? <TextScaleOverride fontScale={most}><BaseTxt {...rest} style={look} /></TextScaleOverride> : <BaseTxt {...rest} maxFontSizeMultiplier={most ?? undefined} style={look} />;
}
export function Icon({ name, tone = 'ink', box = size.icon, color }: { name: IconName; tone?: Tone; box?: number; color?: string }) {
  const { c, scale } = useLook();
  return <BaseIcon name={name} size={Math.round(box * Math.min(scale, 1.4))} color={color ?? c[tone]} />;
}

/* ---------------- pressing ---------------- */

type TapProps = { children: ReactNode; onPress?: () => void; label?: string; hint?: string; testID?: string; disabled?: boolean; role?: AccessibilityRole; chosen?: boolean; open?: boolean; style?: StyleProp<ViewStyle>; down?: StyleProp<ViewStyle>; onLongPress?: () => void };
/** Anything that can be pressed. */
export function Tap({ children, onPress, label, hint, testID, disabled, role = 'button', chosen, open, style, down, onLongPress }: TapProps) {
  const styles = useStyles(), state = role === 'radio' || role === 'checkbox' || role === 'switch' ? { checked: !!chosen, disabled } : { selected: chosen, expanded: open, disabled };
  return <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint} accessibilityState={state} disabled={disabled} onPress={onPress} onLongPress={onLongPress}
    style={({ pressed }) => [style, pressed && (down ?? styles.dim)]}>{children}</Pressable>;
}

export type ButtonKind = 'main' | 'quiet' | 'plain' | 'stop';
export function Button({ label, onPress, kind = 'main', icon, testID, small, disabled, fill, spoken, style }: {
  label: string; onPress?: () => void; kind?: ButtonKind; icon?: IconName; testID?: string; small?: boolean; disabled?: boolean; /** Shares a row evenly. */ fill?: boolean; /** What a screen reader says, when it needs more. */ spoken?: string; style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles(), tone: Tone = kind === 'main' ? 'onAction' : kind === 'stop' ? 'stop' : kind === 'plain' ? 'action' : 'ink';
  return <Tap testID={testID} label={spoken ?? label} onPress={onPress} disabled={disabled} down={styles[`${kind}Down`]} style={[styles.button, small && styles.buttonSmall, styles[kind], fill && styles.fill, disabled && styles.off, style]}>
    {icon ? <Icon name={icon} tone={tone} box={small ? size.iconSmall : size.icon} /> : null}
    <Txt role={small ? 'bodyStrong' : 'button'} tone={tone} style={styles.center}>{label}</Txt>
  </Tap>;
}
/** Buttons side by side, or under each other when the text is large. */
export function Buttons({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { roomy } = useLook(), styles = useStyles();
  return <View style={[roomy ? styles.stack : styles.beside, style]}>{children}</View>;
}
export function IconButton({ icon, label, onPress, testID, tone = 'ink', on, bare, disabled }: { icon: IconName; label: string; onPress?: () => void; testID?: string; tone?: Tone; on?: boolean; bare?: boolean; disabled?: boolean }) {
  const styles = useStyles();
  return <Tap testID={testID} label={label} onPress={onPress} disabled={disabled} chosen={on} down={styles.quietDown} style={[styles.iconButton, !bare && styles.quiet, on && styles.chosen, disabled && styles.off]}><Icon name={icon} tone={tone} /></Tap>;
}

/* ---------------- pages ---------------- */

/** A scrolling screen with its title, its way back and room for the tabs. Used for tabs and pages; sheets get `SheetBody`. */
export function Page({ title, kicker, trailing, top, children, footer, testID, scroller }: {
  title: string; /** A short line above the title. */ kicker?: string; /** Small controls at the top right. */ trailing?: ReactNode;
  /** Replaces the title with a calm colored top. */ top?: ReactNode; children?: ReactNode; /** Stays in view above the tabs. */ footer?: ReactNode; testID?: string; scroller?: Ref<ScrollView>;
}) {
  const styles = useStyles(), { c } = useLook(), spot = useSpot(), { back } = useForm(), [under, setUnder] = useState<'none' | 'top' | 'page'>('none'), tall = useRef(0), behind = useContext(PageTop);
  // With no way back to show, the title and the page's button share one row, so every tab's title sits at the same height.
  const beside = !spot.canBack && !!trailing && !kicker;
  // What scrolls up goes behind the clock on a plain strip, never through it.
  const moved = (y: number) => { const now = y < 4 ? 'none' : top ? (y < tall.current - spot.top ? 'top' : 'page') : behind && y < spot.top * 2 ? 'top' : 'page'; if (now !== under) setUnder(now); };
  return <View testID={testID} style={styles.page}>
    <ScrollView ref={scroller} testID={testID ? `${testID}-scroll` : undefined} keyboardShouldPersistTaps="handled" scrollEventThrottle={32} onScroll={(e) => moved(e.nativeEvent.contentOffset.y)} contentContainerStyle={{ paddingBottom: (footer ? space.s24 + (spot.place === 'cover' ? 0 : size.coach) : spot.bottom) }}>
      {behind && !top ? <View pointerEvents="none" style={styles.behind}>{behind}</View> : null}
      {top ? <View onLayout={(e) => { tall.current = e.nativeEvent.layout.height; }}>{top}</View> : <View style={[styles.head, { paddingTop: spot.top }]}>
        {beside ? <View style={[styles.bar, styles.barAlone]}><Txt role="pageTitle" accessibilityRole="header" style={styles.grow}>{title}</Txt><View style={styles.barEnd}>{trailing}</View></View> : null}
        {!beside && (spot.canBack || trailing) ? <View style={styles.bar}>{spot.canBack ? <IconButton icon="chevron-left" label="Back" onPress={back} testID="back" /> : <View />}<View style={styles.barEnd}>{trailing}</View></View> : null}
        {kicker ? <Txt role="meta" tone="soft">{kicker}</Txt> : null}
        {beside ? null : <Txt role="pageTitle" accessibilityRole="header">{title}</Txt>}
      </View>}
      <View style={styles.content}>{children}</View>
    </ScrollView>
    {under === 'none' ? null : <View pointerEvents="none" style={[styles.clock, { height: spot.top - space.s4, backgroundColor: under === 'top' ? c.stage : c.page }]} />}
    {footer ? <View onLayout={(e) => spot.pin?.(Math.round(e.nativeEvent.layout.height))} style={[styles.footer, { paddingBottom: spot.place === 'cover' ? spot.bottom : spot.bottom - size.coach - space.s12 }]}>{footer}</View> : null}
  </View>;
}
/** What goes inside a sheet. The shell draws the sheet and its title. */
export function SheetBody({ children, footer, testID }: { children: ReactNode; footer?: ReactNode; testID?: string }) {
  const styles = useStyles(), { bottom } = useSpot();
  return <><ScrollView testID={testID} keyboardShouldPersistTaps="handled" style={styles.sheetScroll} contentContainerStyle={[styles.sheetBody, { paddingBottom: footer ? space.s16 : bottom + space.s16 }]}>{children}</ScrollView>
    {footer ? <View style={[styles.sheetFooter, { paddingBottom: bottom + space.s12 }]}>{footer}</View> : null}</>;
}
export function Section({ title, action, onAction, children, testID }: { title?: string; action?: string; onAction?: () => void; children: ReactNode; testID?: string }) {
  const styles = useStyles(), { scale, width } = useLook(), full = !!title && !!action && wordsWide(title, scale, 12) + wordsWide(action, scale) + space.s32 * 2 > width - size.gutter * 2;
  return <View testID={testID} style={styles.section}>
    {title ? <View style={[styles.sectionHead, full && styles.sectionHeadTall]}><Txt role="sectionTitle" accessibilityRole="header" style={full ? undefined : styles.grow}>{title}</Txt>{action ? <Button kind="plain" small label={action} onPress={onAction} style={full ? styles.flush : undefined} /> : null}</View> : null}
    {children}
  </View>;
}
/** Words with even space between them. */
export const Stack = ({ children, gap = 's12', style }: { children: ReactNode; gap?: keyof typeof space; style?: StyleProp<ViewStyle> }) => <View style={[{ gap: space[gap] }, style]}>{children}</View>;

/* ---------------- lists ---------------- */

/** Rows that belong together, on one soft surface with a hairline between them. */
export function Rows({ children, label }: { children: ReactNode; label?: string }) {
  const styles = useStyles(), rows = Children.toArray(children), open = useContext(OpenLists);
  const list = <View accessibilityLabel={label} style={open ? undefined : styles.rows}>{rows.map((row, i) => <Fragment key={i}>{i ? <View style={[styles.hair, open && styles.hairOpen]} /> : null}{row}</Fragment>)}</View>;
  return open ? <InOpenList.Provider value>{list}</InOpenList.Provider> : list;
}
/** A design whose lists stand straight on the page, with no surface behind them. */
export const OpenLists = createContext(false);
/** What a design puts behind the top of every page that has no top of its own. It scrolls away with the page. */
export const PageTop = createContext<ReactNode>(null);
const InOpenList = createContext(false);
export function Row({ title, sub, icon, left, right, onPress, testID, tone, chosen, checked, open, plain, role, hint, spoken }: {
  title: string; sub?: string; icon?: IconName; left?: ReactNode; /** A word or control at the end. */ right?: ReactNode; onPress?: () => void; testID?: string; tone?: Tone; chosen?: boolean; /** Whether a switch is on, for a screen reader. */ checked?: boolean; open?: boolean; /** No arrow, though it can be pressed. */ plain?: boolean; role?: AccessibilityRole; hint?: string; spoken?: string;
}) {
  const styles = useStyles(), { roomy } = useLook(), flat = useContext(InOpenList) && styles.rowOpen;
  const end = typeof right === 'string' ? <Txt role="meta" tone="soft" digits style={roomy ? undefined : styles.rowWord}>{right}</Txt> : right;
  const inside = <>{left ?? (icon ? <View style={styles.rowIcon}><Icon name={icon} tone={tone === 'stop' ? 'stop' : 'action'} /></View> : null)}
    <View style={styles.grow}><Txt role="bodyStrong" tone={tone}>{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}{roomy && typeof right === 'string' ? end : null}</View>
    {roomy && typeof right === 'string' ? null : end}
    {chosen !== undefined ? <View style={styles.tick}>{chosen ? <Icon name="check" tone="action" /> : null}</View> : open !== undefined ? <Icon name={open ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /> : onPress && !plain ? <Icon name="chevron-right" tone="soft" box={size.iconSmall} /> : null}</>;
  return onPress ? <Tap testID={testID} role={role} label={spoken ?? [title, sub, typeof right === 'string' ? right : ''].filter(Boolean).join(', ')} hint={hint} chosen={chosen ?? checked} open={open} onPress={onPress} down={flat ? undefined : styles.rowDown} style={[styles.row, flat]}>{inside}</Tap> : <View testID={testID} style={[styles.row, flat]}>{inside}</View>;
}

/* ---------------- choosing ---------------- */

export function Chip({ label, on, onPress, icon, testID, role }: { label: string; on?: boolean; onPress: () => void; icon?: IconName; testID?: string; role?: AccessibilityRole }) {
  const styles = useStyles();
  return <Tap testID={testID} label={label} role={role} chosen={on} onPress={onPress} down={styles.quietDown} style={[styles.chip, on && styles.chosen]}>{icon ? <Icon name={icon} box={size.iconSmall} tone={on ? 'action' : 'ink'} /> : null}<Txt role="meta" style={[styles.chipWords, on && styles.chipOn]}>{label}</Txt></Tap>;
}
export function Chips({ children, label }: { children: ReactNode; label?: string }) {
  return <View accessibilityLabel={label} style={useStyles().chips}>{children}</View>;
}
/** A few choices where exactly one is on. */
export function Segments<T extends string>({ options, value, onChange, label, testID }: { options: readonly { id: T; label: string }[]; value: T; onChange: (id: T) => void; label: string; testID?: string }) {
  const styles = useStyles(), { roomy, scale, width } = useLook(), tall = roomy || options.some((o) => wordsWide(o.label, scale) + space.s16 > (width - size.gutter * 2 - space.s8) / options.length);
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.segments, tall && styles.segmentsTall]}>
    {options.map((o) => <Tap key={o.id} role="radio" testID={testID ? `${testID}-${o.id}` : undefined} label={o.label} chosen={o.id === value} onPress={() => onChange(o.id)} style={[styles.segment, !tall && styles.fill, o.id === value && styles.segmentOn]}><Txt role={o.id === value ? 'bodyStrong' : 'body'} tone={o.id === value ? 'ink' : 'soft'} numberOfLines={1}>{o.label}</Txt></Tap>)}
  </View>;
}
export function Toggle({ title, sub, on, onChange, testID }: { title: string; sub?: string; on: boolean; onChange: (on: boolean) => void; testID?: string }) {
  const styles = useStyles();
  return <Row title={title} sub={sub} role="switch" checked={on} testID={testID} plain onPress={() => onChange(!on)} spoken={[title, sub, on ? 'on' : 'off'].filter(Boolean).join(', ')} right={<View style={[styles.track, on && styles.trackOn]}><View style={[styles.knob, on && styles.knobOn]} /></View>} />;
}
/** Minus, the number, plus. Big enough to use mid-set. */
export function Stepper({ label, value, unit, onDown, onUp, downOff, upOff, testID }: { label: string; value: string; unit?: string; onDown: () => void; onUp: () => void; downOff?: boolean; upOff?: boolean; testID?: string }) {
  const styles = useStyles(), { narrow, roomy } = useLook();
  return <View accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: [value, unit].filter(Boolean).join(' ') }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'increment' ? onUp : onDown)()} style={styles.stepper}>
    <Tap testID={testID ? `${testID}-down` : undefined} label={`Less, ${label}`} onPress={onDown} disabled={downOff} down={styles.quietDown} style={[styles.step, downOff && styles.off]}><Icon name="minus" /></Tap>
    <View style={styles.stepMid}><Txt role={narrow && !roomy ? 'sectionTitle' : 'value'} digits testID={testID}>{value}</Txt>{unit ? <Txt role="caption" tone="soft">{unit}</Txt> : null}</View>
    <Tap testID={testID ? `${testID}-up` : undefined} label={`More, ${label}`} onPress={onUp} disabled={upOff} down={styles.quietDown} style={[styles.step, upOff && styles.off]}><Icon name="plus" /></Tap>
  </View>;
}
/** Slides to a value. Also steps with a screen reader. */
export function Slide({ label, value, min, max, step, say, onChange, testID }: { label: string; value: number; min: number; max: number; step: number; say: (value: number) => string; onChange: (value: number) => void; testID?: string }) {
  const styles = useStyles(), wide = useRef(1), from = useRef(0), now = useRef({ value, onChange }); now.current = { value, onChange };
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step)), part = (value - min) / (max - min);
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => { from.current = Math.min(1, Math.max(0, (e.nativeEvent.locationX - size.step / 2) / wide.current)); send(from.current); },
    onPanResponderMove: (_, g) => send(from.current + g.dx / wide.current),
  })).current;
  function send(at: number) { const next = clamp(min + Math.min(1, Math.max(0, at)) * (max - min)); if (next !== now.current.value) now.current.onChange(next); }
  return <View testID={testID} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: say(value) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onChange(clamp(value + (e.nativeEvent.actionName === 'increment' ? step : -step)))}
    onLayout={(e) => { wide.current = Math.max(1, e.nativeEvent.layout.width - size.step); }} {...pan.panHandlers} style={styles.slide}>
    <View pointerEvents="none" style={styles.slideTrack}><View style={[styles.slideFill, { width: `${part * 100}%` }]} /></View>
    <View pointerEvents="none" style={styles.slideRoom}><View style={[styles.slideKnob, { left: `${part * 100}%` }]} /></View>
  </View>;
}
export function Field({ label, hideLabel, style, multiline, ...rest }: TextInputProps & { label: string; hideLabel?: boolean }) {
  const styles = useStyles(), { c } = useLook(), type = useInputType('body');
  return <View style={styles.field}>{hideLabel ? null : <Txt role="meta" tone="soft">{label}</Txt>}
    <TextInput accessibilityLabel={label} placeholderTextColor={c.soft} {...type.scaling} multiline={multiline} {...rest} style={[type.style, styles.input, multiline && styles.inputTall, style]} /></View>;
}

/* ---------------- telling ---------------- */

/** A short note with a soft color: plain, take care, or stop. */
export function Note({ children, title, kind = 'plain', icon }: { children?: ReactNode; title?: string; kind?: 'plain' | 'care' | 'stop'; icon?: IconName }) {
  const styles = useStyles(), tone: Tone = kind === 'care' ? 'care' : kind === 'stop' ? 'stop' : 'ink';
  return <View style={[styles.note, kind === 'care' && styles.noteCare, kind === 'stop' && styles.noteStop]}>{icon ? <Icon name={icon} tone={tone} /> : null}
    <View style={styles.grow}>{title ? <Txt role="bodyStrong" tone={tone}>{title}</Txt> : null}{typeof children === 'string' ? <Txt tone={tone}>{children}</Txt> : children}</View></View>;
}
export function Empty({ title, children, action, onAction }: { title: string; children?: string; action?: string; onAction?: () => void }) {
  const styles = useStyles();
  return <View style={styles.empty}><Txt role="sectionTitle">{title}</Txt>{children ? <Txt tone="soft">{children}</Txt> : null}{action ? <Button kind="quiet" label={action} onPress={onAction} style={styles.start} /> : null}</View>;
}

/* ---------------- what someone did, always as a log ---------------- */

/** "Set 1   10 reps   25 lb", one line for each set. */
export function SetLines({ id, sets, done, onPress, tight }: { id: string; sets: readonly SetGoal[]; /** How many carry a tick. */ done?: number; onPress?: (index: number) => void; /** Beside a picture. */ tight?: boolean }) {
  const styles = useStyles(), { s } = useForm(), { roomy } = useLook();
  return <View style={styles.lines}>{sets.map((set, i) => {
    const words = saySet(set, id, s.profile.units), [amount, load] = words.split(', ');
    const line = <><Txt role="meta" tone="soft" digits style={roomy ? undefined : tight ? styles.setTight : styles.setName}>{`Set ${i + 1}`}</Txt>{tight ? <Txt role="bodyStrong" digits style={roomy ? undefined : styles.grow}>{words}</Txt> : <><Txt role="bodyStrong" digits style={roomy ? undefined : styles.setAmount}>{amount}</Txt><Txt role="bodyStrong" digits style={roomy ? undefined : styles.grow}>{load ?? ''}</Txt></>}{done !== undefined && i < done ? <Icon name="check" tone="action" box={size.iconSmall} /> : null}</>;
    return onPress ? <Tap key={i} label={`Change set ${i + 1}, ${words}`} onPress={() => onPress(i)} style={[styles.line, styles.lineTap]}>{line}<Icon name="pencil" tone="soft" box={size.iconSmall} /></Tap> : <View key={i} accessible accessibilityLabel={`Set ${i + 1}, ${words}`} style={styles.line}>{line}</View>;
  })}</View>;
}
/** The last time someone did a movement: the day, then each set. Says so plainly when there is none. */
export function LastTime({ id, named }: { id: string; /** Shows the movement's name too. */ named?: boolean }) {
  const { s } = useForm(), last = lastTime(s, id), styles = useStyles();
  return <View style={styles.last}>{named ? <Txt role="bodyStrong">{nameOf(id)}</Txt> : null}<Txt role="meta" tone="soft">{last ? `Last time, ${sayDay(last.date)}` : 'First time. Nothing to compare with yet.'}</Txt>{last ? <SetLines id={id} sets={last.sets} /> : null}</View>;
}

/* ---------------- movement ---------------- */

/** Comes in softly. With less motion it only fades. */
export function Arrive({ children, rise = 10, side = 0, style, fast }: { children: ReactNode; rise?: number; side?: number; style?: StyleProp<ViewStyle>; fast?: boolean }) {
  const { calm } = useLook(), [at] = useState(() => new Animated.Value(0));
  useEffect(() => { const run = Animated.timing(at, { toValue: 1, duration: fast ? motion.quick : motion.settle, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, fast]);
  const away = (from: number) => at.interpolate({ inputRange: [0, 1], outputRange: [calm ? 0 : from, 0] });
  return <Animated.View style={[style, { opacity: at, transform: [{ translateY: away(rise) }, { translateX: away(side) }] }]}>{children}</Animated.View>;
}

const ring = (c: Palette): ViewStyle => ({ borderWidth: size.line, borderColor: c.line });
const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, fill: { flex: 1 }, center: { textAlign: 'center', flexShrink: 1 } as TextStyle, start: { alignSelf: 'flex-start' }, dim: part.dim, off: part.off,
  button: { minHeight: size.button, borderRadius: size.radius, paddingHorizontal: space.s20, paddingVertical: space.s12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8 },
  buttonSmall: { minHeight: size.buttonSmall, paddingHorizontal: space.s16, paddingVertical: space.s8 },
  main: { backgroundColor: c.action }, mainDown: { backgroundColor: c.actionDown }, quiet: { backgroundColor: c.quiet }, quietDown: { backgroundColor: c.quietDown },
  plain: { paddingHorizontal: space.s8 }, flush: { marginLeft: -space.s8 }, plainDown: part.soft, stop: { backgroundColor: c.stopSoft }, stopDown: part.dim,
  beside: { flexDirection: 'row', gap: space.s12 }, stack: { gap: space.s12 },
  iconButton: { width: size.target, height: size.target, borderRadius: size.target / 2, alignItems: 'center', justifyContent: 'center' }, chosen: { backgroundColor: c.chosen },
  page: { flex: 1, backgroundColor: c.page }, behind: { position: 'absolute', top: 0, left: 0, right: 0 }, head: { paddingHorizontal: size.gutter, gap: space.s4, paddingBottom: space.s8 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.s8, minHeight: size.target }, barAlone: { marginBottom: 0, minHeight: 0, alignItems: 'flex-start' }, barEnd: { flexDirection: 'row', gap: space.s8, alignItems: 'center' },
  content: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s32 },
  clock: { position: 'absolute', top: 0, left: 0, right: 0 }, footer: { paddingHorizontal: size.gutter, paddingTop: space.s12, backgroundColor: c.page, borderTopWidth: size.line, borderTopColor: c.line },
  sheetScroll: { flexGrow: 0, flexShrink: 1 }, sheetBody: { paddingHorizontal: size.gutter, gap: space.s20 }, sheetFooter: { paddingHorizontal: size.gutter, paddingTop: space.s12 },
  section: { gap: space.s12 }, sectionHeadTall: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 }, sectionHead: { flexDirection: 'row', alignItems: 'center', gap: space.s8, flexWrap: roomy ? 'wrap' : 'nowrap' },
  rows: { backgroundColor: c.panel, borderRadius: size.card, overflow: 'hidden', ...ring(c) }, hair: { height: size.line, backgroundColor: c.line, marginLeft: space.s16 }, hairOpen: { marginLeft: 0 }, rowOpen: { paddingHorizontal: 0 },
  row: { minHeight: size.button + space.s8, paddingHorizontal: space.s16, paddingVertical: space.s12, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, rowDown: { backgroundColor: c.quiet }, rowIcon: { width: size.icon + (roomy ? space.s12 : space.s4), alignItems: 'center' }, rowWord: { flexShrink: 0, ...part.rowWord }, tick: { width: size.icon },
  chipWords: { flexShrink: 1 }, chip: { maxWidth: '100%', minHeight: size.buttonSmall, borderRadius: size.chip, paddingHorizontal: space.s16, paddingVertical: space.s8, flexDirection: 'row', alignItems: 'center', gap: space.s8, backgroundColor: c.quiet }, chipOn: { color: c.action }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 },
  segments: { flexDirection: 'row', backgroundColor: c.quiet, borderRadius: size.radius, padding: space.s4 }, segmentsTall: { flexDirection: 'column' }, segment: { minHeight: size.buttonSmall, borderRadius: size.radius - space.s4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s8 }, segmentOn: { backgroundColor: c.panel },
  track: { ...part.track, backgroundColor: c.off ?? c.soft, justifyContent: 'center' }, trackOn: { backgroundColor: c.action }, knob: { ...part.knob, backgroundColor: c.onAction }, knobOn: { alignSelf: 'flex-end' },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s4 }, step: { width: narrow ? size.buttonSmall : size.step, height: narrow ? size.buttonSmall : size.step, borderRadius: size.step / 2, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, stepMid: { alignItems: 'center', flexShrink: 1 },
  slide: { height: size.step, justifyContent: 'center' }, slideTrack: { ...part.slideTrack, backgroundColor: c.quietDown, overflow: 'hidden' }, slideFill: { height: '100%', backgroundColor: c.action }, slideRoom: { position: 'absolute', ...part.slideRoom }, slideKnob: { position: 'absolute', ...part.slideKnob, backgroundColor: c.panel, borderColor: c.action },
  field: { gap: space.s4 }, input: { minHeight: size.target, borderRadius: size.small + space.s4, backgroundColor: c.quiet, color: c.ink, paddingHorizontal: space.s16, paddingVertical: space.s12 }, inputTall: { ...part.inputTall, textAlignVertical: 'top' } as TextStyle,
  note: { flexDirection: 'row', gap: space.s12, padding: space.s16, borderRadius: size.card, backgroundColor: c.quiet }, noteCare: { backgroundColor: c.careSoft }, noteStop: { backgroundColor: c.stopSoft },
  empty: { gap: space.s8, paddingVertical: space.s24 },
  lines: { gap: space.s4 }, line: { flexDirection: roomy ? 'column' : 'row', alignItems: roomy ? 'flex-start' : 'center', gap: roomy ? 0 : space.s12, ...part.line }, lineTap: { minHeight: size.target }, setName: part.setName, setTight: part.setTight, setAmount: part.setAmount,
  last: { gap: space.s8 },
}));
export const hairline = StyleSheet.hairlineWidth;
