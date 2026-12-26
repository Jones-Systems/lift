// Body weight, only if someone wants to give it: folded away behind one button, empty to start, typed or stepped.
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Say, useLook } from '../look';
import type { Unit } from '../model';
import { Glyph, RoundButton, Settle } from '../parts';
import { measure as M } from '../tokens';
import { pick as P } from './choicetokens';

const KG_PER_LB = 0.45359237;
/** Where the first step lands when nothing has been typed. */
const FIRST_KG = 70;
const LEAST = 15, MOST = 500;

const inUnit = (kg: number, unit: Unit) => Math.round(unit === 'kg' ? kg : kg / KG_PER_LB);
const inKg = (value: number, unit: Unit) => (unit === 'kg' ? value : value * KG_PER_LB);
/** Half a kilogram of slack, so the ends still fit once rounded to pounds. */
const fits = (kg: number) => kg >= LEAST - 0.5 && kg <= MOST + 0.5;

/** Mount with `key={unit}`, so half-typed figures never carry over to the other unit. */
export function BodyWeight({ kg, unit, onChange }: { kg: number | null; unit: Unit; onChange: (kg: number | null) => void }) {
  const look = useLook();
  const { c } = look;
  const [open, setOpen] = useState(kg !== null);
  /** What is being typed, while it is not yet a weight we can use. */
  const [draft, setDraft] = useState('');
  const [left, setLeft] = useState(false);
  const shown = kg === null ? draft : String(inUnit(kg, unit));
  const word = unit === 'kg' ? 'kilograms' : 'pounds';
  const type = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, P.weightDigits);
    const next = inKg(Number(digits), unit);
    setDraft(digits); setLeft(false);
    onChange(digits && fits(next) ? next : null);
  };
  const step = (by: number) => {
    const next = kg === null ? FIRST_KG : inKg(inUnit(kg, unit) + by, unit);
    setDraft(''); setLeft(false);
    onChange(Math.min(MOST, Math.max(LEAST, next)));
  };
  if (!open) {
    return (
      <Pressable testID="ets-weight-add" accessibilityRole="button" accessibilityLabel="Body weight (optional)" onPress={() => setOpen(true)}
        style={({ pressed }) => [s.quiet, { backgroundColor: c.tile, borderColor: c.edge, borderWidth: c.edgeWidth, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <View style={s.keep}><Glyph name="plus" size={M.bead * 2} color={c.tileInk} /></View>
        <Say role="body" color={c.tileInk} style={s.shrink}>Body weight (optional)</Say>
      </Pressable>
    );
  }
  const size = Math.min(look.px('title'), P.weightMax);
  return (
    <Settle from={1.02} style={s.weigh}>
      <Say role="strong">Body weight (optional)</Say>
      <View style={s.row}>
        <RoundButton glyph="minus" label="Less" onPress={() => step(-1)} testID="ets-weight-less" />
        <View style={[s.field, { backgroundColor: c.tile, borderColor: c.edgeWidth ? c.edge : c.ink }]}>
          <TextInput testID="ets-weight-input" value={shown} onChangeText={type} onBlur={() => setLeft(true)} inputMode="numeric" keyboardType="number-pad" returnKeyType="done" allowFontScaling={false}
            accessibilityLabel={`Body weight in ${word}, optional`} style={[s.input, look.type('title'), { fontSize: size, lineHeight: size * 1.2, color: c.tileInk }]} />
          <Say role="lead" color={c.tileInk}>{unit}</Say>
        </View>
        <RoundButton glyph="plus" label="More" onPress={() => step(1)} testID="ets-weight-more" />
      </View>
      {left && draft && kg === null ? <Say role="small" accessibilityLiveRegion="polite" testID="ets-weight-note">Please check that number, or leave it blank.</Say> : null}
      <Pressable testID="ets-weight-skip" accessibilityRole="button" accessibilityLabel="I’d rather not say" onPress={() => { onChange(null); setDraft(''); setOpen(false); }}
        style={({ pressed }) => [s.plain, { opacity: pressed ? 0.7 : 1 }]}>
        <Say role="body" style={s.under}>I’d rather not say</Say>
      </Pressable>
    </Settle>
  );
}

const s = StyleSheet.create({
  shrink: { flexShrink: 1 },
  keep: { flexShrink: 0 },
  quiet: { minHeight: P.footMin, borderRadius: P.quietRadius, paddingHorizontal: P.quietPad, paddingVertical: M.tight, flexDirection: 'row', alignItems: 'center', gap: M.tight, alignSelf: 'flex-start', maxWidth: '100%' },
  weigh: { maxWidth: M.target * 5, gap: M.tight },
  row: { flexDirection: 'row', alignItems: 'center', gap: M.tight },
  field: { flex: 1, minHeight: M.target, borderRadius: P.fieldRadius, borderWidth: P.fieldEdge, flexDirection: 'row', alignItems: 'center', paddingHorizontal: M.gap - 4 },
  input: { flex: 1, minWidth: 0, textAlign: 'center', paddingVertical: M.tight },
  plain: { minHeight: P.footMin, justifyContent: 'center', alignSelf: 'flex-start' },
  under: { textDecorationLine: 'underline' },
});
