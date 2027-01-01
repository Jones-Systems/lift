// The pieces the first session is made of: its clocks, the line of exercises and sets, the light that marks a logged
// set and drains through a rest, and the sheets that help when something is not right.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Reanimated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from '../shared/icons';
import { useFlow } from './flow';
import { AREAS, buildSession, signOf, wantOf, weightWords, type Area, type Unit } from './model';
import { brief, clockWords, COACH, endWords, feelsFor, isDone, lowerName, planned, some, swapsFor, thousands, totals, type Feel, type Item, type Run, type WarmStep } from './sessionModel';
import { FIGURE_CREDIT, hasFigure, MovementFigure } from './figure';
import { longDate } from './Record';
import { gutter, useLook } from './theme';
import { Button, Laid, Pick, rise, settle, Spoken, T, TextLink, useDeep } from './ui';
import { UrgentCare } from './Trainer';
import { dim, space } from './tokens';

const carry = (t: number) => { 'worklet'; const x = Math.min(1, Math.max(0, t)); return x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2; };

/* ---------------- time ---------------- */

export type Clock = { start: () => void; stop: () => void; read: () => number; set: (seconds: number) => void };
/** Counts only while it runs, so nothing passes during a pause. */
export function createClock(seconds = 0): Clock {
  let base = seconds, since: number | null = null;
  const read = () => base + (since === null ? 0 : (Date.now() - since) / 1000);
  return { read, start: () => { if (since === null) since = Date.now(); }, stop: () => { base = read(); since = null; }, set: (v) => { base = v; if (since !== null) since = Date.now(); } };
}
/** Whole seconds of a clock, drawn again only when they change. */
export function useSeconds(clock: Clock, running: boolean): number {
  const [now, setNow] = useState(() => Math.floor(clock.read()));
  useEffect(() => {
    const tick = () => setNow(Math.floor(clock.read()));
    tick();
    if (!running) return undefined;
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [clock, running]);
  return now;
}

/* ---------------- the line of exercises and sets ---------------- */

const PAD = 14;
export const RAIL = 48, BAR = 48, HEAD = RAIL + BAR + 4;
type Group = { x: number; w: number; d: number; steps: { x: number; w: number }[] };
/** Where every mark and set sits. The exercise on the table gets more room, so its sets open up. */
export function railPlan(run: Run, at: number, width: number): Group[] {
  const n = run.items.length, more = n > 1 ? 1.75 : 1, unit = (width - PAD * 2) / (at < 0 ? n : n - 1 + more), tight = unit < 52, d = tight ? 24 : 28;
  let x = PAD;
  return run.items.map((item, i) => {
    const w = unit * (i === at ? more : 1), pad = tight ? 3 : 6, room = w - d - pad * 2, count = item.sets.length, gap = tight && i !== at ? 2 : 4, one = Math.max(3, (room - gap * (count - 1)) / count);
    const group = { x, w, d, steps: Array.from({ length: count }, (_, k) => ({ x: x + d + pad + k * (one + gap), w: one })) };
    x += w;
    return group;
  });
}

function Step({ x, w, on, now, fresh }: { x: number; w: number; on: boolean; now: boolean; fresh: boolean }) {
  const { c, reduce, easier } = useLook(), deep = useDeep();
  const left = useSharedValue(x), wide = useSharedValue(w), fill = useSharedValue(on && !fresh ? 1 : 0), halo = useSharedValue(0);
  useEffect(() => { const t = { duration: reduce ? 0 : 420, easing: rise }; left.value = withTiming(x, t); wide.value = withTiming(w, t); }, [left, reduce, w, wide, x]);
  useEffect(() => {
    const wait = fresh && on && !reduce ? 560 : 0;
    fill.value = withDelay(wait, withTiming(on ? 1 : 0, { duration: reduce ? 0 : 160 }));
    if (wait) halo.value = withDelay(wait, withSequence(withTiming(1, { duration: 120 }), withTiming(0, { duration: 900, easing: Easing.out(Easing.quad) })));
  }, [fill, fresh, halo, on, reduce]);
  const place = useAnimatedStyle(() => ({ width: wide.value, transform: [{ translateX: left.value }] }));
  const filled = useAnimatedStyle(() => ({ opacity: fill.value }));
  const lit = useAnimatedStyle(() => ({ opacity: halo.value, transform: [{ scaleX: 1 + halo.value * 0.25 }] }));
  const light = deep ? c.glow : c.green, off = deep ? c.deepLine : easier ? c.faint : '#b9cabf';
  return (
    <Reanimated.View style={[p.step, { backgroundColor: now ? 'transparent' : off }, now && { borderWidth: dim.sessionParts.step.borderWidth, borderColor: light }, place]}>
      <Reanimated.View style={[StyleSheet.absoluteFill, p.round, { backgroundColor: light, margin: now ? -1.5 : 0 }, filled]} />
      <Reanimated.View style={[StyleSheet.absoluteFill, p.round, { backgroundColor: light, boxShadow: `0px 0px 18px 4px ${light}` }, lit]} />
    </Reanimated.View>
  );
}
function Mark({ x, d, item, index, now }: { x: number; d: number; item: Item; index: number; now: boolean }) {
  const { c, reduce, text } = useLook(), deep = useDeep(), left = useSharedValue(x), done = isDone(item) && !item.out;
  useEffect(() => { left.value = withTiming(x, { duration: reduce ? 0 : 420, easing: rise }); }, [left, reduce, x]);
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: left.value }] }));
  const full = now || done, light = deep ? c.glow : c.green, back = now ? light : done ? (deep ? c.lamp : c.wash) : 'transparent';
  const ink = now ? (deep ? c.onGlow : c.onGreen) : deep ? (done ? c.glow : c.onDeepSoft) : done ? c.green : c.soft;
  return (
    <Reanimated.View style={[p.mark, { width: d, height: d, borderRadius: d / 2, top: (RAIL - d) / 2, backgroundColor: back, borderWidth: full ? 0 : 1.5, borderColor: deep ? c.onDeepSoft : c.soft }, place]}>
      {done || item.out ? <Icon name={item.out ? 'minus' : 'check'} size="status" color={ink} /> : <T style={{ fontFamily: text('voice').fontFamily, fontSize: dim.sessionParts.mark.fontSize, lineHeight: dim.sessionParts.mark.lineHeight, color: ink }} maxFontSizeMultiplier={1}>{index + 1}</T>}
    </Reanimated.View>
  );
}
/** Larger marks are exercises, the small steps between them are sets. Any mark can be pressed to go there. */
export function Rail({ run, at, width, onJump, active, fresh, current }: { run: Run; at: number; width: number; onJump: (i: number) => void; active: boolean; /** The set that has just been logged. */ fresh: string | null; /** Whether a set is being worked on. */ current: boolean }) {
  const plan = railPlan(run, at, width);
  return (
    <View style={p.rail} accessibilityRole="tablist">
      {run.items.map((item, i) => plan[i].steps.map((s, k) => <Step key={`${item.row.key}-${k}`} x={s.x} w={s.w} on={k < item.done.length} now={current && i === at && k === item.done.length} fresh={fresh === `${item.row.key}-${k}`} />))}
      {run.items.map((item, i) => <Mark key={item.row.key} x={plan[i].x} d={plan[i].d} item={item} index={i} now={i === at} />)}
      {run.items.map((item, i) => (
        <Pressable key={`go-${item.row.key}`} testID={active ? `session-mark-${i}` : undefined} accessibilityRole="tab" accessibilityState={{ selected: i === at }} aria-selected={i === at} onPress={() => onJump(i)}
          accessibilityLabel={`Exercise ${i + 1}, ${item.row.move.name}. ${item.out ? 'Left out today' : `${item.done.length} of ${item.sets.length} sets done`}`} style={[p.go, { left: plan[i].x - 4, width: plan[i].w }]} />
      ))}
    </View>
  );
}

