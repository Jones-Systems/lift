// The picture the opening screens share. The whole screen is the scene: words in the open sky, the person on the
// crest of a pale hill, and the controls lying on that hill, so nothing to read ever sits on a band.
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { Easing, ReduceMotion, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOX } from '../poses';
import type { ScreenProps } from '../page';
import type { StripeColor } from '../shapes/shape';
import { easy, edge, ink, round, size as sizes, sp, stripe, white } from '../tokens';
import { Tap, Txt, useUi } from '../ui';
import { card, hill, pops } from './opening.tokens';

const HOP = { mass: 1, stiffness: 210, damping: 15, reduceMotion: ReduceMotion.Never } as const;

type SceneProps = Pick<ScreenProps, 'setStage' | 'scrollY'> & {
  /** Words above the picture. */
  top: ReactNode;
  /** Draws the person at the size that fits; the scene stands it on the crest. */
  figure?: (size: number) => ReactNode;
  /** Share of the picture's height the person's box takes. */
  fit?: number;
  /** Extra art or marks inside the picture, in its own coordinates. */
  over?: (width: number, height: number) => ReactNode;
  /** What lies on the hill. */
  children: ReactNode;
  late?: boolean; minStage?: number; shift?: number;
};

export function Scene({ top, figure, fit = 0.84, over, children, setStage, scrollY, late = false, minStage, shift = 0 }: SceneProps) {
  const ui = useUi();
  const insets = useSafeAreaInsets();
  const [box, setBox] = useState({ y: 0, height: 0 });
  // Words may change length from beat to beat; the picture keeps the room it was given so nobody is resized mid-move.
  const [held, setHeld] = useState({ scale: ui.scale, width: ui.width, height: 0 });
  const kept = held.scale === ui.scale && held.width === ui.width ? held.height : 0;
  useEffect(() => { if (box.height) setStage(box.y, box.height); }, [box, setStage]);
  const onScroll = useAnimatedScrollHandler((e) => { scrollY.value = e.contentOffset.y; });
  const rise = useSharedValue(ui.reduce ? 1 : 0);
  useEffect(() => { if (!ui.reduce) rise.value = withSpring(1, HOP); }, [rise, ui.reduce]);
  const ground = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.72 + rise.value * 0.28 }] }));
  const w = ui.width;
  const size = box.height ? Math.min(w * 0.92, (box.height * fit * BOX.w) / BOX.ground) : 0;
  const k = size / BOX.w;
  const sink = (BOX.h - BOX.ground) * k + hill.dip;
  const swell = Math.min(hill.crest * 2, box.height * 0.27);
  const crest = `M0 ${hill.crest - 6}C${w * 0.18} 14 ${w * 0.36} 2 ${w * 0.55} 2S${w * 0.88} 12 ${w} 30`;
  return (
    <Reanimated.ScrollView onScroll={onScroll} scrollEventThrottle={16} style={s.fill} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" bounces={false}>
      <View style={[s.top, { minHeight: kept }]} onLayout={(e) => { const height = Math.floor(e.nativeEvent.layout.height); if (height > kept) setHeld({ scale: ui.scale, width: ui.width, height }); }}>{top}</View>
      <View style={[s.stage, { minHeight: minStage ?? (figure ? (ui.short && !ui.large ? card.stageShort : card.stageMin * (ui.large ? 1.4 : 1)) : 0) }]} pointerEvents="box-none"
        onLayout={(e) => { const { y, height } = e.nativeEvent.layout; if (Math.abs(y - box.y) > 1 || Math.abs(height - box.height) > 1) setBox({ y, height }); }}>
        {over && box.height ? <View style={StyleSheet.absoluteFill} pointerEvents="box-none">{over(w, box.height)}</View> : null}
        {figure && size > 40 ? <View pointerEvents="none" style={[s.figure, { bottom: -sink, left: (w - size) / 2 + shift * w }]}>{figure(size)}</View> : null}
      </View>
      <View style={[s.ground, { paddingBottom: insets.bottom + sp.s12 }]}>
        <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.root, ground]}>
          <Svg width={w} height={swell + hill.crest} style={[s.back, { top: -swell }]}>
            <Path d={`M${w * 0.24} ${swell + 24}C${w * 0.48} ${swell * 0.56} ${w * 0.74} ${swell * 0.06} ${w} ${swell * 0.15}V${swell + hill.crest}H${w * 0.24}Z`} fill={ui.easier ? stripe.cream : late ? hill.backLate : hill.back} />
          </Svg>
          <Svg width={w} height={hill.crest + 2} style={s.back}>
            <Path d={`${crest}V${hill.crest + 2}H0Z`} fill={hill.front} />
            {ui.easier ? <Path d={crest} stroke={ui.ink} strokeWidth={easy.edge} fill="none" /> : null}
          </Svg>
          <View style={s.soil} />
        </Reanimated.View>
        <View style={s.content}>{children}</View>
      </View>
    </Reanimated.ScrollView>
  );
}

