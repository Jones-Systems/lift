import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, TextInput, useWindowDimensions, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import { haptic } from '../../features/shared/motion';
import { useReduceMotion } from '../../features/shared/motionProvider';
import type { Journey } from '../model';
import type { Guide, JourneyPort, Move, Unit } from '../port';
import { useDemo } from '../shared/demo';
import { setFieldLabels } from '../weight';
import { displayNumber, parseEntry, quickStep, rangeFor, wheelRows, type WheelHandle } from '../wheel/model';
import { wheel } from '../wheel/tokens';
import { Wheel } from '../wheel/Wheel';
import { Credit } from './Credit';
import { Figure, hasFigure } from './Figure';
import { OnPaper, useTone } from './Ground';
import { Icon } from './Icon';
import { Arrive, Pop, Squeeze } from './motion';
import { Sheet } from './Sheet';
import { color, mist, s, type } from './tokens';
import { Action, pending, T, useLayout } from './ui';
import { beat, shortHeight, sizes, w, words } from './workout.tokens';

/** True on small phones, where every part gives up a little height. */
export const useShort = () => useWindowDimensions().height < shortHeight;

/** The one main heading of a page, whatever its size. The parts under it are a level lower. */
export const main = Platform.OS === 'web' ? { 'aria-level': 1 } as object : {};

/** Main buttons trade places as sets are logged. A quick second tap meant for one must not press the next. */
export function useGuard(mark: unknown, first = true) {
  const since = useRef(0), counts = useRef(first);
  useLayoutEffect(() => {
    if (counts.current) since.current = Date.now();
    counts.current = true;
  }, [mark]);
  return (act: () => void) => () => { if (Date.now() - since.current >= beat.guard) act(); };
}

/** Why the page has to wait, said only once the wait is long enough to notice. A quick save never makes a button jump. */
export function usePending(data: JourneyPort) {
  const reason = pending(data);
  const [slow, setSlow] = useState(false);
  const quick = !!reason && !data.problem;
  useEffect(() => {
    if (!quick) { setSlow(false); return; }
    const wait = setTimeout(() => setSlow(true), beat.patience);
    return () => clearTimeout(wait);
  }, [quick]);
  return quick && !slow ? undefined : reason;
}

/** Secondary words on whatever the part stands on. */
export function useSoft() { return useTone() === 'mist' ? s.soft : s.muted; }

// Once someone has turned the figure they no longer need to be told how.
let turned = false;

/** A note stays small: written steps and every caution open over the page, so nothing on it moves. */
export function HowTo({ j, move, small = false, onOpen, style }: {
  j: Journey; move: Guide; /** Only the mark, where a card already names the exercise. */ small?: boolean; onOpen?(open: boolean): void; style?: StyleProp<ViewStyle>;
}) {
  const [open, set] = useState(false);
  const setOpen = (next: boolean) => { set(next); onOpen?.(next); };
  const onMist = useTone() === 'mist';
  const guide = () => { setOpen(false); j.go('guide', { guide: move }); };
  return <View style={style}>
    <Squeeze accessibilityRole="button" accessibilityLabel={small ? 'How to do ' + move.name : 'How to'} accessibilityHint="Opens the written steps." accessibilityState={{ expanded: open }}
      aria-expanded={open} onPress={() => setOpen(true)} style={[w.key, onMist && w.keyMist]}>
      <Icon name="info" size={20} tint={onMist ? mist.ink : color.action} />{!small && <T kind="small" style={!onMist && s.accent}>How to</T>}
    </Squeeze>
    <OnPaper><Sheet open={open} onClose={() => setOpen(false)} name="" title={move.name}
      footer={<Action kind="secondary" label="Full guide" onPress={guide} />}>
      <Steps steps={move.steps} />
      {move.constraints.map(text => <T key={text} style={[s.muted, s.top8]}>{text}</T>)}
      {hasFigure(move.movement) && <Credit />}
    </Sheet></OnPaper>
  </View>;
}

