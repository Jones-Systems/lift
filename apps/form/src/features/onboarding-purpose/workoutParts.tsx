// The working pieces of the first workout: the way through it, the row of sets, the numbers you change, and the rest.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { s, Tap, TextButton, Txt, useSkin } from './kit';
import type { Planned, WeightUnit } from './model';
import { R, S } from './tokens';
import { clock, doneIn, setSpoken, setWords, sinceStart, type Progress, type SetLog } from './workoutModel';
import { BEAT, HORIZON, LIGHT, W } from './workout.tokens';

const timing = (v: Animated.Value, toValue: number, duration: number, easing = Easing.out(Easing.cubic)) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: false });

/* ---------------- time ---------------- */

function useNow(every: number, on = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!on) return undefined; setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), every); return () => clearInterval(id); }, [every, on]);
  return now;
}
/** Whole seconds left until `endsAt`, never below zero. */
export function useLeft(endsAt: number): number { const now = useNow(200, true); return Math.max(0, Math.ceil((endsAt - now) / 1000)); }
export function Elapsed({ began }: { began: number }) { const now = useNow(5000); return <Txt as="small" tone="soft" testID="workout-elapsed">{sinceStart(now - began)}</Txt>; }

/* ---------------- light ---------------- */

/** One soft level of light across the whole screen. It is full when a rest begins and has sunk away when the rest is over. */
export function LevelLight({ level, tone, on, breathing }: { level: Animated.Value; tone: keyof typeof LIGHT; /** While on, the room behind it is a little darker, so the level can be read. */ on: boolean; breathing: boolean }) {
  const { g, calm, easy } = useSkin(), { width, height } = useWindowDimensions(), breath = useRef(new Animated.Value(1)).current, dim = useRef(new Animated.Value(0)).current, { from, to, dark } = LIGHT[tone], id = `workout-level-${tone}`;
  useEffect(() => {
    if (calm || !breathing) { breath.setValue(1); return undefined; }
    const loop = Animated.loop(Animated.sequence([timing(breath, BEAT.breathLow, BEAT.breathOut, Easing.inOut(Easing.sin)), timing(breath, 1, BEAT.breathIn, Easing.inOut(Easing.sin))]));
    loop.start(); return () => loop.stop();
  }, [breathing, calm, breath]);
  useEffect(() => { if (calm) dim.setValue(on ? dark : 0); else timing(dim, on ? dark : 0, BEAT.rise).start(); }, [on, dark, calm, dim]);
  if (easy) return null;
  const tall = height * W.waves;
  return (
    <View style={[StyleSheet.absoluteFill, s.clip]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: g.base, opacity: dim }]} />
      <Animated.View style={[p2.level, { width, height: tall, opacity: breath, transform: [{ translateY: level.interpolate({ inputRange: [0, 1], outputRange: [height, -height * BEAT.above] }) }] }]}>
        <Svg width={width} height={tall} preserveAspectRatio="none"><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={from} stopOpacity={0} /><Stop offset="0.24" stopColor={from} stopOpacity={0.9} /><Stop offset="0.5" stopColor={from} stopOpacity={1} /><Stop offset="0.76" stopColor={to} stopOpacity={1} /><Stop offset="1" stopColor={to} stopOpacity={1} /></LinearGradient></Defs><Rect width={width} height={tall} fill={`url(#${id})`} /></Svg>
      </Animated.View>
    </View>
  );
}

