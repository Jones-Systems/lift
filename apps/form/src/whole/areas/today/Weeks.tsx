// The calendar. Each workout is a disc on its day. Tap a day to see it, or hold a workout and slide it to another day.
// The discs travel whenever a workout changes day, by any route, so a move and its Undo can both be seen.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { addDays, dateNumber, daysBetween, longDay, shortDate, shortDay, TODAY } from '../../core/dates';
import { workoutOn } from '../../core/facts';
import { useForm } from '../../core/store';
import type { Facts } from '../../core/types';
import { Icon, Txt } from '../../kit';
import { makeStyles, motion, size, space, useLook } from '../../look';
import { canGo, dayIs, loggedOn, type DayIs } from './changes';
import { sizes } from './tokens';

const HOLD = 240, MOUSE = 6, COLUMNS = 7;
export type Over = { id: string; date: string | null };
type Props = {
  /** A Monday, and how many weeks from there. */ from: string; rows?: number; picked?: string; onPick?: (date: string) => void;
  /** Lets a workout be held and slid to another day. */ onMove?: (id: string, date: string) => void; /** Where a held workout is right now. */ onOver?: (over: Over | null) => void;
  /** Shows these facts in place of the real ones, to look at a move before making it. */ facts?: Facts;
  /** The workout being moved, in the strong color. */ moving?: string; /** Days that can't be picked. */ off?: (date: string) => boolean; /** Says more about a day. */ say?: (date: string) => string; testID?: string;
};

