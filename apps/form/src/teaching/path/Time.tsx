// A gap between two sides, drawn plainly. Two lines of the same color: one pair where a gap is new, one where it grows, and one over
// years that stays about the same. Every word on it is from the lesson. It says nothing about what will happen to anyone.
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { k } from './tokens';

/** The height of each line along the way, from 0 at the top to 1. */
const WAYS = { New: [[0.5, 0.5, 0.26, 0.26], [0.5, 0.5, 0.74, 0.74]], Growing: [[0.42, 0.36, 0.25, 0.1], [0.58, 0.64, 0.75, 0.9]], years: [[0.34, 0.37, 0.33, 0.35], [0.66, 0.64, 0.68, 0.65]] } as const;
function Lines({ way, w, h, notice }: { way: keyof typeof WAYS; w: number; h: number; notice?: boolean }) {
  const { c } = useLook(), x = [0, 0.34, 0.66, 1].map((v) => k.timeDot * 2 + v * (w - k.timeDot * 4)), lines = WAYS[way].map((y) => y.map((v, i) => [x[i], v * h] as const)), path = (p: readonly (readonly [number, number])[]) => p.map(([a, b], i) => (i ? `C${(p[i - 1][0] + a) / 2} ${p[i - 1][1]} ${(p[i - 1][0] + a) / 2} ${b} ${a} ${b}` : `M${a} ${b}`)).join(''), [top, low] = lines;
  return <Svg width={w} height={h}>
    <Path d={`${path(top)}L${low[3][0]} ${low[3][1]}${path([...low].reverse()).replace('M', 'L')}Z`} fill={notice ? c.careSoft : c.chosen} />
    {lines.map((l, i) => <Path key={i} d={path(l)} fill="none" stroke={c.action} strokeWidth={k.timeLine} strokeLinecap="round" />)}
    {lines.map((l, i) => <Circle key={i} cx={l[3][0]} cy={l[3][1]} r={k.timeDot} fill={c.action} />)}
  </Svg>;
}
export function Time({ show, w, h }: { show: 'gap' | 'years'; w: number; h: number }) {
  const styles = useStyles(), { narrow, roomy } = useLook();
  if (show === 'years') return <View accessible accessibilityLabel="Two lines, with about the same gap between them for about ten years." style={styles.card}><Lines way="years" w={w - space.s16 * 2} h={h} /><View style={styles.ends}><View style={styles.rule} /><Txt role="bodyStrong" tone="action" maxFontSizeMultiplier={1.4}>About ten years</Txt><View style={styles.rule} /></View></View>;
  const wide = (w - space.s12) / 2;
  return <View accessible accessibilityLabel="Two drawings. In one, a gap between two lines is new. In the other, the gap is growing." style={styles.two}>{(['New', 'Growing'] as const).map((way) => <View key={way} style={[styles.card, { width: wide }]}><Lines way={way} w={wide - space.s16 * 2} h={h} notice /><Txt role={narrow || roomy ? 'bodyStrong' : 'sectionTitle'} tone="care" maxFontSizeMultiplier={1.2} style={styles.middle}>{way}</Txt></View>)}</View>;
}
const useStyles = makeStyles(({ c }) => ({ two: { flexDirection: 'row', gap: space.s12 }, card: { backgroundColor: c.panel, borderRadius: size.radius, padding: space.s16, gap: space.s8 }, ends: { flexDirection: 'row', alignItems: 'center', gap: space.s12 }, rule: { flex: 1, height: size.line, backgroundColor: c.action }, middle: { textAlign: 'center' as const } }));
