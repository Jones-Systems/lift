import { tokens as v3 } from '../../features/shared/editions.tokens';
import { memo, useEffect, useId } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { PAPER_HINGE_SPRING } from '../../features/shared/illustration';
import { Frond } from './Vista';

const art = v3.groveArt;
// The outline of a whole bough, reused for the shadow it casts on the boughs behind it.
const canopy = 'M-9-42Q-36-32-49-50L-45-52C-68-65-58-94-42-97C-49-117-26-129-14-126Q1-149 24-130Q44-133 48-107C65-103 76-81 57-66L60-65Q48-34 20-46Q7-32-9-42Z';

const crown = {
  left: { twist: -54, delay: 30, green: '#2A7251', light: '#65A551', tip: '#AFCC61' },
  right: { twist: 48, delay: 125, green: '#478740', light: '#9ABB46', tip: '#EADB62' },
  top: { twist: 23, delay: 240, green: '#397E4A', light: '#78AA42', tip: '#CAD954' },
};

function Bough({ side, animate, flowering }: { side: keyof typeof crown; animate: boolean; flowering: boolean }) {
  const { twist, delay, green, light, tip } = crown[side];
  const angle = useSharedValue(animate ? twist : 0);
  useEffect(() => {
    if (animate) {
      angle.value = twist;
      angle.value = withDelay(delay, withSpring(0, { ...PAPER_HINGE_SPRING }));
    } else {
      angle.value = 0;
    }
    return () => cancelAnimation(angle);
  }, [animate, angle, delay, twist]);
  const hinge = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  const placement = side === 'left' ? 'rotate(-54) scale(.87)' : side === 'right' ? 'rotate(52) scale(.86)' : 'rotate(-5)';
  return (
    <Animated.View style={[StyleSheet.absoluteFill, hinge]}>
      <Svg width="100%" height="100%" viewBox="0 0 280 300">
        {/* Each bough is a layer of card: it casts a soft shadow down and away from the evening sun. */}
        <G transform={`translate(137.5 154) ${placement}`} opacity={0.16}>
          <Path fill={art.bark} d={canopy} />
        </G>
        <G transform={`translate(140 150) ${placement}`}>
          <Path fill={green} d={canopy} />
          <Path fill={light} d="M-50-83Q-56-95-42-97C-48-115-30-129-14-126Q1-149 24-130Q44-133 48-107Q71-98 58-80L44-84Q31-67 14-75Q9-58-9-63L-7-68Q-28-57-37-79Z" />
          <Path fill={tip} d="M-27-106Q-31-126-13-126Q2-148 24-130Q39-129 43-118Q28-124 24-107Q10-115 0-98L-2-103Q-13-96-27-106Z" />
          <Path fill="#314F36" d="M-4 5Q1-32-24-68Q-16-64-10-55L-11-78L-4-48L2-33Q14-56 9-94L16-72L30-88Q25-74 15-66L10-42Q24-53 38-52Q9-44 6-22L4 3Z" />
          <Path fill="#E8DD7A" d="M-42-100l9-4-1 7zM-23-83l-6-8 11 2zM22-95q-2-13 12-13zM41-83l9-9-1 11zM-3-116l-3-10 10 6z" />
          <Frond transform="translate(6 -74) rotate(-46) scale(.45)" color={green} light={light} />
          {flowering ? (
            <G>
              <Path fill={art.blossom} d="M-13-87l-9-3 4-5 6 3 1-8 7 3-3 7 6 5-6 3-5-4-6 5-3-5z M30-66l-7-4 6-4 4 3 5-6 4 7-6 3 2 6-7 1z M20-118l-5-5 4-3 4 4 6-2-1 7-6 2-2 5-6-5z" />
              {/* A warm heart in each blossom. */}
              <Circle cx={-12} cy={-90} r={2.4} fill={art.berry} />
              <Circle cx={33} cy={-68} r={2.2} fill={art.berry} />
              <Circle cx={21} cy={-119} r={2.2} fill={art.berry} />
            </G>
          ) : null}
        </G>
      </Svg>
    </Animated.View>
  );
}

/** `glow` (0 to 1) warms the air around the crown, for a tree that grew during the workout. */
type TreeProps = { height: number; center: DimensionValue; growth: number; animate?: boolean; glow?: number };

export const Tree = memo(function Tree({ height, center, growth, animate = false, glow = 0 }: TreeProps) {
  const size = height * (0.54 + 0.36 * growth);
  const width = size * 280 / 300;
  const id = useId().replace(/[^A-Za-z0-9_-]/g, '');
  return (
    <View style={{ position: 'absolute', height: size, width, left: center, marginLeft: -width / 2, top: 0.77 * height - 0.86 * size }}>
      <Svg width="100%" height="100%" viewBox="0 0 280 300">
        {glow > 0 && (
          <>
            <Defs>
              <RadialGradient id={`grove-glow${id}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={art.sun} stopOpacity={0.2 + 0.4 * glow} />
                <Stop offset="1" stopColor={art.sun} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={140} cy={108} r={136} fill={`url(#grove-glow${id})`} />
          </>
        )}
        <Path fill="#577F48" opacity={0.65} d="M31 264Q14 254 118 252L190 252L167 258L192 260Q164 267 31 264Z" />
        {/* The trunk stands on its own soft contact shadow. */}
        <Ellipse cx={136} cy={257} rx={46} ry={6.5} fill={art.bark} opacity={0.2} />
        <Ellipse cx={140} cy={256} rx={22} ry={3.6} fill={art.bark} opacity={0.32} />
        <Path fill="#324A34" d="M111 259C137 243 145 171 125 136L135 143L142 155L149 135L151 156Q144 247 167 255L138 256Z" />
        <Path fill="#A58044" d="M149 243Q139 221 150 151Q146 227 158 249Z" />
        <Frond transform="translate(142 200) rotate(31) scale(.65)" color="#478747" light="#96BB51" />
        <Frond transform="translate(136 218) rotate(-66) scale(.58)" color="#326A49" light="#669846" />
      </Svg>
      <Bough side="left" animate={animate} flowering={growth > 0} />
      <Bough side="right" animate={animate} flowering={growth >= 0.5} />
      <Bough side="top" animate={animate} flowering={growth >= 1} />
    </View>
  );
});
