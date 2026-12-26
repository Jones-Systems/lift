// Small still pictures of what people train with and where. Same soft shapes and light as the person,
// readable at 40 points and drawn in a 100 by 100 space. No background of their own.
import { memo, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { artDefaultTint, artLines, artPalette, artTones, type ArtTones } from './arttokens';
import { drawBody } from './body';
import { mixColour, tintOf } from './colour';
import { layerLooks } from './MoveFigure';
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
type Colours = Readonly<{ tones: ArtTones; main: string; near: string; far: string; pale: string; deep: string; metal: string; metalFar: string; light: string }>;

const LIGHT = 0.26;

function kitShapes(kit: Exclude<KitId, 'body'>, c: Colours): { floor: readonly [number, number, number]; shapes: Shape[] } {
  switch (kit) {
    case 'dumbbells':
      return {
        floor: [50, 88, 38],
        shapes: [
          { d: 'M36 37L68 25', stroke: c.tones.toolLight, line: 6 },
          { d: 'M27 28L35 50M37 26L43 44', stroke: c.metalFar, line: 11 },
          { d: 'M71 12L79 34M62 18L68 35', stroke: c.metalFar, line: 11 },
          { d: 'M36 70L64 70', stroke: c.tones.toolLight, line: 7 },
          { d: 'M24 56L24 84', stroke: c.metal, line: 13 },
          { d: 'M76 56L76 84', stroke: c.metal, line: 13 },
          { d: 'M36 60L36 80', stroke: c.main, line: 10 },
          { d: 'M64 60L64 80', stroke: c.main, line: 10 },
          { d: 'M22 58L22 70M74 58L74 70', stroke: c.light, line: 3, strength: LIGHT, detail: true, plain: true },
        ],
      };
    case 'kettlebell':
      return {
        floor: [50, 90, 30],
        shapes: [
          { d: 'M35 47C28 30 33 14 50 14C67 14 72 30 65 47', stroke: c.metal, line: 10 },
          { d: 'M50 36C69 36 80 48 80 63C80 77 73 85 66 89L34 89C27 85 20 77 20 63C20 48 31 36 50 36Z', fill: c.metal },
          { d: 'M50 50C58.5 50 64 56 64 63.5C64 71 58.5 77 50 77C41.5 77 36 71 36 63.5C36 56 41.5 50 50 50Z', fill: c.main, plain: true },
          { d: 'M28 58C30 50 35 45 42 43', stroke: c.light, line: 4, strength: LIGHT, detail: true, plain: true },
        ],
      };
    case 'bands':
      return {
        floor: [50, 90, 34],
        shapes: [
          { d: 'M20 30C32 10 62 12 66 34C70 58 34 52 34 70C34 84 58 86 78 72', stroke: c.far, line: 11 },
          { d: 'M20 30C32 10 62 12 66 34C70 58 34 52 34 70C34 84 58 86 78 72', stroke: c.main, line: 7, plain: true },
          { d: 'M30 20C42 12 58 17 60.5 32', stroke: c.light, line: 2.4, strength: 0.45, detail: true, plain: true },
          { d: 'M11 24L27 38', stroke: c.metal, line: 10 },
          { d: 'M72 62L85 80', stroke: c.metal, line: 10 },
        ],
      };
    case 'chair':
      return {
        floor: [52, 90, 32],
        shapes: [
          { d: 'M34 62C33 72 31 80 28 87M72 62C73 72 75 80 78 87', stroke: c.tones.propDeep, line: 7 },
          { d: 'M33 58C32 42 29 26 26 14', stroke: c.near, line: 11 },
          { d: 'M32 60L74 60', stroke: c.main, line: 12 },
          { d: 'M38 55L72 55', stroke: c.tones.propTop, line: 5, plain: true },
        ],
      };
    case 'gym':
      return {
        floor: [50, 90, 40],
        shapes: [
          { d: 'M30 88L30 22M70 88L70 22', stroke: c.tones.propDeep, line: 7 },
          { d: 'M22 88L40 88M60 88L78 88', stroke: c.tones.propDeep, line: 6 },
          { d: 'M6 42L94 42', stroke: c.tones.toolLight, line: 5 },
          { d: 'M17 24L17 60M83 24L83 60', stroke: c.metal, line: 9 },
          { d: 'M8 32L8 52M92 32L92 52', stroke: c.main, line: 8 },
          { d: 'M15.5 27L15.5 40M81.5 27L81.5 40', stroke: c.light, line: 2.6, strength: LIGHT, detail: true, plain: true },
        ],
      };
  }
}

function placeShapes(place: PlaceId, c: Colours): { floor: readonly [number, number, number]; shapes: Shape[] } {
  switch (place) {
    case 'home':
      return {
        floor: [50, 90, 38],
        shapes: [
          { d: 'M66 18L66 34', stroke: c.tones.trousers, line: 9 },
          { d: 'M24 44L76 44L76 80C76 86 73 89 67 89L33 89C27 89 24 86 24 80Z', fill: c.tones.propTop },
          { d: 'M15 47C27 38 38 28 46 19C48.5 16.5 51.5 16.5 54 19C62 28 73 38 85 47', stroke: c.main, line: 10 },
          { d: 'M33 41C40 36 45 31 50 26C55 31 60 36 67 41Z', fill: c.tones.propTop, plain: true },
          { d: 'M42 89L42 68C42 58 58 58 58 68L58 89Z', fill: c.tones.trousers, plain: true },
          { d: 'M53.5 76L53.5 77', stroke: artPalette.sun, line: 3.4, detail: true, plain: true },
          { d: 'M50 43L50 47', stroke: c.main, line: 9, plain: true },
          { d: 'M84 88C82 80 84 74 88 70M84 88C82 82 78 78 75 77', stroke: artPalette.sea, line: 5, detail: true },
        ],
      };
    case 'gym':
      return {
        floor: [50, 90, 42],
        shapes: [
          { d: 'M14 82L14 46C14 34 30 20 50 20C70 20 86 34 86 46L86 82C86 87 84 89 79 89L21 89C16 89 14 87 14 82Z', fill: c.near },
          { d: 'M34 89L34 70C34 60 66 60 66 70L66 89Z', fill: c.tones.trousers, plain: true },
          { d: 'M50 64L50 88', stroke: c.near, line: 2.6, detail: true, plain: true },
          { d: 'M37 43L63 43', stroke: artPalette.page, line: 5, plain: true },
          { d: 'M34 36L34 50M66 36L66 50', stroke: artPalette.page, line: 8, plain: true },
          { d: 'M10 89L90 89', stroke: c.tones.trousers, line: 5, plain: true },
        ],
      };
    case 'outside':
      return {
        floor: [50, 91, 42],
        shapes: [
          { d: 'M72 14C80 14 86 20 86 28C86 36 80 42 72 42C64 42 58 36 58 28C58 20 64 14 72 14Z', fill: c.tones.shoe },
          { d: 'M8 84C18 62 40 58 56 68C68 60 84 64 92 82C93 87 91 89 87 89L13 89C9 89 7 87 8 84Z', fill: artPalette.sea },
          { d: 'M34 78L34 52', stroke: c.tones.trousers, line: 7 },
          { d: 'M34 12C46 12 53 24 53 37C53 50 45 58 34 58C23 58 15 50 15 37C15 24 22 12 34 12Z', fill: c.main },
          { d: 'M24 34C25 26 29 21 34 19.5', stroke: c.light, line: 4, strength: 0.4, detail: true, plain: true },
          { d: 'M34 58L34 44M34 52L41 45', stroke: c.tones.trousers, line: 4, plain: true },
          { d: 'M58 89C60 82 70 80 66 74', stroke: c.tones.propTop, line: 6, plain: true },
        ],
      };
  }
}

function colours(tint: string, clear: boolean): Colours {
  const tones: ArtTones = clear ? artTones.clear : artTones.standard;
  return {
    tones, ...tintOf(tint),
    metal: tones.hair,
    metalFar: clear ? tones.trousers : mixColour(tones.trousers, artPalette.violet, 0.28),
    light: artPalette.white,
  };
}

function Picture({ size, clear, floor, shapes, tones, testID }: {
  size: number; clear: boolean; floor: readonly [number, number, number]; shapes: readonly Shape[]; tones: ArtTones; testID?: string;
}) {
  const shown = clear ? shapes.filter((shape) => !shape.detail) : shapes;
  return (
    <Frame size={size} box="0 0 100 100" testID={testID}>
      <Ellipse cx={floor[0]} cy={floor[1]} rx={floor[2]} ry={4} fill={tones.shadow}
        opacity={clear ? artLines.shadowClearStrength : artLines.shadowStrength} />
      <G fill="none" strokeLinecap="round" strokeLinejoin="round">
        {shown.map((shape, i) => (
          <G key={i}>
            {clear && !shape.plain
              ? <Path d={shape.d} fill={shape.fill ?? 'none'} stroke={tones.edge} strokeWidth={(shape.line ?? 0) + 5} /> : null}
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

/** The person from the waist up, reaching: training with nothing but yourself. */
function BodyPicture({ size, tint, clear, testID }: { size: number; tint: string; clear: boolean; testID?: string }) {
  const tones: ArtTones = clear ? artTones.clear : artTones.standard;
  const plan = compileMove('warm-up', 'none');
  const shapes = drawBody(poseAt(plan, 0.75), plan.rules, 0);
  return (
    <Frame size={size} box="42 8 146 146" testID={testID}>
      <G strokeLinecap="round" strokeLinejoin="round">
        {layerLooks(tones, tint, clear, plan.grip, false).map((look) => (
          <Path key={look.index} d={shapes[look.index]} fill={look.fill ?? 'none'} stroke={look.stroke ?? 'none'}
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