/** A low line of honey light, centred on the place it is put in. `grow` brings it up slowly, as a warm-up does. */
export function Horizon({ grow = BEAT.rise }: { grow?: number }) {
  const { calm, easy, low } = useSkin(), { width } = useWindowDimensions(), t = useRef(new Animated.Value(calm ? 1 : 0)).current, high = low ? HORIZON.highLow : HORIZON.high, wide = width * HORIZON.spread;
  useEffect(() => { if (calm) t.setValue(1); else timing(t, 1, grow, Easing.out(Easing.quad)).start(); }, [calm, grow, t]);
  if (easy) return null;
  return (
    <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[p2.level, { width: wide, height: high, marginLeft: (width - wide) / 2 - S.gutter, marginTop: -high / 2, opacity: t.interpolate({ inputRange: [0, 1], outputRange: [grow > BEAT.rise ? HORIZON.faint : 0, 1] }) }]}>
      <Svg width={wide} height={high}><Defs><RadialGradient id="workout-horizon" cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor={HORIZON.core} stopOpacity={HORIZON.coreAt} /><Stop offset="0.14" stopColor={HORIZON.near} stopOpacity={HORIZON.nearAt} /><Stop offset="0.5" stopColor={HORIZON.far} stopOpacity={HORIZON.farAt} /><Stop offset="1" stopColor={HORIZON.far} stopOpacity={0} /></RadialGradient></Defs><Rect width={wide} height={high} fill="url(#workout-horizon)" /></Svg>
    </Animated.View>
  );
}

/* ---------------- the way through ---------------- */

/** Larger marks are movements, the small steps after each one are its sets. Every mark opens its movement. */
export function Marks({ plan, p, onOpen }: { plan: readonly Planned[]; p: Progress; onOpen: (at: number) => void }) {
  const { g } = useSkin();
  return (
    <View style={p2.marks} accessibilityLabel="Movements in this workout">
      {plan.map((x, i) => {
        const done = doneIn(p, i), all = done === x.sets, here = i === p.at, out = p.skipped.includes(i);
        return (
          <Tap key={x.pattern.id} onPress={() => onOpen(i)} testID={`workout-mark-${i}`} aria-current={here ? 'step' : undefined} accessibilityState={{ selected: here }}
            accessibilityLabel={`${x.version.name}. ${out ? 'Left out today' : `${done} of ${x.sets} sets done`}${here ? ', open now' : ''}`} style={p2.markTap}>
            <View style={[p2.mark, { borderColor: here || all ? g.action : g.soft }, all && { backgroundColor: g.action }]}>
              {all ? <Icon name="check" size={W.tick} color={g.onAction} /> : out ? <Icon name="minus" size={W.tick} color={g.soft} /> : here ? <View style={[p2.dot, { backgroundColor: g.action }]} /> : null}
            </View>
            <View style={p2.steps}>{Array.from({ length: x.sets }, (_, j) => <Step key={j} on={Boolean(p.logs[i][j])} />)}</View>
          </Tap>
        );
      })}
    </View>
  );
}
function Step({ on }: { on: boolean }) {
  const { g, calm } = useSkin(), t = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { if (calm) t.setValue(on ? 1 : 0); else timing(t, on ? 1 : 0, BEAT.fill).start(); }, [on, calm, t]);
  return <View style={[p2.step, { backgroundColor: g.line }]}><Animated.View style={[p2.stepFill, { backgroundColor: g.action, width: t.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View>;
}

/* ---------------- the row of sets ---------------- */

export function Sets({ x, logs, sel, unit, editing, onPick }: { x: Planned; logs: readonly (SetLog | null)[]; sel: number; unit: WeightUnit; editing: { sel: number; draft: SetLog } | null; onPick: (i: number) => void }) {
  const ref = useRef<ScrollView>(null), shown = editing?.sel ?? sel;
  useEffect(() => { ref.current?.scrollTo({ x: Math.max(0, shown - 1) * (W.pillMin + S.x8), animated: true }); }, [shown]);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={p2.setsBox} contentContainerStyle={p2.sets} testID="workout-sets">
      {logs.map((log, i) => <SetPill key={i} n={i + 1} x={x} unit={unit} log={editing?.sel === i ? editing.draft : log} open={shown === i} editing={editing?.sel === i} onPress={() => onPick(i)} />)}
    </ScrollView>
  );
}

/** A set. Logging it lets the light run through from the left, and the words change colour as it passes. */
function SetPill({ n, x, unit, log, open, editing, onPress }: { n: number; x: Planned; unit: WeightUnit; log: SetLog | null; open: boolean; editing: boolean; onPress: () => void }) {
  const { g, calm, easy } = useSkin(), on = log !== null, fill = useRef(new Animated.Value(on ? 1 : 0)).current, lift = useRef(new Animated.Value(0)).current, was = useRef(on), last = useRef(log), [w, setW] = useState(0);
  if (log) last.current = log;
  useEffect(() => {
    if (was.current === on) return; was.current = on;
    if (calm) { fill.setValue(on ? 1 : 0); return; }
    timing(fill, on ? 1 : 0, on ? BEAT.fill : BEAT.settle, Easing.inOut(Easing.cubic)).start();
    if (on) Animated.sequence([timing(lift, 1, BEAT.lift), timing(lift, 0, BEAT.settle * 2, Easing.out(Easing.back(2)))]).start();
  }, [on, calm, fill, lift]);
  const waiting = x.version.reps, words = last.current ? setWords(last.current, x, unit, true) : waiting;
  const face = (ink: string, soft: string, text: string, tick: boolean) => (
    <><View style={p2.pillTop}><Txt as="small" color={soft}>Set {n}</Txt>{tick ? <Icon name={editing ? 'pencil' : 'check'} size={W.tick} color={ink} /> : null}</View><Txt as="smallStrong" color={ink} numberOfLines={1}>{text}</Txt></>
  );
  return (
    <Animated.View style={[p2.pillBox, { transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -S.x6] }) }, { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] }]}>
      <Tap onPress={onPress} onLayout={(e) => setW(e.nativeEvent.layout.width)} testID={`workout-set-${n}`} accessibilityState={{ selected: open }}
        accessibilityLabel={log ? `Set ${n}, ${setSpoken(log, x, unit)}. ${editing ? 'Changing it now' : 'Change it'}` : `Set ${n}, not done yet. ${waiting}`}
        style={[p2.pill, { backgroundColor: g.rest }]}>
        {face(g.ink, g.ink, on ? words : waiting, false)}
        <Animated.View aria-hidden style={[p2.pillFill, { backgroundColor: g.chosen, width: fill.interpolate({ inputRange: [0, 1], outputRange: [0, w] }) }]}>
          <View style={[p2.pillFace, { width: w }]}>{face(g.onChosen, g.onChosenSoft, words, true)}</View>
        </Animated.View>
        {(open && !on) || editing || easy ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, p2.ring, { borderColor: editing ? g.onChosen : open && !on ? g.accent : g.line }]} /> : null}
      </Tap>
    </Animated.View>
  );
}

