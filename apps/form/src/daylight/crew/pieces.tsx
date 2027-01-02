// More of what this version is made of: round marks you can go to, a round place to choose, answers that unfold, steps in order, and full-screen moments with a lane.
import { useState, type ReactNode, type Ref } from 'react';
import { ScrollView, View } from 'react-native';
import { useForm } from '../../whole/core/store';
import { Arrive, Icon, IconButton, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { Face, Still } from './Faces';
import { Lane } from './Lane';
import { bigTitle, Link } from './parts';
import { box, clear, face, part, round, text, wash } from './tokens';

/* ---------------- somewhere to go ---------------- */

const soft = { aqua: wash.aqua, sun: wash.sun, leaf: wash.leaf, sand: wash.sand, plain: wash.leafPale } as const;
export type Soft = keyof typeof soft;
/** A round mark with the thing itself in it and, under its name, what is true now. */
export function Mark({ title, now, icon, pic, inner, tone = 'leaf', onPress, testID, chosen, role, fresh, wide }: { title: string; now?: string; icon?: IconName; /** A movement, moving. */ pic?: string; inner?: ReactNode; tone?: Soft; onPress: () => void; testID?: string; chosen?: boolean; role?: 'radio' | 'checkbox'; /** Something waits here. */ fresh?: boolean; /** Two to a row. */ wide?: boolean }) {
  const styles = useStyles(), { roomy } = useLook();
  return <Tap testID={testID} role={role} chosen={chosen} label={[title, now].filter(Boolean).join(', ')} onPress={onPress} style={[styles.mark, wide && !roomy && styles.half]}>
    <View style={[styles.ring, chosen && styles.ringOn]}><View style={[styles.round, { backgroundColor: soft[tone] }]}>{inner ?? (pic ? <Pic id={pic} box={box.pic} plain /> : icon ? <Still><Icon name={icon} tone={tone === 'sun' ? 'care' : 'action'} box={26} /></Still> : null)}</View>
      {chosen ? <View style={styles.tick}><Still><Icon name="check" tone="onAction" box={14} /></Still></View> : fresh ? <View style={styles.fresh} /> : null}</View>
    <View style={styles.markWords}><Txt role="bodyStrong" style={roomy ? undefined : styles.center}>{title}</Txt>{now ? <Txt role="caption" tone="soft" style={roomy ? undefined : styles.center}>{now}</Txt> : null}</View></Tap>;
}
export const Marks = ({ children, label }: { children: ReactNode; label?: string }) => <View accessibilityLabel={label} style={useStyles().marks}>{children}</View>;

/* ---------------- choosing ---------------- */

/** One thing to choose: a round place that fills in, and what follows from it under the words. Nothing moves on by itself. */
export function Pick({ title, sub, on, onPress, left, many, testID, children, tone }: { title: string; sub?: string; on: boolean; onPress: () => void; left?: ReactNode; /** More than one can be on. */ many?: boolean; testID?: string; /** Shows once it is on. */ children?: ReactNode; tone?: 'stop' }) {
  const styles = useStyles();
  return <View><Tap testID={testID} role={many ? 'checkbox' : 'radio'} chosen={on} label={[title, sub].filter(Boolean).join('. ')} onPress={onPress} style={styles.pick}><View style={[styles.dot, many && styles.dotMany, on && styles.dotOn]}>{on ? <Still><Icon name="check" tone="onAction" box={15} /></Still> : null}</View>{left}<View style={styles.grow}><Txt role={on ? 'bodyStrong' : 'body'} tone={tone}>{title}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View></Tap>
    {on && children ? <Arrive fast style={styles.after}>{children}</Arrive> : null}</View>;
}
export const Picks = ({ children, label }: { children: ReactNode; label: string }) => <View accessibilityLabel={label} style={useStyles().picks}>{children}</View>;

/* ---------------- telling ---------------- */

/** The large words at the top of a page. */
export function Top({ title, sub, kicker, children }: { title: string; sub?: string; kicker?: string; children?: ReactNode }) {
  const styles = useStyles(), { roomy, narrow } = useLook(), long = title.length > (narrow ? 14 : 20);
  return <View style={styles.top}>{kicker ? <Txt tone="soft">{kicker}</Txt> : null}<Txt role={long ? 'pageTitle' : 'display'} accessibilityRole="header" style={long ? undefined : bigTitle(roomy)}>{title}</Txt>{sub ? <Txt tone="soft">{sub}</Txt> : null}{children}</View>;
}
/** A question that unfolds its answer. */
export function Fold({ q, a, action, onAction, testID }: { q: string; a: string; action?: string; onAction?: () => void; testID?: string }) {
  const [open, setOpen] = useState(false), styles = useStyles();
  return <View style={styles.fold}><Tap testID={testID} open={open} label={q} onPress={() => setOpen(!open)} style={styles.foldHead}><Txt role="bodyStrong" style={styles.grow}>{q}</Txt><Icon name={open ? 'chevron-up' : 'chevron-down'} tone="soft" box={size.iconSmall} /></Tap>{open ? <Arrive fast style={styles.foldIn}><Txt>{a}</Txt>{action && onAction ? <Link label={action} onPress={onAction} /> : null}</Arrive> : null}</View>;
}
/** What to do, in order. */
export function Steps({ list, tone = 'action' }: { list: readonly string[]; tone?: 'action' | 'stop' }) {
  const styles = useStyles();
  return <View style={styles.steps}>{list.map((x, i) => <View key={x} style={styles.step}><Txt role="button" tone={tone} digits style={styles.count}>{`${i + 1}`}</Txt><Txt style={styles.grow}>{x}</Txt></View>)}</View>;
}
/** Short lines that are true, each with a small mark. */
export function Points({ list, icon = 'check', tone = 'action' }: { list: readonly string[]; icon?: IconName; tone?: 'action' | 'soft' | 'stop' }) {
  const styles = useStyles();
  return <View style={styles.points}>{list.map((x) => <View key={x} style={styles.point}><View style={styles.pointMark}><Icon name={icon} tone={tone} box={size.iconSmall} /></View><Txt style={styles.grow}>{x}</Txt></View>)}</View>;
}
/** Red for help, sand-sun for care. It is the one thing that may fill its width with color. */
export function Aside({ kind = 'care', title, children, testID }: { kind?: 'care' | 'stop' | 'calm'; title?: string; children?: ReactNode; testID?: string }) {
  const styles = useStyles(), tone = kind === 'calm' ? 'ink' : kind;
  return <View testID={testID} style={[styles.aside, kind === 'stop' && styles.stop, kind === 'calm' && styles.calm]}>{title ? <Txt role="bodyStrong" tone={tone}>{title}</Txt> : null}{typeof children === 'string' ? <Txt>{children}</Txt> : children}</View>;
}

/* ---------------- full-screen moments ---------------- */

/** A moment of its own, with your face riding a lane when it has steps. */
export function Full({ children, footer, testID, onClose, closeWord = 'Close', onBack, steps, at, label, trailing, scroller, middle }: {
  children: ReactNode; footer?: ReactNode; testID?: string; onClose?: () => void; closeWord?: string; onBack?: () => void; /** The lane: how many marks in each group, and how many are behind you. */ steps?: readonly number[]; at?: number; label?: string; trailing?: ReactNode; scroller?: Ref<ScrollView>; /** Sits in the middle of the page when there is room. */ middle?: boolean;
}) {
  const styles = useStyles(), { top, bottom } = useSpot();
  return <View testID={testID} style={styles.full}>
    <View style={[styles.fullTop, { paddingTop: top }]}><View style={styles.fullBar}>{onBack ? <IconButton bare icon="chevron-left" label="Back" testID="step-back" onPress={onBack} /> : null}<View style={styles.grow}>{steps ? <Lane mine groups={steps} done={at ?? 0} rider={<Face me of={face.lane} />} label={label ?? 'How far along'} /> : null}</View>{trailing}{onClose ? <IconButton bare icon="x" label={closeWord} testID="close" onPress={onClose} /> : null}</View></View>
    <ScrollView ref={scroller} testID={testID ? `${testID}-scroll` : undefined} keyboardShouldPersistTaps="handled" style={styles.grow} contentContainerStyle={[styles.fullIn, middle && styles.middle]}>{children}</ScrollView>
    {footer ? <View style={[styles.fullFoot, { paddingBottom: bottom }]}>{footer}</View> : null}
  </View>;
}

const useStyles = makeStyles(({ c, roomy, narrow }) => ({
  grow: { flex: 1, minWidth: 0 }, center: { textAlign: 'center' as const },
  marks: roomy ? { gap: space.s12 } : { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s20, marginHorizontal: -space.s8 }, mark: roomy ? { flexDirection: 'row', alignItems: 'center', gap: space.s16, minHeight: face.mark } : { width: part.third, alignItems: 'center', gap: space.s4, paddingHorizontal: space.s4 }, half: { width: part.half },
  ring: { borderWidth: face.ring, borderColor: clear, borderRadius: box.full, padding: box.thin }, ringOn: { borderColor: c.action }, round: { width: narrow ? box.pic : face.mark, height: narrow ? box.pic : face.mark, borderRadius: face.mark / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, markWords: roomy ? { flex: 1 } : { alignItems: 'center' },
  tick: { position: 'absolute', right: 0, bottom: 0, width: space.s24, height: space.s24, borderRadius: space.s12, backgroundColor: c.action, borderWidth: box.thin, borderColor: c.panel, alignItems: 'center', justifyContent: 'center' }, fresh: { position: 'absolute', right: space.s4, top: space.s4, width: box.nowDot, height: box.nowDot, borderRadius: box.nowDot, backgroundColor: c.stop, borderWidth: box.thin, borderColor: c.panel },
  picks: { gap: space.s4 }, pick: { minHeight: box.day, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, dot: { width: box.radio, height: box.radio, borderRadius: box.radio / 2, borderWidth: box.thin, borderColor: c.soft, alignItems: 'center', justifyContent: 'center' }, dotMany: { borderRadius: space.s8 }, dotOn: { backgroundColor: c.action, borderColor: c.action }, after: { marginLeft: roomy ? 0 : box.radio + space.s12, paddingBottom: space.s12, gap: space.s8 },
  top: { gap: space.s4 }, fold: { borderBottomWidth: box.hair, borderBottomColor: c.line }, foldHead: { minHeight: box.day, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: space.s8 }, foldIn: { paddingBottom: space.s16, gap: space.s4 },
  steps: { gap: space.s12 }, step: { flexDirection: 'row', gap: space.s8 }, count: { minWidth: space.s24 }, points: { gap: space.s8 }, point: { flexDirection: 'row', gap: space.s12 }, pointMark: { paddingTop: box.inner },
  aside: { backgroundColor: c.careSoft, borderRadius: round.field, padding: space.s16, gap: space.s8 }, stop: { backgroundColor: c.stopSoft }, calm: { backgroundColor: wash.leafPale },
  full: { flex: 1, backgroundColor: c.panel }, fullTop: { backgroundColor: wash.sand, borderBottomLeftRadius: round.sheet, borderBottomRightRadius: round.sheet, paddingHorizontal: space.s12, paddingBottom: space.s8 }, fullBar: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s8 }, fullIn: { flexGrow: 1, paddingHorizontal: size.gutter, paddingTop: space.s24, paddingBottom: space.s24, gap: space.s24 }, middle: { justifyContent: 'center' },
  fullFoot: { backgroundColor: c.panel, paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s8 },
}));
export const cueText = text.cue;
