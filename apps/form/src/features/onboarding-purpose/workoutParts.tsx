// The working pieces of the first workout: the way through it, the row of sets, the numbers you change, and the rest.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon } from '../shared/icons';
import { Button, s, Tap, Txt, useSkin } from './kit';
import type { Planned, WeightUnit } from './model';
import { R, role, S } from './tokens';
import { clock, doneIn, planWords, setLines, setSpoken, usesWeight, type Progress, type SetLog } from './workoutModel';
import { BEAT, LIGHT, W } from './workout.tokens';

const timing = (v: Animated.Value, toValue: number, duration: number, easing = Easing.out(Easing.cubic)) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: false });

/* ---------------- time ---------------- */

function useNow(every: number, on = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!on) return undefined; setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), every); return () => clearInterval(id); }, [every, on]);
  return now;
}
/** Whole seconds left until `endsAt`, never below zero. */
export function useLeft(endsAt: number): number { const now = useNow(200); return Math.max(0, Math.ceil((endsAt - now) / 1000)); }
/** Digits that keep their places while they change. */
function Digits({ text, size, line, as, tone }: { text: string; size: number; line: number; as: 'display' | 'smallStrong'; tone?: 'ink' | 'soft' }) {
  return <View style={p2.clock}>{text.split('').map((d, i, all) => <Txt key={all.length - i} as={as} tone={tone} center style={[{ fontSize: size, lineHeight: line, letterSpacing: 0, width: size * (d === ':' ? W.colon : as === 'display' ? W.digit : W.smallDigit) }, all[i + 1] === ':' && p2.before]}>{d}</Txt>)}</View>;
}
/** The time at the top right. While a rest or the warm-up is out of sight it shows that instead, and a tap goes back to it. */
export function HeadTime({ began, away, onBack }: { /** Null until the workout has begun. */ began: number | null; away: { word: string; /** Null while it waits or is paused, with `left` seconds to go. */ endsAt: number | null; left: number } | null; onBack: () => void }) {
  const { g, scale, easy } = useSkin(), now = useNow(200), k = Math.min(scale, 1.5), left = !away ? 0 : away.endsAt === null ? away.left : Math.max(0, Math.ceil((away.endsAt - now) / 1000));
  const run = clock(began === null ? 0 : Math.max(0, Math.floor((now - began) / 1000))), size = role.smallStrong.size * k, line = role.smallStrong.line * k;
  if (away && left > 0) return (
    <Tap onPress={onBack} testID="workout-back-to-rest" accessibilityLabel={`${away.word}, ${clock(left)} left. Back to it`} style={p2.awayTap}>
      <View style={[p2.away, { backgroundColor: g.rest }, easy && { borderWidth: S.x2, borderColor: g.line }]}><Txt as="smallStrong" style={{ fontSize: size, lineHeight: line }}>{away.word}</Txt><Digits as="smallStrong" text={clock(left)} size={size} line={line} /></View>
    </Tap>
  );
  return <View accessible accessibilityRole="timer" accessibilityLabel={`${run} since you began`} testID="workout-elapsed" style={p2.headClock}><Digits as="smallStrong" tone="soft" text={run} size={size} line={line} /></View>;
}
/** Puts the keyboard and the screen reader on one place in the page. Web only; the outline is left out because nobody tapped it. */
export function useAim(first: string): (id: string) => void {
  const [aim, setAim] = useState({ id: first });
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined' || !document.querySelector) return;
    const el = document.querySelector<HTMLElement>(`[data-testid="${aim.id}"]`); if (!el) return;
    el.setAttribute('tabindex', '-1'); el.style.outline = 'none'; el.focus({ preventScroll: true });
  }, [aim]);
  return useCallback((id: string) => setAim({ id }), []);
}

/* ---------------- light ---------------- */