/* ---------------- numbers ---------------- */

export function Stepper({ value, unit, onStep, less, more, testID, atLow, wide }: { wide?: boolean; value: string; unit: string; onStep: (by: 1 | -1) => void; less: string; more: string; testID: string; atLow?: boolean }) {
  const { g, easy, scale, narrow } = useSkin(), k = Math.min(scale, narrow ? 1 : 1.4), hold = useRef<ReturnType<typeof setInterval> | null>(null), latest = useRef(onStep); latest.current = onStep;
  const stop = () => { if (hold.current) clearInterval(hold.current); hold.current = null; };
  useEffect(() => stop, []);
  const side = (by: 1 | -1) => (
    <Tap onPress={() => onStep(by)} onLongPress={() => { stop(); hold.current = setInterval(() => latest.current(by), BEAT.repeat); }} delayLongPress={BEAT.hold} onPressOut={stop} testID={`${testID}-${by < 0 ? 'less' : 'more'}`}
      accessibilityLabel={by < 0 ? less : more} accessibilityState={{ disabled: by < 0 && atLow }} style={[p2.side, { backgroundColor: g.rest }, by < 0 && atLow && p2.faint]}><Icon name={by < 0 ? 'minus' : 'plus'} size="notice" color={g.ink} /></Tap>
  );
  return (
    <View style={[p2.stepper, wide && { flexGrow: W.wide }, { backgroundColor: g.rest }, easy && { borderWidth: S.x2, borderColor: g.line }]}>
      {side(-1)}
      <View style={p2.value} accessibilityLiveRegion="polite" testID={testID}>
        <Bump id={value}><Txt as="heading" center numberOfLines={1} style={{ fontSize: W.value * k, lineHeight: W.valueLine * k }}>{value}</Txt></Bump>
        <Txt as="small" tone="soft" center numberOfLines={1} style={{ fontSize: W.unit * k, lineHeight: W.unitLine * k }}>{unit}</Txt>
      </View>
      {side(1)}
    </View>
  );
}
/** A number that has just changed settles into place, so the eye finds it. */
function Bump({ id, children }: { id: string; children: ReactNode }) {
  const { calm } = useSkin(), t = useRef(new Animated.Value(1)).current, was = useRef(id);
  useEffect(() => { if (was.current === id) return; was.current = id; if (calm) return; t.setValue(0); timing(t, 1, BEAT.bump).start(); }, [id, calm, t]);
  return <Animated.View style={{ transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [S.x6, 0] }) }], opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }}>{children}</Animated.View>;
}

