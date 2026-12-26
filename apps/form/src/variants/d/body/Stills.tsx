// Pictures of the 3D body, drawn by the live one and saved with the app: the small figures in lists, and what a stage shows
// while the live body loads, where a browser has no WebGL, and on iPhone until a native 3D view exists.
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Txt } from '../../a/primitives';
import { moveInfo } from '../moves';
import { k, skin, worldPalette } from '../tokens';
import { t } from '../../a/theme';
import { poseArt } from './stillAssets';
import type { StageProps } from './stageProps';

/** The whole stage as a picture: the start of the movement and its far end, side by side, or one figure while loading. */
export function Stills({ move, world, top = 0, bottom = 0, label, testID, pair, style }: Pick<StageProps, 'move' | 'world' | 'top' | 'bottom' | 'label' | 'testID'> & { pair: boolean; style?: StyleProp<ViewStyle> }) {
  const look = worldPalette[world ?? moveInfo(move).world], [start, far] = poseArt[move];
  return (
    <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, { backgroundColor: look.sky[1], paddingTop: top, paddingBottom: bottom }, style]}>
      <View style={s.row}>
        {(pair ? [[start, 'Start'], [far, 'Halfway']] as const : [[far, ''] as const]).map(([art, word]) => (
          <View key={word} style={s.cell}>
            <Image source={art} resizeMode="contain" style={s.art} accessible={false} />
            {word ? <View style={s.word}><Txt role="caption">{word}</Txt></View> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', paddingHorizontal: t.space.s8 },
  cell: { flex: 1, alignItems: 'center' },
  art: { flex: 1, width: '100%' },
  word: { position: 'absolute', bottom: t.space.s8, backgroundColor: skin.glass, borderRadius: k.radius, paddingHorizontal: t.space.s12, paddingVertical: t.space.s2 },
});