/** One soft level of light across the whole screen. It is full when a rest begins and has sunk away when the rest is over. */
export function LevelLight({ level, tone, on, breathing }: { level: Animated.Value; tone: keyof typeof LIGHT; /** While on, the room behind it steps back a little, so the level can be read. */ on: boolean; breathing: boolean }) {
  const { g, calm, easy } = useSkin(), { width, height } = useWindowDimensions(), breath = useRef(new Animated.Value(1)).current, { from, to, veil } = LIGHT[tone], dim = useRef(new Animated.Value(on ? veil : 0)).current, id = `workout-level-${tone}`;
  useEffect(() => {
    if (calm || !breathing) { breath.setValue(1); return undefined; }
    const loop = Animated.loop(Animated.sequence([timing(breath, BEAT.breathLow, BEAT.breathOut, Easing.inOut(Easing.sin)), timing(breath, 1, BEAT.breathIn, Easing.inOut(Easing.sin))]));
    loop.start(); return () => loop.stop();
  }, [breathing, calm, breath]);
  useEffect(() => { if (calm) dim.setValue(on ? veil : 0); else timing(dim, on ? veil : 0, BEAT.rise).start(); }, [on, veil, calm, dim]);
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

export function Sets({ x, logs, sel, unit, next, editing, onPick }: { /** What the coming set begins from. */ next: SetLog; x: Planned; logs: readonly (SetLog | null)[]; sel: number; unit: WeightUnit; editing: { sel: number; draft: SetLog } | null; onPick: (i: number) => void }) {
  const ref = useRef<ScrollView>(null), shown = editing?.sel ?? sel;
  useEffect(() => { ref.current?.scrollTo({ x: Math.max(0, shown - 1) * (W.pillMin + S.x8), animated: true }); }, [shown]);
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} style={p2.setsBox} contentContainerStyle={p2.sets} testID="workout-sets">
      {logs.map((log, i) => <SetPill key={i} n={i + 1} x={x} unit={unit} next={next} log={editing?.sel === i ? editing.draft : log} open={shown === i} editing={editing?.sel === i} onPress={() => onPick(i)} />)}
    </ScrollView>
  );
}

