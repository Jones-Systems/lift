// Gallery page for the entry controls and flow parts (web: ?gallery=1&page=entry). Every control appears at
// Standard and Large size, a Basic number field (no chips) beside an Advanced one (quick-step chips), the error
// state, a two-column height wheel with a unit toggle, a wheel inside the shared Sheet, the step indicator and
// the permission primer. Synthetic values only.
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PermissionPrimer } from '../flow/PermissionPrimer';
import { StepProgress } from '../flow/StepProgress';
import { FoundationProvider } from '../foundation';
import { L, t } from '../tokens';
import { PrimaryAction, Segmented, Sheet, Txt } from '../ui';
import { NumberField } from './NumberField';
import { WheelPicker, type EntrySize, type WheelColumn } from './WheelPicker';
import {
  bodyLimits, clampFeetInches, clampHeightCm, cmToFeetInches, feetInchesToCm, formatFeetInches, heightInchLimits, IN_PER_FT,
} from './units';

type HeightUnit = 'cm' | 'ftin';
const SIZES: readonly EntrySize[] = ['standard', 'large'];
const HEIGHT_UNITS = [{ value: 'cm', label: 'cm' }, { value: 'ftin', label: 'ft in' }] as const;

export function EntryGallery() {
  return (
    <FoundationProvider>
      <Page />
    </FoundationProvider>
  );
}

function Page() {
  const insets = useSafeAreaInsets();
  return (
    <View style={s.fill}>
      <ScrollView testID="entry-gallery" contentContainerStyle={[s.content, { paddingTop: insets.top + t.space.s24, paddingBottom: insets.bottom + t.space.s48 }]}>
        <Txt role="pageTitle" accessibilityRole="header">Entry</Txt>
        <Txt tone="secondary">A snapping wheel and a number field replace ±1 steppers. Each control is shown at Standard and Large size.</Txt>
        <AgeDemo />
        <HeightDemo />
        <WeightWheelDemo />
        <NumberDemo />
        <ErrorDemo />
        <SheetDemo />
        <FlowDemo />
      </ScrollView>
    </View>
  );
}

function Card({ title, note, children, testID }: { title: string; note?: string; children: ReactNode; testID?: string }) {
  return (
    <View testID={testID} style={s.card}>
      <Txt role="sectionTitle" accessibilityRole="header">{title}</Txt>
      {note ? <Txt tone="secondary">{note}</Txt> : null}
      {children}
    </View>
  );
}

function SizeLabel({ size }: { size: EntrySize }) {
  return <Txt role="caption" tone="secondary">{size === 'large' ? 'Large' : 'Standard'}</Txt>;
}

/* ---------------- wheels ---------------- */

function AgeDemo() {
  const [age, setAge] = useState(34);
  const column = (): WheelColumn => ({
    label: 'Age', value: age, onChange: setAge, min: bodyLimits.age.min, max: bodyLimits.age.max, unit: 'yr', spokenUnit: ['year', 'years'],
  });
  return (
    <Card title="Age wheel" note={`Drag, flick, tap the value to type, or use the arrow keys. Selected: ${age}.`} testID="entry-age">
      {SIZES.map((size) => (
        <View key={size} style={s.stack}>
          <SizeLabel size={size} />
          <WheelPicker label="Age" size={size} testID={`entry-age-${size}`} columns={[column()]} />
        </View>
      ))}
    </Card>
  );
}

function heightColumns(unit: HeightUnit, cm: number, setCm: (cm: number) => void): readonly [WheelColumn] | readonly [WheelColumn, WheelColumn] {
  if (unit === 'cm') {
    return [{
      key: 'cm', label: 'Centimetres', value: cm, onChange: (value) => setCm(clampHeightCm(value)),
      min: bodyLimits.heightCm.min, max: bodyLimits.heightCm.max, unit: 'cm', spokenUnit: 'centimetres',
    }];
  }
  const { feet, inches } = cmToFeetInches(cm);
  const set = (next: { feet: number; inches: number }) => setCm(feetInchesToCm(clampFeetInches(next)));
  return [
    {
      key: 'feet', label: 'Feet', value: feet, onChange: (value) => set({ feet: value, inches }),
      min: Math.floor(heightInchLimits.min / IN_PER_FT), max: Math.floor(heightInchLimits.max / IN_PER_FT), unit: 'ft', spokenUnit: ['foot', 'feet'],
    },
    {
      key: 'inches', label: 'Inches', value: inches, onChange: (value) => set({ feet, inches: value }),
      min: 0, max: IN_PER_FT - 1, unit: 'in', spokenUnit: ['inch', 'inches'],
    },
  ];
}

function HeightDemo() {
  const [cm, setCm] = useState(170);
  const [unit, setUnit] = useState<HeightUnit>('ftin');
  const selector = (size: EntrySize) => <Segmented testID={`entry-height-units-${size}`} items={HEIGHT_UNITS} selected={unit} onSelect={setUnit} />;
  return (
    <Card title="Height wheel" note={`Two columns for feet and inches, or one for centimetres. Selected: ${formatFeetInches(cmToFeetInches(cm))} (${cm} cm).`} testID="entry-height">
      {SIZES.map((size) => (
        <View key={size} style={s.stack}>
          <SizeLabel size={size} />
          <WheelPicker label="Height" size={size} testID={`entry-height-${size}`} unitSelector={selector(size)} columns={heightColumns(unit, cm, setCm)} />
        </View>
      ))}
    </Card>
  );
}