/* ---------------- light ---------------- */

export function LampLight({ id }: { id: string }) {
  const { c, easier } = useLook();
  if (easier) return null;
  return <Svg width="100%" height="100%"><Defs><RadialGradient id={id} cx="82%" cy="6%" rx="95%" ry="62%"><Stop offset="0" stopColor={c.lamp} stopOpacity={0.95} /><Stop offset="0.5" stopColor={c.lamp} stopOpacity={0.3} /><Stop offset="1" stopColor={c.lamp} stopOpacity={0} /></RadialGradient></Defs><Rect width="100%" height="100%" fill={`url(#${id})`} /></Svg>;
}

/** Light standing in the deep side like water in a glass. `level` 1 fills the screen, 0 leaves it at the foot. Its edge stays faint, because it passes behind words. */
export function LightLevel({ level, height, low, breathe }: { level: SharedValue<number>; height: number; /** How far from the foot it rests at 0. */ low: number; breathe: boolean }) {
  const { c, easier, reduce } = useLook(), air = useSharedValue(1);
  useEffect(() => {
    if (breathe && !reduce) air.value = withRepeat(withSequence(withTiming(0.72, { duration: 4200, easing: Easing.inOut(Easing.sin) }), withTiming(1, { duration: 3400, easing: Easing.inOut(Easing.sin) })), -1);
    else { cancelAnimation(air); air.value = withTiming(1, { duration: reduce ? 0 : 300 }); }
    return () => cancelAnimation(air);
  }, [air, breathe, reduce]);
  const tall = height * 1.3, edge = height * 0.16;
  const stand = useAnimatedStyle(() => ({ transform: [{ translateY: -edge * 1.6 + (1 - level.value) * (height - low + edge * 0.7) }] }));
  const glow = useAnimatedStyle(() => ({ opacity: air.value }));
  return (
    <Reanimated.View pointerEvents="none" style={[p.level, { height: tall }, stand]}>
      {easier ? <View style={{ flex: 1, marginTop: edge, backgroundColor: c.deepLift, borderTopWidth: dim.sessionParts.lightLevel.borderTopWidth, borderTopColor: dim.sessionParts.lightLevel.borderTopColor }} /> : (
        <>
          <Svg width="100%" height="100%"><Defs><LinearGradient id="stand" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.pool} stopOpacity={0} /><Stop offset="0.122" stopColor={c.pool} stopOpacity={0.35} /><Stop offset="0.124" stopColor={c.pool} stopOpacity={0.92} /><Stop offset="0.6" stopColor={c.pool} stopOpacity={0.92} /><Stop offset="1" stopColor={c.poolFoot} stopOpacity={0.92} />
          </LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#stand)" /></Svg>
          <Reanimated.View style={[p.horizon, { top: tall * 0.123 - edge, height: edge * 2 }, glow]}>
            <Svg width="100%" height="100%"><Defs>
              <RadialGradient id="horizon" cx="50%" cy="50%" rx="62%" ry="50%"><Stop offset="0" stopColor={c.poolEdge} stopOpacity={0.5} /><Stop offset="0.5" stopColor={c.poolEdge} stopOpacity={0.2} /><Stop offset="1" stopColor={c.poolEdge} stopOpacity={0} /></RadialGradient>
              <LinearGradient id="line" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={c.poolEdge} stopOpacity={0} /><Stop offset="0.5" stopColor={c.poolEdge} stopOpacity={0.9} /><Stop offset="1" stopColor={c.poolEdge} stopOpacity={0} /></LinearGradient>
            </Defs><Rect width="100%" height="100%" fill="url(#horizon)" /><Rect x="0" y={edge - 0.75} width="100%" height={1.5} fill="url(#line)" /></Svg>
          </Reanimated.View>
        </>
      )}
    </Reanimated.View>
  );
}

export type Rect4 = { x: number; y: number; w: number; h: number };
/** The green button closes into a line of light, passes faintly behind the words and lights up the set's own step. */
export function Flight({ from, to, onDone }: { from: Rect4; to: Rect4; onDone: () => void }) {
  const { c } = useLook(), thin = useSharedValue(0), t = useSharedValue(0), lit = useSharedValue(1), end = useRef(onDone); end.current = onDone;
  useEffect(() => {
    thin.value = withTiming(1, { duration: 130, easing: rise });
    t.value = withDelay(40, withTiming(1, { duration: 560, easing: carry }));
    lit.value = withSequence(withTiming(0.28, { duration: 130 }), withDelay(330, withTiming(1, { duration: 130 })));
    const id = setTimeout(() => end.current(), 760);
    return () => clearTimeout(id);
  }, [lit, t, thin]);
  const bar = useAnimatedStyle(() => {
    const h = from.h + (3 - from.h) * thin.value + (to.h - 3) * t.value, w = from.w + (to.w - from.w) * t.value;
    return { width: w, height: h, borderRadius: h / 2, opacity: lit.value, transform: [{ translateX: from.x + (to.x - from.x) * t.value }, { translateY: from.y + from.h / 2 + (to.y + to.h / 2 - from.y - from.h / 2) * t.value - h / 2 }] };
  });
  return <Reanimated.View testID="session-flight" pointerEvents="none" style={[p.flight, { backgroundColor: c.glow, boxShadow: `0px 0px 22px 2px ${c.glow}66` }, bar]} />;
}

