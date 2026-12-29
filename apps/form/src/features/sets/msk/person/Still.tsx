import { Image } from 'react-native';
import { shapeOf } from './size';
import type { PoseId } from './poses';
import { stillArt } from './stillArt';
/** A quiet picture of the start (0) or the end (1) of a move. Decorative: the words beside it say the same. */
export const Still = ({ pose, at = 1, height }: { pose: PoseId; at?: 0 | 1; height: number }) => <Image accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" source={stillArt[pose][at]} resizeMode="contain" style={{ height, width: height * shapeOf(pose) }} />;
