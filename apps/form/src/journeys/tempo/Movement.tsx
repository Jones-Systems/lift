import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, TextInput, useWindowDimensions, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { clips } from '../athlete/poses';
import { camera, project } from '../athlete/render/space';
import type { Movement } from '../athlete/contract';
import type { Journey } from '../model';
import type { Guide, Move, Unit } from '../port';
import { useDemo, type Demo } from '../shared/demo';
import { setFieldLabels } from '../weight';
import { displayNumber, parseEntry, quickStep, rangeFor, wheelRows, type WheelHandle } from '../wheel/model';
import { wheel } from '../wheel/tokens';
import { Wheel } from '../wheel/Wheel';
import { Figure } from './Figure';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { Sheet } from './Sheet';
import { color, pigments, s, spring, type } from './tokens';
import { Action, T, useLayout } from './ui';
import { beat, field, ringTone, shortHeight, sizes, w, words } from './workout.tokens';

/** True on small phones, where every part gives up a little height. */
export const useShort = () => useWindowDimensions().height < shortHeight;

/** Main buttons trade places as sets are logged. A quick second tap meant for one must not press the next. */
export function useGuard(mark: unknown, first = true) {
  const since = useRef(0), counts = useRef(first);
  useLayoutEffect(() => {
    if (counts.current) since.current = Date.now();
    counts.current = true;
  }, [mark]);
  return (act: () => void) => () => { if (Date.now() - since.current >= beat.guard) act(); };
}

type Wall = { rx: number; ry: number; band: number };
function wall({ rx, ry, band }: Wall, from: number, to: number) {
  const at = (angle: number, drop: number) => `${(rx * Math.cos(angle)).toFixed(1)} ${(ry * Math.sin(angle) + drop).toFixed(1)}`;
  return `M${at(from, 0)}A${rx} ${ry} 0 0 1 ${at(to, 0)}L${at(to, band)}A${rx} ${ry} 0 0 0 ${at(from, band)}Z`;
}
function line({ rx, ry }: Wall, from: number, to: number, drop = 0) {
  const at = (angle: number) => `${(rx * Math.cos(angle)).toFixed(1)} ${(ry * Math.sin(angle) + drop).toFixed(1)}`;
  return `M${at(from)}A${rx} ${ry} 0 0 1 ${at(to)}`;
}
const stops = (rows: readonly (readonly [number, string, number?])[]) => rows.map(([at, tint, opacity = 1]) =>
  <Stop key={at} offset={at} stopColor={tint} stopOpacity={opacity} />);

/**
 * One elastic loop seen from just above. `left` is how much of it remains, from 1 to 0 at the front, and
 * `part` draws only the half behind or in front of whatever stands inside it.
 */
