// Doing a set: the movement drawn large with its cue, the three steps on demand, and the two numbers to write down.
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useThemeText } from '../core/useFormApp';
import { EXERCISES, loadText, numberText, repsText } from '../core/library';
import { canStep, currentItem, currentSet, nextOpen, type SessionItem } from '../core/model';
import { areaColor, areaPaint, Blot, blot, BrushButton, c, Doodle, paint, Reveal, Sketch, sketchHeight, sp, Tap, Txt, useBox, useGrow, useMotion, wobbleCircle, type PaintName } from './kit';
import { landing } from './ease';
import { CueArrow, cuePoint, evenLines, jointIn, useLaid } from './WorkoutCue';
import { LOW, NUMBERS_TALL, Settle, useSteady, useWide, type Lift, type Live } from './WorkoutParts';

/** Letters of handwriting that fit on a line beside a standing figure. */
const CUE_LINE = 13;

export function SetPicture({ item, set, room, compact, lift }: { item: SessionItem; set: number; room: number; compact: boolean; lift?: Lift }) {
  const { exerciseId } = item;
  const exercise = EXERCISES[exerciseId];
  const wide = useWide();
  const { large } = useThemeText();
  const [how, setHow] = useState(false);
  const [words, onWords] = useBox();
  const [stage, onStage] = useBox();
  const [row, onRow] = useLaid();
  const [said, onSaid] = useLaid();
  const low = sketchHeight(exerciseId, wide) < wide * LOW;
  const tone = areaPaint(exerciseId);
  const color = areaColor(exerciseId);
  const title = (
    <View>
      <Txt role="label" color={color.deep}>Set {set + 1} of {item.sets.length}</Txt>
      <Txt role={compact || how ? 'heading' : 'title'} heading>{exercise.name}</Txt>
    </View>
  );
  const toggle = <BrushButton variant={how && compact ? 'icon' : 'quiet'} icon={how ? 'close' : 'book'} iconSize={20} label={how ? 'Close' : 'How to'} accessibilityLabel={how ? 'Close the steps' : `How to do the ${exercise.name.toLowerCase()}`} expanded={how} onPress={() => setHow(!how)} style={styles.toggle} />;
  const figure = (w: number, h: number, wash = 1) => (
    <View pointerEvents="none" style={[styles.figure, { width: w }]}>
      <Blot key={how ? 'small' : 'big'} w={w * (low ? 0.94 : 1.12)} h={Math.min(h, (low ? sketchHeight(exerciseId, w) * 1.3 : w * 1.26)) * wash} tone={tone} seed={exerciseId.length} rough={0.13} style={styles.wash} />
      <Settle lift={lift} exerciseId={exerciseId}><Sketch exerciseId={exerciseId} size={w} maxHeight={h} playing /></Settle>
    </View>
  );

  if (how) {
    const steps = (
      <View style={styles.steps}>
        {exercise.steps.map((step, i) => (
          <Reveal key={step} index={i} tilt={i % 2 ? -2 : 2}><View style={styles.step}><Count n={i + 1} tone={tone} /><Txt role={compact ? 'small' : 'body'} style={styles.fill}>{step}</Txt></View></Reveal>
        ))}
      </View>
    );
    const beside = Math.round(wide * 0.34);
    return (
      <View style={[styles.stage, { minHeight: room }]}>
        <View style={styles.head}><View style={styles.fill}>{title}</View>{large ? null : toggle}</View>
        {low || large
          ? <>{figure(Math.round(wide * 0.62), room * 0.3)}{steps}</>
          : <View style={styles.beside}>{figure(beside, room * 0.62)}<View style={styles.fill}>{steps}</View></View>}
        {large ? toggle : null}
      </View>
    );
  }
  const cue = <Txt role={compact || large ? 'handSmall' : 'hand'} accessibilityLabel={exercise.cue} onLayout={onSaid} style={styles.said}>{low || large ? exercise.cue : evenLines(exercise.cue, compact ? CUE_LINE + 3 : CUE_LINE)}</Txt>;
  const about = cuePoint(exerciseId);
  /** From the last word to the part of the body it is about. `x` and `most` are the sketch's left edge and tallest height. */
  const arrow = (y: number, x: number, w: number, most: number) => {
    if (large || !about || !said || !stage.h) return null;
    const { at, skin, height } = jointIn(exerciseId, w, most, about);
    const lines = low ? 1 : evenLines(exercise.cue, compact ? CUE_LINE + 3 : CUE_LINE).split('\n').length;
    return <CueArrow key={exerciseId} from={[said.x + said.w + 9, y + said.y + said.h * (1 - 0.45 / lines)]} to={[x + at[0], stage.h - height + at[1]]} short={skin} w={wide + sp[8]} h={stage.h} />;
  };
  if (low || large) {
    const left = Math.max(sp[112], room - words.h - sp[6]);
    return (
      <View onLayout={onStage} style={[styles.stage, { minHeight: room }]}>
        <View onLayout={onWords}>
          {title}
          <View onLayout={onRow} style={styles.split}>{cue}{toggle}</View>
        </View>
        <View style={styles.floor}>{figure(low ? wide : Math.round(wide * 0.6), large ? Math.max(left, sp[180]) : left)}</View>
        {row ? arrow(row.y, 0, wide, left) : null}
      </View>
    );
  }
  const across = Math.round(Math.min(wide * 0.6, room * 0.84));
  return (
    <View onLayout={onStage} style={[styles.stage, { minHeight: room }]}>
      <View style={[styles.right, { width: across }]}>{figure(across, room - sp[4])}</View>
      <View style={[styles.left, { width: wide - across * 0.92, minHeight: room }]}>{title}{cue}{toggle}</View>
      {arrow(0, wide + sp[8] - across, across, room - sp[4])}
    </View>
  );
}

