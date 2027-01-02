// A gap over time, drawn plainly: how high each heel got, today, in a few weeks, over years. Two lines of the same color that stay as
// they are, and one dashed way they could grow. It shows what to look for. It says nothing about what will happen.
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { WHEN } from './course';
import { k } from './tokens';

const SAID = ['Today: a small gap between right and left.', 'In a few weeks: the gap may be about the same. A dashed line shows one that grows.', 'Over years: the same gap between right and left.'];
export function Time({ when, w }: { when: 0 | 1 | 2; w: number }) {
  const styles = useStyles(), { c } = useLook(), x = [w / 6, w / 2, (w * 5) / 6], right = [k.right, k.right + k.wobble, k.right], left = [k.left, k.left - k.wobble, k.left], along = (y: number[]) => `M${x.slice(0, when + 1).map((v, i) => `${v} ${y[i]}`).join('L')}`, grows = when > 0;
  return <View accessible accessibilityLabel={SAID[when]}>
    <Svg width={w} height={k.time}>
      {x.map((v, i) => <Line key={i} x1={v} x2={v} y1={k.timeTop} y2={k.time - k.timeTop / 2} stroke={i === when ? c.quietDown : c.line} strokeWidth={i === when ? k.timeTop : k.thin} strokeLinecap="round" />)}
      {grows ? <Path d={`M${x[0]} ${left[0]}L${x[1]} ${k.grows}`} fill="none" stroke={c.care} strokeWidth={k.thin} strokeDasharray={k.dash} strokeLinecap="round" opacity={when === 1 ? 1 : 0.45} /> : null}
      {[right, left].map((y, s) => <Path key={s} d={along(y)} fill="none" stroke={c.action} strokeWidth={k.line} strokeLinejoin="round" />)}
      {[right, left].map((y) => x.slice(0, when + 1).map((v, i) => <Circle key={`${v}-${y[i]}`} cx={v} cy={y[i]} r={k.timeDot} fill={i === when ? c.action : c.panel} stroke={c.action} strokeWidth={k.thin} />))}
    </Svg>
    {(['Right', 'Left'] as const).map((word, i) => <View key={word} pointerEvents="none" style={[styles.end, { right: w - x[0] + k.timeDot * 2, top: (i ? k.left : k.right) - k.timeDot * 2 }]}><Txt role="caption" tone="action" maxFontSizeMultiplier={1}>{word}</Txt></View>)}
    {when === 1 ? <View pointerEvents="none" style={[styles.word, { left: x[1] + k.ring + space.s8, top: k.grows - k.tagHalf + space.s4 }]}><Txt role="caption" tone="care" maxFontSizeMultiplier={1.2}>Growing</Txt></View> : null}
    <View style={styles.names}>{WHEN.map((word, i) => <View key={word} style={styles.name}><Txt role={i === when ? 'bodyStrong' : 'meta'} tone={i === when ? 'action' : 'soft'} maxFontSizeMultiplier={1.3} style={styles.middle}>{word}</Txt></View>)}</View>
  </View>;
}
const useStyles = makeStyles(() => ({ word: { position: 'absolute' }, end: { position: 'absolute' }, names: { flexDirection: 'row', justifyContent: 'space-between' }, name: { flex: 1 }, middle: { textAlign: 'center' as const } }));
