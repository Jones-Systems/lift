// The kettle itself, as still drawings: body, lid, gas ring and flames. Light comes low from the left, so the left
// shoulder carries one long highlight and the right side turns away, with a thin rim of light given back at its edge.
import { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { color } from '../tokens';
import { useArtId, type Frame } from './Piece';
import { metal } from './tokens';

export const BODY_FRAME: Frame = [28, 64, 236, 214];
export const LID_FRAME: Frame = [78, 121, 80, 42];
export const BURNER_FRAME: Frame = [20, 264, 200, 36];
export const FLAME_FRAME: Frame = [68, 268, 100, 32];
/** Where the flames leave the ring, so they grow from there. */
export const FLAME_FOOT = 295;

const BELLY = 'M82 157C61 163 42 185 38 217C35 242 39 259 50 269C54.5 273 61 275 69 275H167C175 275 181.5 273 186 269C197 259 201 242 198 217C194 185 175 163 154 157C142 154 94 154 82 157Z';
/** The body is drawn standing on 275 and lifted to the grate. */
const UP = 'translate(0 -3)';
const SPOUT = 'M182 266C213 260 222 229 229.5 201C235 181 243 167 259 153.5C256 148.5 248 144.5 240.5 144.5C227 155 219 170 212.5 186.5C207 200 199 209 184 212Z';

/** Enamel tones across a rounded form, light side to dark side. */
function Turn({ id, from, to }: { id: string; from: readonly [number, number]; to: readonly [number, number] }) {
  return (
    <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]}>
      {metal.turn.map((tone, index) => <Stop key={index} offset={metal.turnAt[index]} stopColor={tone} />)}
    </LinearGradient>
  );
}