export function Weeks({ from, rows = 1, picked, onPick, onMove, onOver, facts, moving, off, say, testID = 'day' }: Props) {
  const { s } = useForm(), f: Facts = facts ?? s, styles = useStyles(), { roomy, short, narrow, calm } = useLook(), window = useWindowDimensions().width;
  const [wide, setWide] = useState(Math.max(1, window - size.gutter * 2)), [lift, setLift] = useState<Over | null>(null);
  const rowTall = roomy ? size.step + space.s12 : short ? sizes.rowShort : sizes.row, cell = wide / COLUMNS, days = Array.from({ length: rows * COLUMNS }, (_, i) => addDays(from, i)), last = days[days.length - 1];
  const spot = (date: string) => { const at = daysBetween(from, date); return { x: (at % COLUMNS) * cell + cell / 2, y: Math.floor(at / COLUMNS) * rowTall + rowTall / 2 }; };
  const places = useRef(new Map<string, Animated.ValueXY>()).current, room = useRef<View>(null), pressed = useRef<string | null>(null), held = useRef<{ id: string; x: number; y: number; over: string | null } | null>(null), sliding = useRef(false), strayed = useRef(false), gap = useRef({ x: 0, y: 0 }), since = useRef(0);

  const now = useRef({ spot, onMove, onOver, onPick, cell, rowTall, rows, from, f, calm }); now.current = { spot, onMove, onOver, onPick, cell, rowTall, rows, from, f, calm };
  const raise = (id: string) => {
    const w = now.current.f.workouts.find((x) => x.id === id); if (strayed.current || !now.current.onMove || !w || w.done || now.current.f.live?.workoutId === id) return;
    held.current = { id, ...now.current.spot(w.date), over: w.date }; setLift({ id, date: w.date }); now.current.onOver?.({ id, date: w.date });
  };
  const settle = (drop: boolean) => {
    const it = held.current; held.current = null; sliding.current = false; pressed.current = null; if (!it) return;
    setLift(null); now.current.onOver?.(null);
    const w = now.current.f.workouts.find((x) => x.id === it.id);
    if (drop && w && it.over && canGo(now.current.f, it.id, it.over)) { now.current.onMove?.(it.id, it.over); return; }
    if (w) Animated.timing(places.get(it.id)!, { toValue: now.current.spot(w.date), duration: now.current.calm ? 0 : motion.settle, useNativeDriver: false }).start();
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponderCapture: (e, g) => {
      // A mouse needs no hold: pressing a workout and pulling it is clear enough.
      const mouse = Platform.OS === 'web' && /^mouse/.test(String((e.nativeEvent as unknown as { type?: string }).type));
      if (!held.current && pressed.current && mouse && Math.hypot(g.dx, g.dy) > MOUSE) raise(pressed.current);
      // A finger that travels before the hold is up is scrolling. The touch's own clock decides, because a busy phone can run the timer first.
      if (!strayed.current && !sliding.current && Math.hypot(g.dx, g.dy) > MOUSE && !mouse && (!held.current || e.nativeEvent.timestamp - since.current < HOLD)) { strayed.current = true; settle(false); }
      gap.current = { x: g.dx, y: g.dy }; return !!held.current;
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { sliding.current = true; },
    onPanResponderMove: (_, g) => {
      const it = held.current; if (!it) return; const at = now.current, x = it.x + gap.current.x + g.dx, y = it.y + gap.current.y + g.dy;
      places.get(it.id)?.setValue({ x, y });
      const column = Math.floor(x / at.cell), row = Math.floor(y / at.rowTall), over = column < 0 || column >= COLUMNS || row < 0 || row >= at.rows ? null : addDays(at.from, row * COLUMNS + column);
      if (over !== it.over) { it.over = over; setLift({ id: it.id, date: over }); at.onOver?.({ id: it.id, date: over }); }
    },
    onPanResponderRelease: () => settle(true), onPanResponderTerminate: () => settle(false),
  })).current;
  // While a workout is held, the page under it stays still.
  useEffect(() => {
    const node = room.current as unknown as { addEventListener?: (type: string, on: (e: { preventDefault: () => void }) => void, how: object) => void; removeEventListener?: (type: string, on: unknown) => void } | null;
    if (Platform.OS !== 'web' || !node?.addEventListener) return undefined;
    const still = (e: { preventDefault: () => void }) => { if (held.current) e.preventDefault(); };
    node.addEventListener('touchmove', still, { passive: false }); return () => node.removeEventListener?.('touchmove', still);
  }, []);

  const shown = f.workouts.filter((w) => w.date >= from && w.date <= last), logged = days.filter((d) => !workoutOn(f, d) && loggedOn(f, d));
  return <View testID={`${testID}-weeks`}>
    <View style={styles.heads} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{days.slice(0, COLUMNS).map((d) => { const here = rows === 1 && d === TODAY; return <Txt key={d} role="caption" tone={here ? 'ink' : 'soft'} style={styles.head} maxFontSizeMultiplier={1.3}>{roomy ? shortDay(d)[0] : shortDay(d)}</Txt>; })}</View>
    <View ref={room} {...pan.panHandlers} onLayout={(e) => setWide(Math.max(1, e.nativeEvent.layout.width))} style={[styles.room, { height: rows * rowTall }]}>
      {logged.map((d) => <View key={d} pointerEvents="none" style={[styles.disc, styles.done, styles.fixed, { left: spot(d).x - styles.disc.width / 2, top: spot(d).y - styles.disc.height / 2 }]} />)}
      {[...shown].sort((a, b) => Number(a.id === lift?.id || a.id === moving) - Number(b.id === lift?.id || b.id === moving)).map((w) => {
        let at = places.get(w.id); if (!at) { at = new Animated.ValueXY(spot(w.date)); places.set(w.id, at); }
        return <Disc key={w.id} at={at} {...spot(w.date)} is={dayIs(f, w.date)} up={lift?.id === w.id} strong={moving === w.id || lift?.id === w.id} />;
      })}
      {days.map((d, i) => {
        const w = workoutOn(f, d), is = dayIs(f, d), no = off?.(d), on = lift ? lift.date === d : picked === d, strong = lift ? on : !!w && w.id === moving, name = w?.name ?? loggedOn(f, d)?.name;
        const words = [`${longDay(d)}, ${shortDate(d)}${d === TODAY ? ', today' : ''}`, is === 'done' ? `${name}, done` : is === 'free' ? 'No workout' : is === 'missed' ? `${name}, not done` : name, say?.(d)].filter(Boolean).join('. ');
        return <Pressable key={d} testID={`${testID}-${d}`} accessibilityRole="button" accessibilityLabel={words} accessibilityHint={onMove && is !== 'done' && w ? 'Hold and slide to move it' : undefined} accessibilityState={{ selected: picked === d, disabled: !!no }} disabled={no || !onPick}
          delayLongPress={HOLD} onPressIn={(e) => { strayed.current = false; since.current = e.nativeEvent.timestamp; pressed.current = w && is !== 'done' ? w.id : null; }} onLongPress={onMove && w && is !== 'done' ? () => raise(w.id) : undefined}
          onPressOut={() => { pressed.current = null; setTimeout(() => { if (held.current && !sliding.current) settle(false); }, 0); }} onPress={() => onPick?.(d)}
          style={[styles.cell, { width: cell, height: rowTall, left: (i % COLUMNS) * cell, top: Math.floor(i / COLUMNS) * rowTall }]}>
          <View pointerEvents="none" style={[styles.ring, on && styles.ringOn, on && lift && w?.id !== lift.id && !canGo(f, lift.id, d) && styles.ringNo]} />
          {is === 'done' ? <Icon name="check" tone="onAction" box={size.iconSmall} /> : <Txt role={w || d === TODAY ? 'bodyStrong' : rows > 1 && dateNumber(d) === 1 ? 'caption' : 'body'} digits maxFontSizeMultiplier={narrow ? 1.25 : 1.6} tone={strong ? 'onAction' : d === TODAY ? 'action' : w ? 'ink' : 'soft'} style={no && styles.past}>{rows > 1 && dateNumber(d) === 1 && !w ? shortDate(d) : dateNumber(d)}</Txt>}
          {d === TODAY && rows > 1 && !on ? <View pointerEvents="none" style={[styles.now, (strong || is === 'done') && styles.nowOn]} /> : null}
        </Pressable>;
      })}
    </View>
  </View>;
}

