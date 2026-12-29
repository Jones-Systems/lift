// The 3D person standing still, small, for lists. Pictures of the same body the live figure shows, on a round of the page's calm colour.
import { Image } from 'react-native';
import { Box } from './kit';
import type { MoveFile } from './person/props';

const STILLS: Partial<Record<MoveFile, number>> = {};
export function Still({ move, size }: { move: MoveFile; size: number }) {
  const source = STILLS[move]; if (!source) return null;
  return <Box wide={size} high={size} r={size / 2} bg="calm" clip><Image source={source} style={{ width: size, height: size }} resizeMode="cover" accessible={false} /></Box>;
}