export function Ring({ tone, left = 1, part, ghost, ...shape }: Wall & {
  tone: keyof typeof ringTone; left?: number; part?: 'back' | 'front'; ghost?: boolean;
}) {
  const id = 'ring' + useId().replace(/[^a-z0-9]/gi, '');
  const { rx, band } = shape;
  const paint = ringTone[tone];
  // What is left always hangs around the front, so the brightest part is the last to go.
  const half = Math.PI * Math.max(0, Math.min(1, left));
  const from = Math.PI / 2 - half, to = Math.PI / 2 + half;
  const back = left >= 1 ? [[Math.PI, Math.PI * 2]] : [[from, 0], [Math.PI, to]];
  const front = [[Math.max(from, 0), Math.min(to, Math.PI)]];
  const real = (rows: number[][]) => rows.filter(([a, b]) => b - a > 0.02);
  const edge = Math.max(2, band * 0.09);
  return <G>
    <Defs>
      <LinearGradient id={id + 'body'} gradientUnits="userSpaceOnUse" x1={-rx} y1="0" x2={rx} y2="0">{stops(paint.body)}</LinearGradient>
      <LinearGradient id={id + 'well'} gradientUnits="userSpaceOnUse" x1={-rx} y1="0" x2={rx} y2="0">{stops(paint.well)}</LinearGradient>
      <LinearGradient id={id + 'gloss'} x2="0%" y2="100%">{stops(pigments.shine)}</LinearGradient>
    </Defs>
    {part !== 'front' && <>
      {ghost && <Path d={wall(shape, Math.PI, Math.PI * 2)} fill={field.ghostWell} />}
      {real(back).map(([a, b]) => <G key={a}>
        <Path d={wall(shape, a, b)} fill={`url(#${id}well)`} />
        <Path d={line(shape, a, b)} stroke={paint.lip} strokeWidth={edge} strokeLinecap="round" fill="none" />
      </G>)}
    </>}
    {part !== 'back' && <>
      {ghost && <Path d={wall(shape, 0, Math.PI)} fill={field.ghost} />}
      {real(front).map(([a, b]) => <G key="front">
        <Path d={wall(shape, a, b)} fill={`url(#${id}body)`} />
        <Path d={wall(shape, a, b)} fill={`url(#${id}gloss)`} opacity={0.5} />
        {real([[Math.max(a, Math.PI * 0.6), Math.min(b, Math.PI * 0.94)]]).map(([c, e]) => <Path key="ribs" d={line(shape, c, e, band / 2)}
          stroke={paint.rib} opacity={0.35} strokeWidth={band * 0.42} strokeDasharray="1.6 5" fill="none" />)}
        <Path d={line(shape, a, b)} stroke={paint.lip} strokeWidth={edge} strokeLinecap="round" fill="none" />
      </G>)}
    </>}
  </G>;
}

/** Where a loop lies so the athlete stands or lies inside it, in points of the stage. */
export function floorOf(movement: Movement, width: number, height: number) {
  const clip = clips[movement], view = camera(clip, width / height);
  const spots = [0, 0.5].flatMap(phase => {
    const pose = clip.pose(phase);
    return [pose.head, pose.pelvis, ...[pose.left, pose.right].flatMap(limb => [limb.ankle, limb.toe, limb.knee, limb.shoulder])];
  }).map(([x, , z]) => (1 + project(view, [x, 0, z])[0]) / 2 * width);
  const metre = Math.hypot(view[1], view[5], view[9]) * height / 2;
  const low = Math.min(...spots), high = Math.max(...spots);
  const rx = Math.min(width * sizes.floor.max, Math.max(sizes.floor.radius * metre, (high - low) / 2 + sizes.floor.spare * metre));
  const x = Math.max(rx + 4, Math.min(width - rx - 4, (low + high) / 2));
  const y = (1 - project(view, [clip.target[0], 0, clip.target[2]])[1]) / 2 * height;
  return { x, y, rx, ry: rx * sizes.floor.flat, band: Math.max(sizes.floor.thin, sizes.floor.band * metre) };
}

/** Each logged set drops one more loop around the athlete; the newest one lands and settles. */
function Loops({ part, at, count, floor, top }: {
  part: 'back' | 'front'; at: { value: number }; count: number; floor: ReturnType<typeof floorOf>; top: number;
}) {
  const { x, y, rx, ry, band } = floor;
  const pad = 6, tall = ry * 2 + band + pad * 2;
  const newest = useAnimatedStyle(() => ({ transform: [
    { translateY: (1 - at.value) * -sizes.floor.drop }, { scaleX: 1 + (1 - at.value) * 0.12 }] }));
  return <>{Array.from({ length: Math.min(4, count) + 1 }, (_, i) => {
    const place = { left: x - rx - pad, top: top + y - ry - band * (0.35 + i * 0.94) - pad, width: (rx + pad) * 2, height: tall };
    return <Animated.View key={i} pointerEvents="none" aria-hidden style={[w.loopBox, place, i > 0 && i === count && newest]}>
      <Svg width={place.width} height={tall} viewBox={`${-rx - pad} ${-ry - pad} ${place.width} ${tall}`}>
        <Ring tone={i ? 'lime' : 'ice'} rx={rx} ry={ry} band={band} part={part} />
      </Svg>
    </Animated.View>;
  })}</>;
}