export function KettleBody() {
  const id = useArtId('kettle');
  return (
    <G>
      <Defs>
        <Turn id={`${id}b`} from={[36, 226]} to={[200, 210]} />
        <Turn id={`${id}s`} from={[206, 196]} to={[236, 208]} />
        <LinearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1="0" y1="200" x2="0" y2="276">
          <Stop offset="0" stopColor={metal.shade} stopOpacity={0} />
          <Stop offset="0.7" stopColor={metal.shade} stopOpacity={0.2} />
          <Stop offset="1" stopColor={metal.shade} stopOpacity={0.42} />
        </LinearGradient>
        <LinearGradient id={`${id}j`} gradientUnits="userSpaceOnUse" x1="190" y1="246" x2="226" y2="214">
          <Stop offset="0" stopColor={metal.shade} stopOpacity={0.55} />
          <Stop offset="1" stopColor={metal.shade} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id={`${id}h`} gradientUnits="userSpaceOnUse" x1="0" y1="172" x2="0" y2="252">
          <Stop offset="0" stopColor={metal.lit} stopOpacity={0.2} />
          <Stop offset="0.3" stopColor={metal.lit} stopOpacity={0.85} />
          <Stop offset="1" stopColor={metal.lit} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id={`${id}w`} gradientUnits="userSpaceOnUse" x1="0" y1="74" x2="0" y2="96">
          <Stop offset="0" stopColor={metal.woodLit} />
          <Stop offset="0.45" stopColor={metal.wood} />
          <Stop offset="1" stopColor={metal.woodDeep} />
        </LinearGradient>
      </Defs>
      <G transform={UP}>
      {/* Spout, tucked behind the belly, drawn in toward a clean-cut lip. */}
      <Path d={SPOUT} fill={`url(#${id}s)`} />
      <Path d={SPOUT} fill={`url(#${id}j)`} />
      <Path d="M240.5 144.5C243 142.8 249 143.4 253.6 146C258.4 148.6 260.6 152 259 153.5C256.8 155 251 153.8 246.6 151.2C242 148.6 239.2 145.8 240.5 144.5Z" fill={color.tomatoLight} />
      <Path d="M243 145.8C245 144.9 249 145.6 252.4 147.4C255.8 149.2 257.6 151.4 256.8 152.4C255 153 251.2 152 248 150.2C244.8 148.4 242.4 146.6 243 145.8Z" fill={metal.ironDeep} />
      <Path d={BELLY} fill={`url(#${id}b)`} />
      <Path d={BELLY} fill={`url(#${id}f)`} />
      {/* One long highlight down the lit shoulder; a hair of light back from the counter on the far side. */}
      <Path d="M74 172.5C58.5 183 48.6 201 47 224C46.4 236 47.6 246 49.4 252C49.8 224 56.4 200 73.4 180.6C78 175 78.6 170 74 172.5Z" fill={`url(#${id}h)`} />
      <Path d="M193.5 206C196.8 224 195.4 247 185 262C193 249.5 193.6 227 189.8 207C189 202 192.4 201 193.5 206Z" fill={color.tomatoLight} opacity={0.3} />
      <Path d="M50.5 267.5C54.6 270.8 61 272.4 69 272.4H167C175 272.4 181.4 270.8 185.5 267.5" fill="none" stroke={color.tomatoLight} strokeWidth={0.9} opacity={0.5} />
      {/* The seat the lid drops into. */}
      <Path d="M80 158.4C80 155.4 97 153.4 118 153.4C139 153.4 156 155.4 156 158.4C156 161.6 139 163.8 118 163.8C97 163.8 80 161.6 80 158.4Z" fill={color.tomatoDeep} />
      <Path d="M80.6 159.4C83 162 98 163.8 118 163.8C138 163.8 153 162 155.4 159.4" fill="none" stroke={color.tomatoLight} strokeWidth={1.1} opacity={0.7} />
      {/* Handle: a slim steel bail between two plain lugs, with a turned grip. */}
      <Path d="M56 186C49 142 60 82 118 81C176 82 187 142 180 186" fill="none" stroke={metal.iron} strokeWidth={5.4} strokeLinecap="round" />
      <Path d="M54.8 176C50.6 140 62 91 98 83.4" fill="none" stroke={metal.ironLit} strokeWidth={1.3} strokeLinecap="round" opacity={0.85} />
      <Path d="M50.8 180.4C51 178 60.6 177.6 61 180L62.4 192.6C62.4 195.4 52.4 196 51.8 193.2Z" fill={metal.iron} />
      <Path d="M185.2 180.4C185 178 175.4 177.6 175 180L173.6 192.6C173.6 195.4 183.6 196 184.2 193.2Z" fill={metal.ironDeep} />
      <Path d="M81.5 91.6C89 80.6 102 74.8 118 74.8C134 74.8 147 80.6 154.5 91.6C155.6 93.4 150.8 97.4 149 95.8C141 89.6 131 87.2 118 87.2C105 87.2 95 89.6 87 95.8C85.2 97.4 80.4 93.4 81.5 91.6Z" fill={`url(#${id}w)`} />
      <Path d="M94 82.6C101 79.4 109 77.8 118 77.8C125 77.8 131 78.7 136 80.4" fill="none" stroke={metal.woodLit} strokeWidth={1.5} strokeLinecap="round" opacity={0.8} />
      <Path d="M81.5 91.6L84.4 88.2L90 93.6L87 95.8C85.2 97.4 80.4 93.4 81.5 91.6ZM154.5 91.6L151.6 88.2L146 93.6L149 95.8C150.8 97.4 155.6 93.4 154.5 91.6Z" fill={metal.steel} />
      </G>
    </G>
  );
}

export function KettleLid() {
  const id = useArtId('lid');
  return (
    <G>
      <Defs>
        <Turn id={id} from={[82, 152]} to={[154, 150]} />
      </Defs>
      <G transform={UP}>
      <Path d="M83.4 158.2C87 149.4 101 144.8 118 144.8C135 144.8 149 149.4 152.6 158.2C147 161 134 162 118 162C102 162 89 161 83.4 158.2Z" fill={`url(#${id})`} />
      <Path d="M91.5 154.6C96 150.6 103 148.4 110 147.9" fill="none" stroke={metal.lit} strokeWidth={1.6} strokeLinecap="round" opacity={0.6} />
      <Path d="M83.4 158.2C89 161 102 162 118 162C134 162 147 161 152.6 158.2" fill="none" stroke={metal.shade} strokeWidth={0.9} opacity={0.4} />
      <Path d="M112.6 145.4C112.6 143.6 114.4 142.2 114.4 140.6H121.6C121.6 142.2 123.4 143.6 123.4 145.4C121 146.2 115 146.2 112.6 145.4Z" fill={metal.steel} />
      <Path d="M109.6 136.4C109.6 132.6 113 130.6 118 130.6C123 130.6 126.4 132.6 126.4 136.4C126.4 139.4 123.4 141.4 118 141.4C112.6 141.4 109.6 139.4 109.6 136.4Z" fill={metal.wood} />
      <Path d="M120 130.8C124 131.3 126.4 133.2 126.4 136.4C126.4 139.4 123.4 141.4 118 141.4C122 139 123 134 120 130.8Z" fill={metal.woodDeep} opacity={0.7} />
      <Path d="M112 135C112.6 133.4 114.4 132.5 116.6 132.4" fill="none" stroke={metal.woodLit} strokeWidth={1.4} strokeLinecap="round" />
      </G>
    </G>
  );
}

