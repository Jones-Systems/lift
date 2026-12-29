import type { ImageSourcePropType } from 'react-native';
import type { FigureMoveId } from '../moves';

export const stills = {} as Record<FigureMoveId, readonly [near: ImageSourcePropType, far: ImageSourcePropType]>;
