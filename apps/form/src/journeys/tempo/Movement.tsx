import React, { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, useWindowDimensions, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { useReduceMotion } from '../../features/shared/motionProvider';
import { clips } from '../athlete/poses';
import { camera, project } from '../athlete/render/space';
import type { Movement } from '../athlete/contract';
import type { Journey } from '../model';
import type { Move, Unit } from '../port';
import { useDemo } from '../shared/demo';
import { setFieldLabels } from '../weight';
import { Quantity } from '../wheel';
import { displayNumber } from '../wheel/model';
import { Figure } from './Figure';
import { Icon } from './Icon';
import { Arrive, Squeeze } from './motion';
import { color, pigments, s, spring } from './tokens';
import { Action, T, useLayout } from './ui';
import { field, ringTone, shortHeight, sizes, w, words } from './workout.tokens';

/** True on small phones, where every part gives up a little height. */
export const useShort = () => useWindowDimensions().height < shortHeight;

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
 * One elastic loop seen from just above. `left` is how much of it remains, from 1 to 0, and
 * `part` draws only the half behind or in front of whatever stands inside it.
 */
export function Ring({ tone, left = 1, part, ghost, ...shape }: Wall & {
  tone: keyof typeof ringTone; left?: number; part?: 'back' | 'front'; ghost?: boolean;
}) {
  const id = 'ring' + useId().replace(/[^a-z0-9]/gi, '');
  const { rx, band } = shape;
  const paint = ringTone[tone];
  const from = -Math.PI / 2 + Math.PI * 2 * (1 - Math.max(0, Math.min(1, left)));
  const whole = left >= 1;
  const back = whole ? [[Math.PI, Math.PI * 2]] : [[from, 0], [Math.max(from, Math.PI), Math.PI * 1.5]];
  const front = [[Math.max(from, 0), Math.PI]];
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
        {real([[Math.max(a, Math.PI * 0.6), Math.PI * 0.94]]).map(([c, e]) => <Path key="ribs" d={line(shape, c, e, band / 2)}
          stroke={paint.rib} opacity={0.35} strokeWidth={band * 0.42} strokeDasharray="1.6 5" fill="none" />)}
        <Path d={line(shape, a, b)} stroke={paint.lip} strokeWidth={edge} strokeLinecap="round" fill="none" />
      </G>)}
    </>}
  </G>;
}

