// A quiet 3D adult doing one exercise, for the group screens, and small pictures of the same body for lists.
import { useRef, useState, type JSX } from 'react';
import { Image, Pressable, StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useReduceMotion } from '../../../../features/shared/motionProvider';
import { metre } from './body/frame';
import { lightness } from './body/looks';
import { frame } from './figure.tokens';
import { Live } from './Live';
import type { BodyMove } from './moves';
import { bodyStill, STILL_PLACE, WHOLE } from './stills';

/** The body and the muscle relief on it come from open sources that ask to be named where people can read it. */
export const bodyCredit = '3D body: Human Base Meshes, Blender Studio, CC0 1.0. Muscle map: BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International, adapted.';
export type { BodyMove };
export { bodyStill };

/** Puts the still picture exactly where the live body will stand, so one takes over from the other unseen. */
function stillPlace(move: BodyMove, width: number, height: number): ImageStyle {
  const [tall, wide, near, side, x, y] = STILL_PLACE[move], unit = metre({ tall, wide, near }, width ? width / height : 9) * height, size = side * unit;
  return { position: 'absolute', left: frame.middle, marginLeft: x * unit - size / 2, top: height / 2 + y * unit - size / 2, width: size, height: size };
}

export function Body3D({ move, height, playing = false, tone, label, turnable = false, style, testID }: {
  move: BodyMove; height: number; /** Repeats the movement. Otherwise, and under reduced motion, the body holds its clearest moment. */ playing?: boolean;
  tone: { /** The exact color of the page round it. */ back: string; /** A soft pool on the ground. */ floor: string };
  label: string; /** Adds a button for people who cannot drag the body round. */ turnable?: boolean; style?: StyleProp<ViewStyle>; testID?: string;
}): JSX.Element {
  const calm = useReduceMotion(), turn = useRef<(() => void) | null>(null), [width, setWidth] = useState(0), [live, setLive] = useState(false);
  const ink = lightness(tone.back) < 0.45 ? frame.onDark : frame.onPale;
  return (
    <View testID={testID} style={[{ width: '100%', height }, style]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View accessible accessibilityRole="image" accessibilityLabel={label} style={[StyleSheet.absoluteFill, s.frame]}>
        {live ? null : <Image source={WHOLE[move]} resizeMode="contain" accessible={false} style={stillPlace(move, width, height)} />}
        <Live move={move} playing={playing} calm={calm} tone={tone} onLive={setLive} turn={turn} />
      </View>
      {turnable && live ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Turn the body" onPress={() => turn.current?.()} style={({ pressed }) => [s.turn, { backgroundColor: tone.floor, opacity: pressed ? frame.pressed : 1 }]}>
          <Svg width={frame.icon} height={frame.icon} viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth={frame.line} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M20.5 12c0 2.2-3.8 4-8.5 4s-8.5-1.8-8.5-4S7.3 8 12 8c2 0 3.9.35 5.4.9M14.8 5.7l3 3.2-3.6 2.3" />
          </Svg>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  frame: { overflow: 'hidden' },
  turn: { position: 'absolute', right: 0, bottom: 0, width: frame.touch, height: frame.touch, borderRadius: frame.round, alignItems: 'center', justifyContent: 'center' },
});
