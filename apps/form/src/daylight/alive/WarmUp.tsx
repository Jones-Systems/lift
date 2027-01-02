// A few easy movements before the first set, on warm yellow. The seconds left stand behind the person in huge numbers. Each one
// moves on by itself, and the slab at the foot goes straight to the first set.
import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useEndWarm, useKept } from '../../whole/areas/workout/Reading';
import { WARM, warmNext, warmNow, warmOver } from '../../whole/areas/workout/moves';
import { helpFor } from '../../whole/core/care';
import { nameOf, pause } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import { Icon, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { wash } from '../shared/tokens';
import type { Training } from '../shared/useTraining';
import { useFoot } from './bar';
import { Stand } from './Stand';
import { big, gutter, k, sizes } from './tokens';
import { Big, Title } from './words';

export function WarmUp({ t }: { t: Training }) {
  const { s, set, go, coach } = useForm(), [kept, keep] = useKept(), end = useEndWarm(), styles = useStyles(), { short, roomy } = useLook(), { height: H, width: W } = useWindowDimensions(), { top, showing } = useSpot(), pin = useFoot(), warm = warmNow(s, kept.skips), id = warm?.now.id ?? '', [spent, setSpent] = useState({ id: '', ms: 0 }), used = spent.id === id ? spent.ms : 0, left = Math.max(0, WARM * 1000 - used), running = !!warm && showing && !t.held && !t.paused, [head, setHead] = useState(short ? 110 : 140);
  useEffect(() => { if (!running) return undefined; let was = Date.now(); const timer = setInterval(() => { const at = Date.now(), by = at - was; was = at; setSpent((x) => ({ id, ms: (x.id === id ? x.ms : 0) + by })); }, 250); return () => clearInterval(timer); }, [id, running]);
  const next = useRef(() => {}); next.current = () => { if (!warm) return; if (warm.at + 1 >= warm.of) { keep({ skips: 0 }); set(warmOver); } else set((f) => warmNext(f, id)); };
  useEffect(() => { if (running && !left) next.current(); }, [left, running]);
  if (!warm) return null;
  const { now, at, of } = warm, help = helpFor(s, now.id), first = t.live!.moves[0], last = at + 1 >= of, slab = short ? k.slabShort : k.slab, y = top + k.line + k.trail, room = Math.max(120, H - slab - y - head), seconds = `${Math.ceil(left / 1000)}`;
  return <View testID="warm-up" style={styles.page}>
    <View style={[styles.top, { paddingTop: top }]}><Tap testID="pause" label={`Pause. ${t.elapsed} so far`} onPress={() => { set((f) => pause(f, Date.now())); go('pause'); }} style={styles.bar}><Icon name="pause" /><Big as={big.unit} cap={1.2}>{t.elapsed}</Big></Tap><Tap testID="coach-button" label="Coach. Talk or type" onPress={() => coach(true)} style={styles.bar}><Icon name="message-circle" /><Txt role="bodyStrong" maxFontSizeMultiplier={1.2}>Coach</Txt></Tap></View>
    <View accessible accessibilityLabel={`Warm-up ${at + 1} of ${of}`} style={[styles.trail, { top: top + k.line }]}>{Array.from({ length: of }, (_, i) => <View key={i} style={[styles.mark, i < at && styles.had, i === at && styles.now]} />)}</View>
    <View onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); if (h && Math.abs(h - head) > 1) setHead(h); }} style={[styles.words, { top: y }]}><Txt role="bodyStrong" tone="action" digits>{`Warm up, ${at + 1} of ${of}`}</Txt><Title maxFontSizeMultiplier={roomy ? 1.25 : undefined}>{nameOf(now.id)}</Title><Txt tone={help ? 'care' : 'ink'} digits maxFontSizeMultiplier={short ? 1.4 : undefined}>{help ?? `About ${now.reps} ${now.id === 'standing-march' ? 'steps' : 'times'}, nice and slow.`}</Txt></View>
    <View style={[styles.stage, { top: y + head, height: room }]}><View pointerEvents="none" accessible accessibilityLabel={`${seconds} seconds left`} style={styles.behind}><Big as={Math.min(short ? big.behindShort : big.behind, room * 0.8)} cap={1} testID="warm-left" style={styles.pale}>{seconds}</Big></View><Stand id={now.id} w={W} h={room} playing={running} warm fixed testID="warm-person" /></View>
    <View onLayout={(e) => pin(Math.round(e.nativeEvent.layout.height))} style={[styles.foot, { height: slab }]}><Tap testID="warm-skip" label={last ? `Start ${nameOf(first.id)}` : `Skip the warm-up and start ${nameOf(first.id)}`} down={styles.down} onPress={end} style={styles.go}><Icon name="play" tone="onAction" box={28} /><Big as={short ? big.unit : sizes.slab.fontSize} cap={1.25} tone="onAction">{last ? 'Start' : 'Skip to sets'}</Big></Tap>
      {last ? null : <Tap testID="warm-next" label="Next warm-up movement" down={styles.down} onPress={() => next.current()} style={styles.side}><Txt role="bodyStrong" tone="onAction" maxFontSizeMultiplier={1.2}>Next</Txt></Tap>}</View>
  </View>;
}
const useStyles = makeStyles(({ c, short }) => ({
  page: { flex: 1, backgroundColor: wash.sun, overflow: 'hidden' }, top: { position: 'absolute', zIndex: 1, left: 0, right: 0, top: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: gutter }, bar: { flexDirection: 'row', alignItems: 'center', gap: space.s8, height: k.line, minWidth: size.target },
  trail: { position: 'absolute', left: gutter, right: gutter, height: k.trail, flexDirection: 'row', alignItems: 'center', gap: sizes.moveGap }, mark: { flex: 1, ...sizes.mark, backgroundColor: wash.glow }, had: { backgroundColor: c.action }, now: { backgroundColor: c.ink },
  words: { position: 'absolute', left: gutter, right: gutter, paddingBottom: space.s4 }, stage: { position: 'absolute', left: 0, right: 0 }, behind: { position: 'absolute', left: gutter, bottom: 0 }, pale: { color: wash.glow },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: c.action }, go: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s12, paddingBottom: short ? space.s12 : space.s24 }, side: { ...sizes.slabSide, alignItems: 'center', justifyContent: 'center', paddingBottom: short ? space.s12 : space.s24, borderLeftWidth: sizes.hair, borderLeftColor: c.onAction }, down: { backgroundColor: c.actionDown },
}));
