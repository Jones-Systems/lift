// The ON4 person seen from the front, for choosing what to be gentle with. The stripe wraps each chosen area like a
// soft cushion: every band is laid on in turn with a little spring, and slides off again when the choice is undone.
import { useEffect } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import Reanimated, { ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import type { Area } from '../model';
import type { StripeColor } from '../bandShapes';
import { FRONT } from '../shapes/later';
import { person as c, stripe } from '../tokens';
import { paint } from './later.tokens';

const APath = Reanimated.createAnimatedComponent(Path);
const LAYERS = 3;
const SHIRT = 'M98 129 C84 129 71 134 70 150 C70 172 73 196 73 220 C73 240 71 254 71 266 C73 279 167 279 169 266 C169 254 167 240 167 220 C167 196 170 172 170 150 C169 134 156 129 142 129 C136 146 104 146 98 129Z';

/** Each wrap as [path, length] pieces for one band; `o` is the band's sideways offset. */
const WRAPS: Record<Area, (o: number) => readonly [string, number][]> = {
  shoulders: (o) => [[`M${59 - o * 0.6} ${180 + o * 0.1} C${59 - o * 0.6} ${152 + o * 0.8} ${74 - o * 0.2} ${139 + o} 92 ${140 + o} C106 ${141 + o} 111 ${149 + o} 120 ${149 + o} C129 ${149 + o} 134 ${141 + o} 148 ${140 + o} C${166 + o * 0.2} ${139 + o} ${181 + o * 0.6} ${152 + o * 0.8} ${181 + o * 0.6} ${180 + o * 0.1}`, 188]],
  back: (o) => [[`M74 ${213 + o} C92 ${224 + o} 148 ${224 + o} 166 ${213 + o}`, 100]],
  hips: (o) => [[`M69 ${259 + o} C88 ${274 + o} 152 ${274 + o} 171 ${259 + o}`, 114]],
  wrists: (o) => [[`M${37 - o * 0.2} ${254 + o} L${62 - o * 0.2} ${259 + o}`, 28], [`M${203 + o * 0.2} ${254 + o} L${178 + o * 0.2} ${259 + o}`, 28]],
  knees: (o) => [[`M78 ${342 + o} C86 ${349 + o} 109 ${349 + o} 116 ${343 + o}`, 42], [`M162 ${342 + o} C154 ${349 + o} 131 ${349 + o} 124 ${343 + o}`, 42]],
  balance: (o) => [[`M${18 - o} 438 A${102 + o} ${16 + o * 0.7} 0 0 0 ${222 + o} 438`, 226]],
};
/** The far half of the ring round the feet, behind them. */
const RING_BACK = (o: number): readonly [string, number][] => [[`M${18 - o} 438 A${102 + o} ${16 + o * 0.7} 0 0 1 ${222 + o} 438`, 226]];
const THICK: Record<Area, number> = { shoulders: 30, back: 30, hips: 28, wrists: 20, knees: 26, balance: 24 };

export function FrontFigure({ size, care, colors, reduce, label, still = false }: { size: number; care: readonly Area[]; colors: readonly StripeColor[]; reduce: boolean; label?: string; still?: boolean }) {
  const k = size / FRONT.h;
  const width = FRONT.w * k;
  const bounce = useSharedValue(0);
  const sway = useSharedValue(0);
  const key = care.join();
  useEffect(() => {
    if (reduce || still) return;
    // A small squash when something soft arrives, and an ease of the shoulders when it settles.
    bounce.value = withSequence(withTiming(1, { duration: 90, reduceMotion: ReduceMotion.Never }), withSpring(0, { stiffness: 260, damping: 9, mass: 1, reduceMotion: ReduceMotion.Never }));
    sway.value = withSpring(care.includes('balance') ? 1 : 0, { stiffness: 120, damping: 7, mass: 1, reduceMotion: ReduceMotion.Never });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reduce, still]);
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: (bounce.value * size * 0.018) / 2 }, { scaleY: 1 - bounce.value * 0.018 }, { scaleX: 1 + bounce.value * 0.014 }] }));
  const head = useAnimatedStyle(() => ({ transform: [{ translateY: bounce.value * 7 * k }, { rotate: `${bounce.value * 3 - sway.value * 0}deg` }] }));
  const wrapped = (area: Area) => care.includes(area);
  return (
    <View style={{ width, height: size }} accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} pointerEvents="none"
      accessibilityElementsHidden={!label} importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}>
      <Reanimated.View style={[{ width, height: size }, body]}>
        <Svg width={width} height={size} viewBox={`0 0 ${FRONT.w} ${FRONT.h}`} style={ABS}>
          <Ellipse cx={120} cy={FRONT.ground} rx={104} ry={12} fill={c.iron} opacity={0.13} />
          <Wrap area="balance" on={wrapped('balance')} colors={colors} reduce={reduce || still} pieces={RING_BACK} />
          {/* Legs, then shoes, so the trousers sit over the laces. */}
          <Path d="M100 262 C96 300 97 340 98 418" stroke={c.legsFar} strokeWidth={39} strokeLinecap="round" fill="none" />
          <Path d="M140 262 C144 300 143 340 142 418" stroke={c.legs} strokeWidth={39} strokeLinecap="round" fill="none" />
          <Path d="M100 262 C96 300 97 340 98 418" stroke={c.legs} strokeWidth={36} strokeLinecap="round" fill="none" />
          <Shoe x={92} flip={false} /><Shoe x={148} flip />
          {/* Arms hang a little away from the body, in short sleeves with a bright cuff. */}
          <Path d="M70 168 C62 196 54 226 47 264" stroke={c.skin} strokeWidth={20} strokeLinecap="round" fill="none" />
          <Path d="M170 168 C178 196 186 226 193 264" stroke={c.skin} strokeWidth={20} strokeLinecap="round" fill="none" />
          <Hand x={45} flip={false} /><Hand x={195} flip />
          <Path d="M80 150 L66 187" stroke={c.shoe} strokeWidth={29} strokeLinecap="butt" fill="none" />
          <Path d="M160 150 L174 187" stroke={c.shoe} strokeWidth={29} strokeLinecap="butt" fill="none" />
          <Path d="M82 146 L69 179" stroke={c.topFar} strokeWidth={30} strokeLinecap="butt" fill="none" />
          <Path d="M158 146 L171 179" stroke={c.topFar} strokeWidth={30} strokeLinecap="butt" fill="none" />
          <Path d="M82 146 L70 178" stroke={c.top} strokeWidth={27} strokeLinecap="butt" fill="none" />
          <Path d="M158 146 L170 178" stroke={c.top} strokeWidth={27} strokeLinecap="butt" fill="none" />
          <Path d="M107 96 L107 134 C114 146 126 146 133 134 L133 96Z" fill={c.skinFar} />
          {/* The top: one soft shape from the shoulders to the hips, in the same stripes she wears all the way through. */}
          <Path d={SHIRT} fill={c.top} />
          <Path d="M73.5 172 C92 179 148 179 166.5 172" stroke={stripe.ember} strokeWidth={9} fill="none" />
          <Path d="M73.5 184 C92 191 148 191 166.5 184" stroke={stripe.apricot} strokeWidth={9} fill="none" />
          <Path d="M73.5 196 C92 203 148 203 166.5 196" stroke={stripe.denim} strokeWidth={9} fill="none" />
          <Path d="M99 131 C105 146 135 146 141 131" stroke={c.shoe} strokeWidth={6} strokeLinecap="round" fill="none" />
        </Svg>
        <Reanimated.View style={[ABS, { width, height: size, transformOrigin: [120 * k, 104 * k, 0] }, head]}>
          <Svg width={width} height={size} viewBox={`0 0 ${FRONT.w} ${FRONT.h}`} style={ABS}>
            <Circle cx={120} cy={15} r={14} fill={c.hair} /><Path d="M110 24 C115 27 125 27 130 24" stroke={c.shoe} strokeWidth={5} strokeLinecap="round" fill="none" />
            <Path d="M80 66 C74 30 96 16 120 16 C144 16 166 30 160 66 C166 78 160 90 152 88 L88 88 C80 90 74 78 80 66Z" fill={c.hairShade} />
            <Circle cx={83} cy={70} r={7} fill={c.skinFar} /><Circle cx={157} cy={70} r={7} fill={c.skinFar} /><Circle cx={82} cy={81} r={3} fill={stripe.gold} /><Circle cx={158} cy={81} r={3} fill={stripe.gold} />
            <Path d="M84 60 C84 38 100 30 120 30 C140 30 156 38 156 60 C156 90 142 108 120 108 C98 108 84 90 84 60Z" fill={c.skin} />
            <Path d="M80 62 C76 34 94 16 120 16 C146 16 164 34 160 62 C152 58 148 48 144 40 C130 52 104 54 94 44 C90 52 86 58 80 62Z" fill={c.hair} />
            <Path d="M97 34 C101 26 110 22 118 22" stroke={c.hairShade} strokeWidth={3} strokeLinecap="round" fill="none" />
            <Circle cx={105} cy={68} r={3.4} fill={c.iron} /><Circle cx={135} cy={68} r={3.4} fill={c.iron} />
            <Path d="M99 58 C102 55 107 55 110 57 M130 57 C133 55 138 55 141 58" stroke={c.hairShade} strokeWidth={3.4} strokeLinecap="round" fill="none" />
            <Path d="M120 70 C118 75 117 78 121 79" stroke={c.skinFar} strokeWidth={3} strokeLinecap="round" fill="none" />
            <Path d="M110 88 C115 95 125 95 130 88" stroke={c.iron} strokeWidth={3.4} strokeLinecap="round" fill="none" />
            <Circle cx={98} cy={82} r={6.5} fill={c.cheek} /><Circle cx={142} cy={82} r={6.5} fill={c.cheek} />
          </Svg>
        </Reanimated.View>
        <Svg width={width} height={size} viewBox={`0 0 ${FRONT.w} ${FRONT.h}`} style={ABS}>
          {(Object.keys(WRAPS) as Area[]).map((area) => <Wrap key={area} area={area} on={wrapped(area)} colors={colors} reduce={reduce || still} />)}
        </Svg>
      </Reanimated.View>
    </View>
  );
}
function Hand({ x, flip }: { x: number; flip: boolean }) {
  return <G transform={flip ? `translate(${x} 0) scale(-1 1) translate(${-x} 0)` : undefined}><Ellipse cx={x} cy={280} rx={11.5} ry={15} fill={c.skin} /><Path d={`M${x + 9} 272 C${x + 17} 276 ${x + 16} 284 ${x + 12} 288`} stroke={c.skin} strokeWidth={8} strokeLinecap="round" fill="none" /></G>;
}
function Shoe({ x, flip }: { x: number; flip: boolean }) {
  return <G transform={flip ? `translate(${x} 0) scale(-1 1) translate(${-x} 0)` : undefined}><Path d={`M${x - 12} 424 C${x - 12} 414 ${x + 20} 414 ${x + 21} 424 C${x + 24} 440 ${x + 22} 448 ${x + 16} 450 L${x - 22} 450 C${x - 28} 444 ${x - 16} 436 ${x - 12} 424Z`} fill={c.shoe} /><Rect x={x - 26} y={446} width={49} height={7} rx={3.5} fill={c.sole} /><Path d={`M${x - 6} 428 L${x + 12} 428`} stroke={c.sole} strokeWidth={3.4} strokeLinecap="round" /></G>;
}