/** Exercises that fill the width, so there is no free room beside them for a note. */
const wide = new Set<Movement>(['floor-press', 'dead-bug', 'glute-bridge', 'push-up', 'supported-row', 'forearm-plank', 'wall-push-up']);
// Once someone has turned the figure they no longer need to be told how.
let turned = false;

/** A note stays small: written steps and every caution open over the page, so nothing on it moves. */
export function HowTo({ j, move, style }: { j: Journey; move: Guide; style?: StyleProp<ViewStyle> }) {
  const [open, setOpen] = useState(false);
  const guide = () => { setOpen(false); j.go('guide', { guide: move }); };
  return <View style={style}>
    <Squeeze accessibilityRole="button" accessibilityLabel="How to" accessibilityHint="Opens the written steps." accessibilityState={{ expanded: open }}
      aria-expanded={open} onPress={() => setOpen(true)} style={[w.key, w.keyWide]}>
      <Icon name="info" size={20} tint={color.action} /><T kind="small" style={s.accent}>How to</T>
    </Squeeze>
    <Sheet open={open} onClose={() => setOpen(false)} name="" title={move.name}
      footer={<Action kind="secondary" label="Full guide" onPress={guide} />}>
      <Steps steps={move.steps} />
      {move.constraints.map(text => <T key={text} style={[s.muted, s.top8]}>{text}</T>)}
    </Sheet>
  </View>;
}

/** Told once how to turn the figure; after that the note stays away. */
export function useTurnNote() {
  const [note, setNote] = useState(!turned);
  return [note, () => { if (note) { turned = true; setNote(false); } }] as const;
}
export function TurnNote({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[w.corner, style]}>
    <View style={w.hint}><Icon name="turn" size={18} tint={color.action} /><T kind="small">Drag to turn</T></View>
  </View>;
}
export const noteAcross = (movement: Movement) => movement === 'floor-press' ? w.hintAcross : w.hintTop;

/** Holds the figure still, or steps through its key poses when motion is reduced. */
export function PlayKey({ demo, onStep }: { demo: Demo; onStep?(): void }) {
  const [label, text, act] = demo.quiet ? ['Next key pose', 'Next pose', () => { demo.step(); onStep?.(); }] as const
    : demo.held ? ['Play movement', 'Play', demo.toggle] as const : ['Pause movement', 'Pause', demo.toggle] as const;
  return <View style={[w.corner, w.bottomRight]}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={demo.quiet ? { text: demo.poseText } : undefined}
      onPress={act} style={({ pressed }) => [w.key, w.keyWide, pressed && s.pressed]}><T kind="small" style={s.accent}>{text}</T></Pressable>
  </View>;
}

