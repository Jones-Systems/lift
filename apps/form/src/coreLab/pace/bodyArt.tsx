import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { p, Txt, useLarge } from './kit';
import { run, settle, Stride, useStill } from './motion';
import { Standing } from './standing';
import { FigureCredit } from './TurnFigure';

/** The frame around a sample view, and where the marks go as shares of the picture. */
const b = {
  ratio: 1.12, most: 352, share: 0.36, fill: 0.94, crop: 0.86, lower: 0.032, dot: 14, line: 1.5, label: 0.06, word: 72, from: 0.3, drawn: 700,
  rows: [0.16, 0.38, 0.6],
  front: [[0.29, 0.235], [0.272, 0.385], [0.262, 0.5]],
  right: [[0.42, 0.24], [0.42, 0.385], [0.475, 0.505]],
  measure: { least: 170, most: 280 },
} as const;
const names = ['Shoulder', 'Elbow', 'Wrist'];
const Drawn = Animated.createAnimatedComponent(Path);

/** A fine line that draws from its start. */
function Line({ d, length, wait = 0 }: { d: string; length: number; wait?: number }) {
  const still = useStill();
  const along = useSharedValue(still ? 1 : 0);
  useEffect(() => { along.value = still ? 1 : withDelay(wait, withTiming(1, run(b.drawn))); }, [along, still, wait]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - along.value) }));
  return <Drawn d={d} fill="none" stroke={p.theme.accent} strokeWidth={b.line} strokeDasharray={[length, length]} animatedProps={props} />;
}

/** A dot on a joint. It slides when its place is edited. */
function Dot({ x, y }: { x: number; y: number }) {
  const still = useStill();
  const top = useSharedValue(y);
  useEffect(() => { top.value = still ? y : withSpring(y, settle); }, [still, top, y]);
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: top.value - b.dot / 2 }] }));
  return <Animated.View style={[s.dot, { left: x - b.dot / 2 }, place]} />;
}

/** One sample view: the person inside a frame, with named dots on the right arm, or cut off above the feet. */
export function SampleView({ pose, marks, cropped, lowerElbow }: { pose: 'front' | 'right'; marks: boolean; cropped: boolean; lowerElbow: boolean }) {
  const [width, setWidth] = useState(0);
  const large = useLarge();
  const screen = useWindowDimensions();
  const height = width / b.ratio;
  const tall = height * b.fill;
  const left = (width - tall / 2) / 2 + (marks && !large ? width * 0.1 : 0);
  const top = (height - tall) / 2;
  const at = b[pose].map(([x, y], i) => [left + x * tall / 2, top + (y + (i === 1 && lowerElbow ? b.lower : 0)) * tall] as const);
  return (
    <View style={[s.outer, { maxWidth: Math.min(b.most, screen.height * b.share * b.ratio) }]}>
      <View style={s.frame} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && <>
          <View style={[s.view, { height: height * (cropped ? b.crop : 1) }]}>
            <View style={{ position: 'absolute', left, top }}><Standing side={pose === 'front' ? 'front' : 'side'} height={tall} /></View>
          </View>
          {cropped && <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
            <Path d={`M${width * 0.12} ${height * b.crop}H${width * 0.88}`} stroke={p.theme.accent} strokeWidth={b.line * 1.5} strokeDasharray={[8, 6]} />
          </Svg>}
          {marks && !large && <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
            {at.map(([x, y], i) => <Line key={names[i]} d={`M${Math.max(width * b.from, width * b.label + b.word)} ${height * b.rows[i]}L${x} ${y}`} length={width} wait={i * 120} />)}
          </Svg>}
          {marks && at.map(([x, y], i) => <Dot key={names[i]} x={x} y={y} />)}
          {marks && !large && names.map((name, i) => (
            <View key={name} style={[s.label, { left: width * b.label, top: height * b.rows[i] - p.type.detail[1] / 2 }]}><Txt role="detail">{name}</Txt></View>
          ))}
        </>}
      </View>
      <FigureCredit />
    </View>
  );
}

/** The person with two fine lines beside them: height, and the length of an arm. */
export function Measured({ height }: { height: number }) {
  const tall = Math.max(b.measure.least, Math.min(b.measure.most, height));
  const x = tall * 0.7;
  const arm = tall * 0.1;
  return (
    <View style={s.measured} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Stride from="right" far={16}>
        <View style={{ width: tall * 0.8, height: tall }}>
          <View style={s.person}><Standing side="front" height={tall} /></View>
          <Svg style={StyleSheet.absoluteFill} width={tall * 0.8} height={tall}>
            <Line d={`M${x - 6} ${tall * 0.955}H${x + 6}M${x} ${tall * 0.955}V${tall * 0.055}M${x - 6} ${tall * 0.055}H${x + 6}`} length={tall} />
            <Line d={`M${arm} ${tall * 0.24}V${tall * 0.56}`} length={tall * 0.32} wait={260} />
            <Path d={`M${arm - 5} ${tall * 0.24}H${arm + 5}M${arm - 5} ${tall * 0.56}H${arm + 5}`} stroke={p.theme.accent} strokeWidth={b.line} />
          </Svg>
        </View>
      </Stride>
      <FigureCredit />
    </View>
  );
}

const s = StyleSheet.create({
  outer: { width: '100%', alignSelf: 'center', gap: p.space.xs, alignItems: 'flex-end' },
  frame: { width: '100%', aspectRatio: b.ratio, borderRadius: p.radius.l, backgroundColor: p.theme.soft, overflow: 'hidden' },
  view: { overflow: 'hidden' },
  dot: { position: 'absolute', top: 0, width: b.dot, height: b.dot, borderRadius: b.dot, backgroundColor: p.theme.accent, borderWidth: p.size.ring, borderColor: p.theme.onAction },
  label: { position: 'absolute' },
  measured: { alignItems: 'center' },
  person: { position: 'absolute', left: '18.75%', top: 0 },
});
