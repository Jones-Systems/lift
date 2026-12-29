// Outside the web preview there is no live 3D body yet, so the movement is named in words.
import { View } from 'react-native';
import { Txt } from '../../../../variants/a/primitives';
import { groundLook, st } from '../tokens';
import type { WorldId } from './looks';
import { moveInfo, type MoveId } from './moves';

export type BodyProps = { move: MoveId; ground?: WorldId; playing: boolean; calm: boolean; top?: number; bottom?: number };
export function Body({ move, ground = 'mist' }: BodyProps) {
  return <View style={[st.cover, st.middle, { backgroundColor: groundLook[ground].sky[1] }]}><Txt role="body">{moveInfo(move).cues[0]}</Txt></View>;
}