/** The figure people can turn, standing on the page itself. A tap holds it still. */
export function FigureStage({ j, move, howTo = false, still = false, foot, style }: {
  j: Journey; move: Guide; /** Adds the How to key, for pages without a heading to hold it. */ howTo?: boolean;
  /** Nobody is looking at it now, so it rests. */ still?: boolean; /** What shares the line under the figure with Pause. */ foot?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const quiet = useReduceMotion();
  const short = useShort();
  const onMist = useTone() === 'mist';
  const { large } = useLayout();
  const demo = useDemo(quiet);
  const [hint, setHint] = useState(!turned);
  const from = useRef({ x: 0, y: 0 });
  // Every exercise starts by showing its movement.
  const shown = useRef(move.id);
  useEffect(() => {
    if (shown.current === move.id) return;
    shown.current = move.id;
    demo.replay();
  }, [demo, move.id]);
  const { movement } = move;
  const travelled = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => Math.max(Math.abs(pageX - from.current.x), Math.abs(pageY - from.current.y));
  const begin = ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => { from.current = { x: pageX, y: pageY }; };
  const end = (event: GestureResponderEvent) => {
    if (travelled(event) > sizes.still) return;
    if (quiet) demo.step(); else demo.toggle();
  };
  const watch = (event: GestureResponderEvent) => {
    if (hint && Math.abs(event.nativeEvent.pageX - from.current.x) > sizes.swipe) { turned = true; setHint(false); }
    return false;
  };
  // Touches are only watched, never claimed, so dragging to turn and scrolling keep working.
  const touch = Platform.OS === 'web' ? { onPointerDown: begin, onClick: end } as object : { onTouchStart: begin, onTouchEnd: end };
  if (!hasFigure(movement)) return <View style={[s.gap8, s.grow]}>
    <Steps steps={move.steps} />
    <Action kind="chip" label={'Full guide for ' + move.name} style={s.start} onPress={() => j.go('guide', { guide: move })} />
  </View>;
  const ink = onMist ? mist.ink : color.action;
  // With larger text on a small phone the key stands beside the figure, so the caution keeps a line of its own above the panel.
  const tight = short && large && !!foot;
  const turnHint = <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={foot ? w.hint : s.inline}>
    <Icon name="turn" size={18} tint={onMist ? mist.soft : color.muted} />{!tight && <T kind="caption" style={onMist ? s.soft : s.muted}>Drag to turn</T>}
  </View>;
  const key = <Pressable accessibilityRole="button" accessibilityLabel={quiet ? 'Next key pose' : demo.held ? 'Play movement' : 'Pause movement'}
    accessibilityValue={quiet ? { text: demo.poseText } : undefined} onPress={quiet ? demo.step : demo.toggle}
    style={({ pressed }) => [w.key, onMist && w.keyMist, tight && w.keyAside, pressed && s.pressed]}>
    <T kind="small" style={{ color: ink }}>{quiet ? 'Next pose' : demo.held ? 'Play' : 'Pause'}</T>
  </Pressable>;
  return <View style={w.stageBox}>
    <View testID="stage" style={[w.stage, short && w.stageShort, large && (short ? w.stageLeast : w.stageLarge), style]} onMoveShouldSetResponderCapture={watch}>
      <View style={w.athlete} {...touch}>
        <Figure movement={movement} name={move.name} playing={demo.playing && !still} phase={demo.phase} />
      </View>
      {hint && !!foot && turnHint}
      {tight && key}
    </View>
    {tight ? <View style={w.footTight}>{foot}</View> : <View style={w.foot}>
      <View style={s.fill}>{foot || hint && turnHint}</View>
      {key}
    </View>}
    {howTo && <HowTo j={j} move={move} style={[w.corner, w.topLeft]} />}
  </View>;
}

export function Steps({ steps }: { steps: string[] }) {
  const onMist = useTone() === 'mist';
  return <View style={w.steps}>
    {steps.map((step, index) => <Arrive key={index} index={index} from="below" style={w.stepRow}>
      <T kind="value" style={[w.stepNumber, onMist ? s.accent : s.accent]}>{index + 1}</T>
      <T style={s.fill}>{step}</T>
    </Arrive>)}
  </View>;
}

/** The active cue, which of the movement's cues it is, and the way to choose another. */
export function Cue({ j, move, cue }: { j: Journey; move: Move; cue: string }) {
  const short = useShort();
  const onMist = useTone() === 'mist';
  const { scale } = useLayout();
  const options = move.cues.includes(cue) ? move.cues : [cue];
  const index = options.indexOf(cue);
  const chosen = !!j.data.primary[move.id];
  const place = options.length > 1 ? ' · ' + (index + 1) + ' of ' + options.length : '';
  return <Squeeze testID="cue" accessibilityRole="button" accessibilityLabel={(chosen ? 'Your cue' : 'Cue') + place + '. ' + cue}
    accessibilityHint="Choose which cue shows first." onPress={() => j.go('cues', { guide: move })} hitSlop={sizes.reach} style={[w.cue, short && w.cueShort]}>
    <T kind="label" style={!short && { fontSize: words.cue.fontSize * scale, lineHeight: words.cue.lineHeight * scale }}>{cue}</T>
    {!short && options.length > 1 && <View style={w.cueHead}>
      <T kind="caption" style={onMist ? s.soft : s.muted}>{(chosen ? 'Your cue' : 'Cue') + place}</T>
      <View style={w.dots}>{options.map((option, i) =>
        <View key={option} style={[w.dot, i === index && w.dotOn, onMist && (i === index ? w.dotMistOn : w.dotMist)]} />)}</View>
    </View>}
  </Squeeze>;
}

/**
 * The caution that matters while moving, always in view. Everything someone's coach requires is shown in full;
 * otherwise the line is about stopping, and the general advice waits in How to.
 */
export function Constraints({ j, move }: { j: Journey; move: Guide }) {
  const lines = move.constraints.flatMap(text => text.split(/(?<=[.!?]) /));
  const stop = lines.filter(text => /\bstop\b/i.test(text));
  const shown = j.data.account || !stop.length ? lines : stop;
  const soft = useSoft();
  return <View style={w.constraint}>{shown.map(text => <T key={text} kind="small" style={soft}>{text}</T>)}</View>;
}

/** The demonstration used outside a workout, for example while practising during setup. */
export function Stage({ j, move, cue, set }: { j: Journey; move: Move; cue: string; set?: ReactNode }) {
  const short = useShort();
  return <>
    {set}
    <FigureStage j={j} move={move} howTo style={!short && w.practice} foot={<Constraints j={j} move={move} />} />
    {!!cue && <T kind="label" style={[s.centered, s.top8]}>{cue}</T>}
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
  return <OnPaper><Sheet open onClose={onClose} name="" title={title} footer={<View style={[w.spinner, { paddingBottom: Platform.OS === 'ios' ? lift : 0 }]}>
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
  </View>} /></OnPaper>;
}

export type StepperProps = Amount & {
  reason?: string; /** One stepper across the whole width: the number and its unit share a line. */ stacked: boolean; testID: string;
  /** Two of these fit side by side in a card. */ compact?: boolean;
  /** Tells the page that the number is being typed or spun, so nothing moves away under it. */ onOpen?(open: boolean): void;
};
/** A number with a generous minus and plus. Tapping the number opens the wheel, where it can also be typed. */
export function Stepper({ reason, stacked, testID, compact, onOpen, ...amount }: StepperProps) {
  const { kind, unit, label, title, value, onChange } = amount;
  const onMist = useTone() === 'mist';
  const soft = onMist ? s.soft : s.muted;
  const [open, setOpen] = useState(false);
  const show = (next: boolean) => { setOpen(next); onOpen?.(next); };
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
      accessibilityState={{ disabled: off }} aria-disabled={off} onPress={() => change(direction)} style={[w.stepKey, compact && w.stepKeySmall, off && s.pressed]}>
      <View style={[w.stepMark, compact && w.stepMarkSmall, onMist && w.stepMarkMist]}><Icon name={direction < 0 ? 'minus' : 'plus'} size={compact ? 20 : 24} tint={onMist ? mist.ink : color.action} /></View>
    </Squeeze>;
  };
  const text = `${displayNumber(now)} ${suffix}`;
  const long = displayNumber(now).length > 2 && !stacked;
  return <View testID={testID} style={w.well}>
    {!compact && <T kind="small" style={[s.centered, soft]}>{title}</T>}
    <View style={w.stepper}>
      {button(-1)}
      <Pressable accessibilityRole={Platform.OS === 'web' ? 'button' : 'adjustable'} accessibilityLabel={Platform.OS === 'web' ? `${label}, ${text}` : label}
        accessibilityValue={{ min, max: Math.floor(max), now, text }} accessibilityHint={reason ?? 'Opens a wheel, or type an exact value.'}
        accessibilityState={{ disabled: !!reason }} aria-disabled={!!reason}
        accessibilityActions={reason ? [] : [{ name: 'increment' }, { name: 'decrement' }, { name: 'activate', label: 'Open wheel' }]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) => {
          if (actionName === 'activate') show(!reason); else change(actionName === 'increment' ? 1 : -1);
        }}
        onPress={() => { if (!reason) show(true); }} style={({ pressed }) => [w.number, compact && w.numberSmall, stacked && w.numberWide, pressed && s.pressed]}>
        <Pop mark={now}><T kind={compact ? 'digit' : long ? 'digit' : 'value'} style={[s.tabular, w.numberText]}>{displayNumber(now)}</T></Pop>
        <T kind={compact ? 'caption' : 'small'} style={[soft, w.numberText]}>{suffix}</T>
      </Pressable>
      {button(1)}
    </View>
    {open && <NumberSheet {...amount} value={now} onClose={() => show(false)} />}
  </View>;
}

