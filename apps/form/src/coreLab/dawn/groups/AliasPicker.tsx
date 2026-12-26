import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, withSpring } from 'react-native-reanimated';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import { Icon } from '../../../features/shared/icons';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import type { Theme } from '../../contract';
import { Face } from '../../groups/art';
import { choiceProps } from '../../groups/choices';
import { Type } from '../../kit';
import { door } from './directory.tokens';
import { useRoom } from './DirectoryFrame';
import { aliases, type Alias } from './model';
import { Burst, lift } from './motion';

function Choice({ theme, name, selected, beat, choose, size }: {
  theme: Theme; name: Alias; selected: boolean; beat: number; choose(): void; size: number;
}) {
  const reduced = useReduceMotion();
  const up = useDerivedValue(() => reduced ? (selected ? 1 : 0) : withSpring(selected ? 1 : 0, lift), [selected, reduced]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * up.value }, { scale: 0.88 + 0.12 * up.value }] }));
  return (
    <PressFeedback haptic="selection" accessibilityLabel={name} {...choiceProps('radio', selected, choose)} style={styles.choice}>
      <View>
        <Burst beat={beat} reach={size * 0.66} spokes={11} />
        <Animated.View style={[styles.face, { borderColor: selected ? theme.action : v3.color.transparent, borderRadius: size }, style]}>
          <Face who={name} size={size} />
        </Animated.View>
        {selected && <View style={[styles.badge, { backgroundColor: theme.action, borderColor: theme.paper }]}>
          <Icon name="check" size={14} color={theme.onAction} />
        </View>}
      </View>
      <Type theme={theme} role="strong" color={selected ? theme.action : theme.ink} style={styles.name}>{name}</Type>
    </PressFeedback>
  );
}

/** Three friendly faces to go by here. The chosen one steps forward. */
export function AliasPicker({ theme, alias, choose, label }: { theme: Theme; alias: Alias; choose(alias: Alias): void; label: string }) {
  const { short, large } = useRoom();
  const [beats, setBeats] = useState<Partial<Record<Alias, number>>>({});
  const pick = (name: Alias) => { if (name !== alias) { setBeats({ ...beats, [name]: (beats[name] ?? 0) + 1 }); choose(name); } };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.row, large && styles.wrap]}>
      {aliases.map(name => <Choice key={name} theme={theme} name={name} selected={alias === name} beat={beats[name] ?? 0}
        size={short ? door.face.pickShort : door.face.pick} choose={() => pick(name)} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-around' },
  wrap: { flexWrap: 'wrap', justifyContent: 'flex-start', columnGap: v3.space.s24 },
  choice: { alignItems: 'center', paddingVertical: v3.space.s4, paddingHorizontal: v3.space.s6, gap: v3.space.s2 },
  face: { borderWidth: door.face.ring, padding: v3.space.s2 },
  badge: { position: 'absolute', right: 0, bottom: 0, width: door.face.badge, height: door.face.badge, borderRadius: door.face.badge,
    borderWidth: v3.stroke.focus, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: v3.typeSize.pt17, lineHeight: v3.leading.pt23 },
});
