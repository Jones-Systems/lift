// What every step stands on: the line of time, one short line of words, the large person, and one thing to tap. No cards.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { lift } from '../../daylight/shared/tokens';
import { Arrive, Button, Icon, IconButton, Tap, Txt, type IconName } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { Muscles } from '../Muscles';
import { unsure as dashed } from '../tokens';
import { at, floor, sized, time } from './tokens';

type Props = {
  testID: string; /** Which color the floor has. */ wash?: keyof typeof floor; onBack?: () => void; /** A quiet word at the top right. */ end?: { label: string; onPress: () => void; testID?: string }; /** Beside Back: how far along. */ beside?: string;
  /** The line of time, under the top row. */ line?: ReactNode; kicker?: string; /** The one line. */ say: string; /** A whole sentence, so a size smaller. */ sentence?: boolean; more?: string; /** Takes the place of the words. */ count?: ReactNode;
  /** The figure whose working muscles are named under the person. */ names?: string;
  /** How the page is laid out. `lead` words, then the person. `over` the person first, words under. `side` big words on the left, the person on the right. `head` a question with them small beside it, and the answers lead. */ look?: 'lead' | 'over' | 'side' | 'head';
  /** A picture of the page's own, edge to edge at the top. */ hero?: ReactNode; /** Everything under it stands on white. */ sheet?: boolean; /** One clear color over the whole page. */ full?: boolean;
  /** The person. Omitted, the words take the room. */ person?: ReactNode; /** Lying down takes less height. */ flat?: boolean; /** Two people side by side. */ pair?: boolean; /** Small, to leave room for answers. */ aside?: boolean; /** In the corner of the person's room. */ corner?: ReactNode;
  children?: ReactNode; /** Always in reach at the bottom. */ foot?: ReactNode; /** A second, quieter way on. With large text it scrolls, so the person keeps their room. */ also?: ReactNode; /** With large text everything scrolls, so nothing can be agreed to unread. */ flow?: boolean; /** Changes when the words do, so they arrive again. */ beat?: string;
};
export function Scene({ testID, wash = 'strength', onBack, end, beside, line, names, look: asked = 'lead', hero, sheet, full, kicker, say, sentence, more, count, person, flat, pair, aside, corner, children, foot: pinned, also, flow, beat }: Props) {
  const styles = useStyles(), { scale, short, calm, roomy, width } = useLook(), { height } = useWindowDimensions(), { top, bottom } = useSpot(), scroll = useRef<ScrollView>(null);
  const tiny = height < 600, apart = roomy || tiny, look = asked === 'side' && (roomy || flat || short) ? 'over' : asked, row = look === 'side' || look === 'head', loose = flow && (roomy || short), foot = loose ? null : pinned;
  const [room, setRoom] = useState<{ y: number; h: number } | null>(null), tall = Math.min(width * (flat ? at.flat : pair ? at.pair : at.tall), height * (short ? 0.5 : 0.56));
  const head = sized(sentence ? (short ? 'saidShort' : 'said') : short ? 'headShort' : 'head', scale), least = names && (count || look === 'over') ? (tiny ? at.led.tiny : roomy || short ? at.led.small : at.led.usual) : tiny ? (aside ? at.leastTiny : at.leastShort) : aside ? (roomy ? at.leastRoomy : short ? at.leastShort : at.least) : roomy ? at.leastRoomy : short ? at.least : at.least * 1.6;
  const placed = (e: LayoutChangeEvent) => { const { y, height: h } = e.nativeEvent.layout; setRoom((was) => (was && Math.abs(was.y - y) < 1 && Math.abs(was.h - h) < 1 ? was : { y, h })); };
  const aim = look === 'head' ? { w: short ? at.headRoomShort : at.headRoom, by: at.reach } : look === 'side' ? { w: width * at.half, by: at.reachHalf } : null;
  const words = <Arrive key={beat} rise={8} style={[styles.words, sheet && styles.wordsOnSheet, sheet && !children && !loose && !(also && apart) && styles.tall, aim && person ? { paddingRight: aim.w + (look === 'head' ? size.gutter : 0) } : null]}>
    {kicker ? <Txt role="bodyStrong" tone="action" style={sized('kicker', scale)}>{kicker}</Txt> : null}
    {count}
    {count ? null : <Txt role="display" accessibilityRole="header" accessibilityLiveRegion="polite" testID="check-say" style={head}>{say}</Txt>}
    {more && look !== 'head' ? <Txt tone="soft" style={sized(short ? 'moreShort' : 'more', scale)}>{more}</Txt> : null}
  </Arrive>;
  const place = person && !row ? <View pointerEvents="box-none" onLayout={placed} style={[styles.room, { minHeight: least }]}>{corner ? <View style={styles.corner}>{corner}</View> : null}</View> : null;
  const named = names ? <View style={styles.names}><Muscles id={names} /></View> : null;
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [beat]);
  return <View testID={testID} style={styles.all}>
    <Floor of={wash} full={full} />
    <View style={[styles.top, { paddingTop: top }]}>
      <View style={styles.bar}>{onBack ? <IconButton bare icon="chevron-left" label="Back" testID="check-back" onPress={onBack} /> : <View style={styles.gap} />}
        <Txt role="bodyStrong" tone="soft" maxFontSizeMultiplier={1.3} style={styles.beside}>{beside ?? ''}</Txt>
        {end ? <Tap testID={end.testID ?? 'check-stop'} onPress={end.onPress} style={styles.end}><Txt role="bodyStrong" maxFontSizeMultiplier={1.4}>{end.label}</Txt></Tap> : <View style={styles.gap} />}</View>
      {line}
    </View>
    <ScrollView ref={scroll} testID={`${testID}-scroll`} style={styles.fill} contentContainerStyle={[styles.in, { paddingBottom: foot ? (sheet ? 0 : space.s8) : bottom + space.s8 }]} keyboardShouldPersistTaps="handled">
      {person ? <Stand room={room} tall={tall} calm={calm} aim={aim} width={width}>{person}</Stand> : null}
      {hero}
      {look === 'over' ? place : null}
      {row && person ? <View onLayout={placed} style={[look === 'side' && styles.tall, look === 'head' && { minHeight: tiny ? at.leastTiny : at.least }]}>{words}{corner ? <View style={look === 'side' ? styles.cornerLow : styles.corner}>{corner}</View> : null}</View> : words}
      {more && look === 'head' ? <Txt tone="soft" style={[styles.after, sized(short ? 'moreShort' : 'more', scale)]}>{more}</Txt> : null}
      {look === 'lead' ? place : null}{named}
      {children || loose || (also && apart) ? <View style={[styles.under, person || hero ? null : styles.underAlone, sheet && styles.onSheet]}>{children}{loose ? pinned : null}{loose || apart ? also : null}</View> : null}
    </ScrollView>
    {foot ? <View style={[styles.foot, sheet && styles.footOnSheet, { paddingBottom: bottom }]}>{foot}{apart ? null : also}</View> : null}
  </View>;
}
/** White where the words are, and a clear soft color where the person stands. */
function Floor({ of, full: whole }: { of: keyof typeof floor; full?: boolean }) {
  const { c } = useLook(), id = useId().replace(/[^a-zA-Z0-9]/g, ''), full = floor[of];
  return <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}><Svg width="100%" height="100%" preserveAspectRatio="none">
    <Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0.14" stopColor={whole ? full : c.panel} /><Stop offset="0.6" stopColor={full} /></LinearGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg></View>;
}
/** The person's place. It is drawn once at its largest and only moves and shrinks, so they never blink between steps. */
function Stand({ room, tall, calm, aim, width, children }: { room: { y: number; h: number } | null; tall: number; calm: boolean; /** Their room, when it is only the right part of the page. */ aim: { w: number; by: number } | null; width: number; children: ReactNode }) {
  const [x] = useState(() => new Animated.Value(0)), [y] = useState(() => new Animated.Value(0)), [by] = useState(() => new Animated.Value(1)), placed = useRef(false), styles = useStyles();
  const k = room ? Math.min(1, (room.h + at.under) / tall, aim ? (aim.w * aim.by) / width : 1) : 1, across = aim ? (width - aim.w) / 2 - (aim.by === at.reach ? size.gutter / 2 : 0) : 0, to = room ? room.y + room.h - tall / 2 - (tall * k) / 2 + at.under : 0;
  useEffect(() => {
    if (!room) return undefined; const first = !placed.current; placed.current = true;
    if (first || calm) { x.setValue(across); y.setValue(to); by.setValue(k); return undefined; }
    const how = { duration: time.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }, run = Animated.parallel([Animated.timing(x, { toValue: across, ...how }), Animated.timing(y, { toValue: to, ...how }), Animated.timing(by, { toValue: k, ...how })]); run.start(); return () => run.stop();
  }, [room, to, k, across, calm, x, y, by]);
  return <Animated.View pointerEvents="none" style={[styles.stand, { height: tall, opacity: room ? 1 : 0, transform: [{ translateX: x }, { translateY: y }, { scale: by }] }]}>{children}</Animated.View>;
}

