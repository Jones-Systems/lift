// About you: only what the plan uses. A name badge that writes itself, the weights you think in, and body weight for the
// one place it counts. Age and height are not asked, because nothing here uses them.
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Say, useLook } from '../look';
import { loadLabel, type Unit } from '../model';
import { Ask, BigButton, RoundButton, Settle, type Explain } from '../parts';
import { lights, measure as M } from '../tokens';
import type { StepProps } from '../types';
import { Chip, Heading, So, Sub } from './bits';
import { page as P } from './screentokens';

const WHY: Explain = {
  title: 'Where your weight is used',
  body: [
    'In one place. When a move has no weights, such as sit to stand, it lets that work count in your total lifted.',
    'It doesn’t change which moves you get. Leave it out and those moves simply count as repetitions.',
    'We don’t ask your age or height, because this plan doesn’t use them.',
  ],
};
const KG_PER_LB = 0.45359237;
const FIRST_KG = 70;
/** The badge is printed: it keeps its own colours in every light, so the words on it read the same. */
const PRINT = lights.sunny.art;

export function YouStep({ a, set, ask }: StepProps) {
  const look = useLook();
  const { c } = look;
  const [weigh, setWeigh] = useState(a.bodyKg !== null);
  const kg = a.bodyKg;
  const step = (d: number) => {
    if (kg === null) { set({ bodyKg: FIRST_KG }); return; }
    const raw = a.unit === 'kg' ? Math.round(kg) + d : (Math.round(kg / KG_PER_LB) + d) * KG_PER_LB;
    set({ bodyKg: Math.min(500, Math.max(15, raw)) });
  };
  const shown = kg === null ? '–' : String(Math.round(a.unit === 'kg' ? kg : kg / KG_PER_LB));
  return (
    <View>
      <View style={[s.badge, look.small && s.badgeSmall, { backgroundColor: PRINT.tomatoDeep, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ rotate: P.badgeTilt }] }]}>
        <Say role="strong" color={PRINT.cream} align="center">Hello, I’m</Say>
        <TextInput testID="ets-name" value={a.name} onChangeText={(name) => set({ name })} maxLength={P.badgeMaxChars} allowFontScaling={false} autoComplete="given-name"
          accessibilityLabel="Your first name or a nickname, optional" placeholder="your name" placeholderTextColor={PRINT.woodDeep} returnKeyType="done"
          style={[s.input, look.type('title'), { backgroundColor: PRINT.cream, color: PRINT.ink }]} />
      </View>
      <Heading title={a.name.trim() ? `Lovely to meet you, ${a.name.trim()}.` : 'What should we call you?'} lead={a.name.trim() ? undefined : 'A nickname is fine. So is leaving it blank.'} />
      <Sub>Weights in</Sub>
      <View style={s.row} accessibilityRole="radiogroup">
        {([['kg', 'Kilograms'], ['lb', 'Pounds']] as const).map(([unit, label]) => (
          <Chip key={unit} role="radio" label={label} on={a.unit === unit} onPress={() => set({ unit: unit as Unit })} testID={`ets-unit-${unit}`} />
        ))}
      </View>
      <So text={`A light dumbbell will read ${loadLabel(3, a.unit)}.`} testID="ets-so" />
      {weigh ? (
        <Settle style={s.weigh}>
          <View style={s.weighRow}>
            <RoundButton glyph="minus" label="Less" onPress={() => step(-1)} testID="ets-weight-less" size={M.button} />
            <View accessible accessibilityLiveRegion="polite" accessibilityLabel={kg === null ? 'No body weight entered' : `${shown} ${a.unit}`} style={s.fill}>
              <Say role="number" align="center" style={{ fontSize: look.px('number') * P.weightNumber, lineHeight: look.px('number') * P.weightNumber }}>{shown}</Say>
              <Say role="strong" align="center">{a.unit === 'kg' ? 'kilograms' : 'pounds'}</Say>
            </View>
            <RoundButton glyph="plus" label="More" onPress={() => step(1)} testID="ets-weight-more" size={M.button} />
          </View>
          <BigButton quiet glyph={null} label="I’d rather not say" onPress={() => { set({ bodyKg: null }); setWeigh(false); }} testID="ets-weight-skip" />
        </Settle>
      ) : <BigButton quiet glyph="plus" label="Body weight (optional)" onPress={() => setWeigh(true)} testID="ets-weight-add" />}
      <Ask label="Where is that used?" onPress={() => ask(WHY)} testID="ets-ask-weight" />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  badge: { borderRadius: P.badgeRadius, padding: P.badgePad, paddingTop: M.gap - 4, gap: M.tight, marginTop: M.tight, marginBottom: M.wide },
  badgeSmall: { padding: M.tight, paddingTop: M.tight, marginBottom: M.gap },
  input: { minHeight: P.badgeInput, borderRadius: P.badgeRadius / 2, textAlign: 'center', paddingHorizontal: M.gap, width: '100%' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: P.chipGap, paddingTop: M.tight },
  weigh: { gap: M.gap },
  weighRow: { flexDirection: 'row', alignItems: 'center' },
});