/** Top, foot, and where the foot lands: the far pair stands a little higher up the counter. */
const LEGS = [[74, 72, 297.6], [162, 164, 297.6], [50, 46, 299.6], [186, 190, 299.6]] as const;
/** A low gas ring: a flat grate on four legs over a small burner. Its feet are the bottom of the drawing box. */
export function Burner() {
  const id = useArtId('burner');
  return (
    <G>
      <Defs>
        <RadialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="100" fx="0" fy="0">
          <Stop offset="0" stopColor={metal.contact} stopOpacity={0.42} />
          <Stop offset="0.6" stopColor={metal.contact} stopOpacity={0.2} />
          <Stop offset="1" stopColor={metal.contact} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle r={100} fill={`url(#${id})`} transform="translate(120 298.4) scale(1 0.028)" />
      <Path d="M88 299.6C88 297.2 90 295.6 93 295H143C146 295.6 148 297.2 148 299.6Z" fill={metal.ironDeep} />
      <Path d="M93 295H143C144.6 295.3 145.8 295.8 146.6 296.6H89.4C90.2 295.8 91.4 295.3 93 295Z" fill={metal.steel} />
      {LEGS.map(([top, foot, y]) => <Path key={top} d={`M${top - 1.8} 275H${top + 1.8}L${foot + 1.7} ${y}H${foot - 1.7}Z`} fill={metal.iron} />)}
      <Path d="M42 272H194C195.6 272 195.6 276 194 276H42C40.4 276 40.4 272 42 272Z" fill={metal.iron} />
      <Path d="M43 273H193" stroke={metal.ironLit} strokeWidth={0.8} opacity={0.8} />
    </G>
  );
}

/** The fire's light on the counter and under the kettle. */
export function Glow() {
  const id = useArtId('glow');
  return (
    <G>
      <Defs>
        <RadialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="100" fx="0" fy="0">
          <Stop offset="0" stopColor={metal.emberGlow} stopOpacity={0.8} />
          <Stop offset="0.5" stopColor={metal.emberGlow} stopOpacity={0.3} />
          <Stop offset="1" stopColor={metal.emberGlow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle r={100} fill={`url(#${id})`} transform="translate(118 288) scale(0.8 0.12)" />
    </G>
  );
}

/** x, height and lean of each jet. The outer ones bend away, as they do when a flat base sits over them. */
const JETS = [
  [[93, 16, -10], [110, 18, -2], [127, 18.4, 1.6], [143, 16, 10]],
  [[101.5, 13.6, -5], [118.4, 14.6, 0.4], [135, 13.6, 5]],
] as const;
const jet = (x: number, h: number, lean: number, w: number) => `M${x - w} ${FLAME_FOOT}C${x - w * 1.25} ${FLAME_FOOT - h * 0.45} ${x - w * 0.1 + lean * 0.7} ${FLAME_FOOT - h * 0.6} ${x + lean} ${FLAME_FOOT - h}C${x + w * 0.7 + lean * 0.8} ${FLAME_FOOT - h * 0.6} ${x + w * 1.3} ${FLAME_FOOT - h * 0.42} ${x + w} ${FLAME_FOOT}Z`;
export function Flames({ set }: { set: 0 | 1 }) {
  const id = useArtId('flame');
  return (
    <G>
      <Defs>
        <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1={FLAME_FOOT} x2="0" y2={FLAME_FOOT - 18}>
          <Stop offset="0" stopColor={metal.flameBase} stopOpacity={0.75} />
          <Stop offset="0.36" stopColor={metal.flameBody} stopOpacity={0.85} />
          <Stop offset="0.62" stopColor={metal.flameTip} stopOpacity={0.95} />
          <Stop offset="1" stopColor={metal.flameTip} stopOpacity={0.55} />
        </LinearGradient>
      </Defs>
      {JETS[set].map(([x, h, lean]) => <Path key={x} d={jet(x, h, lean, 3.1)} fill={`url(#${id})`} />)}
    </G>
  );
}