/* ---------------- what someone taps ---------------- */

/** One answer: large, rounded, white on the soft floor. */
export function Pick({ label, sub, onPress, testID, on, sign, icon, quiet, unsure }: { label: string; sub?: string; onPress: () => void; testID?: string; on?: boolean; /** A small drawing of what it means. */ sign?: ReactNode; icon?: IconName; /** As normal an answer, said more softly. */ quiet?: boolean; /** Not sure: white with a dashed edge. */ unsure?: boolean }) {
  const styles = useStyles(), { scale } = useLook();
  return <Tap testID={testID} label={[label, sub].filter(Boolean).join('. ')} chosen={on} onPress={onPress} down={styles.down} style={[styles.pick, quiet && styles.quiet, unsure && dashed, on && styles.on]}>{sign ?? (icon ? <Icon name={icon} tone="action" /> : null)}<View style={styles.grow}><Txt role="bodyStrong" style={sized('pick', scale)}>{label}</Txt>{sub ? <Txt role="meta" tone="soft">{sub}</Txt> : null}</View>{on ? <Icon name="check" tone="action" /> : null}</Tap>;
}
/** The one green action. `big` can be hit without looking. */
export function Main({ label, onPress, testID = 'check-main', big, icon, spoken }: { label: string; onPress: () => void; testID?: string; big?: boolean; icon?: IconName; spoken?: string }) {
  const styles = useStyles(), { scale } = useLook(); if (big) return <Tap label={spoken ?? label} testID={testID} onPress={onPress} down={styles.mainDown} style={styles.big}>{icon ? <Icon name={icon} tone="onAction" /> : null}<Txt role="display" tone="onAction" style={sized('end', scale)}>{label}</Txt></Tap>;
  return <Button label={label} spoken={spoken} icon={icon} testID={testID} onPress={onPress} style={styles.main} />;
}
/** Small and always in reach while someone moves. */
export function Small({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) { const styles = useStyles(); return <Tap testID={testID} onPress={onPress} down={styles.down} style={styles.small}><Txt role="bodyStrong" maxFontSizeMultiplier={1.4} style={styles.middle}>{label}</Txt></Tap>; }
export const Under = ({ children }: { children: ReactNode }) => <View style={useStyles().stack}>{children}</View>;

const useStyles = makeStyles(({ c, short, roomy }) => ({
  all: { flex: 1, backgroundColor: c.panel }, fill: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, stack: { gap: short ? space.s8 : space.s12 },
  top: { paddingHorizontal: size.gutter - space.s8, gap: space.s4, paddingBottom: space.s4 }, bar: { flexDirection: 'row', alignItems: 'center', gap: space.s4, minHeight: size.target }, gap: { width: size.target, height: size.target }, beside: { flex: 1 },
  end: { ...at.stop, backgroundColor: c.quiet, alignItems: 'center', justifyContent: 'center', marginRight: space.s8 },
  names: { paddingHorizontal: size.gutter, paddingTop: space.s8 }, tall: { flexGrow: 1 }, after: { paddingHorizontal: size.gutter, paddingTop: space.s8 }, cornerLow: { position: 'absolute', left: size.gutter, bottom: space.s8 }, onSheet: { backgroundColor: c.panel, flexGrow: 1 }, wordsOnSheet: { backgroundColor: c.panel, ...at.sheet, paddingTop: short ? space.s12 : space.s20 },
  small: { ...at.stop, flexGrow: 1, flexShrink: 1, backgroundColor: c.panel, alignItems: 'center', justifyContent: 'center' }, middle: { textAlign: 'center' },
  in: { flexGrow: 1 }, words: { paddingHorizontal: size.gutter, paddingTop: short ? space.s4 : space.s12, gap: short ? space.s4 : space.s8 }, room: { marginTop: space.s8, flexGrow: 1, flexShrink: 0, flexBasis: 0 }, corner: { position: 'absolute', right: size.gutter, top: space.s8 },
  stand: { position: 'absolute', left: 0, right: 0, top: 0 }, under: { paddingHorizontal: size.gutter, paddingTop: space.s8, gap: short ? space.s8 : space.s12 }, underAlone: { paddingTop: space.s24 },
  footOnSheet: { backgroundColor: c.panel }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s8, gap: space.s8 },
  pick: { ...(short ? at.pickShort : at.pick), paddingVertical: space.s8, flexDirection: 'row', alignItems: 'center', gap: space.s12, backgroundColor: c.panel, ...lift.low }, quiet: at.clear, on: { backgroundColor: c.chosen }, down: { backgroundColor: c.quietDown },
  main: { ...at.main, alignSelf: 'stretch' }, mainDown: { backgroundColor: c.actionDown }, big: { ...(short && !roomy ? at.bigShort : at.big), backgroundColor: c.action, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s12, paddingHorizontal: space.s16 },
}));
