// Small still pictures of what people train with and where: accurate, thinly built, in the same calm colours
// as the people. Readable at 40 points and drawn in a 100 by 100 space. No background of their own.
import { memo, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { artDefaultTint, artLines, artPalette, artTones, type ArtTones } from './arttokens';
import { drawBody } from './body';
import { mixColour, wardrobe } from './colour';
import { layerLooks, outlineOf } from './MoveFigure';
import { compileMove, poseAt } from './poses';

export type KitId = 'dumbbells' | 'kettlebell' | 'bands' | 'chair' | 'gym' | 'body';
export type PlaceId = 'home' | 'gym' | 'outside';

type Shape = Readonly<{
  d: string;
  /** Filled in this colour. */
  fill?: string;
  /** Or drawn as a soft line. */
  stroke?: string;
  line?: number;
  strength?: number;
  /** Left out of the easier-to-see look. */
  detail?: boolean;
  /** Never given a dark edge (light, marks inside a shape). */
  plain?: boolean;
}>;
type Colours = Readonly<{ tones: ArtTones; main: string }>;

function kitShapes(kit: Exclude<KitId, 'body'>, c: Colours): { floor: readonly [number, number, number]; shapes: Shape[] } {
  const { tones } = c;
  switch (kit) {
    case 'dumbbells':
      // A pair of hex dumbbells, one behind the other.
      return {
        floor: [52, 84, 40],
        shapes: [
          { d: 'M44 42L74 42', stroke: tones.bar, line: 4 },
          { d: 'M31 28L43 28L46 33L46 51L43 56L31 56L28 51L28 33ZM75 28L87 28L90 33L90 51L87 56L75 56L72 51L72 33Z', fill: tones.metalFar },
          { d: 'M30 66L66 66', stroke: tones.bar, line: 4.6 },
          { d: 'M14 50L28 50L31 55.5L31 76.5L28 82L14 82L11 76.5L11 55.5ZM64 50L78 50L81 55.5L81 76.5L78 82L64 82L61 76.5L61 55.5Z', fill: tones.metal },
          { d: 'M26 51L26 81M66 51L66 81', stroke: c.main, line: 2.4, plain: true },
          { d: 'M42 64.5L42 67.5M46 64.5L46 67.5M50 64.5L50 67.5', stroke: tones.metalFar, line: 1, detail: true, plain: true },
        ],
      };
    case 'kettlebell':
      return {
        floor: [50, 87, 26],
        shapes: [
          { d: 'M37 46C31.5 32 34 18 40 16L60 16C66 18 68.5 32 63 46', stroke: tones.metal, line: 6 },
          { d: 'M50 38C65 38 75 48 75 62C75 73 69 81 62.5 86L37.5 86C31 81 25 73 25 62C25 48 35 38 50 38Z', fill: tones.metal },
          { d: 'M26.5 68C40 73.5 60 73.5 73.5 68', stroke: c.main, line: 4.4, plain: true },
          { d: 'M32 55C34 49.5 38 45.8 43 44', stroke: tones.bar, line: 1.6, strength: 0.7, detail: true, plain: true },
        ],
      };
    case 'bands':
      // A tube band with two handles, laid out in one easy curve.
      return {
        floor: [50, 86, 34],
        shapes: [
          { d: 'M22 34C22 62 34 80 50 80C66 80 78 62 78 34', stroke: c.main, line: 5.2 },
          { d: 'M22 35L13 19M22 35L31 19M78 35L69 19M78 35L87 19', stroke: tones.metalFar, line: 2.2 },
          { d: 'M12 18L32 18M68 18L88 18', stroke: tones.metal, line: 6.4 },
          { d: 'M22 34L22 38M78 34L78 38', stroke: tones.metal, line: 5 },
        ],
      };
    case 'chair':
      // A plain dining chair seen slightly from the front.
      return {
        floor: [52, 87, 34],
        shapes: [
          { d: 'M41 50L41 78M77 50L77 78', stroke: tones.propDeep, line: 3 },
          { d: 'M41 50L41 12M77 50L77 12', stroke: tones.propDeep, line: 3.4 },
          { d: 'M41 16L77 16M41 25L77 25M41 34L77 34', stroke: tones.prop, line: 3.4 },
          { d: 'M41 47L78 47L66 58L24 58Z', fill: c.main },
          { d: 'M24 59.5L66 59.5L78 49', stroke: tones.prop, line: 3.2 },
          { d: 'M25 60L25 87M65 60L65 87', stroke: tones.propDeep, line: 3.4 },
          { d: 'M25 74L65 74', stroke: tones.propDeep, line: 2 },
        ],
      };
    case 'gym':
      // A barbell on its rack over a flat bench.
      return {
        floor: [50, 88, 40],
        shapes: [
          { d: 'M30 86L30 20M70 86L70 20M23 87L37 87M63 87L77 87', stroke: tones.metalFar, line: 3.4 },
          { d: 'M38 66L38 86M62 66L62 86', stroke: tones.metalFar, line: 2.6 },
          { d: 'M35 63L65 63', stroke: c.main, line: 6.4 },
          { d: 'M5 38L95 38', stroke: tones.bar, line: 2.8 },
          { d: 'M20 22L20 54M80 22L80 54', stroke: tones.metal, line: 5 },
          { d: 'M13.5 28L13.5 48M86.5 28L86.5 48', stroke: c.main, line: 4 },
          { d: 'M30 41.5L34 41.5M70 41.5L66 41.5', stroke: tones.metalFar, line: 2.4 },
        ],
      };
  }
}

function placeShapes(place: PlaceId, c: Colours): { floor: readonly [number, number, number]; shapes: Shape[] } {
  const { tones } = c;
  switch (place) {
    case 'home':
      // A gabled house: thin eaves, tall windows with glazing bars, a panelled door.
      return {
        floor: [50, 88, 42],
        shapes: [
          { d: 'M66 20L73 20L73 36L66 31Z', fill: tones.stoneDeep },
          { d: 'M18 47L50 21L82 47L82 87L18 87Z', fill: tones.wall },
          { d: 'M11 50.5L50 18.5L89 50.5', stroke: c.main, line: 4.4 },
          { d: 'M26 55L38 55L38 73L26 73ZM62 55L74 55L74 73L62 73ZM45 35L55 35L55 46L45 46Z', fill: tones.glass, plain: true },
          { d: 'M26 55L38 55L38 73L26 73ZM32 55L32 73M26 64L38 64M62 55L74 55L74 73L62 73ZM68 55L68 73M62 64L74 64M45 35L55 35L55 46L45 46ZM50 35L50 46', stroke: tones.iron, line: 1.1, plain: true },
          { d: 'M44.5 58L55.5 58L55.5 87L44.5 87Z', fill: tones.trousers, plain: true },
          { d: 'M47 61.5L53 61.5L53 70L47 70ZM47 73.5L53 73.5L53 83L47 83Z', stroke: tones.iron, line: 0.8, detail: true, plain: true },
          { d: 'M10 87.5L90 87.5', stroke: tones.stoneDeep, line: 1.8, plain: true },
        ],
      };
    case 'gym':
      // A low studio building: a sign band, wide glazing and double doors.
      return {
        floor: [50, 88, 46],
        shapes: [
          { d: 'M9 34L91 34L91 87L9 87Z', fill: tones.wall },
          { d: 'M6 22L94 22L94 36L6 36Z', fill: c.main },
          { d: 'M44 29L56 29', stroke: tones.wall, line: 1.8, plain: true },
          { d: 'M42.5 25.5L42.5 32.5M57.5 25.5L57.5 32.5', stroke: tones.wall, line: 3, plain: true },
          { d: 'M14 43L37 43L37 78L14 78ZM63 43L86 43L86 78L63 78ZM41 43L59 43L59 87L41 87Z', fill: tones.glass, plain: true },
          { d: 'M14 43L37 43L37 78L14 78ZM25.5 43L25.5 78M14 53L37 53M63 43L86 43L86 78L63 78ZM74.5 43L74.5 78M63 53L86 53M41 43L59 43L59 87L41 87ZM50 43L50 87M41 53L59 53', stroke: tones.iron, line: 1.2, plain: true },
          { d: 'M47.8 66L47.8 73M52.2 66L52.2 73', stroke: tones.metal, line: 1.4, detail: true, plain: true },
          { d: 'M4 87.5L96 87.5', stroke: tones.stoneDeep, line: 1.8, plain: true },
        ],
      };
    case 'outside':
      // A path through a park: two trees, a bench and a low rise behind.
      return {
        floor: [50, 88, 46],
        shapes: [
          { d: 'M4 72C22 58 44 56 60 62C74 57 88 60 96 68L96 87L4 87Z', fill: mixColour(tones.grass, artPalette.white, 0.42) },
          { d: 'M46 87C52 78 60 73 57 63L61 63C68 73 70 80 74 87Z', fill: tones.wall, plain: true },
          { d: 'M29 82L29 44M29 58L36 50M29 53L23 46M82 74L82 50', stroke: tones.propDeep, line: 2.6 },
          { d: 'M29 10C36 9 41 13 42 19C48 21 50 28 47 34C48 41 42 46 35 45C31 48 25 48 22 45C15 46 9 41 10 34C7 28 10 21 16 19C17 13 22 10 29 10Z', fill: artPalette.sage },
          { d: 'M82 28C88 28 92 33 92 39C94 46 89 52 82 52C75 52 70 46 72 39C72 33 76 28 82 28Z', fill: tones.grass },
          { d: 'M29 45L29 26M29 37L35 31M29 33L24 28', stroke: tones.propDeep, line: 1.3, detail: true, plain: true },
          { d: 'M10 74L24 74M10 69L24 69M12.5 74L12.5 80M21.5 74L21.5 80', stroke: c.main, line: 1.8, plain: true },
        ],
      };
  }
}

function colours(tint: string, clear: boolean): Colours {
  const wear = wardrobe(tint, clear);
  return { tones: clear ? artTones.clear : artTones.standard, main: wear.top };
}

function Picture({ size, clear, floor, shapes, tones, testID }: {
  size: number; clear: boolean; floor: readonly [number, number, number]; shapes: readonly Shape[]; tones: ArtTones; testID?: string;
}) {
  const shown = clear ? shapes.filter((shape) => !shape.detail) : shapes;
  return (
    <Frame size={size} box="0 0 100 100" testID={testID}>
      <Ellipse cx={floor[0]} cy={floor[1]} rx={floor[2]} ry={2.6} fill={tones.shadow}
        opacity={clear ? artLines.shadowClearStrength : artLines.shadowStrength} />
      <G fill="none" strokeLinecap="round" strokeLinejoin="round">
        {shown.map((shape, i) => (
          <G key={i}>
            {clear && !shape.plain
              ? <Path d={shape.d} fill={shape.fill ?? 'none'} stroke={tones.edge} strokeWidth={(shape.line ?? 0) + 3} /> : null}
            <Path d={shape.d} fill={shape.fill ?? 'none'} stroke={shape.stroke ?? 'none'} strokeWidth={shape.line ?? 0} opacity={shape.strength ?? 1} />
          </G>
        ))}
      </G>
    </Frame>
  );
}

function Frame({ size, box, testID, children }: { size: number; box: string; testID?: string; children: ReactNode }) {
  return (
    <View testID={testID} pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      aria-hidden style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={box}>{children}</Svg>
    </View>
  );
}

/** The person in a squat: training with nothing but yourself. */
function BodyPicture({ size, tint, clear, testID }: { size: number; tint: string; clear: boolean; testID?: string }) {
  const tones: ArtTones = clear ? artTones.clear : artTones.standard;
  const plan = compileMove('squat', 'none');
  const shapes = drawBody(poseAt(plan, plan.still), plan.rules, 0);
  return (
    <Frame size={size} box="60 94 144 144" testID={testID}>
      <Ellipse cx={122} cy={231} rx={40} ry={3.6} fill={tones.shadow} opacity={clear ? artLines.shadowClearStrength : artLines.shadowStrength} />
      <G strokeLinecap="round" strokeLinejoin="round">
        {layerLooks(tones, tint, clear, plan.grip, false).map((look, i) => (
          <Path key={i} d={outlineOf(shapes, look.of)} fill={look.fill ?? 'none'} stroke={look.stroke ?? 'none'}
            strokeWidth={look.line ?? 0} opacity={look.strength ?? 1} />
        ))}
      </G>
    </Frame>
  );
}

type ArtProps = { size: number; tint?: string; clear?: boolean; testID?: string };

/** What someone has to train with. Decoration: the control around it carries the words. */
export const KitArt = memo(function KitArt({ kit, size, tint = artDefaultTint, clear = false, testID }: ArtProps & { kit: KitId }) {
  if (kit === 'body') return <BodyPicture size={size} tint={tint} clear={clear} testID={testID} />;
  const c = colours(tint, clear);
  return <Picture size={size} clear={clear} tones={c.tones} testID={testID} {...kitShapes(kit, c)} />;
});

/** Where someone trains. Decoration: the control around it carries the words. */
export const PlaceArt = memo(function PlaceArt({ place, size, tint = artDefaultTint, clear = false, testID }: ArtProps & { place: PlaceId }) {
  const c = colours(tint, clear);
  return <Picture size={size} clear={clear} tones={c.tones} testID={testID} {...placeShapes(place, c)} />;
});
