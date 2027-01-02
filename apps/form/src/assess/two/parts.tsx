// What every screen of this version is made of: the workout's own frame with one soft color at the top, the large person, and left beside right.
import { createContext, useContext, useEffect, useState, type ReactNode, type Ref } from 'react';
import { Animated, ScrollView, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, IconButton, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Person } from '../../whole/person';
import { useSpot } from '../../whole/place';
import { CoachButton } from '../../whole/Shell';
import { clock } from '../../whole/areas/workout/parts';
import type { Check, CheckId } from '../checks';
import { reachOf, shortAnswer, type Answer, type Said } from '../results';
import type { Flow } from './flow';
import { unsure } from '../tokens';
import { field, k, sizes, type Field } from './tokens';

/* ---------------- the frame ---------------- */

/** Whether words sit on the color or on the white part, so a round button shows on both. */
const OnColor = createContext(false);
/** One soft color, the large person on it, and a white lower part whose button never moves. */
export function Frame({ tone, bar, trail, stage, children, foot, second, tall, testID, alone, head, scroller }: {
  tone: Field; bar?: ReactNode; trail?: ReactNode; /** On the color. Left out when the words need the room. */ stage?: ReactNode; children?: ReactNode; /** Stays in view. */ foot?: ReactNode; /** The lesser way on, under the main button. With large text it ends the page instead, so the words keep their room. */ second?: ReactNode; /** The lower part may take more. */ tall?: boolean; testID: string; /** No lower part at all. */ alone?: boolean; /** Words on the color, in the person’s place. */ head?: ReactNode; scroller?: Ref<ScrollView>;
}) {
  const styles = useStyles(), { top, bottom } = useSpot(), { height } = useWindowDimensions(), [was, setWas] = useState(tone), [at] = useState(() => new Animated.Value(1)), { calm, roomy } = useLook();
  useEffect(() => { if (was === tone) return undefined; at.setValue(0); const run = Animated.timing(at, { toValue: 1, duration: calm ? 1 : k.field, useNativeDriver: false }); run.start(({ finished }) => { if (finished) setWas(tone); }); return () => run.stop(); }, [at, calm, tone, was]);
  return <View testID={testID} style={[styles.page, { backgroundColor: field[was] }]}>
    {was === tone ? null : <Animated.View pointerEvents="none" style={[styles.fill, { backgroundColor: field[tone], opacity: at }]} />}
    <View style={{ paddingTop: top }}>{bar}{trail}{head && !roomy ? <OnColor.Provider value><View style={styles.headIn}>{head}</View></OnColor.Provider> : null}</View>
    {alone ? <View style={[styles.alone, { paddingBottom: bottom }]}>{children}</View> : <>
      {stage ? <View style={styles.stage}>{stage}</View> : null}
      <View style={[styles.panel, stage ? { maxHeight: height * (tall ? k.mostTall : k.most) } : styles.whole]}>
        <ScrollView ref={scroller} testID={`${testID}-scroll`} keyboardShouldPersistTaps="handled" style={stage ? styles.scroll : styles.grow} contentContainerStyle={styles.inside}>{roomy ? head : null}{children}{roomy ? second : null}</ScrollView>
        {foot ? <View style={[styles.foot, { paddingBottom: bottom }]}>{foot}{roomy ? null : second}</View> : <View style={{ height: bottom }} />}
      </View></>}
  </View>;
}
/** The workout's top row: the clock that pauses, today's sets, and Coach. */
export function Bar({ spent, onPause, onSets, close }: { spent?: number; onPause?: () => void; onSets?: () => void; /** A cross in the clock's place, where nothing is under way. */ close?: () => void }) {
  const styles = useStyles(), { narrow, roomy } = useLook();
  return <View style={styles.bar}>
    {close ? <IconButton bare icon="x" label="Not now" testID="check-close" onPress={close} /> : <Tap testID="check-pause" label={`Stop or pause. ${clock((spent ?? 0) * 1000)} so far`} onPress={onPause} style={styles.clock}><View style={styles.pause}><View style={styles.pauseBar} /><View style={styles.pauseBar} /></View><Txt role="bodyStrong" digits>{clock((spent ?? 0) * 1000)}</Txt></Tap>}
    <View style={styles.barEnd}>{onSets ? <Tap testID="check-sets" label="Today’s sets" onPress={onSets} style={styles.sets}><Icon name="list" box={size.iconSmall} /><Txt role="bodyStrong" numberOfLines={1} maxFontSizeMultiplier={1.35}>{narrow || roomy ? 'Sets' : 'Today’s sets'}</Txt></Tap> : null}<CoachButton small /></View>
  </View>;
}
/** One bar for each check, a piece for each side, then the sets that come after. It is all one workout. */
export function Trail({ flow, at, side, later, onPress }: { flow: Flow; at?: CheckId; side?: number; later: number; onPress?: () => void }) {
  const styles = useStyles(), n = at ? flow.mine.findIndex((c) => c.id === at) + 1 : flow.doneCount;
  const inside = <>{flow.mine.map((c) => <View key={c.id} style={styles.part}>{(c.sided ? [0, 1] : [0]).map((i) => <View key={i} style={[styles.piece, c.id === at && styles.pieceNow, (!!flow.said[c.id] || (c.id === at && (side ?? 0) > i)) && styles.pieceDone]} />)}</View>)}{Array.from({ length: later }, (_, i) => <View key={i} style={[styles.part, sizes.later]}><View style={styles.piece} /></View>)}</>;
  return onPress ? <Tap testID="check-trail" label={`Check ${n} of ${flow.mine.length}, then ${later} movements. See today’s sets`} onPress={onPress} style={styles.trail}>{inside}</Tap> : <View style={styles.trail}>{inside}</View>;
}