/** A set. Logging it lets the light run through from the left, and the words change colour as it passes. */
function SetPill({ n, x, unit, next, log, open, editing, onPress }: { n: number; x: Planned; unit: WeightUnit; next: SetLog; log: SetLog | null; open: boolean; editing: boolean; onPress: () => void }) {
  const { g, calm, easy, scale } = useSkin(), on = log !== null, fill = useRef(new Animated.Value(on ? 1 : 0)).current, lift = useRef(new Animated.Value(0)).current, was = useRef(on), last = useRef(log), [w, setW] = useState(0);
  if (log) last.current = log;
  useEffect(() => {
    if (was.current === on) return; was.current = on;
    if (calm) { fill.setValue(on ? 1 : 0); return; }
    timing(fill, on ? 1 : 0, on ? BEAT.fill : BEAT.settle, Easing.inOut(Easing.cubic)).start();
    if (on) Animated.sequence([timing(lift, 1, BEAT.lift), timing(lift, 0, BEAT.settle * 2, Easing.out(Easing.back(2)))]).start();
  }, [on, calm, fill, lift]);
  const tall = usesWeight(x), waiting = [planWords(x), setLines(next, x, unit)[1]] as const, words = last.current ? setLines(last.current, x, unit) : waiting;
  const face = (ink: string, soft: string, [main, load]: readonly [string, string | null], tick: boolean) => (
    <>
      <View style={p2.pillTop}><Txt as="small" color={soft}>Set {n}</Txt>{tick ? <Icon name={editing ? 'pencil' : 'check'} size={W.tick} color={ink} /> : null}</View>
      <Txt as="smallStrong" color={ink} numberOfLines={1}>{main}</Txt>{load ? <Txt as="small" color={soft} numberOfLines={1}>{load}</Txt> : null}
    </>
  );
  return (
    <Animated.View style={[p2.pillBox, scale > 1 && { minWidth: W.pillMin * scale }, { transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -S.x6] }) }, { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) }] }]}>
      <Tap onPress={onPress} onLayout={(e) => setW(e.nativeEvent.layout.width)} testID={`workout-set-${n}`} accessibilityState={{ selected: open }}
        accessibilityLabel={log ? `Set ${n}, ${setSpoken(log, x, unit)}. ${editing ? 'Changing it now' : 'Change it'}` : `Set ${n}, not done yet. ${waiting[0]}`}
        style={[p2.pill, tall && p2.pillTall, { backgroundColor: g.rest }]}>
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
  const { g, easy, scale, narrow, large } = useSkin(), k = Math.min(scale, large ? 1.6 : narrow ? 1 : 1.4), hold = useRef<ReturnType<typeof setInterval> | null>(null), latest = useRef(onStep); latest.current = onStep;
  const stop = () => { if (hold.current) clearInterval(hold.current); hold.current = null; };
  useEffect(() => stop, []);
  const side = (by: 1 | -1) => (
    <Tap onPress={() => onStep(by)} onLongPress={() => { stop(); hold.current = setInterval(() => latest.current(by), BEAT.repeat); }} delayLongPress={BEAT.hold} onPressOut={stop} testID={`${testID}-${by < 0 ? 'less' : 'more'}`}
      accessibilityLabel={by < 0 ? less : more} accessibilityState={{ disabled: by < 0 && atLow }} style={[p2.side, { backgroundColor: g.rest }, by < 0 && atLow && p2.faint]}><Icon name={by < 0 ? 'minus' : 'plus'} size="notice" color={g.ink} /></Tap>
  );
  return (
    <View style={[p2.stepper, large && p2.tall, wide && { flexGrow: W.wide }, { backgroundColor: g.rest }, easy && { borderWidth: S.x2, borderColor: g.line }]}>
      {side(-1)}
      <View style={p2.value} accessibilityLiveRegion="polite" testID={testID}>
        <Bump id={value}><Txt as="heading" center numberOfLines={1} style={{ fontSize: W.value * k, lineHeight: W.valueLine * k }}>{value}</Txt></Bump>
        <Txt as="small" center numberOfLines={1} style={{ fontSize: W.unit * k, lineHeight: W.unitLine * k }}>{unit}</Txt>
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

export type Rest = Readonly<{ /** Place in the plan the rest belongs to. */ from: number; endsAt: number; total: number }>;
/** `endsAt` is null until the person starts it, and again while it is paused with `left` seconds to go. */
export type Warm = Readonly<{ endsAt: number | null; left: number; total: number }>;

function BigTime({ left, total }: { left: number; total: number }) {
  const { g, low, scale, calm, easy } = useSkin(), k = Math.min(scale, 1.15), size = low ? W.timeLow : W.time, line = low ? W.timeLowLine : W.timeLine;
  return <><Digits as="display" text={clock(left)} size={size * k} line={line * k} />{calm || easy ? <View style={[p2.band, { backgroundColor: g.line }]}><View style={[p2.bandFill, { backgroundColor: g.accent, width: `${Math.min(100, (left / total) * 100)}%` }]} /></View> : null}</>;
}
/** The time left, large, in the middle of the light. */
export function RestTime({ rest }: { rest: Rest }) {
  const left = useLeft(rest.endsAt), over = left === 0;
  return (
    <View style={p2.rest} testID="workout-rest">
      <View style={p2.restTime} accessible accessibilityRole="timer" accessibilityLabel={over ? 'Ready when you are' : `Rest, ${clock(left)} left`} testID="workout-rest-time">
        <Txt as={over ? 'display' : 'strong'} center>{over ? 'Ready when you are' : 'Rest'}</Txt>
        {over ? null : <BigTime left={left} total={rest.total} />}
      </View>
    </View>
  );
}
/** The warm-up. It waits until it is started. */
export function WarmTime({ warm }: { warm: Warm }) {
  const { low } = useSkin(), counting = useLeft(warm.endsAt ?? 0), left = warm.endsAt === null ? warm.left : counting, over = left === 0, state = warm.endsAt !== null ? ' left' : warm.left < warm.total ? ' left, paused' : ', not started';
  return (
    <View style={[p2.rest, p2.warm]} testID="workout-warm-up">
      <Txt as={low ? 'title' : 'display'} header center testID="workout-warm-title">{over ? 'Ready when you are' : 'Warm up first'}</Txt>
      {over ? null : <View style={p2.restTime} accessible accessibilityRole="timer" accessibilityLabel={`${clock(left)}${state}`} testID="workout-warm-time"><BigTime left={left} total={warm.total} /></View>}
    </View>
  );
}
/** What to do in it, and what comes after it. */
export function WarmWords({ then, of, single }: { then: string; of: string; /** The plan has one movement only. */ single: boolean }) {
  const { scale } = useSkin();
  return (
    <View style={[p2.warmWords, scale > 1 && p2.warmClose]}>
      <View style={p2.warmNotes}><Txt center style={p2.restNote}>Walk around, or on the spot, until you feel warmer.</Txt><Txt center style={p2.restNote}>Then do the first {single ? 'movement' : 'two movements'} slowly, without weight.</Txt></View>
      <View><Txt as="strong" center>{then}</Txt>{scale > 1 ? null : <Txt as="small" center>{of}</Txt>}</View>
    </View>
  );
}

type Way = { label: string; /** The same words broken where they read best, for larger text. */ two?: string; run: () => void; id: string };
function Pair({ quiet, main, long }: { /** Both labels are long: they get two lines each as soon as the text is larger. */ long?: boolean; quiet: Way; main: Way }) {
  const { g, large, narrow, scale } = useSkin(), tight = long && scale === 1;
  const half = (q: Way, chosen: boolean) => <Tap onPress={q.run} testID={q.id} accessibilityLabel={q.label} style={[p2.half, tight && p2.halfTight, { backgroundColor: chosen ? g.action : g.rest }]}><Txt as="button" tone={chosen ? 'onAction' : 'ink'} center style={tight && (narrow ? p2.labelNarrow : p2.labelPair)}>{long && !tight && !large ? q.two : q.label}</Txt></Tap>;
  return <View style={[p2.pair, large && p2.stack]}>{half(quiet, false)}{half(main, true)}</View>;
}
/** The two ways out of a rest. The main one changes its words when the time is up. */
export function RestButtons({ endsAt, onAdd, onGo, go }: { endsAt: number; onAdd: () => void; onGo: () => void; go: string }) {
  const over = useLeft(endsAt) === 0;
  return <Pair quiet={{ label: 'Add 30 seconds', run: onAdd, id: 'workout-add-rest' }} main={{ label: over ? go : 'Skip rest', run: onGo, id: 'workout-skip-rest' }} />;
}
export function WarmButtons({ warm, onStart, onPause, onWarm, go }: { warm: Warm; onStart: () => void; onPause: () => void; onWarm: () => void; go: string }) {
  const over = useLeft(warm.endsAt ?? 0) === 0 && warm.endsAt !== null, done: Way = { label: 'I have warmed up', two: 'I have\nwarmed up', run: onWarm, id: 'workout-warmed' };
  if (over) return <Button label={go} onPress={onWarm} testID="workout-warmed" />;
  if (warm.endsAt !== null) return <Pair quiet={{ label: 'Pause', run: onPause, id: 'workout-warm-pause' }} main={done} />;
  return <Pair long={warm.left === warm.total} quiet={done} main={{ label: warm.left < warm.total ? 'Carry on' : 'Start the warm-up', two: 'Start the\nwarm-up', run: onStart, id: 'workout-warm-start' }} />;
}

/** Two layers that trade places without moving anything around them: the old one is gone before the new one arrives, already partly there. */
export function Swap({ rest, set, resting, grow = true }: { rest: ReactNode; set: ReactNode; resting: boolean; grow?: boolean }) {
  const { calm } = useSkin(), front = useRef(new Animated.Value(resting ? 0 : 1)).current, back = useRef(new Animated.Value(resting ? 1 : 0)).current, was = useRef(resting), last = useRef<ReactNode>(null), [leaving, setLeaving] = useState(false);
  if (resting) last.current = rest;
  useLayoutEffect(() => {
    if (was.current === resting) return undefined; was.current = resting;
    const [out, into] = resting ? [front, back] : [back, front];
    if (calm) { out.setValue(0); into.setValue(1); return undefined; }
    into.setValue(0); setLeaving(!resting);
    const go = timing(out, 0, BEAT.out, Easing.linear); let next: Animated.CompositeAnimation | null = null;
    go.start(({ finished }) => { if (!finished) return; setLeaving(false); into.setValue(BEAT.inFrom); next = timing(into, 1, BEAT.in, Easing.out(Easing.quad)); next.start(); });
    return () => { go.stop(); next?.stop(); };
  }, [resting, calm, front, back]);
  const hide = (yes: boolean) => (yes ? { 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const } : {});
  return (
    <View style={grow && s.grow}>
      <Animated.View {...hide(resting)} pointerEvents={resting ? 'none' : 'auto'} style={[grow && s.grow, { opacity: front }]}>{set}</Animated.View>
      {resting || leaving ? <Animated.View {...hide(!resting)} pointerEvents={resting ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { opacity: back }]}>{last.current}</Animated.View> : null}
    </View>
  );
}