/** A small underlined way out. Two of them share a line even on a narrow phone. */
export function Out({ label, onPress, testID, pill = false }: { label: string; onPress: () => void; testID?: string; pill?: boolean }) {
  const ui = useUi();
  return <Tap label={label} onPress={onPress} testID={testID} style={[s.out, pill && [s.pill, { borderColor: ui.ink }]]}><Txt role="meta" align="center" style={pill ? undefined : s.under}>{label}</Txt></Tap>;
}

/** Short pieces of stripe thrown out from one point, once. They fall and are gone; nothing waits for them. */
export function Burst({ x, y, reach, colors, count = 16, reduce }: { x: number; y: number; reach: number; colors: readonly StripeColor[]; count?: number; reduce: boolean }) {
  const p = useSharedValue(0);
  const [flying, setFlying] = useState(!reduce);
  useEffect(() => { const timer = setTimeout(() => setFlying(false), 1400); return () => clearTimeout(timer); }, []);
  useEffect(() => { if (!reduce) p.value = withTiming(1, { duration: 1300, easing: Easing.linear, reduceMotion: ReduceMotion.Never }); }, [p, reduce]);
  if (!flying) return null;
  return <View pointerEvents="none" style={[s.burst, { left: x, top: y }]}>{Array.from({ length: count }, (_, i) => <Piece key={i} i={i} count={count} p={p} reach={reach} color={stripe[colors[i % colors.length]]} />)}</View>;
}
function Piece({ i, count, p, reach, color }: { i: number; count: number; p: SharedValue<number>; reach: number; color: string }) {
  const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.19;
  const far = reach * (0.72 + ((i * 37) % 11) / 24);
  const spin = ((i % 5) - 2) * 130;
  const motion = useAnimatedStyle(() => {
    const out = 1 - Math.pow(1 - Math.min(1, p.value * 1.5), 3);
    return { transform: [{ translateX: Math.cos(angle) * far * out }, { translateY: Math.sin(angle) * far * 0.56 * out - reach * 0.1 * out + p.value * p.value * reach * 0.26 }, { rotate: `${(angle * 180) / Math.PI + 90 + spin * p.value}deg` }, { scale: Math.min(1, p.value * 9) * Math.min(1, (1 - p.value) * 3.2) }] };
  });
  return <Reanimated.View style={[s.piece, { height: i % 2 ? pops.long : pops.short, backgroundColor: color }, motion]} />;
}

/** Something round that jumps into place: the count in, a finished repetition, the medal. */
export function Hop({ children, style, delay = 0, leave }: { children: ReactNode; style?: object; delay?: number; leave?: number }) {
  const { reduce } = useUi();
  const v = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    const land = withDelay(delay, withSpring(1, { mass: 1, stiffness: 320, damping: 12, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
    v.value = leave ? withSequence(land, withDelay(leave, withTiming(0, { duration: 180, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never)) : land;
  }, [delay, leave, reduce, v]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: v.value }, { rotate: `${(1 - v.value) * -14}deg` }] }));
  return <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>;
}
export const disc = { alignItems: 'center', justifyContent: 'center', backgroundColor: white, borderColor: ink } as const;

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  top: { paddingHorizontal: sizes.gutter, paddingBottom: sp.s8, width: '100%', maxWidth: sizes.maxWidth, alignSelf: 'center' },
  stage: { flex: 1, zIndex: 1 },
  back: { position: 'absolute', left: 0, top: 0 },
  // The hill grows up from the bottom edge, so it can spring without leaving a gap.
  root: { transformOrigin: 'bottom' },
  figure: { position: 'absolute' },
  ground: { paddingTop: hill.crest - sp.s16 },
  soil: { position: 'absolute', left: 0, right: 0, top: hill.crest, bottom: 0, backgroundColor: hill.front },
  content: { paddingHorizontal: sizes.gutter, gap: sp.s8, width: '100%', maxWidth: sizes.maxWidth, alignSelf: 'center' },
  out: { minHeight: sizes.dot, justifyContent: 'center', paddingHorizontal: sp.s8 },
  pill: { backgroundColor: white, borderRadius: round.pill, borderWidth: edge.thin, paddingHorizontal: sp.s16 },
  under: { textDecorationLine: 'underline' },
  burst: { position: 'absolute' },
  piece: { position: 'absolute', width: pops.wide, borderRadius: pops.wide / 2, marginLeft: -pops.wide / 2, marginTop: -pops.long / 2 },
});
