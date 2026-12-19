// The entry sheet for one body number, in the app's existing `Sheet`. A typed field with minus and plus
// steppers (one step per tap, repeating while held, dimmed at the edge of the range); the seed (40 / 170 cm /
// 70 kg) is only the field's placeholder, so an untouched sheet writes nothing and "Set" stays disabled until the
// field holds a value. The first stepper press starts from the seed. Out-of-range numbers are moved to the edge of the range and the move is said aloud. Storage is
// always centimetres and kilograms; the unit only changes how the number is typed and shown.
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import { Txt } from '../../../variants/a/primitives';
import { useTextScale } from '../../../variants/a/theme';
import { haptic } from '../../shared/motion';
import { PressFeedback } from '../../shared/motionPrimitives';
import { PlainAction, Sheet } from '../../shared/ui';
import { L, t } from '../../shared/tokens';
import { BodyNumberInput } from './BodyNumberInput';
import {
  BODY_LIMITS, HEIGHT_IN_LIMITS, WEIGHT_LB_LIMITS, SEEDS, clampAnnouncement, clampBody, cmToFeetInches, feetInchesToCm, kgToLb, lbToKg,
  parseNumberText, rangeText, roundHalfKg, tileSpoken, tileValue, type BodyField, type BodyUnit, type HeightUnit, type WeightUnit,
} from './bodyEntry';
import { COPY } from './copy';

/** What Set reports: the canonical value (or null for "rather not say") and, when it was moved, what was said. */
export type BodySet = { value: number | null; clamp: string | null };


function initialText(field: BodyField, value: number | null | undefined, unit: BodyUnit | null) {
  const empty = typeof value !== 'number';
  if (field === 'age') return { text: empty ? '' : String(Math.round(value)), feet: '', inches: '' };
  if (field === 'height') {
    if (empty) return { text: '', feet: '', inches: '' };
    if (unit === 'ft-in') { const { feet, inches } = cmToFeetInches(value); return { text: '', feet: String(feet), inches: String(inches) }; }
    return { text: String(Math.round(value)), feet: '', inches: '' };
  }
  if (empty) return { text: '', feet: '', inches: '' };
  return { text: unit === 'lb' ? String(kgToLb(value)) : String(roundHalfKg(value)), feet: '', inches: '' };
}

