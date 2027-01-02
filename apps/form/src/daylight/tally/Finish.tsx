// The end, on the same page: green has filled it, every mark turns one after another, and the number counts up with them.
import { useEffect, useState } from 'react';
import { Animated, Easing, ScrollView, View } from 'react-native';
import { longDay, sayDay, TODAY, weekOf } from '../../whole/core/dates';
import { beginWorkout, countSets, endRest, finishWorkout, heaviest, nameOf, nextWorkout, plural, saySet, todays, totalLifted } from '../../whole/core/facts';
import { useForm } from '../../whole/core/store';
import type { Facts, Session } from '../../whole/core/types';
import { Button, Txt } from '../../whole/kit';
import { makeStyles, motion, space, useLook } from '../../whole/look';
import { useSpot } from '../../whole/place';
import { logAnyOrder } from '../shared/order';
import { wash } from '../shared/tokens';
import { Bar } from './Bar';
import { useOpen } from './glance';
import { Big, each, Link, Sets, Words } from './parts';
import { gutter, sizes } from './tokens';

const feels = [{ id: 'easy', label: 'Easy' }, { id: 'right', label: 'Just right' }, { id: 'hard', label: 'Hard' }] as const, LONG = 1500;
export function Finish() {
  const { s, set, home } = useForm(), open = useOpen(), styles = useStyles(), { top } = useSpot(), { calm, narrow } = useLook(), [bar, setBar] = useState(140), [level] = useState(() => new Animated.Value(calm ? 1 : 0)), x = s.sessions[0];
  useEffect(() => { if (calm) return undefined; const run = Animated.timing(level, { toValue: 1, duration: motion.move * 2, easing: Easing.out(Easing.cubic), useNativeDriver: false }); run.start(); return () => run.stop(); }, [level, calm]);
  if (!x) return <View testID="finish" style={[styles.page, { paddingTop: top + space.s8, paddingHorizontal: gutter, gap: space.s16 }]}><Big as={sizes.menu} accessibilityRole="header">Nothing is finished yet</Big><Txt tone="soft">Your first workout will fill this page.</Txt><Button kind="quiet" testID="finish-done" label="Go to Today" onPress={() => home('today')} /></View>;
  const lb = totalLifted(x.moves), sets = countSets(x.moves), best = heaviest(x.moves), units = s.profile.units, planned = s.workouts.filter((w) => weekOf(TODAY).includes(w.date)), finished = planned.filter((w) => w.done).length, next = nextWorkout(s); let before = 0;
  return <View testID="finish" style={styles.page}>
    <Animated.View aria-hidden style={[styles.level, { height: level.interpolate({ inputRange: [0, 1], outputRange: ['40%', '100%'] }) }]} />
    <ScrollView testID="finish-scroll" showsVerticalScrollIndicator={false} style={{ marginTop: top }} contentContainerStyle={{ paddingBottom: bar + space.s24 }}><View style={styles.main}>
      <View><Big as={sizes.menu} accessibilityRole="header">{`You did it${s.profile.name ? `, ${s.profile.name}` : ''}`}</Big>
        <View style={styles.total}><Count to={lb ? (units === 'kg' ? Math.round(lb / 2.205) : lb) : sets} /><Txt role="button">{lb ? `${units} lifted` : plural(sets, 'set').replace(/^\d+ /, '')}</Txt></View>
        <Txt digits>{[lb ? plural(sets, 'set') : '', `${x.minutes} min`, plural(x.moves.length, 'movement')].filter(Boolean).join(', ')}</Txt>{best ? <Txt digits>{`Heaviest: ${nameOf(best.id).toLowerCase()}, ${saySet(best.set, best.id, units)}`}</Txt> : null}</View>
      <View style={styles.moves}>{x.moves.map((m, i) => { const start = before; before += m.sets.length; return <View key={`${m.id}-${i}`} style={styles.move}><View style={styles.name}><Big as={sizes.name}>{nameOf(m.id)}</Big>{each(m.id) ? <Txt role="meta" tone="soft">{each(m.id)}</Txt> : null}</View><Sets id={m.id} sets={m.sets} kinds="done" after={1 + Math.round((start / sets) * LONG)} /></View>; })}</View>
      <View><Txt role="bodyStrong">How did it feel?</Txt><Words label="How did it feel?" testID="feel" options={feels} value={x.feel ?? null} onChange={(feel: NonNullable<Session['feel']>) => set((f) => ({ ...f, sessions: f.sessions.map((y) => (y.id === x.id ? { ...y, feel } : y)) }))} />
        {x.feel ? <Txt tone="soft">{x.feel === 'right' ? 'Good. Next time stays about the same.' : x.feel === 'easy' ? 'Noted. Coach can add a little next time.' : 'Noted. Coach can take a little off next time.'}</Txt> : null}</View>
      <View><Txt role="bodyStrong">{finished >= planned.length && planned.length ? 'Your whole week is done' : `${finished} of ${plural(planned.length, 'workout')} done this week`}</Txt>{next ? <Txt tone="soft">{`Next: ${next.name}, ${sayDay(next.date) === 'Tomorrow' ? 'tomorrow' : longDay(next.date)}`}</Txt> : null}<Link testID="finish-view" label="View this workout" onPress={() => open('session', { id: x.id })} /></View>
    </View></ScrollView>
    <View style={styles.bar}><Bar onTall={setBar}><View style={styles.beside}><Button fill testID="finish-done" label="Done" onPress={() => home('today')} /><Button fill kind="quiet" icon={narrow ? undefined : 'share'} testID="finish-share" label="Share" onPress={() => open('share', { id: x.id })} /></View></Bar></View>
  </View>;
}
/** Counts up once, as the marks fill. */
function Count({ to }: { to: number }) {
  const { calm } = useLook(), [n, setN] = useState(calm ? to : 0);
  useEffect(() => { if (calm) { setN(to); return undefined; } const from = Date.now(), timer = setInterval(() => { const part = Math.min(1, (Date.now() - from) / LONG); setN(Math.round(to * (1 - (1 - part) ** 2))); if (part === 1) clearInterval(timer); }, 32); return () => clearInterval(timer); }, [calm, to]);
  return <Big as={sizes.figure} cap={1.3} digits tone="action" testID="finish-total" accessibilityLabel={to.toLocaleString('en-US')}>{n.toLocaleString('en-US')}</Big>;
}

