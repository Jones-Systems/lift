// The calm full-screen moment every step sits in: where you are, the way back, the way out, and one button at the foot.
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View, type AccessibilityRole, type StyleProp, type ViewStyle } from 'react-native';
import { SimulatedChrome } from '../../../variants/a/frame';
import { L } from '../../../variants/a/theme';
import type { Live } from '../../core/types';
import { Arrive, Button, Icon, IconButton, Tap, Txt, type IconName } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { clock, useNow } from '../../areas/workout/parts';
import { MOST, sizes } from './tokens';

/** A press that also says whether it is on or open. In a browser the shared one keeps that to itself. */
export function Press({ children, label, role = 'button', on, open, disabled, onPress, testID, style, down }: { children: ReactNode; label: string; role?: AccessibilityRole; on?: boolean; open?: boolean; disabled?: boolean; onPress: () => void; testID?: string; style?: StyleProp<ViewStyle>; down?: StyleProp<ViewStyle> }) {
  const ticks = role === 'checkbox' || role === 'radio';
  return <Pressable testID={testID} accessibilityRole={role} accessibilityLabel={label} disabled={disabled} aria-checked={ticks ? !!on : undefined} aria-pressed={!ticks && on !== undefined ? on : undefined} aria-expanded={open} accessibilityState={{ checked: ticks ? !!on : undefined, selected: ticks ? undefined : on, expanded: open, disabled }} onPress={onPress} style={({ pressed }) => [style, pressed && down]}>{children}</Pressable>;
}
/** A line in a list that can be ticked or opened. */
export function Line({ title, sub, left, on, open, onPress, testID, spoken }: { title: string; sub?: string; left?: ReactNode; /** Ticked or not. */ on?: boolean; /** Opens what is under it. */ open?: boolean; onPress: () => void; testID?: string; spoken?: string }) {
  const styles = useStyles();
  return <Press testID={testID} role={on === undefined ? 'button' : 'checkbox'} label={spoken ?? [title, sub].filter(Boolean).join(', ')} on={on} open={open} onPress={onPress} down={styles.lineDown} style={styles.line}>{left ?? (on === undefined ? null : <View style={[styles.box, on && styles.boxOn]}>{on ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : null}</View>)}
    <View style={styles.grow}><Txt role="bodyStrong">{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View>{open === undefined ? null : <Icon name={open ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} />}</Press>;
}
/** A workout under way, still counting. */
export function StillGoing({ live, brief }: { live: Live; brief?: boolean }) {
  const styles = useStyles(), { roomy } = useLook(), tiny = brief && roomy, paused = live.pausedAt !== null, now = useNow(!paused), at = live.pausedAt ?? now, resting = live.phase === 'rest' && live.restEnds !== null;
  const time = resting ? clock(Math.max(0, live.restEnds! - at) + 999) : clock(at - live.startedAt), name = paused ? 'Paused' : resting ? 'Rest' : 'Workout', words = paused ? name : resting && !tiny ? `${name} ${time}` : time;
  return <View testID="report-live" accessible accessibilityLabel={`Your workout is still open. ${name}, ${time}`} style={styles.going}>{brief && !tiny ? null : <Icon name="timer" tone="action" box={size.iconSmall} />}<Txt role="caption" tone="action" digits numberOfLines={1} maxFontSizeMultiplier={MOST}>{words}</Txt></View>;
}
export function Frame({ step, title, live, onBack, onClose, tools, children, footer, fixed, testID }: {
  /** "Step 1 of 3" */ step?: string; title: string; live?: Live | null; onBack?: () => void; onClose?: () => void; /** Small controls under the title, or beside it on a short screen. */ tools?: ReactNode; children: ReactNode; footer?: ReactNode; /** The step fills the room itself instead of scrolling. */ fixed?: boolean; testID: string;
}) {
  const styles = useStyles(), { short, roomy, narrow } = useLook(), snug = fixed && short, flow = !fixed && short && roomy;
  const name = <Txt role={snug ? 'bodyStrong' : fixed && (narrow || roomy) ? 'button' : 'sectionTitle'} accessibilityRole="header" testID="report-title" {...({ tabIndex: -1 } as object)} maxFontSizeMultiplier={fixed ? MOST : undefined} style={[(snug || !fixed) && styles.grow, styles.title]}>{title}</Txt>, close = onClose ? <IconButton icon="x" label="Close the report" testID="report-close" onPress={onClose} /> : null;
  return <View testID={testID} style={styles.page}>
    {(!fixed || snug) && !step && !onBack && !close && !live ? null : <View style={styles.bar}>{onBack ? <IconButton icon="chevron-left" label="Back" testID="report-back" onPress={onBack} /> : null}
      {snug ? name : <View style={styles.grow}>{step ? <Txt role="meta" tone="soft" maxFontSizeMultiplier={MOST}>{step}</Txt> : null}{fixed ? name : null}</View>}
      {live && !snug ? <StillGoing live={live} brief={narrow} /> : null}{snug ? tools : null}{close}</View>}
    {snug ? null : fixed ? tools ? <View style={styles.tools}>{tools}</View> : null : <View style={styles.head}>{name}</View>}
    {fixed ? <View style={styles.grow}>{children}{live && snug ? <View pointerEvents="none" style={styles.goingAt}><StillGoing live={live} /></View> : null}</View> : <ScrollView testID={`${testID}-scroll`} keyboardShouldPersistTaps="handled" style={styles.grow} contentContainerStyle={styles.words}>{children}{flow ? footer : null}</ScrollView>}
    {footer && !flow ? <View style={[styles.foot, fixed && short && styles.footSnug]}>{footer}</View> : <View style={styles.under} />}
    <SimulatedChrome />
  </View>;
}
/** A short question or message over the step, or over the app. Built like the app's own sheets. */
export function Ask({ title, children, footer, onClose, testID }: { title: string; children?: ReactNode; footer: ReactNode; onClose: () => void; testID: string }) {
  const styles = useStyles(), { calm } = useLook();
  return <View role="dialog" aria-modal accessibilityViewIsModal aria-label={title} style={styles.over}>
    <Tap label="Close" testID="report-scrim" onPress={onClose} style={styles.scrim} down={null}><View /></Tap>
    <Arrive rise={calm ? 0 : 60} style={styles.ask}><View style={styles.askHead}><Txt role="sectionTitle" accessibilityRole="header" testID="report-ask-title" {...({ tabIndex: -1 } as object)} style={[styles.grow, styles.title]}>{title}</Txt><IconButton icon="x" label="Close" testID="report-ask-close" onPress={onClose} /></View>
      <ScrollView testID={testID} style={styles.askScroll} contentContainerStyle={styles.askWords}>{children}<View style={styles.askFoot}>{footer}</View></ScrollView></Arrive>
  </View>;
}
/** One of the two plain buttons under the picture. */
export function Choice({ label, on, onPress, testID, spoken, role }: { label: string; on?: boolean; role?: AccessibilityRole; onPress: () => void; testID: string; spoken?: string }) {
  const styles = useStyles();
  return <Press testID={testID} label={spoken ?? label} role={role ?? (on === undefined ? 'button' : 'checkbox')} on={on} onPress={onPress} down={styles.choiceDown} style={[styles.choice, on && styles.choiceOn]}>{on ? <Icon name="check" tone="action" box={size.iconSmall} /> : null}<Txt role="bodyStrong" tone={on ? 'action' : 'ink'} maxFontSizeMultiplier={MOST} style={styles.middle}>{label}</Txt></Press>;
}
/** A small control for the picture: with its words, or as an icon where the screen is short. */
export function Tool({ icon, label, spoken, on, onPress, testID }: { icon: IconName; label: string; spoken?: string; on?: boolean; onPress: () => void; testID: string }) {
  const styles = useStyles(), { short } = useLook(); if (short) return <IconButton icon={icon} label={spoken ?? label} testID={testID} on={on} tone={on ? 'action' : 'ink'} onPress={onPress} />;
  return <Press testID={testID} label={spoken ?? label} on={on} onPress={onPress} down={styles.choiceDown} style={[styles.tool, on && styles.choiceOn]}><Icon name={icon} tone={on ? 'action' : 'ink'} box={size.iconSmall} /><Txt role="meta" tone={on ? 'action' : 'ink'} maxFontSizeMultiplier={MOST}>{label}</Txt></Press>;
}
/** What can be done with the mark being changed. */
export function Act({ label, icon, spoken, onPress, testID, lifted }: { label: string; icon?: IconName; spoken?: string; onPress: () => void; testID: string; /** Floats over the picture by itself. */ lifted?: boolean }) {
  const styles = useStyles();
  return <Tap testID={testID} label={spoken ?? label} onPress={onPress} down={styles.choiceDown} style={[styles.act, lifted && styles.actLifted]}>{icon ? <Icon name={icon} box={size.iconSmall} /> : null}<Txt role="bodyStrong" maxFontSizeMultiplier={MOST} numberOfLines={1}>{label}</Txt></Tap>;
}
export const HelpWay = ({ onPress, loud }: { onPress: () => void; loud?: boolean }) => { const styles = useStyles(); return <Button small kind={loud ? 'stop' : 'plain'} icon="shield-check" testID="report-get-help" label={loud ? 'When to get help' : 'Hurt or unwell? Get help'} onPress={onPress} style={[start, loud && styles.loud]} />; };
const start = { alignSelf: 'flex-start' } as const;

const useStyles = makeStyles(({ c, short, narrow }) => ({
  page: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.page, paddingTop: L.viewport.safeTop - (short ? space.s8 : 0) }, grow: { flex: 1, minWidth: 0, minHeight: 0 }, title: { outlineStyle: 'none' } as object,
  bar: { flexDirection: 'row', alignItems: 'center', gap: narrow ? space.s4 : space.s8, minHeight: size.target, paddingLeft: size.gutter, paddingRight: space.s12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingLeft: size.gutter, paddingRight: space.s12, paddingBottom: space.s8 }, tools: { flexDirection: 'row', flexWrap: 'wrap' as const, gap: space.s8, paddingHorizontal: size.gutter, paddingTop: space.s8, paddingBottom: space.s12 },
  going: { flexDirection: 'row', alignItems: 'center', gap: space.s4, backgroundColor: c.chosen, borderRadius: size.chip, paddingHorizontal: space.s12, paddingVertical: space.s4 },
  goingAt: { position: 'absolute', right: size.gutter + space.s4, top: space.s4 },
  words: { paddingHorizontal: size.gutter, paddingTop: space.s8, paddingBottom: space.s32, gap: space.s24 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s12, paddingBottom: L.viewport.safeBottom, gap: space.s12, borderTopWidth: size.line, borderTopColor: c.line, backgroundColor: c.page }, footSnug: { paddingTop: space.s8, gap: space.s8, paddingBottom: L.viewport.safeBottom - space.s8 }, under: { height: L.viewport.safeBottom },
  over: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' }, scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: c.scrim }, ask: { maxHeight: '88%' as const, backgroundColor: c.page, borderTopLeftRadius: size.radius, borderTopRightRadius: size.radius, overflow: 'hidden' },
  askHead: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingLeft: size.gutter, paddingRight: space.s12, paddingVertical: space.s12 }, askScroll: { flexGrow: 0, flexShrink: 1 }, askWords: { paddingHorizontal: size.gutter, paddingBottom: L.viewport.safeBottom + space.s8, gap: space.s20 }, askFoot: { gap: space.s12 },
  line: { minHeight: size.button + space.s8, paddingHorizontal: space.s16, paddingVertical: space.s12, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, lineDown: { backgroundColor: c.quiet }, box: { ...sizes.box, borderColor: c.soft, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, boxOn: { backgroundColor: c.action, borderColor: c.action },
  act: { minHeight: size.buttonSmall, borderRadius: size.chip, paddingHorizontal: space.s12, flexDirection: 'row', alignItems: 'center', gap: space.s8, backgroundColor: c.quiet }, loud: { backgroundColor: c.panel }, actLifted: { backgroundColor: c.panel, paddingHorizontal: space.s16, borderWidth: size.line, borderColor: c.line, shadowColor: c.ink, ...sizes.shadow },
  choice: { flexGrow: 1, flexShrink: 1, flexBasis: narrow ? 'auto' : 0, ...sizes.choice, borderRadius: size.radius, paddingHorizontal: space.s8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s4, backgroundColor: c.quiet }, tool: { minHeight: size.buttonSmall, borderRadius: size.chip, paddingHorizontal: space.s16, flexDirection: 'row', alignItems: 'center', gap: space.s8, backgroundColor: c.quiet }, choiceDown: { backgroundColor: c.quietDown }, choiceOn: { backgroundColor: c.chosen }, middle: { textAlign: 'center' as const, flexShrink: 1 },
}));
