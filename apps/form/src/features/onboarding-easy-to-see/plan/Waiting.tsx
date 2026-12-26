// Nothing left to do safely yet: every move is resting until the sore area has been checked. No start and no try,
// just a chair to sit in, what happens next, and ways on.
import { StyleSheet, View } from 'react-native';
import { Thing } from '../art/Thing';
import { Say, useLook } from '../look';
import { BigButton, Settle, type Explain } from '../parts';
import { measure as M } from '../tokens';
import { URGENT } from '../urgent';
import { Big, TextButton, useSpot } from './bits';
import { plan as P } from './plantokens';

export function Waiting({ sore, ask, onChange, onSave }: { sore: string; ask: (item: Explain) => void; onChange: () => void; onSave?: () => void }) {
  const look = useLook();
  const { c } = look;
  const spot = useSpot();
  const size = Math.min(P.waitingMax, look.width * P.waiting, look.height * P.waitingTall);
  const steps = [`See a clinician about your ${sore}.`, 'Come back and tell us what they said.', 'We’ll build your plan around it.'];
  return (
    <View style={s.page} testID="ets-waiting">
      <Settle from={1.04} style={s.art}>
        <View style={[s.spot, { width: size, height: size, borderRadius: size, backgroundColor: spot('blush') }]}><Thing name="armchair" size={size * P.waitingChair} /></View>
        <View style={[s.mug, { marginLeft: size * -P.waitingMugIn }]}><Thing name="mug" size={size * P.waitingMug} /></View>
      </Settle>
      <Big header>Let’s wait until you’ve been seen.</Big>
      <View style={s.steps}>
        {steps.map((step, i) => (
          <View key={step} style={s.step}>
            <View style={[s.dot, { backgroundColor: c.ink }]}><Say role="strong" color={c.onInk}>{String(i + 1)}</Say></View>
            <Say role="body" style={s.fill}>{step}</Say>
          </View>
        ))}
      </View>
      {onSave ? <BigButton label="Save my answers" onPress={onSave} testID="ets-waiting-save" /> : null}
      <BigButton label="When to get urgent care" quiet glyph={null} onPress={() => ask(URGENT)} testID="ets-waiting-urgent" />
      <TextButton label="Change my answer" onPress={onChange} testID="ets-waiting-change" />
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: { gap: M.gap },
  art: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' },
  spot: { alignItems: 'center', justifyContent: 'center' },
  mug: { marginBottom: M.tight },
  steps: { gap: M.gap - M.tight / 2 },
  step: { flexDirection: 'row', alignItems: 'center', gap: M.gap },
  dot: { minWidth: P.cue, minHeight: P.cue, borderRadius: P.cue, alignItems: 'center', justifyContent: 'center' },
});
