// The looking glass. Its round window shows the page behind it again, enlarged, and slides that copy the other way, so
// it truly magnifies whatever it is over: the lemons, the shoe, the words. Drag it, or tap where it should go.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, type PanGesture } from 'react-native-gesture-handler';
import Reanimated, { useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { lens as L, type ScenePalette } from './scenetokens';

export type GlassAt = Readonly<{ x: SharedValue<number>; y: SharedValue<number>; r: SharedValue<number>; zoom: SharedValue<number>; held: SharedValue<number>;
  /** The glass stays below this line while it is moving by itself, so it never crosses the words. */
  floor: SharedValue<number>; free: SharedValue<boolean> }>;

/** Laid out once at its largest and only ever scaled down, so the picture inside stays sharp while it grows. */
const MAX_R = L.r[L.r.length - 1];
export const MAX_ZOOM = L.zoom[L.zoom.length - 1];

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
  const arm = (d: number) => box + d * Math.SQRT1_2;
  const from = arm(MAX_R + L.rim * 0.4);
  const to = arm(MAX_R + L.rim + L.handle);
  const ferrule = arm(MAX_R + L.rim + L.handle * 0.24);
  const handle = `M${from} ${from} L${to} ${to}`;
  const edge = p.lineWidth;
  return (
    <GestureDetector gesture={drag}>
    <Reanimated.View testID="ets-glass" style={[s.at, { width: side, height: side, transformOrigin: [box, box, 0] }, whole]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Reanimated.View style={[s.at, shadow]}>
        <Svg width={side} height={side}>
          <Path d={handle} stroke={p.lensShadow} strokeWidth={L.handleWidth} strokeLinecap="round" />
          <Circle cx={box} cy={box} r={MAX_R + L.rim * 0.5} stroke={p.lensShadow} strokeWidth={L.rim} fill="none" />
        </Svg>
      </Reanimated.View>
      <View style={s.at}>
        <Svg width={side} height={side}>
          {edge ? <Path d={handle} stroke={p.line} strokeWidth={L.handleWidth + edge * 2.4} strokeLinecap="round" /> : null}
          <Path d={handle} stroke={p.handleDeep} strokeWidth={L.handleWidth} strokeLinecap="round" />
          <G transform="translate(2.5 -2.5)"><Path d={handle} stroke={p.handle} strokeWidth={L.handleWidth - 7} strokeLinecap="round" /></G>
          <Path d={`M${from} ${from} L${ferrule} ${ferrule}`} stroke={p.ferrule} strokeWidth={L.handleWidth + 3} />
        </Svg>
      </View>
      <View style={[s.window, { left: L.rim + L.pad, top: L.rim + L.pad, width: MAX_R * 2, height: MAX_R * 2, borderRadius: MAX_R, backgroundColor: p.sky }]}>
        <Reanimated.View style={[s.at, s.corner, inside]}>{children}</Reanimated.View>
      </View>
      <View style={s.at}>
        <Svg width={box * 2} height={box * 2}>
          {edge ? <Circle cx={box} cy={box} r={MAX_R + L.rim * 0.5} stroke={p.line} strokeWidth={L.rim + edge * 1.6} fill="none" /> : null}
          <Circle cx={box} cy={box} r={MAX_R + L.rim * 0.5} stroke={p.rimDeep} strokeWidth={L.rim} fill="none" />
          <Circle cx={box - 1.5} cy={box - 1.5} r={MAX_R + L.rim * 0.52} stroke={p.rim} strokeWidth={L.rim * 0.62} fill="none" />
          <Path d={arcAt(box, MAX_R + L.rim * 0.55, 198, 250)} stroke={p.rimLit} strokeWidth={L.rim * 0.3} strokeLinecap="round" fill="none" />
          <Path d={arcAt(box, MAX_R * 0.86, 198, 232)} stroke={p.shine} strokeWidth={L.rim * 0.5} strokeLinecap="round" fill="none" />
          <Path d={arcAt(box, MAX_R * 0.86, 241, 246)} stroke={p.shine} strokeWidth={L.rim * 0.5} strokeLinecap="round" fill="none" />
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
