// Field sketches of what a total is compared with, so "a city bus" is something you can see: seen square from the side, at
// their true proportions, in a thin pen line with a little pencil hatching.
import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import type { ThingName } from './ProgressMath';
import { c, InkDraw, jitter, noise, paint, smooth, time, type PaintName, type Point } from './kit';

type Mark = { d: string; /** `wash` is thin colour, `paper` covers what lies behind, `dark` is solid ink. */ fill?: 'wash' | 'paper' | 'dark'; /** Shading and seams. */ pencil?: boolean };
type Drawing = { h: number; marks: readonly Mark[] };

const ring = (x: number, y: number, r: number, seed = 1) => smooth(Array.from({ length: 10 }, (_, i): Point => {
  const angle = (i / 10) * Math.PI * 2 + 0.4;
  const near = r * (1 + jitter(seed, i) * 0.025);
  return [x + Math.cos(angle) * near, y + Math.sin(angle) * near];
}), true);
/** Parallel strokes leaning the same way, as a pen shades. */
const hatch = (x: number, y: number, count: number, gap: number, long: number, lean = 0.7) => Array.from({ length: count }, (_, i) => {
  const l = long * (0.72 + noise(count, i + x) * 0.4);
  return `M${x + i * gap} ${y}L${x + i * gap + l * lean} ${y - l}`;
}).join('');
const wheel = (x: number, y: number, r: number): Mark[] => [{ d: ring(x, y, r, x), fill: 'dark' }, { d: ring(x, y, r * 0.62, x + 1), fill: 'paper' }, { d: ring(x, y, r * 0.2, x + 2) }];
/** A row of small upright marks: aircraft windows, piano keys. */
const row = (from: number, to: number, gap: number, y: number, tall: number) => Array.from({ length: Math.floor((to - from) / gap) + 1 }, (_, i) => `M${from + i * gap} ${y}L${from + i * gap} ${y + tall}`).join('');

