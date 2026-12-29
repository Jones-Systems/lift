// The two plans, side by side, with neither chosen. Under them, what would happen after choosing: when it is billed, who bills it and
// how it ends. There are no prices in this build, and it says where the price appears.
import { Pressable, StyleSheet, View } from 'react-native';
import { haptic } from '../../shared/motion';
import { useChoiceKeys } from '../calm/access';
import { W } from '../calm/controls';
import { APP_NAME, PLUS_NAME } from '../calm/names';
import { Arrive, useTone } from '../calm/Room';
import { calm } from '../calm/tokens';
import { T, useFlowEnv } from '../kit';
import { member } from './membership-tokens';

export type PlanId = 'monthly' | 'yearly';
const PLANS: readonly { id: PlanId; name: string; text: string; renews: string }[] = [
  { id: 'monthly', name: 'Monthly', text: 'Renews each month until you cancel', renews: 'Every month' },
  { id: 'yearly', name: 'Yearly', text: 'Renews once a year until you cancel', renews: 'Every year' },
];

export function Plans({ plan, onPlan }: { plan: PlanId | null; onPlan: (plan: PlanId | null) => void }) {
  const tone = useTone();
  const { stacked } = useFlowEnv();
  const keys = useChoiceKeys();
  const chosen = PLANS.find((item) => item.id === plan);
  const steps = [
    { name: 'When you subscribe', text: 'The App Store shows the price and asks you to confirm. Nothing is charged before that.' },
    { name: chosen?.renews ?? 'At each renewal', text: 'The App Store bills your Apple account and sends the receipt.' },
    { name: 'If you cancel', text: `Any time, in your Apple account settings. You keep ${PLUS_NAME} until the period ends, then you’re back on ${APP_NAME}.` },
  ];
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
              onPress={() => { haptic('selection'); onPlan(on ? null : item.id); }}
              style={({ pressed }) => [s.plan, stacked ? null : s.grow, { backgroundColor: on ? tone.main : pressed ? tone.liftPressed : tone.lift }, pressed && s.pressed]}>
              <View style={s.planHead}>
                <T role="sectionTitle" style={[calm.title.small, { color: ink }]}>{item.name}</T>
                <View style={[s.ring, { borderColor: on ? tone.onMain : tone.edge }]}>{on ? <Arrive style={[s.dot, { backgroundColor: tone.onMain }]}>{null}</Arrive> : null}</View>
              </View>
              <T role="meta" style={{ color: on ? tone.onMain : tone.soft }}>{item.text}</T>
            </Pressable>
          );
        })}
      </View>
      <View style={s.steps}>
        {steps.map((step, index) => (
          <Arrive key={`${index}:${step.name}`} order={index} style={s.step}>
            <View style={s.rail}>
              <View style={[s.mark, { backgroundColor: tone.action }]} />
              {index < steps.length - 1 ? <View style={[s.line, { backgroundColor: tone.edge }]} /> : null}
            </View>
            <View style={s.stepWords}>
              <W role="bodyStrong">{step.name}</W>
              <W role="meta" shade="soft">{step.text}</W>
            </View>
          </Arrive>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  plans: { gap: calm.space.wide },
  row: { flexDirection: 'row', gap: member.plan.gap },
  column: { flexDirection: 'column' },
  plan: { minHeight: member.plan.minHeight, padding: calm.space.base, borderRadius: calm.radius.sheet, borderCurve: 'continuous', gap: calm.space.small, justifyContent: 'space-between' },
  pressed: { transform: [{ scale: calm.button.press }] },
  planHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: calm.space.small },
  ring: { width: member.plan.ring, height: member.plan.ring, borderRadius: calm.radius.pill, borderWidth: calm.border.focus, alignItems: 'center', justifyContent: 'center' },
  dot: { width: member.plan.dot, height: member.plan.dot, borderRadius: calm.radius.pill },
  steps: { gap: 0 },
  step: { flexDirection: 'row', gap: member.steps.gap, minHeight: member.steps.minRow },
  rail: { width: member.steps.dot, alignItems: 'center', paddingTop: calm.space.tight },
  mark: { width: member.steps.dot, height: member.steps.dot, borderRadius: calm.radius.pill },
  line: { flex: 1, width: member.steps.line, marginTop: calm.space.hair, opacity: calm.opacity.pressed },
  stepWords: { flex: 1, minWidth: 0, paddingBottom: calm.space.base },
});
