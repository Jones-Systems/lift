// One line to slide along. Whatever day is under the finger is what the stage and the panel talk about.
import { useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Circle, Line as Rule, Polyline } from 'react-native-svg';
import { Txt } from '../../whole/kit';
import { makeStyles, size, useLook } from '../../whole/look';
import { chart } from '../shared/tokens';
import { k } from './tokens';

export type Dot = { value: number; /** Under the first and last. */ label: string };
export function Graph({ dots, at, onAt, say, testID = 'trace', label = 'Slide through the days', least = 0 }: { dots: readonly Dot[]; at: number; onAt: (i: number) => void; say: (i: number) => string; testID?: string; label?: string; /** The chart covers at least this much, so a small change looks small. */ least?: number }) {
  const { c, short } = useLook(), styles = useStyles(), [w, setW] = useState(0), h = short ? k.chartShort : k.chart, pad = 16, values = dots.map((d) => d.value), high = Math.max(...values), low = Math.min(high - least, ...values), x = (i: number) => (dots.length < 2 ? w / 2 : pad + (i / (dots.length - 1)) * (w - pad * 2)), y = (v: number) => (high === low ? h / 2 : h - pad - ((v - low) / (high - low)) * (h - pad * 2));
  const now = useRef({ w, n: dots.length, at, onAt }); now.current = { w, n: dots.length, at, onAt }; const left = useRef(0);
  const pan = useRef(PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderGrant: (e) => { const n = e.nativeEvent as unknown as { locationX?: number; offsetX?: number }; left.current = n.locationX ?? n.offsetX ?? 0; to(left.current); }, onPanResponderMove: (_, g) => to(left.current + g.dx) })).current;
  function to(px: number) { const q = now.current, i = Math.max(0, Math.min(q.n - 1, Math.round(((px - 16) / Math.max(1, q.w - 32)) * (q.n - 1)))); if (i !== q.at) q.onAt(i); }
  return <View style={styles.trace}><View testID={testID} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: say(at) }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => onAt(Math.max(0, Math.min(dots.length - 1, at + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))} onLayout={(e) => setW(e.nativeEvent.layout.width)} {...pan.panHandlers} style={{ height: h }}>
    {w ? <View pointerEvents="none"><Svg width={w} height={h}><Rule x1={x(at)} x2={x(at)} y1={0} y2={h} stroke={c.line} strokeWidth={2} /><Polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={chart.bar} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />{values.map((v, i) => (i === at ? null : <Circle key={i} cx={x(i)} cy={y(v)} r={4} fill={c.panel} stroke={chart.bar} strokeWidth={2} />))}<Circle cx={x(at)} cy={y(values[at])} r={11} fill={c.action} stroke={c.panel} strokeWidth={4} /></Svg></View> : null}
  </View><View style={styles.ends}><Txt role="caption" tone="soft">{dots[0].label}</Txt><Txt role="caption" tone="soft">{dots.length > 1 ? dots[dots.length - 1].label : ''}</Txt></View></View>;
}
const useStyles = makeStyles(() => ({ trace: { marginHorizontal: size.gutter }, ends: { flexDirection: 'row', justifyContent: 'space-between' } }));
