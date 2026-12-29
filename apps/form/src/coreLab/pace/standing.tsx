import { Image, type ImageSourcePropType, type StyleProp, type ImageStyle } from 'react-native';

export type Side = 'quarter' | 'front' | 'side' | 'back';
/** The person who shows the exercises, standing at ease, drawn from the same 3D figure and framed like it. */
const pictures: Record<Side, ImageSourcePropType> = {
  quarter: require('./standing/quarter.webp'), front: require('./standing/front.webp'),
  side: require('./standing/side.webp'), back: require('./standing/back.webp'),
};
/** Which way the turnable figure faces in the `quarter` picture, in degrees. */
export const QUARTER = -38;

/** Twice as tall as it is wide. */
export function Standing({ side = 'quarter', height, style }: { side?: Side; height: number; style?: StyleProp<ImageStyle> }) {
  return <Image source={pictures[side]} resizeMode="contain" style={[{ width: height / 2, height }, style]} accessible={false} accessibilityElementsHidden importantForAccessibility="no" />;
}
