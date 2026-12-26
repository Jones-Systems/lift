// One luminous arc dial: light runs along the arc to the value. Big minus and plus buttons sit at its two ends, and the arc
// itself can be dragged round. Reps are beads of light, one each; weight is one unbroken line of light.
import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Circle, Path, Svg } from 'react-native-svg';
import Reanimated, { runOnJS, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { useStage } from '../t09t10core/stage';
import { ease, Halo, Icon, RoundBtn, Txt, useScale10 } from './kit';
import { g, type10 } from './kit.tokens';
import { dt, tint, w } from './Workout.tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const ACircle = Reanimated.createAnimatedComponent(Circle);
const RAD = Math.PI / 180;

export function dialHeight(width: number, compact: boolean) {
  const edge = compact ? dt.edgeCompact : dt.edge;
  const r = width / 2 - edge;
  const button = compact ? dt.buttonCompact : dt.button;
  return edge + r + r * Math.sin((180 - dt.from) * RAD) + dt.drop + button;
}

export function Dial({ width, value, min, max, step, beads, color, press, unit, spoken, fewer, more, onChange, testID }: {
  width: number; value: number; min: number; max: number; step: number; beads?: boolean; color: string; press: string;
  unit: string; spoken: string; fewer: string; more: string; onChange: (value: number) => void; testID: string;
}) {
  const { reduce, compact } = useStage();
  const { of, large } = useScale10();
  const edge = compact ? dt.edgeCompact : dt.edge;
  const r = width / 2 - edge;
  const cx = width / 2;
  const cy = edge + r;
  const button = compact ? dt.buttonCompact : dt.button;
  const top = Math.max(max, value);
  const share = Math.min(1, value / top);
  const lit = useSharedValue(reduce ? share : 0);
  useEffect(() => { lit.value = reduce ? share : withTiming(share, { duration: 380, easing: ease }); }, [share, reduce, lit]);
  const point = (at: number) => { const angle = (dt.from + dt.sweep * at) * RAD; return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)] as const; };
  const [x0, y0] = point(0);
  const [x1, y1] = point(1);
  const arc = `M${x0} ${y0} A${r} ${r} 0 ${dt.sweep > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  const length = r * dt.sweep * RAD;
  const line = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - lit.value) }));
  const head = useAnimatedProps(() => { const angle = (dt.from + dt.sweep * lit.value) * RAD; return { cx: cx + r * Math.cos(angle), cy: cy + r * Math.sin(angle) }; });

  // Dragging round the arc. The newest picked value is kept here so quick moves never add up twice.
  const picked = useSharedValue(value);
  const latest = useRef(onChange);
  latest.current = onChange;
  useEffect(() => { picked.value = value; }, [value, picked]);
  const pick = useRef((next: number) => latest.current(next)).current;
  const drag = Gesture.Pan().minDistance(5).enabled(!large)
    .onUpdate((event) => {
      let angle = Math.atan2(event.y - cy, event.x - cx) / RAD;
      if (angle < 90) angle += 360;
      const next = Math.max(min, Math.min(top, Math.round((((angle - dt.from) / dt.sweep) * top) / step) * step));
      if (next !== picked.value) { picked.value = next; runOnJS(pick)(next); }
    });
  // Numbers grow with the text setting, but always stay inside their arc.
  const size = Math.min(type10.number.fontSize * of('number'), r * dt.number);
  const small = Math.min(type10.label.fontSize * of('label'), Math.max(type10.label.fontSize, r * dt.unit));
  const text = Number.isInteger(value) ? String(value) : value.toFixed(1);
  const height = dialHeight(width, compact);
  const bodyweight = !beads && value === 0;
  const near = Math.max(dt.apart, x0 - button / 2);
  return (
    <View style={{ width, height }}>
      <View pointerEvents="none" style={[w.behind, { left: 0, top: cy - r, width, height: r * 1.7 }]}><Halo size={r * 2.1} color={color} opacity={0.2} /></View>
      <GestureDetector gesture={drag} touchAction={large ? 'pan-y' : 'none'}>
        <View style={{ width, height: cy + dt.handleArea }} testID={testID}>
          <Svg width={width} height={cy + dt.handleArea * 2}>
            <Path d={arc} stroke={g.faint} strokeOpacity={beads ? 0.18 : 0.42} strokeWidth={beads ? 2 : dt.stroke} strokeLinecap="round" fill="none" />
            <APath d={arc} stroke={color} strokeOpacity={0.2} strokeWidth={dt.glowStroke} strokeLinecap="round" fill="none" strokeDasharray={`${length} ${length + 60}`} animatedProps={line} />
            {beads ? null : <APath d={arc} stroke={color} strokeWidth={dt.stroke} strokeLinecap="round" fill="none" strokeDasharray={`${length} ${length + 60}`} animatedProps={line} />}
            {beads ? Array.from({ length: Math.round(top / step) }, (_, index) => {
              const [x, y] = point(((index + 1) * step) / top);
              const on = (index + 1) * step <= value;
              return <Circle key={index} cx={x} cy={y} r={on ? dt.bead : dt.beadOff} fill={on ? color : tint.bead} />;
            }) : null}
            <ACircle r={compact ? dt.headGlowCompact : dt.headGlow} fill={color} fillOpacity={0.28} animatedProps={head} />
            <ACircle r={dt.head} fill={tint.core} animatedProps={head} />
          </Svg>
        </View>
      </GestureDetector>
      <View pointerEvents="none" accessible accessibilityLabel={spoken} accessibilityLiveRegion="polite" style={[w.dialWords, { bottom: button - (compact ? dt.tuckCompact : dt.tuck) }, w.moon]}>
        {bodyweight ? <Txt role="strong" style={{ fontSize: small * 1.1, lineHeight: small * 1.5 }}>bodyweight</Txt> : <>
          <Txt role="number" style={{ fontSize: size, lineHeight: size * 1.08 }}>{text}</Txt>
          <Txt role="label" color={g.soft} style={{ fontSize: small, lineHeight: small * 1.3 }}>{unit}</Txt>
        </>}
      </View>
      <View style={[w.dialBtn, { left: near, bottom: 0 }]}><RoundBtn icon="minus" size={button} tint={press} ink={color} label={fewer} disabled={value <= min} onPress={() => onChange(Math.max(min, value - step))} testID={`${testID}-less`} /></View>
      <View style={[w.dialBtn, { right: near, bottom: 0 }]}><RoundBtn icon="plus" size={button} tint={press} ink={color} label={more} onPress={() => onChange(value + step)} testID={`${testID}-more`} /></View>
    </View>
  );
}

/** In place of a weight dial when a move needs no weight: a calm little moon. */
export function BodyweightMoon({ width, height, color }: { width: number; height: number; color: string }) {
  const { of } = useScale10();
  const word = type10.strong.fontSize * Math.min(of('strong'), 1.5);
  return (
    <View style={[w.moon, { width, height }]} accessible accessibilityLabel="Bodyweight. No weight needed.">
      <View pointerEvents="none" style={w.behind}><Halo size={width} color={color} opacity={0.42} /></View>
      <Icon name="person-standing" size={34} color={color} />
      <Txt role="strong" align="center" style={{ fontSize: word, lineHeight: word * 1.4 }}>bodyweight</Txt>
      <Txt role="label" color={g.soft} align="center" style={{ fontSize: word * 0.88, lineHeight: word * 1.2 }}>just you</Txt>
    </View>
  );
}
