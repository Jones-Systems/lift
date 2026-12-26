// The larger piece taped over a stop: the movement on its paint with three notes round it, why it helps, and every set
// as its own slip.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { EXERCISES, loadText, numberText, repsText, setText, type ExerciseId } from '../core/library';
import type { PlanItem, PlanSet } from '../core/model';
import { useThemeText } from '../core/useFormApp';
import {
  areaColor, areaPaint, Arrow, Blot, BrushButton, c, DECIDED, Doodle, paint, PaperCard, PencilCircle, size, Sketch, sketchHeight, sp, Stamp, Tap, Txt, useMotion, wobbleCircle, type DoodleName, type PaintName,
} from './kit';
import { countWord } from './words';

export type PieceActions = {
  onSet: (key: string, index: number, field: 'reps' | 'kg', direction: 1 | -1) => void;
  onAddSet: (key: string) => void;
  onRemoveSet: (key: string) => void;
  onSwap: (key: string) => void;
};
type Item = Pick<PlanItem, 'key' | 'exerciseId' | 'sets'>;
const MOST_SETS = 6;

export function Piece({ item, actions }: { item: Item; actions: PieceActions }) {
  const exercise = EXERCISES[item.exerciseId];
  const color = areaColor(item.exerciseId);
  return (
    <View style={styles.piece}>
      <HowTo key={item.exerciseId} id={item.exerciseId} />
      <PaperCard tone={areaPaint(item.exerciseId)} seed={4} tilt={-0.8} flat rough={2.2} style={styles.why}>
        <Txt><Txt role="bodyStrong" color={color.deep}>Why it helps. </Txt>{exercise.why}</Txt>
      </PaperCard>
      <Sets item={item} actions={actions} />
      <BrushButton variant="soft" tone={areaPaint(item.exerciseId)} icon="swap" label="Swap for something else" seed={6} onPress={() => actions.onSwap(item.key)} style={styles.swap} />
    </View>
  );
}

/* ---------------- how to do it ---------------- */

/** Notes pencilled round the moving figure: beside someone standing, under someone lying down. */
function HowTo({ id }: { id: ExerciseId }) {
  const { width } = useWindowDimensions();
  const { large } = useThemeText();
  const { steps, cue } = EXERCISES[id];
  const wide = Math.min(width, sp[360] + sp[72]) - sp[60];
  const low = large || sketchHeight(id, sp[200]) < sp[140];
  const art = low ? Math.min(wide * (large ? 0.86 : 0.68), sp[260]) : Math.round(wide * 0.46);
  const tall = low ? sketchHeight(id, art, false, sp[160]) : sp[180];
  const figure = (
    <View style={[styles.figure, { width: art, minHeight: tall }]}>
      <Blot w={art * (low ? 1.06 : 1.16)} h={low ? tall * 0.98 + sp[14] : sp[160]} tone={areaPaint(id)} seed={11} rough={0.15} style={[styles.figureWash, { left: art * (low ? -0.03 : -0.08) }]} />
      <Sketch exerciseId={id} size={art} maxHeight={low ? sp[160] : sp[180]} playing />
    </View>
  );
  if (low) {
    return (
      <View style={styles.under}>
        <View style={large ? styles.lowLarge : styles.lowTop}>
          {figure}
          <View style={styles.cueLow}>
            <Txt role="handSmall">{cue}</Txt>
            {large ? null : <Arrow w={sp[44]} h={sp[32]} from="right" seed={5} bend={-1} delay={380} />}
          </View>
        </View>
        <View style={styles.stairs}>{steps.map((step, i) => <Step key={step} id={id} n={i} text={step} style={large ? null : i === 1 ? styles.stairTwo : i === 2 ? styles.stairThree : null} />)}</View>
      </View>
    );
  }
  return (
    <View style={styles.beside}>
      <View style={styles.notes}>
        {steps.map((step, i) => (
          <Step key={step} id={id} n={i} text={step} style={i === 1 ? styles.noteTwo : null} />
        ))}
      </View>
      <View style={styles.side}>
        {figure}
        <View style={styles.cue}>
          <Arrow w={sp[32]} h={sp[36]} drop={false} seed={5} bend={-1} delay={420} style={styles.cueArrow} />
          <Txt role="handSmall" align="center">{cue}</Txt>
        </View>
      </View>
    </View>
  );
}