/* ---------------- the person ---------------- */

/** The large person, drawn only on the screen in view. */
export function Big({ id, still, start }: { id: string; still?: boolean; start?: boolean }) {
  const { showing } = useSpot(), styles = useStyles(), [room, setRoom] = useState<{ w: number; h: number } | null>(null), side = room ? Math.min(room.w, room.h) : 0;
  return <View style={styles.fill} onLayout={(e) => setRoom({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>{showing && room ? <View pointerEvents="none" style={{ position: 'absolute', left: (room.w - side) / 2, top: (room.h - side) / 2, width: side, height: side }}><Person id={id} playing={!still} phase={start ? 0 : undefined} /></View> : null}</View>;
}
/** Where someone would see themselves, clearly only a picture. No camera is opened here. */
export function Mirror({ id, children }: { id: string; /** The workout's own stage, with its steps. */ children?: ReactNode }) {
  const styles = useStyles();
  return <View style={styles.mirrorSpot} testID="check-mirror"><View style={styles.mirror}>{children ?? <Big id={id} />}</View><View style={styles.sample}><Icon name="camera" box={size.iconSmall} /><Txt role="caption" maxFontSizeMultiplier={1.35}>Sample picture. Your camera is off.</Txt></View></View>;
}

/* ---------------- words ---------------- */

/** A question with its way back. */
export function Ask({ above, title, onBack, children }: { above?: string; title: string; onBack?: () => void; children?: ReactNode }) {
  const styles = useStyles(), { roomy } = useLook(), onColor = useContext(OnColor);
  return <View style={roomy ? styles.askTall : styles.ask}>{onBack ? <Tap label="Back" testID="check-back" onPress={onBack} style={[styles.light, onColor && styles.white]}><Icon name="chevron-left" /></Tap> : null}<View style={roomy ? undefined : styles.grow}>{above ? <Txt role="bodyStrong" tone="soft">{above}</Txt> : null}<Txt role="sectionTitle" accessibilityRole="header">{title}</Txt>{children}</View></View>;
}
/** One answer of a few, or a next step. */
export function Pick({ label, on, onPress, testID, icon, sub, role = 'radio', open }: { /** For "Not sure": words on white with a dashed edge. */ open?: boolean; label: string; on?: boolean; onPress: () => void; testID?: string; icon?: IconName; sub?: string; role?: 'radio' | 'button' | 'checkbox' }) {
  const styles = useStyles();
  return <Tap role={role} testID={testID} label={[label, sub].filter(Boolean).join('. ')} chosen={on} onPress={onPress} down={styles.pickDown} style={[styles.pick, open && unsure, on && styles.pickOn]}>{icon ? <Icon name={icon} tone="action" /> : null}<View style={styles.grow}><Txt role="bodyStrong">{label}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View>{on ? <Icon name="check" tone="action" /> : null}</Tap>;
}
export const Picks = ({ children, label }: { children: ReactNode; label: string }) => <View accessibilityRole="radiogroup" accessibilityLabel={label} style={useStyles().picks}>{children}</View>;
/** What to do, one step under the other. */
export function Steps({ steps, cues }: { steps: readonly string[]; cues?: readonly string[] }) {
  const styles = useStyles(), { scale, short } = useLook(), words = short ? undefined : { fontSize: sizes.stepWords.fontSize * Math.min(scale, 1.5), lineHeight: sizes.stepWords.lineHeight * Math.min(scale, 1.5) };
  return <View testID="check-steps" style={styles.steps}>{steps.map((x, i) => <View key={x} style={styles.step}><View style={styles.number}><Txt role="bodyStrong" digits maxFontSizeMultiplier={1.1}>{`${i + 1}`}</Txt></View><Txt role={short ? 'body' : 'button'} style={[styles.grow, words]}>{x}</Txt></View>)}{cues?.map((x) => <Txt key={x} tone="soft">{x}</Txt>)}</View>;
}

/** Left beside right, with a soft line for how far each went when that is known. Never a grade. */
export function Pair({ c, said, small }: { c: Check; said: Partial<Said>; small?: boolean }) {
  const styles = useStyles(), { roomy } = useLook();
  const one = (name: string, a: Answer | undefined) => { const reach = reachOf(c.id, a); return <View key={name} accessible accessibilityLabel={`${name}, ${shortAnswer(c.id, a)}`} style={styles.side}>
    <Txt role="meta" tone="soft">{name}</Txt><Txt role={small ? 'bodyStrong' : 'sectionTitle'} digits tone={a === undefined || a === 'unsure' ? 'soft' : 'ink'}>{shortAnswer(c.id, a)}</Txt>{small ? null : <View style={styles.reach}>{reach === null ? null : <View style={[styles.reachIn, { width: `${Math.max(8, reach * 100)}%` }]} />}</View>}</View>; };
  if (c.sided) return <View style={[styles.pair, roomy && styles.pairTall]}>{one('Left', said.left)}{one('Right', said.right)}</View>;
  const n = said.count; return <Txt role={small ? 'bodyStrong' : 'value'} digits tone={n === 'unsure' || n === undefined ? 'soft' : 'ink'}>{n === undefined ? 'Not yet' : n === 'unsure' ? 'Not sure' : `${n} ${n === 1 ? 'time' : 'times'}`}</Txt>;
}
/** Words in the middle of a change: the new ones come in once the old ones have been seen. */
export function Later({ wait, children, style }: { wait: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { calm } = useLook(), [at] = useState(() => new Animated.Value(calm || !wait ? 1 : 0));
  useEffect(() => { if (calm || !wait) { at.setValue(1); return undefined; } const run = Animated.timing(at, { toValue: 1, delay: wait, duration: k.swap, useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm, wait]);
  return <Animated.View style={[style, { opacity: at, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [space.s12, 0] }) }] }]}>{children}</Animated.View>;
}
/** Two small ways under the main button. */
export function Under({ children }: { children: ReactNode }) { return <View style={useStyles().under}>{children}</View>; }

const useStyles = makeStyles(({ c, short, roomy }) => ({
  page: { flex: 1 }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, grow: { flex: 1, minWidth: 0 }, alone: { flex: 1 }, whole: { flex: 1 },
  headIn: { paddingHorizontal: size.gutter, paddingBottom: short ? space.s12 : space.s20 }, stage: { flex: 1, minHeight: short ? k.personShort : k.person }, panel: { flexShrink: 1, backgroundColor: c.page, overflow: 'hidden', ...sizes.panel }, scroll: { flexGrow: 0, flexShrink: 1 }, inside: { paddingHorizontal: size.gutter, paddingTop: short ? space.s16 : space.s20, paddingBottom: space.s12, gap: short ? space.s8 : space.s12 },
  foot: { flexShrink: 0, paddingHorizontal: size.gutter, paddingTop: space.s8, gap: space.s4 },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: space.s8, paddingRight: size.gutter }, barEnd: { flexDirection: 'row', gap: space.s8, alignItems: 'center' }, sets: { minHeight: size.target, borderRadius: size.target / 2, paddingHorizontal: space.s16, flexDirection: 'row', alignItems: 'center', gap: space.s8, backgroundColor: c.panel },
  clock: { minHeight: size.target, flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingHorizontal: space.s12 }, pause: { flexDirection: 'row', ...sizes.pause }, pauseBar: { ...sizes.pauseBar, backgroundColor: c.ink },
  trail: { flexDirection: 'row', gap: short ? space.s4 : space.s8, paddingHorizontal: size.gutter, paddingTop: short ? space.s4 : space.s8, paddingBottom: short ? space.s8 : space.s12 }, part: { flex: 1, flexDirection: 'row', gap: sizes.trail.gap, height: sizes.trail.height, borderRadius: sizes.trail.borderRadius, overflow: 'hidden' }, piece: { flex: 1, backgroundColor: c.stageDeep }, pieceNow: { backgroundColor: c.onAction }, pieceDone: { backgroundColor: c.action },
  mirrorSpot: { flex: 1, paddingHorizontal: space.s8 }, mirror: { flex: 1, paddingTop: space.s12, overflow: 'hidden', backgroundColor: c.page, ...sizes.mirror }, sample: { paddingVertical: space.s4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s8 },
  light: { width: size.target, height: size.target, borderRadius: size.target / 2, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, white: { backgroundColor: c.panel }, ask: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, askTall: { gap: space.s8 }, picks: { gap: space.s8 }, pick: { ...(short ? sizes.pillShort : sizes.pill), backgroundColor: c.quiet, paddingHorizontal: space.s20, paddingVertical: space.s8, flexDirection: 'row', alignItems: 'center', gap: space.s12 }, pickOn: { backgroundColor: c.chosen }, pickDown: { backgroundColor: c.quietDown },
  steps: { gap: space.s12 }, step: { flexDirection: 'row', gap: space.s12, alignItems: 'flex-start' }, number: { ...sizes.step, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' },
  pair: { flexDirection: 'row', gap: space.s16 }, pairTall: { flexDirection: 'column', gap: space.s8 }, side: { flex: roomy ? undefined : 1, gap: 0 }, reach: { marginTop: space.s4, backgroundColor: c.quiet, overflow: 'hidden', ...sizes.reach }, reachIn: { ...sizes.reach, backgroundColor: c.action },
  under: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', gap: space.s4 },
}));
