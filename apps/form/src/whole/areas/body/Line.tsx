// A quiet line over time. Touch or drag to read any point; it starts on the newest.
import { useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Circle, Line as Rule, Path } from 'react-native-svg';
import { Txt } from '../../kit';
import { makeStyles, space, useLook } from '../../look';
import { sizes } from './tokens';

export type Dot = { key: string; /** Under the line. */ label: string; /** When picked. */ long: string; value: number };
/** Oldest first. `say` writes a value, `under` adds a line below the picked one. */
export function Line({ dots, say, under, low }: { dots: readonly Dot[]; say: (n: number) => string; under?: string; /** A small one, inside a row that opened. */ low?: boolean }) {
  const styles = useStyles(), { c } = useLook(), [wide, setWide] = useState(0), [at, setAt] = useState<number | null>(null), tall: number = low ? sizes.flat.height : sizes.line.height, pad = sizes.touch, on = Math.min(at ?? dots.length - 1, dots.length - 1), now = useRef({ wide, n: dots.length }); now.current = { wide, n: dots.length };
  const values = dots.map((d) => d.value), least = Math.min(...values), most = Math.max(...values), room = Math.max(most - least, Math.abs(most) * 0.02) * 0.25, from = least - room, to = most + room;
  const x = (i: number) => (dots.length < 2 ? wide / 2 : pad + (i / (dots.length - 1)) * (wide - pad * 2)), y = (v: number) => pad + (1 - (v - from) / (to - from)) * (tall - pad * 2);
  const near = (px: number) => { const { wide: w, n } = now.current; if (w && n) setAt(Math.max(0, Math.min(n - 1, Math.round(((px - pad) / (w - pad * 2)) * (n - 1))))); }, start = useRef(0);
  // Sideways reads the line; up and down still scrolls the page.
  const pan = useRef(PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy), onPanResponderGrant: (e) => { start.current = e.nativeEvent.locationX; near(start.current); }, onPanResponderMove: (_, g) => near(start.current + g.dx) })).current;
  if (!dots.length) return null;
  const step = (by: number) => setAt(Math.max(0, Math.min(dots.length - 1, on + by)));
  return <View style={styles.chart}>
    <View accessibilityLiveRegion="polite"><Txt role={low ? 'sectionTitle' : 'stat'} digits>{say(dots[on].value)}</Txt><Txt tone="soft">{on === dots.length - 1 && under ? `${dots[on].long}. ${under}` : dots[on].long}</Txt></View>
    <View testID="line" accessible accessibilityRole="adjustable" accessibilityLabel="Over time" accessibilityValue={{ text: `${dots[on].long}, ${say(dots[on].value)}` }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)} onLayout={(e) => setWide(e.nativeEvent.layout.width)} {...pan.panHandlers} style={{ height: tall }}>
      {wide ? <View pointerEvents="none"><Svg width={wide} height={tall}>
        {[most, least].map((v, i) => <Rule key={i} x1={pad} x2={wide - pad} y1={y(v)} y2={y(v)} stroke={c.line} strokeWidth={1} />)}
        {at !== null && at !== dots.length - 1 ? <Rule x1={x(on)} x2={x(on)} y1={pad} y2={tall - pad} stroke={c.stageDeep} strokeWidth={sizes.stroke} /> : null}
        <Path d={dots.map((d, i) => `${i ? 'L' : 'M'}${x(i)} ${y(d.value)}`).join(' ')} stroke={c.action} strokeWidth={sizes.stroke} strokeLinejoin="round" strokeLinecap="round" fill="none" />
        <Circle cx={x(on)} cy={y(dots[on].value)} r={sizes.dot.radius} fill={c.action} stroke={c.page} strokeWidth={sizes.dot.ring} />
      </Svg></View> : null}
    </View>
    <View style={styles.ends}><Txt role="caption" tone="soft">{dots[0].label}</Txt><Txt role="caption" tone="soft">{dots[dots.length - 1].label}</Txt></View>
  </View>;
}
const useStyles = makeStyles(() => ({ chart: { gap: space.s8 }, ends: { flexDirection: 'row', justifyContent: 'space-between' } }));
