// The 3D person is drawn with WebGL2, which only the web preview has. Elsewhere no person shows, never a stand-in.
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { MotionId } from './motions';
export type BodyProps = { motion: MotionId; playing?: boolean; /** Seconds for one repetition, to match a pace on screen. */ rep?: number; back: string; style?: StyleProp<ViewStyle>; /** Moves the camera round, in radians. */ turn?: number };
export function Body({ style, back }: BodyProps) { return <View style={[style, { backgroundColor: back }]} />; }
