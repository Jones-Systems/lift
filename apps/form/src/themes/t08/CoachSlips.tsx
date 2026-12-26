// Questions to start from, on strips torn from a sheet. Two to a row before the talk begins; one sideways row after that.
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useThemeText } from '../core/useFormApp';
import { c, jitter, noise, Reveal, size, sp, Tap, Txt, useBox, type Point } from './kit';

/** A strip cut straight along the top and torn off along the bottom and the right. */
function tornStrip(w: number, h: number, seed: number): { edge: string; torn: string } {
  const down = Math.round(h / 5);
  const across = Math.round(w / 6);
  const right = Array.from({ length: down }, (_, i): Point => [w - noise(seed, i) * 4.5, (h * (i + 1)) / (down + 1)]);
  const bottom = Array.from({ length: across }, (_, i): Point => [w - (w * (i + 1)) / (across + 1), h - noise(seed, i + 40) * 3.4 - Math.sin(i * 0.5 + seed) * 1.2]);
  const say = (points: readonly Point[]) => points.map(([x, y]) => `L${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`).join('');
  const torn = `${say(right)}L${w - 2} ${h - 2}${say(bottom)}`;
  return { edge: `M${jitter(seed, 1)} ${1 + jitter(seed, 2)}L${w - 1} ${1 + jitter(seed, 3)}${torn}L${jitter(seed, 4)} ${h - 1.5}Z`, torn: `M${w - 1} 1${torn}` };
}

function Strip({ text, seed, onPress, fill }: { text: string; seed: number; onPress: () => void; fill: boolean }) {
  const [box, measure] = useBox();
  const art = useMemo(() => (box.w ? tornStrip(box.w, box.h, seed) : null), [box, seed]);
  return (
    <Tap accessibilityLabel={text} accessibilityHint="Sends this to your coach" onPress={onPress} style={fill ? styles.fill : null}>
      <View onLayout={measure} style={[styles.strip, fill ? styles.fill : null, { transform: [{ rotate: `${jitter(seed, 9) * 1.1}deg` }] }]}>
        {art ? (
          <View pointerEvents="none" style={styles.paper}>
            <Svg width={box.w + 6} height={box.h + 8}>
              <Path d={art.edge} fill={c.shade} transform="translate(1 3)" />
              <Path d={art.edge} fill={c.card} stroke={c.edge} strokeWidth={0.9} strokeLinejoin="round" />
              <Path d={art.torn} fill="none" stroke={c.pencilPale} strokeWidth={1.6} strokeOpacity={0.6} strokeLinejoin="round" />
            </Svg>
          </View>
        ) : null}
        <Txt role="label">{text}</Txt>
      </View>
    </Tap>
  );
}

export function Openers({ questions, started, onAsk }: { questions: readonly string[]; started: boolean; onAsk: (text: string) => void }) {
  const { large } = useThemeText();
  if (!questions.length) return null;
  const title = started ? <Txt role="handSmall" color={c.pencil}>You could also ask</Txt> : null;
  // At larger text a strip is wider than the page, so they stay one under the other.
  if (started && !large) {
    return (
      <View style={styles.after}>
        {title}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.bleed} contentContainerStyle={styles.row}>
          {questions.map((text, i) => <Strip key={text} text={text} seed={i + 5} fill={false} onPress={() => onAsk(text)} />)}
        </ScrollView>
      </View>
    );
  }
  return (
    <View style={styles.after}>
      {title}
      <View style={styles.grid}>
        {questions.map((text, i) => <Reveal key={text} index={i} tilt={i % 2 ? 3 : -3} style={large ? styles.whole : styles.half}><Strip text={text} seed={i + 5} fill onPress={() => onAsk(text)} /></Reveal>)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { minHeight: size.target, justifyContent: 'center', paddingHorizontal: sp[14], paddingVertical: sp[12] },
  fill: { flexGrow: 1 },
  paper: { position: 'absolute', left: 0, top: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: sp[12], rowGap: sp[12] },
  half: { flexBasis: sp[140], flexGrow: 1 },
  whole: { flexBasis: '100%' },
  after: { gap: sp[4] },
  bleed: { marginHorizontal: -size.page, flexGrow: 0 },
  row: { gap: sp[12], paddingHorizontal: size.page, paddingVertical: sp[6] },
});
