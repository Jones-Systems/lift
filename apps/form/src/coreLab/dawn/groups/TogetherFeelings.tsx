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
import { settle } from './HorizonGive';
import { together } from './horizon.tokens';
import { feelings, marks, type Answer, type Mark } from './model';
import { FeelingMark, markNames } from './TogetherMarks';

const { circle, mark: drawn } = together.pick;

/** The chosen one fills with warm light from below, the way the sky does. */
function Orb({ theme, mark, selected }: { theme: Theme; mark: Mark; selected: boolean }) {
  const reduced = useReduceMotion();
  const up = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    const to = selected ? 1 : 0;
    up.value = reduced ? to : withSpring(to, settle);
    return () => cancelAnimation(up);
  }, [selected, reduced, up]);
  const light = useAnimatedStyle(() => ({ transform: [{ translateY: circle * (1 - up.value) }] }));
  return (
    <View style={[styles.circle, { backgroundColor: theme.card, borderColor: selected ? theme.action : crew.color.sandDeep }]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: crew.color.warm }, light]} />
      <View style={styles.front}><FeelingMark mark={mark} size={drawn} /></View>
    </View>
  );
}

/** Four answers in one row. Nothing starts out chosen, and choosing one sends nothing. */
export function TogetherFeelings({ theme, label, feeling, choose }: {
  theme: Theme; label: string; feeling: string | undefined; choose(answer: Answer): void;
}) {
  const large = useStudioFontScale() > 1.2;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={large ? styles.list : styles.row}>
      {feelings.map((option, i) => {
        const selected = option.feeling === feeling;
        const choice = choiceProps('radio', selected, () => choose(option));
        return (
          <PressFeedback key={option.feeling} accessibilityLabel={option.feeling} {...choice}
            // With nothing chosen yet, the first one is where Tab lands.
            tabIndex={!feeling && i === 0 ? 0 : choice.tabIndex}
            style={large ? styles.beside : styles.pick}>
            <Orb theme={theme} mark={option.mark} selected={selected} />
            <Words theme={theme} role="noteStrong" color={selected ? theme.action : theme.ink} style={[styles.words, large && styles.start]}>{option.feeling}</Words>
          </PressFeedback>
        );
      })}
    </View>
  );
}

/** Every picture there is, for an answer in someone's own words. */
export function TogetherPictures({ theme, mark, choose }: { theme: Theme; mark: Mark; choose(mark: Mark): void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Pick a picture" style={styles.grid}>
      {marks.map(option => (
        <PressFeedback key={option} accessibilityLabel={markNames[option]} {...choiceProps('radio', option === mark, () => choose(option))} style={styles.quarter}>
          <Orb theme={theme} mark={option} selected={option === mark} />
        </PressFeedback>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  list: { gap: v3.space.s8 },
  pick: { flex: 1, alignItems: 'center', gap: v3.space.s6 },
  beside: { flexDirection: 'row', alignItems: 'center', gap: v3.space.s14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: v3.space.s10 },
  quarter: { width: together.pick.quarter, alignItems: 'center' },
  circle: { width: circle, height: circle, borderRadius: circle, borderWidth: v3.stroke.focus, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  front: { zIndex: 1 },
  words: { fontSize: v3.typeSize.pt15, lineHeight: v3.leading.pt18, textAlign: 'center' },
  start: { textAlign: 'left', flexShrink: 1 },
});
