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

/** One dumbbell, lying along x. */
function Weight({ x, y, turn, tone, dark, light }: { x: number; y: number; turn: number; tone: string; dark: string; light: string }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${turn})`}>
      <Path d="M-18 -3.4 C-8 -4.6 8 -4.6 18 -3.4 L18 3.4 C8 4.6 -8 4.6 -18 3.4 Z" fill={hue.steel} />
      <Path d="M-15 -2 C-6 -2.8 6 -2.8 15 -2" stroke={hue.steelLight} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      {[-1, 1].map((k) => (
        <G key={k} transform={`translate(${26 * k} 0)`}>
          <Path d="M-8.8 -11 L-5.8 -15.6 L6.6 -15.6 L9.6 -11 L9.6 11 L6.6 15.6 L-5.8 15.6 L-8.8 11 Z" fill={tone} />
          <Path d="M-8.8 5 L9.6 5 L9.6 11 L6.6 15.6 L-5.8 15.6 L-8.8 11 Z" fill={dark} /><Path d="M-8.8 -7 L9.6 -7 L9.6 -11 L6.6 -15.6 L-5.8 -15.6 L-8.8 -11 Z" fill={light} />
        </G>
      ))}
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

/** The movement figure, sitting, kneeling or standing. */
function Quiet({ pose, x, y, side }: { pose: keyof typeof quietPoses; x: number; y: number; side: number }) {
  return (
    <G transform={`scale(${100 / side}) translate(${-x} ${-y})`}>
      <Ellipse cx={pose === 'mat' ? 118 : 122} cy={floor + 3} rx={pose === 'mat' ? 74 : 78} ry={6} fill={hue.shadow} opacity={0.12} />
      {pose === 'mat' && (
        <Path d={`M48 ${floor} C48 ${floor - 4} 52 ${floor - 4} 56 ${floor - 4} L184 ${floor - 4} C190 ${floor - 4} 191 ${floor + 5} 184 ${floor + 5} L54 ${floor + 5} C50 ${floor + 5} 48 ${floor + 3} 48 ${floor} Z`} fill={hue.fern} />
      )}
      {pose !== 'mat' && <G transform="translate(0 -4)"><Chair x={144} /></G>}
      <Posed solved={quiet[pose]} />
    </G>
  );
}
const floor = box.ground;
const quiet = { mat: quietPoses.mat(), knee: quietPoses.knee(), stand: quietPoses.stand() } as const;

function Orange({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${r / 10})`}>
      <Circle r={10} fill={hue.ember} /><Path d="M-6.4 -2 C-5.4 -5 -3 -6.6 0 -6.8" stroke={hue.emberLight} strokeWidth={2} strokeLinecap="round" fill="none" />
      <Path d="M0.6 -9 C2 -13.4 6 -14.4 9 -13.2 C7.4 -9.6 4 -8 0.6 -9 Z" fill={hue.fernDark} />
    </G>
  );
}

const Loaf = ({ turn, x, y }: { turn: number; x: number; y: number }) => (
  <G transform={`translate(${x} ${y}) rotate(${turn})`}>
    <Path d="M-5.6 30 L-5.6 -12 C-5.6 -20 5.6 -20 5.6 -12 L5.6 30 Z" fill={hue.woodLight} />
    <Path d="M2 -16.6 C4.6 -16 5.6 -14 5.6 -12 L5.6 30 L2 30 Z" fill={hue.wood} opacity={0.55} />
    <Path d="M-3 -8 L2.4 -11 M-3 0 L2.4 -3 M-3 8 L2.4 5" stroke={hue.woodDark} strokeWidth={1.7} strokeLinecap="round" opacity={0.8} />
  </G>
);