const DRAWINGS: Readonly<Record<ThingName, Drawing>> = {
  jet: { h: 38, marks: [
    { d: 'M3.4 19.4C9 17.6 18 16.9 30 16.8L80 16.8C87.6 17 93.6 19.4 97 23.2C95.6 25.6 91 26.7 84 26.8L34 26.8C22 26.4 12 23.4 3.4 19.4Z', fill: 'wash' },
    { d: 'M23 16.9L11.4 3.6L6 3.6C6.6 8.4 7.4 13.4 9 18.1Z', fill: 'paper' }, { d: 'M17 20.4L4.6 22.8L2.6 22.6L10 19.6Z', fill: 'paper' },
    { d: 'M63 25.4L38.4 31.4L33 31.2L46 25.2Z', fill: 'paper' }, { d: 'M33 31.2L30.6 27.6' }, { d: 'M50.6 30.8C50.4 29 51.6 28 54 27.9L61 27.8C62.8 28.4 62.8 31.4 61 32L54 32.1C51.8 32 50.8 31.8 50.6 30.8Z', fill: 'paper' },
    { d: row(26, 82, 2.8, 20.2, 1), pencil: true }, { d: 'M86 18.6L86 24.6M88.6 19L88.6 24.4M20.4 18.4L20.4 23.6M22.8 18.2L22.8 24' }, { d: 'M91 20L95 21.4L91.4 21.8Z' },
    { d: 'M87 26.8L87 32.6M46.6 29.4L46.6 32.4' }, { d: ring(87, 33.8, 1.5, 3), fill: 'dark' }, { d: ring(44.4, 33.4, 2, 4), fill: 'dark' }, { d: ring(48.8, 33.4, 2, 5), fill: 'dark' },
    { d: hatch(30, 26.4, 8, 2, 3.4), pencil: true }, { d: hatch(9.6, 15.6, 5, 2, 5, 0.3), pencil: true },
  ] },
  bus: { h: 33, marks: [
    { d: 'M4.6 25.2L4.2 7.4C4.2 5 5.4 4 7.6 3.9L90 3.7C92.4 3.7 93.7 4.7 94 7L95.6 17.6L95.6 24.6L94.6 25.4L4.6 25.4Z', fill: 'wash' },
    { d: 'M21 3.8L22 1.6L44 1.6L45.4 3.7' }, { d: 'M7 7.6L18.4 7.5L18.4 16.2L7 16.3ZM19.8 7.5L31.6 7.4L31.6 16.2L19.8 16.2ZM33 7.4L44.6 7.4L44.6 16.2L33 16.2Z', fill: 'paper' }, { d: 'M57 7.4L67.6 7.3L67.6 16.1L57 16.2ZM69 7.3L80.4 7.3L80.4 16.1L69 16.1Z', fill: 'paper' },
    { d: 'M46.4 6.6L55.4 6.6L55.4 24.6L46.4 24.7ZM50.9 6.6L50.9 24.6', fill: 'paper' }, { d: 'M82.2 6.6L90 6.6L90 24.6L82.2 24.6ZM86.1 6.6L86.1 24.6', fill: 'paper' }, { d: 'M91.4 6.8L93.4 6.8L94.8 17L91.4 17Z', fill: 'paper' },
    { d: 'M5 19.2L45.6 19M56.4 19L81.4 18.9', pencil: true }, { d: 'M94.4 8.4L97.4 9.4L97.2 13' }, { d: 'M22.8 25.4C23 21.4 25.8 19.8 28.6 19.8C31.6 19.8 34.2 21.6 34.4 25.4M67.8 25.4C68 21.4 70.8 19.8 73.6 19.8C76.6 19.8 79.2 21.6 79.4 25.4' },
    { d: hatch(7.4, 24, 7, 2.1, 3.8), pencil: true }, { d: hatch(37, 24, 5, 1.9, 3.8), pencil: true }, { d: 'M10 14.6L14 9M23 14.6L27 9M36.4 14.6L40.4 9M60 14.6L64 9M72.4 14.6L76.4 9', pencil: true }, ...wheel(28.6, 26.2, 4), ...wheel(73.6, 26.2, 4),
  ] },
  van: { h: 47, marks: [
    { d: 'M5.8 39L5.2 9.4C5.2 6.4 6.6 5.2 9.4 5L62 4.6C67 4.6 70 6.2 72.4 9.4L81 21.8C86 22.4 90.6 24 92.6 26.4C94.2 28.6 94.6 33 94.4 38.8Z', fill: 'wash' },
    { d: 'M61.8 9.6L69 9.6C71.6 12.6 75.6 18.6 77.4 21.8L61.8 22.2Z', fill: 'paper' }, { d: 'M59.8 5L59.6 38.8M34 5.2L34.2 38.8M79.6 24L79 32' }, { d: 'M11 22.6L57.6 22.2', pencil: true }, { d: 'M62.6 26.2L66.4 26.1M55 26.4L58 26.3' }, { d: 'M76.4 17L80 16.6L80.6 21.4L77.6 21.8Z', fill: 'paper' },
    { d: 'M89.4 26.6L93 28L93.8 31.4L90.4 30.6Z', fill: 'paper' }, { d: 'M86.4 35L94.6 34.8M6 34.6L15.4 34.6', pencil: true }, { d: 'M15.4 39C15.6 33.4 19.4 31.2 23 31.2C26.8 31.2 30.6 33.6 30.8 39M70.4 39C70.6 33.4 74.4 31.2 78 31.2C81.8 31.2 85.6 33.6 85.8 39' },
    { d: hatch(37, 37, 9, 2.3, 7), pencil: true }, { d: hatch(8, 20, 6, 2.3, 7), pencil: true }, { d: 'M65 20L70 12.6M68.4 20.4L72.6 14.4', pencil: true }, ...wheel(23, 39, 5.6), ...wheel(78, 39, 5.6),
  ] },
  car: { h: 44, marks: [
    { d: 'M6 34.4C5 30 5.4 25.4 7.2 22.2C10 17.6 13 12.8 17.6 10.4C24 8 34 7.4 43 7.8C51 8.2 56.8 11.4 62.4 17C65 19.4 66.4 20.2 69 20.6C78.4 21.4 88 22.8 92.4 26C94.8 28 95.2 31.4 94.8 34.8L92 35.8L8 35.8Z', fill: 'wash' },
    { d: 'M14.4 20.2C17 15.8 19.4 12.8 22.4 11.8C28 10.8 32 10.6 36.6 10.6L36.8 20.2Z', fill: 'paper' }, { d: 'M39 10.6C46 10.4 52 12.4 58.8 19.8L39.2 20.2Z', fill: 'paper' }, { d: 'M37.8 20.8C37.6 26 37.8 31.6 38.6 35.4M63 21C64 26 63 31 61.6 35.4M14 21L18.6 26.8' }, { d: 'M41.6 23.8L45.4 23.7M18 23.9L21.6 23.8' },
    { d: 'M56 17.8L59.6 17.6L60 20.4L56.6 20.6Z', fill: 'paper' }, { d: 'M85.4 23.6C88.6 24 91.2 25 92.6 26.8L88.4 27.2C86.6 26.4 85.6 25.2 85.4 23.6Z', fill: 'paper' }, { d: 'M6.6 23.8L9.6 24L9 28.2L5.6 28.2' }, { d: 'M11 27.4C30 26 60 26 84 28.4M86.4 32.4L94.8 32', pencil: true },
    { d: 'M11.4 35.6C11.8 29 16 26.4 20.6 26.4C25.4 26.4 29.4 29.2 29.8 35.6M69.2 35.6C69.6 29 73.8 26.4 78.4 26.4C83.2 26.4 87.2 29.2 87.6 35.6' }, { d: hatch(32, 34.4, 12, 2.3, 4.6), pencil: true }, { d: 'M24 18.6L29 12.6M43 18.8L48 13', pencil: true }, ...wheel(20.6, 35.4, 7), ...wheel(78.4, 35.4, 7),
  ] },
  grand: { h: 58, marks: [
    { d: 'M30 28.6C36 18.6 52 9.6 76 5.2C86 3.8 92.6 6 93.4 11.4L93.2 28.6Z', fill: 'wash' }, { d: 'M16 29.4L92 28.8C94 29 94.8 30 94.6 32L94 38.4L16 39.4Z', fill: 'paper' }, { d: 'M6.4 32.4L16 31.8L16 39.4L7 39C6.2 37 6 34.4 6.4 32.4Z', fill: 'paper' },
    { d: 'M78.6 28.8L71.6 6.4' }, { d: 'M20 29.2L23.2 21.4L34 21L32 29' }, { d: 'M8 35.4L15.6 35.2', pencil: true }, { d: 'M19 39.4L20.2 53.4M24 39.4L23 53.4M82.6 38.8L84 53.2M88 38.8L86.8 53.2M52.4 39.2L53 48M55.6 39.2L55 48' }, { d: ring(21.6, 54.6, 1.2, 2), fill: 'dark' }, { d: ring(85.4, 54.4, 1.2, 3), fill: 'dark' },
    { d: 'M34 39.4L34.8 51M38 39.4L37.2 51M32.4 51.4L39.6 51.2' }, { d: hatch(44, 26.4, 12, 3.4, 11, 0.5), pencil: true }, { d: hatch(58, 38, 9, 2.4, 6), pencil: true }, { d: 'M17 32.4L93.6 31.8', pencil: true },
  ] },
  upright: { h: 58, marks: [
    { d: 'M22.4 9.6L77.8 9.4L77.6 54L22.6 54.2Z', fill: 'wash' }, { d: 'M20 6.8L80.2 6.6L80.2 9.4L20 9.6Z', fill: 'paper' }, { d: 'M18.8 28.6L81.2 28.4L81.4 34.6L18.8 34.8Z', fill: 'paper' }, { d: row(24, 77, 2.5, 30, 3.6), pencil: true }, { d: 'M22 30L78.4 29.8' },
    { d: 'M36.6 25.4L38.6 13L61.4 13L63.4 25.4Z', fill: 'paper' }, { d: 'M42 15.4L49.6 15.6L49.4 23.8L41.4 23.6ZM50.4 15.6L58.2 15.4L58.8 23.6L50.6 23.8Z', fill: 'paper' }, { d: 'M43.4 18L48 18M43.2 20.4L47.8 20.4M52 18L56.8 18M52 20.4L57 20.4', pencil: true },
    { d: 'M21 34.8L21.8 54M24.6 34.8L24.2 54M79 34.6L78.4 54M75.4 34.6L76 54' }, { d: 'M29 38.4L71 38.2L71 49.4L29 49.6Z', pencil: true }, { d: 'M46.6 50L46.2 54.4M50 50L50 54.4M53.4 50L53.8 54.4' }, { d: hatch(31, 48.4, 9, 2.2, 7), pencil: true }, { d: hatch(26, 26, 5, 2, 8), pencil: true }, { d: 'M12 54.6L88 54.2', pencil: true },
  ] },
  fridge: { h: 64, marks: [
    { d: 'M34 4L57 3.6L57.4 60L34.2 60.4Z', fill: 'wash' }, { d: 'M57 3.6L65.6 6.4L65.6 57.4L57.4 60Z', fill: 'paper' }, { d: 'M34 39L57.2 38.8L65.6 37.8M34.2 40.4L57.2 40.2' }, { d: 'M37.4 14L37.4 34M39 14L39 34M37.4 43.6L37.4 52M39 43.6L39 52' }, { d: 'M36 60.6L36 62.4M55.4 60.4L55.4 62.2M63.8 58L63.8 59.8' },
    { d: hatch(58.4, 24, 4, 1.6, 9, 0.2), pencil: true }, { d: hatch(58.4, 54, 4, 1.6, 10, 0.2), pencil: true }, { d: 'M45 18L51 9M48 22L54 13M46 54L51 46', pencil: true }, { d: 'M24 62.6L76 62', pencil: true },
  ] },
  washer: { h: 60, marks: [
    { d: 'M30 7L64 6.6L64.4 55L30.2 55.4Z', fill: 'wash' }, { d: 'M64 6.6L71.4 9.4L71.4 52.6L64.4 55Z', fill: 'paper' }, { d: 'M30 15.8L64 15.4L71.4 17' }, { d: 'M32.6 9.4L43 9.2L43 13.4L32.6 13.6Z' }, { d: ring(49.6, 11.4, 2.2, 2) }, { d: 'M55 9.6L61.6 9.4L61.6 13L55 13.2Z', fill: 'paper' },
    { d: ring(47.2, 34, 13, 3), fill: 'paper' }, { d: ring(47.2, 34, 9.6, 6) }, { d: 'M59.6 31L61.6 31L61.6 37L59.6 37' }, { d: 'M40 37C43 33.4 46.4 40 50 36.4C52 34.6 53.6 36 54.6 37', pencil: true }, { d: 'M42 30L46 25.6M44.4 32.4L50 26.4', pencil: true }, { d: 'M30.4 51.4L64.2 51', pencil: true },
    { d: hatch(65.4, 28, 3, 1.6, 10, 0.2), pencil: true }, { d: hatch(65.4, 48, 3, 1.6, 12, 0.2), pencil: true }, { d: 'M32 55.6L32 57.4M62.4 55.2L62.4 57' }, { d: 'M20 57.8L82 57.2', pencil: true },
  ] },
  suitcase: { h: 52, marks: [
    { d: 'M17.6 13.6L82.4 13.2C84.6 13.4 85.6 14.6 85.8 16.8L86 44.4C86 46.8 84.8 48 82.4 48.2L17.8 48.4C15.4 48.2 14.2 47 14.2 44.8L14 17.2C14 15 15.4 13.8 17.6 13.6Z', fill: 'wash' },
    { d: 'M14 24L86 23.6' }, { d: 'M41 13.4C41 8 42.6 5.6 46 5.4L54 5.4C57.4 5.6 59 8 59 13.2M43.6 13.4C43.6 9 44.6 7.8 47 7.8L53 7.8C55.4 7.8 56.4 9 56.4 13.2' }, { d: 'M26 13.6L26 48.2M29.6 13.6L29.6 48.2M70.4 13.4L70.4 48.2M74 13.4L74 48.2' }, { d: 'M25 21L30.6 21L30.6 27L25 27ZM69.4 21L75 21L75 27L69.4 27Z', fill: 'paper' },
    { d: 'M46.4 21.4L53.6 21.4L53.6 26.6L46.4 26.6Z', fill: 'paper' }, { d: 'M14.2 40L22 48.2M85.8 40L78 48.2M14 21L20.6 13.6M86 21L79.4 13.4' }, { d: hatch(33, 46.4, 11, 2.3, 7), pencil: true }, { d: 'M6 49L94 48.6', pencil: true },
  ] },
  watch: { h: 66, marks: [
    { d: ring(50, 39, 23, 2), fill: 'wash' }, { d: ring(50, 39, 19.6, 5), fill: 'paper' }, { d: 'M47 16L47 11.6L53 11.6L53 16M46 11.4L54 11.2' }, { d: ring(50, 6.4, 4.4, 7) },
    { d: Array.from({ length: 12 }, (_, i) => { const [x, y] = [Math.sin((i / 12) * Math.PI * 2), -Math.cos((i / 12) * Math.PI * 2)]; const near = i % 3 ? 16.6 : 14.6; return `M${50 + x * near} ${39 + y * near}L${50 + x * 18} ${39 + y * 18}`; }).join('') },
    { d: 'M50 39L50 26.4M50 39L58.4 43.6' }, { d: ring(50, 39, 1.1, 3), fill: 'dark' }, { d: ring(50, 48.6, 3.4, 4), pencil: true }, { d: 'M50 48.6L50 46.2', pencil: true }, { d: 'M66 50C70 45 71.4 39 70 32M68 53.4C73 47 74 38 71.4 30', pencil: true },
  ] },
};