export const p2 = StyleSheet.create({
  level: { position: 'absolute', left: 0, top: 0 },
  marks: { flexDirection: 'row' }, markTap: { flex: 1, minWidth: S.target, minHeight: S.target, flexDirection: 'row', alignItems: 'center', gap: S.x4, paddingRight: S.x4 },
  mark: { width: W.mark, height: W.mark, borderRadius: R.pill, borderWidth: S.x2, alignItems: 'center', justifyContent: 'center' }, dot: { width: W.dot, height: W.dot, borderRadius: R.pill },
  steps: { flex: 1, flexDirection: 'row', gap: W.stepGap }, step: { flex: 1, maxWidth: W.stepMax, height: W.step, borderRadius: R.pill, overflow: 'hidden' }, stepFill: { height: '100%', borderRadius: R.pill },
  setsBox: { flexGrow: 0, flexShrink: 0, marginHorizontal: -S.gutter }, sets: { flexGrow: 1, gap: S.x8, paddingHorizontal: S.gutter, paddingTop: S.x6 }, pillBox: { flexGrow: 1, flexBasis: 0, minWidth: W.pillMin },
  pillTall: { minHeight: W.pillTall }, ring: { borderRadius: R.row, borderWidth: S.x2 }, pill: { minHeight: W.pill, borderRadius: R.row, paddingHorizontal: W.pillPad, paddingVertical: S.x6, justifyContent: 'center', overflow: 'hidden' }, pillTop: { flexDirection: 'row', alignItems: 'center', gap: S.x6 },
  pillFill: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' }, pillFace: { flex: 1, justifyContent: 'center', paddingHorizontal: W.pillPad },
  stepper: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: W.zone, borderRadius: R.pill, flexDirection: 'row', alignItems: 'center', padding: S.x4 }, side: { width: W.round, height: W.round, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center' }, value: { flex: 1, minWidth: 0, marginHorizontal: -S.x4 }, faint: { opacity: BEAT.faint },
  rest: { flex: 1, alignItems: 'center', justifyContent: 'center' }, restTime: { alignSelf: 'stretch', alignItems: 'center', gap: S.x4 }, warm: { gap: S.x8 }, warmWords: { flex: 1, alignItems: 'center', justifyContent: 'space-between', gap: S.x16 }, warmClose: { justifyContent: 'flex-start' }, warmNotes: { alignItems: 'center', gap: S.x6 }, clock: { flexDirection: 'row' }, restNote: { maxWidth: W.note },
  headClock: { minHeight: S.target, justifyContent: 'center' }, awayTap: { minHeight: S.target, minWidth: S.target, justifyContent: 'center' }, away: { flexDirection: 'row', alignItems: 'center', gap: S.x6, borderRadius: R.pill, paddingHorizontal: S.x12, paddingVertical: S.x4 },
  band: { alignSelf: 'stretch', height: W.band, borderRadius: R.pill, overflow: 'hidden', marginTop: S.x12 }, bandFill: { height: '100%', borderRadius: R.pill },
  pair: { flexDirection: 'row', gap: S.x8 }, stack: { flexDirection: 'column' }, half: { flexGrow: 1, flexShrink: 1, minHeight: S.button, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: S.x10, paddingVertical: S.x12 }, halfTight: { paddingHorizontal: S.x4 }, labelPair: { fontSize: W.buttonPair }, labelNarrow: { fontSize: W.buttonPairNarrow }, tall: { minHeight: W.zoneLarge }, before: { textAlign: 'right' },
});
