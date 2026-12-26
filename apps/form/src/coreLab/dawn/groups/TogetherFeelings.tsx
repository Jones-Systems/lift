import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { PressFeedback } from '../../../features/shared/motionPrimitives';
import { useReduceMotion } from '../../../features/shared/motionProvider';
import { tokens as v3 } from '../../../features/shared/editions.tokens';
import type { Theme } from '../../contract';
import { choiceProps } from '../../groups/choices';
import { Words } from './lettering';
import { useStudioFontScale } from '../../typeScale';
import { crew } from './crew.tokens';
import { together } from './horizon.tokens';
import { feelings, type Feeling } from './model';
import { Burst, lift } from './motion';
import { FeelingMark } from './TogetherMarks';

const { circle, mark, hop } = together.pick;

function Sun({ theme, feeling, selected }: { theme: Theme; feeling: Feeling; selected: boolean }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    const to = selected ? 1 : 0;
    up.value = reduced ? to : withSpring(to, lift);
    return () => cancelAnimation(up);
  }, [selected, reduced, up]);
  const raised = useAnimatedStyle(() => ({ transform: [{ translateY: -hop * up.value }, { scale: 1 + 0.08 * up.value }] }));
  return (
    <Animated.View style={raised}>
      <Burst beat={selected ? 1 : 0} reach={circle * 0.7} spokes={selected ? 9 : 0} />
      <View style={[styles.circle, { backgroundColor: selected ? crew.color.warm : theme.card, borderColor: selected ? theme.action : crew.color.sandDeep }]}>
        <FeelingMark feeling={feeling} size={mark} />
      </View>
    </Animated.View>
  );
}

/** Four small suns in one row. Nothing starts out chosen. */
export function TogetherFeelings({ theme, label, feeling, choose }: {
  theme: Theme; label: string; feeling: Feeling | undefined; choose(feeling: Feeling): void;
}) {
  const large = useStudioFontScale() > 1.2;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={large ? styles.list : styles.row}>
      {feelings.map((option, i) => {
        const selected = option === feeling;
        const choice = choiceProps('radio', selected, () => choose(option));
        return (
          <PressFeedback key={option} accessibilityLabel={option} {...choice}
            // With nothing chosen yet, the first one is where Tab lands.
            tabIndex={!feeling && i === 0 ? 0 : choice.tabIndex}
            style={large ? styles.beside : styles.pick}>
            <Sun theme={theme} feeling={option} selected={selected} />
            <Words theme={theme} role="noteStrong" color={selected ? theme.action : theme.ink} style={[styles.words, large && styles.start]}>{option}</Words>
          </PressFeedback>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  list: { gap: v3.space.s8 },
  pick: { flex: 1, alignItems: 'center', gap: v3.space.s6 },
  beside: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s14 },
  circle: { width: circle, height: circle, borderRadius: circle, borderWidth: v3.stroke.focus, alignItems: 'center', justifyContent: 'center' },
  words: { fontSize: v3.typeSize.pt15, lineHeight: v3.leading.pt18, textAlign: 'center' },
  start: { textAlign: 'left', flexShrink: 1 },
});
