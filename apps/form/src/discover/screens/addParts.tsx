import React, { useEffect, useRef } from 'react';
import { Animated, ScrollView, View } from 'react-native';
import type { MovementItem, PlannedSet, PlannedWorkout, Prefs } from '../contract';
import { movementById } from '../data/movements';
import { weigh } from '../data/weight';
import { Round } from '../paper/controls';
import { Cutout } from '../paper/Cutout';
import { Icon } from '../paper/Icon';
import { native, Snip, Tap } from '../paper/motion';
import { familyShape } from '../paper/shapes';
import { useCalm, useSkin, Words } from '../theme';
import { a, size } from './add.tokens';
import { Strip } from './libraryPaper';

/** A wobble each time `count` rises: something just landed here. */
function useWobble(count: number) {
  const calm = useCalm();
  const wobble = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!count || calm) return;
    wobble.setValue(1);
    Animated.spring(wobble, { toValue: 0, stiffness: 260, damping: 16, mass: 0.7, useNativeDriver: native, isInteraction: false }).start();
  }, [count, calm, wobble]);
  return wobble;
}

/** One upcoming workout, with a small shape for everything already in it. */
export function Plan({ plan, chosen, choose, landed, waiting, spot }: {
  plan: PlannedWorkout; chosen: boolean; choose(): void; /** Rises when a new movement arrives. */ landed: number;
  /** The new shape is still on its way here. */ waiting: boolean; spot(node: View | null): void;
}) {
  const skin = useSkin();
  const wobble = useWobble(landed);
  const count = plan.moves.length;
  return <Animated.View style={[a.plan, { transform: [{ rotate: wobble.interpolate({ inputRange: [-1, 1], outputRange: ['1.5deg', '-1.5deg'] }) }, { scale: wobble.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.98, 1, 1.03] }) }] }]}>
    <Tap role="radio" label={`${plan.name}, ${plan.day}, ${count} ${count === 1 ? 'movement' : 'movements'}`} state={{ checked: chosen }} onPress={choose} testID={'plan-' + plan.id}>
      <View ref={spot} collapsable={false} style={a.planInner}>
        <Strip color={chosen ? skin.action : skin.quiet} flip={plan.id.length % 2 === 0} />
        <Words as="small" color={chosen ? skin.onAction : skin.soft}>{plan.day}</Words>
        <Words as="label" color={chosen ? skin.onAction : skin.ink}>{plan.name}</Words>
        <View style={a.planIn}>{plan.moves.map((move, i) => {
          const item = movementById[move.id], last = i === count - 1;
          return item && !(last && waiting) ? <View key={move.key} style={a.chip}><Cutout flat shape={familyShape[item.family]} color={skin.papers[item.family].sheet} style={a.fit} /></View> : null;
        })}</View>
      </View>
    </Tap>
    {chosen && <View pointerEvents="none" style={a.tick}><Cutout flat shape="tab" color={skin.sun} style={a.fit} /><Icon name="check" color={skin.ink} size={20} weight={3} /></View>}
    <Snip count={landed} />
  </Animated.View>;
}

export const amount = (set: PlannedSet) => set.seconds ? `${set.seconds} sec` : `${set.reps} reps`;
export const load = (set: PlannedSet, unit: Prefs['unit']) => set.load === null ? 'bodyweight' : weigh(set.load, unit);

/** Sets side by side. When each one can differ, tap the one to change. */
export function Sets({ sets, item, unit, different, at, choose }: {
  sets: PlannedSet[]; item: MovementItem; unit: Prefs['unit']; different: boolean; at: number; choose(i: number): void;
}) {
  const skin = useSkin();
  const paper = skin.papers[item.family];
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={a.sets}>{sets.map((set, i) => {
    const on = different && i === at;
    const face = <View style={a.set}><Strip shadow={on} flip={i % 2 === 1} color={on ? paper.sheet : paper.pale} />
      <Words as="label" bold>{amount(set)}</Words><Words as="small">{load(set, unit)}</Words></View>;
    return <Tap key={i} label={`Set ${i + 1}: ${amount(set)}, ${load(set, unit)}`} hint={different ? undefined : 'Change this set on its own'} state={{ selected: on }} onPress={() => choose(i)} testID={'set-' + i}>{face}</Tap>;
  })}</ScrollView>;
}

/** Less, how much, more. */
export function Stepper({ label, value, less, more, atLeast, color, testID }: {
  label: string; value: string; less(): void; more(): void; atLeast: boolean; color: string; testID: string;
}) {
  const skin = useSkin();
  return <View style={a.stepper}>
    <Strip color={color} flip={testID === 'weight'} />
    <Words as="small" soft center>{label}</Words>
    <Words as="heading" center live>{value}</Words>
    <View style={a.stepperRow}>
      <Round label={`Less, ${label.toLowerCase()}`} icon="minus" color={skin.page} size={size.icon} disabled={atLeast} onPress={less} />
      <Round label={`More, ${label.toLowerCase()}`} icon="plus" color={skin.page} size={size.icon} onPress={more} />
    </View>
  </View>;
}
