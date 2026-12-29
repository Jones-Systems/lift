import type { StyleProp, ViewStyle } from 'react-native';
import type { LookId } from './looks';
import type { Scene } from './poses';

/** Yaw 0 looks at the front, a quarter turn at the person's left side, half a turn at the back. `y` is the height looked at and `tall` how many metres fit the picture, both in metres. */
export type Camera = { yaw: number; pitch?: number; y: number; tall: number; /** Moves the person sideways, in shares of the picture. */ x?: number };
export type Guide = 'none' | 'level' | 'stack';
export type Points = Record<string, { x: number; y: number }>;
export type PersonProps = {
  scene: Scene; camera: Camera; look: LookId; label: string; guide?: Guide; line?: string; marks?: boolean;
  /** Goes up by one each time the movement should be shown. */ play?: number; still: boolean;
  /** Views the body settles on when a finger turns it. */ stops?: readonly number[]; onStop?: (index: number) => void;
  onPoints?: (points: Points) => void; onStopped?: () => void; /** There is no 3D here, so whatever leans on the picture has to stand on its own. */ onMissing?: () => void; style?: StyleProp<ViewStyle>; testID?: string;
};
const Q = Math.PI / 2;
/** The person's right side faces the viewer, so they look to the right of the picture. */
export const VIEW = {
  front: { yaw: 0, y: 0.9, tall: 2.02 }, side: { yaw: -Q, y: 0.9, tall: 2.02 }, back: { yaw: 2 * Q, y: 0.9, tall: 2.02 },
  chest: { yaw: 0, y: 1.38, tall: 0.92 }, chestSide: { yaw: -Q, y: 1.42, tall: 0.86 }, upperBack: { yaw: 2 * Q - 0.35, y: 1.28, tall: 0.95 },
  legs: { yaw: 0, y: 0.5, tall: 1.2 }, hips: { yaw: 2 * Q + 0.75, y: 0.88, tall: 1.05 },
} as const satisfies Record<string, Camera>;