/** The figure standing inside one loop for every set already done. A tap holds it still; a sideways drag turns it. */
export function Standing({ movement, name, demo, loops, top = 0, after = 0, onTurn, style, children, ...figure }: {
  movement: Movement; name: string; demo: Demo; loops: number; /** Room kept free above a wide exercise. */ top?: number;
  /** Milliseconds to let a transition finish first, so building the figure never makes it stutter. */
  after?: number; onTurn(): void; style?: StyleProp<ViewStyle>; children?: ReactNode;
} & Pick<React.ComponentProps<typeof Figure>, 'playing' | 'speed' | 'enter' | 'onLap' | 'onFail'>) {
  const { quiet } = demo;
  const [box, measure] = useState({ width: 0, height: 0 });
  const from = useRef({ x: 0, y: 0 });
  const [ready, setReady] = useState(quiet || !after);
  useEffect(() => {
    if (ready) return;
    const wait = setTimeout(() => setReady(true), after);
    return () => clearTimeout(wait);
  }, [after, ready]);
  const at = useSharedValue(quiet ? 1 : 0);
  useEffect(() => {
    if (quiet) { at.value = 1; return; }
    at.value = 0;
    at.value = withSpring(1, spring.stretch);
  }, [at, loops, quiet]);
  const floor = useMemo(() => box.width > 0 && box.height > 0 ? floorOf(movement, box.width, box.height - sizes.floor.below - top) : null,
    [movement, box.width, box.height, top]);
  const travelled = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => Math.max(Math.abs(pageX - from.current.x), Math.abs(pageY - from.current.y));
  const begin = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => { from.current = { x: pageX, y: pageY }; };
  const end = (event: GestureResponderEvent) => {
    if (travelled(event) > sizes.still) return;
    if (quiet) demo.step(); else demo.toggle();
  };
  const watch = (event: GestureResponderEvent) => {
    if (Math.abs(event.nativeEvent.pageX - from.current.x) > sizes.swipe) onTurn();
    return false;
  };
  // Touches are only watched, never claimed, so dragging to turn and scrolling keep working.
  const touch = Platform.OS === 'web' ? { onPointerDown: begin, onClick: end } as object : { onTouchStart: begin, onTouchEnd: end };
  return <View testID="stage" style={style} onLayout={({ nativeEvent: { layout } }) => measure({ width: layout.width, height: layout.height })}
    onMoveShouldSetResponderCapture={watch}>
    {floor && <Loops part="back" at={at} count={loops} floor={floor} top={top} />}
    <View style={[w.athlete, { top }]} {...touch}>
      {ready && <Figure movement={movement} name={name} playing={demo.playing} phase={demo.phase} {...figure} />}
    </View>
    {floor && <Loops part="front" at={at} count={loops} floor={floor} top={top} />}
    {children}
  </View>;
}

/** The figure people can turn, as large as its page allows. */
export function FigureStage({ j, move, loops = 0, howTo = false, after, style }: {
  j: Journey; move: Guide; loops?: number; /** Adds the How to key, for pages without a heading to hold it. */ howTo?: boolean;
  after?: number; style?: StyleProp<ViewStyle>;
}) {
  const short = useShort();
  const { large } = useLayout();
  const demo = useDemo(useReduceMotion());
  const [note, seen] = useTurnNote();
  const { movement } = move;
  if (!movement) return <View style={s.gap8}>
    <Steps steps={move.steps} />
    <Action kind="chip" label={'Full guide for ' + move.name} style={s.start} onPress={() => j.go('guide', { guide: move })} />
  </View>;
  return <View style={w.stageBox}>
    {/* Wide exercises reach the corners, so they start below the button there. */}
    <Standing movement={movement} name={move.name} demo={demo} loops={loops} after={after} top={howTo && wide.has(movement) ? sizes.floor.clear : 0} onTurn={seen}
      style={[w.stage, short && w.stageShort, large && (short ? w.stageLeast : w.stageLarge), style]}>
      <PlayKey demo={demo} />
      {note && !short && <TurnNote style={howTo && movement !== 'floor-press' ? w.hintSide : noteAcross(movement)} />}
    </Standing>
    {howTo && <HowTo j={j} move={move} style={[w.corner, w.topLeft]} />}
  </View>;
}

export function Steps({ steps }: { steps: string[] }) {
  return <View style={w.steps}>
    {steps.map((step, index) => <Arrive key={index} index={index} from="below" style={w.stepRow}>
      <View style={w.stepNumber}><T kind="label" style={[w.upright, s.accent]}>{index + 1}</T></View>
      <T style={s.fill}>{step}</T>
    </Arrive>)}
  </View>;
}