/** A canvas shopping bag, a little fuller each time. */
function Tote({ full }: { full: 0 | 1 | 2 }) {
  const w = [21, 27, 34][full], top = [48, 45, 42][full], reach = [24, 26, 28][full];
  const left = 50 - w, right = 50 + w;
  const side = `C${right + 1.5} ${top + 16} ${right + 1.5} 76 ${right - 1} 87.4`;
  return (
    <>
      <Shade w={w + 8} />
      <Path d={`M${50 - w * 0.42} ${top + 3} C${50 - w * 0.4} ${top - reach * 1.24} ${50 + w * 0.5} ${top - reach * 1.24} ${50 + w * 0.52} ${top + 3}`} stroke={hue.denimDark} strokeWidth={3} fill="none" />
      {full === 0 && <Orange x={55} y={45} r={9} />}
      {full === 1 && <><Loaf x={63} y={38} turn={12} /><Orange x={39} y={42} r={9.5} /></>}
      {full === 2 && (
        <>
          <Loaf x={74} y={32} turn={14} />
          <Path d="M44 48 L44 27 C44 23 47.4 22 47.4 18 L47.4 12 L54.6 12 L54.6 18 C54.6 22 58 23 58 27 L58 48 Z" fill={hue.paper} />
          <Path d="M53 12 L54.6 12 L54.6 18 C54.6 22 58 23 58 27 L58 48 L53.4 48 Z" fill={hue.shade} />
          <Rect x={46.6} y={8.4} width={8.8} height={5} rx={1.4} fill={hue.fern} /><Rect x={44} y={30} width={14} height={9} fill={hue.fernLight} />
          <Path d="M17 45 C15 34 21 26 29 25 C37 25 41 32 40 46 Z" fill={hue.fern} />
          <Path d="M22 43 C21 36 24 30 28 28 M31 43 C32 37 32 32 30 28" stroke={hue.fernLight} strokeWidth={1.8} strokeLinecap="round" fill="none" />
        </>
      )}
      <Path d={`M${left} ${top} C${50 - w * 0.4} ${top + 2.6} ${50 + w * 0.4} ${top + 2.6} ${right} ${top} ${side} C${50 + w * 0.5} 91.4 ${50 - w * 0.5} 91.4 ${left + 1} 87.4 C${left - 1.5} 76 ${left - 1.5} ${top + 16} ${left} ${top} Z`} fill={hue.denim} />
      <Path d={`M${right} ${top} ${side} C${50 + w * 0.8} 89 ${50 + w * 0.7} 89.4 ${50 + w * 0.6} 89.7 C${50 + w * 0.8} 76 ${50 + w * 0.74} ${top + 14} ${50 + w * 0.62} ${top + 1.6} Z`} fill={hue.denimDark} opacity={0.6} />
      <Path d={`M${left - 0.4} ${top + 5} C${50 - w * 0.4} ${top + 7.6} ${50 + w * 0.4} ${top + 7.6} ${right + 0.5} ${top + 5}`} stroke={hue.denimLight} strokeWidth={1.2} strokeDasharray="2.4 2" fill="none" />
      <Path d={`M${50 - w * 0.52} ${top + 15} C${50 - w * 0.56} ${top - reach} ${50 + w * 0.36} ${top - reach} ${50 + w * 0.38} ${top + 15}`} stroke={hue.denimLight} strokeWidth={3.4} strokeLinecap="round" fill="none" />
    </>
  );
}

/** A front door under a small porch roof, light from the left. */
const Doorway = ({ plant = true }: { plant?: boolean }) => (
  <>
    <Rect x={13} y={13} width={74} height={77} rx={2} fill={hue.wall} /><Path d="M71 26 L87 26 L87 90 L71 90 Z" fill={hue.wallShade} opacity={0.55} />
    <Path d="M13 40 L30 40 M13 58 L30 58 M13 76 L30 76 M70 40 L87 40 M70 58 L87 58" stroke={hue.wallShade} strokeWidth={1.2} />
    <Rect x={31} y={28} width={38} height={61} fill={hue.paper} /><Path d="M65.6 28 L69 28 L69 89 L65.6 89 Z" fill={hue.wallShade} />
    <Rect x={35} y={32} width={30} height={9} fill={hue.sun} /><Path d="M35 32 L48 32 L38 41 L35 41 Z" fill={hue.sunLight} /><Path d="M50 32 L50 41" stroke={hue.paper} strokeWidth={1.6} />
    <Rect x={35} y={43.4} width={30} height={45.6} fill={hue.fern} /><Path d="M59.6 43.4 L65 43.4 L65 89 L59.6 89 Z" fill={hue.fernDark} opacity={0.5} />
    <Path d="M39.4 48 L48 48 L48 63 L39.4 63 Z M52 48 L60.6 48 L60.6 63 L52 63 Z M39.4 70 L48 70 L48 84 L39.4 84 Z M52 70 L60.6 70 L60.6 84 L52 84 Z" fill={hue.fernDark} opacity={0.55} />
    <Circle cx={61.6} cy={66.6} r={1.8} fill={hue.sunLight} />
    <Path d="M22 27 L50 10 L78 27 L78 31 L50 15.4 L22 31 Z" fill={hue.ember} /><Path d="M50 10 L78 27 L78 31 L50 15.4 Z" fill={hue.emberDark} /><Path d="M27 28.2 L50 15.4 L73 28.2 Z" fill={hue.paper} />
    <Path d="M20.4 44 L24.6 44 L25.6 52 L19.4 52 Z" fill={hue.sun} /><Path d="M19 43.6 L26 43.6 M22.5 40.4 L22.5 43" stroke={hue.steelDark} strokeWidth={1.8} strokeLinecap="round" />
    <Rect x={27} y={88} width={46} height={3.4} rx={0.8} fill={hue.steelLight} />
    {plant && (
      <>
        <Path d="M78 77 C74 70 74 62 77 55 C80 61 80.6 70 78 77 Z M78 77 C79 69 82.6 64 88 61 C88 68 84.6 74 78 77 Z M78 77 C76.6 71 73 67 69 65.6 C69 71.6 72.6 75.6 78 77 Z" fill={hue.fernDark} />
        <Path d="M71.4 76 L85 76 L83.4 91 L73 91 Z" fill={hue.ember} /><Path d="M80.6 76 L85 76 L83.4 91 L79.6 91 Z" fill={hue.emberDark} />
      </>
    )}
  </>
);

