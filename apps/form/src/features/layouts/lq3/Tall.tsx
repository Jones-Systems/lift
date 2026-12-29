// Changing your mind among upright panels (versions 1 and 8): the other workouts stand side by side, each as tall as the
// time it takes, so "shorter" is something you can see.
import { StyleSheet, View } from 'react-native';
import { Arrive, k, Press, T, useRoom, useTone, type VersionProps } from './kit';
import { choicesOf, exsOf, minutes, setsOf } from './plan';

const LONGEST = 35;
export function TallChoices({ state, act, height, colors }: VersionProps & { height: number; colors: readonly [string, string, string] }) {
  const tone = useTone(), room = useRoom(), slim = room.small || room.scale > 1.1, most = Math.max(200, height - 40);
  return (
    <View style={[k.fill, s.row]} testID="lq3-choices">
      {choicesOf(state).map((c, i) => {
        const exs = c.pick === 'tomorrow' ? null : exsOf(c.pick), time = exs ? minutes(setsOf(exs)) : 0, high = exs ? most * time / LONGEST : Math.max(150, most * 0.34);
        return (
          <Arrive key={c.pick} y={60} wait={i * 60} ms={420} style={[k.fill, { height: high }]}>
            <Press onPress={() => act({ type: 'pick', pick: c.pick })} testID={`lq3-pick-${c.pick}`} accessibilityLabel={`${c.say}. ${c.more}`} style={[k.fill, s.panel, slim && s.slim, { backgroundColor: colors[i] }]}>
              <T size={room.small ? 17 : 19} weight="700" tight={1.15} most={1.05}>{c.pick === 'short' ? 'Shorter' : c.pick === 'upper' ? 'Upper body' : c.pick === 'full' ? 'Full body' : 'Tomorrow'}</T>
              {exs && !room.small ? <View style={s.list}>{exs.map((e) => <T key={e.id} size={16} most={1.15} tight={1.2} style={s.item}>{e.name}</T>)}</View> : null}
              <View style={k.fill} />
              {exs ? <T size={16} color={tone.soft} most={1.2} tight={1.1}><T size={32} weight="700" most={1.15} tight={1.1}>{`${time}`}</T> min</T> : <T size={16} color={tone.soft} most={1.15} tight={1.2}>It keeps its place</T>}
            </Press>
          </Arrive>
        );
      })}
    </View>
  );
}
const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 }, panel: { borderRadius: 24, paddingHorizontal: 14, paddingVertical: 16 }, slim: { paddingHorizontal: 11 }, list: { marginTop: 14 }, item: { marginTop: 8 } });
