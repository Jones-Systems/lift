import { tokens as v3 } from '../features/shared/editions.tokens';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Icon } from '../features/shared/icons';
import { PaperFigure } from '../features/shared/illustration';
import { haptic, springConfig } from '../features/shared/motion';
import { useReduceMotion } from '../features/shared/motionProvider';
import { PlannedGrip } from './athlete/PlannedGrip';
import type { Move, Profile, Theme } from './contract';
import { useGlide } from './Glide';
import { Action, Type } from './kit';
import { MoveIcon } from './MoveIcon';
import { moveLine } from './moveText';
import { useStudioFontScale } from './typeScale';

/** The reminders for one exercise, one at a time. A tap brings the next one in from the side. */
function Cues({ theme, cues }: { theme: Theme; cues: readonly string[] }) {
  const calm = useReduceMotion();
  const [index, setIndex] = useState(0);
  const way = useSharedValue(0);
  const next = () => {
    haptic('selection');
    setIndex((index + 1) % cues.length);
    if (calm) return;
    way.value = 56;
    way.value = withSpring(0, springConfig('smooth', calm));
  };
  const sliding = useAnimatedStyle(() => ({ transform: [{ translateX: way.value }] }));
  const cue = <Animated.View style={sliding}><Type theme={theme} style={s.center}>{cues[index]}</Type></Animated.View>;
  if (cues.length < 2) return cue;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Cue ${index + 1} of ${cues.length}. ${cues[index]}`}
      accessibilityHint="Show the next cue" accessibilityLiveRegion="polite" onPress={next} style={s.cues}>
      {cue}
      <View style={s.dots}>
        {cues.map((text, i) => (
          <View key={text} style={[s.dot, { backgroundColor: i === index ? theme.action : theme.line }]} />
        ))}
      </View>
    </Pressable>
  );
}

/** One planned exercise: a short row that opens to the moving figure, its cues and a way to change the exercise. */
export function PlanRow({ move, order, theme, unit, arrive, open, toggle, swap }: {
  move: Move; order: number; theme: Theme; unit: Profile['unit']; arrive: boolean; open: boolean; toggle(): void; swap?(): void;
}) {
  const glide = useGlide();
  const large = useStudioFontScale() > 1.3;
  return (
    <Animated.View ref={glide.ref} onLayout={glide.onLayout} style={[s.item, { borderColor: theme.line, backgroundColor: theme.paper }, glide.style]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} aria-expanded={open} onPress={toggle}
        style={({ pressed }) => [s.row, pressed && { opacity: v3.alpha.a65 }]}>
        <MoveIcon move={move} size={60} order={order} arrive={arrive} />
        <View style={s.fill}>
          <Type theme={theme} role="strong">{move.name}</Type>
          <Type theme={theme} color={theme.muted}>{moveLine(move, unit, large)}</Type>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={theme.ink} size={20} />
      </Pressable>
      {open && (
        <View style={[s.hint, { backgroundColor: theme.soft, borderRadius: theme.radius }]}>
          <PlannedGrip move={move}><PaperFigure size={152} movement={move.movement} state="demo" decorative /></PlannedGrip>
          <Cues key={move.id} theme={theme} cues={move.cues ?? [move.cue]} />
          {swap && <Action theme={theme} kind="quiet" icon="repeat" label={`Change ${move.name} for another exercise`} text="Change exercise" onPress={swap} />}
        </View>
      )}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  center: { textAlign: 'center' },
  item: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: { paddingVertical: v3.space.s6, minHeight: v3.size.pt68, flexDirection: 'row', alignItems: 'center', gap: v3.space.s10 },
  hint: { marginBottom: v3.space.s12, alignItems: 'center', paddingHorizontal: v3.space.s14, paddingTop: v3.space.s14, paddingBottom: v3.space.s6, gap: v3.space.s6, overflow: 'hidden' },
  cues: { alignSelf: 'stretch', minHeight: v3.size.pt54, justifyContent: 'center', gap: v3.space.s8 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: v3.space.s6 },
  dot: { width: v3.size.pt8, height: v3.size.pt8, borderTopLeftRadius: v3.radius.r6, borderBottomRightRadius: v3.radius.r6 },
});