/* ---------------- rest ---------------- */

export type Rest = Readonly<{ kind: 'rest' | 'warm'; /** Place in the plan the rest belongs to. */ from: number; endsAt: number; total: number }>;

/** The time left, large, in the middle of the light. */
export function RestTime({ rest }: { rest: Rest }) {
  const { g, low, scale, calm, easy } = useSkin(), left = useLeft(rest.endsAt), over = left === 0, k = Math.min(scale, 1.15), size = low ? W.timeLow : W.time, line = low ? W.timeLowLine : W.timeLine;
  return (
    <View style={p2.rest} testID="workout-rest">
      <Txt as={over ? 'display' : 'strong'} center live>{over ? 'Ready when you are' : rest.kind === 'warm' ? 'Warm up' : 'Rest'}</Txt>
      {over ? null : <View style={p2.clock} accessible accessibilityRole="timer" accessibilityLabel={`${clock(left)} left`} testID="workout-rest-left">
        {clock(left).split('').map((d, i, all) => <Txt key={all.length - i} as="display" center style={{ fontSize: size * k, lineHeight: line * k, letterSpacing: 0, width: size * k * (d === ':' ? W.colon : W.digit) }}>{d}</Txt>)}
      </View>}
      {rest.kind === 'warm' ? <Txt center style={p2.restNote}>Walk about, or on the spot. Then try the first two movements slowly, without weight.</Txt> : null}
      {(calm || easy) && !over ? <View style={[p2.band, { backgroundColor: g.line }]}><View style={[p2.bandFill, { backgroundColor: g.accent, width: `${Math.min(100, (left / rest.total) * 100)}%` }]} /></View> : null}
    </View>
  );
}
export function BackToRest({ rest, onPress }: { rest: Rest; onPress: () => void }) {
  const left = useLeft(rest.endsAt);
  return left > 0 ? <TextButton label={`Back to ${rest.kind === 'warm' ? 'warm-up' : 'rest'}, ${clock(left)}`} onPress={onPress} testID="workout-back-to-rest" /> : null;
}
/** The two ways out of a rest. The main one changes its words when the time is up. */
export function RestButtons({ rest, onAdd, onGo, go }: { rest: Rest; onAdd: () => void; onGo: () => void; go: string }) {
  const { g, large } = useSkin(), over = useLeft(rest.endsAt) === 0;
  return (
    <View style={[p2.pair, large && p2.stack]}>
      <Tap onPress={onAdd} testID="workout-add-rest" style={[p2.half, { backgroundColor: g.rest }]}><Txt as="button" center>{rest.kind === 'warm' ? 'Add 1 minute' : 'Add 30 seconds'}</Txt></Tap>
      <Tap onPress={onGo} testID="workout-skip-rest" style={[p2.half, { backgroundColor: g.action }]}><Txt as="button" tone="onAction" center>{over ? go : rest.kind === 'warm' ? 'I am warm' : 'Skip rest'}</Txt></Tap>
    </View>
  );
}

