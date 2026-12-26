import { StyleSheet, View } from 'react-native';
import { firstWeight, fromKg, hasWeights, restFor, toKg } from '../model';
import { heroHeight, NextBar, Page, type ScreenProps } from '../page';
import { round, size, sp, white } from '../tokens';
import { Pill, Tap, Txt, useUi, Why } from '../ui';
import { Icon } from '../../shared/icons';

export function BodyScreen({ answers, set, next, scrollY }: ScreenProps) {
  const ui = useUi();
  const weights = hasWeights(answers);
  const w = answers.weightKg === null ? null : fromKg(answers.weightKg, answers.unit);
  const step = answers.unit === 'kg' ? 2 : 5;
  return (
    <Page heroH={heroHeight('body', ui)} scrollY={scrollY} footer={<NextBar onNext={() => next()} skip="I’d rather not say" onSkip={() => next({ age: null, weightKg: null })} />}>
      <View style={s.head}><Txt role="title" accessibilityRole="header" style={s.fill}>{weights ? 'Two numbers, if you like' : 'One number, if you like'}</Txt>
        <Why label="Why we ask" title="What these change"><Txt>Age sets how long we suggest you rest between sets.</Txt>{weights ? <Txt>Your weight helps us guess a light first dumbbell. You correct it in the first set.</Txt> : null}<Txt>Nothing else uses them.</Txt></Why></View>
      <Dial label="Age" value={answers.age === null ? '–' : String(answers.age)} result={`Rest ${restFor(answers)} seconds`} onStep={(d) => set({ age: answers.age === null ? 60 : Math.min(100, Math.max(16, answers.age + d)) })} id="age" />
      {weights ? <Dial label={`Weight, ${answers.unit}`} value={w === null ? '–' : String(w)} result={`Start near ${firstWeight(answers)}`} id="weight"
        onStep={(d) => { const base = w ?? (answers.unit === 'kg' ? 70 : 155); set({ weightKg: toKg(w === null ? base : Math.min(500, Math.max(30, base + d * step)), answers.unit) }); }} /> : null}
      {weights ? <View style={s.row} accessibilityRole="radiogroup">{(['lb', 'kg'] as const).map((u) => <Pill key={u} role="radio" label={u === 'lb' ? 'Pounds' : 'Kilograms'} on={u === answers.unit} onPress={() => set({ unit: u })} testID={`on4-unit-${u}`} />)}</View> : null}
    </Page>
  );
}
function Dial({ label, value, result, onStep, id }: { label: string; value: string; result: string; onStep: (d: number) => void; id: string }) {
  const ui = useUi();
  return (
    <View style={s.dial}>
      <Tap label={`Lower ${label}`} onPress={() => onStep(-1)} testID={`on4-${id}-less`} style={[s.knob, { backgroundColor: ui.ink }]}><Icon name="minus" color={white} /></Tap>
      <View style={s.mid} accessible accessibilityLabel={`${label} ${value === '–' ? 'not given' : value}. ${result}`}><Txt role="meta" tone="soft">{label}</Txt><Txt role="title" testID={`on4-${id}-value`}>{value}</Txt><Txt role="meta" align="center">{result}</Txt></View>
      <Tap label={`Raise ${label}`} onPress={() => onStep(1)} testID={`on4-${id}-more`} style={[s.knob, { backgroundColor: ui.ink }]}><Icon name="plus" color={white} /></Tap>
    </View>
  );
}
const s = StyleSheet.create({ fill: { flex: 1 }, head: { flexDirection: 'row', alignItems: 'center' }, row: { flexDirection: 'row', gap: sp.s8 }, dial: { flexDirection: 'row', alignItems: 'center', backgroundColor: white, borderRadius: round.pill, padding: sp.s10 }, mid: { flex: 1, alignItems: 'center' }, knob: { width: size.option, height: size.option, borderRadius: size.option / 2, alignItems: 'center', justifyContent: 'center' } });
