// Small pieces: the line of time, the drawing beside an answer, the picture of yourself, a number to set, and answers read back.
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Line as Stroke, Rect } from 'react-native-svg';
import { Arrive, Button, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { Pic } from '../../whole/person';
import { checkById, type CheckId, type Side } from '../checks';
import { sayAnswer, type Answer, type Said } from '../results';
import type { Beat } from './script';
import { at, sized } from './tokens';

/** The whole take as one line. Each piece is as long as it lasts, and fills as it goes. */
export function TimeLine({ take, now, part }: { take: readonly Beat[]; now: number; /** 0 to 1 of the piece under way. */ part: number }) {
  const styles = useStyles(), total = take.reduce((n, b) => n + b.secs, 0), gone = take.slice(0, now).reduce((n, b) => n + b.secs, 0) + (take[now]?.secs ?? 0) * part;
  return <View testID="time-line" accessible accessibilityRole="progressbar" accessibilityLabel={`This check, ${Math.round((gone / total) * 100 / 25) * 25} percent through`} style={styles.line}>{take.map((b, i) => <View key={i} style={[styles.piece, { flex: b.secs }]}><View style={[styles.gone, { width: `${i < now ? 100 : i === now ? part * 100 : 0}%` }]} /></View>)}</View>;
}
/** How many of the checks are behind you. */
export function CheckLine({ of, done }: { of: number; done: number }) { const styles = useStyles(); return <View accessible accessibilityLabel={`${done} of ${of} checks done`} style={styles.line}>{Array.from({ length: of }, (_, i) => <View key={i} style={[styles.piece, { flex: 1 }, i < done && styles.full]} />)}</View>; }

/** What an answer looks like: the gap to a wall, or a knee beside the height of a hip. Nothing in it is to scale. */
export function Sign({ id, choice }: { id: CheckId; choice: string }) {
  const { c } = useLook(), { width: w, height: h } = at.sign, gap = { touch: 0, close: 0, near: 9, fingers: 9, far: 20, fist: 20 }[choice] ?? 0, up = { above: 7, level: 15, below: 23 }[choice] ?? 15;
  return <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Svg width={w} height={h}>{id === 'hips'
    ? <><Stroke x1={2} x2={w - 2} y1={h / 2} y2={h / 2} stroke={c.stageDeep} strokeWidth={3} strokeLinecap="round" /><Circle cx={w / 2} cy={up} r={7} fill={c.action} /></>
    : <><Rect x={w - 6} y={1} width={5} height={h - 2} rx={2.5} fill={c.stageDeep} /><Rect x={w - 8 - gap - 13} y={h / 2 - 6.5} width={13} height={13} rx={6.5} fill={c.action} />{gap ? <Stroke x1={w - 8 - gap + 2} x2={w - 8} y1={h / 2} y2={h / 2} stroke={c.action} strokeWidth={2} strokeDasharray="2 3" /> : null}</>}</Svg></View>;
}
/** What a fist or a few fingers means, for anyone who would like to know. */
export const meaning: Record<string, string> = { fist: 'Your whole fist fits in the gap', fingers: 'Two or three fingers fit', close: 'No gap', near: 'Two or three fingers fit', far: 'Your whole fist fits in the gap' };

/** Where someone would see themself. A sample: no camera is opened. */
export function Yourself({ figure }: { figure: string }) {
  const styles = useStyles(), { short } = useLook();
  return <View accessible accessibilityLabel="Where you would see yourself. A sample picture, no camera is on" testID="yourself" style={styles.seenBox}><View style={styles.seen}><Pic id={figure} box={short ? at.seenPicShort : at.seenPic} plain /></View><Txt role="caption" tone="soft" maxFontSizeMultiplier={1.2}>Sample of you</Txt></View>;
}

/** The count, read from across the room. Each new number lands softly. */
export function Count({ n, unit, say }: { n: number; unit?: string; /** The line beside it. */ say: string }) {
  const { calm, short, scale } = useLook(), styles = useStyles(), [pop] = useState(() => new Animated.Value(1));
  useEffect(() => { if (calm) return undefined; pop.setValue(0.94); const run = Animated.timing(pop, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: false }); run.start(); return () => run.stop(); }, [n, calm, pop]);
  return <View style={styles.count}><Animated.View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ transform: [{ scale: pop }], transformOrigin: 'left bottom' }}><Txt role="display" digits testID="check-count" style={sized(short ? 'countShort' : 'count', scale)}>{String(n)}</Txt></Animated.View><View style={styles.unit}><Txt role="display" accessibilityRole="header" accessibilityLiveRegion="polite" testID="check-say" style={sized(short ? 'moreShort' : 'more', Math.min(scale, n > 9 ? 1.1 : 1.3))}>{say}</Txt>{unit ? <Txt tone="soft" style={sized(short ? 'moreShort' : 'more', Math.min(scale, n > 9 ? 1.1 : 1.3))}>{unit}</Txt> : null}</View></View>;
}
/** A number to put right, with less and more on either side. */
export function SetNumber({ value, max, unit, label, onChange }: { value: number; max: number; unit: string; label: string; onChange: (n: number) => void }) {
  const styles = useStyles(), { short, scale } = useLook(), go = (by: number) => onChange(Math.max(0, Math.min(max, value + by)));
  return <View accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: `${value} ${unit}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => go(e.nativeEvent.actionName === 'increment' ? 1 : -1)} style={styles.set}>
    <Tap testID="count-down" label="One less" disabled={value <= 0} onPress={() => go(-1)} style={[styles.round, value <= 0 && at.off]}><Icon name="minus" /></Tap>
    <View style={styles.mid}><Txt role="display" digits testID="count-value" style={sized(short ? 'setShort' : 'set', scale)}>{String(value)}</Txt><Txt tone="soft" style={sized('side', scale)}>{unit}</Txt></View>
    <Tap testID="count-up" label="One more" disabled={value >= max} onPress={() => go(1)} style={[styles.round, value >= max && at.off]}><Icon name="plus" /></Tap>
  </View>;
}

const big = (w: string) => w[0].toUpperCase() + w.slice(1);
/** Left beside right, in someone's own answers. */
export function Both({ id, said, onEdit, middle, small }: { id: CheckId; said: Said; onEdit?: (side: Side) => void; middle?: boolean; /** In a list. */ small?: boolean }) {
  const styles = useStyles(), { scale, roomy } = useLook();
  return <View style={[styles.both, small && roomy && styles.stacked]}>{(['left', 'right'] as const).map((side) => { const inside = <><Txt tone="action" role="bodyStrong" style={[small ? null : sized('kicker', scale), middle && styles.middle]}>{big(side)}</Txt><Txt role={small ? 'body' : 'bodyStrong'} style={[small ? null : sized('side', scale), middle && styles.middle]}>{big(sayAnswer(id, said[side] as Answer))}</Txt>{onEdit ? <View style={styles.edit}><Icon name="pencil" tone="soft" box={size.iconSmall} /><Txt role="meta" tone="soft">Change</Txt></View> : null}</>;
    return onEdit ? <Tap key={side} testID={`edit-${side}`} label={`${big(side)}, ${sayAnswer(id, said[side] as Answer)}. Change`} onPress={() => onEdit(side)} style={styles.half}>{inside}</Tap> : <View key={side} style={small && roomy ? styles.whole : styles.half}>{inside}</View>; })}</View>;
}
/** One line for a check without sides: "11 times, without hands, about right". */
export function sayOne(id: CheckId, said: Said): string {
  const c = checkById[id]; if (c.sided) return ''; const effort = said.effort && { easy: 'felt easy', okay: 'felt about right', hard: 'felt hard' }[said.effort];
  return big([sayAnswer(id, said.count ?? 'unsure').replace(', the whole time', ''), said.hands === undefined ? '' : said.hands ? 'hands helped' : 'no hands', effort].filter(Boolean).join(', '));
}
/** Quiet words that open something. */
export const Quiet = ({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) => <Button kind="plain" small label={label} testID={testID} onPress={onPress} />;
export const Soft = ({ children }: { children: string }) => { const { scale } = useLook(); return <Arrive fast><Txt tone="soft" style={sized('moreShort', Math.min(scale, 1.4))}>{children}</Txt></Arrive>; };

const useStyles = makeStyles(({ c, short, roomy }) => ({
  line: { flexDirection: 'row', ...at.lineGap, paddingHorizontal: space.s8 }, piece: { ...at.line, backgroundColor: c.quietDown, overflow: 'hidden' }, gone: { height: '100%', backgroundColor: c.action }, full: { backgroundColor: c.action },
  seenBox: { alignItems: 'center', gap: space.s4 }, seen: { ...(short ? at.seenShort : at.seen), backgroundColor: c.stage, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  count: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s12 }, unit: { flex: 1, minWidth: 0, paddingBottom: short ? space.s8 : space.s20 },
  set: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, round: { ...at.round, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center' }, mid: { alignItems: 'center', flexShrink: 1 },
  both: { flexDirection: 'row', gap: space.s16 }, stacked: { flexDirection: 'column', gap: space.s4 }, whole: at.whole, half: { flex: 1, minWidth: 0, gap: space.s4, minHeight: size.target }, middle: { textAlign: 'center' }, edit: { flexDirection: 'row', alignItems: 'center', gap: space.s4, flexWrap: roomy ? 'wrap' : 'nowrap' },
}));
