// Small warm drawings of everyday things, for the page's edge and beside the choices. Decorative, no frames.
import { memo, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { Chair, Posed } from './Mover';
import { box } from './mover.tokens';
import { quietPoses } from './moverClips';
import { hue } from './things.tokens';

export type ThingName = 'dumbbells' | 'kettlebell' | 'bands' | 'chair' | 'machines' | 'body' | 'home' | 'gym' | 'bag-light' | 'bag-steady'
  | 'bag-strong' | 'floor-easy' | 'floor-slow' | 'floor-no' | 'stairs' | 'spark' | 'hands' | 'tree' | 'barbell' | 'letter' | 'phone' | 'mug' | 'lock' | 'both';

/** `size` is the height; everything is drawn in a square box of 100 units. */
export const Thing = memo(function Thing({ name, size }: { name: ThingName; size: number }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">{drawings[name]}</Svg>
    </View>
  );
});

/** The soft patch of shade that lets a thing stand on the page. */
const Shade = ({ w = 36, y = 91, x = 50 }: { w?: number; y?: number; x?: number }) => <Ellipse cx={x} cy={y} rx={w} ry={4.5} fill={hue.shadow} opacity={0.12} />;

function Weight({ x, y, turn, tone, dark, light }: { x: number; y: number; turn: number; tone: string; dark: string; light: string }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${turn})`}>
      <Rect x={-22} y={-4.6} width={44} height={9.2} rx={3} fill={hue.steel} />
      <Path d="M-14 -2 L14 -2" stroke={hue.steelLight} strokeWidth={2.4} /><Path d="M-13 -5 L-13 5 M13 -5 L13 5" stroke={hue.sun} strokeWidth={4} strokeLinecap="round" />
      <Rect x={-36} y={-12} width={12} height={24} rx={5.5} fill={dark} /><Rect x={24} y={-12} width={12} height={24} rx={5.5} fill={dark} />
      <Rect x={-28} y={-17} width={14} height={34} rx={6.5} fill={tone} /><Rect x={14} y={-17} width={14} height={34} rx={6.5} fill={tone} />
      <Path d="M-23.5 -10 L-23.5 2 M18.5 -10 L18.5 2" stroke={light} strokeWidth={3.4} strokeLinecap="round" />
    </G>
  );
}

/** An open hand, fingers up, palm centre at 0,0. */
function OpenHand({ skin, shade, sleeve, sleeveDark }: { skin: string; shade: string; sleeve: string; sleeveDark: string }) {
  return (
    <>
      <Path d="M-9 14 L9 14 L10 34 L-10 34 Z" fill={shade} />
      <Path d="M-13 28 C-5 25 5 25 13 28 C14 34 15 40 14.6 44 C6 48 -6 48 -14.6 44 C-15 40 -14 34 -13 28 Z" fill={sleeve} /><Path d="M-13.4 27.6 C-5 24 5 24 13.4 27.6 L13.9 33 C5 30 -5 30 -13.9 33 Z" fill={sleeveDark} />
      <Path d="M-11 -8 L-14 -24 M-4 -12 L-5 -31 M4 -12 L5.4 -30 M10.6 -8 L14.4 -22" stroke={skin} strokeWidth={7.6} strokeLinecap="round" />
      <Path d="M13 6 C18 4 22 -2 24 -7" stroke={skin} strokeWidth={8} strokeLinecap="round" fill="none" />
      <Path d="M-15 -10 C-12 -15 11 -16 14.4 -10 C17 0 16 14 9 19 C3 22 -5 22 -10 18 C-16 12 -17 0 -15 -10 Z" fill={skin} />
      <Path d="M-7 4 C-3 9 4 9 9 3" stroke={shade} strokeWidth={2.2} strokeLinecap="round" fill="none" />
    </>
  );
}

/** The cast's own figure, sitting, kneeling or standing. */
function Quiet({ pose, x, y, side }: { pose: keyof typeof quietPoses; x: number; y: number; side: number }) {
  return (
    <G transform={`scale(${100 / side}) translate(${-x} ${-y})`}>
      <Ellipse cx={pose === 'mat' ? 118 : 122} cy={floor + 3} rx={pose === 'mat' ? 74 : 78} ry={6} fill={hue.shadow} opacity={0.12} />
      {pose === 'mat' && <Path d={`M48 ${floor} C48 ${floor - 4} 52 ${floor - 4} 56 ${floor - 4} L184 ${floor - 4} C190 ${floor - 4} 191 ${floor + 5} 184 ${floor + 5} L54 ${floor + 5} C50 ${floor + 5} 48 ${floor + 3} 48 ${floor} Z`} fill={hue.fern} />}
      {pose !== 'mat' && <G transform="translate(0 -4)"><Chair x={144} /></G>}
      <Posed solved={quiet[pose]} />
    </G>
  );
}
const floor = box.ground;
const quiet = { mat: quietPoses.mat(), knee: quietPoses.knee(), stand: quietPoses.stand() } as const;

function Tote({ full }: { full: 0 | 1 | 2 }) {
  const shape = [
    'M30 46 C28 60 27 74 30 87 C40 92 60 92 70 87 C73 74 72 60 70 46 C60 50 40 50 30 46 Z',
    'M24 42 C20 58 20 74 24 88 C38 93 62 93 76 88 C80 74 80 58 76 42 C62 47 38 47 24 42 Z',
    'M17 42 C8 58 9 76 18 88 C34 95 66 95 82 88 C91 76 92 58 83 42 C64 48 36 48 17 42 Z',
  ][full];
  return (
    <>
      <Shade w={[27, 34, 42][full]} />
      {full === 0 && <><Circle cx={54} cy={42} r={10} fill={hue.ember} /><Path d="M54 33 C54 28 58 26 61 26" stroke={hue.fernDark} strokeWidth={3} strokeLinecap="round" fill="none" /></>}
      {full === 1 && (
        <>
          <Path d="M58 48 L66 18" stroke={hue.woodLight} strokeWidth={13} strokeLinecap="round" /><Path d="M60 27 L68 30 M58 37 L66 40" stroke={hue.wood} strokeWidth={3} strokeLinecap="round" />
          <Circle cx={36} cy={40} r={10} fill={hue.ember} /><Path d="M36 31 C36 27 38 25 41 25" stroke={hue.fernDark} strokeWidth={3} strokeLinecap="round" fill="none" />
        </>
      )}
      {full === 2 && (
        <>
          <Path d="M70 50 L79 14" stroke={hue.woodLight} strokeWidth={13} strokeLinecap="round" /><Path d="M73 24 L81 27 M70 35 L78 38" stroke={hue.wood} strokeWidth={3} strokeLinecap="round" />
          <Path d="M43 48 L43 26 L46 20 L46 11 L54 11 L54 20 L57 26 L57 48 Z" fill={hue.paper} stroke={hue.paper} strokeWidth={3} strokeLinejoin="round" /><Rect x={44.5} y={7} width={11} height={7} rx={3} fill={hue.ember} />
          <Path d="M41.6 30 L58.4 30 L58.4 40 L41.6 40 Z" fill={hue.emberLight} />
          <Circle cx={27} cy={37} r={14} fill={hue.fern} /><Path d="M20 27 C17 34 18 42 21 48 M29 23 C28 32 29 40 31 47" stroke={hue.fernLight} strokeWidth={3} strokeLinecap="round" fill="none" />
        </>
      )}
      <Path d={shape} fill={hue.denim} />
      <Path d={full === 2 ? 'M17 42 C36 48 64 48 83 42 L85 49 C64 55 36 55 15 49 Z' : full === 1 ? 'M24 42 C38 47 62 47 76 42 L77 49 C62 54 38 54 23 49 Z' : 'M30 46 C40 50 60 50 70 46 L71 52 C60 56 40 56 29 52 Z'} fill={hue.denimDark} />
      <Path d={['M41 52 C39 26 34 14 46 12 C58 11 62 26 60 52', 'M36 50 C33 24 40 10 50 10 C60 10 67 24 64 50', 'M32 51 C28 22 38 6 50 6 C62 6 72 22 68 51'][full]} stroke={hue.denimLight} strokeWidth={4.6} strokeLinecap="round" fill="none" />
      <Path d="M50 80 C42 74 40 69 43.6 66 C46.4 64 49 65.6 50 68 C51 65.6 53.6 64 56.4 66 C60 69 58 74 50 80 Z" fill={hue.sunLight} />
    </>
  );
}

const drawings: Record<ThingName, ReactNode> = {
  dumbbells: (
    <>
      <Shade w={40} />
      <Weight x={51} y={72} turn={-4} tone={hue.denim} dark={hue.denimDark} light={hue.denimLight} />
      <Weight x={48} y={37} turn={-24} tone={hue.ember} dark={hue.emberDark} light={hue.emberLight} />
    </>
  ),
  kettlebell: (
    <>
      <Shade w={28} />
      <Path d="M34 44 C24 8 76 8 66 44" stroke={hue.steelDark} strokeWidth={10} strokeLinecap="round" fill="none" />
      <Path d="M35 26 C39 17 47 15 53 15.4" stroke={hue.steel} strokeWidth={3.4} strokeLinecap="round" fill="none" />
      <Path d="M50 36 C70 36 79 50 78 65 C77 77 71 86 66 90 L34 90 C29 86 23 77 22 65 C21 50 30 36 50 36 Z" fill={hue.denim} />
      <Path d="M66 90 L34 90 C31 87.6 28 84 26 80 C40 86 62 85 75 78 C72.6 83 69 87.6 66 90 Z" fill={hue.denimDark} />
      <Path d="M31 60 C32 51 38 46 45 45" stroke={hue.denimLight} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Circle cx={54} cy={65} r={8} fill={hue.cream} />
    </>
  ),
  bands: (
    <>
      <Shade w={34} />
      <Path d="M22 74 C8 52 18 18 42 16 C68 14 60 50 48 60 C36 72 40 88 58 86" stroke={hue.fernDark} strokeWidth={11} strokeLinecap="round" fill="none" />
      <Path d="M78 72 C94 48 80 16 58 20 C36 24 42 48 54 60 C66 72 58 88 40 85 C32 84 26 80 22 74" stroke={hue.fern} strokeWidth={11} strokeLinecap="round" fill="none" />
      <Path d="M80 64 C88 46 78 24 60 24" stroke={hue.fernLight} strokeWidth={3} strokeLinecap="round" fill="none" />
      <Path d="M58 86 C68 85 74 80 78 72" stroke={hue.fern} strokeWidth={11} strokeLinecap="round" fill="none" />
    </>
  ),
  chair: (
    <>
      <Shade w={34} />
      <Path d="M31 12 L29 88 M67 56 L71 88 M38 56 L37 80 M64 14 L62 52" stroke={hue.woodDark} strokeWidth={7} strokeLinecap="round" />
      <Path d="M29 13 C40 8 56 8 66 13 C68 20 67 28 65 33 C54 29 42 29 31 33 C28 27 28 19 29 13 Z" fill={hue.wood} />
      <Path d="M35 18 C43 15 53 15 60 18" stroke={hue.woodLight} strokeWidth={3.4} strokeLinecap="round" fill="none" />
      <Path d="M25 58 C38 52 62 52 76 57 C78 61 77 65 74 66 C58 70 42 70 28 67 C24 65 23 61 25 58 Z" fill={hue.wood} />
      <Path d="M27 53 C40 46 61 46 74 52 C76 56 75 60 72 61 C58 64 42 64 29 61 C25 60 25 56 27 53 Z" fill={hue.ember} />
      <Path d="M35 53 C43 50 53 50 60 51" stroke={hue.emberLight} strokeWidth={3.4} strokeLinecap="round" fill="none" />
    </>
  ),
  machines: (
    <>
      <Shade w={40} />
      <Path d="M20 88 L20 16 C20 12 23 10 27 10 L68 10 C74 10 78 13 78 18 L78 24" stroke={hue.steelDark} strokeWidth={7} strokeLinecap="round" fill="none" />
      <Path d="M46 88 L46 12" stroke={hue.steelDark} strokeWidth={6} strokeLinecap="round" />
      <Rect x={12} y={84} width={46} height={7} rx={3.5} fill={hue.steelDark} />
      <Path d="M33 14 L33 48" stroke={hue.steelLight} strokeWidth={3} />
      <Rect x={22} y={46} width={22} height={9} rx={3} fill={hue.sun} /><Rect x={22} y={56.6} width={22} height={8} rx={3} fill={hue.brick} />
      <Rect x={22} y={66} width={22} height={8} rx={3} fill={hue.brick} /><Rect x={22} y={75.4} width={22} height={8} rx={3} fill={hue.brickDark} />
      <Circle cx={78} cy={24} r={7} fill={hue.steel} /><Circle cx={78} cy={24} r={2.6} fill={hue.cream} />
      <Path d="M78 31 L78 50" stroke={hue.steel} strokeWidth={3} />
      <Path d="M78 50 L67 62 L89 62 Z" stroke={hue.steel} strokeWidth={3.4} strokeLinejoin="round" fill="none" /><Rect x={62} y={59} width={32} height={8} rx={4} fill={hue.ember} />
    </>
  ),
  body: (
    <>
      <Shade w={24} />
      <Path d="M42 60 L36 85 M56 60 L64 85" stroke={hue.denim} strokeWidth={11} strokeLinecap="round" />
      <Path d="M36 87 L29 88 M64 87 L72 88" stroke={hue.sun} strokeWidth={8} strokeLinecap="round" />
      <Path d="M40 38 L22 18 M58 38 L77 18" stroke={hue.skin} strokeWidth={8} strokeLinecap="round" />
      <Path d="M40 39 L31 29 M58 39 L68 28" stroke={hue.ember} strokeWidth={11} strokeLinecap="round" />
      <Path d="M36 36 C42 32 57 32 63 36 C64 46 62 56 62 64 C54 67 44 67 36.6 64 C36.6 54 35 46 36 36 Z" fill={hue.ember} />
      <Circle cx={49.6} cy={18.6} r={11.6} fill={hue.skin} />
      <Path d="M37.6 20 C36 8 44 3 51 4 C60 5 63 12 61.6 20 C58 17 56 13 54.6 11 C50 15 43 16 37.6 20 Z" fill={hue.brown} />
      <Path d="M45 23.4 C48 26.4 52 26.4 55 23.4" stroke={hue.ink} strokeWidth={2} strokeLinecap="round" fill="none" />
      <Path d="M14 30 C10 24 11 16 15 11 M85 30 C89 24 88 16 84 11" stroke={hue.sun} strokeWidth={4} strokeLinecap="round" fill="none" />
    </>
  ),
  home: (
    <>
      <Shade w={40} />
      <Rect x={66} y={16} width={10} height={24} rx={3} fill={hue.woodDark} />
      <Path d="M20 46 C30 42 70 42 80 46 L79 86 C79 89 77 91 74 91 L26 91 C23 91 21 89 21 86 Z" fill={hue.paper} /><Path d="M66 44 L80 46 L79 86 C79 89 77 91 74 91 L64 91 Z" fill={hue.shade} />
      <Path d="M46 13 C49 10.6 52 10.6 55 13 L91 44 C94 48 91 52 86 51 C64 46 36 46 14 51 C9 52 6 48 10 44 Z" fill={hue.ember} />
      <Path d="M46 13 C49 10.6 52 10.6 55 13 L60 17.6 C48 22 28 36 14 51 C9 52 6 48 10 44 Z" fill={hue.emberLight} opacity={0.55} />
      <Path d="M42 91 L42 70 C42 60 60 60 60 70 L60 91 Z" fill={hue.fern} /><Circle cx={55.6} cy={77} r={2} fill={hue.sunLight} />
      <Rect x={27} y={58} width={11} height={13} rx={4} fill={hue.sun} /><Rect x={65} y={58} width={10} height={13} rx={4} fill={hue.sun} />
    </>
  ),
  both: (
    <>
      <Shade w={43} />
      <G transform="translate(-2 6) scale(0.72)">
        <Rect x={66} y={16} width={10} height={24} rx={3} fill={hue.woodDark} />
        <Path d="M20 46 C30 42 70 42 80 46 L79 112 C79 115 77 117 74 117 L26 117 C23 117 21 115 21 112 Z" fill={hue.paper} />
        <Path d="M46 13 C49 10.6 52 10.6 55 13 L91 44 C94 48 91 52 86 51 C64 46 36 46 14 51 C9 52 6 48 10 44 Z" fill={hue.ember} />
        <Path d="M46 13 C49 10.6 52 10.6 55 13 L60 17.6 C48 22 28 36 14 51 C9 52 6 48 10 44 Z" fill={hue.emberLight} opacity={0.55} />
        <Path d="M27 117 L27 80 C27 68 47 68 47 80 L47 117 Z" fill={hue.fern} /><Circle cx={42} cy={95} r={2.4} fill={hue.sunLight} />
        <Rect x={57} y={62} width={14} height={16} rx={4.4} fill={hue.sun} />
      </G>
      <G transform="translate(66 73) scale(0.8)"><Weight x={0} y={0} turn={-14} tone={hue.denim} dark={hue.denimDark} light={hue.denimLight} /></G>
    </>
  ),
  gym: (
    <>
      <Shade w={43} />
      <Path d="M12 34 C12 29 15 27 19 27 L81 27 C85 27 88 29 88 34 L88 91 L12 91 Z" fill={hue.denim} />
      <Path d="M20 48 L80 48 L80 91 L20 91 Z" fill={hue.sunLight} /><Path d="M20 48 L42 48 L20 74 Z M58 48 L68 48 L30 91 L20 91 L20 90 Z" fill={hue.cream} opacity={0.6} />
      <Path d="M50 48 L50 91" stroke={hue.denimDark} strokeWidth={4} /><Path d="M44 66 L44 76 M56 66 L56 76" stroke={hue.denimDark} strokeWidth={3.4} strokeLinecap="round" />
      <Rect x={14} y={11} width={72} height={27} rx={13.5} fill={hue.cream} />
      <Rect x={32} y={22} width={36} height={5} rx={2.5} fill={hue.steelDark} /><Rect x={29} y={15.5} width={9} height={18} rx={4} fill={hue.ember} /><Rect x={62} y={15.5} width={9} height={18} rx={4} fill={hue.ember} />
      <Rect x={24} y={19} width={7} height={11} rx={3} fill={hue.emberDark} /><Rect x={69} y={19} width={7} height={11} rx={3} fill={hue.emberDark} />
    </>
  ),
  'bag-light': <Tote full={0} />,
  'bag-steady': <Tote full={1} />,
  'bag-strong': <Tote full={2} />,
  'floor-easy': <Quiet pose="mat" x={46} y={58} side={146} />,
  'floor-slow': <Quiet pose="knee" x={32} y={36} side={170} />,
  'floor-no': <Quiet pose="stand" x={46} y={6} side={200} />,
  stairs: (
    <>
      <Shade w={44} />
      <Path d="M62 46 L62 18 C62 6 88 6 88 18 L88 46 Z" fill={hue.fern} /><Path d="M67 46 L67 19 C67 12 83 12 83 19 L83 46 Z" fill={hue.sunLight} />
      <Path d="M8 91 L8 78 C8 75 10 74 12 74 L27 74 L27 63 C27 60 29 59 31 59 L46 59 L46 49 C46 46 48 45 50 45 L90 45 C92.6 45 94 46.6 94 49 L94 91 Z" fill={hue.ember} />
      <Path d="M8 80 L8 78 C8 75 10 74 12 74 L30 74 L30 80 Z M27 65 L27 63 C27 60 29 59 31 59 L49 59 L49 65 Z M46 51 L46 49 C46 46 48 45 50 45 L90 45 C92.6 45 94 46.6 94 49 L94 51 Z" fill={hue.emberLight} />
      <Path d="M16 74 L16 50 M36 59 L36 35 M55 45 L55 21" stroke={hue.woodDark} strokeWidth={4.4} strokeLinecap="round" />
      <Path d="M10 53 L16 49 L55 20" stroke={hue.wood} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  spark: (
    <>
      <Path d="M16 64 C8 40 28 16 54 18 C80 20 90 48 74 66 C60 82 34 76 34 56 C34 42 50 36 58 46 C62 52 58 60 52 58" stroke={hue.emberLight} strokeWidth={13} strokeLinecap="round" fill="none" />
      <Path d="M17 58 C14 38 30 20 53 21 C72 23 83 40 78 55" stroke={hue.sunLight} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M28 84 C40 92 58 92 70 84" stroke={hue.sun} strokeWidth={7} strokeLinecap="round" fill="none" />
      <Path d="M89 14 C90 20 92 22 98 23 C92 24 90 26 89 32 C88 26 86 24 80 23 C86 22 88 20 89 14 Z" fill={hue.sun} />
      <Path d="M10 8 C10.8 13 12 14 17 15 C12 16 10.8 17 10 22 C9.2 17 8 16 3 15 C8 14 9.2 13 10 8 Z" fill={hue.brick} />
    </>
  ),
  hands: (
    <>
      <G transform="translate(37 44) rotate(-9) scale(1.06)"><OpenHand skin={hue.skinDeep} shade={hue.skinDeepShade} sleeve={hue.denim} sleeveDark={hue.denimDark} /></G>
      <G transform="translate(67 58) rotate(11) scale(-0.74 0.74)"><OpenHand skin={hue.skin} shade={hue.skinShade} sleeve={hue.sun} sleeveDark={hue.sunDark} /></G>
    </>
  ),
  tree: (
    <>
      <Shade w={34} />
      <Path d="M20 80 C20 60 28 46 44 47 C53 47.6 58 53 60 60 L58 34 C62 28 76 28 80 34 L83 64 C84 80 72 90 55 89 C40 88 28 88 20 80 Z" fill={hue.skin} />
      <Path d="M43 58 C50 55 57 58.6 60 65" stroke={hue.skinShade} strokeWidth={3} strokeLinecap="round" fill="none" />
      <Path d="M62 88.4 C74 87 83.6 78 83 64 L82 54 C82 70 74 80 58 83 Z" fill={hue.skinShade} opacity={0.5} />
      <Path d="M56 36 C48 33 45.6 26 47.6 20 C49 12 57 7.4 66 8 C76 8.4 83 14 83 23 C83 31 78 37 70 37.6 C65 38 60 37.6 56 36 Z" fill={hue.skin} />
      <Path d="M50 15 C54 13 60 13.4 63 16 M48 21.6 C53 19.4 59 19.8 62.6 22.4 M49.6 28.4 C54 26.4 59 26.6 62 28.8" stroke={hue.skinShade} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <Path d="M80 18 C76 13.6 69 14.6 67 19 C65.4 23.6 68.6 27.6 73 28" stroke={hue.skinShade} strokeWidth={2.6} strokeLinecap="round" fill="none" />
      <Path d="M58 40 L80.6 37.6 L81.2 43 L58.4 45.4 Z" fill={hue.fern} /><Path d="M66 39.2 L68 44.4 M73 38.4 L75 43.6" stroke={hue.sun} strokeWidth={2.6} />
      <Path d="M7 62 C12 50 22 45 32 46 C29 60 29 76 34 89 C24 92.4 13 91 6 85 C4 77 4.6 69 7 62 Z" fill={hue.ember} />
      <Path d="M27 44.6 C33 43.4 38 45 41 48 C37 62 38 76 43 88 C39 92.4 33 92.6 29.6 91.4 C24.6 78 23.6 59 27 44.6 Z" fill={hue.emberDark} />
      <Path d="M89 32 L96 29 M90 44 L98 45 M86 20 L92 14" stroke={hue.sun} strokeWidth={4.4} strokeLinecap="round" />
    </>
  ),
  barbell: (
    <>
      <Shade w={44} y={82} />
      <Path d="M3 50 L97 50" stroke={hue.steel} strokeWidth={6} strokeLinecap="round" /><Path d="M34 50 L66 50" stroke={hue.steelLight} strokeWidth={6} />
      <Rect x={10} y={35} width={9} height={30} rx={4.4} fill={hue.sun} /><Rect x={81} y={35} width={9} height={30} rx={4.4} fill={hue.sun} />
      <Rect x={17} y={27} width={10} height={46} rx={5} fill={hue.brick} /><Rect x={73} y={27} width={10} height={46} rx={5} fill={hue.brick} />
      <Rect x={25} y={19} width={11} height={62} rx={5.5} fill={hue.ember} /><Rect x={64} y={19} width={11} height={62} rx={5.5} fill={hue.ember} />
      <Path d="M30.5 28 L30.5 48 M69.5 28 L69.5 48" stroke={hue.emberLight} strokeWidth={3.4} strokeLinecap="round" />
    </>
  ),
  letter: (
    <>
      <Shade w={40} />
      <Path d="M10 42 L50 14 L90 42 L88 86 C88 88 87 89 85 89 L15 89 C13 89 12 88 12 86 Z" fill={hue.sunDark} />
      <Path d="M22 20 C40 17 60 17 78 20 L78 66 L22 66 Z" fill={hue.paper} />
      <Path d="M32 30 C44 28 56 28 68 30 M32 39 C40 37.4 48 37.4 56 39" stroke={hue.shade} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d="M10 42 L42 66 L12 88 Z M90 42 L58 66 L88 88 Z" fill={hue.sun} />
      <Path d="M12 88 L44 63 C48 60 52 60 56 63 L88 88 C87 89 86 89.4 85 89.4 L15 89.4 C14 89.4 13 89 12 88 Z" fill={hue.sunLight} />
      <Path d="M50 80 C38 72 36 65 40.6 61 C44.6 58 48.6 60 50 64 C51.4 60 55.4 58 59.4 61 C64 65 62 72 50 80 Z" fill={hue.ember} />
    </>
  ),
  phone: (
    <>
      <Shade w={24} />
      <Rect x={28} y={10} width={44} height={80} rx={10} fill={hue.ink} /><Rect x={32} y={15} width={36} height={70} rx={6.5} fill={hue.denimLight} />
      <Path d="M32 62 C44 54 56 70 68 60 L68 78.5 C68 82 65 85 61.5 85 L38.5 85 C35 85 32 82 32 78.5 Z" fill={hue.fernLight} />
      <Path d="M48 22 L84 22 C90 22 93 26 93 31 L93 45 C93 50 90 54 84 54 L64 54 L54 63 L54 54 L48 54 C42 54 39 50 39 45 L39 31 C39 26 42 22 48 22 Z" fill={hue.ember} />
      <Path d="M66 48 C55 41 53 35 57 31.4 C60.6 28.6 64.6 30.4 66 34 C67.4 30.4 71.4 28.6 75 31.4 C79 35 77 41 66 48 Z" fill={hue.paper} />
    </>
  ),
  mug: (
    <>
      <Shade w={32} x={46} />
      <Path d="M36 28 C30 22 42 18 36 8 M54 28 C48 22 60 18 54 8" stroke={hue.shade} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M70 48 C92 42 92 78 66 74" stroke={hue.emberDark} strokeWidth={8} strokeLinecap="round" fill="none" />
      <Path d="M17 38 L75 38 L73 74 C72 85 64 91 54 91 L38 91 C28 91 20 85 19 74 Z" fill={hue.ember} />
      <Ellipse cx={46} cy={38} rx={29} ry={6} fill={hue.emberLight} /><Ellipse cx={46} cy={38.6} rx={24} ry={4} fill={hue.woodDark} />
      <Path d="M46 78 C34 70 32 62 37 58 C41 55 44.6 57 46 61 C47.4 57 51 55 55 58 C60 62 58 70 46 78 Z" fill={hue.cream} />
    </>
  ),
  lock: (
    <>
      <Shade w={30} />
      <Path d="M31 48 L31 34 C31 6 69 6 69 34 L69 48" stroke={hue.steel} strokeWidth={9} strokeLinecap="round" fill="none" />
      <Path d="M22 52 C22 45 26 42 32 42 L68 42 C74 42 78 45 78 52 L78 76 C78 86 72 91 63 91 L37 91 C28 91 22 86 22 76 Z" fill={hue.sun} />
      <Path d="M22 72 C38 80 62 80 78 72 L78 76 C78 86 72 91 63 91 L37 91 C28 91 22 86 22 76 Z" fill={hue.sunDark} opacity={0.6} />
      <Path d="M50 77 C38 69 36 61.4 41 57.4 C45 54.4 48.6 56.4 50 60.4 C51.4 56.4 55 54.4 59 57.4 C64 61.4 62 69 50 77 Z" fill={hue.ink} />
    </>
  ),
};