/** Two layers that trade places without moving anything around them. The hidden one cannot be reached. */
export function Swap({ rest, set, resting }: { rest: ReactNode; set: ReactNode; resting: boolean }) {
  const { calm } = useSkin(), t = useRef(new Animated.Value(resting ? 1 : 0)).current;
  useEffect(() => { if (calm) t.setValue(resting ? 1 : 0); else timing(t, resting ? 1 : 0, BEAT.swap).start(); }, [resting, calm, t]);
  const hide = (yes: boolean) => (yes ? { 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const } : {});
  return (
    <View style={s.grow}>
      <Animated.View {...hide(resting)} pointerEvents={resting ? 'none' : 'auto'} style={[s.grow, { opacity: t.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>{set}</Animated.View>
      {resting ? <Animated.View style={[StyleSheet.absoluteFill, { opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }), transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [S.x16, 0] }) }] }]}>{rest}</Animated.View> : null}
    </View>
  );
}

export const p2 = StyleSheet.create({
  level: { position: 'absolute', left: 0, top: 0 },
  marks: { flexDirection: 'row' }, markTap: { flex: 1, minWidth: S.target, minHeight: S.target, flexDirection: 'row', alignItems: 'center', gap: S.x4, paddingRight: S.x4 },
  mark: { width: W.mark, height: W.mark, borderRadius: R.pill, borderWidth: S.x2, alignItems: 'center', justifyContent: 'center' }, dot: { width: W.dot, height: W.dot, borderRadius: R.pill },
  steps: { flex: 1, flexDirection: 'row', gap: W.stepGap }, step: { flex: 1, maxWidth: W.stepMax, height: W.step, borderRadius: R.pill, overflow: 'hidden' }, stepFill: { height: '100%', borderRadius: R.pill },
  setsBox: { flexGrow: 0, flexShrink: 0, marginHorizontal: -S.gutter }, sets: { flexGrow: 1, gap: S.x8, paddingHorizontal: S.gutter, paddingTop: S.x6 }, pillBox: { flexGrow: 1, flexBasis: 0, minWidth: W.pillMin },
  ring: { borderRadius: R.row, borderWidth: S.x2 }, pill: { minHeight: W.pill, borderRadius: R.row, paddingHorizontal: W.pillPad, paddingVertical: S.x6, justifyContent: 'center', overflow: 'hidden' }, pillTop: { flexDirection: 'row', alignItems: 'center', gap: S.x6 },
  pillFill: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' }, pillFace: { flex: 1, justifyContent: 'center', paddingHorizontal: W.pillPad },
  stepper: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: W.zone, borderRadius: R.pill, flexDirection: 'row', alignItems: 'center', padding: S.x4 }, side: { width: W.round, height: W.round, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center' }, value: { flex: 1, minWidth: 0, marginHorizontal: -S.x4 }, faint: { opacity: BEAT.faint },
  rest: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.x4 }, clock: { flexDirection: 'row' }, restNote: { paddingHorizontal: S.x16 },
  band: { alignSelf: 'stretch', height: W.band, borderRadius: R.pill, overflow: 'hidden', marginTop: S.x12 }, bandFill: { height: '100%', borderRadius: R.pill },
  pair: { flexDirection: 'row', gap: S.x8 }, stack: { flexDirection: 'column' }, half: { flexGrow: 1, flexShrink: 1, minHeight: S.button, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: S.x10, paddingVertical: S.x12 },
});