/* ---------------- changing a number ---------------- */

/** The number moves a little in the direction it changed. */
function Rolling({ value, children }: { value: number; children: ReactNode }) {
  const { reduce } = useLook(), was = useRef(value), y = useSharedValue(0);
  useEffect(() => { if (was.current === value) return; const up = value > was.current; was.current = value; if (reduce) return; y.value = up ? 9 : -9; y.value = withTiming(0, { duration: 220, easing: rise }); }, [reduce, value, y]);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }], opacity: 1 - Math.abs(y.value) / 14 }));
  return <Reanimated.View style={moved}>{children}</Reanimated.View>;
}
export function BigStepper({ value, unit, spoken, what, onStep, testID }: { value: number; unit: string; spoken?: string; what: string; onStep: (by: 1 | -1) => void; testID: string }) {
  const { c, short, large, width } = useLook(), narrow = width < 375 && { width: dim.sessionParts.bigStepper.width, height: dim.sessionParts.bigStepper.height };
  const button = (by: 1 | -1) => (
    <Pressable testID={`${testID}-${by > 0 ? 'more' : 'less'}`} accessibilityRole="button" accessibilityLabel={`${by > 0 ? 'More' : 'Less'} ${what}`} onPress={() => onStep(by)} hitSlop={4}
      style={({ pressed }) => [p.stepButton, narrow, { backgroundColor: c.wash, transform: [{ scale: pressed ? 0.92 : 1 }] }]}><Icon name={by > 0 ? 'plus' : 'minus'} size="standard" color={c.green} /></Pressable>
  );
  return (
    <View style={p.bigStepper}>
      {button(-1)}
      <View style={[p.bigValue, narrow && { minWidth: dim.sessionParts.bigStepper.minWidth }]} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${value} ${spoken ?? unit}`}>
        <Rolling value={value}><T role="question" style={[p.center, p.tabular, short && { fontSize: dim.sessionParts.bigStepper.fontSize, lineHeight: dim.sessionParts.bigStepper.lineHeight }]} maxFontSizeMultiplier={1.3}>{value}</T></Rolling>
        <T role="label" tone="soft" style={[p.center, large && { fontSize: dim.sessionParts.bigStepper.wordSize, lineHeight: dim.sessionParts.bigStepper.wordLine }]} maxFontSizeMultiplier={1.4}>{unit}</T>
      </View>
      {button(1)}
    </View>
  );
}

/** One plain answer on the deep side. The chosen one fills, so it reads whatever light stands behind it. */
export function FeelRow({ title, brief: small, selected, onPress, testID }: { title: string; /** A shorter label, for three beside each other. */ brief?: string; selected: boolean; onPress: () => void; testID: string }) {
  const { c, reduce } = useLook(), on = useSharedValue(selected ? 1 : 0);
  useEffect(() => { on.value = withTiming(selected ? 1 : 0, { duration: reduce ? 0 : 240, easing: rise }); }, [on, reduce, selected]);
  const back = useAnimatedStyle(() => ({ opacity: on.value })), dot = useAnimatedStyle(() => ({ transform: [{ scale: on.value }] }));
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: selected }} aria-checked={selected} accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [p.feelRow, small ? [p.feelSmall, { borderColor: c.onDeepSoft }] : null, { opacity: pressed ? 0.75 : 1 }]}>
      <Reanimated.View style={[StyleSheet.absoluteFill, p.feelBack, { backgroundColor: c.deep, borderColor: c.deepLine }, back]} />
      {small ? null : <View style={[p.feelRing, { borderColor: selected ? c.glow : c.onDeepSoft }]}><Reanimated.View style={[p.feelDot, { backgroundColor: c.glow }, dot]} /></View>}
      <T role={small ? 'label' : 'answer'} tone={small && selected ? 'glow' : 'ink'} style={small ? p.center : p.fill}>{small ?? title}</T>
    </Pressable>
  );
}

/** Says what just changed, where it changed, with Undo beside it. */
export function Changed({ text, onUndo, testID }: { text: string; onUndo?: () => void; testID: string }) {
  const { c, reduce, large } = useLook(), deep = useDeep(), at = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { at.value = reduce ? 1 : 0; at.value = withTiming(1, { duration: reduce ? 0 : 320, easing: rise }); }, [at, reduce, text]);
  const come = useAnimatedStyle(() => ({ opacity: 0.3 + at.value * 0.7, transform: [{ translateY: (1 - at.value) * 8 }] }));
  return (
    <Reanimated.View testID={testID} style={[p.changed, large && { paddingLeft: space.s12, paddingRight: 0, gap: space.s2 }, { backgroundColor: deep ? c.deep : c.wash }, deep && { borderWidth: dim.sessionParts.changed.borderWidth, borderColor: c.deepLine }, come]}>
      <T role="label" style={p.fill} accessibilityLiveRegion="polite">{text}</T>
      {onUndo ? <Pressable testID={`${testID}-undo`} accessibilityRole="button" accessibilityLabel={`Undo: ${text}`} onPress={onUndo} style={[p.undo, large && { paddingHorizontal: space.s10 }]}><Icon name="undo-2" size="inline" color={deep ? c.glow : c.green} /><T role="strong" tone="green">Undo</T></Pressable> : null}
    </Reanimated.View>
  );
}

/* ---------------- sheets ---------------- */

/** What a sheet may do to the session. `hold` stops every clock for as long as the sheet is open. */
export type Act = {
  hold: () => () => void; run: () => Run; at: () => number; unit: Unit; pause: () => void; end: () => void; jump: (i: number | 'warmup') => void;
  leaveOut: (why: string) => void; swap: (id: string) => void; easier: () => void; harder: () => void; shorten: () => void; open: (id: SheetId) => void; close: () => void;
};
export type SheetId = 'leave' | 'hurts' | 'unwell' | 'wrong' | 'coach' | 'list' | 'swap';
export const SHEET_TITLE: Record<SheetId, string> = { leave: 'Leave the session?', hurts: 'Something hurts', unwell: 'Not feeling well', wrong: 'What isn’t working?', coach: 'Ask the coach', list: 'This session', swap: 'Swap this exercise' };

export function Choice({ icon, title, detail, onPress, testID, tone }: { icon?: IconName; title: string; detail?: string; onPress: () => void; testID: string; tone?: 'wash' }) {
  const { c } = useLook(), deep = useDeep();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={detail ? `${title}. ${detail}` : title} onPress={onPress} style={({ pressed }) => [p.choice, tone && { backgroundColor: c.wash, paddingHorizontal: space.s16, marginHorizontal: 0 }, { opacity: pressed ? 0.65 : 1 }]}>
      {icon ? <Icon name={icon} size="standard" color={c.green} /> : null}
      <View style={p.fill}><T role="answer">{title}</T>{detail ? <T role="detail" tone="soft">{detail}</T> : null}</View>
      <Icon name="chevron-right" size="inline" color={deep ? c.glow : c.soft} />
    </Pressable>
  );
}

export function SheetBody({ id, act }: { id: SheetId; act: Act }) {
  const { hold } = act;
  useEffect(() => hold(), [hold]);
  if (id === 'leave') return (
    <>
      <T role="body" tone="soft">The clock is waiting while you decide.</T>
      <View>
        <Choice testID="leave-pause" icon="pause" title="Pause and come back" detail="Your place and your sets are kept" onPress={act.pause} />
        <Choice testID="leave-hurts" icon="triangle-alert" title="Something hurts" onPress={() => act.open('hurts')} />
        <Choice testID="leave-wrong" icon="repeat" title="This isn’t working for me" detail="Too much, too little, or the wrong exercise" onPress={() => act.open('wrong')} />
        <Choice testID="leave-coach" icon="message-square-text" title="Ask the coach" onPress={() => act.open('coach')} />
        <Choice testID="leave-end" icon="flag" title="End here" detail="What you’ve done still counts" onPress={act.end} />
      </View>
      <Button testID="leave-stay" label="Carry on" onPress={act.close} />
    </>
  );
  if (id === 'hurts') return <Hurts act={act} />;
  if (id === 'unwell') return (
    <>
      <T role="voice">Then stop for today. Sit down, and give it a few minutes.</T>
      <UrgentCare />
      <Button testID="unwell-end" label="End the session here" onPress={act.end} />
      <Button testID="unwell-pause" kind="quiet" label="Rest first, then decide" onPress={act.pause} />
    </>
  );
  if (id === 'wrong') return (
    <>
      <T role="body" tone="soft">Tell us which, and the rest of the session changes now. You can undo it.</T>
      <View>
        <Choice testID="wrong-hard" title="It’s too much" detail="Every set still to come gets a step lighter" onPress={act.easier} />
        <Choice testID="wrong-easy" title="It’s too little" detail="Every set still to come goes up a step" onPress={act.harder} />
        <Choice testID="wrong-time" title="I’m short of time" detail="One set of each exercise that’s left" onPress={act.shorten} />
        <Choice testID="wrong-swap" title="I’d like another exercise" detail="One that does the same job" onPress={() => act.open('swap')} />
        <Choice testID="wrong-skip" title="Leave this one out today" onPress={() => act.leaveOut('')} />
      </View>
    </>
  );
  if (id === 'swap') return <Swap act={act} />;
  if (id === 'coach') return <Coach />;
  return <List act={act} />;
}

function Swap({ act }: { act: Act }) {
  const f = useFlow(), item = act.run().items[act.at()], options = swapsFor(item, f.a);
  return (
    <>
      <T role="body" tone="soft">{options.length ? `These do the same job as ${lowerName(item.row.move)}, with what you have. The change is for today.` : `Nothing else does this job with what you have. You can leave ${lowerName(item.row.move)} out today.`}</T>
      {options.map((m) => <Choice key={m.id} tone="wash" testID={`session-swap-${m.id}`} title={m.name} detail={m.does} onPress={() => act.swap(m.id)} />)}
      <Button testID="swap-out" kind={options.length ? 'quiet' : 'main'} label="Leave it out today" onPress={() => act.leaveOut('')} />
    </>
  );
}

function Hurts({ act }: { act: Act }) {
  const f = useFlow(), [area, setArea] = useState<Area | null>(null), item = act.run().items[act.at()], name = lowerName(item.row.move);
  const noun = AREAS.find((x) => x.id === area)?.noun, options = area ? swapsFor(item, f.a, area) : [];
  return (
    <>
      <T role="voice">{`Stop ${name} for now. Where is it?`}</T>
      <View style={p.areas} accessibilityRole="radiogroup">{AREAS.filter((x) => x.id !== 'balance').map((x) => <Pick key={x.id} testID={`hurts-${x.id}`} label={x.label} selected={area === x.id} onPress={() => setArea(x.id)} />)}</View>
      {area ? (
        <View style={p.hurts} accessibilityLiveRegion="polite">
          <T role="body">{`Muscles working hard is normal. Sharp pain, or pain that’s getting worse, isn’t. If your ${noun} feels like that, leave this out and have it looked at before you train it.`}</T>
          {options.length ? <T role="strong">Otherwise, this does the same job with less asked of it:</T> : null}
          {options.map((m) => <Choice key={m.id} tone="wash" testID={`session-swap-${m.id}`} title={m.name} detail={m.does} onPress={() => act.swap(m.id)} />)}
          {options.length ? null : <T role="body" tone="soft">Nothing else does this job without loading it, so we’d leave it out.</T>}
          <Button testID="hurts-out" kind={options.length ? 'second' : 'main'} label={`Leave ${name} out today`} onPress={() => act.leaveOut(noun ? `, for your ${noun}` : '')} />
        </View>
      ) : null}
      <TextLink testID="hurts-urgent" icon="info" label="When to get urgent care" onPress={() => f.open({ title: 'Get help now', testID: 'consult-urgent-sheet', body: <Held act={act}><UrgentCare /></Held> })} />
      <Button testID="hurts-end" kind="quiet" label="End the session here" onPress={act.end} />
    </>
  );
}
function Held({ act, children }: { act: Act; children: ReactNode }) {
  const { hold } = act;
  useEffect(() => hold(), [hold]);
  return <>{children}</>;
}

function Coach() {
  const { c } = useLook(), [text, setText] = useState(''), [focus, setFocus] = useState(false), [asked, setAsked] = useState<{ ask: string; reply: string } | null>(null);
  const send = () => {
    const ask = text.trim(); if (!ask) return;
    const found = COACH.find((x) => x.words.test(ask));
    setAsked({ ask, reply: found ? found.reply : 'In the full app the coach answers this with your session in view. This is a preview, so your question wasn’t sent anywhere.' }); setText('');
  };
  return (
    <>
      {asked ? <View style={p.reply} accessibilityLiveRegion="polite" testID="coach-reply"><T role="label" tone="green">{asked.ask}</T><T role="voice">{asked.reply}</T></View> : <T role="body" tone="soft">Pick one, or write your own. The clock is waiting.</T>}
      <View style={p.areas}>{COACH.filter((x) => x.ask !== asked?.ask).map((x) => <Pick key={x.id} testID={`coach-${x.id}`} label={x.ask} selected={false} onPress={() => setAsked({ ask: x.ask, reply: x.reply })} />)}</View>
      <View style={[p.ask, { borderColor: focus ? c.green : c.soft, borderWidth: focus ? 2.5 : 1.5, backgroundColor: c.raised }]}>
        <TextInput testID="coach-text" value={text} onChangeText={setText}  onSubmitEditing={send} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} placeholder="Your question" placeholderTextColor={c.soft} accessibilityLabel="Your question for the coach" style={[p.askText, { color: c.ink }]} />
        <Pressable testID="coach-send" accessibilityRole="button" accessibilityLabel="Ask" accessibilityState={{ disabled: !text.trim() }} aria-disabled={!text.trim()} disabled={!text.trim()} onPress={send} style={[p.send, { backgroundColor: text.trim() ? c.green : c.faint }]}><Icon name="arrow-right" size="inline" color={text.trim() ? c.onGreen : c.soft} /></Pressable>
      </View>
      <T role="detail" tone="soft">There’s no person at the other end, and the coach can’t judge pain or symptoms.</T>
    </>
  );
}

function List({ act }: { act: Act }) {
  const { c } = useLook(), run = act.run(), at = act.at();
  return (
    <View>
      <Choice testID="list-warmup" title="Warm-up" detail={run.stage === 'warmup' ? 'You’re here' : 'Go back to it'} onPress={() => act.jump('warmup')} />
      {run.items.map((item, i) => {
        const here = i === at && run.stage !== 'warmup';
        return (
          <View key={item.row.key} style={here && [p.here, { backgroundColor: c.wash }]}>
            <Choice testID={`list-${i}`} title={`${i + 1}. ${item.row.move.name}`} onPress={() => act.jump(i)}
              detail={item.out ? 'Left out today. Open to put it back' : item.done.length ? `${item.done.map((s) => brief(s, item.row.move, act.unit)).join(', ')}${isDone(item) ? '' : `, ${item.sets.length - item.done.length} to go`}` : `${item.sets.length} sets of ${brief(planned(item), item.row.move, act.unit)}${item.sets[0].weight === null ? `, ${weightWords(null, item.row.move, act.unit)}` : ''}`} />
          </View>
        );
      })}
      <T role="detail" tone="soft" style={p.credit}>{`The figure: ${FIGURE_CREDIT}`}</T>
    </View>
  );
}

/* ---------------- the warm-up ---------------- */

const startsAt = (steps: readonly WarmStep[], i: number) => steps.slice(0, i).reduce((n, x) => n + x.seconds, 0);
const whole = (steps: readonly WarmStep[]) => startsAt(steps, steps.length);
const stepAt = (steps: readonly WarmStep[], now: number) => { let i = 0; while (i < steps.length - 1 && now >= startsAt(steps, i + 1)) i += 1; return i; };

export function Warmup({ steps, clock, running, started, look, room }: { steps: readonly WarmStep[]; clock: Clock; running: boolean; started: boolean; look: 'a' | 'b' | 'c' | 'd'; /** Height between the header and the deep side, 0 until it is known. */ room: number }) {
  const { c, reduce, height, large, width } = useLook(), [, redraw] = useState(0), now = useSeconds(clock, running), at = stepAt(steps, now), total = whole(steps), left = Math.max(0, total - now);
  useEffect(() => { if (running && left > 0) clock.start(); else clock.stop(); return () => clock.stop(); }, [clock, left, running]);
  // The figure takes the height that is left before the start, and keeps it when the deep side gets smaller.
  const kept = useRef({ height: 0, room: 0 });
  if (room > 0 && (!started || kept.current.height !== height)) kept.current = { height, room };
  const beside = !large && kept.current.room < 470, tall = beside ? 132 : large ? 170 : Math.min(230, kept.current.room - 350);
  return (
    <ScrollView testID="session-scroll" style={p.fill} contentContainerStyle={p.warm} showsVerticalScrollIndicator={false}>
      <View style={p.warmHead}>
        <View style={p.fill}><T role="question" accessibilityRole="header">Warm-up</T><T role="strong" tone="green">{large ? `${total / 60} minutes` : `${total / 60} minutes, ${width < 375 ? 'to begin' : 'before the first exercise'}`}</T></View>
        <T role="question" testID="warmup-left" style={p.tabular} accessibilityLabel={`${left} seconds of warm-up left`}>{clockWords(left)}</T>
      </View>
      <View style={[p.warmList, height >= 700 && !large && p.warmRoomy]}>
        {steps.map((x, i) => {
          const from = startsAt(steps, i), share = Math.min(1, Math.max(0, (now - from) / x.seconds)), here = i === at;
          return (
            <Pressable key={x.id} testID={`warmup-${x.id}`} accessibilityRole="button" accessibilityState={{ selected: here }} accessibilityLabel={`${here ? 'Now: ' : ''}${x.name}, ${x.seconds} seconds. ${x.text}`} onPress={() => { clock.set(from); redraw((n) => n + 1); }} style={p.warmRow}>
              <View style={p.warmLine}><T role={here ? 'heading' : 'voice'} tone={here ? 'ink' : 'soft'} style={p.fill}>{x.name}</T>{share >= 1 ? <Icon name="check" size="inline" color={c.green} /> : <T role="label" tone="soft" style={p.tabular}>{clockWords(x.seconds - Math.max(0, Math.min(x.seconds, now - from)))}</T>}</View>
              <View style={[p.track, { backgroundColor: c.faint }]}><Filling share={share} smooth={running && here} /></View>
              {here && x.figure && hasFigure(x.figure) && room > 0 ? (
                <View style={beside ? p.warmBeside : undefined}>
                  <T role={beside && width < 350 ? 'detail' : 'body'} tone="soft" style={beside ? p.warmText : undefined}>{x.text}</T>
                  <View style={beside ? p.warmFigure : p.warmUnder}><MovementFigure move={x.figure} bodyweight look={look} height={tall} tone="light" reduceMotion={reduce || !started} accessibilityLabel={`${x.name}, shown by a person`} /></View>
                </View>
              ) : here ? <T role={height >= 700 && !large ? 'voice' : 'body'} tone="soft">{x.text}</T> : null}
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}
function Filling({ share, smooth }: { share: number; smooth: boolean }) {
  const { c, reduce } = useLook(), v = useSharedValue(share);
  useEffect(() => { v.value = withTiming(share, { duration: reduce ? 0 : smooth ? 1000 : 260, easing: smooth ? Easing.linear : settle }); }, [reduce, share, smooth, v]);
  const fill = useAnimatedStyle(() => ({ width: `${v.value * 100}%` }));
  return <Reanimated.View style={[p.trackFill, { backgroundColor: c.green }, fill]} />;
}
export function WarmupPanel({ steps, clock, started, running, next, onStart, onDone }: { steps: readonly WarmStep[]; clock: Clock; started: boolean; running: boolean; next: string; onStart: () => void; onDone: () => void }) {
  const { short, large } = useLook(), now = useSeconds(clock, running), over = now >= whole(steps), at = stepAt(steps, now), following = steps[at + 1];
  return (
    <>
      <View style={[p.warmNote, (short || large) && { minHeight: 0 }]} accessibilityLiveRegion="polite">
        {large && short ? null : <T role="label" tone="glow">{!started ? 'Before you begin' : over ? 'That’s the warm-up' : 'Warming up'}</T>}
        <T role="note">{!started ? `${short || large ? '' : 'A few easy minutes first. '}The clock starts when you do.` : over ? `You’re ready. We begin with ${next}.` : large ? 'Easy enough to talk.' : following ? `Easy enough to talk. After this, ${following.name.charAt(0).toLowerCase()}${following.name.slice(1)}.` : `Easy enough to talk. After this, ${next}.`}</T>
      </View>
      {started ? <Button testID="warmup-done" hint={large ? `Goes to ${next}` : undefined} label={large ? 'First exercise' : `Go to ${next}`} onPress={onDone} /> : <><Button testID="warmup-start" label={large ? 'Start' : 'Start the warm-up'} onPress={onStart} /><Button testID="warmup-skip" kind="quiet" hint={`Goes to ${next}`} label={large ? 'Skip it' : `Skip to ${next}`} onPress={onDone} /></>}
    </>
  );
}

/* ---------------- the end ---------------- */

const DRAW = 130;
/** One set as a line of light, as long as the set was, drawn in its turn. */
function SetLight({ order, share, label }: { order: number; share: number; label: string }) {
  const { c, reduce } = useLook(), v = useSharedValue(reduce ? 1 : 0), halo = useSharedValue(0);
  useEffect(() => {
    if (reduce) { v.value = 1; return; }
    v.value = withDelay(350 + order * DRAW, withTiming(1, { duration: 460, easing: rise }));
    halo.value = withDelay(350 + order * DRAW, withSequence(withTiming(1, { duration: 300 }), withTiming(0.22, { duration: 1200 })));
  }, [halo, order, reduce, v]);
  const drawn = useAnimatedStyle(() => ({ width: `${v.value * 100}%` })), lit = useAnimatedStyle(() => ({ opacity: halo.value }));
  return (
    <View style={[p.lightCell, { flex: share, backgroundColor: c.deepLine }]} accessible accessibilityLabel={label}>
      <Reanimated.View style={[p.light, { backgroundColor: c.glow }, drawn]}><Reanimated.View style={[StyleSheet.absoluteFill, p.round, { boxShadow: `0px 0px 16px 3px ${c.glow}` }, lit]} /></Reanimated.View>
    </View>
  );
}
/** Counts the sets up, each as its own line of light begins to draw. */
function useCounting(to: number): number {
  const { reduce } = useLook(), [now, setNow] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce) { setNow(to); return undefined; }
    const began = Date.now(), id = setInterval(() => { const n = Math.min(to, Math.max(0, Math.floor((Date.now() - began - 350) / DRAW) + 1)); setNow(n); if (n >= to) clearInterval(id); }, 32);
    return () => clearInterval(id);
  }, [reduce, to]);
  return now;
}

export function Finish({ run, seconds, level, top, bottom, onHistory, onPlan, onLast }: { run: Run; seconds: number; level: SharedValue<number>; top: number; bottom: number; onHistory: () => void; onPlan: () => void; onLast: () => void }) {
  const f = useFlow(), { reduce, height, large } = useLook(), sum = totals(run), done = run.items.filter((x) => x.done.length), all = run.items.every(isDone), minutes = some(Math.max(1, Math.round(seconds / 60)), 'minute');
  const time = sum.sets * DRAW + 460, big = useCounting(sum.sets);
  // The light spent in the rests comes back as the sets are drawn.
  useEffect(() => { if (reduce) { level.value = 1; return; } level.value = 0; level.value = withDelay(350, withTiming(1, { duration: time + 500, easing: Easing.inOut(Easing.quad) })); }, [level, reduce, time]);
  let order = 0;
  const toPlan = <Button testID="finish-plan" kind="quiet" label="Back to the plan" onPress={onPlan} />;
  const size = Math.round((height < 700 ? 58 : 84) * (large ? 1.1 : 1)), scrolls = large && height < 760, want = wantOf(f.a), sign = signOf(f.a);
  return (
    <>
      <ScrollView testID="finish-scroll" style={p.fill} contentContainerStyle={[p.finish, { paddingTop: top + (height < 700 ? 18 : 34) }]} showsVerticalScrollIndicator={false}>
        <T role="question" accessibilityRole="header">{all ? 'Your first session is done.' : 'That’s enough for today.'}</T>
        <View style={p.lights}>
          {done.map((item) => {
            const most = Math.max(...item.done.map((s) => s.reps), 1);
            return (
              <View key={item.row.key} style={p.lightRow}>
                <T role="detail" tone="soft" numberOfLines={2} style={[p.lightName, large && { fontSize: dim.sessionParts.finish.fontSize, lineHeight: dim.sessionParts.finish.lineHeight }]}>{item.row.move.name}</T>
                <View style={p.lightSets}>{item.done.map((s, k) => { const mine = order; order += 1; return <SetLight key={k} order={mine} share={s.reps / most} label={`Set ${k + 1}, ${brief(s, item.row.move, f.a.unit)}`} />; })}</View>
              </View>
            );
          })}
        </View>
        <View accessible accessibilityLabel={`${some(sum.sets, 'set')}, in ${minutes}`} style={p.sum}>
          <T role="display" testID="finish-total" maxFontSizeMultiplier={1.15} style={[p.tabular, { fontSize: size, lineHeight: Math.round(size * 1.1), letterSpacing: dim.sessionParts.finish.letterSpacing }]}>{big}</T>
          <T role="heading">{sum.sets === 1 ? 'set' : 'sets'}</T><T role="body" tone="soft">{`in ${minutes}`}</T>
        </View>
        <Spoken order={2}><T role="voice">{`You came to ${want.phrase}. This was the first piece of work toward it, and in a few weeks we’ll ask whether ${sign.phrase}.`}</T></Spoken>
        <Spoken order={4}><T role="body" tone="soft">You may feel a little sore over the next day or two, or not at all. Either is fine. Sharp or worsening pain is different: stop, and tell us. This is our own judgment, not a study.</T></Spoken>
        {all ? null : <TextLink testID="finish-last" icon="arrow-left" label="Go back to the session" onPress={onLast} />}
        {scrolls ? toPlan : null}
      </ScrollView>
      <View style={[p.foot, { paddingBottom: bottom + 14 }]}><Button testID="finish-history" label="See it in your history" onPress={onHistory} />{scrolls ? null : toPlan}</View>
    </>
  );
}

export function History({ run, seconds, top, onBack, onPlan, onFeel }: { run: Run; seconds: number; top: number; onBack: () => void; onPlan: () => void; /** How the last set of an exercise felt, when the session ended before it could be asked. */ onFeel: (i: number, feel: Feel) => void }) {
  const f = useFlow(), { c, large } = useLook(), [open] = useState(() => run.items.map((x) => x.done.length > 0 && !x.feels[x.feels.length - 1])), sum = totals(run), [note, setNote] = useState(''), minutes = Math.max(1, Math.round(seconds / 60)), figures = [{ n: `${minutes}`, word: minutes === 1 ? 'minute' : 'minutes' }, { n: `${sum.sets}`, word: sum.sets === 1 ? 'set' : 'sets' }, sum.lifted ? { n: thousands(sum.lifted), word: `${f.a.unit} lifted` } : { n: `${sum.reps}`, word: 'repetitions' }];
  return (
    <>
      <View style={[p.historyBar, { paddingTop: top + 4 }]}><Pressable testID="history-back" accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={p.back}><Icon name="arrow-left" size="standard" color={c.ink} /></Pressable><T role="label" accessibilityRole="header">History</T><View style={p.back} /></View>
      <ScrollView testID="history-scroll" style={p.fill} contentContainerStyle={p.history} showsVerticalScrollIndicator={false}>
        <Laid><T role="question" accessibilityRole="header">{longDate(new Date())}</T><T role="strong" tone="green">{`${buildSession('A', f.a).name}. Your first session`}</T></Laid>
        <Laid order={1} style={p.figures}>{figures.map((x) => <View key={x.word} accessible accessibilityLabel={`${x.n} ${x.word}`}><T role="question" style={p.tabular}>{x.n}</T><T role="label" tone="soft">{x.word}</T></View>)}</Laid>
        {run.items.map((item, i) => {
          const { move } = item.row, last = item.feels[item.feels.length - 1];
          if (!item.done.length && !item.out) return null;
          return (
            <Laid key={item.row.key} order={i + 2} style={p.entry}>
              <T role="voice">{move.name}</T>
              {item.done.length ? <View style={p.entrySets}>{item.done.map((s, k) => <View key={k} style={[p.entrySet, { backgroundColor: c.wash }]}><T role="strong">{brief(s, move, f.a.unit)}</T></View>)}</View> : null}
              <T role="detail" tone="soft">{item.out && !item.done.length ? 'Left out today.' : endWords(item)}</T>
              {open[i] ? <View accessibilityRole="radiogroup" style={[p.entryFeel, large && { flexDirection: 'column', alignItems: 'stretch' }]}>{feelsFor(move).map((x) => <Pick key={x.id} testID={`history-feel-${i}-${x.id}`} label={x.brief} spoken={x.title} selected={last === x.id} onPress={() => onFeel(i, x.id)} />)}</View> : null}
            </Laid>
          );
        })}
        <TextInput testID="history-note" value={note} onChangeText={setNote} placeholder="A note for next time" placeholderTextColor={c.soft} accessibilityLabel="A note for next time, optional" multiline style={[p.noteField, { color: c.ink, borderColor: c.soft, backgroundColor: c.raised }]} />
        <T role="detail" tone="soft">{`${sum.lifted ? 'Total lifted counts both hands. ' : ''}This is a preview, so nothing is saved.`}</T>
      </ScrollView>
      <View style={[p.foot, { paddingBottom: f.bottom + 14 }]}><Button testID="history-plan" label="Back to the plan" onPress={onPlan} /></View>
    </>
  );
}

const p = StyleSheet.create({
  fill: { flex: 1 }, center: { textAlign: 'center' }, tabular: { fontVariant: ['tabular-nums'] }, round: { borderRadius: dim.sessionParts.round.borderRadius },
  rail: { height: RAIL }, step: { position: 'absolute', left: 0, top: RAIL / 2 - 3, height: dim.sessionParts.step.height, borderRadius: dim.sessionParts.step.borderRadius }, mark: { position: 'absolute', left: 0, alignItems: 'center', justifyContent: 'center' }, go: { position: 'absolute', top: 0, height: RAIL },
  level: { position: 'absolute', left: 0, right: 0, top: 0 }, horizon: { position: 'absolute', left: 0, right: 0 },
  flight: { position: 'absolute', left: 0, top: 0 },
  credit: { marginTop: space.s16 }, bigStepper: { flexDirection: 'row', alignItems: 'center' }, stepButton: { width: dim.sessionParts.stepButton.width, height: dim.sessionParts.stepButton.height, borderRadius: dim.sessionParts.stepButton.borderRadius, alignItems: 'center', justifyContent: 'center' }, bigValue: { minWidth: dim.sessionParts.bigValue.minWidth, alignItems: 'center' },
  changed: { flexDirection: 'row', alignItems: 'center', gap: space.s8, borderRadius: dim.sessionParts.changed.borderRadius, paddingLeft: space.s16, paddingRight: space.s4, paddingVertical: space.s2, minHeight: dim.sessionParts.changed.minHeight }, undo: { minHeight: dim.sessionParts.undo.minHeight, flexDirection: 'row', alignItems: 'center', gap: space.s6, paddingHorizontal: space.s12 },
  feelSmall: { flex: 1, borderWidth: dim.sessionParts.feelSmall.borderWidth, borderRadius: dim.sessionParts.feelSmall.borderRadius, minHeight: dim.sessionParts.feelSmall.minHeight, justifyContent: 'center', paddingHorizontal: space.s6 }, feelRow: { minHeight: dim.sessionParts.feelRow.minHeight, flexDirection: 'row', alignItems: 'center', gap: space.s14, paddingVertical: space.s8, paddingHorizontal: space.s14 }, feelBack: { borderRadius: dim.sessionParts.feelBack.borderRadius, borderWidth: dim.sessionParts.feelBack.borderWidth }, feelRing: { width: dim.sessionParts.feelRing.width, height: dim.sessionParts.feelRing.height, borderRadius: dim.sessionParts.feelRing.borderRadius, borderWidth: dim.sessionParts.feelRing.borderWidth, alignItems: 'center', justifyContent: 'center' }, feelDot: { width: dim.sessionParts.feelDot.width, height: dim.sessionParts.feelDot.height, borderRadius: dim.sessionParts.feelDot.borderRadius },
  choice: { minHeight: dim.sessionParts.choice.minHeight, flexDirection: 'row', alignItems: 'center', gap: space.s14, paddingVertical: space.s8, borderRadius: dim.sessionParts.choice.borderRadius }, here: { borderRadius: dim.sessionParts.here.borderRadius, marginHorizontal: dim.sessionParts.here.marginHorizontal, paddingHorizontal: space.s14 },
  areas: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, hurts: { gap: space.s12 }, reply: { gap: space.s6 },
  ask: { flexDirection: 'row', alignItems: 'center', borderWidth: dim.sessionParts.ask.borderWidth, borderRadius: dim.sessionParts.ask.borderRadius, paddingLeft: space.s18, paddingRight: dim.sessionParts.ask.paddingRight, minHeight: dim.sessionParts.ask.minHeight }, askText: { flex: 1, minHeight: dim.sessionParts.askText.minHeight, fontFamily: dim.sessionParts.askText.fontFamily, fontSize: dim.sessionParts.askText.fontSize, ...({ outlineStyle: 'none' } as object) }, send: { width: dim.sessionParts.send.width, height: dim.sessionParts.send.height, borderRadius: dim.sessionParts.send.borderRadius, alignItems: 'center', justifyContent: 'center' },
  warmList: { flexGrow: 1 }, warmRoomy: { justifyContent: 'space-evenly', rowGap: space.s6 }, warm: { flexGrow: 1, paddingHorizontal: gutter, paddingTop: space.s4, paddingBottom: space.s16, gap: space.s14 }, warmHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s12 }, warmRow: { gap: space.s8, paddingVertical: space.s10, minHeight: dim.sessionParts.warmRow.minHeight }, warmBeside: { flexDirection: 'row', alignItems: 'center', gap: space.s6 }, warmText: { flex: 1.35 }, warmFigure: { flex: 1 }, warmUnder: { marginTop: space.s6 }, warmLine: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, warmNote: { gap: space.s4, minHeight: dim.sessionParts.warmNote.minHeight, paddingTop: space.s6 },
  track: { height: dim.sessionParts.track.height, borderRadius: dim.sessionParts.track.borderRadius, overflow: 'hidden' }, trackFill: { height: dim.sessionParts.trackFill.height, borderRadius: dim.sessionParts.trackFill.borderRadius },
  finish: { paddingHorizontal: gutter, paddingBottom: space.s18, gap: space.s18 }, lights: { gap: space.s6 }, lightRow: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: dim.sessionParts.lightRow.minHeight }, lightName: { width: dim.sessionParts.lightName.width }, lightSets: { flex: 1, flexDirection: 'row', gap: space.s6 }, lightCell: { height: dim.sessionParts.lightCell.height, minWidth: dim.sessionParts.lightCell.minWidth, borderRadius: dim.sessionParts.lightCell.borderRadius }, light: { height: dim.sessionParts.light.height, borderRadius: dim.sessionParts.light.borderRadius },
  sum: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.s10 }, foot: { paddingHorizontal: gutter, paddingTop: space.s8, gap: space.s4 },
  historyBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.s10 }, back: { width: dim.sessionParts.back.width, height: dim.sessionParts.back.height, alignItems: 'center', justifyContent: 'center' }, history: { paddingHorizontal: gutter, paddingBottom: space.s20, gap: space.s20 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.s34, rowGap: space.s10 }, entry: { gap: space.s6 }, entrySets: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8 }, entrySet: { minHeight: dim.sessionParts.entrySet.minHeight, borderRadius: dim.sessionParts.entrySet.borderRadius, paddingHorizontal: space.s14, justifyContent: 'center' },
  entryFeel: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s8, paddingTop: space.s4 }, noteField: { minHeight: dim.sessionParts.noteField.minHeight, borderWidth: dim.sessionParts.noteField.borderWidth, borderRadius: dim.sessionParts.noteField.borderRadius, paddingHorizontal: space.s18, paddingVertical: dim.sessionParts.noteField.paddingVertical, fontFamily: dim.sessionParts.noteField.fontFamily, fontSize: dim.sessionParts.noteField.fontSize },
});