function WeightWheelDemo() {
  const [kg, setKg] = useState(72.5);
  return (
    <Card title="Weight wheel" note={`One column in half-kilogram steps. Selected: ${kg.toFixed(1)} kg.`} testID="entry-weight">
      {SIZES.map((size) => (
        <View key={size} style={s.stack}>
          <SizeLabel size={size} />
          <WheelPicker label="Weight" size={size} testID={`entry-weight-${size}`} columns={[{
            label: 'Kilograms', value: kg, onChange: setKg, min: bodyLimits.weightKg.min, max: bodyLimits.weightKg.max, step: 0.5, unit: 'kg', spokenUnit: 'kilograms',
          }]} />
        </View>
      ))}
    </Card>
  );
}

/* ---------------- number fields ---------------- */

function NumberDemo() {
  const [reps, setReps] = useState(8);
  const [kg, setKg] = useState(12);
  return (
    <Card title="Number field" note="Tap the number to type. Hold minus or plus to repeat. Advanced adds quick-step chips." testID="entry-number">
      {SIZES.map((size) => (
        <View key={size} style={s.stack}>
          <SizeLabel size={size} />
          <Txt role="meta" tone="secondary">Basic</Txt>
          <NumberField label="Reps" size={size} full testID={`entry-reps-${size}`} value={reps} onChange={setReps} min={1} max={100} />
          <Txt role="meta" tone="secondary">Advanced</Txt>
          <NumberField label="Weight, kg" unit="kg" size={size} full testID={`entry-load-${size}`} value={kg} onChange={setKg}
            min={0} max={300} step={2.5} quickSteps={[-10, -5, 5, 10]} />
        </View>
      ))}
    </Card>
  );
}

function ErrorDemo() {
  const [kg, setKg] = useState(60);
  return (
    <Card title="Error state" note="Type 500 and leave the field: the entry stays, with the reason. The second field shows a message from the screen." testID="entry-error">
      <NumberField label="Weight, kg" unit="kg" full testID="entry-error-typed" value={kg} onChange={setKg} min={0} max={300} />
      <NumberField label="Reps" full testID="entry-error-external" value={0} onChange={() => undefined} min={1} max={100}
        errorMessage="Reps must be at least 1." />
    </Card>
  );
}

/* ---------------- sheet ---------------- */

function SheetDemo() {
  const [open, setOpen] = useState(false);
  const [age, setAge] = useState(34);
  return (
    <Card title="Wheel in a sheet" note="The wheel is an ordinary view, so it works as the children of the shared Sheet." testID="entry-sheet">
      <PrimaryAction label={`Age: ${age}`} captureId="entry-sheet-open" onPress={() => setOpen(true)} />
      <Sheet visible={open} title="How old are you?" onClose={() => setOpen(false)} closeTestID="entry-sheet-close"
        actions={<PrimaryAction label="Done" captureId="entry-sheet-done" onPress={() => setOpen(false)} />}>
        <WheelPicker label="Age" testID="entry-sheet-age" columns={[{
          label: 'Age', value: age, onChange: setAge, min: bodyLimits.age.min, max: bodyLimits.age.max, unit: 'yr', spokenUnit: ['year', 'years'],
        }]} />
      </Sheet>
    </Card>
  );
}

/* ---------------- flow ---------------- */

function FlowDemo() {
  const [step, setStep] = useState(3);
  const [answer, setAnswer] = useState('Nothing chosen yet.');
  return (
    <Card title="Flow parts" testID="entry-flow">
      <View style={s.stack}>
        <Txt role="caption" tone="secondary">Step indicator</Txt>
        <StepProgress testID="entry-progress" step={step} total={9} />
        <StepProgress testID="entry-progress-labelled" step={step} total={9} showLabel />
        <View style={s.row}>
          <View style={s.flex}><PrimaryAction label="Back" captureId="entry-step-back" onPress={() => setStep((n) => Math.max(1, n - 1))} /></View>
          <View style={s.flex}><PrimaryAction label="Next" captureId="entry-step-next" onPress={() => setStep((n) => Math.min(9, n + 1))} /></View>
        </View>
      </View>
      <View style={s.stack}>
        <Txt role="caption" tone="secondary">Permission primer. {answer}</Txt>
        <View style={s.primer}>
          <PermissionPrimer testID="entry-primer" title="Get a reminder on training days?"
            asking="Permission to send you notifications."
            why="So a reminder reaches you when a session is due. Nothing else is sent."
            note="You can change this any time in Settings."
            onAllow={() => setAnswer('Continue pressed: the system prompt would follow.')}
            onNotNow={() => setAnswer('Not now pressed: nothing was asked.')} />
        </View>
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: t.color.canvas },
  content: { paddingHorizontal: L.frame.gutter, gap: t.space.s20, maxWidth: 720, width: '100%', alignSelf: 'center' },
  card: {
    gap: t.space.s16, padding: t.space.s20, borderRadius: t.radius.notice, borderCurve: 'continuous',
    borderWidth: t.stroke.divider, borderColor: t.color.line, backgroundColor: t.color.surface,
  },
  stack: { gap: t.space.s8 },
  row: { flexDirection: 'row', gap: t.space.s12 },
  flex: { flex: 1 },
  primer: {
    height: t.space.s64 * 11, borderRadius: t.radius.notice, borderCurve: 'continuous', borderWidth: t.stroke.divider,
    borderColor: t.color.line, backgroundColor: t.color.canvas, overflow: 'hidden',
  },
});
