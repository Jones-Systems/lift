// The three tiles on the Body screen: Age, Height, Weight. Each opens its entry sheet. A tile shows its value
// and unit, "Add" when nothing was given, or "Not shared" when the person skipped it. A value that just changed
// rolls and washes `success`. Min heights only: nothing here has a fixed height.
import { tokens as v3 } from '../../shared/editions.tokens';
import { StyleSheet, View } from 'react-native';
import { Txt } from '../../../variants/a/primitives';
import { useEssentialOutline, useTextScale } from '../../../variants/a/theme';
import { Highlight } from '../../shared/motionFeedback';
import { AnimatedNumber, PressFeedback } from '../../shared/motionPrimitives';
import { t } from '../../shared/tokens';
import { COPY } from './copy';
import { tileSpoken, tileValue, type BodyField, type BodyUnit } from './bodyEntry';

export type BodyValues = { age?: number | null; heightCm?: number | null; weightKg?: number | null };
export type BodyUnits = { height: 'cm' | 'ft-in'; weight: 'kg' | 'lb' };

const FIELDS: readonly { field: BodyField; key: keyof BodyValues }[] = [
  { field: 'age', key: 'age' }, { field: 'height', key: 'heightCm' }, { field: 'weight', key: 'weightKg' },
];

/** A numeric value rolls; a text value ("Add", "Not shared", "5′ 7″") is simply shown. */
function TileValue({ field, value, unit }: { field: BodyField; value: number | null | undefined; unit: BodyUnit | null }) {
  const shown = tileValue(field, value, unit);
  const numeric = typeof value === 'number' && !(field === 'height' && unit === 'ft-in');
  if (!numeric) return <Txt role="value" testID={`a-body-${field}-value`}>{shown.value}</Txt>;
  const toText = (n: number) => tileValue(field, n, unit).value;
  return <AnimatedNumber value={value} role="value" testID={`a-body-${field}-value`} format={n => toText(n)} accessibilityLabel={shown.value} />;
}

export function BodyTiles({ values, units, onOpen }: { values: BodyValues; units: BodyUnits; onOpen: (field: BodyField) => void }) {
  const { large } = useTextScale();
  const outline = useEssentialOutline();
  return (
    <View style={s.stack}>
      {FIELDS.map(({ field, key }) => {
        const unit: BodyUnit | null = field === 'age' ? null : field === 'height' ? units.height : units.weight;
        const value = values[key];
        const shown = tileValue(field, value, unit);
        return (
          <Highlight key={field} trigger={value} tone="success" style={s.wash}>
            <PressFeedback kind="card" testID={`a-body-${field}`} accessibilityLabel={`${COPY.body.fieldTitle[field]}, ${tileSpoken(field, value, unit)}`}
              onPress={() => onOpen(field)} style={[s.tile, large && s.tileLarge, outline]}>
              <Txt role="bodyStrong">{COPY.body.fieldTitle[field]}</Txt>
              <View style={[s.value, large && s.valueLarge]}>
                <TileValue field={field} value={value} unit={unit} />
                {shown.unit ? <Txt role="meta" tone="secondary">{shown.unit}</Txt> : null}
              </View>
            </PressFeedback>
          </Highlight>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  stack: { gap: t.space.s12 },
  wash: { borderRadius: t.radius.field },
  tile: {
    minHeight: v3.size.pt64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.space.s12,
    paddingHorizontal: t.space.s20, paddingVertical: t.space.s12, borderRadius: t.radius.field,
    backgroundColor: t.color.surface, borderWidth: t.stroke.control, borderColor: t.color.line,
  },
  tileLarge: { minHeight: v3.size.pt72, flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: t.space.s4 },
  value: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s4 },
  valueLarge: { alignSelf: 'flex-start' },
});
