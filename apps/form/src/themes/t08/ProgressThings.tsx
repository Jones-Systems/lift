// Quick ink-and-wash drawings of the things a weight is compared with, so "a city bus" is something you can see.
import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import type { ThingName } from './ProgressMath';
import { c, InkDraw, jitter, noise, paint, smooth, time, type PaintName, type Point } from './kit';

type Fill = 'paint' | 'paper' | 'ink' | 'none';
type Line = { d: string; fill?: Fill; /** Shading, in pencil. */ pencil?: boolean };
const ring = (x: number, y: number, r: number, seed = 1, ry = r) => smooth(Array.from({ length: 9 }, (_, i): Point => {
  const angle = (i / 9) * Math.PI * 2;
  const near = 1 + jitter(seed, i) * 0.05;
  return [x + Math.cos(angle) * r * near, y + Math.sin(angle) * ry * near];
}), true);
const loop = (...points: Point[]) => smooth(points, true);
const line = (...points: Point[]) => smooth(points);
const wheel = (x: number, y: number, r: number): Line[] => [{ d: ring(x, y, r, x), fill: 'ink' }, { d: ring(x, y, r * 0.42, y + x), fill: 'paper' }];

/** On a 100 × 66 page. The first shape of each carries the paint. */
const THINGS: Readonly<Record<ThingName, readonly Line[]>> = {
  jet: [
    { d: loop([5, 35], [14, 28], [36, 26], [64, 26], [84, 28], [95, 34], [84, 40], [58, 42], [28, 42], [10, 40]), fill: 'paint' },
    { d: 'M10 31C8 23 7 16 8 9L17 9C21 16 25 22 31 26.4', fill: 'paint' }, { d: 'M46 37C41 46 34 55 27 61L38 61C48 54 57 46 63 38', fill: 'paper' }, { d: 'M52 26C48 20 44 15 40 11L47 11C53 15 59 20 63 26', fill: 'paper' },
    { d: 'M36 33L36.4 33.2M43 33L43.4 33.2M50 33L50.4 33.2M57 33L57.4 33.2M64 33L64.4 33.2M71 33L71.4 33.2' }, { d: 'M84 28.6C82 30.6 82 32.4 83 34L93 33' }, { d: line([2, 55], [8, 52], [14, 55]) }, { d: line([78, 14], [84, 11], [91, 14]) },
  ],
  bus: [
    { d: 'M7 14C7 11 9 9.6 12 9.4C36 8 64 8 88 9.6C91.6 10 93 12 93.4 15C94.4 26 94.4 38 93.4 49C64 51.4 36 51.4 7 49.6C5.6 38 5.6 26 7 14Z', fill: 'paint' },
    { d: 'M12 17C17 16.2 22 16.2 26.4 16.8L26.6 30.4C22 31 17 31 12.2 30.4Z', fill: 'paper' }, { d: 'M31 16.8C36 16.2 41 16.2 45.6 16.8L45.8 30.4C41 31 36 31 31.2 30.6Z', fill: 'paper' }, { d: 'M50 16.8C55 16.2 60 16.2 64.4 16.8L64.6 30.6C60 31 55 31 50.2 30.4Z', fill: 'paper' },
    { d: 'M71 16.4C77 16 83 16.2 89 17L90 33C84 33.8 78 33.8 71.4 33.4Z', fill: 'paper' }, { d: 'M7 39C24 40.4 44 40 66 39.4' }, { d: 'M12 47L18 41M20 41.6L15 47M40 47.6L46 41.6M46 47.8L52 41.8M52 47.8L58 41.6M84 47L88 42', pencil: true }, { d: 'M15 29L20 18M34 29L39 18M53 29L58 18M75 32L82 18', pencil: true }, { d: 'M90 41.4L93.6 41.2' }, ...wheel(25, 51, 8), ...wheel(74, 51, 8),
  ],
  van: [
    { d: 'M7 48C6 35 6.4 24 8.4 13C26 11 46 11 62 12.4C70 14 77 21 81 30C89 31 94 34 94.6 40C95 43 95 46 94 49C66 51 36 51 7 48Z', fill: 'paint' },
    { d: 'M66 17C71 19.4 74.6 24 77 30L64.6 30.6C65 26 65.4 21 66 17Z', fill: 'paper' }, { d: 'M58.6 13C58 25 58.6 37 58.2 49.4' }, { d: 'M62.6 37L66.6 36.8' }, { d: 'M38 47L44 40M44 47.6L50 40.6M50 47.6L55 41M12 44L17 38', pencil: true }, { d: loop([26, 24], [33, 21], [40, 24], [40, 33], [33, 36], [26, 33]), fill: 'paper' }, { d: 'M26 24.4L33 28L40 24.4M33 28L33 36' }, ...wheel(25, 50, 8), ...wheel(77, 50, 8),
  ],
  car: [
    { d: 'M5 47C4 38 9 34 21 32C28 20 36 15.4 49 15.4C62 15.4 69 22 75 32C87 33 94.6 37 95 46C95 49 93 50.4 90 50.6C62 52 36 52 10 50.6C7 50.4 5.4 49.6 5 47Z', fill: 'paint' },
    { d: 'M29 32C33 25 38 21.6 47 21.2L47.4 32.4Z', fill: 'paper' }, { d: 'M52.6 21.2C61 21.6 65 26 68.6 32L52.8 32.4Z', fill: 'paper' }, { d: 'M53 38.6L58 38.4' }, { d: 'M34 30L40 23M56 30L61 23', pencil: true }, { d: 'M38 48.6L44 43M44 49L50 43M50 49L56 43M56 49L62 43', pencil: true }, { d: ring(89, 40, 2.6, 4), fill: 'paper' }, ...wheel(26, 51, 9), ...wheel(75, 51, 9),
  ],
  grand: [
    { d: 'M12 33C34 31.4 64 31.4 88 33C89 36 89 40 88 43C62 44.6 36 44.6 12 43C11 40 11 36 12 33Z', fill: 'paint' }, { d: 'M20 31.4C31 16 54 5 85 5C87 14 86 23 84 31.6', fill: 'paint' }, { d: 'M64 31.4L72 9' }, { d: 'M5 35.4C8 34.6 10 34.6 12 34.8L12 41.6C9.6 42 7 42 5 41.4Z', fill: 'paper' },
    { d: 'M20 44L18 60M16 60L20.4 60M53 44.4L53 60M51 60L55.4 60M81 44L82.4 60M80 60L84.8 60' }, { d: 'M18 38.4C38 37.6 60 37.6 82 38.4' }, { d: 'M50 28L60 14M57 28L66 14M43 28L52 17M36 28L43 20', pencil: true },
  ],
  upright: [
    { d: 'M22 6C41 4.8 60 4.8 79 6C80 23 80 42 79 60C60 61.4 41 61.4 22 60C21 42 21 23 22 6Z', fill: 'paint' }, { d: 'M16 30C38 28.8 62 28.8 85 30L85 38C62 39.4 38 39.4 16 38Z', fill: 'paper' }, { d: 'M24 30L24 34.6M31 30L31 34.6M38 30L38 34.6M45 30L45 34.6M52 30L52 34.6M59 30L59 34.6M66 30L66 34.6M73 30L73 34.6' },
    { d: 'M20 39L19.6 60M81 39L81.4 60' }, { d: 'M38 12C46 11.4 54 11.4 63 12L63 23C54 23.8 46 23.8 38 23Z', fill: 'paper' }, { d: 'M46 57L46 53M54 57L54 53' }, { d: 'M43 19L43.4 15L48 14.4L48 18.4' },
  ],
  fridge: [
    { d: 'M32 5C44 4.2 56 4.2 68 5C69 23 69 42 68 61C56 61.8 44 61.8 32 61C31 42 31 23 32 5Z', fill: 'paint' }, { d: 'M31.6 24C44 23.4 56 23.4 68.4 24' }, { d: 'M62 11L62 19M62 29L62 41' }, { d: 'M36 61.4L36 63.6M64 61.4L64 63.6' }, { d: 'M38 50L46 40M38 57L52 40', pencil: true }, { d: 'M38 18L44 10', pencil: true },
  ],
  washer: [
    { d: 'M27 9C42 8.2 58 8.2 73 9C74 26 74 43 73 60C58 60.8 42 60.8 27 60C26 43 26 26 27 9Z', fill: 'paint' }, { d: 'M26.6 20C42 19.4 58 19.4 73.4 20' }, { d: ring(50, 40, 15, 3), fill: 'paper' }, { d: ring(50, 40, 11, 6) }, { d: ring(65, 14.4, 2.4, 2) }, { d: 'M32 14.4L44 14.2' }, { d: 'M42 43C46 39 52 47 58 42', pencil: true }, { d: 'M31 60.4L31 62.8M69 60.4L69 62.8' },
  ],
  suitcase: [
    { d: 'M14 20C38 18.6 62 18.6 86 20C88 32 88 46 86 58C62 59.8 38 59.8 14 58C12 46 12 32 14 20Z', fill: 'paint' }, { d: 'M38 19C37 9 40 7 50 7C60 7 63 9 62 19' }, { d: 'M27 19.4C26.4 32 26.4 45 27 58.6M73 19.4C73.6 32 73.6 45 73 58.6' }, { d: 'M23.6 28L30.4 28L30.4 34L23.6 34ZM69.6 28L76.4 28L76.4 34L69.6 34Z', fill: 'paper' }, { d: ring(50, 39, 9, 3), fill: 'paper' }, { d: 'M44 41C47 37 50 36 56 37' }, { d: line([86, 50], [93, 53], [95, 60]) },
  ],
};

