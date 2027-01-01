// The middle of a workout. One thing is large and the other waits in the square at the top left: the person, or the cues, the rest or
// the hold. The square never moves, and a tap on it changes the two over.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Pressable, ScrollView, View } from 'react-native';
import { makeTurn } from '../../../movements/figure/figure';
import { clipFor } from '../../../movements/figure/clips';
import { markSeen, nameOf } from '../../core/facts';
import { useForm } from '../../core/store';
import { Txt } from '../../kit';
import { makeStyles, motion, size, space, useLook } from '../../look';
import { Person } from '../../person';
import { TextScaleOverride } from '../../../variants/a/theme';
import { part } from '../../tokens';
import { sizes } from './tokens';

/** Full movements that play before the cues take over, how long a still picture leads instead, and how long to wait for the person to load. */
const PLAYS = 2, STILL = 5000, WAIT = 3000;
/** A second tap this soon belongs to the first. A finger may slip this far and still be a tap. Degrees turned for each point dragged. */
const SETTLE = 350, SLIP = 6, TURN = 0.6;
/** The square and the words under it grow this much at most, so they always fit. */
const PEEK = 1.5, NOTE = 1.2;

export type StageMode = 'cues' | 'rest' | 'hold' | 'check' | 'warm';
type Props = {
  id: string; moveKey: string; mode: StageMode; /** Something covers it, so the first showing waits. */ held: boolean;
  /** Beside the square. */ head: ReactNode; /** Under it. */ children: ReactNode;
  /** What the square shows while the person is large, and how a screen reader names it. */ peek: ReactNode; peekLabel: string;
  /** Something to know before the set, said beside the square while the person is large. */ note?: ReactNode;
};
export function Stage({ id, moveKey, mode, held, head, children, peek, peekLabel, note }: Props) {
  const { s, set } = useForm(), styles = useStyles(), { calm, short, scale: textScale } = useLook(), seen = !!s.live?.seen.includes(moveKey), counts = mode === 'cues' && !seen, opens = counts || mode === 'warm';
  // A new part of the workout opens on its own view: a new movement on the person, everything else on what there is to read.
  const [view, setView] = useState({ mode, big: opens, byHand: false }), now = view.mode === mode ? view : { mode, big: opens, byHand: false }; if (now !== view) setView(now);
  const { big, byHand } = now, [room, setRoom] = useState<{ w: number; h: number } | null>(null), [at] = useState(() => new Animated.Value(big ? 0 : 1)), [told] = useState(() => new Animated.Value(0)), [beat] = useState(() => new Animated.Value(0));
  const last = useRef(0), turn = useMemo(() => makeTurn(), [id]), [moving, setMoving] = useState(false);
  const show = useCallback((large: boolean, hand: boolean) => {
    if (hand && Date.now() - last.current < SETTLE) return; last.current = Date.now();
    setView((was) => ({ ...was, big: large, byHand: hand || was.byHand })); if (!large) { turn.set(0); if (mode === 'cues') set((f) => markSeen(f, moveKey)); }
  }, [mode, moveKey, set, turn]);
  useEffect(() => { const run = Animated.timing(at, { toValue: big ? 0 : 1, duration: calm ? motion.settle : motion.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, big, calm]);

  // The first showing counts from when the person really starts to move. The line in the square fills on the way to the cues.
  const first = counts && big && !byHand;
  useEffect(() => { const heard = beat.addListener(() => setMoving(true)), timer = setTimeout(() => setMoving(true), WAIT); return () => { beat.removeListener(heard); clearTimeout(timer); }; }, [beat]);
  useEffect(() => {
    if (!first || held || (!moving && !calm)) { told.setValue(0); return undefined; }
    const run = Animated.timing(told, { toValue: 1, duration: calm ? STILL : clipFor(id).durationMs * PLAYS, easing: Easing.linear, useNativeDriver: false });
    run.start(({ finished }) => { if (finished) show(false, false); }); return () => run.stop();
  }, [calm, first, held, id, moving, show, told]);

  const from = useRef(0), drag = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > SLIP && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: () => { from.current = turn.value; setView((was) => ({ ...was, byHand: true })); }, onPanResponderMove: (_, g) => turn.set(from.current + g.dx * TURN), onPanResponderTerminationRequest: () => false,
  }), [turn]);

  const name = nameOf(id), mini = short ? sizes.miniShort : sizes.mini, column = note ? size.gutter + (short ? sizes.sideShort : sizes.side) : 0, edge = note && short ? size.target : 0, side = room ? Math.min(room.h, room.w - column + (note ? space.s24 : 0)) : 0, middle = room ? (column + room.w - edge) / 2 : 0, scale = side ? mini / side : 1;
  // With less motion the two change places while nothing is on show, so nothing travels.
  const ways = calm ? [0, 0.49, 0.51, 1] : [0, 1], go = (a: number, b: number) => at.interpolate({ inputRange: ways, outputRange: calm ? [a, a, b, b] : [a, b] });
  const move = room ? { opacity: calm ? at.interpolate({ inputRange: [0, 0.45, 0.55, 1], outputRange: [1, 0, 0, 1] }) : 1, transform: [{ translateX: go(0, size.gutter + mini / 2 - middle) }, { translateY: go(0, mini / 2 - room.h / 2) }, { scale: go(1, scale) }] } : null;
  return <View style={styles.room} testID={big ? 'stage-person' : `stage-${mode}`} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setRoom((was) => (was?.w === w && was.h === h ? was : { w, h })); }}>
    <View style={styles.square} />
    <Out hidden={big} style={[styles.main, { opacity: at.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0, 0, 1] }) }]}>
      {short ? <ScrollView testID="stage-scroll" style={styles.beside} contentContainerStyle={styles.besideIn}>{head}{children}</ScrollView>
        : <><View style={styles.head}>{head}</View><ScrollView testID="stage-scroll" style={styles.under} contentContainerStyle={styles.underIn}>{children}</ScrollView></>}
    </Out>
    {room ? <Animated.View {...(big ? drag.panHandlers : null)} style={[styles.person, { left: middle - side / 2, top: (room.h - side) / 2, width: side, height: side }, move]} pointerEvents={big ? 'auto' : 'none'}>
      <View pointerEvents="none" style={styles.fill}><Person id={id} playing={!held} turn={turn} beat={beat} /></View>
    </Animated.View> : null}
    <Pressable testID={big ? 'peek' : 'person'} accessibilityRole="button" accessibilityLabel={big ? peekLabel : `Show ${name} large`} onPress={() => show(!big, true)} style={({ pressed }) => [styles.square, styles.clear, pressed && part.dim]}>
      <Animated.View aria-hidden={!big} style={[styles.peek, { opacity: at.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 0, 0] }) }]}><TextScaleOverride fontScale={Math.min(textScale, PEEK)}>{peek}</TextScaleOverride>{first ? <View style={styles.told}><Animated.View style={[styles.toldIn, { width: told.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View> : null}</Animated.View>
    </Pressable>
    {big && note ? <View pointerEvents="none" style={styles.note} testID="stage-help"><TextScaleOverride fontScale={short ? 1 : Math.min(textScale, NOTE)}>{note}</TextScaleOverride></View> : big && !short && !calm ? <View pointerEvents="none" style={styles.hint}><Txt role="caption" tone="soft">Drag to turn</Txt></View> : null}
  </View>;
}
/** Out of sight is out of reach too: for fingers, the keyboard and screen readers. */
function Out({ hidden, style, children }: { hidden: boolean; style: React.ComponentProps<typeof Animated.View>['style']; children: ReactNode }) {
  return <Animated.View pointerEvents={hidden ? 'none' : 'box-none'} aria-hidden={hidden} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'} style={style}>{children}</Animated.View>;
}
const useStyles = makeStyles(({ c, short }) => { const mini = short ? sizes.miniShort : sizes.mini; return {
  room: { flex: 1, minHeight: mini }, fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, person: { position: 'absolute' },
  square: { position: 'absolute', left: size.gutter, top: 0, width: mini, height: mini, borderRadius: size.card, backgroundColor: c.panel }, clear: { ...sizes.bare, overflow: 'hidden' },
  peek: { flex: 1, padding: short ? space.s8 : space.s12, gap: space.s4 }, told: { position: 'absolute', left: space.s12, right: space.s12, bottom: space.s8, ...sizes.peekLine, backgroundColor: c.stageDeep, overflow: 'hidden' }, toldIn: { height: '100%', backgroundColor: c.action },
  main: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, head: { marginLeft: size.gutter + mini + space.s16, marginRight: size.gutter, ...sizes.head, justifyContent: 'center' },
  under: { flex: 1, marginTop: space.s8 }, underIn: { paddingHorizontal: size.gutter, paddingBottom: space.s12, flexGrow: 1 }, beside: { flex: 1, marginLeft: size.gutter + mini + space.s12 }, besideIn: { paddingRight: size.gutter, paddingBottom: space.s12, gap: space.s4 },
  note: { position: 'absolute', left: size.gutter, width: short ? sizes.sideShort : sizes.side, top: mini + (short ? space.s4 : space.s8) }, hint: { position: 'absolute', right: size.gutter, top: space.s4 },
}; });