/** The active cue, which of the movement's cues it is, and the way to choose another. */
export function Cue({ j, move, cue }: { j: Journey; move: Move; cue: string }) {
  const short = useShort();
  const { scale } = useLayout();
  const options = move.cues.includes(cue) ? move.cues : [cue];
  const index = options.indexOf(cue);
  const chosen = !!j.data.primary[move.id];
  const place = options.length > 1 ? ' · ' + (index + 1) + ' of ' + options.length : '';
  const dots = options.length > 1 && <View style={w.dots}>
    {options.map((option, i) => <View key={option} style={[w.dot, i === index && w.dotOn]} />)}
  </View>;
  return <Squeeze testID="cue" accessibilityRole="button" accessibilityLabel={(chosen ? 'Your cue' : 'Cue') + place + '. ' + cue}
    accessibilityHint="Choose which cue shows first." onPress={() => j.go('cues', { guide: move })} hitSlop={sizes.reach} style={[w.cue, short && w.cueShort]}>
    <View style={w.cueRow}>
      <View style={[w.cueMark, short && w.cueMarkShort]}><Icon name="cue" size={short ? 18 : 20} tint={color.action} /></View>
      <T kind="label" style={[s.fill, s.accent, !short && { fontSize: words.cue.fontSize * scale, lineHeight: words.cue.lineHeight * scale }]}>{cue}</T>
    </View>
    {!short && dots && <View style={w.cueHead}>
      <T kind="caption" style={s.muted}>{(chosen ? 'Your cue' : 'Cue') + place}</T>{dots}
    </View>}
  </Squeeze>;
}

/**
 * The caution that matters while moving, always in view. Everything someone's coach requires is shown in full;
 * otherwise the line is about stopping, and the general advice waits in How to.
 */
export function Constraints({ j, move, snug }: { j: Journey; move: Guide; /** Sits right under the figure, so it can use the space below its feet. */ snug?: boolean }) {
  const lines = move.constraints.flatMap(text => text.split(/(?<=[.!?]) /));
  const stop = lines.filter(text => /\bstop\b/i.test(text));
  const shown = j.data.account || !stop.length ? lines : stop;
  return <View style={[w.constraint, useShort() && snug && w.constraintShort]}>
    {shown.map(text => <T key={text} kind="small" style={[s.centered, s.muted]}>{text}</T>)}
  </View>;
}

/** The demonstration used outside a workout, for example while practising during setup. */
export function Stage({ j, move, cue, set }: { j: Journey; move: Move; cue: string; set?: ReactNode }) {
  const short = useShort();
  return <>
    {set}
    <FigureStage j={j} move={move} howTo style={!short && w.practice} />
    {!!cue && <T kind="label" style={[s.centered, s.top8]}>{cue}</T>}
    <Constraints j={j} move={move} />
  </>;
}

/** The next dumbbell up or down the rack. A weight between two of them moves to the nearest one that way. */
export function stepLoad(value: number, direction: -1 | 1, unit: Unit) {
  const range = rangeFor('load', unit), step = quickStep(range);
  const next = direction > 0 ? (Math.floor(value / step + 1e-6) + 1) * step : (Math.ceil(value / step - 1e-6) - 1) * step;
  return Math.max(range.min, Math.min(Math.floor(range.max), next));
}

type Amount = { kind: 'load' | 'reps'; unit: Unit; label: string; title: string; value: number; onChange(value: number): void };

