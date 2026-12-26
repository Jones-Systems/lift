// Stand-in used while a scene is being drawn: the page's object, standing on the fold.
import { View } from 'react-native';
import type { SceneDef } from '../kit';
import type { StickerId } from '../model';
import { Sticker } from '../stickers';
import type { Mood } from '../tokens';

export function placeholder(id: StickerId, mood: Mood): SceneDef {
  return { mood, tab: null, Art: () => <View style={{ alignItems: 'center' }}><Sticker id={id} size={150} /></View> };
}
