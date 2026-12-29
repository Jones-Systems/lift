// Pictures of the body, drawn by the live one. Metro needs each file named in full.
import type { ImageSourcePropType } from 'react-native';
import type { PoseId, StageLook } from '../figure/stageProps';

export type StillId = PoseId | 'stand-back';
export const STILLS: Readonly<Record<StageLook, Partial<Record<StillId, ImageSourcePropType>>>> = { gallery: {}, clear: {} };