/** Spin to a number, or type it. Opens from the number itself. */
function NumberSheet({ kind, unit, label, title, value, onChange, onClose }: Amount & { onClose(): void }) {
  const quiet = useReduceMotion();
  const { height, fontScale } = useWindowDimensions();
  const range = useMemo(() => rangeFor(kind, unit), [kind, unit]);
  const [draft, setDraft] = useState(value);
  const [entry, setEntry] = useState<string | null>(null);
  const [lift, setLift] = useState(0);
  const spinner = useRef<WheelHandle>(null);
  const rows = useMemo(() => wheelRows(range, draft), [range, draft]);
  const rowHeight = Math.ceil(wheel.row * Math.min(wheel.maxScale, Math.max(1, fontScale)));
  const flank = height < shortHeight ? 1 : 2;
  const { suffix } = range;
  const wrong = entry !== null && parseEntry(entry, range) === null;
  const advice = suffix === 'reps' ? 'Enter a whole number from 1 to 100.' : `Enter a weight from 0 to ${Math.floor(range.max)} ${suffix}.`;
  useEffect(() => {
    const focus = setTimeout(() => spinner.current?.focus?.());
    const up = Keyboard.addListener('keyboardDidShow', event => setLift(event.endCoordinates.height));
    const down = Keyboard.addListener('keyboardDidHide', () => setLift(0));
    return () => { clearTimeout(focus); up.remove(); down.remove(); };
  }, []);
  const done = () => {
    const result = entry === null ? spinner.current?.read() : parseEntry(entry, range);
    if (result == null) return;
    Keyboard.dismiss();
    onClose();
    if (result !== value) onChange(result);
  };
  const swap = () => {
    if (entry !== null) { Keyboard.dismiss(); setDraft(parseEntry(entry, range) ?? draft); setEntry(null); return; }
    const seen = spinner.current?.read() ?? draft;
    setDraft(seen);
    setEntry(displayNumber(seen));
  };
  const amount = quickStep(range);
  const step = (direction: -1 | 1) => <Action kind="chip" style={s.expand} hint={`${direction < 0 ? 'Decrease' : 'Increase'} by ${displayNumber(amount)}.`}
    label={`${direction < 0 ? '−' : '+'}${displayNumber(amount)} ${suffix === 'reps' ? 'rep' : suffix}`} onPress={() => spinner.current?.nudge(direction * amount)} />;
  return <Sheet open onClose={onClose} name="" title={title} footer={<View style={[w.spinner, { paddingBottom: Platform.OS === 'ios' ? lift : 0 }]}>
    {entry === null ? <>
      <View style={[w.spinnerRows, { height: rowHeight * (flank * 2 + 1) }]}>
        <View pointerEvents="none" style={[w.spinnerBand, { height: rowHeight }]}><T kind="label" style={s.muted}>{suffix}</T></View>
        <Wheel ref={spinner} rows={rows} initial={draft} label={label + ' wheel'} suffix={suffix} flank={flank} rowHeight={rowHeight}
          ink={color.ink} reduceMotion={quiet} onDone={done} />
      </View>
      <View style={s.pair}>{step(-1)}{step(1)}</View>
    </> : <View style={s.gap8}>
      <TextInput autoFocus selectTextOnFocus value={entry} onChangeText={setEntry} onSubmitEditing={done} returnKeyType="done"
        inputMode={suffix === 'reps' ? 'numeric' : 'decimal'} accessibilityLabel={`Exact ${label}, ${suffix}`} accessibilityHint={advice}
        style={[type.display, w.entry, wrong && w.entryWrong]} />
      <T kind="detail" aria-live="polite" style={[s.centered, wrong ? w.wrong : s.muted]}>{advice}</T>
    </View>}
    <Action kind="link" label={entry === null ? 'Enter exact value' : 'Use wheel'} onPress={swap} />
    <Action label="Done" onPress={done} reason={wrong ? advice : undefined} />
  </View>} />;
}