function Step({ id, n, text, style }: { id: ExerciseId; n: number; text: string; style: object | null }) {
  const { large } = useThemeText();
  return (
    <View style={[styles.step, large ? styles.stepLarge : null, style]}>
      <Txt role="hand" color={areaColor(id).deep} style={styles.stepNumber}>{n + 1}</Txt>
      <Txt style={styles.shrink}>{text}</Txt>
    </View>
  );
}

/* ---------------- the sets ---------------- */

function Sets({ item, actions }: { item: Item; actions: PieceActions }) {
  const [chosen, setChosen] = useState(0);
  const { sets, exerciseId, key } = item;
  const tone = areaPaint(exerciseId);
  const at = Math.min(chosen, sets.length - 1);
  const known = useRef(sets.length);
  useEffect(() => { known.current = sets.length; }, [sets.length]);
  const set = sets[at];
  if (!set) return null;
  return (
    <View style={styles.sets}>
      <View style={styles.setsHead}>
        <Txt role="lead" heading accessibilityLiveRegion="polite">{countWord(sets.length, true)} {sets.length === 1 ? 'set' : 'sets'}</Txt>
        <View style={styles.setsMore}>
          {sets.length > 1 ? <BrushButton variant="quiet" label="One less" accessibilityLabel="Take off the last set" seed={2} onPress={() => actions.onRemoveSet(key)} /> : null}
          {sets.length < MOST_SETS ? <BrushButton variant="quiet" label="One more" accessibilityLabel="Add a set" seed={9} onPress={() => { setChosen(sets.length); actions.onAddSet(key); }} /> : null}
        </View>
      </View>
      <View style={styles.slips}>
        {sets.map((one, n) => <Slip key={n} id={exerciseId} set={one} n={n} count={sets.length} tone={tone} here={n === at} fresh={n >= known.current} onPress={() => setChosen(n)} />)}
      </View>
      <View style={styles.nudges}>
        <Nudge name="reps" tone={tone} value={String(set.reps)} unit={EXERCISES[exerciseId].unit} spoken={repsText(exerciseId, set.reps)} canLower={set.reps > 1} onChange={(direction) => actions.onSet(key, at, 'reps', direction)} />
        <Nudge name="weight" wide tone={tone} value={set.kg > 0 ? numberText(set.kg) : null} unit={set.kg > 0 ? (EXERCISES[exerciseId].each ? 'kg each' : 'kg') : 'bodyweight'} spoken={loadText(exerciseId, set.kg)} canLower={set.kg > 0} onChange={(direction) => actions.onSet(key, at, 'kg', direction)} />
      </View>
    </View>
  );
}

function Slip({ id, set, n, count, tone, here, fresh, onPress }: { id: ExerciseId; set: PlanSet; n: number; count: number; tone: PaintName; here: boolean; fresh: boolean; onPress: () => void }) {
  const unit = EXERCISES[id].unit === 'seconds' ? 'sec' : 'reps';
  return (
    <Stamp on fresh={fresh} tilt={n % 2 ? 1.6 : -1.4} ring={paint[tone].mid} style={styles.slipSlot}>
      <PencilCircle on={here} seed={n + 3} spread={sp[4]} width={2.2}>
        <Tap accessibilityLabel={`Set ${n + 1} of ${count}: ${setText(id, set)}`} accessibilityState={{ selected: here }} onPress={onPress}>
          <PaperCard seed={n + 4} tone={here ? tone : undefined} style={styles.slip}>
            <Written value={`${set.reps}/${set.kg}`}>
              <View style={styles.slipReps}><Txt role="number">{set.reps}</Txt><Txt role="small" color={c.inkSoft}>{unit}</Txt></View>
              <Txt role="small" color={c.inkSoft} align="center">{set.kg > 0 ? `${numberText(set.kg)} kg` : 'bodyweight'}</Txt>
            </Written>
          </PaperCard>
        </Tap>
      </PencilCircle>
    </Stamp>
  );
}

/** Rewrites its children with a small flick of the pen whenever `value` changes. */
function Written({ value, children }: { value: string; children: ReactNode }) {
  const { reduceMotion } = useMotion();
  const pen = useSharedValue(1);
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    last.current = value;
    if (reduceMotion) return;
    pen.value = 0;
    pen.value = withTiming(1, { duration: 200, easing: DECIDED });
  }, [value, reduceMotion, pen]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - pen.value) * -6 }, { rotate: `${(1 - pen.value) * -5}deg` }] }));
  return <Reanimated.View style={move}>{children}</Reanimated.View>;
}