export function BodyEntrySheet({ field, visible, value, unit, onUnit, onSet, onClose }: {
  field: BodyField; visible: boolean; value: number | null | undefined; unit: BodyUnit | null;
  onUnit: (unit: BodyUnit) => void; onSet: (result: BodySet) => void; onClose: () => void;
}) {
  const { large } = useTextScale();
  const [text, showText] = useState('');
  const [feet, showFeet] = useState('');
  const [inches, showInches] = useState('');
  // The entry as last written. A held stepper steps from here, so every repeat advances even when React has not
  // rendered the previous step yet; it equals the shown state at every render.
  const entry = useRef({ text, feet, inches });
  entry.current = { text, feet, inches };
  const setText = (value: string) => { entry.current = { ...entry.current, text: value }; showText(value); };
  const setFeet = (value: string) => { entry.current = { ...entry.current, feet: value }; showFeet(value); };
  const setInches = (value: string) => { entry.current = { ...entry.current, inches: value }; showInches(value); };
  // Reopening starts from the current value, in the current unit.
  useEffect(() => {
    if (!visible) return;
    const start = initialText(field, value, unit);
    setText(start.text); setFeet(start.feet); setInches(start.inches);
  }, [visible, field]);

  const ftIn = field === 'height' && unit === 'ft-in';
  const lb = field === 'weight' && unit === 'lb';
  const hasValue = ftIn ? feet.trim() !== '' : text.trim() !== '';

  /** The typed entry as canonical cm / kg / years, or null when it is not a number. */
  const canonical = (): number | null => {
    const { text, feet, inches } = entry.current;
    if (field === 'age') return parseNumberText(text);
    if (field === 'height') {
      if (ftIn) { const f = parseNumberText(feet), i = parseNumberText(inches) ?? 0; return f === null ? null : feetInchesToCm(f, i); }
      return parseNumberText(text);
    }
    const n = parseNumberText(text, lb ? 0 : 1);
    return n === null ? null : lb ? lbToKg(n) : n;
  };

  const changeUnit = (next: BodyUnit) => {
    if (next === unit) return;
    haptic('selection');
    const current = canonical();
    onUnit(next);
    if (current === null) { setText(''); setFeet(''); setInches(''); return; }
    const converted = initialText(field, current, next);
    setText(converted.text); setFeet(converted.feet); setInches(converted.inches);
  };

  /** The stepping range in the entry's own unit: total inches for feet and inches, else the field's limits. */
  const low = ftIn ? HEIGHT_IN_LIMITS.min : field === 'age' ? BODY_LIMITS.age.min : field === 'height' ? BODY_LIMITS.heightCm.min : lb ? WEIGHT_LB_LIMITS.min : BODY_LIMITS.weightKg.min;
  const high = ftIn ? HEIGHT_IN_LIMITS.max : field === 'age' ? BODY_LIMITS.age.max : field === 'height' ? BODY_LIMITS.heightCm.max : lb ? WEIGHT_LB_LIMITS.max : BODY_LIMITS.weightKg.max;
  const totalInches = (cm: number) => Math.round(cmToFeetInches(cm).feet * 12 + cmToFeetInches(cm).inches);
  /** The entry as a number in its own unit, or null while it is empty or not a number. */
  const entered = (): number | null => {
    if (ftIn) { const cm = canonical(); return cm === null ? null : totalInches(cm); }
    return parseNumberText(entry.current.text, lb || field !== 'weight' ? 0 : 1);
  };
  // A stepper dims at the edge it would only push against. An empty field starts from the seed, so both stay live.
  const now = entered();
  const canStep = { down: now === null || now > low, up: now === null || now < high };

  /** One step in the entry's own unit. Returns whether the value changed. */
  const step = (direction: -1 | 1, part: 'main' | 'feet' | 'inches' = 'main'): boolean => {
    const seed = SEEDS[field === 'age' ? 'age' : field === 'height' ? 'heightCm' : 'weightKg'];
    if (ftIn) {
      const current = canonical() ?? seed;
      const total = totalInches(current) + (part === 'feet' ? 12 : 1) * direction;
      const bounded = Math.min(high, Math.max(low, total));
      if (bounded === totalInches(current) && canonical() !== null) return false;
      setFeet(String(Math.floor(bounded / 12))); setInches(String(bounded % 12));
      return true;
    }
    const base = entered();
    const start = base ?? (lb ? kgToLb(seed) : seed);
    const increment = field === 'weight' && !lb ? 0.5 : 1;
    const next = Math.min(high, Math.max(low, Math.round((start + direction * increment) * 10) / 10));
    if (base !== null && next === base) return false;
    setText(String(next));
    return true;
  };

  const set = () => {
    const entered = canonical();
    if (entered === null) return;
    const key = field === 'age' ? 'age' : field === 'height' ? 'heightCm' : 'weightKg';
    const clamped = clampBody(key, entered);
    let clamp: string | null = null;
    if (clamped.clamped && clamped.edge) {
      const shown = tileValue(field, clamped.value, unit);
      clamp = clampAnnouncement(field === 'age' ? shown.value : `${shown.value}${shown.unit ? ` ${shown.unit}` : ''}`, clamped.edge);
      AccessibilityInfo.announceForAccessibility(clamp);
    }
    onSet({ value: clamped.value, clamp });
    onClose();
  };

  const title = COPY.body.fieldTitle[field];
  const spoken = hasValue && canonical() !== null ? tileSpoken(field, canonical(), unit) : COPY.body.add.toLowerCase();
  const seedText = field === 'age' ? String(SEEDS.age) : field === 'height' ? (ftIn ? '5′ 7″' : String(SEEDS.heightCm)) : lb ? String(kgToLb(SEEDS.weightKg)) : String(SEEDS.weightKg);

  return (
    <Sheet visible={visible} title={title} onClose={onClose} closeTestID="a-body-close" testID="a-body-sheet">
      <View style={s.stack}>
        {field === 'height' ? (
          <UnitSegment testID="a-unit-height" selected={unit as HeightUnit} onSelect={changeUnit}
            items={[{ value: 'cm', label: 'cm' }, { value: 'ft-in', label: 'ft in' }]} />
        ) : null}
        {field === 'weight' ? (
          <UnitSegment testID="a-unit-weight" selected={unit as WeightUnit} onSelect={changeUnit}
            items={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} />
        ) : null}
        {ftIn ? (
          <View style={[s.pair, large && s.pairLarge]}>
            <BodyNumberInput label={COPY.body.feet} testID="a-body-feet" value={feet} placeholder="5" unit={COPY.body.feet} flex
              onChangeText={setFeet} onStep={direction => step(direction, 'feet')} canStep={canStep} spoken={`${feet || 'not added'} feet`} />
            <BodyNumberInput label={COPY.body.inches} testID="a-body-inches" value={inches} placeholder="7" unit={COPY.body.inches} flex
              onChangeText={setInches} onStep={direction => step(direction, 'inches')} canStep={canStep} spoken={`${inches || 'not added'} inches`} />
          </View>
        ) : (
          <BodyNumberInput label={title} testID="a-body-field" value={text} placeholder={seedText}
            keyboardType={field === 'weight' && !lb ? 'decimal-pad' : 'number-pad'}
            unit={field === 'age' ? undefined : unit ?? undefined} spoken={spoken} onChangeText={setText} onStep={direction => step(direction)}
            canStep={canStep} />
        )}
        <Txt role="meta" tone="secondary" testID="a-body-range">{rangeText(field, unit)}</Txt>
        <PressFeedback kind="button" testID="a-body-set" disabled={!hasValue} onPress={set} accessibilityLabel={COPY.body.set}
          style={[s.set, !hasValue && s.setOff]}>
          <Txt role="button" tone={hasValue ? 'onAction' : 'secondary'}>{COPY.body.set}</Txt>
        </PressFeedback>
        {field === 'age' ? (
          <PlainAction label={COPY.body.rather} captureId="a-age-none" chevron={null} placement="centered"
            onPress={() => { onSet({ value: null, clamp: null }); onClose(); }} />
        ) : null}
      </View>
    </Sheet>
  );
}

