// Nothing left to do safely yet: every move is resting until the sore area has been checked. No start and no try,
// just a chair to sit in, what happens next, and ways on.
import { StyleSheet, View } from 'react-native';
import { Say, useLook } from '../look';
import { BigButton, type Explain } from '../parts';
import { measure as M } from '../tokens';
import { URGENT } from '../urgent';
import { Big, TextButton } from './bits';
import { plan as P } from './plantokens';
import { Seat } from './Seat';

export function Waiting({ sore, ask, onChange }: { sore: string; ask: (item: Explain) => void; onChange: () => void }) {
  const { c } = useLook();
  const steps = [`See a clinician about your ${sore}.`, 'Come back and tell us what they said.', 'We’ll build your plan around it.'];
  return (
    <View style={s.page} testID="ets-waiting">
      <Seat />
      <Big header>Let’s wait until you’ve been seen.</Big>
      <View style={s.steps}>
        {steps.map((step, i) => (
          <View key={step} style={s.step}>
            <View style={[s.dot, { backgroundColor: c.ink }]}><Say role="strong" color={c.onInk}>{String(i + 1)}</Say></View>
            <Say role="body" style={s.fill}>{step}</Say>
          </View>
        ))}
      </View>
      <BigButton label="When to get urgent care" quiet glyph={null} onPress={() => ask(URGENT)} testID="ets-waiting-urgent" />
      <TextButton label="Change my answer" onPress={onChange} testID="ets-waiting-change" />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { gap: M.gap },
  steps: { gap: M.gap - M.tight / 2 },
  step: { flexDirection: 'row', alignItems: 'center', gap: M.gap },
  dot: { minWidth: P.cue, minHeight: P.cue, borderRadius: P.cue, alignItems: 'center', justifyContent: 'center' },
});