/** Minus, the value, plus. Narrow enough for reps and weight to sit side by side, and the buttons stay put when kilograms turn into "bodyweight". */
function Nudge({ name, value, unit, spoken, tone, wide = false, canLower, onChange }: { name: string; value: string | null; unit: string; spoken: string; tone: PaintName; wide?: boolean; canLower: boolean; onChange: (direction: 1 | -1) => void }) {
  return (
    <View style={styles.nudge}>
      <NudgeButton icon="minus" label={`Less, ${name}`} tone={tone} disabled={!canLower} onPress={() => onChange(-1)} />
      <View accessible accessibilityLabel={`${name}: ${spoken}`} accessibilityLiveRegion="polite" style={[styles.nudgeValue, wide ? styles.nudgeWide : null]}>
        <Written value={spoken}>
          {value === null ? <Txt role="label" align="center">{unit}</Txt> : <><Txt role="number" align="center">{value}</Txt><Txt role="small" color={c.inkSoft} align="center">{unit}</Txt></>}
        </Written>
      </View>
      <NudgeButton icon="plus" label={`More, ${name}`} tone={tone} disabled={false} onPress={() => onChange(1)} />
    </View>
  );
}

function NudgeButton({ icon, label, tone, disabled, onPress }: { icon: DoodleName; label: string; tone: PaintName; disabled: boolean; onPress: () => void }) {
  const ring = size.target;
  return (
    <Tap accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={styles.nudgeButton}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={ring} height={ring} viewBox={`-2 -2 ${ring + 4} ${ring + 4}`}>
          {disabled ? null : <Path d={wobbleCircle(ring - 7, ring - 7, 4, 1)} fill={paint[tone].wash} transform="translate(4 5)" />}
          <Path d={wobbleCircle(ring - 3, ring - 3, icon === 'plus' ? 8 : 3, 1.1)} fill="none" stroke={disabled ? c.pencilPale : c.ink} strokeWidth={2} strokeLinecap="round" transform="translate(1.5 1.5)" />
        </Svg>
      </View>
      <Doodle name={icon} size={sp[22]} color={disabled ? c.pencilPale : c.ink} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  piece: { gap: sp[12], paddingHorizontal: sp[14], paddingBottom: sp[18], paddingTop: sp[4] },
  shrink: { flexShrink: 1 },
  beside: { flexDirection: 'row', alignItems: 'center', gap: sp[6] },
  notes: { flex: 1, gap: sp[10], zIndex: 1 },
  noteTwo: { marginLeft: sp[6] },
  side: { alignItems: 'center' },
  figure: { alignItems: 'center', justifyContent: 'flex-end' },
  figureWash: { position: 'absolute', bottom: -sp[4] },
  cue: { alignSelf: 'center', marginTop: sp[4], maxWidth: sp[140] },
  cueArrow: { position: 'absolute', left: -sp[24], top: -sp[18] },
  under: { gap: sp[8] },
  lowTop: { flexDirection: 'row', alignItems: 'center', gap: sp[10], paddingTop: sp[8] },
  lowLarge: { alignItems: 'center', gap: sp[8] },
  cueLow: { flex: 1 },
  stairs: { gap: sp[4] },
  stairTwo: { marginLeft: sp[18] },
  stairThree: { marginLeft: sp[36] },
  step: { flexDirection: 'row', gap: sp[8], alignItems: 'flex-start' },
  stepLarge: { gap: sp[18] },
  stepNumber: { minWidth: sp[14], marginTop: -sp[4] },
  why: { paddingHorizontal: sp[14], paddingVertical: sp[10] },
  sets: { gap: sp[6] },
  setsHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  setsMore: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1 },
  slips: { flexDirection: 'row', flexWrap: 'wrap', gap: sp[12], paddingHorizontal: sp[4], paddingVertical: sp[4] },
  slipSlot: { minWidth: sp[72] },
  slip: { alignItems: 'center', paddingHorizontal: sp[12], paddingVertical: sp[6] },
  slipReps: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: sp[3] },
  nudges: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: sp[8], marginTop: sp[6] },
  nudge: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nudgeValue: { flexGrow: 1, minWidth: sp[44], minHeight: sp[52], justifyContent: 'center' },
  nudgeWide: { minWidth: sp[44] * 2 },
  nudgeButton: { minWidth: size.target, minHeight: size.target, alignItems: 'center', justifyContent: 'center' },
  swap: { alignSelf: 'stretch' },
});
