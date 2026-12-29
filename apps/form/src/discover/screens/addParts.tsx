import React, { type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { haptic } from '../../features/shared/motion';
import type { PlannedSet, PlannedWorkout, Prefs } from '../contract';
import { weigh } from '../data/weight';
import { Round } from '../paper/controls';
import { Roll, Tap } from '../paper/motion';
import { useSkin, Words } from '../theme';
import { a, size } from './add.tokens';
import { Light, useSpots } from './libraryLight';

const inside = (plan: PlannedWorkout) => `${plan.moves.length} ${plan.moves.length === 1 ? 'movement' : 'movements'}, ${plan.minutes}\u00a0min`;
function PlanWords({ plan, ink, soft }: { plan: PlannedWorkout; ink: string; soft: string }) {
  return <View style={a.plan}>
    <Words as="small" color={soft}>{plan.day}</Words>
    <Words as="label" color={ink}>{plan.name}</Words>
    <View style={a.planCount}><Roll value={plan.moves.length}><Words as="small" color={soft}>{inside(plan)}</Words></Roll></View>
  </View>;
}

/** The workouts coming up. The dark light glides to the one it will go into, and says how much is in it. */
export function Plans({ plans, chosen, choose }: { plans: PlannedWorkout[]; chosen: string | undefined; choose(id: string): void }) {
  const skin = useSkin();
  const { spots, measure } = useSpots();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={a.plans} accessibilityRole="radiogroup" accessibilityLabel="Which workout">
    {plans.map(plan => <View key={plan.id} pointerEvents="none" style={[a.plan, a.behind, spots[plan.id] && { left: spots[plan.id]!.x, top: spots[plan.id]!.y, width: spots[plan.id]!.w, height: spots[plan.id]!.h, backgroundColor: skin.surface }]} />)}
    {plans.map(plan => <View key={plan.id} onLayout={measure(plan.id)}>
      <Tap role="radio" lift={0} label={`${plan.name}, ${plan.day}, ${inside(plan)}`} state={{ checked: plan.id === chosen }} testID={'plan-' + plan.id} onPress={() => { if (plan.id !== chosen) haptic('selection'); choose(plan.id); }}>
        <PlanWords plan={plan} ink={skin.ink} soft={skin.soft} />
      </Tap>
    </View>)}
    <Light spot={chosen ? spots[chosen] : undefined} spots={spots} color={skin.action} style={a.planLight} lit={id => {
      const plan = plans.find(each => each.id === id);
      return plan && <PlanWords plan={plan} ink={skin.onAction} soft={skin.onAction} />;
    }} />
  </ScrollView>;
}

export const amount = (set: PlannedSet) => set.seconds ? `${set.seconds} seconds` : `${set.reps} reps`;
export const load = (set: PlannedSet, unit: Prefs['unit']) => set.load === null ? 'bodyweight' : weigh(set.load, unit);

/** Sets side by side, when each one is its own. The light glides to the one being changed. */
export function Sets({ sets, unit, at, choose }: { sets: PlannedSet[]; unit: Prefs['unit']; at: number; choose(i: number): void }) {
  const { spots, measure } = useSpots();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={a.sets} accessibilityRole="radiogroup" accessibilityLabel="Which set">
    <Light spot={spots[at]} style={a.setLight} />
    {sets.map((set, i) => <View key={i} onLayout={measure(String(i))}>
      <Tap role="radio" lift={0} label={`Set ${i + 1}: ${amount(set)}, ${load(set, unit)}`} state={{ checked: i === at }} onPress={() => choose(i)} testID={'set-' + i}>
        <View style={a.set}><Words as="label">Set {i + 1}</Words><Words as="small">{amount(set)}, {load(set, unit)}</Words></View>
      </Tap>
    </View>)}
  </ScrollView>;
}

/** A name, then fewer, how many, more, all on one line. The number rolls the way it changed. */
export function Counter({ label, amount: n, less, more, atLeast, atMost, children }: {
  label: string; amount: number; less(): void; more(): void; atLeast: boolean; atMost: boolean; children?: ReactNode;
}) {
  return <View style={a.row}>
    <View style={a.rowName}><Words as="label" style={a.shrink}>{label}</Words>{children}</View>
    <Round label="One set fewer" icon="minus" size={size.icon} disabled={atLeast} onPress={less} />
    <View style={a.value}><Roll value={n}><Words as="heading" center live>{n}</Words></Roll></View>
    <Round label="One more set" icon="plus" size={size.icon} disabled={atMost} onPress={more} />
  </View>;
}
