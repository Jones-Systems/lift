// A number with one decimal. Its digits all take the same room, so it does not shiver while it changes, and its point does
// not, so it still reads as one number.
import { StyleSheet, Text, type TextProps } from 'react-native';
import { tone } from './tone.tokens';
import type { Kind } from './tone.tokens';
import { W, type Ink } from './ui';

export function Num({ value, unit, kind = 'heading', ink, cap, center, style, ...rest }: TextProps & { value: string; /** Set after the number, a step quieter. */ unit?: string; kind?: Kind; ink?: Ink; cap?: number; center?: boolean }) {
  const [whole, part] = value.split('.');
  return (
    <W kind={kind} ink={ink} cap={cap} center={center} numberOfLines={1} {...rest} style={[s.digits, style]}>
      {whole}{part === undefined ? null : <><Text style={s.point}>.</Text>{part}</>}{unit ? <Text style={s.unit}>{`\u00a0${unit}`}</Text> : null}
    </W>
  );
}

const s = StyleSheet.create({
  digits: { fontFamily: tone.font.number, fontVariant: ['tabular-nums'] }, point: { fontVariant: ['proportional-nums'] }, unit: { fontVariant: ['proportional-nums'] },
});