/** A number with a generous minus and plus. Tapping the number opens the wheel. */
function Stepper({ reason, stacked, testID, ...amount }: Amount & { reason?: string; stacked: boolean; testID: string }) {
  const { kind, unit, label, title, value, onChange } = amount;
  const short = useShort();
  const [open, setOpen] = useState(false);
  const { min, max, suffix } = rangeFor(kind, unit);
  const now = Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
  const change = (direction: -1 | 1) => {
    const next = kind === 'load' ? stepLoad(now, direction, unit) : Math.max(min, Math.min(max, now + direction));
    if (reason || next === now) return;
    haptic('selection');
    onChange(next);
  };
  const button = (direction: -1 | 1) => {
    const off = !!reason || (direction < 0 ? now <= min : now >= Math.floor(max));
    return <Squeeze accessibilityRole="button" accessibilityLabel={`${direction < 0 ? 'Decrease' : 'Increase'} ${label}`} accessibilityHint={reason}
      accessibilityState={{ disabled: off }} aria-disabled={off} onPress={() => change(direction)} style={[w.stepKey, off && s.pressed]}>
      <View style={w.stepMark}><Icon name={direction < 0 ? 'minus' : 'plus'} size={24} tint={color.action} /></View>
    </Squeeze>;
  };
  const text = `${displayNumber(now)} ${suffix}`;
  const wide = stacked || displayNumber(now).length < 3;
  return <View testID={testID} style={[w.well, short && w.wellShort]}>
    <T kind="small" style={[s.centered, s.muted]}>{title}</T>
    <View style={w.stepper}>
      {button(-1)}
      <Pressable accessibilityRole={Platform.OS === 'web' ? 'button' : 'adjustable'} accessibilityLabel={Platform.OS === 'web' ? `${label}, ${text}` : label}
        accessibilityValue={{ min, max: Math.floor(max), now, text }} accessibilityHint={reason ?? 'Opens a wheel, or type an exact value.'}
        accessibilityState={{ disabled: !!reason }} aria-disabled={!!reason}
        accessibilityActions={reason ? [] : [{ name: 'increment' }, { name: 'decrement' }, { name: 'activate', label: 'Open wheel' }]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) => {
          if (actionName === 'activate') setOpen(!reason); else change(actionName === 'increment' ? 1 : -1);
        }}
        onPress={() => { if (!reason) setOpen(true); }} style={({ pressed }) => [w.number, stacked && w.numberWide, pressed && s.pressed]}>
        <T kind={wide ? 'value' : 'sub'} style={[s.tabular, w.numberText]}>{displayNumber(now)}</T>
        <T kind="small" style={[s.muted, w.numberText]}>{suffix}</T>
      </Pressable>
      {button(1)}
    </View>
    {open && <NumberSheet {...amount} value={now} onClose={() => setOpen(false)} />}
  </View>;
}

type FieldsProps = {
  move: Move; unit: Unit; weight: number | null; reps: number;
  changeLoad: (n: number) => void; changeReps: (n: number) => void;
  reason?: string;
};

export function Fields({ move, unit, weight, reps, changeLoad, changeReps, reason }: FieldsProps) {
  const { large, scale, width } = useLayout();
  const loaded = move.kind === 'weighted';
  const { weightLabel, repLabel } = setFieldLabels(move.loadLabel);
  const stack = large && scale === 1 || width < 340 || weightLabel.length > 18 || (loaded && displayNumber(weight ?? 0).length > (scale > 1 && width < 380 ? 3 : 4));
  return <View style={[w.fields, stack ? w.fieldsStack : w.fieldsPair, width < 380 && w.fieldsNarrow]}>
    {loaded ? <View style={!stack && w.half}>
      <Stepper testID="load" kind="load" unit={unit} label={`Weight · ${weightLabel}`} title={weightLabel} value={weight ?? 0} onChange={changeLoad}
        reason={reason} stacked={stack} />
      {weight == null && <Action label={`Use 0 ${unit}`} kind="link" reason={reason} onPress={() => changeLoad(0)} />}
    </View> : <View style={[w.body, !stack && w.half]}>
      <Icon name="person" tint={color.action} />
      <T kind="label" style={s.accent}>Bodyweight</T>
    </View>}
    <View style={!stack && w.half}>
      <Stepper testID="reps" kind="reps" unit={unit} label={repLabel} title={repLabel} value={Math.round(reps)} onChange={changeReps} reason={reason} stacked={stack} />
    </View>
  </View>;
}