const HEIGHT = 0.66;
/** Draws itself line by line. The paint sits a little off its outline, as if the page moved. */
export function Thing({ name, size, tone = 'plum', style }: { name: ThingName; size: number; tone?: PaintName; style?: StyleProp<ViewStyle> }) {
  const lines = THINGS[name];
  const ground = useMemo(() => smooth(Array.from({ length: 6 }, (_, i): Point => [2 + i * 19.2, 62.6 + jitter(name.length, i) * 0.8])), [name]);
  const fills = { paint: paint[tone].mid, paper: c.card, ink: c.ink, none: 'none' } as const;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={style}>
      <Svg width={size} height={size * HEIGHT + 4} viewBox={`-1 0 102 ${66 + 400 / size}`}>
        <Path d={ground} fill="none" stroke={c.pencilPale} strokeWidth={1.4} strokeLinecap="round" />
        {lines.map((part, i) => (
          <G key={i}>
            {part.fill === 'paint' ? <Path d={part.d} fill={c.card} /> : null}
            {part.fill ? <Path d={part.d} fill={fills[part.fill]} fillOpacity={part.fill === 'paint' ? 0.66 : 1} transform={part.fill === 'paint' ? `translate(${1.4 + noise(i, 2)} 1.6)` : undefined} /> : null}
            <InkDraw d={part.d} color={part.pencil ? c.pencil : c.ink} opacity={part.pencil ? 0.6 : 1} width={part.pencil ? 1.1 : 1.5} delay={i * 55} duration={time.draw} />
          </G>
        ))}
      </Svg>
    </View>
  );
}
