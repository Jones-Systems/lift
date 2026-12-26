// Glyphs the shared icon set does not have: a camera and a phone standing on its own. Drawn for Form in the same
// style as the rest (24 box, one round stroke). They live here so that the shared set stays as it is.
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { t } from '../tokens';

type GlyphProps = { size?: number; color?: string; strokeWidth?: number };
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

export function CameraGlyph({ size = t.layout.icon.standard, color = t.color.ink, strokeWidth = 2 }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" {...hidden}>
      <Path d="M3 9.2 C3 7.7 4 7 5.3 7 H7.2 L8.8 4.8 C9.1 4.3 9.6 4 10.2 4 H13.8 C14.4 4 14.9 4.3 15.2 4.8 L16.8 7 H18.7 C20 7 21 7.7 21 9.2 V17.4 C21 18.9 20 20 18.6 20 H5.4 C4 20 3 18.9 3 17.4 Z"
        fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={12} cy={13} r={3.6} fill="none" stroke={color} strokeWidth={strokeWidth} />
    </Svg>
  );
}

export function PhoneStandGlyph({ size = t.layout.icon.standard, color = t.color.ink, strokeWidth = 2 }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" {...hidden}>
      <Rect x={7} y={3} width={10} height={16} rx={2.4} fill="none" stroke={color} strokeWidth={strokeWidth} />
      <Path d="M4 21 H20 M11 6 H13" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </Svg>
  );
}
