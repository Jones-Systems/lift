// The ON4 person seen from the front, for choosing what to be gentle with. A clean sleeve in the person's own colours
// slides onto each chosen area and slides off again when the choice is undone.
import { useEffect } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import Reanimated, { ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import type { Area } from '../model';
import type { StripeColor } from '../bandShapes';
import { WORN } from '../person';
import { FRONT } from '../shapes/later';
import { ink, person as c, stripe } from '../tokens';
import { paint } from './later.tokens';
import { face } from './opening.tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const LAYERS = 3;
/** Drawn once for her right side; the other side is its mirror image. */
const TOP = 'M108 130 C102 135.5 90 138 82 141 C75 144 73.5 152 75 162 C78 180 81.5 192 82 208 C82.4 228 77.6 246 76.6 266 C92 272 148 272 163.4 266 C162.4 246 157.6 228 158 208 C158.5 192 162 180 165 162 C166.5 152 165 144 158 141 C150 138 138 135.5 132 130 C128 137 112 137 108 130Z';
const LEG = 'M77 258 C74.6 292 81 320 83.6 346 C83 374 87.5 400 89.6 425 L105.6 425 C107.6 400 113.4 374 112.6 346 C113.6 318 119.5 296 120 262Z';
const ARM = 'M70 148 C62 164 58 186 53 205 C47.6 222 44 238 42 254 L56 258 C61 242 67.5 226 71.5 210 C77 194 82 178 85 162Z';
const SLEEVE = 'M86 139.5 C75 141 68 148 65 160 L58.5 186.5 L81.5 192.5 L88.5 166Z';
const mirror = 'translate(240 0) scale(-1 1)';
/** Half the width of the top at each fine line across the chest. */
const CHEST = [43.6, 42.8, 41.8, 40.8, 39.8];

/** Each sleeve as [path, length] pieces for one band; `o` is the band's offset along the limb. */
const WRAPS: Record<Area, (o: number) => readonly [string, number][]> = {
  shoulders: (o) => [[`M${61 - o * 0.25} ${161 + o * 0.97} L${87.5 - o * 0.25} ${168 + o * 0.97}`, 28], [`M${179 + o * 0.25} ${161 + o * 0.97} L${152.5 + o * 0.25} ${168 + o * 0.97}`, 28]],
  back: (o) => [[`M80.6 ${213 + o} Q120 ${214.5 + o} 159.4 ${213 + o}`, 80]],
  hips: (o) => [[`M${76.4 - o * 0.05} ${259 + o} Q120 ${261 + o} ${163.6 + o * 0.05} ${259 + o}`, 89]],
  wrists: (o) => [[`M${41 - o * 0.24} ${246 + o * 0.97} L${59 - o * 0.24} ${250.6 + o * 0.97}`, 20], [`M${199 + o * 0.24} ${246 + o * 0.97} L${181 + o * 0.24} ${250.6 + o * 0.97}`, 20]],
  knees: (o) => [[`M82.2 ${346 + o} L114 ${346 + o}`, 33], [`M157.8 ${346 + o} L126 ${346 + o}`, 33]],
  balance: (o) => [[`M${20 - o} 440 A${100 + o} ${19 + o * 0.5} 0 0 0 ${220 + o} 440`, 218]],
};
/** The far half of the ring round the feet, behind them. */
const RING_BACK = (o: number): readonly [string, number][] => [[`M${20 - o} 440 A${100 + o} ${19 + o * 0.5} 0 0 1 ${220 + o} 440`, 218]];
const THICK: Record<Area, number> = { shoulders: 27, back: 26, hips: 24, wrists: 17, knees: 30, balance: 12 };

export function FrontFigure({ size, care, colors, reduce, label, still = false }: { size: number; care: readonly Area[]; colors: readonly StripeColor[]; reduce: boolean; label?: string; still?: boolean }) {
  const k = size / FRONT.h;
  const width = FRONT.w * k;
  const bounce = useSharedValue(0);
  const key = care.join();
  useEffect(() => {
    if (reduce || still) return;
    // She gives a little as the sleeve goes on, then stands tall again.
    bounce.value = withSequence(withTiming(1, { duration: 120, reduceMotion: ReduceMotion.Never }), withSpring(0, { stiffness: 150, damping: 22, mass: 1, reduceMotion: ReduceMotion.Never }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reduce, still]);
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: (bounce.value * size * 0.01) / 2 }, { scaleY: 1 - bounce.value * 0.01 }] }));
  const head = useAnimatedStyle(() => ({ transform: [{ translateY: bounce.value * 2.5 * k }] }));
  const wrapped = (area: Area) => care.includes(area);
  return (
    <View style={{ width, height: size }} accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} pointerEvents="none"
      accessibilityElementsHidden={!label} importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}>
      <Reanimated.View style={[{ width, height: size }, body]}>
        <Svg width={width} height={size} viewBox={`0 0 ${FRONT.w} ${FRONT.h}`} style={ABS}>
          <Ellipse cx={120} cy={FRONT.ground} rx={104} ry={12} fill={c.iron} opacity={0.13} />
          <Wrap area="balance" on={wrapped('balance')} colors={colors} reduce={reduce || still} pieces={RING_BACK} />
          <Path d="M97.4 416 V438 M142.6 416 V438" stroke={c.skin} strokeWidth={13} fill="none" />
          <Shoe /><G transform={mirror}><Shoe /></G>
          <Path d={LEG} fill={c.legs} /><G transform={mirror}><Path d={LEG} fill={c.legs} /></G>
          <Path d="M120 268 C119.4 284 117.6 298 115.6 312" stroke={c.legsFar} strokeWidth={1.8} strokeLinecap="round" fill="none" />
          <Path d={ARM} fill={c.skin} /><G transform={mirror}><Path d={ARM} fill={c.skin} /></G>
          <Hand /><G transform={mirror}><Hand /></G>
          <Path d="M110.5 108 L110 129 C110.5 139 129.5 139 130 129 L129.5 108Z" fill={c.skinFar} />
          {/* A plain top. The stripe she made is a band of fine lines across it. */}
          <Path d={TOP} fill={c.top} />
          {WORN.map((color, i) => <Path key={color} d={`M${120 - CHEST[i]} ${169 + i * 5.4} Q120 ${174 + i * 5.4} ${120 + CHEST[i]} ${169 + i * 5.4}`} stroke={stripe[color]} strokeWidth={4} fill="none" />)}
          <Path d="M108 130 C112 137 128 137 132 130" stroke={c.topFar} strokeWidth={2.6} fill="none" />
          <Path d="M77 262.5 C92 268.5 148 268.5 163 262.5" stroke={c.topFar} strokeWidth={1.8} fill="none" />
          <Sleeve /><G transform={mirror}><Sleeve /></G>
        </Svg>
        <Reanimated.View style={[ABS, { width, height: size }, head]}>
          <Svg width={width} height={size} viewBox={`0 0 ${FRONT.w} ${FRONT.h}`} style={ABS}>
            <Path d="M96.5 92 C91 68 101 53 121 53 C141 53 149.5 68 143.5 92 C142.6 97 140 99 138 98 L102 98 C100 99 97.4 97 96.5 92Z" fill={c.hairShade} />
            <Ellipse cx={98.4} cy={92} rx={3.2} ry={5.6} fill={c.skinFar} /><Ellipse cx={141.6} cy={92} rx={3.2} ry={5.6} fill={c.skinFar} />
            <Circle cx={98.2} cy={99} r={1.6} fill={stripe.gold} /><Circle cx={141.8} cy={99} r={1.6} fill={stripe.gold} />
            <Path d="M99 84 C99 66 108 61 120 61 C132 61 141 66 141 84 C141 99 138.5 108 133 114.5 C129 119.5 124.5 122 120 122 C115.5 122 111 119.5 107 114.5 C101.5 108 99 99 99 84Z" fill={c.skin} />
            <Path d="M97.6 91 C91 68 100.5 55 113 53 C130 48 151 60 142.6 91 C141.6 84 140 78.5 136 73.5 C127 76.5 115.5 74.5 108.5 68.5 C103.5 74 99 82 97.6 91Z" fill={c.hair} />
            <Path d="M112 60 C122 56.5 135 60.5 139.5 71 M104 66 C101 69.5 98.8 74 98.2 79" stroke={c.hairShade} strokeWidth={1.7} strokeLinecap="round" fill="none" />
            <Ellipse cx={111.4} cy={90.4} rx={1.8} ry={2.2} fill={ink} /><Ellipse cx={128.6} cy={90.4} rx={1.8} ry={2.2} fill={ink} />
            <Path d="M107.6 89.6 C109.4 87.4 113.2 87.4 115 89.2 M132.4 89.6 C130.6 87.4 126.8 87.4 125 89.2" stroke={ink} strokeWidth={1.6} strokeLinecap="round" fill="none" />
            <Path d="M106.6 84 C109 81.8 113 81.8 115.6 83.2 M133.4 84 C131 81.8 127 81.8 124.4 83.2" stroke={c.hairShade} strokeWidth={2} strokeLinecap="round" fill="none" />
            <Path d="M119.6 91 C118.6 95.5 117 98.6 117.6 99.8 C118.4 101 121 101 122 100.2" stroke={c.skinFar} strokeWidth={1.6} strokeLinecap="round" fill="none" />
            <Path d="M112.4 106.6 C115.6 110.6 124.4 110.6 127.6 106.6" stroke={face.mouth} strokeWidth={1.9} strokeLinecap="round" fill="none" />
          </Svg>
        </Reanimated.View>
        <Svg width={width} height={size} viewBox={`0 0 ${FRONT.w} ${FRONT.h}`} style={ABS}>
          {(Object.keys(WRAPS) as Area[]).map((area) => <Wrap key={area} area={area} on={wrapped(area)} colors={colors} reduce={reduce || still} />)}
        </Svg>
      </Reanimated.View>
    </View>
  );
}
function Sleeve() {
  return <><Path d={SLEEVE} fill={c.top} /><Path d="M58.8 185 L81.8 191" stroke={c.topFar} strokeWidth={2.4} fill="none" /><Path d="M88 168 L82.6 189" stroke={c.topFar} strokeWidth={1.6} strokeLinecap="round" fill="none" /></>;
}
function Hand() {
  return <><Path d="M42 252 C38.6 262 37.6 270 39.6 278 C41 284 45.6 285.6 48.4 281 C52.4 274 55 266 56.2 256Z" fill={c.skin} /><Path d="M53.6 259 C56.6 264 56.6 269 54.6 273" stroke={c.skin} strokeWidth={5} strokeLinecap="round" fill="none" /></>;
}
function Shoe() {
  return <><Path d="M84.4 447 C84 436 88 429.6 97 429.6 C106 429.6 109.4 436 109.2 447Z" fill={c.shoe} /><Path d="M92.4 436.4 H101.8 M91.6 440.4 H102.6" stroke={c.sole} strokeWidth={1.7} strokeLinecap="round" /><Rect x={82.6} y={446} width={28.6} height={5.6} rx={2.8} fill={c.sole} /></>;
}

