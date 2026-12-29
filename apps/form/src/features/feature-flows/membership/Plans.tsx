// The two plans, side by side, with neither chosen. Under them, on the deep floor, how paying and cancelling work, in plain words that
// change with the choice. There are no prices in this build, and it says where the price appears.
import { Pressable, StyleSheet, View } from 'react-native';
import { haptic } from '../../shared/motion';
import { notePress, useChoiceKeys } from '../calm/access';
import { W } from '../calm/controls';
import { PLUS_NAME } from '../calm/names';
import { Arrive, useTone } from '../calm/Room';
import { calm } from '../calm/tokens';
import { T, useFlowEnv } from '../kit';
import { member } from './membership-tokens';

export type PlanId = 'monthly' | 'yearly';
const PLANS: readonly { id: PlanId; name: string; text: string; paying: string }[] = [
  { id: 'monthly', name: 'Monthly', text: 'Renews each month until you cancel', paying: 'One payment a month until you cancel. The App Store shows the price and asks you to confirm before the first one.' },
  { id: 'yearly', name: 'Yearly', text: 'Renews once a year until you cancel', paying: 'One payment a year until you cancel. The App Store shows the price and asks you to confirm before the first one.' },
];

export function Plans({ plan, onPlan }: { plan: PlanId | null; onPlan: (plan: PlanId | null) => void }) {
  const tone = useTone();
  const { stacked } = useFlowEnv();
  const keys = useChoiceKeys();
  return (
    <View style={s.plans} testID="membership-plans">
      <W shade="soft">Your coach, form review and small groups, on top of what you have now.</W>
      <View ref={keys} accessibilityRole="radiogroup" accessibilityLabel="Plan" style={[s.row, stacked && s.column]}>
        {PLANS.map((item) => {
          const on = item.id === plan;
          const ink = on ? tone.onMain : tone.text;
          return (
            <Pressable key={item.id} testID={`membership-plan-${item.id}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on}
              accessibilityLabel={`${item.name}. ${item.text}. The price isn’t shown in this preview.`} accessibilityHint={on ? 'Tap again to clear it.' : undefined}
              onPress={(event) => { notePress(event); haptic('selection'); onPlan(on ? null : item.id); }}
              style={({ pressed }) => [s.plan, stacked ? null : s.grow, { borderColor: on ? tone.main : tone.quietEdge, backgroundColor: on ? tone.main : pressed ? tone.liftPressed : tone.lift }, pressed && s.pressed]}>
              <View style={s.planHead}>
                <T role="sectionTitle" style={[calm.title.small, { color: ink }]}>{item.name}</T>
                <View style={[s.ring, { borderColor: on ? tone.onMain : tone.edge }]}>{on ? <Arrive style={[s.dot, { backgroundColor: tone.onMain }]}>{null}</Arrive> : null}</View>
              </View>
              <T role="meta" style={{ color: on ? tone.onMain : tone.soft }}>{item.text}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** How paying and cancelling work, for the plan that is chosen or for either. */
export function PlanFacts({ plan }: { plan: PlanId | null }) {
  const chosen = PLANS.find((item) => item.id === plan);
  const facts = [
    { name: 'Paying', text: chosen?.paying ?? 'The App Store shows the price and asks you to confirm before anything is charged.' },
    { name: 'Cancelling', text: `Any time, in your Apple account settings. You keep ${PLUS_NAME} until the period ends, then return to the free version.` },
  ];
  return (
    <View style={s.facts}>
      {facts.map((fact) => (
        <View key={fact.name} style={s.fact}>
          <W role="bodyStrong" accessibilityRole="header" aria-level={2}>{fact.name}</W>
          <Arrive key={fact.text}><W shade="soft" aria-live="polite">{fact.text}</W></Arrive>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  plans: { gap: calm.space.wide },
  row: { flexDirection: 'row', gap: member.plan.gap },
  column: { flexDirection: 'column' },
  plan: { borderWidth: calm.border.control, minHeight: member.plan.minHeight, padding: calm.space.base, borderRadius: calm.radius.sheet, borderCurve: 'continuous', gap: calm.space.small, justifyContent: 'space-between' },
  pressed: { transform: [{ scale: calm.button.press }] },
  planHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: calm.space.small },
  ring: { width: member.plan.ring, height: member.plan.ring, borderRadius: calm.radius.pill, borderWidth: calm.border.focus, alignItems: 'center', justifyContent: 'center' },
  dot: { width: member.plan.dot, height: member.plan.dot, borderRadius: calm.radius.pill },
  facts: { gap: calm.space.wide },
  fact: { gap: calm.space.hair },
});