/** One workout. It slides to its day, and lifts while it is held. */
function Disc({ at, x, y, is, up, strong }: { at: Animated.ValueXY; x: number; y: number; is: DayIs; up: boolean; strong: boolean }) {
  const styles = useStyles(), { calm } = useLook(), first = useRef(true), [grown] = useState(() => new Animated.Value(1)), half = styles.disc.width / 2;
  useEffect(() => {
    if (first.current || calm) { first.current = false; at.setValue({ x, y }); return undefined; }
    const run = Animated.timing(at, { toValue: { x, y }, duration: motion.move, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop();
  }, [at, x, y, calm]);
  useEffect(() => { const run = Animated.timing(grown, { toValue: up ? sizes.grow : 1, duration: motion.quick, useNativeDriver: false }); run.start(); return () => run.stop(); }, [grown, up]);
  const where = useMemo(() => [...at.getTranslateTransform(), { scale: grown }], [at, grown]);
  return <Animated.View pointerEvents="none" style={[styles.disc, is === 'done' ? styles.done : is === 'missed' ? styles.missed : styles.planned, strong && styles.done, up && styles.up, { left: -half, top: -half, transform: where }]} />;
}

const useStyles = makeStyles(({ c, roomy }) => {
  const disc = roomy ? sizes.discRoomy : sizes.disc, ring = roomy ? sizes.ringRoomy : sizes.ring;
  return {
    heads: { flexDirection: 'row' }, head: { flex: 1, textAlign: 'center' }, room: { userSelect: 'none' } as object,
    disc: { position: 'absolute', width: disc, height: disc, borderRadius: disc / 2 }, fixed: { zIndex: 0 }, planned: { backgroundColor: c.panel }, done: { backgroundColor: c.action }, missed: { ...sizes.missedLine, borderColor: c.soft, borderStyle: 'dashed' }, up: { shadowColor: c.ink, ...sizes.lifted },
    cell: { position: 'absolute', alignItems: 'center', justifyContent: 'center' }, ring: { position: 'absolute', alignSelf: 'center', width: ring, height: ring, borderRadius: ring / 2 }, ringOn: { ...sizes.ringLine, borderColor: c.action }, ringNo: { borderColor: c.stageDeep }, past: sizes.past,
    now: { position: 'absolute', bottom: 0, ...sizes.now, backgroundColor: c.action }, nowOn: { backgroundColor: c.action },
  };
});