/** One sleeve: the first colour carries it, and the others run along it as fine lines, like the band on her top. */
function Wrap({ area, on, colors, reduce, pieces = WRAPS[area] }: { area: Area; on: boolean; colors: readonly StripeColor[]; reduce: boolean; pieces?: (o: number) => readonly [string, number][] }) {
  const wide = THICK[area];
  const [main, ...rest] = colors.slice(0, LAYERS);
  const lines: readonly StripeColor[] = rest.length ? rest : ['cream'];
  const step = wide * 0.24, first = -wide / 2 + step * 0.9;
  const lay = (key: string, color: StripeColor, o: number, width: number, wait: number) => pieces(o).map(([d, length], j) => <Strip key={`${key}${j}`} d={d} length={length} width={width} color={color} on={on} wait={wait + j * 40} reduce={reduce} />);
  return <G>{lay('edge', 'cream', 0, wide + 4, 0)}{lay('main', main, 0, wide, 50)}{lines.map((color, i) => lay(color, color, first + i * step, Math.max(2.4, step * 0.52), 130 + i * 70))}</G>;
}
function Strip({ d, length, width, color, on, wait, reduce }: { d: string; length: number; width: number; color: StripeColor; on: boolean; wait: number; reduce: boolean }) {
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = reduce ? (on ? 1 : 0) : on ? withDelay(wait, withSpring(1, { stiffness: 120, damping: 21, mass: 1, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never) : withTiming(0, { duration: 170, reduceMotion: ReduceMotion.Never });
  }, [on, reduce, wait, v]);
  // Slid on from one side in one move.
  const props = useAnimatedProps(() => { const laid = Math.min(1, v.value); return { strokeDashoffset: (length + 8) * (1 - laid), strokeWidth: laid < 0.03 ? 0 : width }; });
  return <APath animatedProps={props} d={d} stroke={stripe[color]} strokeDasharray={[length + 8, length + 40]} strokeLinecap="butt" fill="none" />;
}
/** A close look at one area: the same figure through a round window. */
export function AreaBead({ area, size, colors, edge }: { area: Area; size: number; colors: readonly StripeColor[]; edge: string }) {
  const zoom: Record<Area, [number, number, number]> = { shoulders: [120, 124, 186], back: [120, 216, 176], hips: [120, 262, 176], wrists: [66, 250, 120], knees: [120, 340, 186], balance: [120, 424, 176] };
  const [cx, cy, span] = zoom[area];
  const k = size / span;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: paint.glow, borderColor: edge, borderWidth: Math.max(3, size * 0.03) }}>
      <View style={{ position: 'absolute', left: size / 2 - cx * k - size * 0.03, top: size / 2 - cy * k - size * 0.03 }}>
        <FrontFigure size={FRONT.h * k} care={[area]} colors={colors} reduce still />
      </View>
    </View>
  );
}
const ABS = { position: 'absolute', left: 0, top: 0 } as const;
