// A comfortable chair and a cup of tea: the picture for every page that asks someone to stop, rest or wait.
import { StyleSheet, View } from 'react-native';
import { Thing } from '../art/Thing';
import { useLook } from '../look';
import { Settle } from '../parts';
import { measure as M } from '../tokens';
import { useSpot } from './bits';
import { plan as P } from './plantokens';

export function Seat({ share = 1 }: { share?: number }) {
  const look = useLook();
  const spot = useSpot();
  const size = Math.min(P.waitingMax, look.width * P.waiting, look.height * P.waitingTall) * share;
  return (
    <Settle from={1.04} style={s.art}>
      <View style={[s.spot, { width: size, height: size, borderRadius: size, backgroundColor: spot('blush') }]}><Thing name="armchair" size={size * P.waitingChair} /></View>
      <View style={[s.mug, { marginLeft: size * -P.waitingMugIn }]}><Thing name="mug" size={size * P.waitingMug} /></View>
    </Settle>
  );
}

const s = StyleSheet.create({
  art: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' },
  spot: { alignItems: 'center', justifyContent: 'center' },
  mug: { marginBottom: M.tight },
});