/** A number in a dab of paint. */
function Count({ n, tone }: { n: number; tone: PaintName }) {
  const grow = useGrow(1.5);
  const side = 28 * grow;
  return (
    <View style={[styles.count, { width: side, height: side }]}>
      <Svg width={side} height={side} style={StyleSheet.absoluteFill}><Path d={blot(side, side, n + 6, 0.09, 11)} fill={paint[tone].wash} stroke={paint[tone].mid} strokeWidth={1.3} /></Svg>
      <Txt role="smallStrong" color={paint[tone].deep}>{n}</Txt>
    </View>
  );
}

/* ---------------- the numbers ---------------- */

export function SetNumbers({ app, session, compact }: Live & { compact: boolean }) {
  const { act } = app;
  const item = currentItem(session);
  const set = currentSet(session);
  const { exerciseId } = item;
  const exercise = EXERCISES[exerciseId];
  const next = set.done ? nextOpen(session, session.at) : null;
  const n = session.at.set + 1;
  const log = useSteady(() => act({ type: 'log-set', now: Date.now() }));
  return (
    <View style={compact ? styles.numbers : [styles.numbers, styles.roomy]}>
      <Line label={exercise.unit} value={String(set.reps)} unit={repsText(exerciseId, set.reps).split(' ')[1]} spoken={repsText(exerciseId, set.reps)} canLower={set.reps > 1} compact={compact} tone="sky" seed={3}
        onChange={(direction) => act({ type: 'nudge', field: 'reps', direction })} />
      <Line label="weight" value={set.kg ? numberText(set.kg) : 'bodyweight'} unit={set.kg ? (exercise.each ? 'kg each' : 'kg') : undefined} spoken={loadText(exerciseId, set.kg)} canLower={set.kg > 0} compact={compact} tone="honey" seed={11}
        onChange={(direction) => act({ type: 'nudge', field: 'kg', direction })} />
      <View style={styles.main}>
        <BrushButton variant="icon" icon="back" label="Go back one set" disabled={!canStep(session, -1)} color={canStep(session, -1) ? c.ink : c.pencilPale} onPress={() => act({ type: 'step', direction: -1 })} />
        {next
          ? <BrushButton label={next.item === session.at.item ? `Carry on with set ${next.set + 1}` : `Carry on, ${EXERCISES[session.items[next.item].exerciseId].short.toLowerCase()} set ${next.set + 1}`} onPress={() => act({ type: 'go-to', at: next })} style={styles.fill} />
          : <BrushButton label={`Log set ${n}`} icon="pencil" accessibilityHint={`Writes down ${repsText(exerciseId, set.reps)}, ${loadText(exerciseId, set.kg)}`} onPress={log} style={styles.fill} />}
        <BrushButton variant="icon" icon="forward" label="Go forward one set" disabled={!canStep(session, 1)} color={canStep(session, 1) ? c.ink : c.pencilPale} onPress={() => act({ type: 'step', direction: 1 })} />
      </View>
      {next ? <BrushButton variant="quiet" label={`I haven’t done set ${n} yet`} onPress={() => act({ type: 'undo-set', at: session.at })} style={styles.center} /> : null}
    </View>
  );
}

