import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { haptic } from '../../../features/shared/motion';
import { displayLoad, formatNumber, kgFromDisplay } from '../../../features/training/model';
import { maxLoadDisplay, parseLoadEntry, parseRepsEntry } from '../../../features/training/workoutView';
import { Button, Choice, p, Round, Sheet, Txt, useLarge, useSkin, type laneOf } from '../kit';
import { Counter, Tap } from '../motion';
import { previewText } from '../textSize';
import type { Unit } from './useSession';
import { w } from './workout.tokens';

type Value = { reps: number; kg: number };
export type Field = 'reps' | 'kg';
const t = w.step;

/** The next dumbbell or plate up or down. Anything between can be typed. */
function nudge(kg: number, by: 1 | -1, unit: Unit) {
  const size = unit === 'lb' ? 2.5 : 1;
  const steps = displayLoad(kg, unit) / size;
  return Math.max(0, Math.min(500, kgFromDisplay((by > 0 ? Math.floor(steps + 0.001) + 1 : Math.ceil(steps - 0.001) - 1) * size, unit)));
}

/** One value: less on one side, more on the other, and the number to tap in the middle. */
function Dial({ field, value, unit, lane, short, wide, alone, room, update, type }: {
  field: Field; value: Value; unit: Unit; lane: ReturnType<typeof laneOf>; short: boolean; /** The word stands beside the number instead of under it. */ wide: boolean;
  /** The only value of this exercise, so it has the whole width. */ alone: boolean; /** Width of this value, so any number fits between its buttons. */ room: number; update(value: Partial<Value>): void; type(): void;
}) {
  const reps = field === 'reps';
  const shown = reps ? `${value.reps}` : formatNumber(displayLoad(value.kg, unit));
  const word = reps ? (value.reps === 1 ? 'rep' : 'reps') : unit;
  const move = (by: 1 | -1) => {
    haptic('selection');
    update(reps ? { reps: Math.max(1, Math.min(100, value.reps + by)) } : { kg: nudge(value.kg, by, unit) });
  };
  const size = !alone ? t.pair : short ? t.buttonShort : t.button;
  const across = [...shown].reduce((sum, mark) => sum + (/\d/.test(mark) ? 0.66 : 0.32), 0);
  const figures = wide ? t.number : Math.max(t.least, Math.min(t.half, Math.floor((room - size * 2 - p.space.s) / across)));
  const noun = reps ? 'reps' : 'weight';
  return (
    <View style={s.dial}>
      <Round icon="minus" label={`Less ${noun}`} size={size} onPress={() => move(-1)} disabled={reps ? value.reps <= 1 : value.kg <= 0} testID={`less-${field}`} />
      <Tap onPress={type} label={reps ? `${shown} ${word}` : `Weight, ${shown} ${unit}`} hint="Type a number" testID={`type-${field}`} style={[s.number, wide && s.across]}>
        <Counter value={shown} size={figures} align="center" maxScale={1.3} />
        <Txt role={wide ? 'lead' : 'small'} color={lane.deep} center style={!wide && s.tuck}>{word}</Txt>
      </Tap>
      <Round icon="plus" label={`More ${noun}`} size={size} onPress={() => move(1)} disabled={reps ? value.reps >= 100 : value.kg >= 500} testID={`more-${field}`} />
    </View>
  );
}

export function Numbers({ value, weighted, unit, lane, short, width, update, type }: {
  value: Value; weighted: boolean; unit: Unit; lane: ReturnType<typeof laneOf>; short: boolean; width: number; update(value: Partial<Value>): void; type(field: Field): void;
}) {
  const large = useLarge();
  const dial = (field: Field) => <Dial field={field} value={value} unit={unit} lane={lane} short={short} wide={!weighted || large} alone={!weighted || large} room={(width - p.space.l) / 2} update={update} type={() => type(field)} />;
  return (
    <View style={[s.numbers, large && s.stack]}>
      <View style={!large && s.fill}>{dial('reps')}</View>
      {weighted && <View style={!large && s.fill}>{dial('kg')}</View>}
    </View>
  );
}

/** A weight as someone would type it. A comma for thousands would be read as a decimal point. */
const typed = (kg: number, unit: Unit) => `${displayLoad(kg, unit)}`;

