// How an answer shows it is chosen when it is part of a picture: a hub that fills with a tick, and a band of colour
// that settles behind the words, always wide enough for them.
import { StyleSheet, View } from 'react-native';
import { useLook } from '../look';
import { Settle, Tick } from '../parts';
import { pick as P } from './choicetokens';

export function Flag({ left }: { left: number }) {
  const { c } = useLook();
  return (
    <Settle from={P.flagFrom} style={[s.flag, { left }]}>
      <View style={[s.band, { backgroundColor: c.chosen, borderColor: c.edge, borderWidth: c.edgeWidth }]} />
    </Settle>
  );
}

/** `hole` is what shows through until it is chosen. */
export function Hub({ on, size, hole }: { on: boolean; size: number; hole: string }) {
  const { c } = useLook();
  return (
    <View style={[s.hub, { width: size, height: size, borderRadius: size / 2, backgroundColor: on ? c.tick : hole, borderColor: on ? c.tick : c.ink }]}>
      {on ? <Settle from={1.12}><Tick size={size - P.hubEdge} color={c.onTick} back={c.tick} /></Settle> : null}
    </View>
  );
}

const s = StyleSheet.create({
  flag: { position: 'absolute', top: P.flagInset, bottom: P.flagInset, right: 0 },
  band: { flex: 1, borderRadius: P.flagRadius },
  hub: { alignItems: 'center', justifyContent: 'center', borderWidth: P.hubEdge },
});