const REPEAT_MS = 130;
/** One number of the set, between a big drawn minus and plus. Holding a sign keeps counting. */
function Line({ label, value, unit, spoken, onChange, canLower, compact, tone, seed }: {
  label: string; value: string; unit?: string; spoken: string; onChange: (direction: 1 | -1) => void; canLower: boolean; compact: boolean; tone: PaintName; seed: number;
}) {
  const { reduceMotion } = useMotion();
  const written = useSharedValue(1);
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    last.current = value;
    if (reduceMotion) return;
    written.value = 0;
    written.value = withTiming(1, { duration: 200, easing: landing });
  }, [value, reduceMotion, written]);
  const pen = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - written.value) * -7 }, { rotate: `${(1 - written.value) * -6}deg` }] }));
  return (
    <View style={styles.line}>
      <Sign icon="minus" label={`Less ${label}`} disabled={!canLower} compact={compact} tone={tone} seed={seed} onPress={() => onChange(-1)} />
      <View accessible accessibilityLabel={spoken} accessibilityLiveRegion="polite" style={styles.value}>
        <Reanimated.View style={pen}><Txt role={unit ? 'numberBig' : 'heading'}>{value}</Txt></Reanimated.View>
        {unit ? <Txt color={c.inkSoft}>{unit}</Txt> : null}
      </View>
      <Sign icon="plus" label={`More ${label}`} compact={compact} tone={tone} seed={seed + 5} onPress={() => onChange(1)} />
    </View>
  );
}

function Sign({ icon, label, disabled = false, compact, tone, seed, onPress }: { icon: 'minus' | 'plus'; label: string; disabled?: boolean; compact: boolean; tone: PaintName; seed: number; onPress: () => void }) {
  const side = compact ? sp[52] : sp[64];
  const press = useRef(onPress);
  press.current = onPress;
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; };
  useEffect(() => { if (disabled) stop(); return stop; }, [disabled]);
  return (
    <Tap accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} onPressOut={stop}
      onLongPress={() => { stop(); timer.current = setInterval(() => press.current(), REPEAT_MS); }} style={[styles.sign, { width: compact ? sp[72] : sp[96], minHeight: side }]}>
      <View pointerEvents="none" style={styles.signArt}>
        <Svg width={side} height={side} viewBox={`-3 -3 ${side + 6} ${side + 6}`}>
          {disabled ? null : <Path d={blot(side - 4, side - 4, seed + 2, 0.1, 12)} fill={paint[tone].wash} transform="translate(3 4)" />}
          <Path d={wobbleCircle(side - 2, side - 2, seed, 1.1)} fill="none" stroke={disabled ? c.pencilPale : c.ink} strokeWidth={2.2} strokeLinecap="round" />
        </Svg>
      </View>
      <Doodle name={icon} size={compact ? 26 : 30} color={disabled ? c.pencilPale : c.ink} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  stage: { gap: sp[4] },
  head: { flexDirection: 'row' },
  fill: { flex: 1 },
  center: { alignSelf: 'center' },
  toggle: { alignSelf: 'flex-start', marginLeft: -sp[8] },
  figure: { alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  wash: { position: 'absolute' },
  right: { position: 'absolute', right: -sp[8], top: 0, bottom: 0, justifyContent: 'flex-end' },
  left: { justifyContent: 'center', gap: sp[8] },
  floor: { flexGrow: 1, justifyContent: 'flex-end' },
  split: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: sp[8] },
  said: { alignSelf: 'flex-start', flexShrink: 1 },
  beside: { flexDirection: 'row', alignItems: 'center', gap: sp[12], flexGrow: 1 },
  steps: { gap: sp[8] },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: sp[10] },
  count: { alignItems: 'center', justifyContent: 'center' },
  numbers: { gap: sp[4] },
  roomy: { minHeight: NUMBERS_TALL, justifyContent: 'space-between' },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  value: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'center', gap: sp[6] },
  sign: { alignItems: 'center', justifyContent: 'center' },
  signArt: { position: 'absolute', alignItems: 'center' },
  main: { flexDirection: 'row', alignItems: 'center', marginTop: sp[6], marginHorizontal: -sp[8] },
});