/** A two-way unit switch. A `selection` haptic fires only when the unit actually changes. */
function UnitSegment<T extends BodyUnit>({ items, selected, onSelect, testID }: {
  items: readonly { value: T; label: string }[]; selected: T; onSelect: (value: T) => void; testID: string;
}) {
  return (
    <View testID={testID} accessibilityRole="radiogroup" style={s.segment}>
      {items.map(item => {
        const on = item.value === selected;
        return (
          <Pressable key={item.value} testID={`${testID}-${item.value}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
            onPress={() => onSelect(item.value)} style={({ pressed }) => [s.segmentItem, on && s.segmentOn, pressed && !on && s.segmentPressed]}>
            <Txt role="bodyStrong">{item.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  stack: { gap: t.space.s16 },
  pair: { flexDirection: 'row', gap: t.space.s12 },
  pairLarge: { flexDirection: 'column' },
  set: { minHeight: L.button.minHeight, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.button, backgroundColor: t.color.action, paddingHorizontal: L.button.paddingX },
  setOff: { backgroundColor: t.color.disabledSurface },
  segment: { flexDirection: 'row', gap: t.space.s4, padding: t.space.s4, borderRadius: t.radius.capsule, backgroundColor: t.color.disabledSurface, alignSelf: 'flex-start' },
  segmentItem: { minHeight: t.layout.frame.minimumTarget, minWidth: L.segmented.segmentMinWidth, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.capsule, paddingHorizontal: t.space.s16 },
  segmentOn: { backgroundColor: t.color.surface, borderWidth: t.stroke.control, borderColor: t.color.controlBorder },
  segmentPressed: { backgroundColor: t.color.selection },
});
