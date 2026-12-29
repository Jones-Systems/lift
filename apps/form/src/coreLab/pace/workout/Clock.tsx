import { StyleSheet, Text, View } from 'react-native';
import { p, useSkin, useTextScale } from '../kit';
import { previewText } from '../textSize';

const cell = 0.6;

/** A running time. Every figure keeps its own place, so the seconds change quietly and nothing beside them moves. */
export function Clock({ time, size, color, label, maxScale = 1.4, testID }: { time: string; size: number; color?: string; label: string; maxScale?: number; testID?: string }) {
  const { theme } = useSkin();
  const scale = Math.min(maxScale, Math.max(1, useTextScale()));
  // On a phone the system scales the drawn text itself, up to the same limit as the places.
  const drawn = size * (previewText > 1 ? scale : 1);
  const style = { fontFamily: p.font.figure, fontSize: drawn, lineHeight: Math.ceil(drawn * 1.16), letterSpacing: -drawn * 0.02, color: color ?? theme.ink };
  return (
    <View accessible accessibilityLabel={label} testID={testID} style={s.clock}>
      {[...time].map((mark, i) => (
        <Text key={time.length - i} maxFontSizeMultiplier={maxScale} style={[style, s.mark, /\d/.test(mark) && { width: Math.ceil(size * scale * cell) }]}>{mark}</Text>
      ))}
    </View>
  );
}

const s = StyleSheet.create({ clock: { flexDirection: 'row' }, mark: { textAlign: 'center' } });
