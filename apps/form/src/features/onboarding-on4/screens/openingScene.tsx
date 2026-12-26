// The picture the opening screens share. The whole screen is the scene: words in the open sky, the person on the
// crest of a pale hill, and the controls lying on that hill, so nothing to read ever sits on a band.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Reanimated, { cancelAnimation, Easing, ReduceMotion, useAnimatedProps, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOX } from '../poses';
import type { ScreenProps } from '../page';
import { bandPath, nodes, NODES } from '../shapes/curve';
import type { BandShape } from '../shapes/shape';
import { easy, edge, round, size as sizes, sp, stripe, white } from '../tokens';
import { Tap, Txt, useUi } from '../ui';
import { card, glow, hill } from './opening.tokens';

const APath = Reanimated.createAnimatedComponent(Path);
/** One settle, no bounce: the way everything on these screens arrives. */
export const SETTLE = { mass: 1, stiffness: 120, damping: 21, reduceMotion: ReduceMotion.Never } as const;

type SceneProps = Pick<ScreenProps, 'setStage' | 'scrollY'> & {
  /** Words above the picture. */
  top: ReactNode;
  /** Draws the person at the size that fits; the scene stands it on the crest. */
  figure?: (size: number) => ReactNode;
  /** Share of the picture's height the person's box takes. */
  fit?: number;
  /** Extra art or marks inside the picture, in its own coordinates. */
  over?: (width: number, height: number) => ReactNode;
  /** Pieces of the stripe drawn by the screen itself: behind the person and the hill, over the stripe. */
  under?: (width: number, height: number) => ReactNode;
  /** What lies on the hill. */
  children: ReactNode;
  late?: boolean; minStage?: number; shift?: number;
};

export function Scene({ top, figure, fit = 0.84, over, under, children, setStage, scrollY, late = false, minStage, shift = 0 }: SceneProps) {
  const ui = useUi();
  const insets = useSafeAreaInsets();
  const [box, setBox] = useState({ y: 0, height: 0 });
  // Words may change length from beat to beat; the picture keeps the room it was given so nobody is resized mid-move.
  const [held, setHeld] = useState({ scale: ui.scale, width: ui.width, height: 0 });
  const kept = held.scale === ui.scale && held.width === ui.width ? held.height : 0;
  useEffect(() => { if (box.height) setStage(box.y, box.height); }, [box, setStage]);
  const onScroll = useAnimatedScrollHandler((e) => { scrollY.value = e.contentOffset.y; });
  const rise = useSharedValue(ui.reduce ? 1 : 0);
  useEffect(() => { if (!ui.reduce) rise.value = withSpring(1, SETTLE); }, [rise, ui.reduce]);
  const ground = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.72 + rise.value * 0.28 }] }));
  const w = ui.width;
  const size = box.height ? Math.min(w * 0.92, (box.height * fit * BOX.w) / BOX.ground) : 0;
  const k = size / BOX.w;
  const sink = (BOX.h - BOX.ground) * k + hill.dip;
  // On the win the far hill stays low, so the whole loop can be seen.
  const swell = Math.min(hill.crest * 2, box.height * 0.27) * (late ? 0.3 : 1);
  const crest = `M0 ${hill.crest - 6}C${w * 0.18} 14 ${w * 0.36} 2 ${w * 0.55} 2S${w * 0.88} 12 ${w} 30`;
  return (
    <Reanimated.ScrollView onScroll={onScroll} scrollEventThrottle={16} style={s.fill} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" bounces={false}>
      <View style={[s.top, { minHeight: kept }]} onLayout={(e) => { const height = Math.floor(e.nativeEvent.layout.height); if (height > kept) setHeld({ scale: ui.scale, width: ui.width, height }); }}>{top}</View>
      {under && box.height ? <View pointerEvents="none" style={[s.under, { top: box.y, height: box.height }]}>{under(w, box.height)}</View> : null}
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
  return <Tap label={label} onPress={onPress} testID={testID} style={[s.out, pill && [s.pill, { borderColor: ui.ink }]]}><Txt role="meta" align="center" style={pill ? undefined : s.line}>{label}</Txt></Tap>;
}

/** The stripe is drawn a little thinner on a low picture; pieces drawn here must match it. */
const scaleOf = (height: number) => Math.min(1.15, Math.max(0.5, height / 320));
/** Every band of a shape at rest or lifted, with its path and roughly how long that is. */
function lay(shape: BandShape, points: readonly number[], width: number, height: number) {
  const line = nodes(points), thick = shape.thick * scaleOf(height);
  const widths = shape.colors.map((_, i) => shape.widths?.[i] ?? 1), total = widths.reduce((a, b) => a + b, 0);
  let length = 0, before = 0;
  for (let i = 1; i < NODES; i += 1) length += Math.hypot((line[i * 2] - line[i * 2 - 2]) * width, (line[i * 2 + 1] - line[i * 2 - 1]) * height);
  const bands = shape.colors.map((color, i) => { const at = (before + widths[i] / 2 - total / 2) * thick * 0.97; before += widths[i]; return { color, wide: widths[i] * thick * 1.02, d: bandPath(line, width, height, at, 1) }; });
  return { line, length: length * 1.12, bands, half: (total * thick * 0.97) / 2 };
}
/** These pieces may rise above the picture, but go no lower than the hill's own edge, or the page would scroll. */
const sky = (height: number) => ({ position: 'absolute', left: 0, top: -height * 1.5 }) as const;

