// The three answers to "new, severe or getting worse?", told by the cushion that was picked: long settled, puffed up, or
// tipped on its corner with a question.
import { Pressable, StyleSheet, View } from 'react-native';
import Svg from 'react-native-svg';
import { At, Cut, Mark, PenProvider } from '../art/pen';
import { type Cover, pillow, Printed } from '../art/pillow';
import { round } from '../art/shapes';
import { Say, useLook } from '../look';
import { Hop } from '../parts';
import { measure as M } from '../tokens';
import { Flag, Hub } from './answer';
import { pick as P } from './choicetokens';

export type CheckId = 'no' | 'yes' | 'unsure';
const POSE: Readonly<Record<CheckId, { w: number; h: number; foot: number; turn: number }>> = {
  no: { w: 92, h: 42, foot: 82, turn: 0 }, yes: { w: 74, h: 58, foot: 92, turn: 0 }, unsure: { w: 78, h: 50, foot: 80, turn: -20 },
};

function Mood({ id, cover, size }: { id: CheckId; cover: Cover; size: number }) {
  const { c } = useLook();
  const { art } = c;
  const { w, h, foot, turn } = POSE[id];
  const { d, under } = pillow(w, h, 0, h / 2);
  return (
    <Svg width={size} height={size} viewBox="0 0 110 110">
      <PenProvider unit={size / 110}>
        {id === 'yes' ? <Mark d="M55 22 V8 M27 28 L18 17 M83 28 L92 17" color={art.tomatoDeep} thick={8} /> : null}
        <At x={55} y={foot - h / 2} turn={turn}>
          <Cut d={d} fill={art[cover.main]}>
            {id === 'unsure' ? null : <Printed kind={cover.print} color={art[cover.pop]} top={-h / 2} foot={h / 2} cx={0} w={w} />}
            <Mark d={under} color={art[cover.deep]} />
            {id === 'no' ? <Mark d="M4 -15 L27 -13 L25 9 L3 7 Z" color={art.cream} /> : null}
            {id === 'no' ? <Mark d="M11 -18 V-11 M20 -17 V-10 M10 3 V11 M18 4 V12 M0 -6 H7 M23 -4 H30" color={art.tomatoDeep} thick={3.4} /> : null}
          </Cut>
        </At>
        {id === 'unsure' ? (
          <>
            <Cut d={round(55, 54, 21)} fill={art.cream} />
            <Mark d="M48 49 C48 41 62 41 62 49 C62 55 55 54 55 60 M55 66 V66.2" color={art.ink} thick={6} />
          </>
        ) : null}
      </PenProvider>
    </Svg>
  );
}

export function CheckAnswer({ id, title, cover, on, onPress, testID, indent }: { id: CheckId; title: string; cover: Cover; on: boolean; onPress: () => void; testID: string; indent: number }) {
  const look = useLook();
  const { c } = look;
  const size = P.checkArt * (look.small || look.roomy ? P.plateSmall : 1);
  return (
    <Pressable testID={testID} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={title} onPress={onPress}
      style={({ pressed }) => [s.row, { minHeight: size, marginLeft: look.small || look.roomy ? 0 : indent, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      {on ? <Flag left={size / 2} /> : null}
      <Hop on={on}><Mood id={id} cover={cover} size={size} /></Hop>
      <View style={s.words}><Say role="strong" color={on ? c.onChosen : c.ink}>{title}</Say></View>
      <View style={s.mark}><Hub on={on} size={P.hub} hole={c.page.blush} /></View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: M.gap - 4 },
  words: { flex: 1, paddingVertical: M.gap - 4 },
  mark: { paddingRight: M.gap - 4 },
});
