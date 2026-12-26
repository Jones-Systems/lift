// The looking glass. Its round window shows the page behind it again, enlarged, and slides that copy the other way, so
// it truly magnifies whatever it is over: the lemons, the shoe, the words. Drag it, or tap where it should go.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, type PanGesture } from 'react-native-gesture-handler';
import Reanimated, { useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { lens as L, type Material, type ScenePalette } from './scenetokens';

export type GlassAt = Readonly<{ x: SharedValue<number>; y: SharedValue<number>; r: SharedValue<number>; zoom: SharedValue<number>; held: SharedValue<number>;
  /** The glass stays below this line while it is moving by itself, so it never crosses the words. */
  floor: SharedValue<number>; free: SharedValue<boolean> }>;

/** Laid out once at its largest and only ever scaled down, so the picture inside stays sharp while it grows. */
const MAX_R = L.r[L.r.length - 1];
export const MAX_ZOOM = L.zoom[L.zoom.length - 1];

/** Turned wood or metal: lit along one edge, dark along the other. */
function Turned({ id, of }: { id: string; of: Material }) {
  return <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={of[0]} /><Stop offset="0.4" stopColor={of[1]} /><Stop offset="1" stopColor={of[2]} /></LinearGradient>;
}

export function Glass({ at, p, drag, children }: { at: GlassAt; p: ScenePalette; drag: PanGesture; children: ReactNode }) {
  const box = MAX_R + L.rim + L.pad;
  const y = useDerivedValue(() => (at.free.value ? at.y.value : Math.max(at.y.value, at.floor.value + (at.r.value / MAX_R) * box)));
  const whole = useAnimatedStyle(() => ({
    transform: [{ translateX: at.x.value - box }, { translateY: y.value - box }, { scale: (at.r.value / MAX_R) * (1 + (L.lift - 1) * at.held.value) }],
  }));
  const shadow = useAnimatedStyle(() => ({ transform: [{ translateX: L.shadowX * (1 + at.held.value) }, { translateY: L.shadowY * (1 + at.held.value) }] }));
  const inside = useAnimatedStyle(() => {
    const k = (at.zoom.value * MAX_R) / (MAX_ZOOM * at.r.value);
    return { transform: [{ translateX: MAX_R - at.x.value * MAX_ZOOM * k }, { translateY: MAX_R - y.value * MAX_ZOOM * k }, { scale: k }] };
  });
  const side = box * 2 + L.handle;
  // The handle is drawn pointing right and turned to the lower right.
  const from = MAX_R + L.rim * 0.6;
  const neck = from + L.ferrule;
  const end = MAX_R + L.rim + L.handle;
  const w = L.handleWidth / 2;
  const handle = `M${neck} ${-w * 0.62} C${neck + 20} ${-w * 0.7} ${end - 34} ${-w} ${end - w} ${-w} A${w} ${w} 0 0 1 ${end - w} ${w} C${end - 34} ${w} ${neck + 20} ${w * 0.7} ${neck} ${w * 0.62} Z`;
  const ferrule = `M${from} ${-w * 0.62} H${neck + 2} V${w * 0.62} H${from} Z`;
  const edge = p.lineWidth;
  const pen = { stroke: edge ? p.line : 'none', strokeWidth: edge, strokeLinejoin: 'round' as const };
  return (
    <GestureDetector gesture={drag}>
    <Reanimated.View testID="ets-glass" style={[s.at, { width: side, height: side, transformOrigin: [box, box, 0] }, whole]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Reanimated.View style={[s.at, shadow]}>
        <Svg width={side} height={side}>
          <G transform={`translate(${box} ${box}) rotate(45)`}><Path d={handle} fill={p.lensShadow} /><Path d={ferrule} fill={p.lensShadow} /></G>
          <Circle cx={box} cy={box} r={MAX_R + L.rim * 0.5} stroke={p.lensShadow} strokeWidth={L.rim} fill="none" />
        </Svg>
      </Reanimated.View>
      <View style={s.at}>
        <Svg width={side} height={side}>
          <Defs><Turned id="ets-handle" of={p.handle} /><Turned id="ets-ferrule" of={p.ferrule} /></Defs>
          <G transform={`translate(${box} ${box}) rotate(45)`}>
            <Path d={ferrule} fill="url(#ets-ferrule)" {...pen} />
            <Path d={`M${from + 8} ${-w * 0.62} V${w * 0.62} M${neck - 3} ${-w * 0.62} V${w * 0.62}`} stroke={p.ferrule[2]} strokeWidth={1.2} strokeOpacity={0.7} />
            <Path d={handle} fill="url(#ets-handle)" {...pen} />
          </G>
        </Svg>
      </View>
      <View style={[s.window, { left: L.rim + L.pad, top: L.rim + L.pad, width: MAX_R * 2, height: MAX_R * 2, borderRadius: MAX_R, backgroundColor: p.wall }]}>
        <Reanimated.View style={[s.at, s.corner, inside]}>{children}</Reanimated.View>
      </View>
      <View style={s.at}>
        <Svg width={box * 2} height={box * 2}>
          {edge ? <Circle cx={box} cy={box} r={MAX_R + L.rim * 0.5} stroke={p.line} strokeWidth={L.rim + edge * 1.6} fill="none" /> : null}
          <Circle cx={box} cy={box} r={MAX_R + L.rim * 0.5} stroke={p.rimDeep} strokeWidth={L.rim} fill="none" />
          <Circle cx={box - 0.8} cy={box - 0.8} r={MAX_R + L.rim * 0.56} stroke={p.rim} strokeWidth={L.rim * 0.58} fill="none" />
          <Circle cx={box} cy={box} r={MAX_R + L.bezel * 0.5} stroke={p.bezel} strokeWidth={L.bezel} fill="none" />
          <Path d={arcAt(box, MAX_R + L.rim * 0.62, 192, 256)} stroke={p.rimLit} strokeWidth={L.rim * 0.16} strokeLinecap="round" fill="none" />
          <Path d={arcAt(box, MAX_R * 0.89, 200, 232)} stroke={p.shine} strokeWidth={L.rim * 0.36} strokeLinecap="round" fill="none" />
        </Svg>
      </View>
    </Reanimated.View>
    </GestureDetector>
  );
}

function arcAt(mid: number, r: number, from: number, to: number): string {
  const point = (deg: number) => `${mid + r * Math.cos((deg * Math.PI) / 180)} ${mid + r * Math.sin((deg * Math.PI) / 180)}`;
  return `M${point(from)} A${r} ${r} 0 0 1 ${point(to)}`;
}

const s = StyleSheet.create({
  at: { position: 'absolute', left: 0, top: 0 },
  window: { position: 'absolute', overflow: 'hidden' },
  corner: { transformOrigin: 'top left' },
});
