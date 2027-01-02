// The end of a workout. The green rises away, the real number counts up, and everything you did stands in a line under it.
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, useWindowDimensions, View } from 'react-native';
import { resultsOf } from '../../whole/areas/workout/results';
import { countSets, nameOf, nextWorkout, plural, saySet } from '../../whole/core/facts';
import { onDay } from '../../whole/areas/today/changes';
import { useForm } from '../../whole/core/store';
import type { Params, Session } from '../../whole/core/types';
import { Button, Tap, Txt } from '../../whole/kit';
import { makeStyles, size, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { lifeOf, livesOf } from '../shared/training/life';
import { Pic } from '../../whole/person';
import { Big, Flow, Line, Part, sayLast, Top } from './parts';
import { useSeam } from './Stand';
import { k, sizes, tone } from './tokens';

const feels = [{ id: 'easy', label: 'Easy' }, { id: 'right', label: 'Just right' }, { id: 'hard', label: 'Hard' }] as const;
export function Finish(_: { p: Params }) {
  const { s, home } = useForm(), done = s.sessions[0]; if (done?.moves.length) return <Done done={done} />;
  return <View style={{ flex: 1 }} testID="finish"><Top title="Nothing logged yet" /><Flow><Line first title="Go to Today" testID="to-today" onPress={() => home('today')} /></Flow></View>;
}
function Done({ done }: { done: Session }) {
  const { s, set, home, go } = useForm(), styles = useStyles(), { calm, short, narrow, roomy } = useLook(), { top, bottom } = useSpot(), { height } = useWindowDimensions(), { width, edge } = useSeam(), r = useMemo(() => resultsOf(s, done), [done, s]), sets = countSets(done.moves), next = nextWorkout(s), plan = s.workouts.find((x) => x.done === done.id), life = plan ? lifeOf(s, plan) : livesOf(s, done.moves)[0];
  const [at] = useState(() => new Animated.Value(calm ? 1 : 0)), [n, setN] = useState(calm ? r.total : 0), [tall, setTall] = useState(360), few = done.moves.slice(0, 5), each = Math.min(k.lineUp, (width - edge * 2) / few.length);
  useEffect(() => { if (calm) { setN(r.total); return undefined; } const ear = at.addListener(({ value }) => setN(Math.round(r.total * Math.min(1, Math.max(0, value * 1.25 - 0.25))))), run = Animated.timing(at, { toValue: 1, duration: k.finish * 1.6, delay: 250, easing: Easing.bezier(0.3, 0, 0.1, 1), useNativeDriver: false }); run.start(({ finished }) => { if (finished) setN(r.total); }); return () => { at.removeListener(ear); run.stop(); }; }, [at, calm, r.total]);
  const from = (a: number, b: number) => at.interpolate({ inputRange: [0, 0.7, 1], outputRange: [a, b, b] });
  return <View testID="finish" style={styles.page}><Top title={short && roomy ? 'Done' : r.title} /><Flow testID="finish-scroll">
    <View onLayout={(e) => setTall(e.nativeEvent.layout.height)} style={[styles.hero, { paddingHorizontal: edge }]}>
      <View accessible accessibilityLabel={`${r.total.toLocaleString('en-US')} ${r.of}. ${plural(sets, 'set')} in ${plural(done.minutes, 'minute')}`}><Big testID="finish-total" as={narrow || roomy ? sizes.giantNarrow : sizes.giant} cap={1.1} numberOfLines={1}>{n.toLocaleString('en-US')}</Big><Txt role="sectionTitle">{r.of}</Txt><Txt style={styles.facts}>{`${plural(sets, 'set')} in ${plural(done.minutes, 'minute')}`}</Txt>{life ? <Txt role="bodyStrong" tone="action">{life.title}</Txt> : null}</View>
      <View style={styles.lineUp}>{few.map((m, i) => <Pic key={i} id={m.id} box={each} plain />)}</View></View>
    <View style={[styles.rest, { paddingHorizontal: edge }]}>
      <Part title="How did it feel?"><View accessibilityRole="radiogroup" accessibilityLabel="How did it feel?" style={styles.feels}>{feels.map((x) => { const on = done.feel === x.id; return <Tap key={x.id} role="radio" chosen={on} testID={`feel-${x.id}`} label={x.label} onPress={() => set((f) => ({ ...f, sessions: f.sessions.map((y) => (y.id === done.id ? { ...y, feel: x.id } : y)) }))} style={[styles.feel, on && styles.feelOn]}><Txt role="bodyStrong" tone={on ? 'onAction' : 'action'} maxFontSizeMultiplier={1.4} style={styles.mid}>{x.label}</Txt></Tap>; })}</View>{done.feel ? <Txt tone="soft">{done.feel === 'right' ? 'Next time stays about the same.' : done.feel === 'easy' ? 'Coach can suggest a little more next time.' : 'Coach can suggest a little less next time.'}</Txt> : null}</Part>
      <View>{done.moves.map((m, i) => <Tap key={i} testID={`did-${i}`} label={`${nameOf(m.id)}, ${sayLast(m.sets, m.id, s.profile.units)}`} onPress={() => go('movement', { id: m.id })} style={[styles.did, i > 0 && styles.hair, roomy && styles.stack]}><Txt role="bodyStrong" style={roomy ? undefined : styles.grow}>{nameOf(m.id)}</Txt><Txt tone="soft">{sayLast(m.sets, m.id, s.profile.units)}</Txt></Tap>)}</View>
      {r.ups.length || r.best ? <Part title="What moved">{r.ups.map((x) => <View key={x.id}><Txt role="bodyStrong">{nameOf(x.id)}</Txt><Txt tone="soft">{x.words}</Txt></View>)}{r.best ? <View><Txt role="bodyStrong">{`Heaviest: ${nameOf(r.best.id).toLowerCase()}`}</Txt><Txt tone="soft">{saySet(r.best.set, r.best.id, s.profile.units)}</Txt></View> : null}</Part> : null}
      <View><Line first testID="finish-view" title="Everything you did" sub={r.planned ? `${r.finished} of ${plural(r.planned, 'workout')} this week` : undefined} onPress={() => { home('progress'); go('session', { id: done.id }); }} /><Line testID="finish-share" icon="share" title="Share it" onPress={() => go('share', { id: done.id })} />{next ? <Line testID="finish-next" title={`Next: ${next.name}`} sub={`${next.minutes} min, ${onDay(next.date)}`} onPress={() => { home('plan'); go('day', { id: next.id }); }} /> : null}</View>
    </View></Flow>
    <View style={[styles.foot, { paddingHorizontal: edge, paddingBottom: bottom }]}><Button testID="finish-done" label="Done" onPress={() => home('today')} /></View>
    {calm ? null : <Animated.View pointerEvents="none" style={[styles.fold, { top: 0, width, height: from(height, top + k.row + tall), opacity: at.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }) }]} />}
  </View>;
}
const useStyles = makeStyles(({ c, short }) => ({ page: { flex: 1, backgroundColor: c.page }, grow: { flex: 1, minWidth: 0 }, hero: { backgroundColor: tone.done, ...sizes.block, paddingTop: short ? space.s12 : space.s24, gap: short ? space.s8 : space.s24 }, lineUp: { flexDirection: 'row', justifyContent: 'space-between', paddingBottom: space.s12 }, facts: { marginTop: space.s2 }, did: { flexDirection: 'row', alignItems: 'center', gap: space.s12, minHeight: size.target, paddingVertical: space.s8 }, stack: { flexDirection: 'column', alignItems: 'flex-start', gap: space.s2 }, hair: { ...sizes.hairline, borderTopColor: tone.hair }, feels: { flexDirection: 'row', gap: space.s8 }, feel: { ...sizes.feel, backgroundColor: tone.control, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.s4 }, feelOn: { backgroundColor: c.action }, mid: { textAlign: 'center' }, rest: { paddingTop: space.s20, gap: space.s20 }, foot: { paddingTop: space.s8, backgroundColor: c.page }, fold: { position: 'absolute', left: 0, backgroundColor: c.action, ...sizes.block } }));