/** How long the one sweep on the win takes. */
export const SWEEP = 1500;
/** The whole stripe drawing itself along its line in one sweep, band just behind band. */
export function Sweep({ shape, width, height, wait }: { shape: BandShape; width: number; height: number; wait: number }) {
  const { bands, length } = useMemo(() => lay(shape, shape.lifted ?? shape.points, width, height), [shape, width, height]);
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(wait, withTiming(1, { duration: SWEEP, easing: Easing.bezier(0.5, 0.05, 0.25, 1), reduceMotion: ReduceMotion.Never }), ReduceMotion.Never);
    return () => cancelAnimation(p);
  }, [p, wait]);
  return (
    <Svg width={width} height={height * 2.5 + hill.crest} viewBox={`0 ${-height * 1.5} ${width} ${height * 2.5 + hill.crest}`} style={sky(height)}>
      {bands.map((b, i) => <Drawing key={b.color} d={b.d} length={length} wide={b.wide} color={stripe[b.color]} p={p} late={i * 0.035} />)}
    </Svg>
  );
}
function Drawing({ d, length, wide, color, p, late }: { d: string; length: number; wide: number; color: string; p: SharedValue<number>; late: number }) {
  const props = useAnimatedProps(() => { const k = Math.max(0, Math.min(1, p.value * (1 + late) - late)); return { strokeDashoffset: length * (1 - k), strokeWidth: k > 0 ? wide : 0 }; });
  return <APath animatedProps={props} d={d} stroke={color} strokeDasharray={[length, length]} strokeLinecap="butt" fill="none" />;
}

/** A light that runs once along the stripe, or along one band of it, and is gone. */
export function Glint({ shape, lifted = false, band, width, height, wait = 0 }: { shape: BandShape; lifted?: boolean; band?: number; width: number; height: number; wait?: number }) {
  const { bands, length } = useMemo(() => lay(shape, lifted ? shape.lifted ?? shape.points : shape.points, width, height), [shape, lifted, width, height]);
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(wait, withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never }), ReduceMotion.Never); return () => cancelAnimation(p); }, [p, wait]);
  const widest = bands.reduce((a, b, i) => (b.wide > bands[a].wide ? i : a), 0);
  const lit = bands[Math.min(bands.length - 1, band ?? widest)];
  const run = length * 0.3;
  const props = useAnimatedProps(() => ({ strokeDashoffset: run - p.value * (length + run), strokeOpacity: glow.light * Math.min(1, p.value * 8, (1 - p.value) * 5) }));
  return (
    <Svg width={width} height={height * 2.5 + hill.crest} viewBox={`0 ${-height * 1.5} ${width} ${height * 2.5 + hill.crest}`} style={sky(height)}>
      <APath animatedProps={props} d={lit.d} stroke={white} strokeWidth={Math.max(2.5, lit.wide * 0.14)} strokeDasharray={[run, length * 2]} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** The next band, not made yet: only its outline, lying along the outside of the stripe and moving with it. */
export function NextBand({ shape, width, height, drive, color, reduce }: { shape: BandShape; width: number; height: number; drive: SharedValue<number>; color: string; reduce: boolean }) {
  const { half } = useMemo(() => lay(shape, shape.points, width, height), [shape, width, height]);
  const rest = useMemo(() => nodes(shape.points), [shape]), up = useMemo(() => nodes(shape.lifted ?? shape.points), [shape]);
  const show = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (!reduce) show.value = withDelay(900, withTiming(1, { duration: 700, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never); }, [reduce, show]);
  const wide = glow.next;
  const at = (now: readonly number[], offset: number) => { 'worklet'; return bandPath(now, width, height, half + glow.gap + offset, 1); };
  const lie = () => { 'worklet'; return rest.map((v, i) => v + (up[i] - v) * drive.value); };
  const edges = useAnimatedProps(() => { const now = lie(); return { d: at(now, 0) + at(now, wide), strokeOpacity: show.value }; });
  const inside = useAnimatedProps(() => ({ d: at(lie(), wide / 2), strokeOpacity: show.value * glow.faint }));
  return (
    <Svg width={width} height={height * 2.5 + hill.crest} viewBox={`0 ${-height * 1.5} ${width} ${height * 2.5 + hill.crest}`} style={sky(height)}>
      <APath animatedProps={inside} stroke={white} strokeWidth={wide} fill="none" />
      <APath animatedProps={edges} stroke={color} strokeWidth={2} fill="none" />
    </Svg>
  );
}

/** Something that arrives in place: grows a little and settles once. */
export function Settle({ children, style, delay = 0 }: { children: ReactNode; style?: object; delay?: number }) {
  const { reduce } = useUi();
  const v = useSharedValue(reduce ? 1 : 0);
  useEffect(() => { if (!reduce) v.value = withDelay(delay, withSpring(1, { mass: 1, stiffness: 260, damping: 30, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never); }, [delay, reduce, v]);
  const motion = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 2), transform: [{ scale: 0.8 + v.value * 0.2 }] }));
  return <Reanimated.View style={[style, motion]}>{children}</Reanimated.View>;
}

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
  out: { minHeight: sizes.dot, maxWidth: '100%', justifyContent: 'center', paddingHorizontal: sp.s8 },
  pill: { backgroundColor: white, borderRadius: round.pill, borderWidth: edge.thin, paddingHorizontal: sp.s16 },
  under: { position: 'absolute', left: 0, right: 0 },
  line: { textDecorationLine: 'underline' },
});