const FILLS = { paper: c.paper, dark: c.ink } as const;
/** Draws itself line by line. Its colour sits a little off the outline, as a quick wash does. */
export function Thing({ name, size, tone = 'plum', style }: { name: ThingName; size: number; tone?: PaintName; style?: StyleProp<ViewStyle> }) {
  const { h, marks } = DRAWINGS[name];
  const shadow = useMemo(() => smooth([0, 1, 2, 3, 4].map((i): Point => [8 + i * 21, h - 1 + jitter(name.length, i) * 0.4])), [name, h]);
  const unit = 100 / size;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={style}>
      <Svg width={size} height={(size * (h + 2)) / 100} viewBox={`0 0 100 ${h + 2}`}>
        <Path d={shadow} fill="none" stroke={c.pencil} strokeOpacity={0.45} strokeWidth={0.8 * unit} strokeLinecap="round" />
        {marks.map((mark, i) => (
          <G key={i}>
            {mark.fill === 'wash' ? <Path d={mark.d} fill={paint[tone].mid} fillOpacity={0.3} transform="translate(1.2 1)" /> : mark.fill ? <Path d={mark.d} fill={FILLS[mark.fill]} fillOpacity={mark.fill === 'paper' ? 0.86 : 1} /> : null}
            <InkDraw d={mark.d} color={mark.pencil ? c.pencil : c.ink} opacity={mark.pencil ? 0.75 : 1} width={(mark.pencil ? 0.7 : 1.15) * unit} delay={i * 45} duration={time.draw} />
          </G>
        ))}
      </Svg>
    </View>
  );
}