/** Typing a number, with quick jumps and the unit for a weight. */
export function TypeNumber({ field, value, unit, setUnit, done, close }: {
  field: Field; value: Value; unit: Unit; setUnit(unit: Unit): void; done(value: Partial<Value>): void; close(): void;
}) {
  const reps = field === 'reps';
  const start = reps ? `${value.reps}` : typed(value.kg, unit);
  const [text, setText] = useState(start);
  const parsed = reps ? parseRepsEntry(text) : parseLoadEntry(text, unit);
  const ok = parsed.ok && (!reps || parsed.value >= 1);
  const jumps = reps ? [-5, -2, 2, 5] : unit === 'lb' ? [-10, -5, 5, 10] : [-5, -2, 2, 5];
  const jump = (by: number) => {
    const from = Number(text.replace(',', '.')) || 0;
    const top = reps ? 100 : Number(maxLoadDisplay(unit).replace(',', ''));
    setText(`${Math.max(reps ? 1 : 0, Math.min(top, from + by))}`);
    haptic('selection');
  };
  // Leaving the number as it was must not round a stored weight.
  const apply = () => { if (parsed.ok && ok) { if (text !== start) done(reps ? { reps: parsed.value } : { kg: parsed.value }); close(); } };
  const units = (next: Unit) => {
    if (next === unit) return;
    setText(parsed.ok ? typed(parsed.value, next) : text);
    setUnit(next);
  };
  const { theme } = useSkin();
  const input = useRef<TextInput>(null);
  // The sheet is still rising here, and a browser would otherwise scroll the page up to meet the field.
  useEffect(() => { (input.current as { focus(options?: { preventScroll: boolean }): void } | null)?.focus({ preventScroll: true }); }, []);
  const [size, high] = [w.field.size * Math.min(1.3, previewText), w.field.high];
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Sheet title={reps ? 'How many reps?' : 'How much weight?'} onClose={close} testID="type-number"
        footer={<Button label="That’s it" onPress={apply} disabled={!ok} testID="type-done" />}>
        <View style={s.typing}>
          <TextInput ref={input} selectTextOnFocus value={text} onChangeText={setText} onSubmitEditing={apply} returnKeyType="done"
            keyboardType={reps ? 'number-pad' : 'decimal-pad'} accessibilityLabel={reps ? 'Reps' : `Weight in ${unit}`} testID="type-field" maxFontSizeMultiplier={1.3}
            style={[s.field, { fontSize: size, minHeight: high, backgroundColor: theme.card, color: theme.ink }]} />
          {reps ? <Txt role="lead">reps</Txt> : (
            <View style={s.units} accessibilityRole="radiogroup" accessibilityLabel="Unit">
              {(['lb', 'kg'] as const).map(one => <Choice key={one} label={one === 'lb' ? 'Pounds' : 'Kilograms'} text={one} selected={unit === one} onPress={() => units(one)} />)}
            </View>
          )}
        </View>
        {!ok && <Txt role="detail" color={theme.muted} center live>{reps ? 'Any whole number from 1 to 100 works.' : `Any weight up to ${maxLoadDisplay(unit)} ${unit} works.`}</Txt>}
        <View style={s.jumps}>
          {jumps.map(by => (
            <Button key={by} compact kind="soft" grow label={`${by > 0 ? 'Add' : 'Take off'} ${Math.abs(by)}`} text={`${by > 0 ? '+' : '−'}${Math.abs(by)}`} onPress={() => jump(by)} />
          ))}
        </View>
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  numbers: { flexDirection: 'row', gap: p.space.l },
  stack: { flexDirection: 'column', gap: p.space.s },
  fill: { flex: 1 },
  dial: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  number: { flexGrow: 1, flexShrink: 1, minHeight: p.size.touch, alignItems: 'center', justifyContent: 'center' },
  across: { flexDirection: 'row', alignItems: 'baseline', gap: p.space.s },
  tuck: { marginTop: -p.space.xs },
  typing: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: p.space.m },
  field: { flexBasis: w.field.wide, flexGrow: 1, flexShrink: 1, minWidth: 0, borderRadius: p.radius.xl, fontFamily: p.font.figure, textAlign: 'center', paddingVertical: p.space.s },
  units: { flexDirection: 'row', gap: p.space.xs },
  jumps: { flexDirection: 'row', gap: p.space.s },
});