export type FieldsProps = {
  move: Move; unit: Unit; weight: number | null; reps: number;
  changeLoad: (n: number) => void; changeReps: (n: number) => void;
  reason?: string;
};

export function Fields({ move, unit, weight, reps, changeLoad, changeReps, reason }: FieldsProps) {
  const { large, scale, width } = useLayout();
  const short = useShort();
  const soft = useSoft();
  const loaded = move.kind === 'weighted';
  const { weightLabel, repLabel } = setFieldLabels(move.loadLabel);
  const stack = large && scale === 1 || width < 340 || weightLabel.length > 18 || (loaded && displayNumber(weight ?? 0).length > (scale === 1 ? 5 : width < 380 ? 3 : 4));
  return <View style={[w.fields, short && w.fieldsShort, stack ? w.fieldsStack : w.fieldsPair, width < 380 && w.fieldsNarrow]}>
    {loaded ? <View style={!stack && w.half}>
      <Stepper testID="load" kind="load" unit={unit} label={`Weight · ${weightLabel}`} title={weightLabel} value={weight ?? 0} onChange={changeLoad}
        reason={reason} stacked={stack} />
      {weight == null && <Action label={`Use 0 ${unit}`} kind="link" reason={reason} onPress={() => changeLoad(0)} />}
    </View> : <View style={!stack && w.half}>
      <T kind="small" style={[s.centered, soft]}>Weight</T>
      <View style={w.bodyweight}><T kind="sub" style={s.centered}>Bodyweight</T></View>
    </View>}
    <View style={!stack && w.half}>
      <Stepper testID="reps" kind="reps" unit={unit} label={repLabel} title={repLabel} value={Math.round(reps)} onChange={changeReps} reason={reason} stacked={stack} />
    </View>
  </View>;
}
