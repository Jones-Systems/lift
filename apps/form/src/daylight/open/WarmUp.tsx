// A few easy movements before the first set. Each one moves on by itself, the ring shows how long is left, and Start skips the rest.
import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useEndWarm, useKept } from '../../whole/areas/workout/Reading';
import { WARM, warmNext, warmNow, warmOver, warmUpFor } from '../../whole/areas/workout/moves';
import { helpFor } from '../../whole/core/care';
import { nameOf } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Button, Buttons, Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import type { Training } from '../shared/useTraining';
import { Curve, Glass, Mat } from './Mat';
import { Round } from './parts';
import { k, SAFE, sizes } from './tokens';

export function WarmUp({ t, onPause }: { t: Training; onPause: () => void }) {
  const { s, set, go } = useForm(), [kept, keep] = useKept(), end = useEndWarm(), styles = useStyles(), { short, roomy } = useLook(), { height } = useWindowDimensions(), { bottom, showing } = useSpot(), warm = warmNow(s, kept.skips), list = warmUpFor(s, t.live!.moves), id = warm?.now.id ?? '', [spent, setSpent] = useState({ id: '', ms: 0 }), used = spent.id === id ? spent.ms : 0, left = Math.max(0, WARM * 1000 - used), running = !!warm && showing && !t.held && !t.paused, [foot, setFoot] = useState(0);
  useEffect(() => { if (!running) return undefined; let was = Date.now(); const timer = setInterval(() => { const at = Date.now(), by = at - was; was = at; setSpent((x) => ({ id, ms: (x.id === id ? x.ms : 0) + by })); }, 250); return () => clearInterval(timer); }, [id, running]);
  const next = useRef(() => {}); next.current = () => { if (!warm) return; if (warm.at + 1 >= warm.of) { keep({ skips: 0 }); set(warmOver); } else set((f) => warmNext(f, id)); };
  useEffect(() => { if (running && !left) next.current(); }, [left, running]);
  if (!warm) return null;
  const { now, at, of } = warm, help = helpFor(s, now.id), first = t.live!.moves[0], last = at + 1 >= of;
  return <View testID="warm-up" style={styles.page}>
    <Mat bare id={now.id} h={Math.max(k.least, height - (foot || height * 0.4))} top={SAFE.top + sizes.glass.height} ring={left / (WARM * 1000)} held={t.paused || t.held} controls={false} label={`${nameOf(now.id)}, shown by a person`}>
      <View style={styles.bar}><Tap testID="pause" label={`Pause. ${t.elapsed} so far`} onPress={onPause} style={styles.time}><Icon name="pause" box={size.iconSmall} /><Txt role="button" digits maxFontSizeMultiplier={1.4}>{t.elapsed}</Txt></Tap><Glass icon="ellipsis" label="Change this workout" testID="change" onPress={() => go('change')} /></View>
    </Mat>
    <View onLayout={(e) => { const n = Math.round(e.nativeEvent.layout.height) - k.curve; if (Math.abs(n - foot) > 1) setFoot(n); }} style={styles.foot}><View style={styles.curve}><Curve /></View>
      <View style={[styles.body, { paddingBottom: bottom }]}>
        <View><Txt role="bodyStrong" tone="action" digits>{`Warm up, ${at + 1} of ${of}`}</Txt><Txt role={short || roomy ? 'sectionTitle' : 'exerciseTitle'} accessibilityRole="header" maxFontSizeMultiplier={1.35}>{nameOf(now.id)}</Txt><Txt tone={help ? 'care' : 'soft'} digits maxFontSizeMultiplier={short ? 1.4 : undefined}>{help ?? `About ${now.reps} ${now.id === 'standing-march' ? 'steps' : 'times'}, nice and slow. ${now.why}`}</Txt></View>
        {roomy || short ? null : <View style={styles.list}>{list.map((x, i) => <View key={x.id} style={i > at && styles.later}><Round id={x.id} small on={i === at} /></View>)}</View>}
        <Buttons><Button fill testID="warm-skip" icon="play" label={last ? 'Start' : 'Start sets'} spoken={`Start ${nameOf(first.id)}`} onPress={end} />{last ? null : <Button fill kind="quiet" testID="warm-next" label="Next" spoken="Next warm-up movement" onPress={() => next.current()} />}</Buttons>
      </View></View>
  </View>;
}
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.page }, bar: { position: 'absolute', left: space.s16, right: space.s16, top: SAFE.top - space.s4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, time: { ...sizes.pill, backgroundColor: c.panel, flexDirection: 'row', alignItems: 'center', gap: space.s8, paddingHorizontal: space.s16 },
  foot: { marginTop: -k.curve, zIndex: 1 }, curve: { height: k.curve }, body: { backgroundColor: c.page, paddingHorizontal: size.gutter, gap: space.s16 }, list: { flexDirection: 'row', gap: space.s8 }, later: sizes.off,
}));
