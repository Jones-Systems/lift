// Nothing left to do safely yet: every move is resting until the sore area has been checked. No start and no try,
// just a kind word, what to do next, and two ways on.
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
  const spot = useSpot();
  const size = Math.min(P.waitingMax, look.width * P.waiting, look.height * P.waitingTall);
  const round = size * P.waitingSpot;
  return (
    <View style={s.page} testID="ets-waiting">
      <Settle from={1.06} style={s.art}><View style={[s.spot, { width: round, height: round, borderRadius: round, backgroundColor: spot('blush') }]}><Thing name="cushion" size={size} /></View></Settle>
      <Big header align="center">Let’s wait until you’ve been seen.</Big>
      <Say role="lead" align="center">{`Your ${sore} ${sore.includes(' and ') || sore.endsWith('areas') ? 'come' : 'comes'} first. Once a clinician has checked, come back and we’ll build your plan.`}</Say>
      {onSave ? <BigButton label="Save my answers" onPress={onSave} testID="ets-waiting-save" /> : null}
      <BigButton label="When to get urgent care" quiet glyph={null} onPress={() => ask(URGENT)} testID="ets-waiting-urgent" />
      <TextButton label="Change my answer" onPress={onChange} testID="ets-waiting-change" />
    </View>
  );
}

const s = StyleSheet.create({
  page: { gap: M.gap },
  art: { alignItems: 'center' },
  spot: { alignItems: 'center', justifyContent: 'center' },
});