/* ---------------- ready-made moments ---------------- */

const now = () => Date.now(), SEEN = (f: Facts): Facts => (f.live ? { ...f, live: { ...f.live, seen: f.live.moves.map((m) => m.key) } } : f);
const begun = (f: Facts): Facts => (f.live || !todays(f) ? f : beginWorkout(f, todays(f)!, now() - 4 * 60_000));
const logged = (f: Facts, n: number): Facts => { let x = begun(f); for (let i = 0; i < n && x.live && x.live.at < x.live.moves.length; i += 1) x = logAnyOrder(endRest(x), now()); return x; };
const long = (f: Facts): Facts => (f.live ? { ...f, live: { ...f.live, startedAt: now() - 34 * 60_000 } } : f);
export const workoutStates: Record<string, (f: Facts) => Facts> = {
  start: begun, cues: (f) => SEEN(endRest(logged(f, 1))), rest: (f) => SEEN(logged(f, 1)), next: (f) => logged(f, 3), middle: (f) => SEEN(endRest(logged(f, 7))), last: (f) => SEEN(endRest(logged(f, 12))), all: (f) => long(logged(f, 40)),
  timed: (f) => { const x = begun(f); return { ...x, live: { ...x.live!, moves: [{ key: 't', id: 'forearm-plank', sets: [{ secs: 30, load: null }, { secs: 30, load: null }] }, ...x.live!.moves.slice(1)], draft: { secs: 30, load: null }, seen: ['t'] } }; },
  late: (f) => { const x = SEEN(logged(f, 4)); return { ...x, live: { ...x.live!, restEnds: now() + 30_000 } }; },
  paused: (f) => { const x = SEEN(endRest(logged(f, 4))); return { ...x, live: { ...x.live!, pausedAt: now() } }; },
};
export const finishStates: Record<string, (f: Facts) => Facts> = { start: (f) => finishWorkout(long(logged(f, 40)), now()), early: (f) => finishWorkout(logged(f, 4), now()), none: (f) => ({ ...f, live: null, sessions: [] }) };
const useStyles = makeStyles(({ c }) => ({
  page: { flex: 1, backgroundColor: c.panel }, level: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: wash.leaf }, main: { paddingHorizontal: gutter, paddingTop: space.s8, gap: space.s24 }, total: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.s8, paddingVertical: space.s4 },
  moves: { gap: space.s16 }, move: { gap: space.s8 }, name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.s8 }, bar: { position: 'absolute', left: 0, right: 0, bottom: 0 }, beside: { flexDirection: 'row', gap: space.s12 },
}));
