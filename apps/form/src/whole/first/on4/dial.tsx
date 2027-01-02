// The one sliding control: drag the ruler left or right, tap a button for one step, or keep a button pressed to run.
// Weight, height, age and every time of day use it. Typing and talking set the same value.
import { useEffect, useMemo, useRef } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../../../features/shared/icons';
import { makeStyles } from '../../look';
import { middle, paint, round, see, size, sp, spring, useColor } from './tokens';
import { Txt, useUi } from './ui';

const TICKS = 61;
export type DialProps = { id: string; name: string; /** The value in words, for a screen reader. */ spoken: string; value: number | null; /** Where the ruler stands before anything is set. */ start: number; min: number; max: number; /** What one mark is worth, how many marks make a long one, and what values it stops on. */ mark?: number; major?: number; snap?: number; /** What one tap on a button adds. */ jump?: number; /** Goes round, like a clock. */ loops?: boolean; less?: string; more?: string; onChange: (value: number) => void };

export function Dial({ id, name, spoken, value, start, min, max, mark = 1, major = 5, snap = 1, jump = snap, loops, less = `Lower ${name}`, more = `Raise ${name}`, onChange }: DialProps) { const s = useS(), color = useColor();
  const ui = useUi(), now = value ?? start, at = useSharedValue(now), dragging = useRef(false), from = useRef(now), span = max - min + snap;
  const fit = (x: number) => { const y = Math.round(x / snap) * snap; return loops ? (((y - min) % span) + span) % span + min : Math.min(max, Math.max(min, y)); };
  const latest = useRef({ now, unset: value === null, onChange }); latest.current = { now, unset: value === null, onChange };
  useEffect(() => { if (!dragging.current) at.value = ui.reduce || Math.abs(now - at.value) > mark * TICKS / 2 ? now : withSpring(now, { ...spring, reduceMotion: ReduceMotion.Never }); }, [now, ui.reduce, at, mark]);
  const put = (to: number) => { const l = latest.current; if (l.unset || to !== l.now) l.onChange(to); latest.current = { ...l, now: to, unset: false }; };
  // The first touch on an empty dial only shows where it starts.
  const step = (by: number) => put(latest.current.unset ? latest.current.now : fit(latest.current.now + by));
  const slide = useMemo(() => {
    const raw = (dx: number) => from.current - (dx / size.tick) * mark;
    const end = (dx: number) => { const to = fit(raw(dx)); put(to); dragging.current = false; at.value = Math.abs(to - at.value) > span / 2 ? to : withSpring(to, { ...spring, reduceMotion: ReduceMotion.Never }); };
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4 && Math.abs(g.dx) > Math.abs(g.dy), onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => { dragging.current = true; from.current = latest.current.now; },
      onPanResponderMove: (_, g) => { const x = raw(g.dx); at.value = loops ? x : Math.min(max, Math.max(min, x)); put(fit(x)); },
      // A quick flick carries on a little, so far values are one or two flicks away.
      onPanResponderRelease: (_, g) => end(g.dx + Math.max(-1, Math.min(1, Math.abs(g.vx) > 0.4 ? g.vx : 0)) * size.still), onPanResponderTerminate: (_, g) => end(g.dx),
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, loops, mark, max, min, snap]);
  // The long marks repeat, so a short strip is enough for any number.
  const long = mark * major, strip = useAnimatedStyle(() => ({ transform: [{ translateX: -((at.value - Math.floor(at.value / long) * long) / mark) * size.tick }] }));
  const half = Math.floor(TICKS / 2) - (Math.floor(TICKS / 2) % major), wide = (TICKS - 1) * size.tick;
  const marks = Array.from({ length: TICKS }, (_, i) => { const big = (i - half) % major === 0, x = i * size.tick + 2; return `M${x} ${big ? 2 : 10}V${size.ruler - (big ? 2 : 10)}`; }).join('');
  return (
    <View style={s.dial}>
      <Hold label={less} icon="minus" onStep={() => step(-jump)} testID={`on4-${id}-less`} />
      <View {...slide.panHandlers} style={s.window} testID={`on4-${id}-ruler`} accessible accessibilityRole="adjustable" accessibilityLabel={name} accessibilityValue={{ min, max, now: value ?? undefined, text: spoken }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? jump : -jump)}>
        <Reanimated.View pointerEvents="none" style={[s.strip, { width: wide + 4, marginLeft: -(half * size.tick + 2), opacity: value === null ? see.faint : 1 }, strip]}>
          <Svg width={wide + 4} height={size.ruler}><Path d={marks} stroke={color.edge} strokeWidth={size.edge} strokeLinecap="round" /></Svg>
        </Reanimated.View>
        <View pointerEvents="none" style={[s.needle, value === null && s.faint]} />
      </View>
      <Hold label={more} icon="plus" onStep={() => step(jump)} testID={`on4-${id}-more`} />
    </View>
  );
}
/** One step on a tap; after a moment's hold it runs, faster the longer it is held. */
function Hold({ label, icon, onStep, testID }: { label: string; icon: 'minus' | 'plus'; onStep: () => void; testID: string }) { const s = useS(), color = useColor();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null), step = useRef(onStep); step.current = onStep;
  const stop = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  useEffect(() => stop, []);
  const run = (gap: number) => { step.current(); timer.current = setTimeout(() => run(Math.max(36, gap * 0.93)), gap); };
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Keep pressing to go faster" onPress={() => step.current()} onLongPress={() => run(120)} delayLongPress={320} onPressOut={stop} style={({ pressed }) => [s.knob, pressed && s.pressed]}><Icon name={icon} color={color.accent} /></Pressable>;
}
/** A question, its reason, the value in large words, and the slider right under them. */
export function Measure({ title, why, value, empty, aside, children }: { title: string; why: string; value: string | null; empty: string; aside?: React.ReactNode; children: React.ReactNode }) { const s = useS();
  const ui = useUi();
  return (
    <View style={s.measure}>
      <View style={[s.measureHead, ui.large && s.stack]}>
        <View style={ui.large ? null : s.fill}><Txt role="heading" accessibilityRole="header">{title}</Txt><Txt role="small" tone="soft">{why}</Txt></View>
        <View style={s.measureValue}>{value ? <Txt role="title">{value}</Txt> : <Txt role="strong" tone="soft">{empty}</Txt>}{aside}</View>
      </View>
      {children}
    </View>
  );
}
const useS = makeStyles(({ c }) => { const color = paint(c); return {
  fill: { flex: 1 }, dial: { flexDirection: 'row', alignItems: 'center', backgroundColor: color.sunk, borderRadius: round.button, padding: sp.s6 },
  knob: { width: size.knob, height: size.knob, borderRadius: round.full, alignItems: 'center', justifyContent: 'center', backgroundColor: color.card, borderWidth: size.line, borderColor: color.line }, pressed: { backgroundColor: color.press },
  window: { flex: 1, marginHorizontal: sp.s8, height: size.knob, overflow: 'hidden', justifyContent: 'center', cursor: 'pointer' }, strip: { position: 'absolute', left: middle }, needle: { alignSelf: 'center', width: size.needle, height: size.ruler + sp.s6, borderRadius: size.needle, backgroundColor: color.accent }, faint: { opacity: see.half },
  measure: { gap: sp.s10 }, measureHead: { flexDirection: 'row', alignItems: 'flex-end', gap: sp.s12 }, stack: { flexDirection: 'column', alignItems: 'flex-start', gap: sp.s6 }, measureValue: { alignItems: 'flex-end', gap: sp.s6, flexDirection: 'row' },
}; });