/** A dumbbell on its shelf, seen from the end. */
const End = ({ x, y, r, tone, dark }: { x: number; y: number; r: number; tone: string; dark: string }) => (
  <G transform={`translate(${x} ${y}) scale(${r / 10})`}>
    <Path d="M-10 -4.4 L-4.4 -10 L4.4 -10 L10 -4.4 L10 4.4 L4.4 10 L-4.4 10 L-10 4.4 Z" fill={tone} /><Path d="M10 -4.4 L10 4.4 L4.4 10 L-4.4 10 L-8.6 5.8 Z" fill={dark} opacity={0.55} />
    <Circle r={3} fill={hue.steelLight} opacity={0.8} />
  </G>
);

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
      <Path d="M36 46 C27 8 73 8 64 46" stroke={hue.steelDark} strokeWidth={8} strokeLinecap="round" fill="none" />
      <Path d="M37.4 28 C40 19.6 46 17 52 17.2" stroke={hue.steel} strokeWidth={2.2} strokeLinecap="round" fill="none" />
      <Path d="M50 37 C68 37 77.6 50 77 65 C76.4 77 71 85.6 65 90 L35 90 C29 85.6 23.6 77 23 65 C22.4 50 32 37 50 37 Z" fill={hue.denim} />
      <Path d="M66 41.6 C74 46.6 77.4 55.6 77 65 C76.4 77 71 85.6 65 90 L46 90 C62 82 70 62 66 41.6 Z" fill={hue.denimDark} opacity={0.65} />
      <Path d="M31 62 C31.4 53.4 36 47.6 43 45.6" stroke={hue.denimLight} strokeWidth={3} strokeLinecap="round" fill="none" />
      <Circle cx={48} cy={66} r={9} stroke={hue.denimLight} strokeWidth={1.8} fill="none" />
    </>
  ),
  bands: (
    <>
      <Shade w={34} />
      <Path d="M22 74 C8 52 18 18 42 16 C68 14 60 50 48 60 C36 72 40 88 58 86" stroke={hue.fernDark} strokeWidth={8.4} strokeLinecap="round" fill="none" />
      <Path d="M78 72 C94 48 80 16 58 20 C36 24 42 48 54 60 C66 72 58 88 40 85 C32 84 26 80 22 74" stroke={hue.fern} strokeWidth={8.4} strokeLinecap="round" fill="none" />
      <Path d="M82 62 C88 46 78 21 60 21" stroke={hue.fernLight} strokeWidth={2} strokeLinecap="round" fill="none" />
      <Path d="M58 86 C68 85 74 80 78 72" stroke={hue.fern} strokeWidth={8.4} strokeLinecap="round" fill="none" />
    </>
  ),
  chair: (
    <>
      <Shade w={34} />
      <Path d="M31 12 L29 88 M67 56 L71 88 M38 56 L37 80 M64 14 L62 52" stroke={hue.woodDark} strokeWidth={5.4} strokeLinecap="round" />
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
      <Shade w={22} />
      <Path d="M39 52 L61 52 C62.4 64 61.6 76 59.6 87 L51.6 87 C51.8 77 51.4 68 50 61 C48.6 68 48.2 77 48.4 87 L40.4 87 C38.4 76 37.6 64 39 52 Z" fill={hue.denim} />
      <Path d="M55 52 L61 52 C62.4 64 61.6 76 59.6 87 L55.6 87 C57 76 57.2 64 55 52 Z M50 61 L48.6 68 L48.2 58 Z" fill={hue.denimDark} opacity={0.7} />
      <Path d="M35 91 C35 88 38 86 41 86 L48.6 86 L48.6 91 Z M65 91 C65 88 62 86 59 86 L51.4 86 L51.4 91 Z" fill={hue.fernDark} />
      <Path d="M31.4 44 C30 50 29 55 29 60 M68.6 44 C70 50 71 55 71 60" stroke={hue.skin} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M43 27 C38 27.6 34.6 29.6 33 34 C31 39 29.4 44 28.6 49 L34.6 50 C35.6 46 36.8 43 38 40.4 L38 56 C45 58.4 55 58.4 62 56 L62 40.4 C63.2 43 64.4 46 65.4 50 L71.4 49 C70.6 44 69 39 67 34 C65.4 29.6 62 27.6 57 27 Z" fill={hue.ember} />
      <Path d="M57 27 C62 27.6 65.4 29.6 67 34 C69 39 70.6 44 71.4 49 L65.4 50 C64.4 46 63.2 43 62 40.4 L62 56 C59.8 56.8 57.4 57.3 55 57.6 C58 47 58.6 36 55 27.4 Z" fill={hue.emberDark} opacity={0.55} />
      <Path d="M45.6 20 L54.4 20 L54.4 27 C52 30 48 30 45.6 27 Z" fill={hue.skinShade} />
      <G transform="translate(6 3) scale(0.88)">
        <Path d="M41.6 13 C41.6 6.6 45 4 50 4 C55 4 58.4 6.6 58.4 13 C58.4 19.6 54.6 24 50 24 C45.4 24 41.6 19.6 41.6 13 Z" fill={hue.skin} />
        <Path d="M41 14 C39.6 6 44 1.6 50.6 1.8 C57 2 60.4 6.4 59 14 C58 11.4 57 9.6 55.6 8.4 C51 9.6 45.6 9.4 43.4 9 C42.2 10.4 41.4 12 41 14 Z" fill={hue.steelDark} />
        <Path d="M46.8 18.4 C48.6 19.8 51.4 19.8 53.2 18.4" stroke={hue.brick} strokeWidth={1.2} strokeLinecap="round" fill="none" /><Path d="M46.6 13.6 l0.1 0 M53.4 13.6 l0.1 0" stroke={hue.ink} strokeWidth={1.8} strokeLinecap="round" />
      </G>
    </>
  ),
  home: <><Shade w={43} /><Doorway /></>,
  both: (
    <>
      <Shade w={43} />
      <G transform="translate(-6 6) scale(0.94)"><Doorway plant={false} /></G>
      <Ellipse cx={72} cy={89} rx={27} ry={3} fill={hue.shadow} opacity={0.22} />
      <G transform="translate(71 78) scale(0.76)"><Weight x={0} y={0} turn={-8} tone={hue.denim} dark={hue.denimDark} light={hue.denimLight} /></G>
    </>
  ),
  gym: (
    <>
      <Shade w={44} />
      <Path d="M17 14 L17 88 M83 14 L83 88" stroke={hue.steelDark} strokeWidth={5} strokeLinecap="round" /><Path d="M9 89 L25 89 M75 89 L91 89" stroke={hue.steelDark} strokeWidth={4.4} strokeLinecap="round" />
      {[31, 44, 57, 70].map((x) => <End key={x} x={x - 0.5} y={22} r={5.6} tone={hue.ember} dark={hue.emberDark} />)}
      {[30, 50, 70].map((x) => <End key={x} x={x} y={44.4} r={7.6} tone={hue.denim} dark={hue.denimDark} />)}
      {[29, 50, 71].map((x) => <End key={x} x={x} y={69.8} r={9.2} tone={hue.denim} dark={hue.denimDark} />)}
      <Path d="M14 30 L86 30 M14 54 L86 54 M14 81 L86 81" stroke={hue.steel} strokeWidth={4.4} strokeLinecap="round" /><Path d="M15 29 L85 29 M15 53 L85 53 M15 80 L85 80" stroke={hue.steelLight} strokeWidth={1.4} strokeLinecap="round" />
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
      <Rect x={61} y={7} width={29} height={39} fill={hue.wallShade} /><Rect x={64.4} y={11} width={22.2} height={35} fill={hue.fern} /><Path d="M82 11 L86.6 11 L86.6 46 L82 46 Z" fill={hue.fernDark} opacity={0.5} />
      <Rect x={68} y={15} width={11} height={12} fill={hue.sunLight} /><Circle cx={69} cy={32} r={1.5} fill={hue.sunLight} />
      <Path d="M8 91 L8 76 L27 76 L27 61 L46 61 L46 46 L94 46 L94 91 Z" fill={hue.wallShade} /><Path d="M8 91 L8 84 L27 84 L27 69 L46 69 L46 54 L94 54 L94 91 Z" fill={hue.clay} opacity={0.45} />
      <Path d="M6 73.6 L29 73.6 L29 78 L6 78 Z M25 58.6 L48 58.6 L48 63 L25 63 Z M44 43.6 L95.6 43.6 L95.6 48 L44 48 Z" fill={hue.ember} />
      <Path d="M16 73.6 L16 51 M35.6 58.6 L35.6 36 M55 43.6 L55 21" stroke={hue.woodDark} strokeWidth={2.8} />
      <Path d="M10 54.6 L55 20.4" stroke={hue.wood} strokeWidth={4.6} strokeLinecap="round" />
    </>
  ),
  spark: (
    <>
      <Shade w={26} x={54} />
      <Circle cx={62} cy={42} r={33} fill={hue.sunLight} opacity={0.38} /><Circle cx={62} cy={42} r={23} fill={hue.sun} opacity={0.32} />
      <Path d="M5 38 C24 33 44 30 58 31 C71 32 76 40 74.4 50 C72.6 62 68.6 72 67 83 L51 83 C51 72 51.6 64 52.4 56 C38 60 21 62 7 62.6 C3.4 55 3 45 5 38 Z" fill={hue.denim} />
      <Path d="M7 62.6 C21 62 38 60 52.4 56 C51.6 64 51 72 51 83 L56 83 C56.6 70 58 60 61 50 C43 54.6 23 56.4 5.4 56.6 Z" fill={hue.denimDark} opacity={0.7} />
      <Path d="M52.6 82.6 L65.4 82.6 L65.4 86 L52.6 86 Z" fill={hue.skinShade} /><Path d="M51 91.4 C50.4 87.4 51.4 85 53.4 84.4 C57.4 86 62.4 86 65.4 84 C68.4 87 77.4 87 79.4 91.4 Z" fill={hue.fernDark} />
      <Path d="M20 13.6 C27 15 34 18.6 40 23 C47 23.6 56 25 63 28.4 C69 31.4 73.6 36.4 74 41 C74 43.6 71.6 44.4 69.6 43 C70 45.6 67.6 46.8 65.4 45.2 C65 47.4 62.4 47.8 60.4 46 C55 42.6 50 39.4 45 38.2 C38 36.6 28 33 18.4 28.6 Z" fill={hue.skin} />
      <Path d="M56.4 33 C61.6 35.4 66.4 39 69.6 43 M51.6 35.4 C57 38 62 41.4 65.4 45.2 M41 23.4 C43 27.6 47.4 29.8 52 29.4" stroke={hue.skinShade} strokeWidth={1.7} strokeLinecap="round" fill="none" />
      <Path d="M3 5 C11 6.6 19 9 26 12.6 C22.6 18.6 21 25 21.4 31.6 C15 30 9 27.4 3 24 Z" fill={hue.ember} /><Path d="M20.6 10.2 L26 12.6 C22.6 18.6 21 25 21.4 31.6 L16.4 30.2 C16 23 17.6 16 20.6 10.2 Z" fill={hue.emberDark} />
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
      <Shade w={33} x={46} />
      <Path d="M26 57 C38 58 47 62 52.4 68 C53.6 58 55.6 48 59 38 L72.4 40 C74.4 54 74 68 70 79 C66.6 88 58 91 48 90 C40 89 32 88.6 24 89 Z" fill={hue.skin} />
      <Path d="M24 82 C36 81 46 84 54 83 C63 81 66.6 64 67 39.2 L72.4 40 C74.4 54 74 68 70 79 C66.6 88 58 91 48 90 C40 89 32 88.6 24 89 Z" fill={hue.skinShade} opacity={0.7} />
      <Path d="M45.6 63 C49.6 65 52 67.4 52.6 71.6" stroke={hue.skinShade} strokeWidth={2} strokeLinecap="round" fill="none" />
      <G transform="translate(66 27) scale(0.92)"><Weight x={0} y={0} turn={-8} tone={hue.denim} dark={hue.denimDark} light={hue.denimLight} /></G>
      <Path d="M57.6 41 C54.6 36 54 28 56 22.4 C59 18.6 70.6 17.4 74.6 20.4 C77 26 76.6 34 73.4 42 Z" fill={hue.skin} />
      <Path d="M61 20 L61.6 30 M66 19 L66.6 29.4 M71 19.2 L71 29 M56.4 32 C62 29.6 68 31 70 35" stroke={hue.skinShade} strokeWidth={1.8} strokeLinecap="round" fill="none" />
      <Path d="M5 58 C12 53 24 52 33 55 C30.4 66 30.6 79 33 90.4 C24 92.6 12 92.4 5.6 89.4 C2.6 79 2.4 67 5 58 Z" fill={hue.ember} />
      <Path d="M27.6 53.8 L33 55 C30.4 66 30.6 79 33 90.4 L27.6 91.6 C25.4 79 25.4 66 27.6 53.8 Z" fill={hue.emberDark} />
    </>
  ),
  barbell: (
    <>
      <Shade w={44} y={82} />
      <Path d="M4 50 L96 50" stroke={hue.steelDark} strokeWidth={4} strokeLinecap="round" /><Path d="M36 49 L64 49" stroke={hue.steelLight} strokeWidth={1.8} strokeLinecap="round" />
      {[0, 74.6].map((x) => (
        <G key={x} transform={x ? 'translate(100 0) scale(-1 1)' : undefined}>
          <Rect x={11} y={36} width={6} height={28} rx={1.8} fill={hue.steel} /><Rect x={17.6} y={28} width={7.4} height={44} rx={2.2} fill={hue.denim} />
          <Path d="M17.6 58 L25 58 L25 70 C25 71.2 24 72 22.8 72 L19.8 72 C18.6 72 17.6 71.2 17.6 70 Z" fill={hue.denimDark} /><Rect x={25.6} y={20} width={8.8} height={60} rx={2.6} fill={hue.ember} />
          <Path d="M25.6 60 L34.4 60 L34.4 77.4 C34.4 79 33.4 80 32 80 L28 80 C26.6 80 25.6 79 25.6 77.4 Z" fill={hue.emberDark} /><Path d="M30 25 L30 46" stroke={hue.emberLight} strokeWidth={1.8} strokeLinecap="round" />
        </G>
      ))}
    </>
  ),
  letter: (
    <>
      <Shade w={42} />
      <Path d="M9 42 L50 15 L91 42 L91 89 L9 89 Z" fill={hue.clayDark} />
      <Path d="M20 17 L80 17 L80 68 L20 68 Z" fill={hue.paper} /><Path d="M75 17 L80 17 L80 68 L75 68 Z" fill={hue.shade} opacity={0.7} />
      <Path d="M29 28 L55 28 M29 36 L67 36 M29 44 L63 44" stroke={hue.steel} strokeWidth={2} strokeLinecap="round" opacity={0.75} />
      <Path d="M9 42 L50 70 L9 89 Z" fill={hue.woodLight} /><Path d="M91 42 L50 70 L91 89 Z" fill={hue.clay} />
      <Path d="M9 89 L46 62.6 C48.6 60.8 51.4 60.8 54 62.6 L91 89 Z" fill={hue.wall} /><Path d="M9.6 88.4 L46 62.6 C48.6 60.8 51.4 60.8 54 62.6 L90.4 88.4" stroke={hue.clayDark} strokeWidth={1.2} fill="none" opacity={0.6} />
      <Path d="M50 53.6 C55 52.8 60.4 57 60.6 62.6 C61 68.6 56 73.6 50 73.4 C44 73.4 39.2 68.6 39.6 62.8 C39.8 57.4 44.6 53.4 50 53.6 Z" fill={hue.brick} />
      <Circle cx={50} cy={63.4} r={6} stroke={hue.brickDark} strokeWidth={1.4} fill="none" /><Path d="M43.4 59.6 C44.6 57.4 46.6 56.2 49 56" stroke={hue.emberLight} strokeWidth={1.4} strokeLinecap="round" fill="none" />
    </>
  ),
  phone: (
    <>
      <Shade w={24} />
      <Rect x={29} y={9} width={42} height={82} rx={7} fill={hue.ink} /><Rect x={32} y={13} width={36} height={74} rx={4} fill={hue.glass} /><Path d="M32 17 C32 14.6 33.6 13 36 13 L62 13 L32 58 Z" fill={hue.glassLight} />
      <Rect x={36.6} y={62} width={20} height={9} rx={3} fill={hue.paper} /><Rect x={43.4} y={74.4} width={20} height={8} rx={3} fill={hue.fern} />
      <Path d="M50 24 L88 24 C91 24 93 26 93 29 L93 48 C93 51 91 53 88 53 L62 53 L54.6 59.6 L54.6 53 L50 53 C47 53 45 51 45 48 L45 29 C45 26 47 24 50 24 Z" fill={hue.ember} />
      <Path d="M53 33.4 L84 33.4 M53 42.6 L74 42.6" stroke={hue.paper} strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  mug: (
    <>
      <Shade w={36} x={48} />
      <Path d="M39 30 C34.6 24 43 19.6 39 11 M52 28 C48.4 23 55.4 18 52 9" stroke={hue.steel} strokeWidth={2.2} strokeLinecap="round" fill="none" opacity={0.55} />
      <Path d="M71 49 C88 45 88 72 68.6 71.4" stroke={hue.emberDark} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M19 40 L73 40 C73.6 58 71 74 62 87 C60.6 89 59 90 57 90 L35 90 C33 90 31.4 89 30 87 C21 74 18.4 58 19 40 Z" fill={hue.ember} />
      <Path d="M62 41 L73 40 C73.6 58 71 74 62 87 C60.6 89 59 90 57 90 L46 90 C57 80 63 62 62 41 Z" fill={hue.emberDark} opacity={0.55} />
      <Path d="M24.8 50 C25.2 58 27 66 30 72.4" stroke={hue.emberLight} strokeWidth={2.6} strokeLinecap="round" fill="none" />
      <Path d="M24.6 76 C38 79 54 79 67.4 76 C66 80 64.2 83.8 62 87 C60.6 89 59 90 57 90 L35 90 C33 90 31.4 89 30 87 C27.8 83.8 26 80 24.6 76 Z" fill={hue.woodLight} />
      <Path d="M57.6 77.4 L67.4 76 C66 80 64.2 83.8 62 87 C60.6 89 59 90 57 90 L49 90 C53 86.6 55.8 82 57.6 77.4 Z" fill={hue.wood} opacity={0.6} />
      <Ellipse cx={46} cy={40} rx={27} ry={5.4} fill={hue.emberLight} /><Ellipse cx={46} cy={40.6} rx={24} ry={4} fill={hue.woodDark} />
    </>
  ),
  lock: (
    <>
      <Shade w={30} />
      <Path d="M33 48 L33 33 C33 9 67 9 67 33 L67 48" stroke={hue.steelDark} strokeWidth={6.4} fill="none" /><Path d="M32 44 L32 33 C32 21 39 14.6 47 13.8" stroke={hue.steelLight} strokeWidth={1.8} strokeLinecap="round" fill="none" />
      <Rect x={23} y={43} width={54} height={47.6} rx={6} fill={hue.sun} />
      <Path d="M66 43 L71 43 C74.4 43 77 45.6 77 49 L77 84.6 C77 88 74.4 90.6 71 90.6 L46 90.6 C60 84 67.6 66 66 43 Z" fill={hue.sunDark} opacity={0.65} /><Path d="M28 53 L28 74" stroke={hue.sunLight} strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M50 58 C46.6 58 44.4 60.4 44.4 63.4 C44.4 65.6 45.6 67.4 47.4 68.4 L45.8 77.6 L54.2 77.6 L52.6 68.4 C54.4 67.4 55.6 65.6 55.6 63.4 C55.6 60.4 53.4 58 50 58 Z" fill={hue.ink} />
    </>
  ),
};