function Wrap({ area, on, colors, reduce, pieces = WRAPS[area] }: { area: Area; on: boolean; colors: readonly StripeColor[]; reduce: boolean; pieces?: (o: number) => readonly [string, number][] }) {
  const bands = colors.slice(0, LAYERS);
  const each = THICK[area] / bands.length;
  const base = pieces(0).map(([d, length], j) => <Strip key={`base${j}`} d={d} length={length} width={THICK[area] + 7} color="cream" on={on} wait={j * 40} reduce={reduce} />);
  return <G>{base}{bands.flatMap((color, i) => pieces((i - (bands.length - 1) / 2) * each * 0.96).map(([d, length], j) => <Strip key={`${color}${j}`} d={d} length={length} width={each} color={color} on={on} wait={i * 55 + j * 40} reduce={reduce} />))}</G>;
}
function Strip({ d, length, width, color, on, wait, reduce }: { d: string; length: number; width: number; color: StripeColor; on: boolean; wait: number; reduce: boolean }) {
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = reduce ? (on ? 1 : 0) : on ? withDelay(wait, withSpring(1, { stiffness: 170, damping: 13, mass: 1, reduceMotion: ReduceMotion.Never }), ReduceMotion.Never) : withTiming(0, { duration: 170, reduceMotion: ReduceMotion.Never });
  }, [on, reduce, wait, v]);
  // Laid on from one side; as it lands the band swells a touch, then settles to its own width.
  const props = useAnimatedProps(() => { const laid = Math.min(1, v.value); return { strokeDashoffset: (length + 8) * (1 - laid), strokeWidth: laid < 0.03 ? 0 : width * (1.02 + Math.max(0, v.value - 1) * 1.6) }; });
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