/** Where a loop lies so the athlete stands or lies inside it, in points of the stage. */
function floorOf(movement: Movement, width: number, height: number) {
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

/** Movements that fill the width, so there is no free room beside them for a note. */
const wide = new Set<Movement>(['floor-press', 'dead-bug', 'glute-bridge', 'push-up', 'supported-row', 'forearm-plank', 'wall-push-up']);
// Once someone has turned the figure they no longer need to be told how.
let turned = false;

/** The figure people can turn, standing inside one loop for every set already done. */
export function FigureStage({ j, move, loops = 0, howTo = true, after = 0, style }: {
  j: Journey; move: Move; loops?: number; howTo?: boolean;
  /** Milliseconds to let a transition finish first, so building the figure never makes it stutter. */
  after?: number; style?: StyleProp<ViewStyle>;
}) {
  const quiet = useReduceMotion();
  const short = useShort();
  const { large } = useLayout();
  const demo = useDemo(quiet);
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(!turned);
  const [box, measure] = useState({ width: 0, height: 0 });
  const from = useRef(0);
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
  const { movement } = move;
  // Wide movements reach the corners, so they start below the buttons there. A short screen has its button at the foot.
  const top = howTo && !short && movement && wide.has(movement) ? sizes.floor.clear : 0;
  const floor = useMemo(() => movement && box.width > 0 && box.height > 0 ? floorOf(movement, box.width, box.height - sizes.floor.below - top) : null,
    [movement, box.width, box.height, top]);
  const watch = (event: GestureResponderEvent, begin: boolean) => {
    const x = event.nativeEvent.pageX;
    if (begin) from.current = x;
    else if (hint && Math.abs(x - from.current) > sizes.swipe) { turned = true; setHint(false); }
    return false;
  };
  const guide = () => j.go('guide', { guide: move });
  if (!movement) return <View style={s.gap8}>
    <Steps steps={move.steps} />
    <Action kind="chip" label={'Full guide for ' + move.name} style={s.start} onPress={guide} />
  </View>;
  const how = howTo && <View style={[w.corner, short ? w.bottomLeft : w.topLeft]}>
    <Squeeze accessibilityRole="button" accessibilityLabel="How to" accessibilityState={{ expanded: open }}
      onPress={() => setOpen(value => !value)} style={[w.key, w.keyWide, open && w.keyOn]}>
      <T kind="small" style={s.accent}>How to</T><Icon name={open ? 'up' : 'down'} size={16} tint={color.action} />
    </Squeeze>
  </View>;
  return <View style={w.stageBox}>
    {!short && how}
    <View style={[w.corner, w.topRight]}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Full guide for ' + move.name} onPress={guide}
        style={({ pressed }) => [w.key, pressed && s.pressed]}><Icon name="info" size={22} tint={color.action} /></Pressable>
    </View>
    {open && !short && <View style={w.stepsUnder}><Steps steps={move.steps} /></View>}
    <View testID="stage" style={[w.stage, short && w.stageShort, style]}
      onLayout={({ nativeEvent: { layout } }) => measure({ width: layout.width, height: layout.height })}
      onStartShouldSetResponderCapture={event => watch(event, true)} onMoveShouldSetResponderCapture={event => watch(event, false)}>
      {floor && <Loops part="back" at={at} count={loops} floor={floor} top={top} />}
      {ready && <Figure movement={movement} name={move.name} playing={demo.playing} phase={demo.phase} style={[w.athlete, { top }]} />}
      {floor && <Loops part="front" at={at} count={loops} floor={floor} top={top} />}
      {short && how}
      <View style={[w.corner, w.bottomRight]}>
        {quiet ? <Pressable accessibilityRole="button" accessibilityLabel="Next key pose" accessibilityValue={{ text: demo.poseText }}
          onPress={demo.step} style={({ pressed }) => [w.key, w.keyWide, pressed && s.pressed]}>
          <T kind="small">{demo.pose}</T><Icon name="next" size={16} />
        </Pressable> : <Pressable accessibilityRole="button" accessibilityLabel={demo.held ? 'Play movement' : 'Pause movement'}
          onPress={demo.toggle} style={({ pressed }) => [w.key, pressed && s.pressed]}>
          <Icon name={demo.held ? 'play' : 'pause'} size={18} />
        </Pressable>}
      </View>
      {hint && !open && !short && <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[w.corner, large || wide.has(movement) ? w.hintUnder : w.hintSide]}>
        <View style={w.hint}><Icon name="turn" size={18} tint={color.action} /><T kind="small">Drag to turn</T></View>
      </View>}
    </View>
    {open && short && <View style={w.stepsBelow}><Steps steps={move.steps} />{foldsNote(j, move, short) && <Constraints move={move} />}</View>}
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

/** Short screens fold the general comfort note into How to. Notes someone's coach requires always stay in view. */
export const foldsNote = (j: Journey, move: Move, short: boolean) => short && !!move.movement && !j.data.account;

export function Constraints({ move }: { move: Move }) {
  return <View style={[w.constraint, useShort() && w.constraintShort]}>
    {/* Whole sentences share a line when they fit and take one each when they do not. */}
    {move.constraints.flatMap(text => text.split(/(?<=[.!?]) /)).map(text => <T key={text} kind="caption" style={[s.centered, s.muted]}>{text}</T>)}
  </View>;
}

/** The demonstration used outside a workout, for example while practising during setup. */
export function Stage({ j, move, cue, set }: { j: Journey; move: Move; cue: string; set?: ReactNode }) {
  const short = useShort();
  return <>
    {set}
    <FigureStage j={j} move={move} style={!short && w.practice} />
    {!!cue && <T kind="label" style={[s.centered, s.top8]}>{cue}</T>}
    {!foldsNote(j, move, short) && <Constraints move={move} />}
  </>;
}

type FieldsProps = {
  move: Move; unit: Unit; weight: number | null; reps: number;
  changeLoad: (n: number) => void; changeReps: (n: number) => void;
  reason?: string;
};

export function Fields({ move, unit, weight, reps, changeLoad, changeReps, reason }: FieldsProps) {
  const { large, scale, width } = useLayout();
  const short = useShort();
  const loaded = move.kind === 'weighted';
  const { weightLabel, repLabel } = setFieldLabels(move.loadLabel);
  const stack = large && scale === 1 || width < 340 || weightLabel.length > 18 || (loaded && displayNumber(weight ?? 0).length > 3);
  const common = {
    variant: 'tempo', unit, disabled: !!reason, disabledReason: reason, compact: short,
    surface: color.field, accent: color.action, ink: color.ink,
  } as const;
  return <View style={[w.fields, stack ? w.fieldsStack : w.fieldsPair]}>
    {loaded ? <View style={!stack && w.half}>
      <View testID="load" style={[w.well, short && w.wellShort]}>
        <T kind="small" style={[s.centered, s.muted]}>{weightLabel} ({unit})</T>
        <Quantity {...common} kind="load" label={`Weight · ${weightLabel}`} value={weight ?? 0} onChange={changeLoad} />
      </View>
      {weight == null && <Action label={`Use 0 ${unit}`} kind="link" reason={reason} onPress={() => changeLoad(0)} />}
    </View> : <View style={[w.body, !stack && w.half]}>
      <Icon name="person" tint={color.action} />
      <T kind="label" style={s.accent}>Bodyweight</T>
    </View>}
    <View style={!stack && w.half}>
      <View testID="reps" style={[w.well, short && w.wellShort]}>
        <T kind="small" style={[s.centered, s.muted]}>{repLabel}</T>
        <Quantity {...common} kind="reps" label={repLabel} value={reps} onChange={changeReps} />
      </View>
    </View>
  </View>;
}
