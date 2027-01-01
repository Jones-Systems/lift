// The end of a workout: what you lifted, celebrated, then every set as it was logged.
import { useEffect, useState } from 'react';
import { Animated, Easing, ScrollView, View } from 'react-native';
import { TODAY, weekOf } from '../../core/dates';
import { countSets, heaviest, nameOf, nextWorkout, plural, sayAmount, sayLoad, totalLifted } from '../../core/facts';
import { longDay } from '../../core/dates';
import { useForm } from '../../core/store';
import type { Session } from '../../core/types';
import { Button, Buttons, Empty, Rows, Section, Segments, SetLines, Txt } from '../../kit';
import { makeStyles, size, space, useLook } from '../../look';
import { useSpot } from '../../place';
import { Week } from '../today/Week';
import { sizes } from './tokens';

const feels = [{ id: 'easy', label: 'Easy' }, { id: 'right', label: 'Just right' }, { id: 'hard', label: 'Hard' }] as const;

export function Finish() {
  const { s, set, home, go } = useForm(), styles = useStyles(), { top, bottom } = useSpot(), { roomy } = useLook(), done = s.sessions[0];
  if (!done) return <View style={[styles.page, { paddingTop: top }]}><Empty title="No workout to show" action="Go to Today" onAction={() => home('today')} /></View>;
  const total = totalLifted(done.moves), best = heaviest(done.moves), sets = countSets(done.moves), planned = s.workouts.filter((w) => weekOf(TODAY).includes(w.date)), finished = planned.filter((w) => w.done).length, next = nextWorkout(s);
  return <View testID="finish" style={styles.page}><ScrollView testID="finish-scroll" contentContainerStyle={{ paddingBottom: space.s24 }}>
    <View style={[styles.top, { paddingTop: top + space.s24 }]}>
      <Burst /><Txt role="sectionTitle" accessibilityRole="header" style={styles.center}>{`You did it${s.profile.name ? `, ${s.profile.name}` : ''}`}</Txt>
      {total ? <><Count to={total} /><Txt role="bodyStrong" style={styles.center}>pounds lifted</Txt></> : <><Count to={sets} /><Txt role="bodyStrong" style={styles.center}>sets done</Txt></>}
      <View style={[styles.facts, roomy && styles.factsTall]}>
        {([['Sets', `${sets}`], ['Time', `${done.minutes} min`], ['Movements', `${done.moves.length}`]] as [string, string][]).map(([label, value]) => <View key={label} accessible accessibilityLabel={`${label}, ${value}`} style={styles.fact}><Txt role={roomy ? 'bodyStrong' : 'button'} digits>{value}</Txt><Txt role="caption" tone="soft">{label}</Txt></View>)}
      </View>
      {best ? <Txt role="meta" tone="soft" style={styles.center}>{`Heaviest set: ${nameOf(best.id)}, ${sayAmount(best.set)} at ${sayLoad(best.set, best.id, s.profile.units)}`}</Txt> : null}
    </View>
    <View style={styles.body}>
      <Section title={finished >= planned.length && planned.length ? 'Your whole week is done' : `${finished} of ${plural(planned.length, 'workout')} this week`}><Week />{next ? <Txt tone="soft">{`Next: ${next.name} on ${longDay(next.date)}`}</Txt> : null}</Section>
      <Section title="How did it feel?"><Segments label="How did it feel?" testID="feel" options={feels} value={(done.feel ?? '') as never} onChange={(feel: NonNullable<Session['feel']>) => set((f) => ({ ...f, sessions: f.sessions.map((x) => (x.id === done.id ? { ...x, feel } : x)) }))} />{done.feel ? <Txt role="meta" tone="soft">{done.feel === 'right' ? 'Good. Next time stays about the same.' : done.feel === 'easy' ? 'Noted. Coach can suggest a little more next time.' : 'Noted. Coach can suggest a little less next time.'}</Txt> : null}</Section>
      <Section title="What you logged"><Rows>{done.moves.map((m, i) => <View key={`${m.id}-${i}`} style={styles.move}><Txt role="bodyStrong">{nameOf(m.id)}</Txt><SetLines id={m.id} sets={m.sets} done={m.sets.length} /></View>)}</Rows></Section>
    </View>
  </ScrollView>
    <View style={[styles.foot, { paddingBottom: bottom }]}><Buttons><Button fill testID="finish-done" label="Done" onPress={() => home('today')} /><Button fill kind="quiet" icon="share" testID="finish-share" label="Share" onPress={() => go('share', { id: done.id })} /></Buttons><Button kind="plain" small testID="finish-view" label="View workout" onPress={() => { home('progress'); go('session', { id: done.id }); }} /></View>
  </View>;
}
/** Counts up to the number once. */
function Count({ to }: { to: number }) {
  const { calm } = useLook(), styles = useStyles(), [n, setN] = useState(calm ? to : 0);
  useEffect(() => { if (calm) { setN(to); return undefined; } const from = Date.now(), timer = setInterval(() => { const part = Math.min(1, (Date.now() - from) / 1100); setN(Math.round(to * (1 - (1 - part) ** 3))); if (part === 1) clearInterval(timer); }, 32); return () => clearInterval(timer); }, [calm, to]);
  return <Txt role="stat" digits testID="finish-total" accessibilityLabel={to.toLocaleString('en-US')} style={styles.count}>{n.toLocaleString('en-US')}</Txt>;
}
/** One burst behind the number, then still. */
function Burst() {
  const { c, calm } = useLook(), styles = useStyles(), [at] = useState(() => new Animated.Value(0));
  useEffect(() => { const run = Animated.timing(at, { toValue: 1, duration: calm ? 1 : 1400, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [at, calm]);
  return <View pointerEvents="none" aria-hidden style={styles.burst}>{Array.from({ length: 22 }, (_, i) => { const turn = (i / 22) * 360, far = 122 + (i % 3) * 16; return <Animated.View key={i} style={[styles.spark, { height: i % 2 ? 8 : 20, backgroundColor: i % 3 === 0 ? c.action : i % 3 === 1 ? c.stageDeep : c.panel, opacity: at.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0.75] }), transform: [{ rotate: `${turn}deg` }, { translateY: at.interpolate({ inputRange: [0, 1], outputRange: [-30, -far] }) }] }]} />; })}</View>;
}
const useStyles = makeStyles(({ c, roomy }) => ({
  page: { flex: 1, backgroundColor: c.page }, top: { backgroundColor: c.stage, paddingHorizontal: size.gutter, paddingBottom: space.s32, borderBottomLeftRadius: size.radius, borderBottomRightRadius: size.radius, alignItems: 'center', gap: space.s8, overflow: 'hidden' }, center: { textAlign: 'center' as const }, count: roomy ? { textAlign: 'center' as const } : { textAlign: 'center' as const, ...sizes.total },
  burst: { position: 'absolute', ...sizes.burst, width: 0, height: 0 }, spark: { position: 'absolute', ...sizes.spark },
  facts: { flexDirection: 'row', gap: space.s8, alignSelf: 'stretch', marginTop: space.s16 }, factsTall: { flexDirection: 'column' }, fact: { flex: 1, alignItems: 'center', backgroundColor: c.panel, borderRadius: size.card, paddingVertical: space.s12, paddingHorizontal: space.s8 },
  body: { paddingHorizontal: size.gutter, paddingTop: space.s24, gap: space.s32 }, move: { padding: space.s16, gap: space.s8 }, foot: { paddingHorizontal: size.gutter, paddingTop: space.s12, gap: space.s4, borderTopWidth: size.line, borderTopColor: c.line },
}));
