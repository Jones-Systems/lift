import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

const ink = '#183F3C';
const skin = '#D77951';
const light = '#F4A270';
const shade = '#AE533B';
const denim = '#315977';
const edge = '#FFF9E6';

// The same paper athlete opens and closes the workout. Feet and legs stay
// planted while the upper card turns about the waist.
function Head() {
  return (
    <G>
      <Path fill={skin} d="M213 75L233 84L223 112L198 102Z" />
      <Path fill={shade} d="M207 89L216 77L233 84L226 103Z" />
      <Path fill={light} d="M222 55Q248 53 249 73L254 81L249 83Q248 96 242 96Q223 97 216 80Z" />
      <Path fill={skin} d="M216 76L237 94Q223 94 214 81Z" />
      <Path fill={ink} d="M215 88C200 84 197 62 205 51C214 38 245 41 250 59Q245 67 231 65L225 77Q211 73 215 88Z" />
      <Path fill="#2C5A52" d="M206 69Q199 45 229 46Q211 50 206 69Z" />
      <Circle cx={198} cy={48} r={14} fill={ink} />
      <Path fill="#345F52" d="M188 53Q184 34 203 38Q191 39 188 53Z" />
      <Path d="M199 62Q201 53 211 50" fill="none" stroke="#F7BD41" strokeWidth={4} />
      <Circle cx={221} cy={77} r={5} fill={light} />
      <Circle cx={220} cy={81} r={2.3} fill="#FFEDBB" />
      <Path d="M238 74Q241 76 244 73M241 88Q244 90 247 87" stroke={ink} strokeWidth={1.7} fill="none" strokeLinecap="round" />
      <Path d="M235 80L242 79L241 83Z" fill={skin} />
    </G>
  );
}

function Trainer({ x, y, tilt = 0 }: { x: number; y: number; tilt?: number }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <Path fill={edge} d="M-1 -16H16L17 -6L-3 -3Z" />
      <Path fill={ink} d="M-3 -11L4 -8L18 -12Q23 -6 37 -5Q44 -5 44 2L-5 4Z" />
      <Path fill={edge} d="M-5 0L44 -1L44 4L-5 6Z" />
      <Path d="M13 -8L10 -4M19 -9L15 -5" stroke="#A5D8CB" strokeWidth={2} />
    </G>
  );
}

function Stance({ finish }: { finish: boolean }) {
  if (finish) {
    return (
      <G>
        <Ellipse cx={211} cy={271} rx={75} ry={6} fill="#579694" opacity={0.48} />
        <Path d="M183 152L206 160L165 261L149 259Q151 228 166 211Z" fill="#234555" />
        <Trainer x={149} y={266} tilt={3} />
        <Path d="M180 150L217 150Q221 172 223 201L240 256L221 260L198 210Q175 181 180 150Z" fill={denim} stroke={edge} strokeWidth={2} />
        <Path d="M208 165L220 208L235 252L228 254L209 211L194 179Z" fill="#4D7892" />
        <Trainer x={222} y={267} />
      </G>
    );
  }
  return (
    <G>
      <Path d="M58 275Q83 268 116 270L286 266Q326 270 322 275L127 282Z" fill="#579694" opacity={0.55} />
      <Trainer x={70} y={257} tilt={27} />
      <Path fill="#1E4758" stroke={edge} strokeWidth={2} d="M167 163L194 183C170 213 153 220 135 231L85 262L71 248Q93 222 119 211Q136 181 167 163Z" />
      <Path fill="#315E71" d="M169 166L128 218L78 250Q105 225 122 214L147 182Z" />
      <Path fill={denim} stroke={edge} strokeWidth={2} d="M161 162L202 161L204 168Q246 166 275 174C288 178 284 190 282 202L271 258L248 257Q245 228 253 204L189 208Q149 204 161 162Z" />
      <Path fill="#4D7996" d="M174 177Q235 165 273 179L261 187L177 193Z" />
      <Path fill="#24465B" d="M182 202L258 197L248 233L253 205L191 208Z" />
      <Path fill="#5988A1" d="M277 195L269 251L262 253L265 215Z" />
      <Path fill="#86B1B8" d="M249 242L274 231L273 236L249 247Z" />
      <Trainer x={251} y={267} />
    </G>
  );
}

function Reach({ finish }: { finish: boolean }) {
  return (
    <G>
      <G transform={finish ? 'rotate(-14 223 111)' : undefined}>
        <Path fill={skin} stroke={edge} strokeWidth={2} d="M208 107L272 78L315 52L323 56Q311 76 281 94L229 126Z" />
        <Path fill={light} d="M272 80L312 55L315 47Q322 43 325 45L337 35Q342 33 340 38L324 57Q307 70 277 85Z" />
        <Path d="M307 56L315 65" stroke={ink} strokeWidth={6} />
      </G>
      <Head />
      <Path fill="#F6BB3F" stroke={edge} strokeWidth={2} strokeLinejoin="round"
        d="M198 95L209 95Q213 109 229 105L243 118Q243 135 226 144Q210 157 211 177L154 166Q175 138 178 114Q182 100 198 95Z" />
      <Path fill="#FFD561" d="M225 110Q237 113 240 120Q237 133 218 142L188 148L196 115Z" />
      <Path fill="#DE8733" d="M174 136L199 125L184 157L212 163L210 177L157 166Z" />
      <Path fill="#FFF1B7" d="M157 160L211 170L210 176L154 166Z" />
      <G transform={finish ? 'rotate(65 195 110)' : undefined}>
        <Path fill={light} stroke={edge} strokeWidth={2}
          d="M200 103Q207 115 192 122L142 136Q114 145 89 146L76 153L60 154Q56 153 62 149L80 140L132 121L183 101Q194 96 200 103Z" />
        <Path fill={skin} d="M198 113Q195 124 146 133L87 146L136 128Z" />
        <Path fill={light} d="M71 145L80 135Q83 133 85 140L77 145Z" />
      </G>
    </G>
  );
}

export function Athlete({ finish, reduced, width }: { finish: boolean; reduced: boolean; width: number }) {
  const tilt = useSharedValue(reduced ? 0 : finish ? 7 : 9);
  useEffect(() => {
    if (!reduced) {
      tilt.value = finish ? 7 : 9;
      tilt.value = withTiming(0, { duration: finish ? 540 : 880, easing: Easing.out(Easing.cubic) });
    } else {
      tilt.value = 0;
    }
    return () => cancelAnimation(tilt);
  }, [finish, reduced, tilt]);
  const pivotX = (finish ? -2 : -18) * width / 400;
  const pivotY = (finish ? 0 : 13) * width / 400;
  const hinge = useAnimatedStyle(() => ({
    transform: [
      { translateX: pivotX }, { translateY: pivotY }, { rotate: `${tilt.value}deg` },
      { translateY: -pivotY }, { translateX: -pivotX },
    ],
  }));
  return (
    <>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 400 312"><Stance finish={finish} /></Svg>
      <Animated.View style={[StyleSheet.absoluteFill, hinge]}>
        <Svg width="100%" height="100%" viewBox="0 0 400 312">
          <G transform={finish ? 'translate(58 26) scale(.77) rotate(-17 182 169)' : undefined}>
            <Reach finish={finish} />
          </G>
        </Svg>
      </Animated.View>
    </>
  );
}
