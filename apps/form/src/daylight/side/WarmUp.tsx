// A few easy movements before the first set. They run out of the field one after another, and one tap goes straight to the sets.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useEndWarm, useKept } from '../../whole/areas/workout/Reading';
import { WARM, warmNext, warmNow, warmOver, warmUpFor } from '../../whole/areas/workout/moves';
import { helpFor } from '../../whole/core/care';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Button, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import type { Training } from '../shared/useTraining';
import { Steady, Ticks, Top } from './parts';
import { Split } from './Split';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

export function WarmUp({ t, onPause }: { t: Training; onPause: () => void }) {
  const { s, set } = useForm(), [kept, keep] = useKept(), end = useEndWarm(), styles = useStyles(), { roomy } = useLook(), { bottom, showing } = useSpot(), { edge } = useSeam(), warm = warmNow(s, kept.skips), list = warmUpFor(s, t.live!.moves), id = warm?.now.id ?? '', [spent, setSpent] = useState({ id: '', ms: 0 }), used = spent.id === id ? spent.ms : 0, left = Math.max(0, WARM * 1000 - used), running = !!warm && showing && !t.held && !t.paused;
  useEffect(() => { if (!running) return undefined; let was = Date.now(); const timer = setInterval(() => { const at = Date.now(), by = at - was; was = at; setSpent((x) => ({ id, ms: (x.id === id ? x.ms : 0) + by })); }, 250); return () => clearInterval(timer); }, [id, running]);
  const next = useRef(() => {}); next.current = () => { if (!warm) return; if (warm.at + 1 >= warm.of) { keep({ skips: 0 }); set(warmOver); } else set((f) => warmNext(f, id)); };
  useEffect(() => { if (running && !left) next.current(); }, [left, running]);
  if (!warm) return null;
  const { at, now } = warm, help = helpFor(s, now.id), last = at + 1 >= warm.of;
  return <View testID="workout" style={styles.page}><View testID="warm-up" style={styles.page}>
    <Top><Tap testID="pause" label={`Pause. ${t.elapsed} so far`} onPress={onPause} style={styles.time}><View style={styles.stops}><View style={styles.stop} /><View style={styles.stop} /></View><Ticks as={sizes.time}>{t.elapsed}</Ticks></Tap></Top>
    <View style={{ paddingHorizontal: edge }}><Steady to={k.big}><Txt role="display" accessibilityRole="header">Warm up</Txt></Steady></View>
    <Split testID="warm-up" who={{ id: now.id }} tint={tone.rest} fill={tone.restFull} full={left / (WARM * 1000)} playing={!t.paused && !t.held}>
      {list.map((x, i) => <View key={x.id} accessibilityLiveRegion={i === at ? 'polite' : undefined} style={[styles.one, i > 0 && styles.hair]}><Steady to={k.words}><Txt role={i === at ? 'sectionTitle' : 'body'} tone={i < at ? 'action' : 'ink'}>{nameOf(x.id)}</Txt>{i === at ? <><Txt tone={help ? 'care' : 'ink'}>{help ?? `About ${x.reps} ${x.id === 'standing-march' ? 'steps' : 'times'}, slow`}</Txt>{roomy ? null : <Txt tone="soft">{x.why}</Txt>}</> : null}</Steady></View>)}</Split>
    <View style={[styles.foot, { paddingHorizontal: edge, paddingBottom: bottom }]}>{last ? null : <Button fill kind="quiet" testID="warm-next" label="Next" spoken="Next warm-up movement" onPress={() => next.current()} />}<Button fill testID="warm-skip" label={last ? 'Start' : roomy ? 'Skip' : 'Skip to sets'} spoken={`Start ${nameOf(t.live!.moves[0].id)}`} onPress={end} /></View></View></View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, time: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target }, stops: { flexDirection: 'row', ...sizes.stops }, stop: { ...sizes.stop, backgroundColor: c.ink }, one: { paddingVertical: space.s12, minHeight: size.target }, hair: { ...sizes.hairline, borderTopColor: tone.hair }, foot: { flexDirection: 'row', gap: space.s12, paddingTop: space.s12 },
}));
