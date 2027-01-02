// A few easy movements before the first set. The name stands over the person here, the line under them runs out, and the next one comes by
// itself. Start sets leaves the rest of it out.
import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useEndWarm, useKept } from '../../whole/areas/workout/Reading';
import { WARM, warmNext, warmNow, warmOver, warmUpFor } from '../../whole/areas/workout/moves';
import { helpFor } from '../../whole/core/care';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Txt } from '../../whole/kit';
import { makeStyles, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import type { Training } from '../shared/useTraining';
import { Figure } from './Figure';
import { Act, Enter, Serif, Steady, useGutter } from './parts';
import { k, line, rail } from './tokens';

export function WarmUp({ t }: { t: Training }) {
  const { s, set } = useForm(), [kept, keep] = useKept(), end = useEndWarm(), styles = useStyles(), edge = useGutter(), { short, roomy, narrow } = useLook(), { width } = useWindowDimensions(), { bottom, showing } = useSpot(), warm = warmNow(s, kept.skips), list = warmUpFor(s, t.live!.moves), id = warm?.now.id ?? '', [spent, setSpent] = useState({ id: '', ms: 0 }), used = spent.id === id ? spent.ms : 0, left = Math.max(0, WARM * 1000 - used), running = !!warm && showing && !t.held && !t.paused, [h, setH] = useState(0);
  useEffect(() => { if (!running) return undefined; let was = Date.now(); const timer = setInterval(() => { const at = Date.now(), by = at - was; was = at; setSpent((x) => ({ id, ms: (x.id === id ? x.ms : 0) + by })); }, 250); return () => clearInterval(timer); }, [id, running]);
  const next = useRef(() => {}); next.current = () => { if (!warm) return; if (warm.at + 1 >= warm.of) { keep({ skips: 0 }); set(warmOver); } else set((f) => warmNext(f, id)); };
  useEffect(() => { if (running && !left) next.current(); }, [left, running]);
  if (!warm) return null;
  const { now, at, of } = warm, help = helpFor(s, now.id), last = at + 1 >= of;
  return <View testID="warm-up" style={styles.page}>
    <View style={{ paddingHorizontal: edge }}><View style={styles.top}><Steady to={1.3}><Txt role="bodyStrong" tone="action" digits>{`Warm up, ${at + 1} of ${of}`}</Txt></Steady></View><Enter key={id} from={k.slide}><Serif as={short ? 'leadShort' : 'count'} cap={narrow ? 1.05 : 1.1} accessibilityRole="header">{nameOf(now.id)}</Serif></Enter></View>
    <View style={styles.stage} onLayout={(e) => setH(Math.round(e.nativeEvent.layout.height))}>{h ? <Figure id={now.id} h={h} w={width} playing={!t.held && !t.paused} /> : null}</View>
    <View style={{ paddingHorizontal: edge, paddingBottom: bottom + (short ? 0 : space.s8) }}><View style={styles.line}><View style={styles.thin} /><View style={[styles.heavy, { width: `${(left / (WARM * 1000)) * 100}%` }]} /></View>
      <View style={styles.under}><View style={styles.grow}><Steady to={short ? 1.2 : 1.4}><Txt tone={help ? 'care' : 'ink'}>{help ?? `About ${now.reps} ${now.id === 'standing-march' ? 'steps' : 'times'}, nice and slow.`}</Txt>{last || roomy || short ? null : <Txt tone="soft">{`Then ${list.slice(at + 1).map((x) => nameOf(x.id).toLowerCase()).join(', ')}`}</Txt>}</Steady></View><Serif as={short ? 'countShort' : 'count'} cap={1} digits testID="warm-left" accessibilityLabel={`${Math.ceil(left / 1000)} seconds left`}>{`${Math.ceil(left / 1000)}`}</Serif></View>
      <View style={styles.acts}>{last ? null : <Act fill kind="line" testID="warm-next" label="Next" spoken="Next warm-up movement" onPress={() => next.current()} />}<Act fill testID="warm-skip" label="Start sets" spoken={`Start ${nameOf(t.live!.moves[0].id)}`} onPress={end} /></View></View></View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  page: { flex: 1 }, grow: { flex: 1, minWidth: 0 }, top: { paddingTop: short ? 0 : space.s8 }, stage: { flex: 1, overflow: 'hidden' }, line: { height: line.heavy, justifyContent: 'center' }, thin: { height: line.thin, backgroundColor: rail }, heavy: { position: 'absolute', left: 0, height: line.heavy, backgroundColor: c.action }, under: { flexDirection: 'row', alignItems: 'center', gap: space.s12, paddingVertical: short ? space.s4 : space.s8 }, acts: { flexDirection: 'row', gap: space.s12 },
}));
